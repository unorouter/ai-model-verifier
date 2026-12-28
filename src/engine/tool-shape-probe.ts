import { buildChat, callWire, type RunCtx } from "./context.js";
import { isRecord } from "../internal/utils.js";

/**
 * Tool call shape, an observation and never a verdict on its own: one fixed request
 * with two tools, and how the reply calls them (how many calls, in which order,
 * argument key order, compact or spaced argument JSON, call id style). The same
 * model answers this the same way on every honest lane, so a lane is compared with
 * reference lanes of its model by the caller. Text probes misjudge honest lanes
 * that carry an account line far more often than a tool call shape does.
 */

const PROBE_MAX_TOKENS = 512;

export const TOOL_SHAPE_PROMPT =
  "Use the tools to get the current weather in Paris in celsius and the current time in Tokyo. Call both tools.";

const TOOLS = [
  {
    name: "get_weather",
    description: "Current weather for a city.",
    parameters: {
      type: "object",
      properties: {
        city: { type: "string", description: "City name" },
        unit: { type: "string", enum: ["celsius", "fahrenheit"] },
      },
      required: ["city", "unit"],
    },
  },
  {
    name: "get_time",
    description: "Current local time in an IANA timezone.",
    parameters: {
      type: "object",
      properties: { timezone: { type: "string", description: "IANA timezone, e.g. Europe/Paris" } },
      required: ["timezone"],
    },
  },
] as const;

function toolsFor(envelope: string): Record<string, unknown> {
  if (envelope === "anthropic")
    return { tools: TOOLS.map((t) => ({ name: t.name, description: t.description, input_schema: t.parameters })) };
  if (envelope === "gemini")
    return {
      tools: [{ functionDeclarations: TOOLS.map((t) => ({ name: t.name, description: t.description, parameters: t.parameters })) }],
    };
  return {
    tools: TOOLS.map((t) => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.parameters } })),
  };
}

export type ToolCallShape = {
  name: string;
  /** Argument keys in the order the reply wrote them. */
  keys: string[];
  /** The raw argument string had no spaces after separators (OpenAI wire only). */
  compact: boolean | null;
  /** Call id with its unique tail cut ("call_", "toolu_", "" when absent). */
  idStyle: string;
};

export type ToolShapeSample = {
  calls: ToolCallShape[];
  finishReason: string | null;
  /** Stable text of the shape, for comparing lanes of one model. */
  fingerprint: string | null;
  error?: string;
};

const idStyleOf = (id: unknown) => (typeof id === "string" ? (id.match(/^[a-z]+[_-]/i)?.[0] ?? "other") : "");

function keysOf(args: unknown): { keys: string[]; compact: boolean | null } {
  if (typeof args === "string") {
    try {
      const parsed: unknown = JSON.parse(args);
      return { keys: isRecord(parsed) ? Object.keys(parsed) : [], compact: !/[:,]\s/.test(args) };
    } catch {
      return { keys: [], compact: null };
    }
  }
  return { keys: isRecord(args) ? Object.keys(args) : [], compact: null };
}

export function readToolCalls(envelope: string, data: unknown): { calls: ToolCallShape[]; finishReason: string | null } {
  if (!isRecord(data)) return { calls: [], finishReason: null };
  if (envelope === "anthropic") {
    const content = Array.isArray(data.content) ? data.content : [];
    const calls = content
      .filter((b): b is Record<string, unknown> => isRecord(b) && b.type === "tool_use")
      .map((b) => ({ name: String(b.name ?? ""), ...keysOf(b.input), idStyle: idStyleOf(b.id) }));
    return { calls, finishReason: typeof data.stop_reason === "string" ? data.stop_reason : null };
  }
  if (envelope === "gemini") {
    const cand = Array.isArray(data.candidates) && isRecord(data.candidates[0]) ? data.candidates[0] : null;
    const content = cand && isRecord(cand.content) ? cand.content : null;
    const parts = content && Array.isArray(content.parts) ? content.parts : [];
    const calls = parts
      .filter((p): p is Record<string, unknown> => isRecord(p) && isRecord(p.functionCall))
      .map((p) => {
        const fc = isRecord(p.functionCall) ? p.functionCall : {};
        return { name: String(fc.name ?? ""), ...keysOf(fc.args), idStyle: idStyleOf(fc.id) };
      });
    return { calls, finishReason: cand && typeof cand.finishReason === "string" ? cand.finishReason : null };
  }
  const choice = Array.isArray(data.choices) && isRecord(data.choices[0]) ? data.choices[0] : null;
  const message = choice && isRecord(choice.message) ? choice.message : null;
  const raw = message && Array.isArray(message.tool_calls) ? message.tool_calls : [];
  const calls = raw
    .filter((c): c is Record<string, unknown> => isRecord(c))
    .map((c) => {
      const fn = isRecord(c.function) ? c.function : {};
      return { name: String(fn.name ?? ""), ...keysOf(fn.arguments), idStyle: idStyleOf(c.id) };
    });
  return { calls, finishReason: choice && typeof choice.finish_reason === "string" ? choice.finish_reason : null };
}

export const toolShapeFingerprint = (calls: readonly ToolCallShape[]): string | null =>
  calls.length === 0
    ? null
    : calls.map((c) => `${c.name}(${c.keys.join(",")})${c.compact === null ? "" : c.compact ? "c" : "s"}${c.idStyle}`).join("|");

export async function collectToolShapeProbe(ctx: RunCtx): Promise<ToolShapeSample> {
  const built = buildChat(ctx, {
    maxTokens: Math.max(PROBE_MAX_TOKENS, ctx.facts.minOutputTokens ?? 0),
    messages: [{ role: "user", content: TOOL_SHAPE_PROMPT }],
  });
  const body = isRecord(built.body) ? { ...built.body, ...toolsFor(ctx.wire.envelope) } : built.body;
  const req = { ...built, body };
  const res = await callWire(ctx, req);
  const ok = res.error === null && res.status !== null && res.status < 400;
  const { calls, finishReason } = ok ? readToolCalls(ctx.wire.envelope, res.data) : { calls: [], finishReason: null };
  ctx.onProbe?.({
    label: "tool-shape-probe",
    attempt: 0,
    pass: calls.length > 0,
    signal: null,
    request: req,
    responseText: ok ? ctx.wire.read.text(res.data) : null,
    ...(ok ? {} : { error: res.error ?? `HTTP ${res.status}` }),
  });
  return {
    calls,
    finishReason,
    fingerprint: toolShapeFingerprint(calls),
    ...(ok ? {} : { error: res.error ?? `HTTP ${res.status ?? "?"}` }),
  };
}
