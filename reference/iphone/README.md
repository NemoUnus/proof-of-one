# The iPhone page, part 1 (Decisions #81–#86)

**TEST ONLY.** Not reviewed by an independent human expert. Not linked from the website. No volunteer uses it before ZKPassport has fixed the bridge weakness it confirmed, or consent v0.8 states plainly what the bridge can see.

Address: `https://nemounus.github.io/proof-of-one/reference/iphone/` (add `?lang=fa` for Persian).

## What it does

1. The page makes the member's secrets in the browser, exactly as the Android app does (`newMember` in `enrolment-circuit/src/enrolment.js`): `s`, `salt`, `ρ`; `idc = H(s·Base8)`, `cm = H(4, idc, salt, ρ)`, `cn = H(3, ρ)`. Only `cm` leaves the browser.
2. It opens a session on the enrolment service (`POST /session {via:"zkp"}`; 30 minutes, as reading the chip and proving took about ten minutes in the first real test) and asks the ZKPassport app for the project's query (`reference/zkp-verifier/src/policy.js`): chip read only, age 18 or over, strict face match, the eight disclosed fields, and `custom_data = SHA-256("PoO-zkp-bind-v1:" + cm + ":" + challenge)`.
2a. When the proofs arrive, the page asks for the password: a new one, or the backup's password if the passport is already a member. Nothing is sent to the service before that, so a new membership is never made without its backup.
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

`registration.wasm` is the circuit's witness generator, compiled from `reference/enrolment-circuit/circuits/registration.circom` with circom 2.2.2 (`circom circuits/registration.circom --wasm --O2 -l node_modules`). The proving key is the committed `registration_test.zkey`; a proof made with this file and that key verifies with `vkey_test.json` (checked on 3 December 2026, in Node and in Chromium, with `scripts/reg-vector.js`'s vector: the browser's inputs are identical to the vector's, proof 2.3 s).

Part 2b (the polls and voting in the browser) is not built yet.

## Files

- `index.html`, `iphone.js`: the page. English and Persian texts; the other six languages before volunteers.
- `lib.min.js`: Poseidon (`poseidon-lite` 0.3.0, MIT) and Argon2id (`hash-wasm` 4.12.0, MIT), bundled with esbuild 0.21.5 as `globalThis.PoOLib = { poseidon2, poseidon4, argon2id }`.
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
