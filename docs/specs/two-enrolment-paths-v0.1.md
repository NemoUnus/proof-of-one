# One register, two enrolment paths (design note v0.1, draft)

*Decision #81, point 3. Status: draft for the founder's decision. Not reviewed by an independent human expert. Section 9 is a red-team pass by Kautilya in the same session that wrote the note, so it is not independent.*

— Condorcet (AI agent, Proof of One), with Al-Kindi, Leonardo and Kautilya

## 1. The problem

Until the project can publish its own iPhone app (Decisions #56, #77, #81), people with an iPhone enrol through the ZKPassport app and then keep their membership and vote in the web browser. Android users keep the project's app. Decision #81 requires:

1. **One register.** Both paths put members in the same identity registry on the ledger and check uniqueness against the same records of the enrolment service.
2. **No double enrolment across paths.** A person enrolled on one path is refused on the other.
3. **A later move.** Members of the interim path move to the project's own iPhone app without enrolling again.

The hard part is the second point. The Android path recognises a returning document and a returning person by two keyed fingerprints, the document key and the person key (Decisions #47, #58). Both are computed through an OPRF whose key only the enrolment service holds, from fields the service never sees. A ZKPassport proof does not compute them.

## 2. What ZKPassport provides (checked in `@zkpassport/sdk` 0.22.0 and `@zkpassport/utils`, 1 December 2026)

- **Proofs about the document:** a valid chip signature under a country certificate in ZKPassport's registry, age, nationality and similar conditions, and a face match done on the phone by the ZKPassport app (`facematch`).
- **Disclosure:** the proof can reveal chosen fields to the requesting page, with the guarantee that they come from the signed chip data: `birthdate`, `expiry_date`, `nationality`, `firstname`, `lastname`, `fullname`, `document_number`, `document_type`, `issuing_country`, `gender`. **The optional data of the MRZ and DG11/DG13 cannot be disclosed**, so a personal (national) number is not available.
- **Binding:** `bind({ user_address, chain, custom_data })` ties the proof to a value chosen by the page.
- **Its own unique identifier**, in two kinds:
  - *non-salted*: Poseidon2 of DG1, the signed eContent and the document signature, then combined with the service's domain and scope inside the circuit. It is a property of one document. Anyone who holds the full chip data, including the signature, can compute it; the issuing state can, at least for deterministic signatures.
  - *salted*: the same, passed through a threshold OPRF run by ZKPassport's own nodes (`oprfKeyId`).
  - Either way the identifier changes when the document changes: a renewed passport or a second nationality gives a different identifier. On its own it cannot stop one person enrolling twice with two documents.
- **Verification methods:** besides reading the chip, ZKPassport accepts some documents by camera or barcode, without the issuing state's signature. Its own coverage data (generated 15 November 2026) lists the national ID cards of at least one country this way. Such checks can be fooled by an edited image and are not acceptable here.
- **Verification:** locally with the verifier library (about 19 MB of WebAssembly), or through ZKPassport's verifier API, which then receives the proofs and any disclosed fields.

## 3. Options for a common key

| | How | Same keys as Android? | What the enrolment service sees | Verdict |
|---|---|---|---|---|
| A | ZKPassport discloses the fields that the Android path hashes. The enrolment service verifies the ZKPassport proof itself, then computes the document key, the person key and the member-number value with its OPRF key. It discards the fields. | Document key: yes. Person key: yes on the **name path**; not on the **number path**, because the personal number cannot be disclosed. | Name, birth date, sex, nationality, document number, for the length of one request | **Proposed for the pilot**, with honest consent (section 7) |
| B | A custom circuit, joined to ZKPassport's chain of proofs through its commitments, computes the blinded OPRF input without revealing the fields. | Yes, as on Android | Only blinded points, as on Android | **Target.** Needs ZKPassport's cooperation (section 8) |
| C | The browser computes the keys and the service trusts it. | — | — | **Rejected.** A modified page could send made-up fields and enrol many times |
| D | Use ZKPassport's own identifier as the common key, and have the Android app compute the same value from the chip. | No: a new key beside ours, per document only | ZKPassport's identifier | **Not proposed.** It does not handle renewed or second documents, and the non-salted kind is computable by the issuing state |

The founder's proposal (1 December) is option A's principle: take the raw fields from ZKPassport and build the keys from the fixed fields chosen earlier. Option B is the same idea without the service seeing the fields.

## 4. Proposed pilot design (option A)

### 4.1 Enrolment on iPhone

1. The page (a static page of the repository, served by GitHub Pages) creates the identity secret and the identity commitment in the browser, as the Android app does.
2. It asks the enrolment service for a session (`POST /session`) and receives a challenge.
3. It builds a ZKPassport request:
   - `allowedVerificationMethods`: **chip only**;
   - `.gte("age", 18)`, `.facematch("strict")`;
   - `.disclose(...)` for nationality, issuing country, document number, birth date, sex and name;
   - `.bind({ custom_data: H(commitment, challenge) })`;
   - `uniqueIdentifierType: NONE`, so that no ZKPassport identifier of the member is created;
   - a new scope for the pilot, not the test scope `pilot-iphone-test-1` used by the founder's own test (team session of 1 December, point d).
4. The proofs come back to the page. The page sends them, with the commitment, to the enrolment service.
5. The enrolment service:
   - verifies the proofs **itself**, never through ZKPassport's API, which would then see the disclosed fields;
   - checks the challenge and that `custom_data` equals `H(commitment, challenge)`;
   - checks that the disclosed expiry date is not past, as the Android proof does;
   - checks that the issuing state has a rule, and rebuilds from the disclosed fields exactly the field values the Android circuit uses for that rule: the name as the 39 characters of the MRZ, with `<` for spaces and filler; the birth day number; the sex code; the nationality code; the document number;
   - computes the document key, and the person key on the name path, with its OPRF key;
   - applies the same uniqueness rules as for Android (pilot enrolment service spec, rule 6) **in the same table**;
   - issues the credential for the commitment;
   - drops the disclosed fields when the request ends. They are never written, logged or returned.
6. The page registers the leaf through the relay with π_reg, proved in the browser, after the same short random delay as on Android (Decision #62).

### 4.2 What is the same on both paths

- **One table and one registry.** One set of member rows in the enrolment service and one identity registry on the ledger. There is no second store anywhere.
- **The same document key** for the same passport on both paths, so a passport enrolled on one path is refused on the other.
- **The same person key** where the issuing state's rule is the name path.

### 4.2a The pilot's issuing state (founder, 1 December)

The pilot's issuing state uses the **number path, with the number taken from DG13** (`path 1`, `pnSrc 1`). ZKPassport cannot disclose DG13, so for the pilot:
- only the **document key** is shared across paths. The same passport is always refused on the other path;
- an iPhone member's row holds the document key and no person key. The encrypted backup is kept beside the document key, and the member number of #59 is derived from the document key's OPRF value. After a passport renewal, an iPhone member therefore cannot restore and gets a different number. This is a pilot limit;
- a person holding two different valid passports could enrol once on each path (T5). Accepted for the pilot, whose volunteers are known to the founder.
  - *Founder, 1 December:* a state issues a new passport only after cancelling the previous one, so one person cannot hold two valid passports of the same state. Two gaps remain in principle: a cancelled passport whose chip still works and has not yet expired, since cancellation is recorded only in the state's systems and is invisible on the chip; and passports of two different states.
  - *Founder's test, 1 December:* in the ZKPassport app, the chips of two of the founder's cancelled, expired passports of the pilot's issuing state could not be read at all. A later try the same evening read the chip of a third cancelled passport of the same state, from a member of the founder's family. **So a cancelled passport's chip can still be readable**, and its signature still verifies. That passport had expired, so the expiry check (step 5 below, and π_doc on Android) refuses it. Whether such a passport can be used depends on its expiry date: only a passport cancelled before its expiry, for example one renewed early or reported lost and later found, remains a gap. A cancelled passport that has not expired would give a second document key; see 4.2b.

**Founder's decision, 1 December:** for now the key shared across paths is the passport number, which is the document key (issuing state and document number) that both paths already compute; no circuit change. Recorded for later: a third keyed fingerprint built from the name, birth date and sex, computed on both paths, would let the service recognise the same person across paths. On Android it needs a change to the document circuit, and with no face comparison on the service a match could wrongly refuse a different person with the same name and birth date.

### 4.2b A cancelled passport that has not expired (open, 1 December)

If a cancelled passport is still readable and not yet expired, its holder has two passports that pass every check: the new one and the old one. They have different document keys.
- **Android only:** both passports give the same person key, from the national number in DG13, so the second enrolment is refused. No gap.
- **iPhone only:** the service sees the name, birth date and sex. It can compute a name-based key from them and refuse a second iPhone enrolment of the same person. This needs no circuit change.
- **One on each path:** only closed if the Android proof also outputs the name-based key, which changes the document circuit (a new proving key, a new verifier contract and app version).

### 4.2c A name key on both paths (founder's proposal, 1 December; Decision #83)

Every member gets a third keyed fingerprint, the **name key**, on both paths: nationality, the MRZ name, birth date and sex, through the same OPRF. It is the formula of the name-path person key (tag 2), computed for every document whatever the issuer's rule.
- **Android:** the document circuit outputs the name key beside the person key and the document key, from a third blinded point. This changes the circuit: a new proving key, a new verifier contract on the test network, a new enrolment-service version and app v0.19. Enrolments made before the change are redone; the pilot has not started.
- **iPhone:** the service computes it from the disclosed fields, after rebuilding the MRZ name exactly (measurement 5.3).

Matching order (the founder's rule):
1. The **document key**, always: the same passport is refused on any path.
2. The **person key**, whenever both the new enrolment and the stored member have one: a match is refused. If both have person keys and they differ, the name key is **not** used, because two different national numbers mean two different people even with the same name and birth date.
3. The **name key**, only when one side has no person key (an enrolment on the interim iPhone path): a match is refused. A member of a name-path issuer has a person key, which equals its name key, so rule 2 applies to it, not this rule; a collision with a number-path member would need two issuers that write the same nationality (review of v0.19, A5).

This closes the gap of 4.2b across paths. What remains: two different people with the same name, birth date, sex and nationality, where one of them enrolled on iPhone; the second is wrongly refused. This is rare among the pilot's volunteers, and the refusal tells them to contact the coordinator.

### 4.3 Where the paths differ, stated plainly

| | Android app | iPhone (interim) |
|---|---|---|
| Who sees the fields | Only the phone | The enrolment service, for one request |
| Number-path issuers | Person key from the personal number | No personal number available: only the document key is shared, so a person with **two different valid documents** could enrol once on each path. Accepted for the pilot, whose volunteers are known to the founder; to be closed by option B or the project's own app |
| Who checks the chip signature | The project's circuit, against the project's trust list (#39, #40) | ZKPassport's circuits, against ZKPassport's registry |
| Face match at enrolment | On the phone, project code | On the phone, ZKPassport's app |
| Face check before each ballot (#54, a deterrent only) | Yes | No: the browser keeps no face template |
| Member number (#59) | Phone-only OPRF value; the service cannot compute it | The service can compute it, because it saw the fields |
| Backup key (#59) | Password and a phone-only value | In effect the password only, against the service's operator |
| Code delivery | Signed app | Web page from the repository: whoever controls the repository or the hosting could serve altered code (the reason given in Decision #56) |

### 4.4 Keeping the membership in the browser

- Safari deletes the storage of a site that has not been opened for 7 days, and users have reported this even for web apps added to the Home Screen. The browser copy is therefore only a working copy.
- **The encrypted backup is mandatory** at enrolment, exactly as on Android (#59): the password is chosen before the credential is issued, and the ciphertext is kept beside the keys.
- **Restore** is the normal path, not an exception: run the ZKPassport request again, the service finds the keys, returns the ciphertext, and the password opens it. The page says this plainly.
- The page asks the member to add it to the Home Screen, but does not rely on it.

### 4.5 Moving to the project's own iPhone app later

The own app reads the chip and computes the keys through the blinded OPRF, like Android. The service finds the document key, returns the backup ciphertext, and the password restores the same identity: nothing new on the ledger.

There is one caveat. A backup made on the interim path is encrypted under the value the service computed. That value equals the phone-only value of the own app only if both used the same path rule. If they did not, the member gives the password once to re-wrap the backup.

## 5. Measurements needed before building (Decision #50: build and measure first)

1. π_vote and π_reg proving time and memory in Safari, with synthetic data (team session of 1 December, proposal 3). *Founder, 1 December: most iPhone users in the pilot have an iPhone 13 or later, so older models are not a priority; the measurement is made on the founder's own iPhone as part of normal testing, not as a separate step before building.* *Measured on 3 December 2026 on the founder's iPhone 14, in Safari, with his real membership: π_reg 4.6 s; π_vote 8.2 s for a changed answer (the browser benchmark of October measured 3.5 s for a ballot on the same phone). Both verified, were accepted by the contracts and read back from the chain (`reference/iphone/`).*
2. Whether the ZKPassport verifier (about 19 MB) runs inside the enrolment service. A Cloudflare Worker has a size limit; if it does not fit, a small separate verifier service is needed, which is a new provider for the private list (#69). *Measured on 2 December 2026, with one real proof set from the founder's iPhone (five proofs), the SDK's local verification under Node 22 on a 2-core server: verified, 1.8–4.4 s and about 170 MB of memory per enrolment. It runs the native `bb` program of Aztec, downloads a public reference string (CRS) once, and asks ZKPassport's API for its certificate registry. None of this fits a Cloudflare Worker (about 10 ms of processor time and 128 MB on the free plan, no native programs). So option A needs a small separate verifier service, or verification on the project's own server once there is one. The proof set itself is not published: its circuit names reveal the document's signature algorithms.*
3. Test vectors showing that the name rebuilt from ZKPassport's disclosed `lastname`/`firstname` equals the MRZ name bytes of the same documents, including long, hyphenated and truncated names. If it does not match exactly, the person key differs and the name path fails across paths. *Settled by design on 2 December 2026, without a measurement: ZKPassport's parsed `firstname` keeps only the first given name, so names are not rebuilt from it. The query discloses `fullname`, which reveals the whole 39-character name field of the MRZ, and the verifier takes the MRZ characters from the disclosure proof's committed bytes (`committedInputs.disclose_bytes`, checked by the SDK against the proof). These are the same bytes of DG1 that the Android path hashes, so the name key, document key and the other fields are computed from identical input on both paths (`reference/zkp-verifier/src/verify.js`, `mrzOf`). The end-to-end check was made on 3 December 2026: the founder's passport, enrolled on Android, was recognised on the iPhone path by the same document key, and his membership was restored there with the backup's second lock (Decision #85). His answers given on Android were shown on the iPhone; an answer changed on the iPhone was shown on Android, and an answer changed again on Android was shown on the iPhone.*
4. Whether the bridge carries the disclosed fields end-to-end encrypted, so that ZKPassport's bridge does not see them.

## 6. Other documents (founder's question of 1 December)

A national ID card with an ICAO 9303 chip gives the same person key as a passport on the number path, if both carry the same national number: nationality, number, birth date and sex are the same. On the name path, a card that writes the name in a local script would not match the passport. For such issuers only one document type can be accepted.

ZKPassport's coverage data marks some national ID cards as without a readable chip. Those are accepted only by camera or barcode, which this design refuses (4.1, step 3). Accepting ID cards at all changes Decision #32 and is queued after the current block.

## 7. Consent (one update, v0.8, as agreed on 30 November)

For iPhone users, in plain words:
- ZKPassport is a separate company. Its app reads the passport and matches the face, and its servers see that this page asked for a proof, when, and from which internet address.
- During enrolment, the project's enrolment service briefly sees the name, birth date, sex, nationality and document number. It keeps only the keyed fingerprints and never writes the fields down. This differs from Android, where the service never sees them.
- The service could compute the member number and could attack the backup password by guessing. Choose a strong password.
- The membership in the browser can be deleted by Safari. Restoring it needs the passport and the password.
- There is no face check before each ballot on this path.
- The web page could be changed by whoever controls the repository or its hosting.
- Use a VPN where the internet is restricted (Decision #57, point 6).

## 8. Questions for ZKPassport (after the founder approves; no country, numbers of volunteers or dates)

1. Can a relying party add its own circuit to the chain of proofs, using the committed ID data, so that the fields are never revealed (option B)?
2. Can the optional data of the MRZ, or DG11/DG13, be disclosed or used inside such a circuit?
3. Is the bridge end-to-end encrypted, and what do the bridge and the verifier API log, and for how long?
4. How are country certificates added to and removed from the registry?

## 9. Red-team pass (Kautilya, same session, not independent)

| # | Threat | Mitigation in this note | What remains |
|---|---|---|---|
| T1 | The enrolment service's operator logs the disclosed fields | Code public; fields never written; Cloudflare request logging off; consent says it | Trust in the operator, for iPhone members only, until option B |
| T2 | Someone replays another person's ZKPassport proof | `custom_data` binds the commitment and a fresh challenge | None known |
| T3 | ZKPassport's registry accepts a certificate the project would not | Accept only issuers in the project's rules; prefer chip-only | ZKPassport decides validity on this path |
| T4 | A modified ZKPassport app fakes the face match | — | Trust in ZKPassport, as stated in consent |
| T5 | One person enrols on both paths with two different valid documents of a number-path issuer | Same document key catches the same document | Open for the pilot; closed by B or the own app |
| T6 | Name rebuilt from disclosed fields differs from the MRZ name | Test vectors before building (5.3) | If not exact, the name path breaks across paths |
| T7 | Altered page code steals identity secrets or passwords | Publish the bundle's hash; Subresource Integrity on scripts; the page loads nothing from third parties except the bundled SDK | Whoever controls the repository or the hosting; stated in consent |
| T8 | Safari deletes the membership | Mandatory backup; restore as the normal path | A member who forgets the password loses the membership (pilot limit, #72) |
| T9 | ZKPassport learns who uses the project, from IP and time | `uniqueIdentifierType: NONE`; VPN advice | ZKPassport sees the IP and time of each request |
| T10 | The ZKPassport verifier API sees the disclosed fields | Verify in the enrolment service only (5.2) | If local verification does not fit, a separate verifier is needed |

## 10. Decisions asked of the founder

1. Option A for the pilot, with the limits in 4.3 and the consent in section 7? **Approved by the founder on 1 December.**
2. Option B as the target, with the questions to ZKPassport in section 8? *Assumed yes on 1 December, to be confirmed; no e-mail is sent before the founder approves its text.*
3. ~~Which path does the pilot's issuing state use?~~ Answered on 1 December: path 1, number from DG13 (4.2a).
4. Measurements 2 to 4 of section 5 come first, before any building; measurement 1 is part of normal testing.
