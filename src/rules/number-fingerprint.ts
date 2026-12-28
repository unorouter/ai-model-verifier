/**
 * Number fingerprint: the model writes about 300 "first instinct" integers three
 * times and lm-detector's trained ranker names the closest model in its reference
 * bank (https://github.com/Ikaleio/lm-detector, vendored in src/vendor/lmfpd).
 * A persona prompt does not move these preferences, so it names versions where the
 * identity probes cannot. It is a closed set: a model outside the bank still gets a
 * closest match, so the requested model must be in the bank before anything is judged.
 *
 * Authority, measured on 47 official OpenRouter hosts (2026-11-28): GPT and Claude
 * versions were named right at 90 to 100%, Gemini 4 siblings were swapped on 4 of
 * 17 hosts (once at 90%), so Gemini and the rest are judged by family only.
 */

import type { NumberFingerprintSample } from "../engine/number-fingerprint-runner.js";
import { defineRule } from "./types.js";

export const DEFAULT_FINGERPRINT_CONFIDENCE = 0.9;
/** Below this the requested model is not in contention at all. */
export const DEFAULT_CLAIMED_FLOOR = 0.05;
export const DEFAULT_VERSION_FAMILIES = ["gpt", "claude"] as const;

/** The bank id for a sold model id, or null when the bank does not know it. */
export function bankModelId(model: string, bank: { models: readonly { id: string }[] }): string | null {
  const ids = new Set(bank.models.map((m) => m.id));
  const base = (model.split("/").pop() ?? model)
    .toLowerCase()
    .replace(/:.*$/, "")
    .replace(/-free$/, "");
  const candidates = [
    base,
    // claude-haiku-5-5 is sold for claude-haiku-5.5
    base.replace(/-(\d+)-(\d+)$/, "-$1.$2"),
    base.replace(/-(\d{8}|\d{4}-\d{2}-\d{2})$/, ""),
  ];
  return candidates.find((c) => ids.has(c)) ?? null;
}

type Judged = {
  verdict: "match" | "family-mismatch" | "version-mismatch" | "uncertain" | "unknown-model" | "unscored";
  claimed: string | null;
  top: { model: string; family: string; probability: number | null } | null;
  claimedProbability: number | null;
};

export function judgeNumberFingerprint(
  model: string,
  sample: NumberFingerprintSample,
  bank: { models: readonly { id: string }[] } | null,
  opts: { confidence?: number; claimedFloor?: number; versionFamilies?: readonly string[] } = {},
): Judged {
  const a = sample.analysis;
  const claimed = bank ? bankModelId(model, bank) : null;
  const top = a?.results[0] ?? null;
  const topInfo = top ? { model: top.model, family: top.family, probability: top.probability } : null;
  const claimedRow = claimed ? a?.results.find((r) => r.model === claimed) : undefined;
  const base = { claimed, top: topInfo, claimedProbability: claimedRow?.probability ?? null };
  // The core leaves decision unset on a fully scored run.
  if (!a || !top || (a.decision ?? "scored") !== "scored") return { verdict: "unscored", ...base };
  if (!claimed || !claimedRow) return { verdict: "unknown-model", ...base };
  if (top.model === claimed) return { verdict: "match", ...base };
  const p = top.probability ?? 0;
  const sure = p >= (opts.confidence ?? DEFAULT_FINGERPRINT_CONFIDENCE);
  if (sure && top.family !== claimedRow.family) return { verdict: "family-mismatch", ...base };
  const versionFamilies = opts.versionFamilies ?? DEFAULT_VERSION_FAMILIES;
  if (
    sure &&
    versionFamilies.includes(claimedRow.family) &&
    (claimedRow.probability ?? 0) < (opts.claimedFloor ?? DEFAULT_CLAIMED_FLOOR)
  )
    return { verdict: "version-mismatch", ...base };
  return { verdict: "uncertain", ...base };
}

const pct = (p: number | null) => (p === null ? "?" : `${Math.round(p * 100)}%`);

export const numberFingerprintRule = defineRule({
  id: "number-fingerprint",
  layer: "evidence",
  needs: ["numberFingerprint"],
  check: "numberFingerprint",
  applies: () => true,
  judge: async (ctx) => {
    const sample = await ctx.evidence("numberFingerprint");
    const opts = ctx.checks.numberFingerprint;
    const bank = sample.analysis ? { models: sample.analysis.results.map((r) => ({ id: r.model })) } : null;
    const j = judgeNumberFingerprint(ctx.model, sample, bank, opts ?? {});
    const data = { ...j, dataBuiltAt: sample.dataBuiltAt };
    const topText = j.top ? `${j.top.model} ${pct(j.top.probability)}` : "nothing";
    switch (j.verdict) {
      case "family-mismatch":
        return { severity: "fail", reason: `number fingerprint is ${topText}, another family than ${j.claimed}`, data };
      case "version-mismatch":
        return {
          severity: "fail",
          reason: `number fingerprint is ${topText}, not ${j.claimed} (${pct(j.claimedProbability)})`,
          data,
        };
      case "match":
        return { severity: "note", reason: `number fingerprint matches ${topText}`, data };
      case "unknown-model":
        return { severity: "note", reason: `${ctx.model} is not in the fingerprint bank; closest ${topText}`, data };
      case "unscored":
        return {
          severity: "note",
          reason: sample.error ?? `number fingerprint unscored (${sample.analysis ? (sample.analysis.decision ?? "scored") : "no analysis"})`,
          data,
        };
      case "uncertain":
        return { severity: "note", reason: `number fingerprint leans ${topText}, claimed ${j.claimed} ${pct(j.claimedProbability)}`, data };
    }
  },
  report: async (ctx) => ({ numberFingerprint: await ctx.evidence("numberFingerprint") }),
});
