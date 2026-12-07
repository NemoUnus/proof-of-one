# Red-team review: Decision #91, polls with 2 to 10 options

**Verdict:** I found no soundness flaw in the circuits or the contract. Do not merge or deploy yet: two packaging and rollout problems (H1, H2) would break the live iPhone page and the Android build as soon as the change reaches `main`.

Reviewed: the working copy at `/tmp/claude-0/w19` against `origin/main`, the design note `docs/specs/up-to-ten-options-v0.1.md`, and the code around the changed lines. I did not re-run the heavy test suites. I ran small checks: the verifier constants against the vkeys, and the multiplicative order of 2 mod ℓ.

---

## What I checked and found sound

These are stated so the reader knows what was covered. None of them is a finding.

- **The new slot constraints in π_vote and π_recover** (`ballot.circom:259-276`, `recovery.circom` same block).
  - `LessThan(4)` computes Num2Bits(5) of `j + 16 − n`. With `j ≤ 9` (a constant) and `n < 16` (from `Num2Bits(4)`), the value lies in [1, 25], so the comparison is sound.
  - `v_j·(1−on_j)=0` together with `v_j ∈ {0,1}` and `Σv_j = 1` puts the single vote in a slot below n.
  - `r_j·(1−on_j)=0` forces `r_j = 0` in the field for j ≥ n. `A_j` and `B_j` are deterministic functions of `r_j`, `v_j` and `PK`, so slots ≥ n are forced to `(0,1),(0,1)`.
  - n sits in `pollHash = Poseidon(7, h1, h2, n)`, and the contract computes the same value (`ProofOfOnePolls.sol:310, 502`). A prover cannot use another n.
- **Scalar 0 in circomlib 2.0.5.**
  - `EscalarMulAny` with a zero scalar keeps the accumulator at P while it computes the (discarded) Montgomery addition `2^i·P + P` at every bit. `MontgomeryAdd` would be unsatisfiable (or its λ unconstrained) only if `2^i·P = ±P`, that is `2^i ≡ ±1 (mod ℓ)`. I checked that this does not happen for any `i < 300`, so honest zero-scalar slots are provable and give nothing extra to a cheating prover. The last step, `P + (−P)`, uses complete Edwards addition.
  - For `EscalarMulFix` with a zero scalar, the tests show `CA[j] = (0,1)` for j ≥ n with a verifying proof for n = 2 and n = 10.
  - In π_tally, the identity `A_j` of unused slots goes through `EscalarMulAny`'s `zeropoint` branch, which forces the output to `(0,1)`.
- **The tally split.**
  - The contract, not the publisher, sets `j0 = h·5` (`ProofOfOnePolls.sol:707`), and the circuit hashes `j0 + j` into every DLEQ challenge. A proof for one half cannot serve as the other, and swapped halves or `[p0, p0]` are rejected (tested).
  - Slots ≥ n inside a proven half get `A = B = identity` from the contract (`:734-737`). Then `B_j = D_j + count_j·G` forces `count_j = 0` and `D_j = O`, and the contract also checks this directly (`:688`).
  - Slots 5–9 of a poll with n ≤ 5 are not proved, but the contract forces count 0 and D = identity there.
- **Contract indices.**
  - `_accumulate`, `_loadAgg` and `_storeAgg`: point `q = j + 10h`, ciphertext words `ct[2q], ct[2q+1]`, storage `g[2q], g[2q+1]`, working copy `a[3q..3q+2]`. Montgomery's trick runs over exactly 2n points (`_q`). `createPoll` initialises the same 4n words.
  - `_ctHash` uses the per-slot order A.x, A.y, B.x, B.y for all 10 slots, the same as `protocol.js:86`, `iphone/ballot.js:156-161` and `ballot.rs` `ballot_hash`.
  - `_tallyInputs`: pollId [0], j0 [1], A [2..11], B [12..21], counts [22..26], PK [27..32], λ [33..35], D [36..45]. That is 46 inputs, in the circuit's declaration order.
