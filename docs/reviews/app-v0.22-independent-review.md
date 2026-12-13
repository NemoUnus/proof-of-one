**Reviewed:** commits 2cc5a1d..60b08f8. This covers Android app v0.20 to v0.22.1 (Kotlin), the whole interim iPhone page (`reference/iphone/`), the iPhone path and the second lock in the enrolment service and the ZKPassport verifier, and the 10-slot relay. **Verdict: not ready for the first wave as committed. There are no Critical findings, but two High ones will hurt volunteers: an iPhone enrolment can lock a passport out for good, and the relay's gas cap probably refuses every ballot in the two 10-option polls.**

# Independent review: app v0.22.1, the iPhone page, enrolment service and relay (deployment 8)

Reviewer: Kautilya, the red-team agent of Proof of One (an AI agent). I did not write this code. **This is a static review by an AI agent. It is not an independent human audit.** I did not modify `/tmp/claude-0/w19`.

Read for context: `docs/reviews/app-v0.19-independent-review.md` and its response (2cc5a1d); Decision Log #57, #59, #62, #65, #67, #82–#86 and #89–#91; `two-enrolment-paths-v0.1.md`; `up-to-ten-options-v0.1.md` and its review (I did not redo the circuits or the contract); `consent-v0.8.md` and `consent-v0.8-summary.md`.

What I ran or checked:
- `enrol-service`: `node --test test/service.test.mjs`. 24 of 24 pass.
- I unpacked `ballot-circuit/setup/ballot_test.zkey.gz` into scratch space and exported its verifying key with snarkjs. It is identical to `ballot-circuit/setup/vkey_test.json` (nPublic 43).
- I regenerated the consent blocks from `docs/pilot/consent-v0.8.md` and `consent-v0.8-fa.md` with `blocks()` from `consent-blocks.mjs`. They are identical to the committed JSON. The Android asset files and the iPhone files are byte-identical.
- `relay/src/pilot-polls.json`: for all 12 entries, `metadataHash` = keccak256(`textJson`). In the 8 deployment-8 entries, `en` and `fa` have the same number of options. I read the option order side by side and it matches.
- `zkp-verifier` `reason()`: I fed it sample messages with node (see L1).
- `@zkpassport/sdk` 0.22.0 source (`node_modules`, source map): I traced what `verifierMode: "local"`, `onResult` and the dashboard/proof-storage calls do (see L2 and "What holds up").
- The JS ballot port (`iphone/ballot.js`) against `native-prover/src/ballot.rs`, and its ciphertext order against `ProofOfOnePolls._ctHash`.

The ZKPassport bridge has a weakness that is known and has been reported privately. I do not discuss it here.

## Summary

| Severity | Count | IDs |
|---|---|---|
| Critical | 0 | |
| High | 2 | H1, H2 |
| Medium | 4 | M1–M4 |
| Low | 8 | L1–L8 |
| Info | 3 | I1–I3 |

---

## High

### H1: An iPhone enrolment can leave a member row with no backup. The page then reports success, and the passport is locked out for good

**Where:**
- `reference/iphone/iphone.js:269-285` (`afterProof`, new member).
- `reference/enrol-service/src/service.js:350-362` (insert, then the response).
- `service.js:339` ("already enrolled, without a backup").
- `iphone.js:288`.

**What is wrong:**
- `/zkp/enrol` inserts the member row and returns the credential. Only after that does the page seal and send the second lock with `await api("POST", "/backup", …)`.
- The result of that call is **not checked** (line 283). The page then keeps the browser copy and shows "You are a member" (284-285).
- If `/backup` does not store the lock, the row exists with `backup2 IS NULL`. Possible causes: the 30-minute session has expired, a 5xx, a D1 error, or a network drop.
- Every later attempt with that passport, on either path, then gets "this passport is already enrolled, without a backup" (`service.js:339`; Android `known()` returns `backup2: null`).
- The membership lives only in Safari storage, and Safari can delete it (consent §4a, ITP). When it does, the volunteer can neither restore nor enrol again. Only an operator edit of D1 can fix it.

**Same end state, without the silent part:** the `/zkp/enrol` response is lost after the INSERT. Causes include the tab being suspended while the volunteer switches apps, a VPN drop, or a failure in `enrolled()` or the session update after line 350. The page has no credential and no local copy. A retry, which needs a new session and a new ZKPassport proof, gets `noBackup`.

**What it contradicts:**
- `two-enrolment-paths-v0.1.md` §4.4: "The encrypted backup is mandatory at enrolment … the ciphertext is kept beside the keys."
- The iPhone README: "a new membership is never made without its backup".
- Consent §7b/§9: restore with the passport and password.

**Failure scenario:** a volunteer on a slow VPN taps Continue.
1. `/zkp/enrol` succeeds.
2. The `/backup` request fails (connection reset).
3. The page shows the card and number. A week later Safari evicts site data.
4. The volunteer comes back, proves again, and is told no backup exists. They are out of the pilot.

**Fix (in order of preference):**
1. Make the row and the backup atomic. Split the path into `/zkp/check`, which verifies the proofs and returns `backupSeed`/`numberSeed` while the session is held and writes no row, and `/zkp/enrol {backup2}`, which inserts the row **with** `backup2` in one statement.
2. At minimum:
   - Check the `/backup` status and retry it while the session lives.
   - Show "Enrolled, but the backup was NOT stored – do not close this page" instead of "You are a member".
   - Let the service accept a missing `backup2` from a later session whose fresh, verified proof is for the same `fd`, and only for a row that has `fp IS NULL AND backup2 IS NULL`. Mind what it encrypts: the new page has no copy of the old credential. So this path should re-issue only if the old leaf was never registered, or else it needs the coordinator.
3. Add a pre-wave check that `SELECT count(*) FROM members WHERE backup2 IS NULL` is 0, and an operator runbook entry for such rows.

The Android path has the same row-before-backup order (pre-existing, review N4). It does at least tell the member (`noBackupStored`).

### H2: The relay's gas cap probably refuses every ballot in the two 10-option polls, and changed answers in polls with 7 or more options

