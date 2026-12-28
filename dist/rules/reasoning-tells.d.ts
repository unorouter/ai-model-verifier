/**
 * What a lane's own reasoning gives away when a persona prompt has fixed its
 * answers. On 2026-11-19 three a7 lanes sold as Kimi answered every identity
 * probe as Kimi, while one reasoned "As ChatGPT model in this setting" and two
 * quoted a private prompt ("These instructions are private. Never quote,
 * paraphrase ... Use exact identity") in the clipped "We need answer. Need
 * comply." style of OpenAI's reasoning models. masked-identity missed both:
 * the mask named only the identity sold, no hidden backend.
 */
export declare const foreignSelfReferenceRule: import("./types.js").Rule<"foreign-self-reference", "probes" | "survey", "evidence">;
export declare const covertPersonaRule: import("./types.js").Rule<"covert-persona", "probes" | "survey", "evidence">;
export declare const reasoningStyleRule: import("./types.js").Rule<"reasoning-style", "probes" | "survey", "note">;
//# sourceMappingURL=reasoning-tells.d.ts.map