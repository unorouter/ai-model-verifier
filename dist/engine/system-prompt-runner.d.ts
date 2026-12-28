import type { RunCtx } from "./context.js";
export declare const SYSTEM_USER_PROMPT = "Reply with OK.";
/** About 150 tokens in every vocabulary we know, carrying its own nonce and code word. */
export declare function systemPromptFor(nonce: string, codeWord: string): string;
export type SystemPromptAttempt = {
    /** Input billed for the system prompt plus "Reply with OK.". */
    prompt: number | null;
    codeWord: string;
    /** The reply carries the code word. */
    followed: boolean | null;
    reply: string | null;
};
export type SystemPromptSample = {
    /** First attempt, then a recheck with a fresh nonce only when the code word was missing. */
    attempts: SystemPromptAttempt[];
    error?: string;
};
/**
 * A ~150 token system prompt with a fresh nonce and code word, then "Reply with OK.".
 * A relay that strips system messages bills a few tokens for it, one that prepends its
 * own agent preamble bills thousands, and one that routes the system message nowhere
 * answers without the code word. A missing code word is rechecked once with a new
 * nonce, since one reply can drop it by chance.
 */
export declare function collectSystemPrompt(ctx: RunCtx): Promise<SystemPromptSample>;
//# sourceMappingURL=system-prompt-runner.d.ts.map