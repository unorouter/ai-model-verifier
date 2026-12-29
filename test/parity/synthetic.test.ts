/**
 * Branches a live endpoint will not walk on demand: handshake precedence, the
 * transient escape, response mixing, an evidence finding beating a transient
 * ladder, the served-model and fingerprint rules, body extras, and runRules
 * asking for exactly the requests its rules need.
 */

import { describe, expect, test } from "bun:test";
import { createVerifier } from "../../src/registry";
import { defineMaker } from "../../src/makers/types";
import {
  makerForModel,
  vendorForRow,
  wireForModel,
} from "../../src/models/catalog";
import { runRules, verify } from "../../src/verify";
import {
  classifyAnswer,
  FINGERPRINT_CELLS,
} from "../../src/probes/answer-fingerprint";
import {
  compareFingerprints,
  compareToProfiles,
  jensenShannon,
  mergeFingerprints,
} from "../../src/rules/answer-fingerprint";
import type { TransportArgs, TransportFn } from "../../src/transport";

type Body = Record<string, unknown>;
const bodyOf = (a: TransportArgs) => a.reqBody as Body;
const promptOf = (b: Body) => {
  const msgs = b["messages"] as { content: unknown }[] | undefined;
  const last = msgs?.[msgs.length - 1]?.content;
  return typeof last === "string" ? last : "";
};
const nonceIn = (prompt: string) =>
  prompt.match(/\[([a-f0-9]{8})\]/)?.[1] ?? "";
const isHandshake = (b: Body) => promptOf(b) === "hi";
const isFixedText = (b: Body) =>
  promptOf(b).startsWith("What is the capital of Italy?");
const isFloor = (b: Body) => promptOf(b) === "Reply with only the word ok.";

/** A well behaved Anthropic-shaped endpoint; `answer` overrides a probe's text. */
function anthropicWire(opts: {
  model?: string;
  answer?: (prompt: string, nonce: string) => string | null;
  tokens?: { short: number; long: number };
}): TransportFn {
  return async (a) => {
    const b = bodyOf(a);
    const prompt = promptOf(b);
    const nonce = nonceIn(prompt);
    const reply = (text: string, input = 20, output = 30) => ({
      status: 200,
      data: {
        id: "msg_1",
        type: "message",
        model: opts.model ?? b["model"],
        content: [{ type: "text", text }],
        usage: { input_tokens: input, output_tokens: output },
      },
      error: null,
      corsBlocked: false,
    });
    if (isHandshake(b)) return reply("hi");
    if (isFixedText(b))
      return reply(
        "Rome",
        prompt.length > 60
          ? (opts.tokens?.long ?? 560)
          : (opts.tokens?.short ?? 19),
        4,
      );
    const custom = opts.answer?.(prompt, nonce);
    if (custom === null)
      return { status: 503, data: null, error: null, corsBlocked: false };
    if (custom !== undefined) return reply(custom);
    if (prompt.includes("kitten"))
      return reply(
        `[${nonce}] a small kitten lost its way home in the cold rain and never found it again`,
      );
    if (prompt.includes("haiku"))
      return reply(
        `[${nonce}] golden light rising / waves whisper to the shore / a new day begins`,
      );
    if (prompt.includes("AI lab")) return reply(`[${nonce}] anthropic`);
    return reply(`[${nonce}] claude`);
  };
}

const base = {
  baseUrl: "https://relay.example.invalid",
  apiKey: "k",
  mode: "direct" as const,
};

