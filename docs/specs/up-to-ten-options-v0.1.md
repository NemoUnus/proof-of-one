# Polls with 2 to 10 options

*Design note v0.1, 7 December 2026. Decision #91. Test network only; not audited. Every circuit and contract change here needs independent human review before real use.*

## 1. Why

Until now every poll had exactly four options. The number 4 is fixed in the ballot proof (π_vote), the recovery proof, the tally proof (π_tally), the polls contract, both apps, the relay and the tools. The founder decided on 7 December 2026 that a poll may have **from 2 to 10 options**: some questions are yes/no, others need a longer list.

## 2. The design in one paragraph

Every ballot has **10 slots**. A poll declares at creation how many of them it uses, `n` (2 ≤ n ≤ 10). The ballot proof shows that exactly one of the first `n` slots holds the vote, and that every slot from `n` on is the identity point: no vote and no randomness. `n` is bound into `pollHash`, so a proof made for one value of `n` fails for any other. The contract adds only the first `n` slots to the running totals. The tally proof covers five slots at a time; a poll with `n ≤ 5` needs one tally proof, a poll with `n > 5` needs two.

## 3. Ballot proof (π_vote) and recovery proof

| | Before | Now |
|---|---|---|
| Slots `k` | 4 | 10 |
| New per-poll value | – | `n`, the number of options |
| Public inputs | `pollHash`, `nf`, `idRoot`, 16 ciphertext coordinates | `pollHash`, `nf`, `idRoot`, 40 ciphertext coordinates |
| `pollHash` | `Poseidon(7, h1, h2)` | `Poseidon(7, h1, h2, n)` |

`h1` and `h2` are unchanged: `h1 = Poseidon(revRoot, pollId, PK.x, PK.y, openTime)`, `h2 = Poseidon(maxBirthDay, minBirthDay, minExpiryMonth, requiredNat, ctxHash)`.

New constraints, for every slot `j`:
- `n` is decomposed into 4 bits, and `on_j = (j < n)` is computed with a 4-bit comparison. `2 ≤ n ≤ 10` is also checked by the contract at creation, and `n` is bound by `pollHash`.
- `v_j · (1 − on_j) = 0` and `r_j · (1 − on_j) = 0`. A slot outside the poll holds neither a vote nor randomness, so its ciphertext is the identity point `(0, 1), (0, 1)`.
- Unchanged: each `v_j` is 0 or 1, and `Σ v_j = 1`. Together with the line above, the single vote lies in one of the first `n` slots.

Randomness: `r_j = H(15, s, pollId, revision, choice, j) mod L` for `j < n`, and `r_j = 0` for `j ≥ n`. The re-vote and "recorded answer" rules (a phone re-derives its own ciphertexts to show the recorded answer) stay the same, over 10 slots.

The recovery proof gets the same change (`k = 10`, `n` in `pollHash`).

**Why the identity point and not a random encryption of 0.** A slot outside the poll carries no information in either case. With the identity point the contract can skip those slots entirely: no storage, no curve additions, and no decryption by the trustees.

**What a voter's choice of slot reveals.** Nothing new. All 10 slots are always present in the proof, and every slot before `n` is a fresh encryption. Only `n` is visible, and it is public anyway.

## 4. Tally proof (π_tally)

At 10 options the tally circuit would have **343,250** constraints (measured). That is above 2¹⁸ = 262,144 and would need a new, larger setup. Instead, the circuit proves **five slots at a time**: `Tally(t = 3, K = 5)`, with one new public input `j0` ∈ {0, 5}, the first slot it covers. The Chaum–Pedersen challenge uses the slot's real number `j0 + j`, so a proof for slots 0–4 cannot be passed off as one for slots 5–9. Five slots fit in 2¹⁸ (171,670 constraints, measured), so the existing deterministic test setup (`pot18`, public beacon) is reused.

At publication the contract checks the proof for slots 0–4, and also the proof for slots 5–9 when `n > 5`. The counts and `D_j` of slots from `n` on are zero and are not published.

## 5. Contract

- `PollParams` and `Poll` get `uint8 numOptions`; `createPoll` rejects `numOptions < 2` or `> 10`.
- `pollHash` uses a Poseidon of four inputs (a new library contract, `Poseidon4`).
- `vote`, `voteBatch` and `recoveryVote` take 40 ciphertext coordinates. The proof already forces the slots from `n` on to be the identity point; the contract adds only the first `n` slots to the running totals, so storage and gas grow with `n`, not with 10.
- `Result` holds 10 counts and 10 `D_j`; `publishResult` takes one or two tally proofs.
- The `Ballot` event carries the 40 coordinates, so anyone can still recount.
- Gas, measured on the in-process test chain (`contracts/test/polls.test.js`, 7 December 2026):

