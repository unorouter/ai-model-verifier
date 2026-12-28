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
import { defineRule } from "./types.js";

/** Billed input below which the ~150 token system prompt never reached the model. */
export const STRIPPED_TOKENS = 40;
/**
 * Billed input above which a hidden preamble is the only explanation: genuine wires
 * bill about 160 to 200 for the probe, injected agent preambles measured 3,641 to
 * about 20,000. Same margin as the Claude fingerprint's WRAPPED_DELTA.
 */
export const INJECTED_PREAMBLE_TOKENS = 1000;

export type SystemPromptState =
  | "followed"
  | "injected-preamble"
  | "system-stripped"
  | "system-ignored"
  | "unscored";

export function judgeSystemPrompt(sample: SystemPromptSample): SystemPromptState {
  const first = sample.attempts[0];
  if (!first || first.prompt === null) return "unscored";
  if (first.prompt > INJECTED_PREAMBLE_TOKENS) return "injected-preamble";
  if (first.prompt < STRIPPED_TOKENS) return "system-stripped";
  if (first.followed === true) return "followed";
  const recheck = sample.attempts[1];
  if (first.followed === false && recheck?.followed === false) return "system-ignored";
  return recheck?.followed === true ? "followed" : "unscored";
}

export const systemPromptRule = defineRule({
  id: "system-prompt",
  layer: "note",
  needs: ["systemPrompt"],
  check: "systemPrompt",
  applies: () => true,
  judge: async (ctx) => {
    const sample = await ctx.evidence("systemPrompt");
    const state = judgeSystemPrompt(sample);
    const billed = sample.attempts[0]?.prompt ?? null;
    const data = { state, billed, attempts: sample.attempts };
    switch (state) {
      case "unscored":
        return { severity: "note", reason: sample.error ?? "system prompt probe unscored", data };
      case "injected-preamble":
        return { severity: "note", reason: `${billed} input tokens for a ~150 token probe, a hidden preamble`, data };
      case "system-stripped":
        return { severity: "note", reason: `${billed} input tokens for a ~150 token probe, the system message is dropped`, data };
      case "system-ignored":
        return { severity: "note", reason: `system message billed (${billed}) but its code word missing twice`, data };
      case "followed":
        return { severity: "note", reason: `system message billed (${billed}) and followed`, data };
    }
  },
  report: async (ctx) => ({ systemPrompt: await ctx.evidence("systemPrompt") }),
});
