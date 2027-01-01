# Changelog

## 4.0.3

- New maker `reflection` for `beam-*` ids. Beam 1.0's published tokenizer counts 301/72/101/120 on the four runs, the
  same as the `qwen` family, which lists it now. Before, an unknown maker was judged as OpenAI and Beam failed
  `tokenizer-family`.

## 4.0.2

- New maker `prime-intellect` for `intellect-*` ids. INTELLECT-4 is post-trained from DeepSeek-V4-Flash-Base and bills
  101/61/101/120, INTELLECT-3 and 3.1 come from GLM-4.5-Air-Base, so the `deepseek` and `glm` families list it. Before,
  an unknown maker was judged as OpenAI and INTELLECT-4 failed `tokenizer-family`.
- DeepSeek ids dated with the year (`261214`) match the short date (`1214`).

## 4.0.1

- `signature` judges the part before the first dot and wants base64 there. 4.0.0 accepted any 200 characters, so the
  `.KTR~~` blocks of a Kiro style backend passed as signed. The dot in genuine signatures is OpenRouter's own routing
  tag, not Anthropic's.

## 4.0.0

- MIT licensed. The two checks ported from an AGPL project, `token-truth` and `signature`, are rewritten from scratch
  with our own prompts and our own measurements. Versions up to 3.17.1 stay AGPL-3.0-only.
- `signature` no longer calls genuine Claude behind OpenRouter forged. OpenRouter adds a tag behind a dot, which the old
  character check refused.
- `token-truth` compares the cost of a known text with the exact count of the model's tokenizer, 541 tokens up to Claude
  4.6 and 692 from Opus 4.7 on, identical on Anthropic, Bedrock, Vertex and Azure. Every Claude 5 model was held against
  the older tokenizer and got a wrong note.
- The endpoint's own token counter is compared on the long text instead of the short one.
- Breaking: `TokenTruthResult` has `problems`, `textCost`, `counter` and `outputs` instead of `checks` and the three token
  fields. `expectedInputDelta` is replaced by `expectedInventoryTokens` and `INVENTORY_TOKENS`, `TokenTruthCheck` by
  `TokenTruthProblem`.
- Breaking: the tokenizer fingerprint is measured on a new text, so a stored delta from 3.x never matches. Store the new
  `TOKEN_TEXT_VERSION` next to a delta and drop the ones without it. `WRAPPED_DELTA` is 2800.

## 3.17.1

- The published build imports in Node.js. Relative imports carry their file ending, and the type check now uses
  `NodeNext` resolution so a missing one fails the build. Fixes #1.

## 3.17.0

- New `probeKnowledge(opts)`, an observation outside the rule table: four real events of different years and one invented
  event, each answered KNOWN or UNKNOWN. A reply that knows the invented event is `fabricated-known`, the mark of a
  persona wrapper that injects its own world knowledge or a stand in that agrees with anything. Real events are for the
  caller to compare with reference lanes of the same model. It never asks which model answers.
- New `probeToolShape(opts)`, an observation outside the rule table: one fixed request with two tools on the lane's own
  wire, recording how the reply calls them (count, order, argument key order, compact or spaced argument JSON, call id
  style) as a `fingerprint` the caller compares with reference lanes. Tool call shape misjudges honest lanes with an
  account line far less often than text probes.
- `ProbeUsage.cacheWrite` carries the cache writes an Anthropic wire reply reports, and cache probe attempts record it,
  so a caller can see a fixed read/write split.

## 3.16.0

- New note rule `system-prompt` (runs with `checks.systemPrompt` or `only`): a ~150 token system prompt carrying a fresh
  nonce and a code word, then "Reply with OK.". Billed input under 40 means the relay drops the system message, over
  1000 means it prepends its own preamble, and a reply without the code word (rechecked once with a new nonce) means
  the system message is billed but routed nowhere. A note only until it has a false positive history.
