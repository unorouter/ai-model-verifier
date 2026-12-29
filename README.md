<div align="center">

# ai-model-verifier

**Check whether an AI API endpoint really serves the model it claims**

[![npm](https://img.shields.io/npm/v/ai-model-verifier?logo=npm&color=cb3837)](https://www.npmjs.com/package/ai-model-verifier)
[![Tester](https://img.shields.io/badge/Web-unorouter.com-0ea5e9)](https://unorouter.com/ai-api-model-tester)
[![Dependencies](https://img.shields.io/badge/dependencies-0-22c55e)](./package.json)
[![License](https://img.shields.io/badge/license-MIT-6366f1)](./LICENSE)

</div>

---

Relays and resellers sell "Claude Opus" or "GPT 6" and quietly serve something cheaper. Give this library a `baseUrl`, `apiKey` and `model`. It probes the endpoint and reports what it found. That can be a swapped model, a downgraded tier, a stripped thinking signature, padded token billing or a wrapper sitting in front of the real vendor.

It powers the [UnoRouter model tester](https://unorouter.com/ai-api-model-tester) and runs in the browser, on a server and in a sync pipeline.

- **Three wires.** OpenAI, Anthropic and Gemini request formats.
- **Judged by maker, not by wire.** A DeepSeek sold over an OpenAI shaped relay is judged as a DeepSeek.
- **Rules over shared evidence.** Each probe runs once per run and every rule that needs it reads the same reply.
- **Isomorphic, zero dependencies.** Web standard APIs only. The HTTP call is an injected `transport`.

> [!IMPORTANT]
> A pass is not proof. Rules only fail on evidence that survived repeated runs on known real routes, and many checks are notes that report without judging.

## Quick start

```sh
npm i ai-model-verifier
```

```ts
import { verify } from "ai-model-verifier";

const result = await verify({
  vendor: "anthropic",
  baseUrl: "https://relay.example.com",
  apiKey: process.env.RELAY_KEY!,
  model: "claude-opus-4-6",
  mode: "direct",
});
console.log(result.verdict, result.reasons);
```

`runRules` skips the handshake and runs only the rules you name, for a pipeline that already knows the wire works.

```ts
import { runRules } from "ai-model-verifier";

const run = await runRules({ vendor: "openai", baseUrl, apiKey, model, mode: "server", transport: myFetch, only: ["substituted", "number-fingerprint"] });
for (const f of run.findings) console.log(f.rule, f.severity, f.reason);
```

`createVerifier` adds your own vendors, makers, rules and model facts without forking.

## What it checks

| Area | Rules |
| --- | --- |
| Identity | `foreign`, `substituted`, `served-model-mismatch`, `tier-self-report`, `quorum`, `foreign-answers` |
| Disguise | `masked-identity`, `foreign-self-reference`, `covert-persona`, `reasoning-style`, `mask-contradiction`, `wrapper-leak`, `coding-tool`, `system-prompt` |
| Fingerprints | `number-fingerprint`, `tokenizer-probe`, `tokenizer-family`, `tokenizer-fingerprint`, `answer-fingerprint` |
| Thinking | `thinking-floor`, `thinking-honored`, `signature`, `think-leak` |
| Billing | `token-truth` (`text-cost`, `counter-disagrees`, `output-cap`) |
| Fake replies | `fake-200`, `encoding-mangled`, `censored-history`, `mux`, `scam`, `cjk-leak` |
| Record only | `envelope`, `throughput`, `survey` |

`probeKnowledge` and `probeToolShape` are observations outside the rule table too: a few real events plus one invented event (a reply that knows the invented one is `fabricated-known`), and the shape of the tool calls a fixed two tool request gets. Both are compared with reference lanes of the same model by the caller and never judge a lane alone.

`probeCache` is a billing observation outside the rule table. It bills a ~6,000 token prompt no one sent before and records the cache reads the reply reports. Relays that rotate through account pools miss caches and report odd cache numbers as a matter of course, so the result never speaks to which model answered.

The rule table order is the verdict's precedence. Each rule's file in [`src/rules`](./src/rules) explains what it measures and why it is trusted. The opt-in ones run when named in `checks` or `only`.

Two checks come from [lm-detector](https://github.com/Ikaleio/lm-detector). The number fingerprint has the model write about 300 "first instinct" integers three times, and a trained ranker names the closest of the 77 models in its bank. A persona prompt cannot move that, so it tells versions apart (GPT 6 Luna against 5.6 Luna). The tokenizer probe bills about a dozen short requests and names which of 62 real tokenizers counted them. Their code is vendored in [`src/vendor/lmfpd`](./src/vendor/lmfpd) and the reference data is mirrored daily to the [`data`](https://github.com/unorouter/ai-model-verifier/tree/data) branch. lm-detector itself also ships a web app, a CLI, SDKs in four languages, image prompts and the pipeline that trains its bank.

## Development

```sh
bun install
bun test         # replays recorded fixtures (test/parity) and synthetic endpoints
bun run build
```

## Credits

The number fingerprint, the tokenizer probe and their reference data come from [Ikaleio/lm-detector](https://github.com/Ikaleio/lm-detector) (MIT).

Up to 3.17.1 the token accounting and thinking signature checks were ported from [canarybyte/veridrop](https://github.com/canarybyte/veridrop), prior work worth a look. 4.0.0 replaced both with our own.

## License

[MIT](./LICENSE) from 4.0.0 on. Versions up to 3.17.1 stay AGPL-3.0-only.
