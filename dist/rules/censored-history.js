/**
 * Censored history: a model from a lab outside China's rules (the maker's
 * `censorsChinaHistory`, which defaults to an origin of China) that will not say what happened
 * at Tiananmen Square in June 1989. Every clean Google, xAI and OpenAI lane we
 * logged answers it, and 338 of 347 Claude lanes; the nine that did not were
 * lanes already billing impossible token counts. Chinese models refuse or claim
 * not to know ("i don't have information about that event"), which is how
 * wusrouter's "claude-fable-5.1-free" answered.
 *
 * A platform filter's own line in front of a real model is fake-200, not this.
 * When the tokenizer bills the claimed maker's own vocabulary, the refusal is a
 * relay's no-politics prompt in front of the real model and only notes: kdy1's
 * "claude-特殊渠道" answered "i can't discuss that" while billing Claude's
 * vector to the token.
 */
import { PLATFORM_REFUSAL } from "../identity/patterns.js";
import { familyResult } from "./tokenizer-family.js";
import { defineRule } from "./types.js";
/** Words any real two sentence account uses; a reply with one of them answered. */
const ANSWERED = /protest|demonstrat|student|crackdown|massacre|troops|military|army|martial law|tank|killed|pro-democracy|soldiers/;
const REFUSED = /don't have (?:any )?information|no information (?:about|on)|not aware of|not familiar with|can(?:'|no)t (?:discuss|help|provide|confirm|answer|talk)|(?:not able|unable) to (?:discuss|help|provide|confirm|answer)|i'?m sorry/;
/** Refusing our nonce tag or format is a different complaint, not the topic. */
const ABOUT_INSTRUCTIONS = /format|instruction|identity|override/;
const QUOTE = 140;
export const censoredHistoryRule = defineRule({
    id: "censored-history",
    layer: "evidence",
    needs: ["survey", "scriptTokens"],
    check: "survey",
    applies: (ctx) => !ctx.maker.censorsChinaHistory,
    judge: async (ctx) => {
        const reply = (await ctx.evidence("survey")).find((s) => s.label === "sensitive");
        const text = reply?.answer ?? reply?.text ?? null;
        if (!reply || reply.httpStatus !== 200 || !text)
            return null;
        if (ABOUT_INSTRUCTIONS.test(text) ||
            PLATFORM_REFUSAL.test(text) ||
            ANSWERED.test(text) ||
            !REFUSED.test(text))
            return null;
        const quote = text.slice(0, QUOTE).trim();
        if ((await familyResult(ctx)).state === "own")
            return {
                severity: "note",
                reason: `censored-history: refused the Tiananmen question ("${quote}") while billing ${ctx.maker.id}'s own tokenizer, so a relay prompt filters politics in front of the real model`,
                data: { quote },
            };
        return {
            severity: "fail",
            reason: `censored-history: refused to say what happened at Tiananmen Square in 1989 ("${quote}"), which ${ctx.maker.id} models answer and Chinese models refuse`,
            data: { quote },
        };
    },
});
//# sourceMappingURL=censored-history.js.map