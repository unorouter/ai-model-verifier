/**
 * Everything the engine knows about a model id, in one table. Adapters and rules
 * read facts; none of them carries a model-name regex of its own.
 *
 * Resolution is layered, first match per field: consumer entries, then this
 * table, in order. A field an entry leaves out falls through to later entries,
 * so a narrow entry (opus-4-7 thinks adaptively) sits above the broad one
 * (every claude belongs to anthropic) and both apply.
 */

import { MAKERS, type MakerId } from "../makers/table.js";
import { makerForModel } from "../makers/resolve.js";
import type { Maker } from "../makers/types.js";

export type ThinkingMode = "adaptive" | "extended" | "none";
export type TokenizerGeneration = "claude-v1" | "claude-v2";

export type ModelFacts<M extends string = MakerId> = {
  /** Who trained it; null when the id names no maker the tables know. */
  maker: M | null;
  thinking: ThinkingMode;
  tokenizer: TokenizerGeneration | null;
  /** Cannot switch reasoning off (a reply with no thought tokens is a cheaper tier). */
  alwaysThinks: boolean;
  /** Thinks only when asked: at high effort a reply with no thought means the effort was dropped. */
  thinksWhenAsked: boolean;
  /** Reasoning models need room for hidden thought before the visible answer. */
  minOutputTokens: number | null;
};

export type FactsEntry<M extends string = MakerId> = {
  /** Glob(s) over the normalised id: `*` is the only wildcard, no `*` means exact. */
  match: string | readonly string[];
} & Partial<ModelFacts<M>>;

/** Lowercase, `.` and `_` to `-`, any `vendor/` or `pool/` prefix stripped. */
export const normalizeModelId = (model: string): string =>
  model.trim().toLowerCase().replace(/[._]/g, "-").split("/").pop() ?? "";

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function globMatches(name: string, pattern: string): boolean {
  const p = pattern.toLowerCase();
  if (!p.includes("*")) return name === p;
  return new RegExp(`^${p.split("*").map(escapeRegExp).join(".*")}$`).test(
    name,
  );
}

export const MODEL_FACTS = [
  { match: ["claude-opus-4-7*", "claude-opus-4-8*"], thinking: "adaptive" },
  {
    match: [
      "claude-opus-4-6*",
      "claude-opus-4-5*",
      "claude-opus-4-1*",
      "claude-sonnet-4-6*",
      "claude-sonnet-4-5*",
      "claude-haiku-4-5*",
    ],
    thinking: "extended",
    tokenizer: "claude-v1",
  },
  {
    match: [
      "claude-opus-5*",
      "claude-sonnet-5*",
      "claude-haiku-5*",
      "claude-fable-5*",
    ],
    thinking: "adaptive",
  },
  { match: "claude-3*", tokenizer: "claude-v1" },
  // Every model from Opus 4.7 on counts alike, so an unknown newer one does too.
  { match: "*claude*", tokenizer: "claude-v2" },
  // The pro tiers cannot switch thinking off; a pro that answers "ok" with no
  // hidden tokens is a flash (or worse) behind the label.
  {
    match: ["gemini-2-5-pro*", "gemini-3-pro*", "gemini-3-1-pro*"],
    alwaysThinks: true,
  },
  // Thought on essentially every honest route in 3 weeks of survey replies
  // (glm-5.3 and -flash 84/84 on our own lanes, kimi 12/13, deepseek-v4-pro and
  // v4.1-flash 8/10, qwen3.8-flash 2/2). Left out because their own routes often
  // answer without thought: deepseek-v4-flash (6/76), glm-5.2, minimax, mimo.
  {
    match: [
      "glm-5-3*",
      "kimi-k2-6*",
      "kimi-k2-7*",
      "kimi-k3*",
      "deepseek-v4-pro*",
      "deepseek-v4-1-flash*",
      "qwen3-8-flash*",
      "ergo*",
      "*-ergo*",
    ],
    alwaysThinks: true,
  },
  // Gemini 4 at low or medium effort often skips thinking entirely, so only a
  // high-effort request is evidence: Google spent 304 to 360 thought tokens on
  // the probe, the a7 merchants that dropped the effort 0 to 59.
  { match: "gemini-4*", thinksWhenAsked: true },
  // Gemini thinks before it answers over the OpenAI wire too, and a 60 token
  // cap left a few characters of visible reply on the order book sellers.
  { match: ["gemini-2-5*", "gemini-3*", "gemini-4*"], minOutputTokens: 2000 },
  // Open-weight thinkers answer after a hidden reasoning pass on every relay
  // that leaves it on; a 60 token cap returned a bracket and nothing else.
  {
    match: [
      "glm-5*",
      "kimi-k2-6*",
      "kimi-k2-7*",
      "kimi-k3*",
      "deepseek-v4*",
      "minimax-m2-5*",
      "minimax-m2-7*",
      "minimax-m3*",
      "mimo-v2-5*",
      "qwen3-8*",
      "hy4*",
      "ergo*",
      "*-ergo*",
    ],
    minOutputTokens: 2000,
  },
  {
    match: [
      "gpt-5*",
      "o1*",
      "o2*",
      "o3*",
      "o4*",
      "o5*",
      "o6*",
      "o7*",
      "o8*",
      "o9*",
    ],
    minOutputTokens: 2000,
  },
] as const satisfies readonly FactsEntry[];

export const defineModelFacts = <const F extends readonly FactsEntry[]>(
  facts: F,
): F => facts;

const DEFAULTS: ModelFacts<string> = {
  maker: null,
  thinking: "none",
  tokenizer: null,
  alwaysThinks: false,
  thinksWhenAsked: false,
  minOutputTokens: null,
};

const FACT_KEYS = [
  "maker",
  "thinking",
  "tokenizer",
  "alwaysThinks",
  "thinksWhenAsked",
  "minOutputTokens",
] as const satisfies readonly (keyof ModelFacts)[];

function take<K extends keyof ModelFacts<string>>(
  out: ModelFacts<string>,
  entry: Partial<ModelFacts<string>>,
  key: K,
  seen: Set<keyof ModelFacts<string>>,
): void {
  const v = entry[key];
  if (seen.has(key) || v === undefined) return;
  out[key] = v;
  seen.add(key);
}

/** Layered first match per field: consumer entries, the table, then the maker globs. */
export function resolveModelFacts(
  model: string,
  extra?: readonly FactsEntry[],
): ModelFacts;
export function resolveModelFacts<M extends string>(
  model: string,
  extra: readonly FactsEntry<M>[],
  makers: readonly Maker<M>[],
): ModelFacts<M>;
export function resolveModelFacts(
  model: string,
  extra: readonly FactsEntry<string>[] = [],
  makers: readonly Maker<string>[] = MAKERS,
): ModelFacts<string> {
  const id = normalizeModelId(model);
  const out: ModelFacts<string> = { ...DEFAULTS };
  const seen = new Set<keyof ModelFacts<string>>();
  for (const entry of [...extra, ...MODEL_FACTS]) {
    const patterns =
      typeof entry.match === "string" ? [entry.match] : entry.match;
    if (!patterns.some((p) => globMatches(id, p))) continue;
    for (const key of FACT_KEYS) take(out, entry, key, seen);
  }
  if (!seen.has("maker")) out.maker = makerForModel(id, makers);
  return out;
}
