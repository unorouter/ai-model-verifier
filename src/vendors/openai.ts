import { cachedOf, intOf, rec, strOf } from "../internal/utils.js";
import { normalizeBaseUrl } from "./base-url.js";
import {
  defineVendor,
  type ChatRequest,
  type ProbeMeta,
  type ReasoningUsage,
  type WireCtx,
} from "./types.js";

type OpenAIChatResponse = {
  error?: unknown;
  model?: string;
  choices?: Array<{
    finish_reason?: unknown;
    message?: {
      content?: string | Array<{ type?: string; text?: string }> | null;
      reasoning_content?: unknown;
      reasoning?: unknown;
      reasoning_details?: Array<{ text?: unknown; summary?: unknown }> | null;
    };
  }>;
  usage?: {
    prompt_tokens?: unknown;
    completion_tokens?: unknown;
    total_tokens?: unknown;
    prompt_tokens_details?: { cached_tokens?: unknown } | null;
    completion_tokens_details?: { reasoning_tokens?: unknown } | null;
  };
};

function chat(req: ChatRequest, ctx: WireCtx) {
  const min = ctx.facts.minOutputTokens;
  // Thinking models need room for hidden thought. OpenAI's own refuse
  // `max_tokens` and Google's accept either, so those two get
  // `max_completion_tokens`; the open-weight makers are sold through relays
  // that only know `max_tokens`, which is raised instead.
  const limit =
    min === null
      ? { max_tokens: req.maxTokens }
      : ctx.facts.maker === "openai" || ctx.facts.maker === "google"
        ? { max_completion_tokens: Math.max(req.maxTokens, min) }
        : { max_tokens: Math.max(req.maxTokens, min) };
  return {
    url: `${normalizeBaseUrl(ctx.baseUrl)}/v1/chat/completions`,
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${ctx.apiKey}`,
    },
    body: {
      model: req.model,
      ...limit,
      messages:
        req.system === undefined
          ? req.messages
          : [{ role: "system", content: req.system }, ...req.messages],
      ...(req.reasoningEffort ? { reasoning_effort: req.reasoningEffort } : {}),
      ...(req.temperature !== undefined
        ? { temperature: req.temperature }
        : {}),
      ...(req.topP !== undefined ? { top_p: req.topP } : {}),
      ...(req.seed !== undefined ? { seed: req.seed } : {}),
    },
  };
}

function text(data: unknown): string | null {
  const d: OpenAIChatResponse = rec(data) ?? {};
  if (d.error) return null;
  const content = d.choices?.[0]?.message?.content;
  if (typeof content === "string") return content.toLowerCase();
  if (Array.isArray(content))
    return content
      .filter((b) => b.type === "text")
      .map((b) => b.text ?? "")
      .join(" ")
      .toLowerCase();
  return null;
}

// Relays spell visible reasoning three ways: DeepSeek's reasoning_content,
// OpenRouter's reasoning string, and its reasoning_details array.
function reasoningText(data: unknown): string | null {
  const d: OpenAIChatResponse = rec(data) ?? {};
  const m = d.choices?.[0]?.message;
  if (!m) return null;
  const parts: string[] = [];
  for (const v of [m.reasoning_content, m.reasoning])
    if (typeof v === "string" && v.trim()) parts.push(v);
  for (const r of m.reasoning_details ?? [])
    for (const v of [r?.text, r?.summary])
      if (typeof v === "string" && v.trim()) parts.push(v);
  return parts.length > 0 ? parts.join(" ").toLowerCase() : null;
}

function meta(data: unknown): ProbeMeta {
  const d: OpenAIChatResponse = rec(data) ?? {};
  const u = d.usage;
  return {
    detectedModel: typeof d.model === "string" ? d.model : null,
    usage: u
      ? {
          prompt: intOf(u.prompt_tokens),
          completion: intOf(u.completion_tokens),
          total: intOf(u.total_tokens),
          ...cachedOf(
            u.prompt_tokens_details && typeof u.prompt_tokens_details === "object"
              ? u.prompt_tokens_details.cached_tokens
              : null,
          ),
        }
      : null,
    finishReason: strOf(d.choices?.[0]?.finish_reason),
  };
}

function reasoningUsage(data: unknown): ReasoningUsage | null {
  const d: OpenAIChatResponse = rec(data) ?? {};
  const u = d.usage;
  if (!u || typeof u !== "object") return null;
  const details = u.completion_tokens_details;
  const completion = intOf(u.completion_tokens);
  const reported = intOf(
    details && typeof details === "object" ? details.reasoning_tokens : null,
  );
  // Google's OpenAI-compatible endpoint counts thoughts only in total_tokens:
  // Gemini 3.6 Flash at high effort billed 40 prompt, 4 completion, 374 total.
  const prompt = intOf(u.prompt_tokens);
  const total = intOf(u.total_tokens);
  const hidden =
    prompt !== null && completion !== null && total !== null
      ? total - prompt - completion
      : 0;
  return {
    completion,
    reasoning:
      reported !== null && reported > 0
        ? reported
        : hidden > 0
          ? hidden
          : reported,
  };
}

export const openaiVendor = defineVendor({
  id: "openai",
  vendorName: "openai",
  envelope: "openai",
  fallbackWires: [],
  ops: { chat },
  read: { text, meta, reasoningUsage, reasoningText },
  defaultMaker: "openai",
});
