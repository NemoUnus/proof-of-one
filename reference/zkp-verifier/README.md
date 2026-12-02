# iPhone path verifier (Decision #84)

**TEST ONLY.** Not reviewed by an independent human expert.

During the interim iPhone path (Decisions #81 and #82), a member enrols through the ZKPassport app. The ZKPassport proofs and their disclosed fields go to the enrolment service (the Cloudflare Worker), as on Android. The Worker cannot verify them: verification takes 2 to 4 seconds and about 170 MB, and runs Aztec's native `bb` program (measurement 2, `docs/specs/two-enrolment-paths-v0.1.md` §5). So the Worker forwards them to this function on Vercel. The function:

1. accepts only calls carrying the key it shares with the Worker (`x-verifier-key`);
2. verifies the proofs locally, with ZKPassport's SDK (`@zkpassport/sdk` 0.22.0, `verifierMode: "local"`). It never uses ZKPassport's verifier API, which would see the fields;
3. checks them against **the project's query** (`src/policy.js`), not one sent by the page: chip read only (no camera reads), age 18 or over, a strict face match, the binding to the session (`custom_data`), and only the fields the service needs;
4. checks that the document is a passport and has not expired;
5. returns `verified` and the disclosed fields to the Worker, and keeps nothing. Nothing in the request is written or logged, and the SDK's own printing is silenced while it runs.

The Worker then computes the keyed fingerprints and applies the rules of Decision #83 in the same table as Android. That part is built with the iPhone page.

## What it adds, stated plainly

- Vercel (United States; function region Frankfurt, `fra1`) briefly holds the disclosed fields of iPhone members in memory. Cloudflare already does. Both are named in consent v0.8 and in the private list of providers (#69).
- Local verification fetches the circuits' verification keys and manifest from ZKPassport (`circuits2.zkpassport.id`), the registry's state through an Ethereum endpoint, and the prover's public reference string from Aztec. The keys asked for name the circuits, and so the document's signature algorithm. ZKPassport's app already fetched the same circuits to make the proofs. Serving them from the function was considered and deferred: bundling only the pilot's circuits in this public repository would show the pilot's algorithms, and bundling all of them is about 400 MB.
- The function runs the code of this repository's `main`, built by Vercel. Unlike an enclave, nothing proves to a member which code ran.

## How the function file is made

`api/verify.js` is **generated**: `node scripts/bundle.mjs` bundles `src/handler.cjs`, `src/verify.js`, `src/policy.js` and ZKPassport's SDK into one CommonJS file with a pinned esbuild. Vercel's Node runtime cannot `require()` the SDK's ES-module dependencies, and the SDK's own ES-module build does not load in Node, so the function cannot use the SDK as installed. Only Aztec's `bb.js`, which holds the native prover, stays outside the bundle. CI rebuilds the file and fails if it differs from the committed one, so what Vercel runs is what the sources say. Review the sources, not the generated file.

## Tests

- `npm test` (CI, `.github/workflows/zkp-verifier.yml`): the function's own checks, with the SDK stood in.
- `node --no-experimental-require-module test/real.local.mjs <capture.json>`: a real proof set captured with `reference/iphone-zkpassport-test/capture.html`, checked by the built file itself. Proofs are never committed. On 2 December 2026, with the founder's capture: verified in 2.1 s; a changed query and another scope are refused. Again with the built file, in the set of files Vercel packs (traced with `@vercel/nft`, 140 MB) and with `require()` of ES modules turned off as on Vercel: verified in 3.0 s, the same refusals.

## Setting it up (once, by the founder)

1. Sign in at vercel.com with the project's GitHub account (Hobby plan, free; no card).
2. **Add New → Project →** import `proof-of-one`. **Root Directory:** `reference/zkp-verifier`. **Framework Preset:** Other.
3. **Environment Variables:**
   - `VERIFIER_KEY`: a new random key from `https://nemounus.github.io/proof-of-one/reference/tools/random-key/`. The same value is later set as a secret of the enrolment service.
   - `ZKP_DOMAIN`: the domain of the iPhone page, `nemounus.github.io`.
   - `ZKP_SCOPE`: the pilot's scope, `proof-of-one-pilot-1`.
4. **Deploy.** Note the address (`https://<project>.vercel.app`); the function is `/api/verify`.
5. On the Hobby plan, runtime logs are kept for one hour. They record that a call happened and its status, not its content.

`vercel.json` pins the region (`fra1`), the memory (2 GB) and the time limit (60 s). It builds only when this folder changes.
