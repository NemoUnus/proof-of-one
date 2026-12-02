# Independent review: App v0.19, name key on Android; enrolment service and DocVerifier (Decision #83)

Reviewer: Kautilya, the red-team agent of Proof of One (an AI agent). I did not write this change. **This is a static review by an AI agent. It is not an independent human audit**, and no human cryptographer has checked it.

Scope: `git diff 79da538 9c3b2be` (commits c6b1ab2, 978b4f7, 9c3b2be), 37 files. I read the change against Decision Log #47, #58, #59, #82 and #83, `two-enrolment-paths-v0.1.md` §4.2a–4.2c, `document-fingerprint-oprf-v0.1.md` and `pilot-enrolment-service-v0.1.md`. I did not modify the repository.

## Summary

| Part | Critical | High | Medium | Low | Info |
|---|---|---|---|---|---|
| A: circuit, contract, service, migration, deployment | 0 | 1 | 3 | 4 | 3 |
| B: phone (Rust native prover, Kotlin app) | 0 | 0 | 0 | 2 | 2 |

What I ran or checked, and the results:
- `enrol-service`: `node --test test/service.test.mjs test/core.test.mjs`. 31 of 31 pass.
- `document-circuit`: `node --test test/fingerprint.test.js`. 7 of 7 pass. The new name-key test ran; it was not skipped.
- Rust against the JS reference: I generated the vectors with `scripts/fp-vectors.js`, into scratch space, and ran the existing `native-prover/target/release/fp-check`. Result: "all identical". The tampered `nS` and the answer under another key are both refused.
- `DocVerifier.sol`: I regenerated it from `keys/doc_s2_vkey.json` with `gen-doc-verifier.cjs`. The output is byte-identical to the committed file.
- Selector: `keccak("verifyProof(uint256[2],uint256[2][2],uint256[2],uint256[29])")[0..4]` = `54b8a146`, as in `service.js`.
- Bytecode: I compiled the committed `DocVerifier.sol` with the repository's solc settings (optimizer 200, viaIR, paris). The result is exactly equal to `plan11.json` `txs[0].data`.
- vkey SHA-256: `151cea36…` matches the plan.
- Stale signal indices: I searched the whole repository at 9c3b2be (Kotlin, Rust, JS, Solidity, docs). No consumer still assumes 24 signals or the old indices. `DocProofActivity.kt` reads only indices 0–6, which are unchanged. The contract test's new indices are correct: 8 is nameKey, 13 challenge, 15 pB0, 23 nB0, 26 nZ1, 28 pnTag.

---

## Part A: circuit, contract, enrolment service, migration, deployment plan

### A1: High. The name key lets anyone who knows a member's name, birth date and sex test whether that member enrolled

**Where:**
- `reference/enrol-service/src/service.js:195-214`: `/evaluate` is an open OPRF oracle.
- `service.js:237`: `verifyCalldata(body.proof, ps)` sends all 29 public signals to four third-party RPC endpoints (`RPC_URL` and `RPC_FALLBACKS` in `wrangler.toml`).
- `schema.sql`: `fn` is stored for every member.

**What is wrong:**
- Before #83, the pilot's issuing state used the DG13 number path, so neither of a pilot member's fingerprints could be recomputed from widely known data. One needed the national number or the passport number.
- The name key is `F = H(DST_F, x, k·x)` with `x = HashToCurve(2, nationality, MRZ name, birth day, sex)`. These values are often public: social media, CVs, leaked registries.
- `/session` needs only an issuing-state code, and `/evaluate` answers any valid subgroup point, with a DLEQ proof that it used `k`.
- So anyone can compute the name key of any person they can describe, at one evaluation per guess (three per session, within the global 300 sessions a day).

**Who can then test membership:**
1. **The four RPC operators**, and anyone who gets their logs. Each `eth_call` carries `nameKey` together with `birthDay`, `sexCode` and `natCode` in clear.
   - A targeted check costs one session.
   - Matching an observed enrolee against a list of candidate names costs one evaluation per candidate. Birth day, sex and nationality are already given by the calldata.
2. **Whoever holds the service's OPRF key and the D1 database.** This is the operator, or whoever compromises the Cloudflare account. They can test offline, with no limit, for every member, including Android members of number-path states. Those members were told the name is "never sent".
3. **Anyone who obtains a D1 dump, but not `k`.** They can test through the public oracle, as in point 1.

The ledger itself is not affected: `eth_call` writes nothing on-chain.

**Concrete attack:** someone wants to know whether a named journalist joined.
1. They open a session and blind `HashToCurve(2, nat, name, dob, sex)`.
2. They send the point to `/evaluate`, unblind the answer, and compute `F`.
3. They look for `F` in the calldata an RPC operator logged.

