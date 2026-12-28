/**
 * A lane whose proxy decodes the model's UTF-8 as Latin-1 turns every emoji and
 * math letter into debris (`ð\u009d\u0091\u009a`, `ðŸŒ™`, `â€”`). Roleplay prompts
 * are full of them, so users get unreadable replies the gateway bills as good
 * ones (a7 seller 3050, 2026-11-29). The probe asks for one such line back.
 *
 * Only unambiguous debris fails: a Latin-1 lead byte followed by a C1 control,
 * which no written language produces, the Windows-1252 shapes of emoji and
 * dashes, or the same bytes leaked as literal \u escapes. A reply that merely
 * drops the symbols is a note.
 */
export declare const ENCODING_PROMPT = "Copy this line back exactly, with nothing else: \uD835\uDCDC\uD835\uDCF8\uD835\uDCF8\uD835\uDCF7 \uD83C\uDF19 \u2728 caf\u00E9, na\u00EFve \u2014 \uD835\uDD11\uD835\uDD26\uD835\uDD24\uD835\uDD25\uD835\uDD31 \u2713";
export declare function findMojibake(text: string): string | null;
export declare const encodingMangledRule: import("./types.js").Rule<"encoding-mangled", "encodingReply", "evidence">;
//# sourceMappingURL=encoding-mangled.d.ts.map