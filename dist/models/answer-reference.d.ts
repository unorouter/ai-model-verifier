/**
 * Every one-word answer genuine Claude gave to the answer fingerprint battery
 * (probes/answer-fingerprint.ts), pooled per model group from lanes whose
 * tokenizer matched Anthropic's and whose ladder passed. An answer missing
 * here was never seen in hundreds of genuine samples, which is what the
 * foreign-answers rule keys on. Generated from a consumer's fingerprint ledger.
 */
export type AnswerReference = {
    /** Genuine lanes pooled into the group. */
    lanes: number;
    cells: Record<string, {
        samples: number;
        answers: readonly string[];
    }>;
};
export declare const ANSWER_REFERENCE: Record<string, AnswerReference>;
/** The reference group a model id is judged against, if it has one. */
export declare function answerReferenceGroup(model: string): string | null;
//# sourceMappingURL=answer-reference.d.ts.map