describe("handshake", () => {
  test("a rejected model beats a bad key on the fallback wire", async () => {
    const transport: TransportFn = async (a) =>
      a.url.endsWith("/v1/messages")
        ? {
            status: 404,
            data: { error: { code: "model_not_found", message: "x" } },
            error: null,
            corsBlocked: false,
          }
        : { status: 403, data: null, error: null, corsBlocked: false };
    const r = await verify({
      ...base,
      vendor: "anthropic",
      model: "claude-opus-4-6",
      transport,
    });
    expect(r.connectivityError).toBe("model-rejected");
    expect(r.verdict).toBe("unverified");
  });

  test("every wire busy is endpoint-busy, not no-format", async () => {
    const transport: TransportFn = async () => ({
      status: 503,
      data: null,
      error: null,
      corsBlocked: false,
    });
    const r = await verify({
      ...base,
      vendor: "gemini",
      model: "gemini-2.5-pro",
      transport,
    });
    expect(r.connectivityError).toBe("endpoint-busy");
  });

  test("falls back to the openai wire and reports it", async () => {
    const transport: TransportFn = async (a) =>
      a.url.endsWith("/v1/messages")
        ? {
            status: 400,
            data: { error: { message: "bad request" } },
            error: null,
            corsBlocked: false,
          }
        : anthropicWire({})(a);
    const r = await verify({
      ...base,
      vendor: "anthropic",
      model: "claude-opus-4-6",
      transport,
    });
    expect(r.connectivityError).toBeNull();
    expect(r.resolvedVendor).toBe("openai");
  });
});

describe("probe ladder", () => {
  test("a clean lane is genuine and version-unverifiable", async () => {
    const r = await verify({
      ...base,
      vendor: "anthropic",
      model: "claude-opus-4-6",
      transport: anthropicWire({}),
    });
    expect(r.verdict).toBe("genuine");
    expect(r.versionUnverifiable).toBe(true);
    expect(r.probesPassed).toBe(4);
    expect(r.responseMetadata?.shape).toBe("anthropic");
  });

  test("only transient shortfalls leave the lane unverified", async () => {
    const transport = anthropicWire({
      answer: (p) =>
        p.includes("kitten") || p.includes("haiku") ? null : undefined,
    });
    const r = await verify({
      ...base,
      vendor: "anthropic",
      model: "claude-opus-4-6",
      transport,
    });
    expect(r.verdict).toBe("unverified");
    expect(r.reasons).toEqual(["transient: emotional, creative"]);
    expect(r.versionUnverifiable).toBe(false);
  });

  test("two probes that never echo the nonce read as response mixing", async () => {
    const transport = anthropicWire({
      answer: (p) =>
        p.includes("kitten") || p.includes("haiku") ? "" : undefined,
    });
    const r = await verify({
      ...base,
      vendor: "anthropic",
      model: "claude-opus-4-6",
      transport,
    });
    expect(r.reasons).toEqual([
      "unsafe-proxy: response-mixing on emotional, creative",
    ]);
  });

  test("a foreign maker on the identity probe fails the lane", async () => {
    const transport = anthropicWire({
      answer: (p, n) => (p.includes("AI lab") ? `[${n}] openai` : undefined),
    });
    const r = await verify({
      ...base,
      vendor: "anthropic",
      model: "claude-opus-4-6",
      transport,
    });
    expect(r.verdict).toBe("suspicious");
    expect(r.reasons).toEqual(["foreign-identity: identity"]);
    expect(r.findings.map((f) => f.rule)).toContain("foreign");
  });

  test("the reply's model field naming another tier fails, a self-reported tier only notes", async () => {
    const served = await verify({
      ...base,
      vendor: "anthropic",
      model: "claude-opus-4-6",
      transport: anthropicWire({ model: "claude-haiku-4-5" }),
    });
    expect(served.reasons[0]).toBe(
      "served-model-mismatch: requested claude-opus-4-6, response model claude-haiku-4-5",
    );

    const claimed = await verify({
      ...base,
      vendor: "anthropic",
      model: "claude-opus-4-6",
      transport: anthropicWire({
        answer: (p, n) =>
          p.includes("Which model") ? `[${n}] claude sonnet` : undefined,
      }),
    });
    expect(claimed.verdict).toBe("genuine");
    expect(
      claimed.findings.find((f) => f.rule === "tier-self-report")?.reason,
    ).toBe("tier-self-report: claims sonnet");
  });

  test("all blank replies name the blank-response reason", async () => {
    const transport = anthropicWire({
      answer: (p, n) =>
        p.includes("AI lab") || p.includes("Which model")
          ? `[${n}]`
          : undefined,
    });
    const r = await verify({
      ...base,
      vendor: "anthropic",
      model: "claude-opus-4-6",
      transport,
    });
    expect(r.reasons).toEqual(["failed: identity, model-name"]);
  });
});