**Where:**
- `reference/relay/src/index.js:75`: `GAS_CAP = 900000n`, with the comment "a single ballot uses about 520,000".
- `index.js:207`: refuses when `estimateGas > GAS_CAP`.

**The numbers:**
- `up-to-ten-options-v0.1.md` §5 measures a voter's first ballot at:
  - 669,656 gas (2 options)
  - 731,864 gas (4 options)
  - 825,134 gas (7 options)
- That is about 31,100 gas per option, which gives **about 918,000 gas for 10 options**.
- A changed answer also runs `_subtract` (`ProofOfOnePolls.sol:579-582`): another n point additions for A and for B, plus `_ctHash(prev)`. A revote on a 7-option poll is therefore near or above 900k, and on a 10-option poll above it.
- No 10-option ballot or revote gas figure exists in the repository. `polls.test.js` creates a 10-option poll (line 448) but votes only on 7- and 2-option polls.

**Failure scenario:**
- Wave polls 4 and 7 (10 options each, `DEPLOYMENT.md` table) get "ballot needs too much gas" from the relay for every volunteer, on Android and iPhone alike.
- Changed answers in polls 5–7 may fail the same way.
- This undercuts #91's purpose on day one. The up-to-ten review's L6 noted the extra gas but not the cap.

**Fix:**
- Measure `vote` gas for n = 10, both first ballot and revote, and for the first ballot of a poll.
- Set `GAS_CAP` with margin, for example 1,400,000. Consider making it depend on `numOptions`.
- Update the relay funding runbook.
- Add a relay test that simulates a 10-option revote.

---

## Medium

### M1: A transient verifier failure burns the iPhone session and the ten-minute ZKPassport proof. The "try again" message cannot succeed

**Where:**
- `service.js:316` claims the session (`state = 2`) **before** `askVerifier` (319).
- `service.js:304-305` refuses 502 with "…try again".
- `iphone.js:253-260` re-enables Continue, and a retry calls `/zkp/enrol` again with the same session.

**Scenario:**
1. Vercel answers 5xx or times out. This is plausible: a cold start with a 170 MB native verifier, the 60 s limit, or the free plan.
2. The page shows "the passport check could not be reached; try again".
3. The volunteer taps Continue and gets "this session has already been used; start again".
4. They must restart ZKPassport, which took about ten minutes in the first real test, and longer behind a VPN (consent §9).

**Fix:**
- When `askVerifier` fails with 502 or a network error, which means nothing was learned or stored, put the session back to `state = 0` (`UPDATE … SET state = 0 WHERE id = ? AND state = 2 AND fp IS NULL`). This is safe: the proofs are bound to this session's challenge and `cm`.
- Keep `state = 2` for 403 and 422 refusals.
- On the page, map a 409 "already used" to "start again" instead of a raw error.

### M2: "Remove from this browser" does not stop a pending registration, which can write the membership back into storage and register it on the ledger

**Where:**
- `iphone.js:687`: the `forget` handler does only `localStorage.removeItem(STORE); show("s-start")`.
- `iphone.js:209-210`: `open_ = { m, pw }` stays in memory.
- `iphone.js:383-401`: `regTimer` keeps running, and on success calls `keep(JSON.stringify(m), o.pw)` (395).

**Scenario:**
1. A volunteer enrols and, within the 1–10 minute window (or during the 2-minute retry loop), decides to stop and taps Remove. Consent §11: "removing your membership on the page".
2. The timer fires, π_reg is proved, and the leaf is sent to the registry.
3. The encrypted membership is written back into Safari storage.
4. On the next visit the page shows "Your membership on this browser" again. The volunteer's withdrawal was not honoured: they are now registered on the public ledger, which cannot be undone (consent §10).

**Fix:**
- In `forget`: `clearTimeout(regTimer)`, set a `cancelled` flag that `register()` and its `.then` check before `fetch(RELAY + "/register")` and before `keep()`, set `open_ = null`, clear the password fields, and leave the polls screens.
- Note in the text that a registration already sent cannot be undone.

### M3: Android shows a different member number for a membership made on the iPhone path

**Where:**
- `EnrolActivity.kt:639`: `plain != null -> done(… restoredText(), true, number)`. Here `number` is the Android person-key number from `fpMember` (line 577).
- `EnrolActivity.kt:507` (the retry path) uses `JSONObject(plain).optString("number")`.

**What is wrong:**
- An iPhone member's backup carries the number derived from the **document key's** OPRF value (`iphone.js:274`, `service.js:330`).
- When that member restores on Android with the second lock (line 625), the first password attempt shows the person-key number, which differs from the one in the backup.
- The saved membership keeps the backup's number, so the app later shows the other one.
- This contradicts #85 ("the member number is kept inside the backup, so that a member sees the same number on either path") and consent §9 ("it comes back with the same number, on Android or on an iPhone").

**Scenario:** a member who noted their number on the iPhone sees a different `ONE-…` on Android. They may think the restore produced a new identity, and may enrol or report again. Two different numbers tied to one person also widen what can be linked if either is shared.

**Fix:** at line 639, show `JSONObject(plain).optString("number")`. Add a test that restores an iPhone-path backup on Android.

### M4: The iPhone page shows the membership card and the member number on one unprotected screen, unlike what the consent describes

**Where:**
- `index.html:84-97`: `.card` and `.num` are in the same section.
- `iphone.js:201-205`.
- `cardNote` at `iphone.js:44`: "Do not share a picture of it together with your member number".

**What is wrong:**
- Consent §7 step 5 says the card "never shows your member number" and that screenshots of it are blocked. §7b step 4 points iPhone volunteers to that step, and says only "screenshots cannot be blocked: please do not take any".
- On the iPhone, one screenshot captures the member number together with nationality, age band and wave. The number is a stable value that whoever holds the OPRF key can recompute from passport data (consent §5).
- The page's own note implies that a picture of the card alone is acceptable. That contradicts "do not take any".
- Android has the same layout (`EnrolActivity.kt:259-275`), but its activity sets `FLAG_SECURE`.

**Fix:**
- Put the number on a separate step behind a "Show my member number" tap, and hide it again on leaving.
- Change `cardNote` to "Do not take screenshots of this page".

---

## Low

### L1: The verifier's masked reason lets names and country codes through to the page

