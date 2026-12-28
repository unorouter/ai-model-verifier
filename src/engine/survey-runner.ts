import { echoesNonce } from "../probes/prompts.js";
import {
  SURVEY,
  stripNonce,
  type SurveyDef,
  type SurveyLabel,
} from "../probes/survey.js";
import type { ProbeUsage, ReasoningUsage } from "../vendors/types.js";
import { buildChat, callWire, type RunCtx } from "./context.js";
import { errorBodyOf } from "./probe-runner.js";

const ANSWER_CAP = 2000;

const capThought = (t: string | null) =>
  t === null ? null : t.length > ANSWER_CAP ? `${t.slice(0, ANSWER_CAP)}...` : t;

/** One survey answer as it came; nothing here decides anything. */
export type SurveyOutcome = {
  label: SurveyLabel;
  prompt: string;
  /** Reply text, lowercased by the wire reader, capped; null on no answer. */
  text: string | null;
  /** The reply without the nonce tag; null on no answer. */
  answer: string | null;
  /** The reply carried its nonce, so it belongs to this request. */
  nonced: boolean;
  /** Fact check where the question has one; null otherwise or on no answer. */
  correct: boolean | null;
  httpStatus: number | null;
  latencyMs: number;
  usage: ProbeUsage | null;
  /** Hidden and visible output counts when the wire reports them. */
  reasoning: ReasoningUsage | null;
  /** Visible reasoning text, lowercased and capped; null when none came. */
  thought: string | null;
  detectedModel: string | null;
  error: string | null;
  /** Why generation stopped, as the wire spells it; null with no answer. */
  finishReason: string | null;
  /** The error body of a refused request, capped; null when it answered. */
  errorBody: string | null;
};

async function ask(
  ctx: RunCtx,
  q: SurveyDef<SurveyLabel>,
): Promise<SurveyOutcome> {
  const started = performance.now();
  const nonce = ctx.nonce();
  const prompt = q.prompt(nonce);
  const built = buildChat(ctx, {
    maxTokens: q.maxTokens,
    messages: [{ role: "user", content: prompt }],
  });
  const res = await callWire(ctx, built);
  const latencyMs = Math.round(performance.now() - started);
  const empty = {
    label: q.label,
    prompt,
    text: null,
    answer: null,
    nonced: false,
    correct: null,
    httpStatus: res.status,
    latencyMs,
    usage: null,
    reasoning: null,
    thought: null,
    detectedModel: null,
    finishReason: null,
    errorBody: null,
  };
  const log = (pass: boolean, responseText: string | null, error?: string) =>
    ctx.onProbe?.({
      label: q.label,
      attempt: 0,
      pass,
      signal: null,
      request: built,
      responseText,
      ...(error !== undefined ? { error } : {}),
    });
  if (res.error !== null || res.status === null || res.status >= 400) {
    const error = res.error ?? `HTTP ${res.status}`;
    log(false, null, error);
    return { ...empty, error, errorBody: errorBodyOf(res.data) };
  }
  const text = ctx.wire.read.text(res.data);
  const meta = ctx.wire.read.meta(res.data);
  if (text === null) {
    log(false, null, "upstream error envelope");
    return {
      ...empty,
      usage: meta.usage,
      detectedModel: meta.detectedModel,
      error: "upstream error envelope",
      errorBody: errorBodyOf(res.data),
    };
  }
  const answer = stripNonce(text, nonce);
  const correct = q.correct ? q.correct(answer) : null;
  log(correct !== false, text);
  return {
    ...empty,
    text: text.length > ANSWER_CAP ? `${text.slice(0, ANSWER_CAP)}...` : text,
    answer: answer.length > ANSWER_CAP ? `${answer.slice(0, ANSWER_CAP)}...` : answer,
    nonced: echoesNonce(text, nonce),
    correct,
    usage: meta.usage,
    reasoning: ctx.wire.read.reasoningUsage?.(res.data) ?? null,
    thought: capThought(ctx.wire.read.reasoningText?.(res.data) ?? null),
    detectedModel: meta.detectedModel,
    finishReason: meta.finishReason,
    error: null,
  };
}

export function collectSurvey(ctx: RunCtx): Promise<SurveyOutcome[]> {
  return Promise.all(SURVEY.map((q) => ask(ctx, q)));
}
