import { type ChatRequest, type ProbeMeta, type ReasoningUsage, type WireCtx } from "./types.js";
declare function chat(req: ChatRequest, ctx: WireCtx): {
    url: string;
    headers: {
        "content-type": string;
        "x-goog-api-key": string;
    };
    body: {
        systemInstruction?: {
            parts: {
                text: string;
            }[];
        } | undefined;
        contents: {
            role: string;
            parts: readonly unknown[];
        }[];
        generationConfig: {
            maxOutputTokens: number;
            temperature?: number | undefined;
            topP?: number | undefined;
            seed?: number | undefined;
            thinkingConfig?: {
                thinkingLevel: "high";
                includeThoughts: boolean;
            } | undefined;
        };
    };
};
declare function text(data: unknown): string | null;
declare function reasoningText(data: unknown): string | null;
declare function meta(data: unknown): ProbeMeta;
declare function reasoningUsage(data: unknown): ReasoningUsage | null;
export declare const geminiVendor: {
    readonly id: "gemini";
    readonly vendorName: "google";
    readonly envelope: "gemini";
    readonly fallbackWires: readonly ["openai"];
    readonly ops: {
        readonly chat: typeof chat;
    };
    readonly read: {
        readonly text: typeof text;
        readonly meta: typeof meta;
        readonly reasoningUsage: typeof reasoningUsage;
        readonly reasoningText: typeof reasoningText;
    };
    readonly defaultMaker: "google";
};
export {};
//# sourceMappingURL=gemini.d.ts.map