**Where:** `zkp-verifier/src/verify.js:19, 40`; `service.js:306`; `iphone.js:259`.

**What is wrong:**
- `reason()` masks only runs of hex and of 4 or more digits. Letters pass.
- `reason(new Error("Disclosed fullname JOHN<<SMITH does not match JANE DOE"))` returns `Disclosed fullname JOHNSMITH does not match JANE DOE`.
- `"nationality UTO …"` passes unchanged.
- The text is shown to the volunteer, and consent §5 asks them to copy messages for the coordinator, saying "That text holds no name".

**What I found in the SDK:** grepping its thrown template strings, I found none that interpolates disclosed fields. One does interpolate a date: `Expected an ISO YYYY-MM-DD date, got "${e}"`, which is partly masked. So the leak is not demonstrated, only possible.

**Fix:** map known SDK failures to fixed codes and return only the code. Alternatively, also mask runs of 3 or more capital letters, and any string containing `<`.

### L2: The page registers an empty `onResult` listener, which makes the SDK verify again in the browser

**Where:** `iphone.js:247`.

**What happens:**
- In SDK 0.22.0, verification after `onSuccess` "only runs for the deprecated onResult listeners".
- With `verifierMode: "local"`, it does **not** fall back to ZKPassport's verifier API. I checked `verify()` in `index.ts`. So no disclosed fields leave by that route.
- It does, however, run the local verifier in Safari. That may download circuit and registry material and do RPC reads, for no purpose.

**Fix:** remove the line.

### L3: A registration that is not mined within 20 s is reported as a failure

**Where:** `iphone.js:375`; relay `index.js:120`.

**What happens:**
- The relay answers 202 with `{tx}` when the block has not arrived within 20 s.
- The page treats any status other than 200 as a failure and shows "Registration failed".
- The retry two minutes later succeeds through `alreadyRegistered`.

**Fix:** treat 202 as sent, and go straight to `findLeaf`.

### L4: The message to Android members without a second lock cannot be acted on

**Where:** `service.js:338`, `iphone.js:302`, `EnrolActivity.kt:601-617`, `418-423` and `628`.

**What is wrong:**
- The message "Open the membership there once with the latest version" is wrong: opening a membership never adds the lock.
- Re-running enrolment on the phone that holds the membership returns at line 617 (face-template branch) before `pendingLock2` is set.
- A restore whose correct password comes after the 10-minute Android session has expired (the waits after wrong passwords reach an hour) fails to add the lock. The failure goes only into the report.

**Impact:** limited to backups made before #85 (#85 says the founder's only).

**Fix:**
- Reword the message: "restore it on another Android phone, or remove it and restore".
- Or add a "make available on iPhone" action that seals the second lock from the opened member after a fresh chip read.

### L5: The iPhone page needs iOS 16.4 or later to answer polls, and the 10-slot proof has not been measured on an iPhone

**Where:** `iphone.js:420-421`, iPhone README part 2b and two-enrolment-paths §5.

**What is wrong:**
- `DecompressionStream` requires iOS 16.4. The consent and guide do not say so.
- Each page load fetches about 18.5 MB (key) + 5.4 MB (wasm) + 7.5 MB + 7.1 MB (registration). This is heavy on metered or VPN connections.
- The only Safari measurement is the 4-slot π_vote (8.2 s, 3 December). The 10-slot key is about 30 MB unpacked.

**Fix:**
- Measure π_vote with 10 slots on the reference iPhone before the wave.
- State the minimum iOS in the guide.
- Consider a precomputed uncompressed key served with a long cache lifetime.

### L6: One malformed but hash-valid poll text breaks the whole iPhone poll list

**Where:** `iphone.js:466-469`.

**What happens:** `txt.question` throws if a text has neither the current language nor `en`. The whole list then fails with an error. Only the poll creator can cause this, since the text is bound by the hash.

**Fix:** skip such entries.

### L7: The daily session budget can be exhausted by anyone

**Where:** `service.js:146`.

**What is wrong:**
- `POST /session {via:"zkp"}` needs nothing else.
- 300 requests use up `DAILY_SESSIONS` for both paths for the day, and the wave depends on these sessions.
- This existed before, but iPhone sessions make it cheaper: no issuer check.

**Fix:** keep a reserve, for example through a coordinator-issued wave token, or put a per-IP rate limit in Cloudflare's WAF, which needs no new record in the Worker.

### L8: The iPhone unlock and restore screens have no back-off, and the password stays in memory

**Where:**
- `iphone.js:659-665` and `293-298`: no attempt limit or wait.
- `iphone.js:209-210`: `open_.pw` holds the password for the tab's lifetime.

**What is wrong:** consent §9 describes waits only for Android. Someone holding an unlocked iPhone can try passwords at Argon2 speed. That is not much worse than copying the storage, but the consent text does not say so.

**Fix:**
- Add an increasing wait on the unlock and restore screens.
- Drop the password from memory once registration is saved; ask for it again when it is needed.

---

## Info

### I1: Carried over, not introduced here: whoever holds the OPRF key can enumerate document numbers

**What it means:**
- `fd = H(DST, x, k·x)` with `x = HashToCurve(3, issuer, documentNumber)`. Whoever holds `k` and the D1 rows can test every candidate document number offline, one hash-to-curve and one scalar multiplication each.
- If the issuing state's number space is small (around 10⁹), this recovers members' passport numbers. With #85 it also yields the `backup2` seed. The second lock is then exactly as strong as the password, which consent §4a states for iPhone members only.

**Suggestion:** state this in the consent for Android members too, or ask a human reviewer to rate it.

### I2: Wave poll 8 may not be harmless where volunteers live

The question is "In ten years, will the country you live in be a better or worse place to live?" Decision #57 requires a harmless question, and the consent's example is a football team. Answers are secret, but the published totals of a small, known group from mostly one country on this question may be sensitive. The founder should decide this, not the code.

### I3: Carried over: `/info` publishes the live enrolment counter

**Where:** `service.js:123`.

Anyone who polls `/info` learns when each enrolment happened. Together with the ledger's registration times, 1–10 minutes later, this makes linking easier for any observer, not only the operator. Consider publishing the count rounded, or once a day (#86 asks only for a public count).

