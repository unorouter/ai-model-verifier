import { type RunCtx } from "./context.js";
export declare const TOOL_SHAPE_PROMPT = "Use the tools to get the current weather in Paris in celsius and the current time in Tokyo. Call both tools.";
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
export declare function readToolCalls(envelope: string, data: unknown): {
    calls: ToolCallShape[];
    finishReason: string | null;
};
export declare const toolShapeFingerprint: (calls: readonly ToolCallShape[]) => string | null;
export declare function collectToolShapeProbe(ctx: RunCtx): Promise<ToolShapeSample>;
//# sourceMappingURL=tool-shape-probe.d.ts.map