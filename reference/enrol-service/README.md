# Pilot enrolment service (Cloudflare Worker)

The only server of the pilot that learns anything about a member's document ([design](../../docs/specs/pilot-enrolment-service-v0.1.md)). TEST ONLY: synthetic documents in the tests, TEST-ONLY keys.

| Path | |
|---|---|
| `GET /info` | OPRF public key `K`, credential key `A`, accepted signer-tree roots, verifier address, running counts of evaluations and enrolments (Decision #53), and `keySet`: the registry's key-set root and this service's key's path in it, for the phone's π_reg (Decision #61), or `null` until published |
| `POST /session {issuer}` | a session (10 minutes) with a fresh challenge, the issuing state's rule (path, `pnSrc`, `pnTag`), `today` and `currentYear` for π_doc; at most `DAILY_SESSIONS` a day |
| `POST /evaluate {session, pB, dB, nB}` | the OPRF answers with DLEQ proofs for the person, document and name key (Decision #83); once per session |
| `POST /enrol {session, proof, publicSignals}` | checks that the proof is for this session, date, signer tree and rule; verifies π_doc inside the Worker (`verifyGroth16` in the core, with `keys/doc_s2_vkey.json`; since the review of v0.19, A1, no RPC provider sees the public signals, among them the keyed fingerprints; the contract `DocVerifier` holds the same key as a public reference); looks up the known person first (answered with the member's backup, and a name key filled in for members enrolled before Decision #83), then the known document; reserves person key, document key and name key (the name key is checked only against members without a person key, Decision #83); signs the credential. An app older than v0.19 gets 426 from `/evaluate`, and a session started before the name key gets 410 from `/enrol` |
| `POST /signer {dsc, suite}` | checks a document signer's certificate (base64 DER) against the CSCAs held, and adds its key's leaf to the tree of checked signers (depth 16) |
| `GET /path?leaf=…` | the tree's root and the signer's path, for π_doc |
| `GET /signers` | the tree: per leaf its suite and the SHA-256 fingerprints of DSC and CSCA; no certificates, no country names |

Files:

- `src/service.js`: the requests and checks; `src/signers.js` and `src/x509.js`: the tree of checked signers and the certificate checks. RSA signatures (PKCS #1 v1.5 and PSS) are checked with BigInt arithmetic, because the Workers runtime refuses to import RSA keys whose exponent is not 3 or 65537, and real CSCAs use others (found at the first real enrolment, 21 November 2026); ECDSA uses WebCrypto; `src/worker.js`: the entry point; `src/core.js` and `src/core.wasm`: the cryptography from [`../service-core`](../service-core) (Rust), built and committed by the workflow `enrol-service.yml`.
- `schema.sql`: the D1 tables. Per member only person key, document key, name key (Decision #83), issuing state, path, time, and the encrypted backup of Decision #59 (opened only on the phone, with the member's password and a value of the person key's OPRF that only the phone obtains).
- `keys/doc_s2_vkey.json`: the verifying key of π_doc (suite 2) under the TEST-ONLY key the app uses (`prove-mem`, seed 1, reproducible); the Android workflow checks that its key gives exactly this. `keys/doc_s2_proof_example.json`: a proof of a synthetic passport.
- `scripts/gen-doc-verifier.cjs`: `../contracts/src/DocVerifier.sol` from the verifying key (snarkjs's template). `scripts/bench-core.mjs`: time per call of the core. `scripts/migrate-83.sql`: the one-time change of the D1 tables for the name key (Decision #83), run in the D1 console before the new version is deployed. `scripts/migrate-h1.sql`: the one-time column `cmh` (review of v0.22, H1), run the same way before the version that uses it.

Tests: `test/core.test.mjs` (the core against the JavaScript references), `test/service.test.mjs` (the Worker end to end, with the reference phone code, SQLite in place of D1 and a stand-in for the chain), `test/signers.test.mjs` (signers of synthetic countries, RSA and ECDSA CSCAs; leaves and paths against the reference code), `../contracts/test/doc-verifier.test.js` (the contract with the real proof, called with the Worker's own calldata). Node 22.

`test/e2e.local.mjs` (not in CI, it needs the 179 MB TEST-ONLY key) runs the whole enrolment as the app does it, on one machine: a synthetic passport with the personal number in DG13, `/signer` and `/path`, a session, the member's secrets from the phone's native code, the fingerprints through `/evaluate` with the DLEQ proofs checked, π_doc from the native prover with the real tree path, and `/enrol` with the real `DocVerifier` on a local chain. On 21 November 2026: enrolled in 9 s, π_doc 5.5 s.

**Measured (21 November 2026, Node 22 on a server):** the core takes 3.5–4.8 ms for `/evaluate` (two answers, two DLEQ proofs, two subgroup checks), 1.2 ms for the credential signature, about 1 ms for a signer's leaf and 1.5–2.5 ms for the tree with up to 20 signers; Workers' free plan allows about 10 ms of processor time per request. Verifying π_doc in the core (2 December 2026): first version 3.4 ms natively and 14.2 ms in WebAssembly, over the Worker's budget of about 10 ms; since then the verifying key is checked and prepared once per instance and vk_x is one multi-scalar multiplication, 1.6 ms natively. The time in WebAssembly is printed by CI (`verifyGroth16` in `test/service.test.mjs`, and `node scripts/bench-core.mjs`) and is to be checked against the budget before volunteers.

**Configuration** (Settings → Variables and secrets of the Worker; nothing secret in this repository):

| Name | Kind | |
|---|---|---|
| `OPRF_KEY`, `CREDENTIAL_KEY`, `REVOCATION_KEY` | secret | 64 random bytes each, hex; made in the browser with [`testnet/web/enrol-secrets.html`](../testnet/web/enrol-secrets.html) |
| `RULES` | text | issuing states of the pilot and their rule, e.g. `{"UTO": {"path": 1, "pnSrc": 1, "pnTag": "5F10"}}` |
| `CSCA_CERTS` | text | the CSCA certificates (base64 DER, separated by commas or line breaks) that signers are checked against; from the master lists, never committed here |
| `DSC_ROOTS` | text | optional extra accepted roots, for tests; the tree's own roots are always accepted |
| `DOC_VERIFIER` | text | address of `DocVerifier` on the test network |
| `KEY_SET` | text | the registry's key set as JSON (`testnet/web/keyset.json`, made by `testnet/plan6.js`); public |
| `DB` | D1 binding | the database, with `schema.sql` applied |

No request logs. NOT reviewed outside the project.

## The interim iPhone path (Decisions #81–#84)

`POST /session {"via": "zkp"}` opens a session without an issuing state. `POST /zkp/enrol {session, cm, proofs, result}` takes ZKPassport's proofs from the iPhone page and:

1. claims the session (one attempt);
2. binds the proofs to the member: `custom_data` must be `SHA-256("PoO-zkp-bind-v1:" + cm + ":" + challenge)` (`zkpBinding`), which the verifier function checks;
3. sends them to the verifier function (`ZKP_VERIFIER_URL`, with the secret `VERIFIER_KEY`), which verifies them against the project's query and returns the MRZ characters they disclose;
4. computes from those characters, with the core's `fingerprint` (the same hash to curve and OPRF key as π_doc on Android), the **document key** and the **name key**: for the same passport they equal the Android path's, which the tests check;
5. applies Decision #83 in the same table: a known document of an iPhone member is answered with its backup and seeds (restore); a known document of an Android member is sent to the app; a name key already held by any member is refused (`sameName`, the iPhone direction of the review of v0.19, A4); the Android side already refuses a name key held by a member without a person key;
6. signs the credential for `cm` (revocation handle from the document key, since there is no person key) and returns it with the attributes and the seeds of Decision #59, which on this path come from the document key's OPRF value that the service computes (§4.2a).

The MRZ fields are held only for the request; they are never written or logged. Pilot limit: only issuing states on the number path (path 1), where the person key needs DG13, which ZKPassport cannot disclose. No volunteer uses this path before ZKPassport has answered the private report on its bridge, or consent v0.8 states what the bridge can see (session of 3 December 2026, proposal 2).

