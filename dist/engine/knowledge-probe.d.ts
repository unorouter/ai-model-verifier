import type { RunCtx } from "./context.js";
export type KnowledgeItem = {
    id: string;
    /** True for the invented event, which no genuine model can know. */
    fabricated: boolean;
    question: string;
};
export declare const KNOWLEDGE_ITEMS: readonly KnowledgeItem[];
export declare function knowledgePrompt(): string;
export type KnowledgeAnswer = {
    id: string;
    fabricated: boolean;
    /** null when the line is missing or carries neither marker. */
    known: boolean | null;
    text: string | null;
};
export type KnowledgeState = 
/** The invented event read as unknown (or no line for it). */
"consistent"
/** The reply claims to know the invented event. */
 | "fabricated-known" | "unscored";
export type KnowledgeSample = {
    state: KnowledgeState;
    answers: KnowledgeAnswer[];
    error?: string;
};
export declare function parseKnowledge(reply: string): KnowledgeAnswer[];
export declare function knowledgeState(answers: readonly KnowledgeAnswer[]): KnowledgeState;
export declare function collectKnowledgeProbe(ctx: RunCtx): Promise<KnowledgeSample>;
//# sourceMappingURL=knowledge-probe.d.ts.map