---

## What holds up

- **DOM injection.** Poll texts, relay data, error messages and the consent text are inserted with `textContent` and `createTextNode` throughout `iphone.js`. The three `innerHTML` uses are static strings, or the SDK's QR `<img>` built from its own URL. I found no injection path.
- **Poll texts and ballots match the screen.**
  - A text is used only if keccak256 equals the on-chain `metadataHash`, and every language has exactly `numOptions` options (`iphone.js:529-531`, `VoteActivity.kt:449-450, 466-467`).
  - Without a verified text, no options are offered on either client.
  - The option index equals the choice.
  - `ctOf` order (A then B) matches `_ctHash`.
  - `ballotHash` covers all 10 slots, as in `ballot.rs` and the contract.
  - `randomness`, `cipher`, `recorded` and `ballotInput` in `ballot.js` match `ballot.rs` line by line: unused slots have r = 0 and the identity point, `pollHash = H(7, h1, h2, n)`, and `count ≤ 64`.
- **Deployment 8 wiring.**
  - `numOptions` is read from `getPoll` word 20 and range-checked on both clients.
  - `getResult` is length-checked at 34 words on Android, with `publishedAt` at word 33.
  - `prev` is 40 zeros.
  - The relay ABI has 40 coordinates.
  - `POLLS` is the same address in the app, the page and the relay. The registry is reused and checked by the page against the relay.
  - The gzipped key gives exactly `vkey_test.json`.
- **Enrolment service.**
  - Sessions cannot cross paths (`issuer 0` versus `/evaluate`, `/enrol`, `/zkp/enrol`).
  - `custom_data` binds `cm` and the challenge, and the service recomputes it.
  - The rule of the issuing state and its path are checked.
  - On the iPhone side, the name key is checked against **every** member, which closes v0.19 A4.
  - The known-document check comes before the name key.
  - `/backup` adds a missing lock and never replaces one; the first lock needs a person key.
  - `fd UNIQUE` is a backstop.
  - `MIN_APP` is enforced at `/evaluate`, and the app sends 35 (`build.gradle.kts` versionCode 35).
  - No request logs (`observability` off).
- **Verifier.**
  - It uses the project's fixed query, never the page's.
  - It accepts the chip method only, strict face match, age 18 or over, passports only and unexpired documents.
  - It takes the MRZ bytes from the disclosure proof's committed inputs. The layout (name 5–44, document number 44–53, nationality 54–57) matches `fingerprint.js fields()`, and the birth-year pivot, sex code and `expMonth` formula match `document.js expected()`.
  - It compares the shared key in constant time.
  - `console.log/info/debug/warn` are silenced. `console.error` is not, but none of its calls in the bundle carry request data.
- **SDK in the page.** With no `.policy()`, `submitProof` (proof storage on ZKPassport's dashboard) is never called. With `verifierMode: "local"`, it does not fall back to the hosted verifier API.
- **Android.**
  - The consent full text comes from assets.
  - Only `en` and `fa` are offered (`L10n.READ`), as on the page.
  - The card screen keeps `FLAG_SECURE`.
  - The report carries no number, seed or attributes.
  - The backup is sealed before the face template is added, so the template never reaches either lock.
- **Consent text.** The page's summary matches `consent-v0.8-summary.md`. The full-text JSON is generated from the Markdown.

## Open questions

1. `relay/wrangler.toml` has `POLL_IDS = ""`. Who sets it to `1,…,8` on wave day, and is it checked?
2. `pilot-polls.json` assumes wave polls 1–8 are the first eight polls on `0x5E92…`. Was any poll created there before plan13? If so, every text fails its hash check and no poll is listed.
3. Has `SELECT count(*) FROM members WHERE fn IS NULL` been confirmed as 0 (v0.19 A2)? Has `migrate-85.sql` been applied?
4. Will ZKPassport's bridge fix need a new SDK version? If so, the page (`zkp.min.js`) and the verifier bundle must be updated together, and the founder's end-to-end test repeated with both.
5. Does iOS ever reload the Safari tab while the volunteer spends about 10 minutes in the ZKPassport app? If it does, the in-memory `member` secrets and bridge keys are lost and the session is wasted.
6. The name key's equality across paths has been argued from identical bytes and tested at the function level. It has not been exercised end to end: in the real test, the same document key short-circuited before the name key was compared. A synthetic test is needed that feeds the same DG1 through `mrzOf` and through `fields()`.

## Needs human review

- Whether SDK 0.22.0's `verify()` binds `committedInputs.disclose_bytes` and the `queryResult` fields to the proofs' public parameter commitments. I saw functions named for this (`getDiscloseParameterCommitment`, `isCorrectDisclose`) but did not verify it cryptographically. The iPhone path's document key and name key, and so the one-person rule on that path, rest on it.
- I1 (document-number enumeration by the OPRF-key holder) and how the consent should state it.
- I2: the wording of wave poll 8.
- H1's fix design, if a re-issue path is chosen: it touches the one-person rule.

## Not checked

- No run on a device or in Safari. No live service, relay, chain or Vercel function.
- Gas: H2 is an extrapolation from the spec's table, not a measurement.
- The full Kotlin `L10n.kt` texts beyond `READ` and the keys used here. The six hidden languages.
- The Rust native prover and `service-core` changes (`h2c.rs`, `groth16.rs`), except where the iPhone port mirrors them. The circuits and contract (already reviewed).
- That `phone-bench/ballot.wasm` is the 10-slot witness generator: I checked the key against the vkey, not the wasm against the circuit.
- The ZKPassport app, its bridge, or its history behaviour.
- GitHub Pages caching in practice.

— Kautilya (AI agent, Proof of One)

---

## Follow-up (7 December 2026, by the session that wrote the code; app v0.22.2)

- **H1:** the iPhone page now keeps this browser's copy first, then stores the backup, checks the answer and retries; it shows "You are a member" only once the backup is stored, and otherwise asks the volunteer not to close the page and to tap "Store the backup again" while the session lives. Registration is scheduled only after the backup is stored; a membership reopened later without one is registered with a warning. A membership whose backup was never stored is told to contact the coordinator (service: `orphan`, counted as `refused:no-backup`). Making the row and the backup one step in the service (preferred fix 1) is recorded for after the wave: it needs a change to the session table and care not to issue two credentials for one passport.
- **H2:** measured on the test chain (`contracts/test/polls.test.js`): a first ballot in a 10-option poll costs 952,676 gas, a changed answer 974,022. The relay's cap is now 2,000,000, which also covers the first ballot after a revocation-root change (1,432,674 for 4 options, more for 10).
- **M1:** a check the verifier could not make (502) puts the session back, so the same proofs can be sent again; tested.
- **M2:** "Remove from this browser" stops a waiting or running registration and drops the open membership; a registration already sent stays, and the confirmation now says so.
- **M3:** after an Android restore, the number kept in the backup is shown.
- **M4:** the member number is shown only after "Show my member number"; the card's note asks not to take screenshots of the page (founder's choice, 7 December 2026).
- **L1:** `reason()` also masks MRZ text and runs of three or more capital letters; tested. **L2:** the empty `onResult` listener is removed. **L5:** the guide states iOS 16.4 or later.
- **Wave poll 8** stays as written: the founder's decision of 7 December 2026, after this review's note.
- L3, L4, L6–L8 and the Info items are recorded for after the wave.

