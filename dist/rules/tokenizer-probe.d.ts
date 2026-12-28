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
/** Tokenizers relays estimate usage with when the upstream reports none. */
export declare const ESTIMATOR_CLASSES: readonly ["o200k", "cl100k"];
export type TokenizerProbeState = "consistent" | "inconsistent"
/** Inconsistent, but the class is one relays count usage with. */
 | "estimated" | "uncertain"
/** The bank knows no tokenizer for the claimed model. */
 | "unclaimed" | "unscored";
export declare function judgeTokenizerProbe(sample: TokenizerProbeSample): TokenizerProbeState;
export declare const tokenizerProbeRule: import("./types.js").Rule<"tokenizer-probe", "tokenizerProbe", "note">;
//# sourceMappingURL=tokenizer-probe.d.ts.map