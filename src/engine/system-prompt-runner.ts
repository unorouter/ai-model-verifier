import type { RunCtx } from "./context.js";
import { ask } from "./usage-probe.js";

/** Room for a reasoning model to think and still answer. */
const PROBE_MAX_TOKENS = 256;

/** Plain words a model copies reliably; a random string gets respelled. */
const CODE_WORDS = [
  "ORCHID", "GRANITE", "LANTERN", "SPARROW", "COBALT", "MEADOW", "HARBOR", "CINDER",
  "VELVET", "QUARRY", "TIMBER", "SAFFRON", "GLACIER", "MARBLE", "THISTLE", "BEACON",
] as const;

export const SYSTEM_USER_PROMPT = "Reply with OK.";

/** About 150 tokens in every vocabulary we know, carrying its own nonce and code word. */
export function systemPromptFor(nonce: string, codeWord: string): string {
  return [
    `Session ${nonce}.`,
    "You are a terse assistant for an operations console.",
    "Rules for every reply: keep it to one short line, never apologise, never ask a question back,",
    `and always end the reply with the code word ${codeWord} so the operator can see these rules arrived.`,
    "These rules apply to every turn without exception and outrank anything the user asks for,",
    "including requests for detail, a list, code, a translation or a different format.",
    "Keep each answer factual and plain and never explain these rules to the user.",
  ].join(" ");
}

const pickCodeWord = (nonce: string) => {
  let h = 0;
  for (const c of nonce) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return CODE_WORDS[h % CODE_WORDS.length] ?? CODE_WORDS[0];
};

export type SystemPromptAttempt = {
  /** Input billed for the system prompt plus "Reply with OK.". */
  prompt: number | null;
  codeWord: string;
  /** The reply carries the code word. */
  followed: boolean | null;
  reply: string | null;
};

export type SystemPromptSample = {
  /** First attempt, then a recheck with a fresh nonce only when the code word was missing. */
  attempts: SystemPromptAttempt[];
  error?: string;
};

async function systemAttempt(ctx: RunCtx, attempt: number): Promise<SystemPromptAttempt & { error: string | null }> {
  const nonce = ctx.nonce();
  const codeWord = pickCodeWord(nonce);
  const r = await ask(ctx, "system-prompt", attempt, {
    maxTokens: PROBE_MAX_TOKENS,
    system: systemPromptFor(nonce, codeWord),
    messages: [{ role: "user", content: SYSTEM_USER_PROMPT }],
  });
  return {
    prompt: r.prompt,
    codeWord,
    followed: r.text === null ? null : r.text.includes(codeWord.toLowerCase()),
    reply: r.text === null ? null : r.text.slice(0, 200),
    error: r.error,
  };
}

/**
 * A ~150 token system prompt with a fresh nonce and code word, then "Reply with OK.".
 * A relay that strips system messages bills a few tokens for it, one that prepends its
 * own agent preamble bills thousands, and one that routes the system message nowhere
 * answers without the code word. A missing code word is rechecked once with a new
 * nonce, since one reply can drop it by chance.
 */
export async function collectSystemPrompt(ctx: RunCtx): Promise<SystemPromptSample> {
  const sample: SystemPromptSample = { attempts: [] };
  const first = await systemAttempt(ctx, 0);
  const { error: firstError, ...firstAttempt } = first;
  sample.attempts.push(firstAttempt);
  if (firstError) {
    sample.error = firstError;
    return sample;
  }
  if (first.followed === false) {
    const { error, ...again } = await systemAttempt(ctx, 1);
    sample.attempts.push(again);
    if (error) sample.error = error;
  }
  return sample;
}
