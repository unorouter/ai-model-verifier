/**
 * Foreign answers: a persona prompt can make any model say it is Claude, but
 * not change what it picks when asked to name a city or an animal. The answer
 * fingerprint battery asks each question a few times at temperature 1, and an
 * answer genuine Claude never gave in hundreds of samples (models/answer-reference.ts)
 * that comes back on repeat is the substitute's own taste showing.
 *
 * Scored per question: a never-seen answer twice is one point, three or more
 * times two points; two points fail. Replayed over the ledger (leave one lane
 * out) this flagged none of 158 genuine lanes, a Korean model sold as Claude
 * Sonnet 5.5 scored three (Seoul 3 of 3, lion 2 of 3), and every failed lane it
 * flagged had already failed on identity or censorship.
 */
export type ForeignAnswer = {
    label: string;
    answer: string;
    count: number;
    of: number;
};
export declare const foreignAnswersRule: import("./types.js").Rule<"foreign-answers", "answerFingerprint", "evidence">;
//# sourceMappingURL=foreign-answers.d.ts.map