- **Verifiers against the keys.** All IC points and the α/δ points of `Groth16Verifier`, `BallotBatchVerifier`, `RecoveryVerifier` and `TallyVerifier` match `vkey_test.json` (43 inputs), `vkey_recovery_test.json` (44) and `vkey_tally_test.json` (46).
- **ABI layout.** In `getPoll`, word 20 is `numOptions`: `state` is word 19, and `numOptions` comes after it. `getResult` returns 10 + 3 + 20 + 1 = 34 static words. Chain.kt, iphone.js and the relay ABI agree.
- **Randomness.** `r_j = 0` for j ≥ n is applied in `ballot.js`, `protocol.js encryptBallot`, `iphone/ballot.js` and `ballot.rs`. The iPhone and Rust paths reject supplied `r` that is not non-zero exactly in slots < n. `recordedAnswer` and `recorded` search only choices < n.

---

## Findings

### HIGH

**H1. Merging to `main` breaks the live iPhone page (and any relay or app built from this tree) on deployment 6.**
- Where: `reference/iphone/iphone.js:314` (`POLLS` is still deployment 6), `:426` (`if (w.length < 21) throw`), `reference/android-prototype/.../Chain.kt:37` and `:84` (same), `reference/relay/src/index.js:48-49` (the ABI now has `uint256[40]` and a `numOptions` field).
- Failure scenario:
  - The iPhone page is served by GitHub Pages from `main` (`reference/iphone/README.md:5`). Once this change lands there, every volunteer who opens it gets "unexpected poll record", because deployment 6's `getPoll` returns 20 words. `phone-bench/ballot.wasm` is also now the 10-slot circuit.
  - A relay redeployed from this tree calls `vote(…uint256[40]…)`, a different selector, on the deployment-6 contract, and every ballot reverts. Its `getPoll` decode of a 20-word return also fails.
  - An Android build from this tree cannot read any poll.
  - Deployment 8 does not exist yet; `plan12.js` is untracked and not executed.
- Suggested fix: land the change only with deployment 8 deployed and with `POLLS` updated in iphone.js, Chain.kt and the relay's `env.POLLS` in the same commit. Alternatively, keep the page and relay working with both record layouts until the switch, for example by accepting `w.length === 20` as `numOptions = 4`. If deployment-6 pilot polls are still open, the switch must wait until they close and are published (see M1).

**H2. The ballot key is still tracked unpacked, and the update path cannot replace it. CI and the Android APK would then use a stale 4-slot key.**
- Where: `reference/ballot-circuit/setup/ballot_test.zkey` (tracked, modified 18.9 MB → 30.6 MB), `setup/.gitignore` (lists it, which has no effect on a tracked file), `.github/workflows/android-prototype.yml:132, 150`, `.github/workflows/ios-core.yml:66, 75`, `reference/ballot-circuit/src/zkey.js:14`, `.github/workflows/apply-update.yml:81-96`.
- Failure scenario:
  - Changes reach `main` as an update `.zip` through `apply-update.yml`. That workflow downloads at most 30 MB, only overwrites files (it cannot delete), and cannot touch `.github/`. The 30.6 MB unpacked key cannot travel in a package, so the old 4-slot `ballot_test.zkey` stays in the repository next to the new `.gz`.
  - `android-prototype.yml:150` then copies the stale key into the APK assets next to the new 10-slot `ballot.graph`. `vote-check` (`:132`) and `ffi_test` on iOS (`ios-core.yml:66, 75`) run against it. Native proofs fail, or at best CI goes red.
  - In a fresh clone, `zkey.js` unpacks the `.gz` only if the unpacked file's mtime is strictly older. After checkout the two mtimes are near-equal and their order is arbitrary, so Node tests may also use the stale key.
  - The new keys alone (`ballot_test.zkey.gz` 18.5 MB + `recovery_test.zkey.gz` 21.4 MB) already exceed one 30 MB package or a 25 MB issue attachment. The change needs at least two packages, and `main` is inconsistent between them (verifier sources against keys, Pages against wasm).