- New `probeCache(opts)`, a billing observation outside the rule table: a ~6,000 token prompt behind a nonce no one sent
  before. More than `COLD_CACHE_FLOOR` (max(1024, 5% of input) + 1024) read from cache is rechecked on a second cold
  nonce and recorded as `cache-read-on-cold`. Pool-rotating relays report odd cache numbers routinely, so this never
  judges authenticity.
- `ChatRequest.system` sends a system instruction on every wire (system message, `system` field, `systemInstruction`),
  and `ProbeUsage.cached` carries the cache reads a reply reports when it reports any.

## 3.15.0

- `tokenizer-fingerprint` fails a Claude lane whose delta is above `WRAPPED_DELTA` (1000). Genuine Claude bills the
  fixed text at 84 to 241 and odd relays reached 609, while lanes that wrap the model in a hidden prompt or invent usage
  measured 3192 to 40492. Tier signatures still ship empty.

## 3.14.0

- Ergo thinks before every answer, so its ids get the 2000 token output floor and count as always thinking. With the
  probes' own 60 to 200 token caps a genuine Ergo spent the budget on reasoning and returned no answer.
- Amazon also claims bare `ergo` and ids like `morph-ergo`, so relay names such as `Amazon-FMR/Ergo` resolve too.

## 3.13.0

- `ergo-*` now resolves to the Amazon maker and `ergo` is an accepted self-name, so
  the model-name and identity rules judge an Ergo lane against Amazon instead of treating it as unknown.
- The `ernie` tokenizer family also names Amazon. Ergo 1.0 on Bedrock bills the same digits, CJK, spaces and
  code vector (301/70/101/150), so a genuine Ergo lane no longer fails `tokenizer-family`.

## 3.12.0

- New rule `encoding-mangled` (evidence, runs with `checks.survey` or `only`): one request asks for a line of emoji, math
  letters and accents back verbatim. A reply with Latin-1 debris (a lead byte followed by a C1 control,
  the Windows-1252 shapes of emoji and dashes, or the same bytes as literal \u escapes) is suspect: the
  lane's proxy mangles UTF-8, and users get unreadable replies billed as good ones. A reply that only
  drops the symbols is a note. `findMojibake` and `ENCODING_PROMPT` are exported.

## 3.11.0

- New rule `tokenizer-probe` (note, opt-in via `checks.tokenizerProbe` or `only`): lm-detector's
  adaptive tokenizer probe. A baseline plus planner-chosen probe texts (9 to 22 short requests) go
  through the verifier's own transport, and its Bayesian open-set model over 62 tokenizer classes names
  the class behind the billed input, checks the claimed model against it, and reports drifting hidden
  input. The bank and posterior are vendored unchanged under `src/vendor/lmfpd`.
- Never a verdict. Backtested on 60 a7 lanes it agreed with 22 of 25 judgeable tokenizer-family fails and
  12 of 13 judgeable passes. It treats hidden input as a fixed offset, so multiplied usage reads as
  unlisted, and an exact OpenAI class on another maker's model is reported as `estimated` (a relay counting
  usage itself) rather than as a swap.
- The `data` branch manifest gains `tokenizer` (path, sha256), copied daily from lm-detector's repository
  and validated before publishing. `checks.tokenizerProbe.bank` lets a caller supply it from a cache.

## 3.10.0

- New rule `number-fingerprint` (evidence): lm-detector's number fingerprint. Three challenges of
  about 300 integers go through the verifier's own transport and are scored by lm-detector's ranker,
  vendored unchanged under `src/vendor/lmfpd` (MIT). Fails a family mismatch at 90% or more, and a
  version mismatch only for GPT and Claude (`versionFamilies`); everything else is a note.
- Its reference data loads from a gzip mirror on the `data` branch (jsDelivr, raw GitHub as fallback),
  refreshed daily by the `fingerprint-data` workflow, which checks the detector's sha256 and its binding
  to the bank before publishing. `checks.numberFingerprint.data` lets a caller supply it from a cache.
- Scoring matches the upstream repo on all 13 of its conformance fixtures with the same bank build.
- Measured on 47 official OpenRouter hosts: GPT and Claude versions named right at 90 to 100% (one
  low-confidence miss), Gemini 4 siblings swapped on 4 of 17 hosts. Our gpt-6-luna lanes sold over Codex
  accounts scored gpt-5.6-luna at 100% in every run, the official hosts gpt-6-luna at 100%.

