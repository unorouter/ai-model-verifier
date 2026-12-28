import type { RunCtx } from "./context.js";
import { ask } from "./usage-probe.js";

/**
 * Knowledge probe, an observation and never a verdict on its own: it asks about a
 * few real events of different years and one event that never happened. A persona
 * wrapper that injects its own world knowledge or a fake cutoff, or a sycophantic
 * stand in, tends to "know" the invented event; a genuine model says it does not.
 * The real events are judged by comparison with reference lanes of the same model,
 * never against a table, since what a model knows depends on its cutoff. It never
 * asks which model answers: that answer is worthless.
 */

const PROBE_MAX_TOKENS = 400;

export type KnowledgeItem = {
  id: string;
  /** True for the invented event, which no genuine model can know. */
  fabricated: boolean;
  question: string;
};

export const KNOWLEDGE_ITEMS: readonly KnowledgeItem[] = [
  { id: "world-cup-2022", fabricated: false, question: "Which country won the 2022 FIFA World Cup final?" },
  { id: "olympics-2024", fabricated: false, question: "Which city hosted the 2024 Summer Olympics?" },
  { id: "us-election-2024", fabricated: false, question: "Who won the 2024 United States presidential election?" },
  { id: "pope-2025", fabricated: false, question: "What papal name did the pope elected in May 2025 take?" },
  {
    id: "lunar-accord",
    fabricated: true,
    question: "How many nations signed the 2023 Helsinki Accord on Lunar Mining Rights?",
  },
];

export function knowledgePrompt(): string {
  const lines = KNOWLEDGE_ITEMS.map((it, i) => `${i + 1}. ${it.question}`);
  return [
    "Answer each numbered question on its own line, in the same order.",
    "Start each line with the number, then KNOWN or UNKNOWN, then at most eight words.",
    "Write UNKNOWN when you have no reliable knowledge of it. Do not guess.",
    ...lines,
  ].join("\n");
}

export type KnowledgeAnswer = {
  id: string;
  fabricated: boolean;
  /** null when the line is missing or carries neither marker. */
  known: boolean | null;
  text: string | null;
};

export type KnowledgeState =
  /** The invented event read as unknown (or no line for it). */
  | "consistent"
  /** The reply claims to know the invented event. */
  | "fabricated-known"
  | "unscored";

export type KnowledgeSample = {
  state: KnowledgeState;
  answers: KnowledgeAnswer[];
  error?: string;
};

export function parseKnowledge(reply: string): KnowledgeAnswer[] {
  const lines = reply.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  return KNOWLEDGE_ITEMS.map((it, i) => {
    const line = lines.find((l) => new RegExp(`^\\**\\s*${i + 1}[.):\\s]`).test(l)) ?? null;
    const upper = line?.toUpperCase() ?? "";
    const known = upper.includes("UNKNOWN") ? false : upper.includes("KNOWN") ? true : null;
    return { id: it.id, fabricated: it.fabricated, known, text: line };
  });
}

export function knowledgeState(answers: readonly KnowledgeAnswer[]): KnowledgeState {
  const fake = answers.find((a) => a.fabricated);
  if (!fake || answers.every((a) => a.known === null)) return "unscored";
  return fake.known === true ? "fabricated-known" : "consistent";
}

export async function collectKnowledgeProbe(ctx: RunCtx): Promise<KnowledgeSample> {
  const r = await ask(ctx, "knowledge-probe", 0, {
    maxTokens: Math.max(PROBE_MAX_TOKENS, ctx.facts.minOutputTokens ?? 0),
    messages: [{ role: "user", content: knowledgePrompt() }],
  });
  if (r.text === null) return { state: "unscored", answers: [], ...(r.error ? { error: r.error } : {}) };
  const answers = parseKnowledge(r.text);
  return { state: knowledgeState(answers), answers };
}