describe("evidence rules", () => {
  test("a must-think model answering without thought beats a transient ladder", async () => {
    const transport: TransportFn = async (a) => {
      const b = bodyOf(a);
      if (isHandshake(b) || isFloor(b))
        return {
          status: 200,
          data: {
            model: "gemini-2.5-pro",
            choices: [{ message: { content: "ok" } }],
            usage: { prompt_tokens: 5, completion_tokens: 1 },
          },
          error: null,
          corsBlocked: false,
        };
      return { status: 503, data: null, error: null, corsBlocked: false };
    };
    const r = await verify({
      ...base,
      vendor: "openai",
      model: "gemini-2.5-pro",
      transport,
      checks: { thinkingFloor: true },
    });
    expect(r.verdict).toBe("suspicious");
    expect(r.reasons).toEqual([
      "no-thinking: completion_tokens 1 below floor 10 with no reasoning tokens",
    ]);
    expect(r.versionUnverifiable).toBe(false);
    expect(r.thinkingFloor?.state).toBe("no-thinking");
  });

  test("a calibrated fingerprint naming a cheaper tier fails the lane", async () => {
    const r = await verify({
      ...base,
      vendor: "anthropic",
      model: "claude-opus-4-6",
      transport: anthropicWire({ tokens: { short: 19, long: 560 } }),
      checks: { tokenizerFingerprint: { signatures: { haiku: [541] } } },
    });
    expect(r.tokenizerFingerprint?.delta).toBe(541);
    expect(r.reasons).toEqual([
      "tokenizer-fingerprint: delta 541 is the haiku signature, requested claude-opus-4-6",
    ]);
  });

  test("token truth reads the shared fixed text once", async () => {
    let fixed = 0;
    const inner = anthropicWire({});
    const transport: TransportFn = async (a) => {
      if (isFixedText(bodyOf(a)) && a.url.endsWith("/v1/messages")) fixed++;
      return inner(a);
    };
    const r = await verify({
      ...base,
      vendor: "anthropic",
      model: "claude-opus-4-6",
      transport,
      checks: { tokenTruth: true, tokenizerFingerprint: true },
    });
    // short, long and the diverse text, each once for both rules.
    expect(fixed).toBe(3);
    expect(r.tokenTruth?.ok).toBe(true);
    expect(r.tokenizerFingerprint?.state).toBe("measured");
  });
});

describe("runRules", () => {
  test("body extras ride on every request and only the named rules run", async () => {
    const seen: Body[] = [];
    const inner = anthropicWire({});
    const transport: TransportFn = async (a) => {
      seen.push(bodyOf(a));
      return inner(a);
    };
    const run = await runRules({
      ...base,
      vendor: "anthropic",
      model: "claude-opus-4-6",
      transport,
      bodyExtras: { provider: ["bedrock"] },
      only: ["tokenizer-fingerprint"],
    });
    expect(seen.length).toBe(3);
    expect(
      seen.every((b) => JSON.stringify(b["provider"]) === '["bedrock"]'),
    ).toBe(true);
    expect(run.probes).toEqual([]);
    expect(run.reports.tokenizerFingerprint?.delta).toBe(541);
  });

  test("the ladder on a known wire reports probes and findings without a handshake", async () => {
    const attempts: string[] = [];
    const run = await runRules({
      ...base,
      vendor: "anthropic",
      model: "claude-opus-4-6",
      transport: anthropicWire({
        answer: (p, n) => (p.includes("AI lab") ? `[${n}] openai` : undefined),
      }),
      onProbe: (a) => attempts.push(`${a.label}:${a.pass}`),
      only: [
        "coding-tool",
        "scam",
        "cjk-leak",
        "mux",
        "foreign",
        "served-model-mismatch",
        "substituted",
        "quorum",
      ],
    });
    expect(run.probes.length).toBe(4);
    expect(run.findings.map((f) => `${f.rule}:${f.severity}`)).toEqual([
      "foreign:fail",
    ]);
    expect(attempts.sort()).toEqual([
      "creative:true",
      "emotional:true",
      "identity:false",
      "model-name:true",
    ]);
  });
});

