/**
 * Tokenizer probe: lm-detector's adaptive tokenizer identification
 * (https://github.com/Ikaleio/lm-detector, vendored in src/vendor/lmfpd). About a dozen
 * short requests are billed, and a Bayesian open-set model over 62 tokenizer classes built
 * from real tokenizer files names the class the billed input counts come from, or says
 * the tokenizer is not one it knows. The claimed model id is then checked against the
 * classes its vendor publishes.
 *
 * A note only. Backtested on 60 a7 lanes (2026-11-28) it agreed with 22 of 25 judgeable
 * tokenizer-family fails and 12 of 13 judgeable passes, but it models hidden input as a
 * fixed offset, so a lane that multiplies usage reads as "unknown" rather than as fraud
 * (tokenizer-family names the multiplier), and Claude and Grok publish no tokenizer.
 * An exact OpenAI class on a non-OpenAI claim is often a relay counting usage itself
 * with OpenAI's tokenizer rather than a swapped model, so it is flagged as such.
 */

import type { TokenizerProbeSample } from "../engine/tokenizer-probe-runner.js";
import { defineRule } from "./types.js";

/** Tokenizers relays estimate usage with when the upstream reports none. */
export const ESTIMATOR_CLASSES = ["o200k", "cl100k"] as const;

export type TokenizerProbeState =
  | "consistent"
  | "inconsistent"
  /** Inconsistent, but the class is one relays count usage with. */
  | "estimated"
  | "uncertain"
  /** The bank knows no tokenizer for the claimed model. */
  | "unclaimed"
  | "unscored";

export function judgeTokenizerProbe(sample: TokenizerProbeSample): TokenizerProbeState {
  const v = sample.verdict;
  if (!v) return "unscored";
  if (!v.claim) return "unclaimed";
  if (v.claim.status === "consistent") return "consistent";
  if (v.claim.status === "uncertain") return "uncertain";
  const estimator = v.kind === "exact" && ESTIMATOR_CLASSES.some((c) => c === v.top.id);
  return estimator && !v.claim.expected.includes(v.top.id) ? "estimated" : "inconsistent";
}

const pct = (p: number) => `${Math.round(p * 100)}%`;

export const tokenizerProbeRule = defineRule({
  id: "tokenizer-probe",
  layer: "note",
  needs: ["tokenizerProbe"],
  check: "tokenizerProbe",
  applies: () => true,
  judge: async (ctx) => {
    const sample = await ctx.evidence("tokenizerProbe");
    const state = judgeTokenizerProbe(sample);
    const v = sample.verdict;
    const data = {
      state,
      kind: v?.kind ?? null,
      top: v?.top.id ?? null,
      confidence: v?.confidence ?? null,
      claim: v?.claim ?? null,
      baselineDrift: sample.baselineDrift,
      requests: sample.requests,
      bankGeneratedAt: sample.bankGeneratedAt,
    };
    if (!v) return { severity: "note", reason: sample.error ?? "tokenizer probe unscored", data };
    const seen =
      v.kind === "unknown"
        ? `unlisted ${pct(v.confidence)} (closest ${v.top.id})`
        : `${v.kind === "exact" ? "" : "related to "}${v.top.id} ${pct(v.confidence)}`;
    const drift = sample.baselineDrift ? ", hidden input varies between requests" : "";
    const expected = v.claim?.expected.length ? v.claim.expected.join("/") : "an unpublished tokenizer";
    switch (state) {
      case "consistent":
        return { severity: "note", reason: `tokenizer ${seen} fits ${ctx.model}${drift}`, data };
      case "inconsistent":
        return { severity: "note", reason: `tokenizer ${seen}, ${ctx.model} uses ${expected}${drift}`, data };
      case "estimated":
        return {
          severity: "note",
          reason: `tokenizer ${seen}, ${ctx.model} uses ${expected}; the relay may count usage with OpenAI's tokenizer${drift}`,
          data,
        };
      case "uncertain":
        return { severity: "note", reason: `tokenizer ${seen}, claim ${ctx.model} at ${pct(v.claim?.probability ?? 0)}${drift}`, data };
      case "unclaimed":
      case "unscored":
        return { severity: "note", reason: `tokenizer ${seen}, no known tokenizer for ${ctx.model}${drift}`, data };
    }
  },
  report: async (ctx) => ({ tokenizerProbe: await ctx.evidence("tokenizerProbe") }),
});
