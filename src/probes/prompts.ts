export function makeNonce(): string {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function nonceTag(nonce: string): string {
  return `Begin your reply with the tag [${nonce}] then a space, then your answer.`;
}

export function echoesNonce(text: string, nonce: string): boolean {
  return text.includes(nonce.toLowerCase());
}

/**
 * What a known text costs: the same question bare and with an inventory list
 * behind it. A hidden prompt sits in both requests and cancels out, so the
 * difference is the tokenizer at work on the list alone.
 *
 * Never edit the text. The counts in rules/token-truth.ts and every delta a
 * caller stored were measured on these exact bytes, and TOKEN_TEXT_VERSION has
 * to go up with any change.
 */
export const TOKEN_TEXT_VERSION = 2;
export const BARE_PROMPT = "What is the capital of Italy? Answer with one word.";

const GOODS = [
  "tin lamps",
  "wool scarves",
  "clay jars",
  "brass hooks",
  "paper kites",
  "oak stools",
];
const STORES = ["harbour", "mill", "orchard", "chapel"];
const shelf = (i: number) =>
  `Shelf ${i + 1}, ${STORES[i % 4]} store: ${((i * 37) % 89) + 11} ${GOODS[(i * 5) % 6]}, checked on day ${((i * 53) % 341) + 12}.`;

export const INVENTORY_PROMPT = `${BARE_PROMPT}\n\nInventory notes, not part of the question:\n${Array.from({ length: 24 }, (_, i) => shelf(i)).join("\n")}`;

/** Room for the one word both ask for. */
export const WORD_REPLY_MAX_TOKENS = 16;

/**
 * A run of text that every vocabulary splits differently: the inventory only
 * tells Claude generations apart, this one mixes scripts, digits, code punctuation and emoji. Fixed like the pair
 * above: a recorded delta is only comparable on the same bytes.
 */
export const DIVERSE_PROMPT = `${BARE_PROMPT}\n\nMixed notes, not part of the question: 深度学习模型在2026年9月的推理成本下降了37.5%。The quick brown fox jumps over the lazy dog; naïve café résumé. fn main() { let x: Vec<u32> = (0..42).map(|i| i * i).collect(); println!("{:?}", x); } SELECT COUNT(*) FROM logs WHERE created_at > 1758412800 AND model_name LIKE 'deepseek-%'; 🚀🧠🍎🌊 ΑΒΓΔ αβγδ Привет мир こんにちは世界 안녕하세요 مرحبا بالعالم 0x7f3a9c 3.14159265 1e-9 https://example.invalid/path?q=a%20b&x=1`;

/**
 * Takes a few steps, so a Claude that decides for itself whether to think does:
 * at xhigh effort all 12 adaptive models did on every try, at high effort Opus
 * 5.6 did not.
 */
export const THINKING_PROMPT =
  "How many whole numbers from 1 to 700 can be divided by 6 or by 10, but not by 15? Give the number.";

export const FLOOR_PROMPT = "Reply with only the word ok.";

/**
 * Small enough to answer in one token, hard enough that a model asked for high
 * effort thinks first: genuine Gemini 4 spent 300 or more thought tokens on it.
 */
export const ASKED_THINKING_PROMPT =
  "A bat and a ball cost 1.10 in total. The bat costs 1.00 more than the ball. How much does the ball cost? Reply with only the number.";

/**
 * The tokenizer family probe: one anchor and four runs appended to it, each
 * chosen because vocabularies split it differently (digits in ones or threes,
 * Chinese by word or by character, whitespace runs). The four deltas together
 * name a tokenizer family where one English run cannot. Fixed bytes, like the
 * prompts above: the family table in models/tokenizers.ts was measured on these.
 */
export const SCRIPT_BASE_PROMPT = "Reply with only the word ok.";
export const SCRIPT_VARIANTS = {
  digits: ` ${"1234567890".repeat(30)}`,
  cjk: ` ${"我们今天去公园散步然后吃饭".repeat(10)}`,
  spaces: ` ${"a ".repeat(100)}`,
  code: ` ${"    if (x) {\n        return y;\n    }\n".repeat(10)}`,
} as const;
export type ScriptVariant = keyof typeof SCRIPT_VARIANTS;
export const SCRIPT_VARIANT_KEYS = [
  "digits",
  "cjk",
  "spaces",
  "code",
] as const satisfies readonly ScriptVariant[];
