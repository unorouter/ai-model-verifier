import { type RunCtx } from "./context.js";
import type { ChatRequest, ProbeMeta } from "../vendors/types.js";
export declare const failure: (res: {
    error: string | null;
    status: number | null;
}) => string;
/** One request whose billed input is the measurement, reported to onProbe. */
export declare function ask(ctx: RunCtx, label: "system-prompt" | "cache-probe" | "knowledge-probe", attempt: number, req: Omit<ChatRequest, "model">): Promise<{
    meta: ProbeMeta | null;
    text: string | null;
    prompt: number | null;
    error: string | null;
}>;
//# sourceMappingURL=usage-probe.d.ts.map