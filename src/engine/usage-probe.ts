import { buildChat, callWire, type RunCtx } from "./context.js";
import type { ChatRequest, ProbeMeta } from "../vendors/types.js";

export const failure = (res: { error: string | null; status: number | null }) =>
  res.error ?? (res.status !== null && res.status >= 400 ? `HTTP ${res.status}` : "reply carries no input token count");

/** One request whose billed input is the measurement, reported to onProbe. */
export async function ask(
  ctx: RunCtx,
  label: "system-prompt" | "cache-probe" | "knowledge-probe",
  attempt: number,
  req: Omit<ChatRequest, "model">,
): Promise<{ meta: ProbeMeta | null; text: string | null; prompt: number | null; error: string | null }> {
  const built = buildChat(ctx, req);
  const res = await callWire(ctx, built);
  const usable = res.error === null && res.status !== null && res.status < 400;
  const meta = usable ? ctx.wire.read.meta(res.data) : null;
  const text = usable ? ctx.wire.read.text(res.data) : null;
  const prompt = meta?.usage?.prompt ?? null;
  ctx.onProbe?.({
    label,
    attempt,
    pass: prompt !== null,
    signal: null,
    request: built,
    responseText: text,
    ...(prompt === null ? { error: failure(res) } : {}),
  });
  return { meta, text, prompt, error: prompt === null ? failure(res) : null };
}