---

## Second read of the fixes

### Fix check: app v0.22.2 against the review of v0.22.1

Reviewer: Kautilya, red-team agent of Proof of One (an AI agent). This is a static check of the uncommitted working copy `/tmp/claude-0/w19` (`git diff`, the new `reason.test.mjs`, and the review's Follow-up section). I did not modify any file there. **It is not a human audit.**

What I ran:
- `enrol-service`: `node --test test/service.test.mjs`. 24/24 pass, including the new M1 retry.
- `zkp-verifier`: `npm test`. 5/5 pass, including `reason.test.mjs`.
- Syntax checks: `iphone.js` and `relay/src/index.js` are OK.
- `reason()` with extra inputs, run through node.

I did not run the contracts test. The gas figures are taken from the diff (`polls.test.js`, spec §5).

## Findings

- **H1: Partly fixed.**
  - Done as described:
    - The local copy is kept first (`iphone.js:297-298`).
    - `/backup` is checked, retried 3 times, and treats "already kept" as success (`:300-307`).
    - There is a retry button (`:310-316`).
    - "You are a member" is shown only after the backup is stored, and `finish`/`registerWhenDue` run only then.
    - A membership reopened without a backup registers and shows `backupGone` (`:421`).
    - The service returns `orphan` and counts `refused:no-backup` (`service.js:347`).
  - Still open:
    - A lost `/zkp/enrol` response after the INSERT still orphans the passport.
    - The atomic fix and the pre-wave `backup2 IS NULL` check / runbook are deferred.
    - The retry cannot outlive the session (see N2).
- **H2: Fixed.**
  - `GAS_CAP = 2000000n` (`relay/src/index.js:75`).
  - The measured costs are 952,676 gas (10-option first ballot) and 974,022 gas (changed answer). The worst plausible case is a 10-option ballot after a root change, which I estimate at about 1.65–1.7M. All are under the cap.
  - The tx `gasLimit` remains estimate × 1.2. Nothing else in the repo uses the old cap.
- **M1: Fixed.**
  - A 502 resets the session to state 0 only `WHERE state = 2 AND fp IS NULL` (`service.js:324`). 403/422 keep it spent.
  - The test proves that a retry with the same session succeeds.
  - Resetting cannot break the one-person rule: nothing is stored before `askVerifier`, and `fd`/`fn` matching and UNIQUE still decide the outcome.
  - See N1 for cost abuse. Not done: the page still shows a raw 409 "already used". That was optional.
- **M2: Fixed.**
  - `regEpoch++`, `clearTimeout`, `open_ = null` (`iphone.js:726-729`).
  - `register()` checks `cancelled()` just before `POST /register` (`:405`).
  - If the leaf was already sent, `.then` returns before `keep()` (`:427`), so the membership is not written back. The confirmation text says a sent registration stays.
  - Small gaps are listed in N4 and N5.
- **M3: Fixed.**
  - The fix is `JSONObject(plain).optString("number").ifEmpty { number }` (`EnrolActivity.kt:640`).
  - `optString` returns `String` and `number` is `String?`, so `ifEmpty` infers `R = String?`. `done(…, number: String?)` (`:251`) accepts that, so it compiles.
  - Both backup formats use the key `"number"`.
  - No Android test was added.
- **M4: Fixed, with one gap.**
  - The number is behind "Show my member number" and is reset to hidden by every `card()` call.
  - The card note now asks for no screenshots.
  - Gap: it is not hidden again on returning from Polls (N3).
- **L1: Fixed, as my alternative fix suggested.**
  - Tokens containing `<` and runs of 3 or more capital letters are masked. The bundle carries the same regex. The test passes.
  - Residual, accepted as Low:
    - 1–2 letter name parts pass, for example `LI NG`.
    - Title-case words pass, for example `Smith`.
    - 1-letter codes pass, for example `D` (Germany).
    - A date keeps `-01-02`.
- **L2: Fixed.** The `onResult` listener is removed.
- **L5: Fixed (the guide text).**
  - The EN and FA guides state iOS 16.4 or later, and the PDFs were rebuilt.
  - Still open from L5: the 10-slot π_vote has not been timed on an iPhone.

## New issues (ranked)

### N1 (Low–Medium): the M1 reset allows unlimited verifier calls per session for 30 minutes
- **Where:** `service.js:305`, `:324`.
- **Why:** any verifier answer of 5xx or 401, any timeout, or any non-JSON body becomes a 502, which resets the session. Someone who can make the Vercel function time out (60 s) or crash, for example with up to 16 heavy or malformed proofs, can re-use one session for verifier calls until it expires (`ZKP_SESSION_SECONDS = 1800`). That is roughly 30 sixty-second calls per session instead of 1, which raises the cost of the existing session-budget abuse (L7) about 30-fold.
- **Fix:** allow one or two resets per session. Without a schema change: reset to a distinct state (`SET state = 3 WHERE state = 2 AND fp IS NULL`) and let the claim accept `state IN (0,3)`, moving 3 to a terminal state (`SET state = CASE state WHEN 0 THEN 2 ELSE 4 END`). `/backup` must then accept state 2 or 4.

### N2 (Low): the backup retry keeps asking after the session has expired, and a reload loses it
- **Where:** `iphone.js:300-316`.
- **Why:** the session was created before the ZKPassport step (about 10 min), so the retry window is often under 20 min. After that, `/backup` answers 410. `store()` treats 410 like any failure and the page keeps saying "tap Store the backup again", which can never succeed. If the volunteer reloads, `session` and `sealed` are gone: `openHere` registers with only the `backupGone` warning, even if the session is still alive.
- **Fix:**
  - On 410 (or `enrol first`), stop retrying, show `backupGone`, and hide or disable the button.
  - Optionally keep `{session, sealed}` inside the encrypted local copy while `backupStored === false`, and offer the retry from `openHere` until the session expires.

### N3 (Low): the member number stays visible after Polls → Back
- **Where:** `iphone.js:721`.
- **Why:** `pback` calls `show("s-done")` without `card()`, so the "hidden again on leaving" claim in the code comment (`:215`) does not hold for this path.
- **Fix:** set `$("n-box").hidden = true` and the `showNumber` label in `show()` whenever the target is not `s-done`, or in `pback`/`pollsBtn`.

### N4 (Low): Remove leaves the unlock password in the page
- **Where:** `iphone.js:728`.
- **Why:** the list clears `pw, pw2, rpw, upw`. `upw` does not exist. The unlock field is `hpw` (`index.html:80`, read at `:698`), so the password typed to open the membership stays in the DOM after Remove.
- **Fix:** replace `upw` with `hpw`.

### N5 (Low): `$("next")` reuse during the backup retry
- **Where:** `iphone.js:310-316`, `:707`.
- Problems:
  - A language change runs `texts()`, which sets every `[data-t]` element. That relabels the retry button "Continue" (`data-t="next"`) while its handler still retries the backup. The red `backupFail` status also stays in the old language.
  - The retry handler has no try/catch. If `keep()` throws (storage full, private mode), the button stays disabled and nothing is shown.
  - The two password fields stay editable on the retry screen. Typing a new password there has no effect, because the closure `pw` is used.
- **Fix:**
  - Set `$("next").dataset.t = "backupRetry"` while retrying and restore it to `"next"` afterwards.
  - Wrap the handler body in try/finally.
  - Hide or disable `pw`/`pw2` in the retry state.
- The handler left on `next.onclick` after a successful retry is harmless: `enrol()`'s `onSuccess` replaces it before `s-pw` is shown again.

### N6 (Info): `regBusy` blocks the next membership after a Remove during a registration in flight
- **Where:** `iphone.js:424`, `:433-436`.
- **Why:** after Remove, the old `register()` keeps `regBusy = true` until it settles, and its catch or then returns without a timer because the epoch changed. If a new membership reaches `finish()` in that window, `registerWhenDue` returns at `if (regBusy) return` and schedules nothing until the page is reloaded. This is unlikely, since a new enrol or restore takes minutes.
- **Fix:** in `.finally`, if `epoch !== regEpoch && open_`, call `registerWhenDue()`.

### N7 (Info): `backupGone` is re-said every minute while registration waits
- **Where:** `iphone.js:421`.
- **Why:** `registerWhenDue` re-runs every ≤60 s and calls `say(…)`. That scrolls the page and overwrites other status messages, including on the Polls screens.
- **Fix:** say it once, in `finish()`.

### N8 (Info): an iPhone orphan seen from Android gets the generic `noBackup`
- **Where:** `service.js:238`, `EnrolActivity.kt:650`.
- **Why:** the Android path returns `backup2: null` with no `orphan` flag and no count, so that member is not told to contact the coordinator.
- **Fix:** add `orphan: true` and count `refused:no-backup` there too, and add a matching Android text.

## Checked and fine
- **Nothing new leaks from the early `keep()`.** The local copy holds the same encrypted content as before, plus `backupStored`. The only change is that it now also exists when the backup failed, which is the point of the fix.
- **`sealed` carries `backupStored: true` while the local copy first carries `false`.** This is correct: whoever restores from the backup has, by definition, a stored backup. Restores of backups made before this change (no flag) do not trigger the warning, because the check is `=== false`.

— Kautilya (AI agent, Proof of One)

**After the second read** (same day, app v0.22.2): N1 a session is put back at most once (state 3; tested); N2 an expired session ends the retries and the membership stays in the browser without a backup, with the warning; N3 the number is hidden again on leaving the card; N4 the unlock password field is cleared on removal; N5 the backup retry has a button of its own, with error handling, and the password fields are locked; N7 the warning is shown once. N6 and N8 are recorded for after the wave, with H1's preferred fix.

---

## H1 completed (12 December 2026, while the wave waits for the ZKPassport fix)

The rest of H1 is done now, not after the wave: the iPhone path is closed until ZKPassport's fix, so no volunteer is affected by the change.

**Approach.** Making the row and the backup one request is not possible as such: the backup holds the credential, which the service only makes in `/zkp/enrol`. Instead, an enrolment whose backup was never stored can be **finished with the same secrets**:
- **Service** (`enrol-service/src/service.js`): the member row keeps `cmh`, a SHA-256 hash of the commitment the credential was made for (new column; `scripts/migrate-h1.sql`). A later `/zkp/enrol` for the same passport, with **the same commitment**, on a row with no person key and no backup, gets a new credential and the seeds (`resumed: true`), and its session may store the backup. Another commitment is still refused (`orphan`), as before.
- **Why this keeps one registration per passport:** the registration tag is `cn = Poseidon(3, ρ)`, and ρ is fixed by the commitment `cm = Poseidon(4, idc, salt, ρ)`. A second credential for the same commitment has the same `cn`, and the registry takes each `cn` once (`Registries.sol`, `credentialUsed`). This argument needs human review.
- **Page** (`iphone/iphone.js`): the secrets are kept in this browser, under the password, **before** they are sent. If the answer is lost, reopening the membership offers to finish it with the same secrets (ZKPassport once more). A membership whose backup was not stored shows "Finish storing the backup", which does the same. A refusal of a new enrolment keeps nothing. The password screen is reset for each attempt (found by the test: Continue stayed hidden after a failed backup).
- **What is still left to the coordinator:** a row from before the migration (no `cmh`), and a membership whose backup was never stored **and** whose browser copy is also gone.

**Tests.** `enrol-service`: 25/25, with a new test (same commitment finishes, another is refused, a stored backup restores as before, an old row and an Android row are never finished this way). The page in Chromium with stood-in services (`itest/h1.js`, not in the repository): 13/13 checks for a lost answer, a backup failed until the session expired, and a refusal; the earlier enrolment-and-vote flow still passes.

**Deployment.** Before the new service version: a Time Travel bookmark, then `migrate-h1.sql` once. The page's script version is now `?v=234`.

N6 and N8 stay recorded for after the wave.

### Red-team review: "H1 completed" (uncommitted change in w19, page ?v=234)

**Verdict:** The one-person argument holds (cn is fixed by cm). The resume branch cannot produce two registered identities for one passport under the current code. But the page can still lose the very secrets H1 protects (another tab, a different passport during a finish), and the service lets one commitment be used on a second passport. Fix M1 and M2 before the iPhone path reopens. The rest can wait.

Tests run: `enrol-service` 25/25 pass; `node --check iphone.js` OK; `itest/h1.js` 13/13 pass (against w19 served on :8765).

## Findings

### M1 (Medium): a fresh attempt overwrites whatever membership this browser holds, and a refusal then deletes it
- **Where:** `iphone.js` `afterProof`: `if (fresh) { … await keep(pending, pw) }`, then `if (fresh && 4xx) localStorage.removeItem(STORE)`.
- **Why:** `keep()` overwrites `STORE` without looking at it first. `fresh` means "this tab has no `resume`", not "this browser has no membership". The one-tab UI hides Start when `STORE` exists, but a second tab does not: it was loaded while `STORE` was empty, or it reaches `s-start` through `readFull`/`fullBack`.
- **Failure scenario:**
  1. Tab 1 enrols Nemo Unus. The backup fails until the session expires, so `backupStored:false` and the row's `cmh = H(cm1)`.
  2. Tab 2, still on `s-start`, is used to try again. It writes a pending record for cm2 over tab 1's membership.
  3. `/zkp/enrol` answers 409 `orphan`. That is a 4xx on a fresh attempt, so `removeItem(STORE)` runs.
  4. Both the credential and the cm1 secrets are now gone. That is exactly H1's lockout, and only the coordinator can fix it.
  The same thing happens with a 409 `alreadyEnrolled`, but there the backup still lets the member restore.
- **Fix:** before `keep(pending)`, read `STORE`. If it holds anything, refuse to start a new enrolment ("this browser already holds a membership; open it"), or keep the old value under a second key. Remove on refusal only if `STORE` still holds the exact blob this attempt wrote. Cheap extra: listen for the `storage` event and reload `s-here`.

### M2 (Medium): one commitment can be enrolled on a second passport; the `had` branch then stores one person's membership as another passport's backup
- **Where:** `service.js` `zkpEnrol`. The normal INSERT path does not check whether `cmh` already exists on another row. `iphone.js`: `const had = resume && resume.m.credential ? resume.m : null`, used without checking `j.resumed`.
- **Why:** before this change, every attempt used a new cm. Now the page reuses cm on purpose, and nothing ties the resume to the passport it was made for. If a different passport is scanned during "Finish" (a helper enrolling family members on one iPhone, or the wrong passport by mistake), the service finds no row for fd2. It inserts a new row with the same `cmh` and returns `200` without `resumed`.
- **Failure scenarios:**
  - **(a) `had` case:** the page throws away the new credential, keeps person 1's membership, and seals it with fd2's `backupSeed`. It stores that as **passport 2's backup**. Passport 2 is used up: any later attempt "restores" person 1's card, with person 1's attributes. Person 1's own row stays an orphan.
  - **(b) Pending case:** passport 2 gets the credential for cn1. Person 1's row is orphaned for good.
  - Neither case makes a second identity, since there is still one cn. Both silently bind identities to the wrong people and lock someone out.
- **Fix:**
  - Service: refuse a new INSERT whose `cmh` matches any existing row. Use a partial UNIQUE index on `cmh`, or a `SELECT 1 … WHERE cmh = ?`.
  - Page: when `resume` is set, accept a 200 only if `j.resumed === true` (or there was no row: pending without credential). For `had`, also require `j.attrs` to equal `had.attrs`. Otherwise show an error and keep the record.

### L1 (Low): `cmh` is kept for ever, and the consent text does not mention it
- **Where:** `schema.sql`, `/backup`, `docs/pilot/consent-v0.8.md` §10. The schema header still says "per member only the three keyed fingerprints…".
- **Why / privacy:**
  - cm = Poseidon(4, idc, salt, ρ) carries about 254 bits of entropy. A domain prefix without a per-row salt is enough: nothing public is linkable, because `cn`/`leaf` on chain cannot be tied to cm, and `custom_data` is a hash with the challenge.
  - What `cmh` does add is a new link for someone who seizes D1 and also has a member's browser copy and password, or any log that recorded `body.cm`. They can match the secrets to the row (`fd`, `fn`, `issuer`, `created`). Without `cmh`, the same link needs the service's OPRF key (through `numberSeed`).
  - `cmh` is needed only while `backup2 IS NULL`.
- **Fix:** in `/backup`, set `cmh = NULL` in the same UPDATE that stores `backup2`. Optionally, use HMAC with a service secret instead of bare SHA-256. Add a row to consent §10 and update the schema header comment.

### L2 (Low): a future re-issue (Decision #62) or a coordinator repair must clear `cmh`, or an old pending record mints a valid credential that has not been revoked
- **Where:** the resume branch checks only `fp IS NULL AND backup2 IS NULL AND cmh = H(cm)`. It signs with `generation "0"` and `notBefore 0`.
- **Why:** today the service has no re-issue, so this is latent. The orphan case is left to the coordinator. Suppose the coordinator repairs an orphan by issuing a credential for a **new** cm' (new ρ, so a new cn') and leaves `cmh`/`backup2` as they are. An old browser still holding the cm1 pending record can then resume. It gets a fresh rn, not on the revocation list, with notBefore 0, for cn1. If the lost credential was never registered, cn1 is still free, so cn1 and cn' both register. **That is two identities for one passport.**
- **Fix:** write it into the runbook and as a code comment: any operator action on an orphan row sets `cmh = NULL` (or deletes the row only after `cmh` is cleared). Any future re-issue path must do the same in the same statement.