**Suggested fix (one of):**
- (a) Verify π_doc inside the Worker: Groth16 verification in `core.wasm`, which is already Rust and arkworks. No third party then sees fingerprints. Keep the contract only as a public reference.
- (b) Run your own RPC node.
- (c) Change the circuit to expose only `H(personKey, documentKey, nameKey)` publicly, with the keys sent to the service separately.

In any case:
- State in consent v0.8 that a name-based keyed fingerprint is kept, and who could test it.
- Consider a per-IP or per-signer limit on `/evaluate`. This does not fix the leak; it raises the cost.

### A2: Medium. The migration keeps pre-#83 members with an empty name key, and they can never get one, so the cross-path gap stays open for them

**Where:**
- `reference/enrol-service/scripts/migrate-83.sql:16` (`… SELECT fp, fd, NULL, …`).
- `reference/testnet/DEPLOYMENT.md` deployment 7 ("Members enrolled before keep their memberships; their name key is empty").
- `reference/android-prototype/README.md:55`.
- `service.js:258-268`: the restore branch.

**What is wrong:**
- Decision #83 and §4.2c say "enrolments made before it are redone". The migration and the docs do the opposite.
- "Redoing" is not even possible. A pre-#83 member who enrols again with the same passport hits `UNIQUE(fp)`, goes down the restore branch and gets their backup. No row is written, so `fn` stays NULL for good.
- The iPhone path will compare the name key against stored members. It can never match these rows.

**Scenario:** a member enrolled on Android before 2 December. They enrol again on the iPhone path with a second valid passport: a cancelled but unexpired one (§4.2b), or one from another state with the same nationality field. Both enrolments pass. This is exactly the T5 gap that #83 was made to close.

DEPLOYMENT.md says the migration was already applied on 2 December. The affected rows exist now, if any enrolment was made before.

**Fix (one of):**
- Delete the member rows made before #83: `DELETE FROM members WHERE fn IS NULL`, followed by the documented redo.
- Or backfill in the restore branch: `UPDATE members SET fn = ?3 WHERE fp = ?1 AND fn IS NULL`, using the name key just proven.

Also:
- Add a check before volunteers: `SELECT count(*) FROM members WHERE fn IS NULL` must be 0.
- Correct the docs.

### A3: Medium. The name-key condition is evaluated before the uniqueness constraints, so restore and "already enrolled" are misreported

**Where:** `service.js:255-273`.

**What is wrong:**
- In `INSERT … SELECT … WHERE NOT EXISTS (SELECT 1 FROM members WHERE fn = ?3 AND fp IS NULL)`, a false `WHERE` inserts nothing. SQLite then never checks `UNIQUE(fp)` or `UNIQUE(fd)`.
- I confirmed this with `node:sqlite`. With a stored row `(P, D1, N)` and a row `(NULL, D9, N)`, inserting `(P, D1, N)` returns `changes: 0` and no UNIQUE error.

