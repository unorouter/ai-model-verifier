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
export declare const censoredHistoryRule: import("./types.js").Rule<"censored-history", "scriptTokens" | "survey", "evidence">;
//# sourceMappingURL=censored-history.d.ts.map