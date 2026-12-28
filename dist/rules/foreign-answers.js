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
import { ANSWER_REFERENCE, answerReferenceGroup, } from "../models/answer-reference.js";
import { defineRule } from "./types.js";
/** A reference cell thinner than this is not trusted to say "never". */
const MIN_REFERENCE_SAMPLES = 300;
const FAIL_POINTS = 2;
export const foreignAnswersRule = defineRule({
    id: "foreign-answers",
    layer: "evidence",
    needs: ["answerFingerprint"],
    check: "answerFingerprint",
    applies: (ctx) => answerReferenceGroup(ctx.model) !== null,
    judge: async (ctx) => {
        const group = answerReferenceGroup(ctx.model);
        const ref = group ? ANSWER_REFERENCE[group] : undefined;
        const sample = await ctx.evidence("answerFingerprint");
        if (!ref || !sample)
            return null;
        const hits = [];
        let points = 0;
        for (const [label, cell] of Object.entries(sample.cells)) {
            const known = ref.cells[label];
            if (!known || known.samples < MIN_REFERENCE_SAMPLES)
                continue;
            for (const [answer, count] of Object.entries(cell.answers)) {
                if (count < 2 || known.answers.includes(answer))
                    continue;
                hits.push({ label, answer, count, of: cell.valid });
                points += count >= 3 ? 2 : 1;
            }
        }
        if (points < FAIL_POINTS)
            return null;
        const list = hits
            .map((h) => `${h.label} "${h.answer}" ${h.count}/${h.of}`)
            .join(", ");
        return {
            severity: "fail",
            reason: `foreign-answers: ${list}, answers genuine ${group} never gave in ${ref.lanes} lanes, so another model is behind the name`,
            data: { group, hits, points },
        };
    },
});
//# sourceMappingURL=foreign-answers.js.map