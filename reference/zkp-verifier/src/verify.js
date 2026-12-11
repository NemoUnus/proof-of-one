// SPDX-License-Identifier: Apache-2.0
// Verifies one enrolment's ZKPassport proofs for the enrolment service (Decision #84).
// It keeps nothing: no store, no log of the request; the disclosed fields go back to the
// enrolment service only. TEST ONLY: not reviewed outside the project.
import { enrolmentQuery, DISCLOSED, ICAO_CHIP } from "./policy.js";

export class Refusal extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const refuse = (status, message) => { throw new Refusal(status, message); };

// The value of a disclosed field in the SDK's query result.
function disclosed(result, f) {
  const v = result?.[f]?.disclose?.result;
  if (v === undefined || v === null || v === "") refuse(422, `field not disclosed: ${f}`);
  return v instanceof Date ? v.toISOString().slice(0, 10) : String(v);
}
const day = (s) => String(s).slice(0, 10);
// Masks long numbers and hex, MRZ-style text (with "<"), and runs of 3 or more capital letters,
// which could be a name or a country code (review of v0.22, L1).
export const reason = (e) => String(e?.message || e || "unknown").split("\n")[0]
  .replace(/\S*<\S*/g, "#").replace(/(0x)?[0-9a-fA-F]{6,}|\d{4,}|\b[A-Z]{3,}\b/g, "#")
  .replace(/[^\w .,:;()\/'#-]/g, "").slice(0, 160);

// body: { proofs, result, customData } as forwarded by the enrolment service.
// deps.zk: a ZKPassport instance for the service's domain; deps.scope; deps.now (ms);
// deps.query (tests only) replaces the enrolment query.
export async function verifyEnrolment(body, deps) {
  const { proofs, result, customData } = body || {};
  if (!Array.isArray(proofs) || proofs.length === 0 || proofs.length > 16) refuse(400, "proofs expected");
  if (!result || typeof result !== "object") refuse(400, "result expected");
  const query = deps.query ?? enrolmentQuery(customData);
  let r;
  try {
    r = await deps.zk.verify({
      proofs, originalQuery: query, queryResult: result, scope: deps.scope,
      verifierMode: "local", devMode: false, writingDirectory: deps.writingDirectory,
      allowedVerificationMethods: [ICAO_CHIP],
    });
  } catch (e) {
    // The SDK's own reason, so that a failed test can be understood without the proofs (3 December
    // 2026: a real enrolment failed here with no reason). Long numbers are masked; it goes back to
    // the enrolment service and the member's page only, and is not logged.
    refuse(422, `the proofs could not be verified (${reason(e)})`);
  }
  if (!r?.verified) refuse(403, "the proofs do not verify");
  if (r.verificationMethod !== undefined && Number(r.verificationMethod) !== ICAO_CHIP) refuse(403, "only a chip read is accepted");
  if (deps.query) return { verified: true };   // tests with another query stop here
  // the SDK checked the result against the proofs; these are the conditions the query asked for
  if (result.bind?.custom_data !== customData) refuse(403, "the proofs are bound to another session");
  if (result.facematch?.passed !== true || result.facematch?.mode !== "strict") refuse(403, "the face match did not pass");
  if (result.age?.gte?.result !== true) refuse(403, "under 18");
  const fields = Object.fromEntries(DISCLOSED.map((f) => [f, disclosed(result, f)]));
  if (fields.document_type !== "passport") refuse(403, "only passports are accepted");
  for (const f of ["birthdate", "expiry_date"]) { fields[f] = day(fields[f]); if (!/^\d{4}-\d{2}-\d{2}$/.test(fields[f])) refuse(422, `bad date: ${f}`); }
  if (fields.expiry_date < new Date(deps.now()).toISOString().slice(0, 10)) refuse(403, "the passport has expired");
  const mrz = mrzOf(proofs);
  // the parsed result and the committed bytes must tell the same story
  if (mrz.documentNumber.replace(/<+$/, "") !== fields.document_number) refuse(403, "the disclosed fields do not match the proof");
  return { verified: true, fields, mrz };
}

// The MRZ characters the proofs disclosed, exactly as on the chip: the disclose proof's committed
// bytes (bound to the proof; the SDK checks them), laid out as the passport's two MRZ lines
// (TD3: 44 + 44 characters; utils' DisclosedData.fromDisclosedBytes). Undisclosed bytes are 0.
// The enrolment service hashes these, as the Android path hashes the same bytes of DG1.
export function mrzOf(proofs) {
  const found = proofs.map((p) => p?.committedInputs?.disclose_bytes).filter(Boolean);
  if (found.length !== 1) refuse(422, "one disclosure proof expected");
  const b = found[0].disclosedBytes;
  if (!Array.isArray(b) || b.length < 88 || !b.every((x) => Number.isInteger(x) && x >= 0 && x < 256)) refuse(422, "bad disclosed bytes");
  const s = (a, z) => String.fromCharCode(...b.slice(a, z));
  const mrz = {
    documentType: s(0, 2), issuer: s(2, 5), name: s(5, 44),
    documentNumber: s(44, 53), nationality: s(54, 57), birth: s(57, 63), sex: s(64, 65), expiry: s(65, 71),
  };
  for (const [k, v] of Object.entries(mrz)) if (!/^[A-Z0-9<]+$/.test(v)) refuse(422, `field not disclosed: ${k}`);
  if (mrz.documentType[0] !== "P") refuse(403, "only passports are accepted");
  return mrz;
}

// Constant-time comparison of the shared key between the enrolment service and this function.
export function sameKey(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || b.length < 32) return false;
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let d = x.length ^ y.length;
  for (let i = 0; i < y.length; i++) d |= (x[i] ?? 0) ^ y[i];
  return d === 0;
}