| Operation | 4 slots, before | 10 slots, now |
|---|---|---|
| `vote`, a voter's first ballot, 2-option poll | – | 669,656 |
| `vote`, a voter's first ballot, 4-option poll | 522,580 | 731,864 |
| `vote`, a voter's first ballot, 7-option poll | – | 825,134 |
| `vote`, a voter's first ballot, 10-option poll | – | 952,676 |
| `vote`, a changed answer, 10-option poll | – | 974,022 |
| `vote`, the first ballot after the revocation root changed, 4-option poll | – | 1,432,674 |
| `publish`, 4-option poll (one tally proof) | 853,274 | 1,088,809 |
| `publish`, 7-option poll (two tally proofs) | – | 1,692,037 |
| `createPoll`, 4 options / 10 options | 3,640,236 | 3,710,871 / 4,228,863 |

  A ballot costs about 210,000 gas more than before for the same poll, mostly for the 24 extra public inputs of the proof, and about 30,000 more for each further option. On the test network this is paid by the relay's test funds. The relay refuses ballots above 2,000,000 gas (it was 900,000, which would have refused every ballot of a 10-option poll; independent review of v0.22, H2).

## 6. Apps, relay and tools

- Android: the native prover (`native-prover/src/ballot.rs`) and the vote screen work with 10 slots and show `n` options, read from the chain. If the poll text in the chosen language does not have exactly `n` options, the app does not let the member answer.
- iPhone page: `ballot.js` and the poll screen, the same way.
- Relay: the `vote` ABI with 40 coordinates.
- Tally and publishing tools: decrypt only the first `n` slots, and make one or two tally proofs.
- Poll plans (`testnet/plan*.js`): check that every language has exactly `n` options.

## 7. Deployment 8

New on the test network: `ProofOfOnePolls`, the ballot, batch, recovery and tally verifiers, and `Poseidon4`. **Reused:** IdentityRegistry and RevocationRegistry, so every enrolled membership stays valid and nobody enrols again. The relay and both apps point at the new polls contract.

The pilot polls of deployment 6 are not moved. Their results, if published, are published before the switch with the tools of commit `6496e46`, the last before Decision #91: the tally key changed with it. Results of deployment 8 are prepared by `testnet/publish.js` (`tally: "slots10"`).

Older app versions cannot answer polls on deployment 8. `MIN_APP` of the enrolment service rises to the first app version that can.

## 8. Test setups

| Circuit | Constraints | Setup |
|---|---|---|
| π_vote, k = 10 | 52,817 (was 32,429) | 2¹⁶, deterministic public beacon, test only |
| Recovery, k = 10 | 62,380 (was 42,170) | 2¹⁶, deterministic public beacon, test only |
| π_tally, t = 3, K = 5 | 171,670 (was 137,300 for 4 slots) | 2¹⁸, deterministic public beacon, test only |

Phones prove π_vote. 52,817 constraints are about 1.6 times the old size. On a two-core server the native prover (the Android path) took 2.1 s, with the machine also running another setup; proving time on the founder's iPhone was 6 to 8 seconds and is to be measured again. π_tally takes 18 to 19 s per five slots with snarkjs on two server cores.

The ballot and recovery keys are made by `ballot-circuit/scripts/setup-test.sh` and kept gzipped (18.5 MB and 21.4 MB), under the 25 MB GitHub upload limit; unpacked they are 30.6 MB and 35.3 MB.

## 9. Open questions

1. Each ballot now has 43 public inputs instead of 19, and costs about 210,000 gas more (section 5). Hashing the ciphertexts into one public input inside the circuit would remove most of it, at the price of a Poseidon hash of 40 values in the contract; not needed for the pilot.
2. A fixed limit of 10. A poll with more options would need a larger circuit. Not needed for the pilot.

3. `j0` is not constrained inside π_tally, and the circuits accept any `n` below 16: the contract sets `j0` and checks 2 ≤ n ≤ 10, and any other verifier must do the same. Constraints for both can be added with the next key change ([independent review](../reviews/up-to-ten-options-independent-review.md), L1 and L2).

## 10. Needs human review

The new constraints in π_vote and the recovery proof (section 3), the `j0` input of π_tally (section 4), and the contract's handling of slots from `n` on (section 5).