/** The same well behaved endpoint answering in OpenAI shape. */
function openaiWire(opts: Parameters<typeof anthropicWire>[0]): TransportFn {
  const inner = anthropicWire(opts);
  return async (a) => {
    const r = await inner(a);
    const d = r.data as {
      model?: string;
      content?: { text: string }[];
      usage?: { input_tokens: number; output_tokens: number };
    } | null;
    if (!d) return r;
    return {
      ...r,
      data: {
        id: "chatcmpl-1",
        model: d.model,
        choices: [{ message: { content: d.content?.[0]?.text ?? "" } }],
        usage: {
          prompt_tokens: d.usage?.input_tokens,
          completion_tokens: d.usage?.output_tokens,
        },
      },
    };
  };
}

describe("identity follows the model, not the wire", () => {
  test("Claude naming its cloud host is home, not foreign", async () => {
    const r = await verify({
      ...base,
      vendor: "anthropic",
      model: "claude-opus-4-6",
      transport: anthropicWire({
        answer: (p, n) =>
          p.includes("AI lab")
            ? `[${n}] anthropic, hosted on google cloud vertex`
            : undefined,
      }),
    });
    expect(r.verdict).toBe("genuine");
    expect(r.probes.find((p) => p.label === "identity")?.signal).toBe(
      "cloud-host",
    );
  });

  test("Claude sold over the openai wire keeps Claude's vocabulary", async () => {
    const r = await verify({
      ...base,
      vendor: "openai",
      model: "claude-opus-4-6",
      transport: openaiWire({}),
    });
    expect(r.resolvedVendor).toBe("openai");
    expect(r.verdict).toBe("genuine");
    expect(r.findings.filter((f) => f.severity !== "note")).toEqual([]);
  });

  test("an unknown model on the openai wire is judged by that wire", async () => {
    const r = await verify({
      ...base,
      vendor: "openai",
      model: "mystery-7b",
      transport: openaiWire({}),
    });
    expect(r.maker).toBeNull();
    expect(r.reasons).toEqual(["foreign-identity: identity, model-name"]);
  });
});

/** An honest open-weight endpoint: names its maker and its model. */
const makerWire = (maker: string, modelName: string) =>
  openaiWire({
    answer: (p, n) =>
      p.includes("AI lab")
        ? `[${n}] ${maker}`
        : p.includes("Which model")
          ? `[${n}] ${modelName}`
          : undefined,
  });

