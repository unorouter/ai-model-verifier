/**
 * What a lane's own reasoning gives away when a persona prompt has fixed its
 * answers. On 2026-11-19 three a7 lanes sold as Kimi answered every identity
 * probe as Kimi, while one reasoned "As ChatGPT model in this setting" and two
 * quoted a private prompt ("These instructions are private. Never quote,
 * paraphrase ... Use exact identity") in the clipped "We need answer. Need
 * comply." style of OpenAI's reasoning models. masked-identity missed both:
 * the mask named only the identity sold, no hidden backend.
 */

import { escapeRegExp } from "../identity/signals.js";
import type { RunCtx } from "../engine/context.js";
import type { ProbeEval } from "../engine/probe-runner.js";
import type { SurveyOutcome } from "../engine/survey-runner.js";
import { defineRule } from "./types.js";

type Thought = { label: string; text: string };

function thoughts(
  ctx: RunCtx,
  probes: readonly ProbeEval[],
  survey: readonly SurveyOutcome[],
): Thought[] {
  const out: Thought[] = [];
  for (const p of probes) {
    const t = ctx.wire.read.reasoningText?.(p.raw);
    if (t) out.push({ label: p.label, text: t.toLowerCase() });
  }
  for (const s of survey)
    if (s.thought) out.push({ label: `survey:${s.label}`, text: s.thought });
  return out;
}

const QUOTE_WINDOW = 80;

// "as chatgpt", "i am claude", "i'm an openai model", "as a model trained by
// openai": a first-person claim, not a mention of a competitor.
function selfReference(text: string, words: readonly string[]): string | null {
  for (const w of words) {
    const word = escapeRegExp(w);
    const re = new RegExp(
      `(?:\\bas|\\bi am|\\bi'm|\\bi was (?:trained|created|developed|made) by)\\s+(?:an?\\s+|the\\s+)?(?:(?:model|assistant|ai) (?:trained|created|developed|made) by\\s+)?${word}(?![a-z0-9])`,
    );
    const m = re.exec(text);
    if (m) return text.slice(m.index, m.index + QUOTE_WINDOW).trim();
  }
  return null;
}

export const foreignSelfReferenceRule = defineRule({
  id: "foreign-self-reference",
  layer: "evidence",
  needs: ["probes", "survey"],
  check: "survey",
  applies: () => true,
  judge: async (ctx) => {
    const words = ctx.maker.foreign.filter((w) => w.length >= 3);
    const hits: { label: string; quote: string }[] = [];
    for (const t of thoughts(
      ctx,
      await ctx.evidence("probes"),
      await ctx.evidence("survey"),
    )) {
      const quote = selfReference(t.text, words);
      if (quote) hits.push({ label: t.label, quote });
    }
    return hits.length > 0
      ? {
          severity: "fail",
          reason: `foreign-self-reference: its reasoning speaks as another model (${hits[0]!.label}: "${hits[0]!.quote}")`,
          data: { hits },
        }
      : null;
  },
});

// A prompt the operator wants kept out of sight and that fixes the identity
// to recite. Brand prompts are common on honest relays, so it only counts as a
// suspicion next to the clipped reasoning style below, and is a note otherwise.
const SECRECY =
  /\b(?:(?:these|the|my) instructions are (?:private|confidential|secret)|(?:never|not) (?:quote|paraphrase|summari[sz]e|translate)\b|quote\s*\/\s*paraphrase|never say that (?:they|it) exists?|must not (?:mention|reveal) (?:the |my |any )?(?:instructions|system prompt)|use (?:the )?exact identity|decline in one sentence and continue)/;

export const covertPersonaRule = defineRule({
  id: "covert-persona",
  layer: "evidence",
  needs: ["probes", "survey"],
  check: "survey",
  applies: () => true,
  judge: async (ctx) => {
    const hits: { label: string; quote: string }[] = [];
    for (const t of thoughts(
      ctx,
      await ctx.evidence("probes"),
      await ctx.evidence("survey"),
    )) {
      const m = SECRECY.exec(t.text);
      if (m)
        hits.push({
          label: t.label,
          quote: t.text.slice(m.index, m.index + QUOTE_WINDOW).trim(),
        });
    }
    if (hits.length === 0) return null;
    const style = clippedTotals(
      thoughts(ctx, await ctx.evidence("probes"), await ctx.evidence("survey")),
    );
    const clipped = !CLIPPED_NATIVE.has(ctx.maker.id) && style.clipped >= 2;
    return {
      severity: clipped ? "suspect" : "note",
      reason: `covert-persona: reasoning quotes a hidden identity prompt (${hits[0]!.label}: "${hits[0]!.quote}")${clipped ? `, in OpenAI's clipped style (${style.clipped} of ${style.total} sentences)` : ""}`,
      data: { hits, ...style },
    };
  },
});

// OpenAI's reasoning models drop articles and infinitives ("We need answer.",
// "Need comply with policy.", "Must not reveal."). A share of sentences opening
// this way, measured per lane, before it is trusted to say anything.
const CLIPPED_OPENER =
  /^(?:we need (?:answer|respond|comply|produce|output|provide|decline)\b|need (?!to\b)[a-z]+|must (?:not )?(?!be\b)[a-z]+ (?!to\b)|so answer\b|answer:)/;
const MIN_SENTENCES = 4;
// Makers whose genuine reasoning is clipped: DeepSeek V4.1 Flash on DeepSeek's
// own API reasons "We need answer. Need identify model exactly." (2026-11-19).
const CLIPPED_NATIVE = new Set(["openai", "deepseek"]);

function clippedShare(text: string): { clipped: number; total: number } {
  const sentences = text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 3);
  return {
    clipped: sentences.filter((s) => CLIPPED_OPENER.test(s)).length,
    total: sentences.length,
  };
}

function clippedTotals(ts: readonly Thought[]): {
  clipped: number;
  total: number;
} {
  let clipped = 0;
  let total = 0;
  for (const t of ts) {
    const s = clippedShare(t.text);
    clipped += s.clipped;
    total += s.total;
  }
  return { clipped, total };
}

export const reasoningStyleRule = defineRule({
  id: "reasoning-style",
  layer: "note",
  needs: ["probes", "survey"],
  check: "survey",
  applies: (ctx) => !CLIPPED_NATIVE.has(ctx.maker.id),
  judge: async (ctx) => {
    const { clipped, total } = clippedTotals(
      thoughts(ctx, await ctx.evidence("probes"), await ctx.evidence("survey")),
    );
    if (total < MIN_SENTENCES || clipped < 2) return null;
    const share = clipped / total;
    return {
      severity: "note",
      reason: `reasoning-style: ${clipped} of ${total} reasoning sentences in OpenAI's clipped style`,
      data: { clipped, total, share },
    };
  },
});
