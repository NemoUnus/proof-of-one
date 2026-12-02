// SPDX-License-Identifier: Apache-2.0
// What the interim iPhone path asks of ZKPassport (Decisions #81–#83). The page builds its
// request from this, and the verifier checks the proofs against this, never against a query
// sent by the page: a changed page cannot drop the face match, the chip-only rule or a field.
// TEST ONLY: not reviewed outside the project.

// The eMRTD chip signed by its issuing state (VerificationMethod.ICAO_CHIP); no camera reads.
export const ICAO_CHIP = 100;

// Fields the enrolment service needs to compute the document key, the name key and the
// credential's attributes (two-enrolment-paths-v0.1 §4.1, step 5). Nothing else is disclosed.
// "fullname" discloses the whole name field of the MRZ (39 characters); "firstname" would
// disclose only the first given name. The service rebuilds the name key from these exact bytes.
export const DISCLOSED = ["document_type", "issuing_country", "document_number", "nationality", "fullname", "birthdate", "gender", "expiry_date"];

// The query, in the SDK's form, for one enrolment session. `customData` binds the proofs to
// the identity commitment and the session's challenge (H(commitment, challenge), §4.1 step 3).
export function enrolmentQuery(customData) {
  if (typeof customData !== "string" || !/^[0-9a-f]{64}$/.test(customData)) throw new Error("customData: 64 lowercase hex characters expected");
  const q = { age: { gte: 18 } };
  for (const f of DISCLOSED) q[f] = { ...(q[f] || {}), disclose: true };
  q.facematch = { mode: "strict" };
  q.bind = { custom_data: customData };
  return q;
}
