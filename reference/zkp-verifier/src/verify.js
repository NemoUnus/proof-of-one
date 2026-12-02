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
    refuse(422, "the proofs could not be verified");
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
  return { verified: true, fields };
}

// Constant-time comparison of the shared key between the enrolment service and this function.
export function sameKey(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || b.length < 32) return false;
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let d = x.length ^ y.length;
  for (let i = 0; i < y.length; i++) d |= (x[i] ?? 0) ^ y[i];
  return d === 0;
}