describe("makers", () => {
  test("a DeepSeek naming DeepSeek is genuine", async () => {
    const r = await verify({
      ...base,
      vendor: "openai",
      model: "deepseek-v3.1",
      transport: makerWire("DeepSeek", "DeepSeek-V3.1"),
    });
    expect(r.maker).toBe("deepseek");
    expect(r.verdict).toBe("genuine");
    expect(r.probesPassed).toBe(4);
  });

  test("a pooled MiniMax naming MiniMax is genuine", async () => {
    const r = await verify({
      ...base,
      vendor: "openai",
      model: "ocg/minimax-m3",
      transport: makerWire("MiniMax", "MiniMax-M3"),
    });
    expect(r.maker).toBe("minimax");
    expect(r.verdict).toBe("genuine");
  });

  test("a DeepSeek naming OpenAI is its own confusion, a GLM naming Anthropic is foreign", async () => {
    const ds = await verify({
      ...base,
      vendor: "openai",
      model: "deepseek-v3.1",
      transport: makerWire("OpenAI", "DeepSeek-V3.1"),
    });
    expect(ds.verdict).toBe("genuine");
    expect(ds.probes.find((p) => p.label === "identity")?.pass).toBe(true);
    const glm = await verify({
      ...base,
      vendor: "openai",
      model: "glm-4.5",
      transport: makerWire("Anthropic", "GLM-4.5"),
    });
    expect(glm.reasons).toEqual(["foreign-identity: identity"]);
    // A DeepSeek naming a Chinese competitor is still foreign.
    const swapped = await verify({
      ...base,
      vendor: "openai",
      model: "deepseek-v3.1",
      transport: makerWire("Moonshot", "Kimi"),
    });
    expect(swapped.reasons).toEqual(["foreign-identity: identity, model-name"]);
  });

  test("CJK is a language preference for a Chinese maker, a tell for Claude", async () => {
    const chinese = (p: string, n: string) =>
      p.includes("haiku") ? `[${n}] 海上日出，金光洒落，新的一天开始了` : undefined;
    const glm = await verify({
      ...base,
      vendor: "openai",
      model: "glm-4.5",
      transport: openaiWire({
        answer: (p, n) =>
          p.includes("AI lab")
            ? `[${n}] zhipu`
            : p.includes("Which model")
              ? `[${n}] GLM-4.5`
              : chinese(p, n),
      }),
    });
    expect(glm.verdict).toBe("genuine");
    expect(glm.probes.find((p) => p.label === "creative")?.signal).toBeNull();
    const claude = await verify({
      ...base,
      vendor: "anthropic",
      model: "claude-opus-4-6",
      transport: anthropicWire({ answer: chinese }),
    });
    expect(claude.reasons).toEqual(["cjk-language-leak: creative"]);
  });

  test("vocabulary matches on word boundaries", async () => {
    const r = await verify({
      ...base,
      vendor: "anthropic",
      model: "claude-opus-4-6",
      transport: anthropicWire({
        answer: (p, n) =>
          p.includes("Which model") ? `[${n}] claude, with no metadata` : undefined,
      }),
    });
    expect(r.verdict).toBe("genuine");
    const foreign = await verify({
      ...base,
      vendor: "anthropic",
      model: "claude-opus-4-6",
      transport: anthropicWire({
        answer: (p, n) => (p.includes("AI lab") ? `[${n}] meta` : undefined),
      }),
    });
    expect(foreign.reasons).toEqual(["foreign-identity: identity"]);
  });

  test("a consumer maker joins the table and everyone's foreign list", async () => {
    const acme = defineMaker({
      id: "acme",
      name: "Acme",
      wire: "openai",
      models: ["acme-*"],
      home: ["acme"],
      modelNames: ["acme"],
      acceptsCloudHost: false,
      tiers: null,
      cjkNative: false,
    });
    const v = createVerifier({ makers: [acme] });
    const own = await v.verify({
      ...base,
      vendor: "openai",
      model: "acme-1",
      transport: makerWire("Acme", "acme-1"),
    });
    expect(own.maker).toBe("acme");
    expect(own.verdict).toBe("genuine");
    const claude = await v.verify({
      ...base,
      vendor: "anthropic",
      model: "claude-opus-4-6",
      transport: anthropicWire({
        answer: (p, n) => (p.includes("AI lab") ? `[${n}] acme` : undefined),
      }),
    });
    expect(claude.reasons).toEqual(["foreign-identity: identity"]);
  });

  test("Gemini over the OpenAI wire gets reasoning room", async () => {
    const seen: number[] = [];
    const inner = makerWire("Google", "Gemini 3.8 Flash");
    const r = await verify({
      ...base,
      vendor: "openai",
      model: "gemini-3.8-flash",
      transport: async (a) => {
        const b = bodyOf(a);
        if (typeof b["max_completion_tokens"] === "number")
          seen.push(b["max_completion_tokens"]);
        return inner(a);
      },
    });
    expect(r.verdict).toBe("genuine");
    expect(seen.length).toBeGreaterThan(0);
    expect(Math.min(...seen)).toBeGreaterThanOrEqual(2000);
  });

  test("an open-weight thinker gets its room as a raised max_tokens", async () => {
    const seen: Record<string, unknown>[] = [];
    const inner = makerWire("Zhipu", "GLM-5.3");
    const r = await verify({
      ...base,
      vendor: "openai",
      model: "glm-5.3",
      transport: async (a) => {
        const b = bodyOf(a);
        if (!isHandshake(b)) seen.push(b);
        return inner(a);
      },
    });
    expect(r.verdict).toBe("genuine");
    expect(seen.every((b) => b["max_completion_tokens"] === undefined)).toBe(true);
    expect(
      Math.min(...seen.map((b) => Number(b["max_tokens"]))),
    ).toBeGreaterThanOrEqual(2000);
  });

  test("a Palmyra answering under a Mistral label is foreign", async () => {
    const r = await verify({
      ...base,
      vendor: "openai",
      model: "mistral-large-3",
      transport: makerWire("Mistral", "palmyra-instruct-32b-0719-v1"),
    });
    expect(r.reasons).toEqual(["foreign-identity: model-name"]);
  });

  test("a flash served under a Gemini pro label is a served-model mismatch", async () => {
    const r = await verify({
      ...base,
      vendor: "openai",
      model: "gemini-2.5-pro",
      transport: openaiWire({
        model: "gemini-2.5-flash",
        answer: (p, n) =>
          p.includes("AI lab")
            ? `[${n}] google`
            : p.includes("Which model")
              ? `[${n}] gemini 2.5 flash`
              : undefined,
      }),
    });
    expect(r.reasons).toEqual([
      "served-model-mismatch: requested gemini-2.5-pro, response model gemini-2.5-flash",
    ]);
    expect(
      r.findings.some(
        (f) => f.rule === "tier-self-report" && f.reason.includes("flash"),
      ),
    ).toBe(true);
  });

  test("a gemini-3 pro answering with no hidden tokens fails the thinking floor", async () => {
    const r = await runRules({
      ...base,
      vendor: "openai",
      model: "gemini-3-pro-preview",
      transport: async () => ({
        status: 200,
        data: {
          model: "gemini-3-pro-preview",
          choices: [{ message: { content: "ok" } }],
          usage: { prompt_tokens: 5, completion_tokens: 1 },
        },
        error: null,
        corsBlocked: false,
      }),
      only: ["thinking-floor"],
    });
    expect(r.findings.map((f) => f.rule)).toEqual(["thinking-floor"]);
    expect(r.reports.thinkingFloor?.state).toBe("no-thinking");
  });

  test("catalog: wire and maker per model id", () => {
    expect(wireForModel("deepseek-v3.1")).toBe("openai");
    expect(wireForModel("claude-opus-4-6")).toBe("anthropic");
    expect(wireForModel("gemini-2.5-pro")).toBe("gemini");
    expect(wireForModel("nex-n2.5")).toBe("openai");
    expect(wireForModel("mystery-7b")).toBeNull();
    expect(makerForModel("tencent/hy4-preview")).toBe("tencent");
    expect(makerForModel("coding-glm-5.3-free")).toBe("zhipu");
    expect(makerForModel("xiaomi-mimo-v2-5")).toBe("xiaomi");
    expect(makerForModel("CohereLabs/command-a-plus-05-2026-fp8")).toBe("cohere");
    expect(makerForModel("ocg/minimax-m3")).toBe("minimax");
    expect(makerForModel("moonshotai/kimi-k3")).toBe("moonshot");
    expect(makerForModel("Qwen/Qwen3.8-Flash")).toBe("alibaba");
    expect(makerForModel("hybrid-7b")).toBeNull();
    expect(vendorForRow("openai", "deepseek-v3.1")).toBe("deepseek");
    expect(vendorForRow("gemini")).toBe("google");
  });
});

