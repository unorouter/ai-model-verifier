import { assertTokenizerBank, wrapProbe, type TokenizerBank } from "../vendor/lmfpd/tokenizer-bank.js";
import {
  nextProbes,
  probingDone,
  tokenizerPosterior,
  tokenizerVerdict,
  TOKENIZER_MODEL,
  type TokenizerObservation,
  type TokenizerPosterior,
  type TokenizerVerdict,
} from "../vendor/lmfpd/tokenizer-posterior.js";
import { buildChat, callWire, type RunCtx } from "./context.js";
import { DEFAULT_FINGERPRINT_DATA_URLS } from "./number-fingerprint-runner.js";

/** The billed input is all that is read; lm-detector asks Messages for 16 output tokens too. */
const PROBE_OUTPUT_TOKENS = 16;
const CONCURRENCY = 4;

export type TokenizerProbeSample = {
  observations: TokenizerObservation[];
  verdict: TokenizerVerdict | null;
  /** The five leading classes and three leading labs, for the record. */
  classes: TokenizerPosterior["classes"];
  labs: TokenizerPosterior["labs"];
  unknown: number | null;
  /** The two baselines billed differently: the relay adds a varying amount of hidden input. */
  baselineDrift: boolean;
  bankGeneratedAt: string | null;
  requests: number;
  latencyMs: number;
  error?: string;
};

type Manifest = { tokenizer: { path: string; sha256: string } };

const isManifest = (v: unknown): v is Manifest =>
  typeof v === "object" && v !== null && "tokenizer" in v && typeof v.tokenizer === "object" && v.tokenizer !== null;

async function sha256Hex(bytes: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function loadFrom(base: string): Promise<TokenizerBank> {
  const manifest: unknown = await (await fetch(`${base}manifest.json`)).json();
  if (!isManifest(manifest)) throw new Error("manifest has no tokenizer bank");
  const res = await fetch(base + manifest.tokenizer.path);
  if (!res.ok) throw new Error(`tokenizer bank HTTP ${res.status}`);
  const bytes = await res.arrayBuffer();
  if ((await sha256Hex(bytes)) !== manifest.tokenizer.sha256) throw new Error("tokenizer bank checksum mismatch");
  const bank: unknown = JSON.parse(new TextDecoder().decode(bytes));
  assertTokenizerBank(bank);
  return bank;
}

let cached: Promise<TokenizerBank> | undefined;

/** Loads once per process; a failed load is retried on the next run. */
export function loadTokenizerBank(urls: readonly string[] = DEFAULT_FINGERPRINT_DATA_URLS): Promise<TokenizerBank> {
  cached ??= (async () => {
    const failures: string[] = [];
    for (const url of urls) {
      try {
        return await loadFrom(url);
      } catch (e) {
        failures.push(`${url} (${e instanceof Error ? e.message : String(e)})`);
      }
    }
    throw new Error(`tokenizer bank unavailable: ${failures.join(", ")}`);
  })();
  cached.catch(() => {
    cached = undefined;
  });
  return cached;
}

/**
 * lm-detector's adaptive tokenizer probe over our transport: a baseline of the bare
 * wrapper, then batches of probe texts its planner picks until one class or "unlisted"
 * is settled, then the baseline again to see whether the hidden input is stable.
 */
export async function collectTokenizerProbe(ctx: RunCtx): Promise<TokenizerProbeSample> {
  const started = performance.now();
  const opts = ctx.checks.tokenizerProbe;
  const sample: TokenizerProbeSample = {
    observations: [],
    verdict: null,
    classes: [],
    labs: [],
    unknown: null,
    baselineDrift: false,
    bankGeneratedAt: null,
    requests: 0,
    latencyMs: 0,
  };
  let bank: TokenizerBank;
  try {
    bank = opts?.bank ? await opts.bank() : await loadTokenizerBank(opts?.dataUrls);
  } catch (e) {
    sample.error = e instanceof Error ? e.message : String(e);
    return sample;
  }
  sample.bankGeneratedAt = bank.generated_at;
  const texts = new Map(bank.probes.map((p) => [p.id, p.text]));
  const asked = new Set<string>();
  // Written by ask(); a holder so the loop reads what the closures stored.
  const state: { posterior: TokenizerPosterior | null } = { posterior: null };

  const ask = async (probe: string | null): Promise<void> => {
    if (sample.error) return;
    if (probe !== null) asked.add(probe);
    const text = probe === null ? "" : (texts.get(probe) ?? "");
    sample.requests++;
    const built = buildChat(ctx, {
      maxTokens: PROBE_OUTPUT_TOKENS,
      messages: [{ role: "user", content: wrapProbe(bank, text) }],
    });
    const res = await callWire(ctx, built);
    const meta = res.error === null && res.status !== null && res.status < 400 ? ctx.wire.read.meta(res.data) : null;
    const tokens = meta?.usage?.prompt ?? null;
    ctx.onProbe?.({
      label: "tokenizer-probe",
      attempt: 0,
      pass: tokens !== null,
      signal: null,
      request: built,
      responseText: tokens === null ? null : String(tokens),
      ...(tokens === null ? { error: res.error ?? (res.status !== null && res.status >= 400 ? `HTTP ${res.status}` : "no usage") } : {}),
    });
    if (tokens === null) {
      sample.error ??= res.error ?? (res.status !== null && res.status >= 400 ? `HTTP ${res.status}` : "reply carries no input token count");
      return;
    }
    sample.observations.push({ probe, tokens, ...(meta?.detectedModel ? { responseModel: meta.detectedModel } : {}) });
    state.posterior = tokenizerPosterior(bank, sample.observations);
  };
  const batch = async (probes: (string | null)[]) => {
    await Promise.all(probes.map(ask));
    return !sample.error;
  };

  const maximum = TOKENIZER_MODEL.maximumProbes;
  if (await batch([null, ...nextProbes(bank, null, asked, Math.min(CONCURRENCY - 1, maximum))])) {
    for (;;) {
      const current = state.posterior;
      if (!current || probingDone(current, maximum)) break;
      const next = nextProbes(bank, current, asked, Math.min(CONCURRENCY, maximum - current.answered));
      if (next.length === 0 || !(await batch(next))) break;
    }
    if (!sample.error && (await batch([null]))) {
      const baselines = sample.observations.filter((o) => o.probe === null).map((o) => o.tokens);
      sample.baselineDrift = new Set(baselines).size > 1;
    }
  }
  const final = state.posterior;
  if (final && final.answered > 0) {
    sample.verdict = tokenizerVerdict(bank, final, ctx.model);
    sample.classes = final.classes.slice(0, 5);
    sample.labs = final.labs.slice(0, 3);
    sample.unknown = final.unknown;
  }
  sample.latencyMs = Math.round(performance.now() - started);
  return sample;
}
