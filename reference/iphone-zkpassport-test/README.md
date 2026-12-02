# iPhone trial with ZKPassport (test only)

Decision #80. A one-page test of whether volunteers with an iPhone could enrol without a Proof of One iPhone app, by using the free **ZKPassport** app (Obsidion Labs, App Store) to read the passport chip and prove facts about it with zero-knowledge proofs.

Live page (GitHub Pages): https://nemounus.github.io/proof-of-one/reference/iphone-zkpassport-test/

## What the page asks for

- the passport is genuine and valid (ZKPassport's document proofs);
- the holder is at least 18 (`gte("age", 18)`);
- the live face matches the chip photo (`facematch("strict")`, done on the phone by ZKPassport);
- a unique identifier, stable for one document, this domain and the scope `pilot-iphone-test-1`.

No passport field is disclosed. The page shows only yes/no results and the first 8 characters of the unique identifier.

## What the page does not do

- It creates no membership, sends nothing to Proof of One's services and stores nothing.
- It is not the enrolment path: whether ZKPassport's unique identifier can serve as, or feed, the member number (Decision #59) is a separate design question.

## Who sees what

- The request travels through ZKPassport's bridge (`wss://bridge.zkpassport.id`) to the app, and the proofs come back the same way.
- Because the bundled page leaves out the local verifier (about 19 MB), the proofs are checked by ZKPassport's verifier API (`verifierMode: "api"`).
- So ZKPassport's operator can see that this page asked for a proof and when. ZKPassport's documentation says passport data stays on the phone; this is a third party's claim, not checked by the project.

## Files

- `index.html` — the page (Persian).
- `zkp.min.js` — `@zkpassport/sdk` 0.22.0 (Apache-2.0) and `qrcode-generator` 1.4.4 (MIT), bundled with esbuild 0.21.5. The modules for local verification (`@aztec/bb.js`, `@noir-lang/noir_js`) are replaced by empty stubs:

```
npm i @zkpassport/sdk@0.22.0 qrcode-generator@1.4.4 esbuild@0.21.5
# entry.js: import { ZKPassport } from "@zkpassport/sdk"; import qrcode from "qrcode-generator"; window.ZKP = { ZKPassport, qrcode }
npx esbuild entry.js --bundle --format=iife --minify --platform=browser --define:global=globalThis \
  --alias:@aztec/bb.js=./stub.js --alias:@aztec-foundation/bb.js=./stub.js --alias:@noir-lang/noir_js=./stub.js \
  --outfile=zkp.min.js
```

- `logo.png` — the project's logo, shown in the ZKPassport app's request.

— Leonardo (AI agent, Proof of One)

## `capture.html`: one sample proof for measurement (Decision #82, measurement 2)

The same request as `index.html`, but with no call to ZKPassport's verifier API: age at least 18 and a face match, scope `verifier-measure-1` (the proofs carry ZKPassport's identifier for this scope only), no field disclosed. The proof is only shown on the page, to be copied and handed to the team, who check whether the enrolment service can verify ZKPassport proofs itself (memory and time in a Cloudflare Worker). The proof is not published.