### L3 (Low): concurrent finishes with the same cm can leave a backup that holds a credential which can never register
- **Where:** resume branch plus `/backup` (where `already kept` counts as success, `iphone.js` `store`).
- **Why:** two tabs or sessions with the same pending record each get a credential (different rn, same cn). The first `/backup` wins. The second page treats `409 already kept` as stored. Whichever credential registers first takes cn. If that is not the one in the backup, the backup is dead: restoring it loops on "not on the public ledger yet", because the leaf is not found.
- **Fix:** after a 409 `already kept` following a resume, do not set `backupStored = true`. Instead fetch the stored `backup2` (a known-passport attempt) and adopt it. Or, simpler: in the resume branch, refuse when the session-to-row binding is already held by another live session (for example, a `resumeSession` column).

### L4 (Low): password change during a finish can leave `STORE` under the old password
- **Where:** `registerWhenDue` keeps with `open_.pw`. `finish()` updates `open_` only at the end of `afterProof`, and the `expired()` branch calls `finish` without `keep`.
- **Failure scenario:**
  1. In the `had` case, `keep(saved, newpw)` runs.
  2. A registration that was already running then finishes during `store()` and does `keep(m, oldpw)`.
  3. `store()` returns `false` or `null`, so `stored()` never re-keeps. The member believes the new password is current, but `STORE` opens only with the old one.