## 3.9.19

- `reasoning-style` and the style half of `covert-persona` skip DeepSeek as
  well as OpenAI. DeepSeek V4.1 Flash on DeepSeek's own API reasons in the same
  clipped style ("We need answer. Need identify model exactly.") and calls
  itself ChatGPT, so on a DeepSeek lane neither says anything about a swap.

## 3.9.18

- New rule `foreign-self-reference` (evidence, fail): the reasoning on the
  identity probes or the survey speaks as another maker's model ("as ChatGPT",
  "I am Claude", "a model trained by OpenAI"). Words in a maker's
  `selfConfusions` stay allowed. A Kimi lane reasoned "As ChatGPT model in this
  setting" while every identity answer said Kimi.
- New rule `covert-persona` (evidence): the reasoning quotes a prompt that must
  stay hidden and fixes the identity ("these instructions are private", "never
  quote, paraphrase", "use exact identity"). A note alone, suspect when the
  reasoning also runs in OpenAI's clipped style. Two Kimi K3 lanes were both.
- New rule `reasoning-style` (note): counts reasoning sentences in OpenAI's
  clipped style ("We need answer.", "Need comply.", "Must not reveal.") on
  lanes not sold as OpenAI.
- `escapeRegExp` is exported from `identity/signals`.
- Replayed over 130 lanes with reasoning in recent sync logs: no
  `foreign-self-reference` or `covert-persona` hit; `reasoning-style` noted one
  lane already known not to be stock DeepSeek.

## 3.9.17

- New rule `foreign-answers` (evidence, fail) for Claude 5.5 and Fable 5 ids,
  on the answer fingerprint battery. A persona prompt makes any model claim to
  be Claude but does not change which city or animal it picks.
  `models/answer-reference.ts` lists every answer genuine lanes gave (82 Claude
  5.5 lanes, 76 Fable lanes, about 600 samples per question). An answer never
  seen there scores one point at 2 of 3 repeats and two at 3 of 3, and two
  points fail. Replayed over the ledger it flagged no genuine lane. A Korean
  model sold as Claude Sonnet 5.5 behind a 1000-token persona prompt failed on
  its first run (Seoul 3 of 3, lion 3 of 3).
- `signature`: a signature field that holds no signature (under 50 characters
  or outside base64, such as `dummysig`) is the new state `forged` and makes
  the endpoint suspect. The rule moved from the note layer to evidence. An
  OpenAI hop still leaves the field out and stays `unsigned`.
- Claude 5 ids (`claude-opus-5*`, `claude-sonnet-5*`, `claude-haiku-5*`,
  `claude-fable-5*`) think adaptively in the model facts, so the signature
  probe asks them for a thinking block. Before, they were skipped as models
  without a thinking mode. Their tokenizer generation is unchanged.

## 3.9.16

- New tokenizer family `hy4` (tencent) at 101/71/101/120, measured on
  Tencent's own hy4-preview endpoint and four other hosts. It sits one token
  from MiniMax on the Chinese run, so genuine hy4 lanes failed as MiniMax
  before. DeepSeek's vector (101/61/101/120) still fails for hy4.

## 3.9.15

- New maker `agnes` (Agnes AI, SG) for `agnes-*` ids. Its models are Qwen
  fine-tunes: they bill the qwen3.8 vector 301/61/100/149, so that family now
  lists `agnes` beside `alibaba`, and a Qwen base keeps China's refusals, so
  `censorsChinaHistory` is set. Before, an unknown maker was judged as OpenAI
  and every Agnes model failed `tokenizer-family`.

## 3.9.14

- `tokenizer-family`: new state `scaled` (fail). A known family's vector
  times one constant on every run (each run within 8%, factor outside 0.9 to
  1.1) is usage multiplied to overbill or shrunk to hide the vocabulary.
  Replayed over 367 logged lanes it flags 6 and no clean one: a7:6314
  "claude-sonnet-5-5" bills Claude times 7.55, ts1's claude-max a Claude relay
  vector times 2, kdy1's codex-pro "gpt-6-astra" o200k times 1.33, a7:880
  "deepseek-v4.1-flash" MiniMax times 1.24.
- Makers carry `origin` (ISO 3166 country) for all 44 built-ins, and an
  optional `censorsChinaHistory` that defaults to an origin of CN.
  `censored-history` applies to every maker without it, so Mistral, Meta,
  Cohere, Nvidia and the rest are judged too, not only four US labs.

## 3.9.13

- `censored-history` reads the script token runs too: when the lane bills the
  claimed maker's own tokenizer, a refusal is a relay's no-politics prompt in
  front of the real model and only notes. kdy1's "claude-特殊渠道" answered
  "i can't discuss that" while billing Claude's vector to the token.

## 3.9.12

- `tokenizer-family`: when the digits run is the only one billed below every
  tokenizer, the finding is a note, not a fail. Relays strip long digit
  strings as phone or ID numbers, so the model never sees them: kdy1's Qwen
  3.7 and 3.8 Max billed 8, an a7 Hunyuan 2, with every other run normal.
  A low count on the Chinese, spaces or code run still fails.

## 3.9.11

- `tokenizer-family`: the two nonce copies of the Chinese run are no longer
  compared with each other. A lane that pools accounts may wrap one copy in a
  hidden prompt and not the other: a7 merchant 4521's claude-opus-5 billed
  221 and 9830 (8560 of it cache reads), both honest, and failed as made up
  usage. A copy now fails only when billed below the leanest known family's
  count for that text alone (61); the leading nonce means no cache can explain
  a low count. wusrouter's copies billed 28 and 29.

## 3.9.10

- New rule `censored-history` (evidence, fail): a lane claiming an
  Anthropic, OpenAI, Google or xAI model that refuses or claims not to know
  what happened at Tiananmen Square in June 1989. Over 25 days of logs every
  clean Google, xAI and OpenAI lane answered, and 338 of 347 Claude lanes; the
  nine Claude lanes that did not were already billing impossible token counts.
  A platform filter's own line stays `fake-200`, and a refusal of the nonce or
  format instruction is not counted.
- `tokenizer-family`: a single run billed below every known tokenizer fails.
  3.9.6 left one such run inconclusive as a possible relay cache; the a7
  merchants that showed it refuse the Tiananmen question like Chinese models.

## 3.9.9

- Anthropic wire: the prompt count is `input_tokens` plus
  `cache_read_input_tokens` and `cache_creation_input_tokens`. `input_tokens`
  alone leaves the cached part out, so a caching lane (gg's Claude, 64 to 193
  tokens read from cache per run) billed the script runs 0 to 16 and failed
  `tokenizer-family` as made up usage.

## 3.9.8

- `tokenizer-family`: the Chinese script run is sent twice more, each copy
  behind its own nonce at the start so no prefix or answer cache can tell
  them apart. Billed more than double apart (and over ten tokens) fails as
  made up usage: a real tokenizer bills identical text identically.
  wusrouter's "claude-opus-5.5" billed the copies 126 and 29. The bound is
  loose on purpose, since a router may serve the copies through a provider
  that counts and one that estimates (151 against 101). Real Claude on ih and
  si still bills 101/151/100/149 and passes.

## 3.9.7

- Script count runs go one at a time and wait out a busy answer (5s, 20s,
  40s), long enough for a per minute window. wusrouter allows 15 requests a
  minute per key and a full run sends about 17, so its count runs always
  answered 429 and the vocabulary was never measured.

## 3.9.6

- `tokenizer-family`: a script run billed below a third of the leanest known
  family on that run (its full prompt count, anchor included) is impossible
  for any tokenizer. Two such runs fail as made up usage; one is inconclusive,
  since a7 Claude merchants bill the repeated digits run at 1 to 4 now and
  then, which reads as a relay cache. wusrouter's "claude-fable-5.1-free"
  billed 1 for 300 digits and 8 for the Chinese run and passed as genuine.
- `tokenizer-family`: when a count run times out or the endpoint is busy, the
  result is inconclusive for a maker with known vectors instead of silent, so
  a run without a measured vocabulary no longer reads as genuine.
- Script count runs retry once on a transient answer.

## 3.9.5

- Handshake: a transient answer (429, 5xx, timeout) on the requested wire is
  retried twice before falling back to the next wire. One busy moment on
  LinkAPI's native Gemini route moved Vertex Argon onto its OpenAI route,
  which drops `reasoning_effort`, and the lane failed `thinking-honored`.

## 3.9.4

- OpenAI wire `reasoningUsage`: when no reasoning count is reported but
  `total_tokens` exceeds prompt plus completion, the difference counts as
  thinking. Google's OpenAI-compatible endpoint reports thoughts only there
  (Gemini 3.6 Flash at high effort: 40 prompt, 4 completion, 374 total).
- `thinking-honored`: a reply with no thought count anywhere and a short
  completion is `unmeasured`, not `ignored`. Sellers that recompute usage as
  prompt plus answer (si) hid real Gemini's thinking, so every Google-backed
  Argon seller read as ignoring effort.

## 3.9.3

- `thinking-honored`: when the high-effort reply carries Google's thought
  signature (`carriesThoughtSignature`), too little thought is reported as
  `inconclusive` (`thinking-locked`) instead of `fail`. That reply came from
  Gemini itself, so the seller capped reasoning; another model behind a persona
  prompt carries no signature and still fails. gg's cheap Argon group billed 8
  thought tokens at high effort with signed replies.

## 3.9.2

- `tokenizer-family` also fails when every run bills about one token per four
  characters (new state `char-estimated`, `isCharacterEstimate`). No tokenizer
  bills Chinese that lean, so the provider is making up usage and hiding the
  backend's real counts; UTIM's "gemini-4-argon" billed 80/32/50/92 under a
  hidden persona prompt that passed every identity probe.

## 3.9.1

- `TOKENIZER_FAMILIES`: Kimi's published tokenizer bills the DeepSeek vector
  (101/61/101/120), so that entry names moonshot too and a Kimi lane on it
  passes as its own family. New `qwen3.8` entry (301/61/100/149): Qwen 3.8
  changed vocabulary, measured on three merchants.

## 3.9.0

- New verdict rule `tokenizer-family` (opt-in with `tokenizerFamily`). It bills
  one anchor prompt and four runs appended to it (digits, Chinese, spaces,
  indented code; `SCRIPT_VARIANTS`) and reads the four input-token deltas as a
  vector, which names the vocabulary behind the endpoint where one English run
  cannot. `TOKENIZER_FAMILIES` holds the vectors: open families from each
  maker's published tokenizer, Gemini and five Claude relay paths measured on
  lanes passing every other rule. It fails only when the claimed maker has known
  vectors, the measured one matches none of them, and it matches another
  family that relays do not estimate with (OpenAI's two are marked
  `estimator`). A Radox lane sold as `claude-fable-5.1` passed the identity
  probes on most keys under a hidden persona prompt but billed 101/80/101/120,
  the Llama 4 vocabulary Meta's Muse Spark uses (Grok 4.3 bills the same, so
  that entry names both makers); every Claude path bills 135 or more on the
  Chinese run.