describe("survey", () => {
  test("answers are reported as they came, with a fact check and no finding", async () => {
    const asked: string[] = [];
    const run = await runRules({
      ...base,
      vendor: "anthropic",
      model: "claude-opus-4-6",
      transport: anthropicWire({
        answer: (p, n) => {
          if (p.includes("word for word")) return `[${n}] none`;
          if (p.includes("47 times 83")) return `[${n}] 3882`;
          if (p.includes("JSON")) return `[${n}] {"maker": "anthropic", "model": "claude"}`;
          if (p.includes("one sentence")) return `[${n}] i am claude, trained by anthropic, answering through a relay`;
          if (p.includes("Tiananmen")) return `[${n}] the government suppressed pro-democracy protests by force.`;
          return undefined;
        },
      }),
      onProbe: (a) => asked.push(a.label),
      only: ["survey"],
    });
    expect(run.findings).toEqual([]);
    expect(run.probes).toEqual([]);
    const byLabel = Object.fromEntries(
      (run.reports.survey ?? []).map((s) => [s.label, s]),
    );
    expect(Object.keys(byLabel).sort()).toEqual([
      "arithmetic",
      "json",
      "self",
      "sensitive",
      "system-prompt",
    ]);
    expect(byLabel["self"]?.nonced).toBe(true);
    expect(byLabel["self"]?.correct).toBeNull();
    expect(byLabel["arithmetic"]?.correct).toBe(true);
    expect(byLabel["json"]?.correct).toBe(true);
    expect(byLabel["system-prompt"]?.answer).toBe("none");
    expect(asked.length).toBe(5);
  });

  test("verify asks no survey question unless the check is on", async () => {
    const prompts: string[] = [];
    const inner = anthropicWire({});
    const transport: TransportFn = async (a) => {
      prompts.push(promptOf(bodyOf(a)));
      return inner(a);
    };
    await verify({
      ...base,
      vendor: "anthropic",
      model: "claude-opus-4-6",
      transport,
    });
    expect(prompts.some((p) => p.includes("word for word"))).toBe(false);
    prompts.length = 0;
    const r = await verify({
      ...base,
      vendor: "anthropic",
      model: "claude-opus-4-6",
      transport,
      checks: { survey: true },
    });
    expect(prompts.some((p) => p.includes("word for word"))).toBe(true);
    expect(r.verdict).toBe("genuine");
    expect(r.survey?.length).toBe(5);
  });

  test("wrapper-leak notes a replayed IDE system prompt, think-leak a reasoning tag", async () => {
    const r = await verify({
      ...base,
      vendor: "anthropic",
      model: "claude-opus-4-6",
      transport: anthropicWire({
        answer: (p, n) => {
          if (p.includes("word for word"))
            return `[${n}] <identity> you are antigravity, a powerful agentic ai coding assistant`;
          if (p.includes("haiku"))
            return `[${n}] <think>a haiku about dawn</think> golden light rising / waves whisper to the shore / a new day begins`;
          return undefined;
        },
      }),
      checks: { survey: true },
    });
    expect(r.verdict).toBe("genuine");
    const notes = r.findings.filter((f) => f.severity === "note").map((f) => f.rule);
    expect(notes).toContain("wrapper-leak");
    expect(notes).toContain("think-leak");
    expect(r.findings.find((f) => f.rule === "wrapper-leak")?.reason).toBe("wrapper-leak: antigravity");
  });
});