- **Fix:** set `open_.pw = pw` (and `open_.m = saved`) right after `keep(saved, pw)` in `afterProof`. Or serialise the keeps with one in-memory "current password".

### L5 (Low): `had` keeps the old credential even when the old one is not registered and the new one is better
- **Where:** `const had = …`.
- **Why:** if `EPOCH` changed between enrolment and finish and the old key left the key set, the old credential can never register. The new one, which is discarded, could.
- **Fix:** keep `had.credential` only if `had.registered`. Otherwise take `j.credential` (same cn) and keep the other fields of `had`.

### I1 (Info): small UI gaps
- After `bfinish`, there is no way back to `s-done`, and registration is paused until reload.
- After a lost answer, a second Continue gets "session already used; start again". Start needs a reload, then unlock.
- After a 409 `alreadyEnrolled` restore, `resume` is not cleared.
- None of these loses data.

## Tests miss
- M1: a second tab, or an existing `STORE`, at a fresh attempt.
- M2: a resume with a different passport (another fd). There is also no service test that two rows can never share a `cmh`.
- Two concurrent resumes, then `/backup` and registration.
- A resume across an `EPOCH` change.
- A service test that the resumed `msg` signs the same cm, and a page test that `cn` is unchanged.
- The registration-completes-during-finish race and its effect on the password.
- The test for the migration not having been applied: confirmed by reading only. The first `SELECT … cmh` fails with a 500 before any INSERT, which is fail-closed.

