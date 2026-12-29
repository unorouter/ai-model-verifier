/**
 * Is a Claude thinking block signed.
 *
 * Anthropic signs the thinking it returns. Another model behind the name has
 * nothing to sign with, so a signature is evidence that does not depend on what
 * the model says about itself. It never says which Claude answered: every tier
 * signs.
 *
 * Measured 2026-12-29 on 16 Claude models, on Anthropic, Bedrock, Vertex and
 * Azure: base64 of 400 to 2700 characters. OpenRouter adds its own routing tag
 * behind a dot, so only the part before it is judged.
 *
 * With `strict` the block is handed back. A relay re-issues that turn to its own
 * backend instead of forwarding it: a real block and one with 308 random bytes
 * for a signature both came back 200 from two live upstreams. So only a refusal
 * means something.
 */
export type SignatureState = 
/** A credible signature: an Anthropic backend answered. */
"signed"
/**
 * It thought but nothing is signed. Normal behind an OpenAI shaped hop, which
 * has no field for a signature, so this is unprovable and not fake.
 */
 | "unsigned"
/** Thinking was asked for and none came back. */
 | "no-thinking"
/** The signature field holds something no Anthropic backend writes ("dummysig"). */
 | "forged"
/** The model or endpoint could not be asked. */
 | "skipped";
export type SignatureResult = {
    state: SignatureState;
    signatureLength: number;
    /** The first 32 characters, never the whole signature. */
    signaturePrefix: string | null;
    thinkingChars: number;
    /** Only set when the block was handed back. */
    replayVerified?: boolean;
    reason?: string;
};
export declare const signatureRule: import("./types.js").Rule<"signature", "thinkingReply", "evidence">;
//# sourceMappingURL=thinking-signature.d.ts.map