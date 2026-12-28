/**
 * System prompt: a ~150 token system prompt carrying a fresh nonce and a code word,
 * then "Reply with OK.". A relay that strips the system message bills a few tokens,
 * one that prepends its own agent preamble bills thousands, and one that bills the
 * system message but routes it nowhere answers without the code word (confirmed by
 * one recheck with a new nonce).
 *
 * A note only: no false positive history yet.
 */
import type { SystemPromptSample } from "../engine/system-prompt-runner.js";
/** Billed input below which the ~150 token system prompt never reached the model. */
export declare const STRIPPED_TOKENS = 40;
/**
 * Billed input above which a hidden preamble is the only explanation: genuine wires
 * bill about 160 to 200 for the probe, injected agent preambles measured 3,641 to
 * about 20,000. Same margin as the Claude fingerprint's WRAPPED_DELTA.
 */
export declare const INJECTED_PREAMBLE_TOKENS = 1000;
export type SystemPromptState = "followed" | "injected-preamble" | "system-stripped" | "system-ignored" | "unscored";
export declare function judgeSystemPrompt(sample: SystemPromptSample): SystemPromptState;
export declare const systemPromptRule: import("./types.js").Rule<"system-prompt", "systemPrompt", "note">;
//# sourceMappingURL=system-prompt.d.ts.map