- Suggested fix:
  - Delete `setup/ballot_test.zkey` from the repository by hand (GitHub's "Delete file", or `git rm --cached` before packaging).
  - Edit the two workflows by hand to `gunzip -kf reference/ballot-circuit/setup/ballot_test.zkey.gz` before using the key. The update workflow cannot change `.github/`.
  - In `zkey.js`, decide by content rather than mtime: compare a stored sha256 (the setup script already prints one), or always unpack when the `.gz` exists.
  - Plan the multi-package order so that `main` is never half-switched, or use a normal `git push` for this change.

### MEDIUM

**M1. The result-publishing tool was not updated, and deployment-6 results can no longer be produced from this tree.**
- Where: `reference/testnet/publish.js:59` (`k = 4`, one proof, the old `publish(…, a, b, c)` ABI), `:23`, `reference/testnet/offchain-result.js:31`, `reference/tally-circuit/src/input.js:18-22`.
- Failure scenario:
  - Design note §6 says the "tally and publishing tools … make one or two tally proofs". Only the contract test helper does this, so there is no tool to publish a deployment-8 result.
  - In the other direction, `tallyInput` now cuts five slots from a 10-slot array. With deployment 6's 4-slot aggregate it throws "ten slots expected", and the regenerated `tally_test.zkey` is now Tally(3,5), which does not match deployment 6's `TallyVerifier`. §7 says deployment-6 results are "published with the deployment-6 tools before the switch", but after merging, those tools exist only in history.
- Suggested fix:
  - Tag the last pre-#91 commit (for example `deployment-6-tools`) and document publishing deployment-6 polls from that tag, or publish them before merging.
  - Add a `makePublishWithProofs` path for deployment 8 that reads `numOptions`, builds 10-slot partials and passes `[p0]` or `[p0, p5]`.

**M2. Nothing yet enforces that a poll's text has exactly n options, and a mismatch makes the poll permanently unanswerable.**
- Where: design note §6 ("Poll plans … check that every language has exactly n options"); no plan in this diff creates a poll (`plan12.js` deploys only). `VoteActivity.kt:183`, `iphone.js:530`.
- Failure scenario:
  - A poll is created with `numOptions = 5` and a text whose `fa` list has 4 entries. Both apps correctly refuse to let anyone answer. The poll is immutable, so it is lost and must be recreated with a new pollId.
  - The two apps also disagree. Android requires every key except `category` to hold an object with exactly n options. That includes the six hidden languages, and any future metadata key (for example `version`) would make every text "NOT verified". The iPhone checks only `en` and `fa`. A text with a wrong `zh` list blocks Android volunteers but not iPhone ones.
- Suggested fix:
  - In the poll-creation plan (and in `relay/src/pilot-polls.json` generation), refuse to emit a `createPoll` unless every language in `textJson` has `options.length === numOptions`.
  - Align the apps on one rule. Either check every language present, with Android checking only objects that have a `question` or `options` field, or check only the languages the app offers (`L10n.READ` / `READ`).

### LOW

**L1. `j0` is not constrained inside π_tally.** (`tally.circom:449`) The contract fixes it, so on-chain this is safe. An off-chain verifier that takes `j0` from the publisher could, however, accept a proof under a slot numbering the publisher chose. Fix: add `j0 * (j0 - 5) === 0` (one constraint; it needs a new key, so batch it with the next key change), or document that verifiers must set `j0` themselves, as `input.js:18` does.

**L2. The circuits accept n ∈ {0, 1, 11..15}.** (`ballot.circom:262`, `recovery.circom` same) Only the contract restricts n to 2–10 (`ProofOfOnePolls.sol:263`). This is harmless today: n = 0 is unprovable and n ≥ 10 behaves like 10. Any other contract or verifier reusing this key must repeat the range check. Fix: document this in the circuit header, or add `GreaterEqThan(4)(n, 2)` and `LessEqThan(4)(n, 10)`.

**L3. Legacy consumers were left at 4 slots and will break against the new wasm or key.**
- `reference/app/web/vote.html:82-83`, `app.html:72`, `index.html:55` (`uint256[16]` ABI, direct `ballot_test.zkey` path).
- `reference/testnet/test/plan3.e2e.js:14-15` and `plan4.e2e.js:16-17` (direct unpacked zkey path, 4-slot flows).
- Fix: mark them as tied to earlier deployments (or remove them), so no one runs them against the new keys.

**L4. `MIN_APP` is not raised.** (`reference/enrol-service/src/service.js:77`, still 27) Design note §7 says it rises. `MIN_APP` gates enrolment, not voting. An old app keeps talking to the deployment-6 address it was built with, so it fails visibly or votes on old polls rather than corrupting anything. Fix: raise it in the same release that switches `POLLS`, or correct the note.

**L5. iPhone memory and compatibility.** (`iphone.js:412-421`) The page now holds the 18.5 MB `.gz` and the 30.6 MB unpacked key in memory, caches them in `zkeyMem`, and proves a circuit 1.6× larger. `DecompressionStream` needs iOS 16.4 or later. Fix: measure on the founder's iPhone, as the note already plans, and catch a missing `DecompressionStream` with a clear message.

**L6. Gas.** About +210k gas per ballot (§5), paid by the relay. This is acknowledged in §9.1; I mention it only so that the relay funding runbook is updated.

---

## Open questions

1. Are any deployment-6 pilot polls still open or unpublished? If so, the merge order in H1 and M1 decides whether their results can still be published with the tools.
2. How will this change reach `main`: a normal push, or update packages? This decides whether H2 is a blocker or only a cleanup.
3. Should π_tally also be domain-separated by the contract address or chain? This is not new with #91: the challenge holds `pollId` but no contract address, and pollIds restart at 1 in deployment 8. A proof cannot be replayed across contracts because A_j and B_j come from the contract's own totals, but the trustees' DLEQ transcripts for poll 1 of deployment 6 and of deployment 8 share a challenge domain.

## Needs human review

- The circuit changes in `ballot.circom` and `recovery.circom` (§3 of the note) and `j0` in `tally.circom`. My analysis above is by reading and by the order-of-2 check; it is not a formal audit.
- The contract's slot handling in `_accumulate`, `_storeAgg`, `publish` and `_tallyInputs`.
- The rollout order for H1 and H2: Pages, relay, Android CI and the update-package limits. These involve repository settings and workflows that only a person can change.

— Kautilya (AI agent, Proof of One)

---

## Follow-up (7 December 2026, by the session that wrote the change)

- **H1:** accepted. The iPhone page, the Android app and the relay are changed only in the same update that points them at deployment 8, after its contracts are deployed; the circuits, keys, contracts and tools go first, and nothing live reads them.
- **H2:** accepted. `src/zkey.js` now unpacks again unless the unpacked file has exactly the size recorded in the archive. The Android and iOS workflows unpack `ballot_test.zkey.gz` before using it (edited by hand, as all `.github` files). The old unpacked `ballot_test.zkey` is deleted from the repository by hand, since an update package cannot delete a file.
- **M1:** accepted. `testnet/publish.js` has a ten-slot path (`plan.tally = "slots10"`), with one or two tally proofs. Results of deployment-6 polls are published with the tools of commit `6496e46`, the last before Decision #91, before the switch.
- **M2:** the iPhone page now checks every language of a poll's text, as the Android app does. The poll plans of deployment 8 will refuse a text without exactly `numOptions` options.
- **L1, L2:** documented (contract sets `j0` and checks 2 ≤ n ≤ 10; other verifiers must do the same). Constraints for both go in with the next key change.
- **L4:** `MIN_APP` rises in the same update that switches the apps. **L5:** to be measured on the founder's iPhone; a missing `DecompressionStream` now gives a clear message. **L6:** noted for the relay funding runbook.
