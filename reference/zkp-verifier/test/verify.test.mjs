// SPDX-License-Identifier: Apache-2.0
// The verifier's own checks, with the SDK stood in. A real proof set is checked by
// test/real.local.mjs, which is not run in CI: real proofs are not published.
import test from "node:test";
import assert from "node:assert/strict";
import { verifyEnrolment, sameKey, Refusal } from "../src/verify.js";
import { enrolmentQuery, DISCLOSED, ICAO_CHIP } from "../src/policy.js";

const CD = "ab".repeat(32);
const NOW = Date.UTC(2026, 11, 2);
const good = () => ({
  age: { gte: { expected: 18, result: true } },
  facematch: { mode: "strict", passed: true },
  bind: { custom_data: CD },
  document_type: { disclose: { result: "passport" } },
  issuing_country: { disclose: { result: "UTO" } },
  document_number: { disclose: { result: "L898902C3" } },
  nationality: { disclose: { result: "UTO" } },
  fullname: { disclose: { result: "ANNA MARIA ERIKSSON" } },
  birthdate: { disclose: { result: new Date(Date.UTC(1974, 7, 12)) } },
  gender: { disclose: { result: "female" } },
  expiry_date: { disclose: { result: new Date(Date.UTC(2030, 3, 15)) } },
});
// ICAO 9303 part 4's specimen passport, as the disclose proof's committed bytes
const L1 = "P<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<", L2 = "L898902C36UTO7408122F1204159ZE184226B<<<<<10";
const bytes = (s) => [...s].map((c) => c.charCodeAt(0));
const disclose = () => ({ committedInputs: { disclose_bytes: { discloseMask: [], disclosedBytes: [...bytes(L1 + L2), 0, 0] } } });
function deps(says = { verified: true, verificationMethod: ICAO_CHIP }) {
  const seen = [];
  return { seen, scope: "pilot-test", now: () => NOW, zk: { verify: async (a) => { seen.push(a); return says; } } };
}
const run = (body, d = deps()) => verifyEnrolment(body, d);
const refusedWith = async (p, status, re) => {
  await assert.rejects(p, (e) => e instanceof Refusal && e.status === status && re.test(e.message));
};

test("the query is the project's, with chip only, whatever the page sends", async () => {
  const d = deps();
  const out = await run({ proofs: [{}, disclose()], result: good(), customData: CD, query: { age: { gte: 18 } } }, d);
  assert.equal(out.verified, true);
  assert.deepEqual(d.seen[0].originalQuery, enrolmentQuery(CD));
  assert.deepEqual(d.seen[0].allowedVerificationMethods, [ICAO_CHIP]);
  assert.equal(d.seen[0].verifierMode, "local");
  assert.equal(d.seen[0].devMode, false);
  assert.equal(d.seen[0].scope, "pilot-test");
  assert.deepEqual(Object.keys(out.fields), DISCLOSED);
  assert.equal(out.fields.birthdate, "1974-08-12");
  assert.equal(out.fields.expiry_date, "2030-04-15");
  assert.deepEqual(out.mrz, { documentType: "P<", issuer: "UTO", name: "ERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<", documentNumber: "L898902C3",
    nationality: "UTO", birth: "740812", sex: "F", expiry: "120415" });
});

test("the query asks for the face match, age 18, the binding and only the needed fields", () => {
  const q = enrolmentQuery(CD);
  assert.deepEqual(q.facematch, { mode: "strict" });
  assert.deepEqual(q.age, { gte: 18 });
  assert.deepEqual(q.bind, { custom_data: CD });
  assert.deepEqual(Object.keys(q).filter((k) => q[k].disclose).sort(), [...DISCLOSED].sort());
  assert.throws(() => enrolmentQuery("AB".repeat(32)));
  assert.throws(() => enrolmentQuery(undefined));
});

test("refusals", async () => {
  await refusedWith(run({ proofs: [{}], result: good(), customData: CD }, deps({ verified: false })), 403, /do not verify/);
  await refusedWith(run({ proofs: [{}], result: good(), customData: CD }, deps({ verified: true, verificationMethod: 200 })), 403, /chip/);
  const thrower = deps(); thrower.zk.verify = async () => { throw new Error("x"); };
  await refusedWith(run({ proofs: [{}], result: good(), customData: CD }, thrower), 422, /could not be verified/);
  const leaky = deps(); leaky.zk.verify = async () => { throw new Error("vkey 0x9f3a1c2b77 for 20261203 not found\nsecond line"); };
  await refusedWith(run({ proofs: [{}], result: good(), customData: CD }, leaky), 422, /could not be verified \(vkey # for # not found\)$/);
  await refusedWith(run({ proofs: [], result: good(), customData: CD }), 400, /proofs/);
  await refusedWith(run({ proofs: [{}], customData: CD }), 400, /result/);
  await assert.rejects(run({ proofs: [{}], result: good(), customData: "x" }));
  const other = good(); other.bind.custom_data = "cd".repeat(32);
  await refusedWith(run({ proofs: [{}], result: other, customData: CD }), 403, /another session/);
  const noFace = good(); noFace.facematch.passed = false;
  await refusedWith(run({ proofs: [{}], result: noFace, customData: CD }), 403, /face/);
  const young = good(); young.age.gte.result = false;
  await refusedWith(run({ proofs: [{}], result: young, customData: CD }), 403, /18/);
  const card = good(); card.document_type.disclose.result = "id_card";
  await refusedWith(run({ proofs: [{}], result: card, customData: CD }), 403, /passports/);
  const old = good(); old.expiry_date.disclose.result = new Date(Date.UTC(2026, 10, 30));
  await refusedWith(run({ proofs: [{}], result: old, customData: CD }), 403, /expired/);
  const missing = good(); delete missing.fullname;
  await refusedWith(run({ proofs: [{}], result: missing, customData: CD }), 422, /fullname/);
  await refusedWith(run({ proofs: [{}], result: good(), customData: CD }), 422, /one disclosure proof/);
  await refusedWith(run({ proofs: [disclose(), disclose()], result: good(), customData: CD }), 422, /one disclosure proof/);
  const masked = disclose(); masked.committedInputs.disclose_bytes.disclosedBytes.fill(0, 5, 44);
  await refusedWith(run({ proofs: [masked], result: good(), customData: CD }), 422, /not disclosed: name/);
  const otherDoc = good(); otherDoc.document_number.disclose.result = "X1234567";
  await refusedWith(run({ proofs: [disclose()], result: otherDoc, customData: CD }), 403, /do not match/);
});

test("the shared key", () => {
  const k = "k".repeat(40);
  assert.equal(sameKey(k, k), true);
  assert.equal(sameKey(k + "x", k), false);
  assert.equal(sameKey(undefined, k), false);
  assert.equal(sameKey("short", "short"), false);   // a key under 32 characters is never accepted
});