**Consequences:**
1. **Restore lock-out.** Take an Android member X (`fp = P`, `fn = N`). Once any row with `fp IS NULL` and `fn = N` exists, X can no longer restore on a new phone and gets the "same name" refusal instead of the backup (#59). Such a row exists if the coordinator admits a namesake on iPhone, as §4.2c foresees ("contact the coordinator"), or if X's own iPhone enrolment slipped through via A2.
2. **Misreported document.** A passport already enrolled on iPhone (same `fd`) is answered with "a person with the same name … if this is not you, contact the coordinator". The correct answer is "this document is already enrolled". This sends a duplicate enrolment to the coordinator as a possible namesake case.

**Fix:**
- Check `fd` and `fp` first, with `SELECT … WHERE fd = ? OR fp = ?`, and keep the existing restore branch.
- Then insert with the `NOT EXISTS` guard, so the race protection stays in one statement.
- Alternatively, add `OR fd = ?2 OR fp = ?1` to the existing-row lookup in a pre-check, and keep the single guarded `INSERT` for atomicity.

Add tests for both cases.

### A4: Medium. Only one direction of the matching rule exists; the iPhone side, which is the point of #83, is not built or tested

**Where:**
- `service.js:255-256`: the only implementation of the rule.
- `service.js:279-286` (`/backup` keyed by `fp`).
- `test/service.test.mjs`: the name-key test inserts an `fp IS NULL` row by hand.

**What is wrong:**
- The code refuses an Android enrolment that matches an existing `fp IS NULL` row. Rule 3 also needs the reverse: a new iPhone enrolment, which has no person key, must be checked against the name key of every member, whether or not that member has a person key.
- Nothing implements or tests the reverse. If the iPhone insert copies this statement with `?1 = NULL`, it still compares only with `fp IS NULL` rows. An Android member could then enrol again on iPhone with a second passport, and the gap stays open.
- `/backup` updates `WHERE fp = ?1` and `/enrol` stores `sessions.fp = personKey`. For an iPhone row both are NULL, so the mandatory backup of §4.2a/T8 cannot be stored as written.
- README and DEPLOYMENT text present #83 as closing the gap. Today it closes half of it.

**Fix:**
- For the iPhone insert, use `WHERE NOT EXISTS (SELECT 1 FROM members WHERE fn = ?3)`, after the `fd` check.
- Key the backup on `fd` for rows with `fp IS NULL`.
- Write an end-to-end test that covers both orders: Android then iPhone, and iPhone then Android.
- Until this exists, say plainly in the docs that only Android-after-iPhone is caught.

### A5: Low. The spec's rule 3 contradicts rule 2 and the code for name-path issuers

**Where:** `docs/specs/two-enrolment-paths-v0.1.md:98` ("… or a name-path issuer") against rule 2 and `service.js:256`.

**What is wrong:** a name-path member has a person key (equal to its name key). Under rule 2, the name key is then not used against a number-path enrolment, and that is what the code does. Rule 3's wording says it should be used.

**Practical impact:** small. The name key includes the nationality field, so a collision needs two issuers that write the same nationality.

**Fix:** reword rule 3 as "only when one side has no person key", and say what applies to name-path members.

### A6: Low. The migration is not atomic, not idempotent and has no backup step

**Where:** `scripts/migrate-83.sql`.

**What is wrong:**
- The script does `CREATE members_new`, copy, `DROP members`, then `RENAME`.
- I could not confirm that the D1 console runs a pasted script as one transaction. If execution stops between `DROP` and `RENAME`, the members table is gone.
- If someone runs it a second time with an executor that continues past the failing `ALTER`, the copy step rewrites every `fn` to NULL. That would silently undo #83 for members already enrolled under v0.19.

**Data loss in the normal case:** none. The test confirms that rows and backups survive. `UNIQUE` semantics are right: a nullable `fp UNIQUE` allows many NULLs, `fd NOT NULL UNIQUE` is kept, and `fn` is non-unique and indexed.

**Fix:**
- Take a D1 Time Travel bookmark first, and write it in the runbook.
- Run the script with `wrangler d1 execute --file`.
- Guard the rebuild, e.g. abort if `members` already has an `fn` column.
- Copy `fn` rather than `NULL`, if the column exists.

### A7: Low. Old apps and in-flight sessions fail with unclear errors

**Where:** `service.js:197` and `service.js:222`.

**What happens:**
- App v0.18.x sends no `nB` and gets `400 blinded points expected (pB, dB, nB)`. The app shows this inside "refused: …", with no hint to update.
- A session evaluated by the old Worker and finished by the new one hits `JSON.parse(null)[0]` and returns a 500. In practice the 24-signal length check usually fires first.

**Fix:**
- Return a recognisable "update the app" refusal, e.g. 426 with `minApp: 27`.
- Publish the minimum app version in `/info`.
- Refuse sessions whose `nB` is NULL with 410.

### A8: Low. Nothing enforces "not for volunteers before consent v0.8"

**Where:**
- `android-prototype/README.md:55`.
- `DEPLOYMENT.md`: the service with the name key was deployed on 2 December.

**What is wrong:** from now on, every enrolment stores a name key, while the consent in force says the service keeps two fingerprints. The only safeguard is a README sentence.

**Fix:** gate enrolment on a consent version the app sends (or a service flag) until v0.8 is in force, or record that only the founder's test enrolments are made until then.

### A9: Info. The second `evaluate` call is safe but wasteful

**Where:** `service.js:204-210`; `service-core/src/lib.rs:165-173`.

**Checked:**
- Each answer uses its own 64-byte slice of fresh randomness.
- The second call gets a new `randomHex(128)`.
- So no DLEQ nonce is reused across the three proofs, or across the discarded `dZ/dC/dS` of the second call. That discarded proof is never sent.
- Using the same OPRF key is intended: the iPhone path must compute the same `fn` service-side.
- One evaluation per session is kept, because the claim (`state 0 → 1`) happens before either call. If the second call fails, the session is spent without any answer being returned.
- The counter now adds 3 per session. It is a statistic only; no limit uses it.

**Suggestion:** add a core function that answers *n* points, to avoid one scalar multiplication and DLEQ pair per session.

### A10: Info. Documentation drift

- `docs/specs/pilot-enrolment-service-v0.1.md:13` still says the service stores "only: person key `Fp`, document key `Fd`, …". It should add `Fn`.
- The comment at `document_core.circom:243`, "last, so that the earlier signals keep their places", is true only for the outputs. Every public input moves by one, and `pnSrc`/`pnTag` move by five (22→27, 23→28). `service.js` `SIGNALS` and the contract test are already correct.

### A11: Info. Carried over, not introduced here: the TEST-ONLY setup is reproducible by anyone

**Where:** `DEPLOYMENT.md` (vkey "reproducible with `prove-mem`, seed 1").

**What it means:** anyone can rebuild the trapdoor and forge π_doc with any fingerprints. Two consequences follow:
- The one-person rule holds only against honest volunteers.
- Combined with A1's oracle, an attacker could pre-register a chosen person's name key. Once the iPhone direction (A4) exists, that blocks that person.

This was accepted earlier as TEST-ONLY. I list it because it limits what this change can guarantee.

### Part A, checked and found sound

- **Circuit (`fingerprint.circom:335-340`).** `nk` uses constant tag 2 and the values `natCode, name0, name1, birthDay, sexCode`. Here `name0` and `name1` are linear combinations of DG1 bytes (positions L1+5 … L1+43), and DG1 is hashed into the signed security object. `nameKey` therefore cannot differ from the signed MRZ.
- **Swapping inputs.** The name-key inputs cannot be swapped with the person-key or document-key inputs. Each `KeyedFingerprint` binds its own `B`, `Z`, `r` and `V`, and the service compares `nB`/`nZ` with what it stored for this session. The test also covers swapping in the document key's inputs and an answer from another key.
- **Inherited constraints.** Odd `r`, `r < ℓ` and `W = 8·V` are inherited unchanged.
- **Name path.** For name-path issuers `nameKey = personKey`, as the spec says.
- **Atomicity.** The single guarded `INSERT` is atomic in D1/SQLite. Two concurrent Android enrolments cannot both pass the `fn` guard, and `UNIQUE(fd)` and `UNIQUE(fp)` still hold. I found no race. The problem is the order of the checks (A3), not atomicity.
- **NULLs.** `fn = ?3` never matches NULL rows, which is correct but is the cause of A2. `?3` is always a field string from the proof.
- **Refusal message.** "Same name …" is only reachable after a verified π_doc carrying that name key, i.e. by a holder of a genuine passport with the same nationality, name, birth date and sex. It tells a namesake that someone with these details enrolled through the iPhone path. That is a low leak, accepted by #83. The counter `refused:same-name` is not shown in `/info`.

---

## Part B: phone side (Rust native prover, Kotlin app)

### B1: Low. The new "same name" refusal is not handled by the app

**Where:**
- `EnrolActivity.kt:261-272` (`explain`).
- `EnrolActivity.kt:546-548`: only `alreadyEnrolled` is handled.

**What happens:** a 409 with `sameName: true` falls to `L10n.t("refused", m)`. The volunteer sees the service's English sentence inside the localised frame, and there is no way to reach the coordinator. This is the refusal #83 expects namesakes to meet.

**Fix:** add a localised `sameName` text with the coordinator contact. Keep the report line.

### B2: Low. A new phone secret, `nX`, is easy to guess from public data and is handled as an immutable string

**Where:**
- `native-prover/src/fingerprint.rs:190`: `secret.nX`, `nR`, `nH`.
- `EnrolActivity.kt:522-528`: `prep.toString()` is passed through JNI twice.

**What is wrong:**
- `nX = HashToCurve(2, nationality, name, birth day, sex)` is computed without any key. Anyone who sees it can confirm a guessed name and birth date offline. `nR` together with `nB` gives the same.
- `pX`/`dX` follow the same pattern, but they need a national number or document number. `nX` needs only data that is often public.
- The secret lives in Java `String`s, which cannot be wiped. It could reach a heap dump or a crash report.
- I found no place where `prep` is logged or put in `shareText`.

**Fix:**
- Keep round-1 secrets in a Rust-side handle, or return only `pB`/`dB`/`nB` to Kotlin.
- Drop `prep` right after `fpMember`.
- At least, never include it in reports.

### B3: Info. The Rust round-1 and round-2 changes are correct; more negative tests would help

**Checked:**
- `prepare` uses a second run of the unchanged `fp_helper` graph for the name t-values (`fingerprint.rs:181`). It also recomputes the document values, which is harmless (about 1 ms).
- `complete` computes the third challenge from a second helper run with `[qs[2], 0]` (`fingerprint.rs:224`). This matches the service's `dleq_hash`: the vectors agree, and a wrong `nS` is refused.
- `nR` comes from `random_odd()`, which is uniform below ℓ and odd. Fixed test values are checked for oddness.
- `Z` is checked to be in the subgroup and `K` to be valid before use. The member number and backup seed still derive only from the person key, as specified.

**Gap:** `fp-check.rs` tests only a tampered `nS` and a wrong key. Swapped answers (`nZ` ↔ `pZ`) and a tampered `nC` are not tested.

### B4: Info. The Kotlin wiring is consistent

- `EnrolService.evaluate` sends `nB`.
- The JNI signature of `fpTestService` gained `nb` on both sides.
- `fpPrepare` passes `None` for the fixed r.
- `DocInput.withKeys` merges the `n*` inputs generically.
- `DocProofActivity` reads public indices 0–6 only.
- `versionCode` is 27.
- CI (`android-prototype.yml:99-108`) checks Rust against the JS reference and checks that the app's proving key gives exactly `doc_s2_vkey.json`.

---

## Not checked

- No run on a device, no real passport, no proof made by the app against the deployed service. I read `e2e.local.mjs` but did not run it.
- The on-chain code at `0x5DcBFaA0…396d`. The proxy refused the Base Sepolia RPC from this environment. I checked plan bytecode = compiled source = vkey only offline. The plan page's check is only "code exists".
- That the APK's proving key matches the vkey. This relies on the CI `cmp`; I did not see a CI run.
- Whether the D1 console runs the migration script in one transaction (A6), and the production D1 contents (how many rows have `fn IS NULL`, A2).
- The iPhone path (ZKPassport) and whether its rebuilt MRZ name matches the chip byte for byte (T6, measurement 5.3). If it does not, the name key never matches across paths.
- Real-world stability of the name key: transliteration changes between passport issues, MRZ names truncated at 39 characters, unknown birth days. These affect how often it matches correctly, not soundness.
- The soundness of the inherited `KeyedFingerprint`/Elligator constraints. I only re-read them; no formal analysis, no human cryptographer.

## Verdict

**Not ready for volunteers as it stands.** It can go to volunteers after these fixes:
- **A1:** stop sending fingerprints to third-party RPCs, by verifying in the Worker or a hash-committed circuit output. As a minimum, if the founder accepts the risk, state it in consent v0.8.
- **A2:** remove or backfill the member rows with an empty name key.
- **A3:** check `fd`/`fp` before the name-key guard.
- **A8:** consent v0.8 in force.
- **B1:** a handled, localised same-name refusal.

**A4** must be built and tested before the iPhone path opens. Until then, the docs should say that only the Android-after-iPhone direction is enforced. A6, A7, B2 and B3 are recommended, not blocking.

— Kautilya (AI agent, Proof of One)

---

## Response (v0.19.1, 2 December 2026)

Fixed by the agents who wrote v0.19, not by the reviewer; the fixes themselves have not been reviewed independently.

| Finding | Status |
|---|---|
| A1 | Fixed: π_doc is checked inside the Worker (`verifyGroth16`, `reference/service-core/src/groth16.rs`); no RPC call remains. The OPRF-key holder can still test a named person: to be stated in consent v0.8. A per-IP limit on `/evaluate` is not added (Workers see the IP; keeping it would be a new record). |
| A2 | Fixed: an enrolment again with the same passport fills in the name key of a member enrolled before #83. Before volunteers, `SELECT count(*) FROM members WHERE fn IS NULL` must be 0. |
| A3 | Fixed: the known person, then the known document, are looked up before the guarded insert. |
| A4 | Open: the iPhone direction is built with the interim iPhone path (block 2). |
| A5 | Fixed: rule 3 of `two-enrolment-paths-v0.1.md` reworded. |
| A6 | The script was applied once and is marked so; runbook in `DEPLOYMENT.md` (Time Travel bookmark, `wrangler d1 execute --file`). |
| A7 | Fixed: 426 with `minApp`, `minApp` in `/info`, 410 for a session without the name key. |
| A8 | Open: until consent v0.8 is in force, only the founder's test enrolments are made. |
| A9 | Not changed. |
| A10 | Fixed: the service spec lists `Fn` and the backup; the circuit comment is corrected. |
| B1 | Fixed: localised `sameName` and `updateApp` texts in eight languages. |
| B2 | Partly: the round-1 secrets are cleared in Kotlin once used and are never in the report; a Rust-side handle is left for later. |

Not yet measured: the processor time of `verifyGroth16` in WebAssembly against the Worker's budget (3.4 ms natively). CI prints it.
