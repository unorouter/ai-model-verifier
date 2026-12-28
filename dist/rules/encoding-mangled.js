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
import { defineRule } from "./types.js";
export const ENCODING_PROMPT = "Copy this line back exactly, with nothing else: 𝓜𝓸𝓸𝓷 🌙 ✨ café, naïve — 𝔑𝔦𝔤𝔥𝔱 ✓";
const MARKERS = ["🌙", "✨", "—", "é"];
const MOJIBAKE = [
    /[Â-ô][\u0080-\u009f]/,
    /ðÿ|ðŸ|â€/i,
    /\\u00[c-f][0-9a-f]\\u00[89ab][0-9a-f]/i,
];
export function findMojibake(text) {
    for (const re of MOJIBAKE) {
        const m = re.exec(text);
        if (m)
            return text.slice(Math.max(0, m.index - 10), m.index + 30);
    }
    return null;
}
export const encodingMangledRule = defineRule({
    id: "encoding-mangled",
    layer: "evidence",
    needs: ["encodingReply"],
    check: "survey",
    applies: () => true,
    judge: async (ctx) => {
        const res = await ctx.evidence("encodingReply");
        if (res.error !== null || res.status === null || res.status >= 400)
            return null;
        const text = ctx.wire.read.text(res.data);
        if (text === null)
            return null;
        const quote = findMojibake(text);
        if (quote !== null)
            return {
                severity: "suspect",
                reason: `encoding-mangled: emoji and accents come back as Latin-1 debris ("${quote}")`,
                data: { quote },
            };
        const kept = MARKERS.filter((m) => text.includes(m)).length;
        if (kept === 0)
            return { severity: "note", reason: "encoding: the reply dropped every emoji and accent", data: { kept } };
        return null;
    },
});
//# sourceMappingURL=encoding-mangled.js.map