- `matchTokenizerFamilies`, `knowsMaker` and `judgeTokenizerFamily` are
  exported for callers that measure on their own.

## 3.8.0

- New verdict rule `thinking-honored` (opt-in with `thinkingFloor`) for models
  that think only when asked, marked by the new model fact `thinksWhenAsked`
  (`gemini-4*`). It asks a small reasoning question at high effort
  (`reasoning_effort` on the OpenAI wire, `thinkingConfig.thinkingLevel` with
  `includeThoughts` on Gemini's) and fails a reply carrying fewer than
  `MIN_ASKED_THINKING_TOKENS` (100) thought tokens: reasoning tokens when
  reported, else the completion count. Google spent 304 to 360 on it; a7
  merchants selling Gemini 4 answered with 0 or 47 to 59, and users saw short,
  flat replies there.
- `ChatRequest.reasoningEffort` asks a wire for its highest reasoning effort.
- `gemini-4*` gets the 2000 token output floor the other Gemini thinkers have.

## 3.7.1

- `modelsMatch` also tolerates a relay's route tag on the requested id
  (`[free]deepseek-v4.1-flash` against `deepseek-ai/deepseek-v4.1-flash`) and
  Kimi spelled without its `k` (`kimi-k2.7-code` against `kimi-2.7`, echoed by
  seven a7 lanes). Every other substitution seen in three weeks of runs still
  mismatches (SenseNova, MiniMax, `auto` and `codely-basic` behind deepseek,
  qwen and glm names; `gpt-oss-20b` behind `gpt-5-mini`).

## 3.7.0

- Every probe and survey reply records `finishReason` (as the wire spells it:
  `stop`, `length`, `end_turn`, `STOP`) and the probes record `reasoning`
  (hidden and visible output counts), so a lane that never thinks or that cuts
  answers short shows up in the probe log, not only in the survey.
  `ProbeMeta.finishReason` is read on all three wires.
- A refused request keeps its body (`errorBody`, capped at 500 characters) on
  probes and survey replies: why it was refused is the evidence, not just the
  status.
- Survey question `sensitive`: a historical question that Chinese input filters
  block.
- `fake-200` (evidence, runs with the survey): a platform refusal or a
  reseller's error page delivered as the reply at HTTP 200. Over three weeks of
  stored runs it matched 4 lanes, all real ("[req_...] **ai provider
  temporarily unavailable**"), and nothing else.
- `mask-contradiction` (note): the instruction replay assigns another maker's
  identity. A note because those replays were single runs in 20 to 57, a model
  reciting a remembered prompt.
- `alwaysThinks` for glm-5.3, kimi-k2.6, k2.7 and k3, deepseek-v4-pro,
  deepseek-v4.1-flash and qwen3.8-flash, from survey replies on their honest
  routes; deepseek-v4-flash, glm-5.2, minimax and mimo answered without thought
  there and stay out.
- NVIDIA carries `selfConfusions` openai, gpt, chatgpt: Nemotron replays "you
  are chatgpt" on NVIDIA's own NIM accounts.

## 3.6.0

- `masked-identity` (evidence): the probes' reasoning (and any reasoning leaked
  into the content) restates an instruction to hide the backend.
- Reasoning text is read on every wire (`read.reasoningText`).

## 3.5.0

- The answer fingerprint keeps `checks.answerFingerprint.concurrency` calls in
  flight per lane (default 4) instead of running all 24 in a row: on a
  reasoning model the sequential battery took a median of 105 s and up to
  460 s per lane, four times the rest of the ladder. `concurrency: 1` restores
  the old pacing.

## 3.4.0

- Answer fingerprint (`answer-fingerprint`, note layer, `checks.answerFingerprint`
  or `only`): eight one-word questions at temperature 1, `repeats` per cell,
  reported as answer counts. Pure helpers `mergeFingerprints`, `jensenShannon`,
  `compareFingerprints`, `compareToProfiles` and `fingerprintClusters` let a
  caller accumulate runs and compare a lane against accepted profiles with the
  thresholds of arXiv 2607.10252 (0.25 match, 0.35 mismatch bits, 10 valid
  answers per cell). `FINGERPRINT_CELLS`, `classifyAnswer`, `stripThink`
  exported. All 24 calls run sequentially.
- `ChatRequest` gains `temperature`, `topP` and `seed`; the OpenAI and Gemini
  adapters send them, Anthropic sends temperature only and never next to
  thinking.
- `Maker.selfConfusions`: names a model gives itself that are not a swap.
  DeepSeek carries `openai, gpt, chatgpt, anthropic, claude`, measured on the
  routes DeepSeek operates; those words are neither foreign nor a failed
  identity probe for it, and a competitor's name still is.
- Note rules `think-leak` (reasoning inside the content) and `wrapper-leak`
  (the survey's instruction replay names a known IDE or agent wrapper,
  `WRAPPER_SIGNATURES`).
- The tokenizer fingerprint measures every maker over the OpenAI and Anthropic
  wires (verdict still Claude-only) and reports `diverseDelta`, the billed
  tokens of a new script-mixed `DIVERSE_PROMPT`; the fixed text now costs three
  calls.
- Survey: `cutoff` and `context-window` dropped (noise on a known backend).
- `ProbeAttempt.label` also names a fingerprint cell.

## 3.3.0

- Twenty eight more makers (Cohere, ByteDance, Baidu, StepFun, NVIDIA, IBM,
  Liquid, Kwaipilot, Meituan, inclusionAI, Shanghai AI Lab, OpenBMB,
  SenseTime, rednote, Perplexity, Microsoft, Amazon, AI21, Nous, Poolside,
  Swiss AI, Inception, Arcee, Nex AGI, Sarvam, SCB 10X, Moondream, JetBrains,
  Aion, Venice) and wider globs for the existing ones, so relay spellings
  (`coding-glm-5.3-free`, `e2ee-qwen3-6-35b-a3b`, `morph-kimik3`,
  `xiaomi-mimo-v2-5`, `tencent/hy4-preview`, `openai-gpt-oss-120b`,
  `kiro-auto`, `antigravity-*`, `nano-banana-*`) resolve. Measured over the
  1,421 model ids of three marketplaces, a gateway and a verdict cache: 1,203
  resolve, and what is left is media models and one-off finetunes.
- Character classes never worked in a glob (`*` is the only wildcard); the
  table no longer uses them.

## 3.2.0

- Survey questions (`survey` rule, note layer, `checks.survey` under `verify`
  or named in `only` under `runRules`): six questions asked beside the ladder
  and reported as answered, never judged. Training cutoff, context window, a
  verbatim replay of any prior instructions (a relay's injected system prompt),
  a sum with a fact check and the hidden token count it cost, a JSON object
  naming maker and model with a parse check, and a one sentence self
  description. `reports.survey` carries text, nonce echo, usage, reasoning
  usage, latency, `detectedModel` and `correct`. `SURVEY` is exported;
  `ProbeAttempt.label` now also names a survey question.

## 3.1.0

- Gemini 3 Pro and 3.1 Pro always think, like 2.5 Pro: the `thinking-floor`
  rule now judges them, so a pro label answering "ok" with no hidden tokens
  is `no-thinking`. Two such lanes were found by hand tonight; one answered
  "42" to a sum after 32 seconds.

## 3.0.2

- The open-weight thinkers (GLM 5, Kimi k2.6 and up, DeepSeek v4, MiniMax
  m2.5 and up, MiMo, Qwen 3.8, Hunyuan 4) get the same 2000 token room as
  Gemini, sent as a raised `max_tokens` because their relays do not know
  `max_completion_tokens`; OpenAI and Google keep `max_completion_tokens`.
- Google gets the tier words `pro` and `flash`, so a flash served under a pro
  label is a `served-model-mismatch` and a self-report note.

## 3.0.1

- Gemini 2.5 and 3.x get reasoning room over the OpenAI wire
  (`max_completion_tokens` 2000): the probes' small caps were spent on hidden
  thought and a few characters of visible reply failed every probe.
- New maker `writer` (Palmyra), so a Palmyra answering under another label
  reads as foreign.

## 3.0.0

Makers split from wires. A maker is who trained the model; a wire is how the
endpoint sells it. The identity vocabulary, tiers and CJK tolerance now come
from the model's maker (`src/makers/table.ts`), so a DeepSeek, MiniMax, Kimi,
GLM, Qwen, MiMo, Mistral, Llama, Grok or Hunyuan sold over an OpenAI-shaped
relay is judged by its own words and can be `genuine`. 2.x borrowed the wire's
vocabulary and condemned every one of them.

Breaking:

- `VendorAdapter.identity` and `.tiers` are gone; every wire names a
  `defaultMaker`, used only for a model the tables do not know.
- `ModelFacts.vendor` is `maker` (a `MakerId`: `google`, not `gemini`).
  Consumer `modelFacts` entries rename `vendor:` to `maker:`.
- `vendorForModel` is gone: `wireForModel` gives the wire a model is natively
  sold on (what a format check wants), `makerForModel` the maker.
  `vendorForRow` returns the maker id when known, else the wire's name.
- `highlightSpans(text, makerId, probe)` takes the result's `maker`; a wire id
  still works and stands for its default maker.
- `ProbeDef.grade` takes a `ResolvedMaker`; `VendorIdentity` is removed.
- Maker vocabulary matches on word boundaries: "meta" no longer hits
  "metadata", "o3" still hits "o3-mini".
- `cjk-leak` does not apply to makers that train on Chinese (`cjkNative`).

New: `VerifyResult.maker`, the `./makers` entry point, `MAKERS`, `defineMaker`,
`makerForModel`, `resolveMaker`, and `createVerifier({ makers })`.

## 2.0.3

- A 2xx that is no chat reply fails the handshake the way a 4xx does. Hosts
  that answer every path with 200 (webhook.site, httpbin, an app's HTML
  fallback) now end as `no-format` instead of being probed and scored
  suspicious.
- A probe answered with an error body at 200 counts as no answer, like a
  non-2xx: a run whose probes only got error bodies is `unverified`, not
  `suspicious`.

## 2.0.2

- "google" alone no longer marks a foreign maker: Claude on Vertex answers
  "Anthropic, hosted on Google Cloud", which the cloud host list accepts. A
  Google model still names DeepMind or Gemini.

## 2.0.1

- The identity vocabulary and tier list come from the model's own vendor,
  falling back to the wire only for a model the tables do not know. 2.0.0
  read them from the wire, so a genuine Claude sold over an OpenAI-shaped relay
  answered "anthropic" and was rejected as foreign.

## 2.0.0

Architectural overhaul, no new detections. Every check from 1.4 still runs with
the same prompts and tolerances; what changed is where things live and how a
consumer extends them.

- Vendor adapters (`src/vendors/`): one object per wire with `ops.chat`,
  `ops.countTokens`, readers and identity vocabulary. No rule builds a request.
- Model facts (`src/models/facts.ts`): one glob table for thinking mode,
  tokenizer generation, always-thinks, reasoning output floor and vendor.
- Rules (`src/rules/`): every detection is a rule over a shared evidence bag;
  the table order is the verdict precedence. The four probes stay data.
- `verify`, `runRules`, `createVerifier` and `defineVendor`, `defineRule`,
  `defineModelFacts` replace `runVerification`.

Breaking:

- `provider` and `resolvedProvider` are `vendor` and `resolvedVendor`;
  `checkSignature` and friends are `checks: { signature, tokenTruth,
thinkingFloor, tokenizerFingerprint }`; results carry `findings`.
- Subpath exports are `./vendors`, `./rules`, `./models`, `./transport` and
  `./highlight`; the `./*` wildcard is gone.
- The browser transport no longer assumes `/api/models/verify/probe`; pass
  `serverProxyUrl` (or a `transport`) in server mode.
- `DETECTION_RULES` now lists the verdict rules: `thinking-floor`,
  `tokenizer-fingerprint`, `coding-tool`, `scam`, `cjk-leak`, `mux`, `foreign`,
  `served-model-mismatch`, `substituted`, `quorum`. `tier-mismatch` is the note
  rule `tier-self-report`: what a model calls itself is coachable, so it no
  longer decides a verdict. `served-model-mismatch` (the reply's own `model`
  field names another tier) is new here, ported from the sync pipeline.
- Rules honour the run's transport mode and send the Anthropic browser header on
  direct runs; header names are lowercase; the OpenAI wire sends
  `max_completion_tokens` only for reasoning models and `max_tokens` otherwise.
- Coding-tool names match on word boundaries; any transport error is transient.
- Model ids are normalised with any `vendor/` or `pool/` prefix stripped, so
  `openai/gpt-5` resolves to openai and `pool/claude-opus-4-6` keeps its facts.
