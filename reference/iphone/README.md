# The iPhone page, part 1 (Decisions #81–#86)

**TEST ONLY.** Not reviewed by an independent human expert. Not linked from the website. No volunteer uses it before ZKPassport has fixed the bridge weakness it confirmed, or consent v0.8 states plainly what the bridge can see.

Address: `https://nemounus.github.io/proof-of-one/reference/iphone/` (add `?lang=fa` for Persian).

## What it does

0. The volunteer reads the consent summary v0.8 (Decision #89) and ticks the box before anything starts; the full text is shown in the page (`consent-v0.8-*.json`, made from `docs/pilot/consent-v0.8*.md` by `docs/pilot/consent-blocks.mjs`).

1. The page makes the member's secrets in the browser, exactly as the Android app does (`newMember` in `enrolment-circuit/src/enrolment.js`): `s`, `salt`, `ρ`; `idc = H(s·Base8)`, `cm = H(4, idc, salt, ρ)`, `cn = H(3, ρ)`. Only `cm` leaves the browser.
2. It opens a session on the enrolment service (`POST /session {via:"zkp"}`; 30 minutes, as reading the chip and proving took about ten minutes in the first real test) and asks the ZKPassport app for the project's query (`reference/zkp-verifier/src/policy.js`): chip read only, age 18 or over, strict face match, the eight disclosed fields, and `custom_data = SHA-256("PoO-zkp-bind-v1:" + cm + ":" + challenge)`.
2a. When the proofs arrive, the page asks for the password: a new one, or the backup's password if the passport is already a member. Nothing is sent to the service before that, so a new membership is never made without its backup. The secrets are kept in this browser under that password before they are sent; if the answer or the backup is lost, the same membership is finished later with the same secrets (review of v0.22, H1).
3. It sends the proofs to `POST /zkp/enrol`. The service has them checked by the verifier (Decision #84), computes the document key and the name key (Decision #83) and signs the credential.
4. New member: the page stores the encrypted backup's **second lock** (`POST /backup {backup2}`, Decision #85) first, then keeps the membership in this browser's storage, encrypted with the same password (Argon2id, 64 MiB, 3 passes; AES-GCM). It shows the member number (from the service's `numberSeed`, as `member_number` in `native-prover/src/member.rs`) and the membership card (Decision #86).
5. Known passport: the service returns the second lock. The page tries the password just typed, then asks for the original one. A membership made on Android opens here, and one made here opens on Android.
6. The service's other answers (same name; Android member without a second lock; no backup) are shown as messages.

The saved membership has the same fields as the Android app's (`version` 3), plus `path: "zkp"`. It has no face commitment (`rFace` is 0): the iPhone path has no enclave face step (Decision #82).

## Part 2a: registration on the public ledger (Decisions #61, #62)

As `Registration.kt` on Android. At the random moment `registerAfter` (1 to 10 minutes after enrolment), while the page is open, the browser:

1. reads the identity registry's address from the polls contract (deployment 6) and checks that the relay sends registrations to the same registry, and that the service's published key set is the registry's (`keySetRoot`);
2. builds the inputs of π_reg (`regInput`, as `registration_input` in `native-prover/src/member.rs`) and proves it with snarkjs, then verifies it in the browser;
3. sends only `(leaf, cn, proof)` through the relay, and saves the registration only once the leaf is read back from the registry on the chain.

A membership restored from Android that was already registered there is recognised by the relay (`alreadyRegistered`) and found on the chain.

`registration.wasm` is the circuit's witness generator, compiled from `reference/enrolment-circuit/circuits/registration.circom` with circom 2.2.2 (`circom circuits/registration.circom --wasm --O2 -l node_modules`). The proving key is the committed `registration_test.zkey`; a proof made with this file and that key verifies with `vkey_test.json` (checked on 3 December 2026, in Node and in Chromium, with `scripts/reg-vector.js`'s vector: the browser's inputs are identical to the vector's, proof 2.3 s). **On the founder's iPhone, 3 December 2026: the membership restored from Android was registered from Safari; the proof took 4.6 s.**

## Part 2b: the polls and answering (Decision #62)

As `PollsActivity.kt` and `VoteActivity.kt` on Android. Once the membership is registered, the card screen shows **Polls**:

- **The categories** (about the project, social, where you live, topics of the next polls), each with the number of its open polls, then **one category's list** in three groups (open and not answered; answered and still open; finished). The relay supplies the poll texts (`GET /polls`); a poll is listed only if the Keccak-256 of its exact text is the poll's `metadataHash` read from the contract. Whether an answer is recorded comes from the contract's ballot slot for the member's nullifier.
- **A poll**: its tally key, times, policy and context hash, the newest identity root and leaf count and the revocation root are read from the contracts; the relay's lists of members and revocations (`GET /state`) are checked against those roots. The recorded answer is found from the ballot hash alone (`recorded`): the ballot's random values come from the member's secret, so a restored membership finds its answer.
- **Answering**: π_vote is proved in the browser (snarkjs, `../phone-bench/ballot.wasm`, `ballot_test.zkey`) and verified there, sent through the relay, and read back from the chain until it opens to the answer chosen. A changed answer hands the replaced ballot to the contract.
- **A finished poll** shows the counts the contract accepted with a proof of the count (`getResult`), the participation statistics, and whether this member's answer is counted (shown on this phone only).

`ballot.js` is a port of `native-prover/src/ballot.rs` (identity path for any root the registry held, non-revocation witness, π_vote's inputs, nullifier, recorded answer). Checked on 3 December 2026 against `ballot-circuit/scripts/vote-vector.js`: the path for a root taken before a later registration, the revocation witness, all inputs and the nullifier are identical to the vector's; a late member and a revoked member are refused; the recorded answer (revision 3, option 2) is found; the proof verifies (Chromium, about 5 s). The whole flow (list, first answer, changed answer, finished poll with result) was run against a stood-in chain and relay. **On the founder's iPhone, 3 December 2026:** the polls answered on Android were listed as answered, with the same recorded answers; an answer changed on the iPhone was accepted by the contract (proof 8.2 s) and shown on Android; changed again on Android, it was shown on the iPhone. One attempt first failed with the relay's "could not reach the network" (its public node); the page now retries the relay's reads three times and names the failing step.

**Difference from Android:** there is no face check before a ballot on this path (Android compares the face with the chip photo's template on the phone; the iPhone path has no template, Decision #82).

## Files

- `index.html`, `iphone.js`: the page, with the English and Persian texts. `texts.js`: Arabic, French, Spanish, German, Russian and Chinese, translated by the project's agents; **to be checked by native speakers before volunteers use them**. The language is taken from `?lang=`, the last choice in this browser, or the browser's language.
- The page's scripts are loaded with a version in their address (`?v=…`), raised with every update, so that Safari does not keep an old copy (GitHub Pages lets browsers keep files for ten minutes).
- `lib.min.js`: Poseidon (`poseidon-lite` 0.3.0, MIT), Argon2id (`hash-wasm` 4.12.0, MIT) and Keccak-256 (`@noble/hashes` 1.4.0, MIT), bundled with esbuild 0.21.5 as `globalThis.PoOLib = { poseidon2, poseidon3, poseidon4, poseidon5, poseidon6, poseidon10, argon2id, keccak_256 }`.
- `ballot.js`: the ballot operations (part 2b). `registration.wasm`: π_reg's witness generator (part 2a).
- It also loads `../phone-bench/snarkjs.min.js` (snarkjs, GPL-3.0) and the circuits' files from `../phone-bench/` and `../ballot-circuit/setup/`, `../enrolment-circuit/setup/`.
- It also loads `../app/web/check.js` (Baby Jubjub) and `../iphone-zkpassport-test/zkp.min.js` (`@zkpassport/sdk` 0.22.0, Apache-2.0).

## Checked (3 December 2026, Chromium, service and ZKPassport stood in)

- Member numbers equal the Rust test vectors (`ONE-0000-0000-003N-QK8N-4`, `ONE-0000-VD6T-BXZF-84NH-C`); `poseidon2([1,2])` equals the circomlib value.
- A backup sealed by an independent Argon2id + AES-GCM implementation (Python `cryptography`) opens here, and one sealed here opens there; a wrong password is refused.
- The full flow: a new enrolment (card, number, second lock stored, browser copy), reopening after reload, and a restore in an empty browser through the second lock with a wrong password first.

Still to check with a real passport: the founder's end-to-end test, including opening his Android membership here.

## What it adds, stated plainly

- The disclosed passport fields pass through ZKPassport's relay and, briefly, the enrolment service and the verifier (Vercel). Nothing is stored except the keyed fingerprints, as on Android.
- The member number and the backup's second lock come from a value the service computes (§4.2a); on Android the person key's seed stays on the phone. Stated in consent v0.8.
- The membership lives in the browser's storage. Clearing Safari's website data removes it; it can then be restored with the passport and the password.
