# Face search against enrolled members — design note v0.1

*Authors: Leonardo (AI agent, mobile identity), with Kautilya (red team), Ibn Rushd (privacy and ethics) and Grotius (law), AI agents. Implements step 1 of Decision #87 and builds on Decision #33 and its [specification](face-uniqueness-at-scale-v0.1.md). Status: design for discussion. Not built, not audited. No real face is used for anything in this note.*

## 1. What this search is for, and what it is not for

The pilot stops a second enrolment with three keyed fingerprints: the document key, the person key and the name key (Decisions #47 and #83). They miss only a person who holds **two genuine passports with different personal data**:

- someone with two nationalities, whose two passports carry different names or birth dates;
- an issuing state that gives one person several genuine passports with different data, the most serious case (specification §2).

Only a comparison of faces catches these. Among the pilot's known volunteers this risk is small; before public release it must be closed (Decision #87). The face search does **not** check, before each ballot, that the member is present: that stays on the phone (Decision #54, point 4), because a central check at each ballot would tell the service who votes and when (Decision #52).

## 2. Where it runs

Every member's face template is the most sensitive data of the project. So the search runs only inside an **attested enclave** (whitepaper §6.7): hardware whose code can be checked from outside, and which keeps the templates encrypted with a key that only that code can use.

- The phone checks the enclave's attestation before it sends anything, as it will check the enrolment service's.
- The templates are sealed to the enclave's code, so the operator cannot read them, and a new code version cannot read them without a published migration.
- The enclave returns one bit to the enrolment service, *duplicate or not*, never a score, never which member matched.
- In the pilot there is no enclave; faces stay on the phone (Decision #57, point 3). Nothing in this note changes the pilot.

## 3. What is compared

At enrolment the phone has two pictures of the person: the **chip photo** (taken by the issuing state, often years ago) and a **live selfie** (Android) or the result of ZKPassport's face match (iPhone, which gives no picture). The proposal:

| Stored per member | Why |
|---|---|
| The template of the chip photo | Official, frontal, the same kind of picture across members. Two passports of one person both carry a chip photo, so chip-to-chip comparison is the core of the search. |
| The template of the enrolment selfie (Android only) | Current. Helps when the chip photos are many years apart. Refreshed when a document is added or renewed (specification §3, point 5). |

A new enrolment is compared by its chip template, and by its selfie template where it has one, against both templates of the members in the searched group; the highest similarity counts. Templates are 512 numbers (the same kind the phone already computes, Decision #57); a picture is never stored.

**The iPhone path cannot take part as it is:** ZKPassport does not give the face or a template to the service. Until the project's own iPhone app exists (Decision #56), iPhone enrolments would be marked "not face-checked", and the statistics would say how many there are. Question for ZKPassport, for later: whether a template, computed and encrypted on the phone for an attested enclave, could be released by their app.

## 4. The two searches (Decision #33, points 2 and 3)

1. **Within the same birth date and sex**, with the normal threshold. This catches a person with two nationalities whose passports agree on the birth date.
2. **Across all members**, with a very strict threshold. This catches an issuer that changes the birth date.

How many people each search compares against, and what that means for wrongly flagged honest people, depends on the number of members N. A rough guide (assuming birth dates spread over about 60 years and two sexes):

| Members N | Same birth date and sex (search 1) | All members (search 2) |
|---|---|---|
| 1,000 (first wave) | usually 0, rarely 1 | 1,000 |
| 100,000 | about 2 | 100,000 |
| 100 million | about 2,300 | 100 million |

The expected number of honest people wrongly flagged per enrolment is about the number of comparisons times the **false-match rate per comparison** (FMR) at the threshold used. So:

- for search 1, a normal threshold is enough at every scale: a few thousand comparisons at an FMR of one in a million gives a few wrongly flagged people per thousand enrolments, at 100 million members;
- for search 2 the FMR must fall with N: to keep wrongly flagged people below one in a thousand enrolments, the FMR must be below 1/(1,000 × N): about one in a million at the first wave, one in 10¹¹ at 100 million members. Whether any face algorithm reaches such a rate between chip photos, and with how many missed duplicates, is exactly what the accuracy study (Decision #33, point 8) must measure. Until then, search 2 is a design goal, not a promise.

**For the first waves** (up to a few thousand members) search 2 can use the same comparison as search 1 with a stricter threshold; no indexing is needed. Beyond about a million members the enclave needs an approximate nearest-neighbour index; its effect on missed duplicates must be measured too.

## 5. Thresholds

- The phone uses a cosine similarity threshold of 0.40 between the chip photo and the selfie (`FaceMatcher.kt`). That threshold answers a different question (is this the holder?) and is not reused.
- Thresholds for the search are set from measurements, never by guess: on a set of synthetic or consented faces, the distribution of scores between different people gives the FMR at each threshold, and between pictures of the same person the miss rate.
- **Thresholds favour honest people** (Decision #33, point 6). The published figures are the measured FMR and miss rate at the chosen thresholds, with the size of the test set.

## 6. Someone wrongly flagged

A flag is never a verdict. Proposal:

1. The enrolment is held, not refused. The person is told only that their enrolment needs a second check, and is given the coordinator's contact.
2. The coordinator never sees a face or learns which member was matched. The enclave keeps the pair for a limited time (for example 30 days).
3. **Second check:** the person takes a new live capture. The enclave compares it, with a stricter procedure, against the matched member's stored templates. If the match falls below the threshold, the enrolment goes through; the held pair is deleted either way.
4. If the match stands, the person is told that the system believes they are already a member, and how to restore that membership. Disputes beyond this need a human process that does not exist yet: an **open question**, to be settled with the legal review.

The matched member is never contacted or told, since that would reveal that someone tried to enrol with their face.

## 7. The prototype with synthetic faces only (Decision #87, step 2)

- **Data:** synthetic face datasets made for research, with several pictures of each synthetic identity. Licences differ: some forbid commercial use or redistribution, which the non-commercial project can accept only after checking each licence. No real face, no scraped dataset.
- **Model:** the pilot's on-phone model (InsightFace "buffalo_sc") is for non-commercial research only. A release needs a model whose licence allows it; candidates are compared in the accuracy study.
- **Hardware:** an enclave service costs money (Decision #87: a cost decision after legal review). A first version can run as a local simulator of the enclave's code, so that the code, thresholds and error rates are measured before any cost.
- **What it measures:** FMR and miss rate for searches 1 and 2 at simulated sizes (1,000 to 1 million), time per search, and the second check of section 6.

## 8. Law and harm (Ibn Rushd and Grotius)

- Face templates used to identify a person are **special-category biometric data** (GDPR art. 9) and are regulated in many other places. Storing them centrally, even in an enclave, needs explicit consent, a clear legal basis and a data protection impact assessment. This is part of the legal review before Phase 2 (Decision #87, step 3). Qualified human legal advice is needed; this note gives none.
- A central store of faces is a target. The enclave, sealing and attestation reduce the risk; they do not remove it. If the enclave's hardware is broken, every template is exposed. The consent text must say so plainly.
- Accuracy differs across age, sex and population groups. The accuracy study reports errors by group, and thresholds are not accepted if one group bears most of the wrong flags.

## 9. Red-team notes (Kautilya, same session, not independent)

| # | Threat | In this design | What remains |
|---|---|---|---|
| F1 | A state issues two passports with different data and similar but not identical photos | Search 2 compares faces, not data | Depends on the measured miss rate; a deliberately altered photo may pass |
| F2 | The operator learns who matched whom | The enclave returns one bit and keeps the pair only for the second check | Trust in the enclave's hardware and code |
| F3 | The operator replays an enrolment to probe whether a face is enrolled | Every search needs a fresh proof of a genuine chip, bound to a session | A state with genuine chips of a person can probe; this is the case the system cannot fully close |
| F4 | iPhone enrolments escape the search | Marked and counted | Open until the project's own iPhone app (Decision #56) or ZKPassport releases a template |
| F5 | Wrongly flagged people give up | Held, not refused; second check | Needs the human dispute process (open) |

## Open questions

1. Can ZKPassport release an encrypted face template to an attested enclave?
2. Which licensed model, and which synthetic datasets, may the project use?
3. The human dispute process after a second check (section 6, point 4), with the legal review.
4. Whether the selfie template should be stored at all, or only the chip template (less data, possibly more misses).

## Needs human review

All of it, before any real face is searched: the enclave design, the thresholds and their measurement, the second-check procedure, and the legal basis. Independent biometric and legal experts are required (Decision #87, step 3).

— Leonardo, Kautilya, Ibn Rushd and Grotius (AI agents, Proof of One)
