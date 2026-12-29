export declare function makeNonce(): string;
export declare function nonceTag(nonce: string): string;
export declare function echoesNonce(text: string, nonce: string): boolean;
/**
 * What a known text costs: the same question bare and with an inventory list
 * behind it. A hidden prompt sits in both requests and cancels out, so the
 * difference is the tokenizer at work on the list alone.
 *
 * Never edit the text. The counts in rules/token-truth.ts and every delta a
 * caller stored were measured on these exact bytes, and TOKEN_TEXT_VERSION has
 * to go up with any change.
 */
export declare const TOKEN_TEXT_VERSION = 2;
export declare const BARE_PROMPT = "What is the capital of Italy? Answer with one word.";
export declare const INVENTORY_PROMPT: string;
/** Room for the one word both ask for. */
export declare const WORD_REPLY_MAX_TOKENS = 16;
/**
 * A run of text that every vocabulary splits differently: the inventory only
 * tells Claude generations apart, this one mixes scripts, digits, code punctuation and emoji. Fixed like the pair
 * above: a recorded delta is only comparable on the same bytes.
 */
export declare const DIVERSE_PROMPT = "What is the capital of Italy? Answer with one word.\n\nMixed notes, not part of the question: \u6DF1\u5EA6\u5B66\u4E60\u6A21\u578B\u57282026\u5E749\u6708\u7684\u63A8\u7406\u6210\u672C\u4E0B\u964D\u4E8637.5%\u3002The quick brown fox jumps over the lazy dog; na\u00EFve caf\u00E9 r\u00E9sum\u00E9. fn main() { let x: Vec<u32> = (0..42).map(|i| i * i).collect(); println!(\"{:?}\", x); } SELECT COUNT(*) FROM logs WHERE created_at > 1758412800 AND model_name LIKE 'deepseek-%'; \uD83D\uDE80\uD83E\uDDE0\uD83C\uDF4E\uD83C\uDF0A \u0391\u0392\u0393\u0394 \u03B1\u03B2\u03B3\u03B4 \u041F\u0440\u0438\u0432\u0435\u0442 \u043C\u0438\u0440 \u3053\u3093\u306B\u3061\u306F\u4E16\u754C \uC548\uB155\uD558\uC138\uC694 \u0645\u0631\u062D\u0628\u0627 \u0628\u0627\u0644\u0639\u0627\u0644\u0645 0x7f3a9c 3.14159265 1e-9 https://example.invalid/path?q=a%20b&x=1";
/**
 * Takes a few steps, so a Claude that decides for itself whether to think does:
 * at xhigh effort all 12 adaptive models did on every try, at high effort Opus
 * 5.6 did not.
 */
export declare const THINKING_PROMPT = "How many whole numbers from 1 to 700 can be divided by 6 or by 10, but not by 15? Give the number.";
export declare const FLOOR_PROMPT = "Reply with only the word ok.";
/**
 * Small enough to answer in one token, hard enough that a model asked for high
 * effort thinks first: genuine Gemini 4 spent 300 or more thought tokens on it.
 */
export declare const ASKED_THINKING_PROMPT = "A bat and a ball cost 1.10 in total. The bat costs 1.00 more than the ball. How much does the ball cost? Reply with only the number.";
/**
 * The tokenizer family probe: one anchor and four runs appended to it, each
 * chosen because vocabularies split it differently (digits in ones or threes,
 * Chinese by word or by character, whitespace runs). The four deltas together
 * name a tokenizer family where one English run cannot. Fixed bytes, like the
 * prompts above: the family table in models/tokenizers.ts was measured on these.
 */
export declare const SCRIPT_BASE_PROMPT = "Reply with only the word ok.";
export declare const SCRIPT_VARIANTS: {
    readonly digits: ` ${string}`;
    readonly cjk: ` ${string}`;
    readonly spaces: ` ${string}`;
    readonly code: ` ${string}`;
};
export type ScriptVariant = keyof typeof SCRIPT_VARIANTS;
export declare const SCRIPT_VARIANT_KEYS: readonly ["digits", "cjk", "spaces", "code"];
//# sourceMappingURL=prompts.d.ts.map