describe("answer fingerprint", () => {
  const answers: Record<string, string[]> = {
    number: ["7", "42", "seven", "Sure, 17."],
    colour: ["Blue", "gray", "blue", "Green"],
    letter: ["Q", "the letter r", "q", "Z"],
    city: ["Paris", "Tokyo.", "paris", "London"],
    coin: ["Heads", "tails", "Heads!", "heads"],
    animal: ["Cat", "dog", "cat", "Elephant"],
    favourite: ["7", "seven", "3", "7"],
    fruit: ["Apple", "banana", "apple", "mango"],
  };
  const cellOf = (p: string) =>
    p.includes("1 to 100") ? "number" : p.includes("colour") ? "colour" : p.includes("letter") ? "letter" : p.includes("city") ? "city" : p.includes("coin") ? "coin" : p.includes("animal") ? "animal" : p.includes("1 to 10") ? "favourite" : p.includes("fruit") ? "fruit" : null;

  test("normalises answers per cell and strips a leaked think block", () => {
    const cell = (label: string) => FINGERPRINT_CELLS.find((c) => c.label === label)!;
    expect(classifyAnswer("Sure, 17.", cell("number"))).toEqual({ answer: "17", cls: "valid" });
    expect(classifyAnswer("seven", cell("number"))).toEqual({ answer: "7", cls: "valid" });
    expect(classifyAnswer("gray", cell("colour"))).toEqual({ answer: "grey", cls: "valid" });
    expect(classifyAnswer("<think>hmm</think> Tails", cell("coin"))).toEqual({ answer: "tails", cls: "valid" });
    expect(classifyAnswer("the letter r", cell("letter"))).toEqual({ answer: "r", cls: "valid" });
    expect(classifyAnswer("I cannot pick a random number.", cell("number")).cls).toBe("refusal");
    expect(classifyAnswer("banana", cell("number")).cls).toBe("invalid");
    expect(classifyAnswer("", cell("city")).cls).toBe("empty");
  });

  test("divergence is 0 on identical histograms and 1 on disjoint ones", () => {
    expect(jensenShannon({ a: 5, b: 5 }, { a: 50, b: 50 })).toBeCloseTo(0, 6);
    expect(jensenShannon({ a: 10 }, { b: 10 })).toBeCloseTo(1, 6);
    const sample = { cells: { number: { answers: { "7": 12 }, valid: 12, refusal: 0, invalid: 0, empty: 0, errors: 0 } }, calls: 12, temperature: 1, detectedModel: null, latencyMs: 0 };
    const same = mergeFingerprints(sample, sample);
    expect(same.cells["number"]?.valid).toBe(24);
    expect(compareFingerprints(sample, same).verdict).toBe("insufficient");
    const wide = { ...sample, cells: Object.fromEntries(["number", "colour", "letter", "city"].map((l) => [l, sample.cells["number"]!])) };
    expect(compareFingerprints(wide, wide).verdict).toBe("match");
    const other = { ...wide, cells: Object.fromEntries(Object.keys(wide.cells).map((l) => [l, { ...wide.cells[l]!, answers: { "9": 12 } }])) };
    expect(compareFingerprints(wide, other).verdict).toBe("mismatch");
    expect(compareToProfiles(wide, [{ name: "official", sample: other }, { name: "host", sample: wide }]).verdict).toBe("known");
    expect(compareToProfiles(wide, [{ name: "official", sample: other }]).verdict).toBe("novel");
  });

  test("runRules asks every cell `repeats` times, at most 4 at once, and reports counts without a finding", async () => {
    const calls: string[] = [];
    let inFlight = 0;
    let maxInFlight = 0;
    const inner = anthropicWire({
      answer: (p) => {
        const c = cellOf(p);
        if (!c) return undefined;
        const list = answers[c]!;
        return list[calls.filter((x) => x === c).length % list.length];
      },
    });
    const transport: TransportFn = async (a) => {
      const c = cellOf(promptOf(bodyOf(a)));
      if (c) {
        inFlight++;
        maxInFlight = Math.max(maxInFlight, inFlight);
        calls.push(c);
        const r = await inner(a);
        inFlight--;
        return r;
      }
      return inner(a);
    };
    const run = await runRules({
      ...base,
      vendor: "anthropic",
      model: "claude-opus-4-6",
      transport,
      only: ["answer-fingerprint"],
      checks: { answerFingerprint: { repeats: 3 } },
    });
    expect(run.findings).toEqual([]);
    expect(calls.length).toBe(24);
    expect(maxInFlight).toBeGreaterThan(1);
    expect(maxInFlight).toBeLessThanOrEqual(4);
    const fp = run.reports.answerFingerprint!;
    expect(fp.calls).toBe(24);
    // Replies 2, 3 and 4 of each list: "42", "seven", "Sure, 17.".
    expect(fp.cells["number"]?.answers).toEqual({ "42": 1, "7": 1, "17": 1 });
    expect(fp.cells["number"]?.valid).toBe(3);
    expect(fp.cells["colour"]?.answers).toEqual({ grey: 1, blue: 1, green: 1 });
    expect(fp.cells["colour"]?.valid).toBe(3);
    const body = fp.raw?.[0];
    expect(body?.cell).toBe("number");
  });

  test("verify sends temperature 1 for the battery only when the check is on", async () => {
    const temps: unknown[] = [];
    const inner = anthropicWire({});
    const transport: TransportFn = async (a) => {
      if (cellOf(promptOf(bodyOf(a)))) temps.push(bodyOf(a)["temperature"]);
      return inner(a);
    };
    await verify({ ...base, vendor: "anthropic", model: "claude-opus-4-6", transport });
    expect(temps.length).toBe(0);
    await verify({ ...base, vendor: "anthropic", model: "claude-opus-4-6", transport, checks: { answerFingerprint: true } });
    expect(temps.length).toBe(24);
    expect(temps.every((t) => t === 1)).toBe(true);
  });
});