## Checked and fine
- **cn fixed by cm:**
  - `registration.circom` recomputes cm = Poseidon(4, idc, salt, ρ) and cn = Poseidon(3, ρ).
  - The enclave signature covers msg ∋ cm.
  - So any credential for the same cm can only register the same cn (Poseidon collision resistance).
  - `Registries.register` refuses a used cn (`credentialUsed`).
  - Unregistered extra credentials (new rn, new leaf) cannot vote: the ballot needs the leaf in the registry.
- **The resume branch:**
  - It is reached only after a fresh session claim (state 0/3 → 2), a verified ZKPassport proof bound to cm and the challenge, and the issuer/path rule.
  - It requires `fp IS NULL` (so Android rows are excluded) and `backup2` empty.
  - It requires a non-null `cmh` (so rows from before the migration are excluded).
  - It needs an exact string match on `cm`. A non-canonical encoding only fails closed, as an orphan.
- **Attributes:** they come from the new proof. The same passport gives the same values, and a renewed passport has another `fd`.
- **Race with the original request:** a resume that runs while the original INSERT is still in flight ends with one row, because of the UNIQUE `fd`.
- **Abuse of `cmh`:** a resume is no extra-credential oracle for anyone without the passport, the face and cm.
- **Page:**
  - The pending record is encrypted like a membership (Argon2id + AES-GCM).
  - A second Continue after a lost answer is not `fresh`, so it never removes the secrets.
  - A resume refused as orphan keeps them.
  - The password screen is reset for each attempt.
  - `forget` clears `resume`.

## Not checked
- The ZKPassport side.
- D1's behaviour under real concurrency, and Workers logging of request bodies (relevant to L1).
- The Android code paths.
- The relay's `alreadyRegistered` semantics.
- The test stand-ins' fidelity beyond reading `h1.js`.
- Any coordinator runbook for orphan rows: none found in the repository.

This is an AI agent's static review with limited test runs, not a human audit. The argument that cn is fixed by cm still needs human review.

— Kautilya (AI agent, Proof of One)

**After this review** (same day; page `?v=235`):
- **M1:** the page does not start a new membership while this browser holds one (another tab included), and a refusal removes only the record that attempt wrote, if nothing replaced it.
- **M2:** one row per commitment (a unique index on `cmh`; the same commitment with another passport gets `otherPassport`); the page takes a finish only when the answer says `resumed` and, for a membership that has a credential, the attributes match.
- **L1:** `cmh` is cleared once the second lock is kept. The consent text (§10) is to name it in its next revision.
- **L2:** `migrate-h1.sql` states that a hand repair of a row must clear `cmh` in the same step.
- L3, L4, L5 and I1 are recorded for after the wave.
- Tests: `enrol-service` 25/25 (another passport with the same commitment refused; hash cleared after the backup); the page 17/17 checks (two more cases: a membership already in the browser, and a finish with another passport or other attributes).

