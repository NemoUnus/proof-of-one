// SPDX-License-Identifier: Apache-2.0
// The enrolment service (src/service.js) end to end, with the phone's side from the
// reference code (document-circuit/src/fingerprint.js), the core in WebAssembly, an
// in-memory SQLite in place of D1. π_doc is checked inside the core (verifyGroth16, review of
// v0.19, A1); most tests stand in for that check with `proofSays`, and one test runs the real
// check on the real example proof (keys/doc_s2_proof_example.json).
// SYNTHETIC DOCUMENTS and TEST secrets only. Needs Node 22 (node:sqlite) and
// reference/document-circuit's node_modules.
import test from "node:test";
import assert from "node:assert";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { makeCore, randomHex } from "../src/core.js";
import { handle, SIGNALS, natCode, dayNumber, keySet, MIN_APP, zkpBinding, commitmentHash, mrzValues } from "../src/service.js";

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const FPm = require("../../document-circuit/src/fingerprint");
const I = require("../../document-circuit/src/icao");
const { buildEddsa } = require("../../document-circuit/node_modules/circomlibjs");
const realCore = makeCore(new WebAssembly.Module(readFileSync(process.env.CORE_WASM || path.join(here, "..", "src", "core.wasm"))));

// D1's interface over node:sqlite
function fakeD1() {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(path.join(here, "..", "schema.sql"), "utf8"));
  return {
    sql: db,
    prepare(sql) {
      const st = db.prepare(sql);
      const mk = (args) => ({
        run: async () => ({ meta: { changes: Number(st.run(...args).changes) } }),
        first: async () => st.get(...args) ?? null,
        all: async () => ({ results: st.all(...args) }),
      });
      return { bind: (...args) => mk(args), ...mk([]) };
    },
  };
}

const S = (o) => JSON.parse(JSON.stringify(o, (_, v) => (typeof v === "bigint" ? v.toString() : v)));
const ROOT = "123456789";
let FP, eddsa, clock;
const k = () => BigInt("0x" + env.OPRF_KEY) % FP.L;
const env = {
  OPRF_KEY: randomHex(64), CREDENTIAL_KEY: randomHex(64), REVOCATION_KEY: randomHex(64),
  RULES: JSON.stringify({ UTO: { path: 1, pnSrc: 0 }, ZZZ: { path: 1, pnSrc: 1, pnTag: "5F10" } }),
  DSC_ROOTS: `999, ${ROOT}`, DOC_VERIFIER: "0x0000000000000000000000000000000000000001", EPOCH: "0", DAILY_SESSIONS: "300",
  ZKP_VERIFIER_URL: "https://verifier.test/api/verify", VERIFIER_KEY: "v".repeat(40),
};
// the stand-in for π_doc's check: everything else goes to the real core
let proofSays = true, checks = [];
const docVkey = JSON.parse(readFileSync(path.join(here, "..", "keys", "doc_s2_vkey.json"), "utf8"));
// The iPhone path's keys ("fingerprint") come from the core; until the CI has rebuilt core.wasm
// with it, the same computation from fingerprint.js stands in (and a test below compares both).
function fingerprintJs(arg) {
  const x = FP.hashToCurve(BigInt(arg.tag), arg.values.map(BigInt)).x, W = FP.mul(x, BigInt("0x" + arg.secrets.oprf) % FP.L);
  const h = (d) => String(FP.H([d, ...x, ...W]));
  return { x: x.map(String), W: W.map(String), F: h(FPm.DST_F), numberSeed: h(FPm.DST_NUMBER), backupSeed: h(FPm.DST_BACKUP) };
}
let coreHasFingerprint = null;
const core = {
  call(fn, arg) {
    if (fn === "fingerprint") {
      if (coreHasFingerprint === null) { try { realCore.call("fingerprint", arg); coreHasFingerprint = true; } catch { coreHasFingerprint = false; } }
      return coreHasFingerprint ? realCore.call(fn, arg) : fingerprintJs(arg);
    }
    if (fn !== "verifyGroth16") return realCore.call(fn, arg);
    checks.push(arg);
    return proofSays;
  },
};
// the stand-in for the iPhone path's verifier function (reference/zkp-verifier)
let verifierSays = null, verifierCalls = [];
const verifierFetch = async (url, init) => {
  verifierCalls.push({ url, headers: init.headers, body: JSON.parse(init.body) });
  if (verifierSays === "down") throw new Error("unreachable");
  const { status = 200, body } = verifierSays;
  return { status, json: async () => body };
};
const deps = { core, docVkey, now: () => clock, sleep: async () => {}, fetch: verifierFetch };
const call = async (method, p, body) => {
  const r = await handle(new Request("https://enrol.test" + p, { method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) }), env, deps);
  return { status: r.status, body: await r.json() };
};

test.before(async () => { FP = await FPm.init(); eddsa = await buildEddsa(); });
test.beforeEach(() => { env.DB = fakeD1(); proofSays = true; checks = []; verifierSays = null; verifierCalls = []; clock = Date.UTC(2026, 10, 21, 10); });

const A = { surname: "TESTER", given: "ALEX", number: "X12345678", birth: "900101", sex: "F", expiry: "350101", personal: "12345678901234" };
const dg1 = (p) => Buffer.from(I.dg1Of(I.mrzTD3(p)));

// The phone: session, round 1, round 2, and the public signals a π_doc would have.
async function phone(person = A, { issuer = "UTO", tamper = (v) => v } = {}) {
  const s = await call("POST", "/session", { issuer });
  assert.strictEqual(s.status, 200, JSON.stringify(s.body));
  const prep = FP.prepare(dg1(person), 2026, 1);
  const ev = await call("POST", "/evaluate", { session: s.body.session, pB: S(prep.person.B), dB: S(prep.document.B), nB: S(prep.name.B), app: MIN_APP });
  assert.strictEqual(ev.status, 200, JSON.stringify(ev.body));
  const pZ = ev.body.pZ.map(BigInt), dZ = ev.body.dZ.map(BigInt), nZ = ev.body.nZ.map(BigInt);
  const K = (await call("GET", "/info")).body.K.map(BigInt);
  assert.ok(FP.verifyEvaluation(K, prep.person.B, pZ, { c: BigInt(ev.body.pC), s: BigInt(ev.body.pS) }));
  assert.ok(FP.verifyEvaluation(K, prep.document.B, dZ, { c: BigInt(ev.body.dC), s: BigInt(ev.body.dS) }));
  assert.ok(FP.verifyEvaluation(K, prep.name.B, nZ, { c: BigInt(ev.body.nC), s: BigInt(ev.body.nS) }));
  const out = FP.complete(prep, pZ, dZ, nZ);
  const f = FP.fields(dg1(person), 2026);
  const v = { birthDay: f.birthDay, sexCode: f.sexCode, natCode: f.natCode, expMonth: 203501n, cFace: 77n, personKey: out.personKey, documentKey: out.documentKey,
    issuer: BigInt(natCode(issuer)), nameKey: out.nameKey, dscRoot: ROOT, today: s.body.today, currentYear: s.body.currentYear, cm: 4242n, challenge: s.body.challenge, path: 1n,
    pB0: prep.person.B[0], pB1: prep.person.B[1], pZ0: pZ[0], pZ1: pZ[1], dB0: prep.document.B[0], dB1: prep.document.B[1], dZ0: dZ[0], dZ1: dZ[1],
    nB0: prep.name.B[0], nB1: prep.name.B[1], nZ0: nZ[0], nZ1: nZ[1], pnSrc: 0n, pnTag: 0n };
  const t = tamper({ ...v });
  const proof = { pi_a: ["1", "2", "1"], pi_b: [["3", "4"], ["5", "6"], ["1", "0"]], pi_c: ["7", "8", "1"] };
  return { session: s.body.session, out, enrol: () => call("POST", "/enrol", { session: s.body.session, proof, publicSignals: SIGNALS.map((n) => String(t[n])) }) };
}

test("info: the OPRF key and the credential key belong to the secrets", async () => {
  const r = await call("GET", "/info");
  assert.strictEqual(r.status, 200);
  assert.deepStrictEqual(r.body.K, S(FP.keyOf(k())));
  assert.strictEqual(r.body.signers, 0);
  assert.strictEqual(r.body.enrolments, 0);
});

test("a member enrols once: credential verifies, fingerprints reserved, counts shown", async () => {
  const p = await phone();
  const r = await p.enrol();
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  const c = r.body.credential, F = eddsa.F;
  assert.ok(eddsa.verifyPoseidon(F.e(BigInt(r.body.msg)), { R8: c.R8.map((x) => F.e(BigInt(x))), S: BigInt(c.S) }, c.A.map((x) => F.e(BigInt(x)))));
  assert.strictEqual(checks.length, 1);   // π_doc checked once, in the Worker, with the service's key
  assert.strictEqual(checks[0].vk, docVkey);
  assert.strictEqual(checks[0].publicSignals.length, 29);
  const rows = env.DB.sql.prepare("SELECT * FROM members").all();
  assert.strictEqual(rows.length, 1);
  assert.deepStrictEqual(Object.keys(rows[0]).sort(), ["backup", "backup2", "cmh", "created", "fd", "fn", "fp", "issuer", "path"]);
  assert.strictEqual(rows[0].fp, p.out.personKey.toString());
  assert.strictEqual(rows[0].fn, p.out.nameKey.toString());
  const info = (await call("GET", "/info")).body;
  assert.strictEqual(info.enrolments, 1);
  assert.strictEqual(info.evaluations, 3);
  // the session cannot be used again
  assert.strictEqual((await p.enrol()).status, 409);
});

test("the same document again, or the same person with a new document, is refused", async () => {
  assert.strictEqual((await (await phone()).enrol()).status, 200);
  const again = await (await phone()).enrol();
  assert.strictEqual(again.status, 409);
  assert.match(again.body.error, /person is already enrolled/); // the same passport is the same person
  const renewed = await (await phone({ ...A, number: "Y87654321", expiry: "360101" })).enrol();
  assert.strictEqual(renewed.status, 409);
  assert.match(renewed.body.error, /person is already enrolled/);
  assert.strictEqual(renewed.body.backup, null); // no backup was stored
  assert.strictEqual((await (await phone({ ...A, personal: "99999999999999", number: "Z11111111" })).enrol()).status, 200);
  assert.strictEqual(env.DB.sql.prepare("SELECT count(*) AS n FROM members").get().n, 2);
});

test("one evaluation per session; enrol needs an evaluation; sessions expire", async () => {
  const s = (await call("POST", "/session", { issuer: "UTO" })).body;
  const prep = FP.prepare(dg1(A), 2026, 1);
  const body = { session: s.session, pB: S(prep.person.B), dB: S(prep.document.B), nB: S(prep.name.B), app: MIN_APP };
  assert.strictEqual((await call("POST", "/enrol", { session: s.session, proof: {}, publicSignals: [] })).status, 409);
  assert.strictEqual((await call("POST", "/evaluate", body)).status, 200);
  assert.strictEqual((await call("POST", "/evaluate", body)).status, 409);
  const s2 = (await call("POST", "/session", { issuer: "UTO" })).body;
  clock += 601000;
  assert.strictEqual((await call("POST", "/evaluate", { ...body, session: s2.session })).status, 410);
  assert.strictEqual((await call("POST", "/evaluate", { ...body, session: "x" })).status, 400);
});

test("bad points are refused, and the session is spent", async () => {
  const s = (await call("POST", "/session", { issuer: "UTO" })).body;
  const good = S(FP.prepare(dg1(A), 2026, 1).person.B);
  const r = await call("POST", "/evaluate", { session: s.session, pB: ["0", (FP.P - 1n).toString()], dB: good, nB: good, app: MIN_APP });
  assert.strictEqual(r.status, 400);
  assert.match(r.body.error, /subgroup|identity/);
  assert.strictEqual((await call("POST", "/evaluate", { session: s.session, pB: good, dB: good, nB: good, app: MIN_APP })).status, 409);
});

test("proofs that do not match the session, the date, the rule or the signer tree are refused before the proof is checked", async () => {
  const cases = [
    [(v) => ({ ...v, challenge: 1n }), /not for this session/],
    [(v) => ({ ...v, pZ0: v.dZ0 }), /not for this session/],
    [(v) => ({ ...v, nZ0: v.dZ0 }), /not for this session/],
    [(v) => ({ ...v, nB1: v.pB1 }), /not for this session/],
    [(v) => ({ ...v, issuer: BigInt(natCode("ZZZ")) }), /not for this session/],
    [(v) => ({ ...v, today: BigInt(v.today) - 3n }), /date/],
    [(v) => ({ ...v, currentYear: 2025n }), /year/],
    [(v) => ({ ...v, dscRoot: 5n }), /checked signers/],
    [(v) => ({ ...v, path: 2n }), /rule/],
    [(v) => ({ ...v, pnSrc: 1n }), /rule/],
  ];
  for (const [tamper, msg] of cases) {
    const r = await (await phone(A, { tamper })).enrol();
    assert.strictEqual(r.status, 403, JSON.stringify(r.body));
    assert.match(r.body.error, msg);
  }
  assert.strictEqual(checks.length, 0);
  // the DG13 rule: path 1 with pnSrc 1 and the tag
  const ok = await (await phone(A, { issuer: "ZZZ", tamper: (v) => ({ ...v, pnSrc: 1n, pnTag: 0x5f10n }) })).enrol();
  assert.strictEqual(ok.status, 200, JSON.stringify(ok.body));
  const wrongTag = await (await phone({ ...A, number: "Q22222222", personal: "1" }, { issuer: "ZZZ", tamper: (v) => ({ ...v, pnSrc: 1n, pnTag: 0x5f11n }) })).enrol();
  assert.strictEqual(wrongTag.status, 403);
});

test("a proof that does not verify is refused, reserves nothing, and spends the session", async () => {
  proofSays = false;
  const p = await phone();
  const r = await p.enrol();
  assert.strictEqual(r.status, 403);
  assert.match(r.body.error, /does not verify/);
  assert.strictEqual(env.DB.sql.prepare("SELECT count(*) AS n FROM members").get().n, 0);
  proofSays = true;
  assert.strictEqual((await p.enrol()).status, 409);
});

test("issuers without a rule are refused; the daily cap holds; missing secrets are reported", async () => {
  assert.strictEqual((await call("POST", "/session", { issuer: "XYZ" })).status, 403);
  assert.strictEqual((await call("POST", "/session", { issuer: "ab" })).status, 400);
  env.DAILY_SESSIONS = "2";
  assert.strictEqual((await call("POST", "/session", { issuer: "UTO" })).status, 200);
  assert.strictEqual((await call("POST", "/session", { issuer: "UTO" })).status, 200);
  assert.strictEqual((await call("POST", "/session", { issuer: "UTO" })).status, 429);
  clock += 86400000;
  assert.strictEqual((await call("POST", "/session", { issuer: "UTO" })).status, 200);
  env.DAILY_SESSIONS = "300";
  const key = env.OPRF_KEY; env.OPRF_KEY = "";
  const r = await call("GET", "/info");
  env.OPRF_KEY = key;
  assert.strictEqual(r.status, 500);
  assert.match(r.body.error, /secret/);
});

test("day numbers as π_doc's", () => {
  assert.strictEqual(dayNumber(Date.UTC(1900, 0, 1)), 0);
  assert.strictEqual(dayNumber(Date.UTC(2026, 10, 21, 23)), Math.round((Date.UTC(2026, 10, 21) - Date.UTC(1900, 0, 1)) / 86400000));
});

// Decision #59: the encrypted backup, kept after enrolment and given back to the same person.
test("backup: stored once after enrolment, returned when the same person enrols again", async () => {
  const p = await phone();
  assert.strictEqual((await call("POST", "/backup", { session: p.session, backup: "v1.QUJD" })).status, 409); // before /enrol
  assert.strictEqual((await p.enrol()).status, 200);
  assert.strictEqual((await call("POST", "/backup", { session: p.session, backup: "not a backup" })).status, 400);
  const ok = await call("POST", "/backup", { session: p.session, backup: "v1.QUJDRA==" });
  assert.strictEqual(ok.status, 200, JSON.stringify(ok.body));
  assert.strictEqual((await call("POST", "/backup", { session: p.session, backup: "v1.RUZHSA==" })).status, 409); // once
  // the same passport again, on "another phone": refused, with the backup
  const again = await (await phone()).enrol();
  assert.strictEqual(again.status, 409);
  assert.strictEqual(again.body.alreadyEnrolled, true);
  assert.strictEqual(again.body.backup, "v1.QUJDRA==");
  // a renewed passport of the same person: also the same person
  const renewed = await (await phone({ ...A, number: "Y87654321", expiry: "360101" })).enrol();
  assert.strictEqual(renewed.body.backup, "v1.QUJDRA==");
  // another person gets nothing of it
  const other = await (await phone({ ...A, personal: "99999999999999", number: "Z11111111" })).enrol();
  assert.strictEqual(other.status, 200);
  assert.ok(!("backup" in other.body));
  // a proof that does not verify gets no backup
  proofSays = false;
  const bad = await (await phone()).enrol();
  assert.strictEqual(bad.status, 403);
  assert.ok(!("backup" in bad.body));
});

test("key set (Decision #61): this service's path, or null until it is published", () => {
  const ks = { root: "9", leaves: ["5", "7"], paths: [{ siblings: Array(8).fill("1"), pathIndex: Array(8).fill("0") }, { siblings: Array(8).fill("2"), pathIndex: ["1", ...Array(7).fill("0")] }] };
  assert.deepStrictEqual(keySet({ KEY_SET: JSON.stringify(ks) }, "7"), { root: "9", siblings: ks.paths[1].siblings, pathIndex: ks.paths[1].pathIndex });
  assert.strictEqual(keySet({}, "7"), null);
  assert.strictEqual(keySet({ KEY_SET: JSON.stringify(ks) }, "8"), null, "a key not in the set");
  assert.strictEqual(keySet({ KEY_SET: "not json" }, "7"), null);
});

test("the name key (Decision #83): kept per member; compared only with members that have no person key", async () => {
  // two Android members with the same name, birth date and sex but different national numbers: both enrol
  assert.strictEqual((await (await phone()).enrol()).status, 200);
  assert.strictEqual((await (await phone({ ...A, personal: "55555555555555", number: "W33333333" })).enrol()).status, 200);
  // a member without a person key (as the interim iPhone path will add) with the same name key: an Android enrolment is refused
  const p = await phone({ ...A, surname: "OTHER", personal: "66666666666666", number: "V44444444" });
  env.DB.sql.prepare("INSERT INTO members (fp, fd, fn, issuer, path, created) VALUES (NULL, 'fd-iphone', ?, 1, 2, 0)").run(p.out.nameKey.toString());
  const r = await p.enrol();
  assert.strictEqual(r.status, 409, JSON.stringify(r.body));
  assert.match(r.body.error, /same name/);
  assert.strictEqual(r.body.sameName, true);
  assert.strictEqual(env.DB.sql.prepare("SELECT count(*) AS n FROM members").get().n, 3);
  // a name key alone missing: an app older than v0.19 (review of v0.19, A7)
  const s = (await call("POST", "/session", { issuer: "UTO" })).body;
  const prep = FP.prepare(dg1(A), 2026, 1);
  assert.strictEqual((await call("POST", "/evaluate", { session: s.session, pB: S(prep.person.B), dB: S(prep.document.B) })).status, 426);
});

test("the D1 migration of Decision #83 keeps existing members and their backups", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(`CREATE TABLE sessions (id TEXT PRIMARY KEY, created INTEGER NOT NULL, issuer INTEGER NOT NULL, challenge TEXT NOT NULL,
    pB TEXT, dB TEXT, pZ TEXT, dZ TEXT, state INTEGER NOT NULL DEFAULT 0, fp TEXT);
    CREATE TABLE members (fp TEXT NOT NULL UNIQUE, fd TEXT NOT NULL UNIQUE, issuer INTEGER NOT NULL, path INTEGER NOT NULL, created INTEGER NOT NULL, backup TEXT);
    INSERT INTO members VALUES ('p1', 'd1', 7, 1, 5, 'v1.AAAA');`);
  db.exec(readFileSync(path.join(here, "..", "scripts", "migrate-83.sql"), "utf8"));
  assert.deepStrictEqual({ ...db.prepare("SELECT * FROM members").get() }, { fp: "p1", fd: "d1", fn: null, issuer: 7, path: 1, created: 5, backup: "v1.AAAA" });
  db.prepare("INSERT INTO members (fp, fd, fn, issuer, path, created) VALUES (NULL, 'd2', 'n2', 7, 2, 6)").run();
  assert.throws(() => db.prepare("INSERT INTO members (fp, fd, fn, issuer, path, created) VALUES ('p1', 'd3', 'n3', 7, 1, 6)").run(), /UNIQUE/);
  assert.strictEqual(db.prepare("PRAGMA table_info(sessions)").all().filter((c) => c.name === "nB" || c.name === "nZ").length, 2);
});

// ---- review of app v0.19
// A1: the real check, in the core, on the real example proof. The core.wasm in the repository is
// rebuilt by CI; an older one without verifyGroth16 skips this test locally, never in CI.
test("π_doc is checked in the core: the example proof verifies, a changed signal does not", (t) => {
  const ex = JSON.parse(readFileSync(path.join(here, "..", "keys", "doc_s2_proof_example.json"), "utf8"));
  const args = { vk: docVkey, proof: ex.proof, publicSignals: ex.publicSignals };
  let yes;
  try { yes = realCore.call("verifyGroth16", args); } catch (e) {
    if (!process.env.CI && /unknown|verifyGroth16/i.test(String(e.message || e))) return t.skip("core.wasm without verifyGroth16 (CI rebuilds it)");
    throw e;
  }
  assert.strictEqual(yes, true);
  // its processor time, against the Worker's budget of about 10 ms per request (free plan)
  const t0 = performance.now(); for (let i = 0; i < 10; i++) realCore.call("verifyGroth16", args);
  t.diagnostic(`verifyGroth16: ${((performance.now() - t0) / 10).toFixed(2)} ms per proof (WebAssembly, Node)`);
  const changed = [...ex.publicSignals]; changed[6] = (BigInt(changed[6]) + 1n).toString();
  assert.strictEqual(realCore.call("verifyGroth16", { ...args, publicSignals: changed }), false);
  assert.throws(() => realCore.call("verifyGroth16", { ...args, publicSignals: ex.publicSignals.slice(1) }));
});

// A2 and A3: a member enrolled before the name key restores; a namesake without a person key
// must not block the restore, and the member's name key is filled in.
test("restore before the name key: answered with the backup, fn filled in, not refused for a namesake", async () => {
  const first = await phone();
  assert.strictEqual((await first.enrol()).status, 200);
  assert.strictEqual((await call("POST", "/backup", { session: first.session, backup: "v1.QUJDRA==" })).status, 200);
  env.DB.sql.prepare("UPDATE members SET fn = NULL").run();   // as rows enrolled before migrate-83
  env.DB.sql.prepare("INSERT INTO members (fp, fd, fn, issuer, path, created) VALUES (NULL, 'fd-iphone', ?, 1, 2, 0)").run(first.out.nameKey.toString());
  const again = await (await phone()).enrol();
  assert.strictEqual(again.status, 409, JSON.stringify(again.body));
  assert.strictEqual(again.body.alreadyEnrolled, true);
  assert.strictEqual(again.body.backup, "v1.QUJDRA==");
  assert.ok(!again.body.sameName);
  assert.strictEqual(env.DB.sql.prepare("SELECT fn FROM members WHERE fp = ?").get(first.out.personKey.toString()).fn, first.out.nameKey.toString());
  assert.strictEqual(env.DB.sql.prepare("SELECT count(*) AS n FROM members WHERE fp IS NOT NULL AND fn IS NULL").get().n, 0);
});

test("a known document is reported as a known document, not as a namesake", async () => {
  const p = await phone();
  env.DB.sql.prepare("INSERT INTO members (fp, fd, fn, issuer, path, created) VALUES (NULL, ?, ?, 1, 2, 0)").run(p.out.documentKey.toString(), p.out.nameKey.toString());
  const r = await p.enrol();
  assert.strictEqual(r.status, 409, JSON.stringify(r.body));
  // a member of the iPhone path: the same passport restores (Decision #85)
  assert.strictEqual(r.body.alreadyEnrolled, true);
  assert.ok(!r.body.sameName);
});

// A7: an app older than v0.19 is told to update; a session from before the name key is refused.
test("an app without the name key is told to update; an old session cannot enrol", async () => {
  const inf = (await call("GET", "/info")).body;
  assert.strictEqual(inf.minApp, MIN_APP);
  assert.ok(inf.latestApp >= MIN_APP);
  const s = (await call("POST", "/session", { issuer: "UTO" })).body;
  const prep = FP.prepare(dg1(A), 2026, 1);
  const r = await call("POST", "/evaluate", { session: s.session, pB: S(prep.person.B), dB: S(prep.document.B) });
  assert.strictEqual(r.status, 426, JSON.stringify(r.body));
  assert.strictEqual(r.body.minApp, MIN_APP);
  // Decision #91: an app that does not send its version, or an older one, is told to update
  for (const app of [undefined, 33]) {
    const s2 = (await call("POST", "/session", { issuer: "UTO" })).body;
    const r2 = await call("POST", "/evaluate", { session: s2.session, pB: S(prep.person.B), dB: S(prep.document.B), nB: S(prep.name.B), app });
    assert.strictEqual(r2.status, 426, JSON.stringify(r2.body));
  }
  const p = await phone();
  env.DB.sql.prepare("UPDATE sessions SET nB = NULL, nZ = NULL WHERE id = ?").run(p.session);
  const e = await p.enrol();
  assert.strictEqual(e.status, 410, JSON.stringify(e.body));
  assert.strictEqual(checks.length, 0);
});

// ---- the interim iPhone path (Decisions #81–#84)
// The MRZ characters the verifier function returns, from the same synthetic passport.
function mrzOf(person) {
  const m = I.mrzTD3(person), l1 = m.slice(0, 44), l2 = m.slice(44, 88);
  return { documentType: l1.slice(0, 2), issuer: l1.slice(2, 5), name: l1.slice(5, 44), documentNumber: l2.slice(0, 9), nationality: l2.slice(10, 13),
    birth: l2.slice(13, 19), sex: l2.slice(20, 21), expiry: l2.slice(21, 27) };
}
async function iphone(person = A, { cm = "4243", says } = {}) {
  const s = await call("POST", "/session", { via: "zkp" });
  assert.strictEqual(s.status, 200, JSON.stringify(s.body));
  verifierSays = says ?? { body: { verified: true, fields: {}, mrz: mrzOf(person) } };
  const r = await call("POST", "/zkp/enrol", { session: s.body.session, cm, proofs: [{ p: 1 }], result: { r: 1 } });
  return { ...r, session: s.body.session, challenge: s.body.challenge };
}

test("iPhone: enrols with the document key and name key Android computes; proofs bound to the session", async () => {
  const r = await iphone();
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  const v = verifierCalls[0];
  assert.strictEqual(v.url, env.ZKP_VERIFIER_URL);
  assert.strictEqual(v.headers["x-verifier-key"], env.VERIFIER_KEY);
  assert.strictEqual(v.body.customData, await zkpBinding("4243", r.challenge));
  assert.match(v.body.customData, /^[0-9a-f]{64}$/);
  // the credential is for the commitment, with the attributes from the MRZ
  const f = FP.fields(dg1(A), 2026);
  assert.deepStrictEqual(r.body.attrs.slice(0, 3), [f.birthDay, f.sexCode, f.natCode].map(String));
  assert.strictEqual(r.body.attrs[3], String(2035 * 12 + 1));
  const row = env.DB.sql.prepare("SELECT * FROM members").get();
  assert.strictEqual(row.fp, null);
  // the same passport on Android is the same document: refused
  const p = await phone(A);
  assert.strictEqual(p.out.documentKey.toString(), row.fd);
  assert.strictEqual(p.out.nameKey.toString(), row.fn);
  const e = await p.enrol();
  assert.strictEqual(e.status, 409);
  assert.strictEqual(e.body.alreadyEnrolled, true);   // restores with the second lock (Decision #85)
  // and the iPhone member's backup is kept by the document key, as the second lock only
  assert.strictEqual((await call("POST", "/backup", { session: r.session, backup: "v1.QUJDRA==" })).status, 400);
  assert.strictEqual((await call("POST", "/backup", { session: r.session, backup2: "v1.QUJDRA==" })).status, 200);
  assert.strictEqual(env.DB.sql.prepare("SELECT backup2 FROM members").get().backup2, "v1.QUJDRA==");
  assert.strictEqual(r.body.wave, 1);
});

test("one membership on both paths (Decision #85): restores across paths with the second lock", async () => {
  // iPhone, then iPhone again: the second lock and the seeds
  const first = await iphone();
  await call("POST", "/backup", { session: first.session, backup2: "v1.SVBIT05F" });
  const again = await iphone();
  assert.strictEqual(again.status, 409);
  assert.strictEqual(again.body.alreadyEnrolled, true);
  assert.strictEqual(again.body.backup2, "v1.SVBIT05F");
  assert.strictEqual(again.body.backupSeed, first.body.backupSeed);
  assert.strictEqual(again.body.numberSeed, first.body.numberSeed);
  // the same passport on Android: answered with the second lock, which the phone opens with
  // its own document-key value
  const a = await (await phone(A)).enrol();
  assert.strictEqual(a.status, 409);
  assert.strictEqual(a.body.alreadyEnrolled, true);
  assert.strictEqual(a.body.backup, null);
  assert.strictEqual(a.body.backup2, "v1.SVBIT05F");
  // Android first, with both locks; then iPhone restores with the second
  env.DB = fakeD1();
  const p = await phone(A);
  assert.strictEqual((await p.enrol()).status, 200);
  const b = await call("POST", "/backup", { session: p.session, backup: "v1.QU5EUk9JRA==", backup2: "v1.Qk9USA==" });
  assert.deepStrictEqual(b.body.locks, ["backup", "backup2"]);
  const x = await iphone();
  assert.strictEqual(x.status, 409);
  assert.strictEqual(x.body.alreadyEnrolled, true);
  assert.strictEqual(x.body.backup2, "v1.Qk9USA==");
  assert.ok(x.body.backupSeed);
  // an Android member from before #85 (first lock only) is asked to open it on Android once,
  // which may then add the second lock, never replace a lock
  env.DB = fakeD1();
  const old = await phone(A);
  assert.strictEqual((await old.enrol()).status, 200);
  await call("POST", "/backup", { session: old.session, backup: "v1.QU5EUk9JRA==" });
  const y = await iphone();
  assert.strictEqual(y.status, 409);
  assert.strictEqual(y.body.enrolledOnAndroid, true);
  const restore = await phone(A);
  const rr = await restore.enrol();
  assert.strictEqual(rr.body.backup, "v1.QU5EUk9JRA==");
  assert.strictEqual(rr.body.backup2, null);
  assert.strictEqual((await call("POST", "/backup", { session: restore.session, backup: "v1.WA==" })).status, 409);
  assert.deepStrictEqual((await call("POST", "/backup", { session: restore.session, backup2: "v1.Qk9USA==" })).body.locks, ["backup2"]);
  assert.strictEqual((await iphone()).body.backup2, "v1.Qk9USA==");
});

test("review of v0.22, H1: an enrolment without its backup is finished with the same commitment, never another", async () => {
  // the response, or the backup after it, was lost: the row has no backup
  const first = await iphone(A, { cm: "4243" });
  assert.strictEqual(first.status, 200, JSON.stringify(first.body));
  const row = env.DB.sql.prepare("SELECT cmh, backup2 FROM members").get();
  assert.strictEqual(row.cmh, await commitmentHash("4243"));
  assert.strictEqual(row.backup2, null);
  // another commitment (the page lost the secrets): refused, left to the coordinator
  const other = await iphone(A, { cm: "777" });
  assert.strictEqual(other.status, 409);
  assert.strictEqual(other.body.orphan, true);
  assert.strictEqual(other.body.credential, undefined);
  // the same commitment, in a new session with new proofs: finished, the same seeds, a credential
  // for the same commitment (the same registration tag), and the backup is taken
  const again = await iphone(A, { cm: "4243" });
  assert.strictEqual(again.status, 200, JSON.stringify(again.body));
  assert.strictEqual(again.body.resumed, true);
  assert.strictEqual(again.body.backupSeed, first.body.backupSeed);
  assert.strictEqual(again.body.numberSeed, first.body.numberSeed);
  assert.ok(again.body.credential.S);
  assert.strictEqual(env.DB.sql.prepare("SELECT count(*) AS n FROM members").get().n, 1);
  // the same commitment with ANOTHER passport is refused: one commitment, one row (review M2)
  const B2 = { ...A, given: "ROBIN", number: "Z11111111" };
  const two = await iphone(B2, { cm: "4243" });
  assert.strictEqual(two.status, 409);
  assert.strictEqual(two.body.otherPassport, true);
  assert.strictEqual(env.DB.sql.prepare("SELECT count(*) AS n FROM members").get().n, 1);
  assert.strictEqual((await call("POST", "/backup", { session: again.session, backup2: "v1.SVBIT05F" })).status, 200);
  // the hash is not kept once the backup is (review L1)
  assert.strictEqual(env.DB.sql.prepare("SELECT cmh FROM members").get().cmh, null);
  // once the backup is kept, the same commitment restores like any other attempt
  const third = await iphone(A, { cm: "4243" });
  assert.strictEqual(third.status, 409);
  assert.strictEqual(third.body.backup2, "v1.SVBIT05F");
  assert.strictEqual(third.body.credential, undefined);
  // a row from before the change (no hash) stays with the coordinator
  env.DB = fakeD1();
  await iphone(A, { cm: "4243" });
  env.DB.sql.prepare("UPDATE members SET cmh = NULL").run();
  assert.strictEqual((await iphone(A, { cm: "4243" })).body.orphan, true);
  // an Android member's row is never finished this way
  env.DB = fakeD1();
  assert.strictEqual((await (await phone(A)).enrol()).status, 200);
  const x = await iphone(A, { cm: "4243" });
  assert.strictEqual(x.status, 409);
  assert.strictEqual(x.body.resumed, undefined);
});

test("waves of 1,000 (Decision #86): the first thousand, then the second", async () => {
  assert.strictEqual((await (await phone(A)).enrol()).body.wave, 1);
  env.DB.sql.prepare("UPDATE counters SET n = 1000 WHERE name = 'enrolments'").run();
  assert.strictEqual((await iphone({ ...A, given: "ROBIN", number: "Z11111111" })).body.wave, 2);
});

test("iPhone: the name key against every member, in both directions (Decision #83; review of v0.19, A4)", async () => {
  // an Android member, then the same person with another passport on iPhone
  assert.strictEqual((await (await phone(A)).enrol()).status, 200);
  const r = await iphone({ ...A, number: "Y76543210" });
  assert.strictEqual(r.status, 409, JSON.stringify(r.body));
  assert.strictEqual(r.body.sameName, true);
  // an iPhone member, then the same person with another passport on Android
  env.DB = fakeD1();
  assert.strictEqual((await iphone()).status, 200);
  const e = await (await phone({ ...A, number: "Y76543210" })).enrol();
  assert.strictEqual(e.status, 409);
  assert.strictEqual(e.body.sameName, true);
  // someone else is not affected
  assert.strictEqual((await iphone({ ...A, given: "ROBIN", number: "Z11111111" }, { cm: "5151" })).status, 200);
});

test("iPhone: refusals; the session is spent; sessions do not cross paths", async () => {
  let r = await iphone(A, { says: { status: 403, body: { error: "the face match did not pass" } } });
  assert.strictEqual(r.status, 403);
  assert.match(r.body.error, /face match/);
  const again = await call("POST", "/zkp/enrol", { session: r.session, cm: "4243", proofs: [{}], result: {} });
  assert.strictEqual(again.status, 409);
  // review of v0.22, M1: a check that could not be made leaves the session usable, with the same proofs
  const down = await iphone(A, { says: "down" });
  assert.strictEqual(down.status, 502);
  assert.strictEqual((await iphone(A, { says: { status: 500, body: {} } })).status, 502);
  verifierSays = { body: { verified: true, fields: {}, mrz: mrzOf(A) } };
  const retry = await call("POST", "/zkp/enrol", { session: down.session, cm: "4243", proofs: [{ p: 1 }], result: { r: 1 } });
  assert.strictEqual(retry.status, 200, JSON.stringify(retry.body));
  // only one such retry per session
  verifierSays = "down";
  const d2 = await iphone(A, { says: "down" });
  assert.strictEqual(d2.status, 502);
  assert.strictEqual((await call("POST", "/zkp/enrol", { session: d2.session, cm: "4243", proofs: [{ p: 1 }], result: { r: 1 } })).status, 502);
  assert.strictEqual((await call("POST", "/zkp/enrol", { session: d2.session, cm: "4243", proofs: [{ p: 1 }], result: { r: 1 } })).status, 409);
  env.DB.sql.prepare("DELETE FROM members").run();
  assert.strictEqual((await iphone({ ...A, issuer: "XXX", nationality: "XXX" })).status, 403);
  assert.strictEqual((await iphone(A, { cm: "0" })).status, 400);
  assert.strictEqual(env.DB.sql.prepare("SELECT count(*) AS n FROM members").get().n, 0);
  // an Android session cannot be used here, nor an iPhone session for Android
  const a = await call("POST", "/session", { issuer: "UTO" });
  assert.strictEqual((await call("POST", "/zkp/enrol", { session: a.body.session, cm: "1", proofs: [], result: {} })).status, 409);
  const z = await call("POST", "/session", { via: "zkp" });
  assert.strictEqual((await call("POST", "/evaluate", { session: z.body.session, pB: ["1", "2"], dB: ["1", "2"], nB: ["1", "2"] })).status, 409);
  // a bad field from the verifier is not hashed
  const bad = mrzOf(A); bad.name = "short";
  assert.strictEqual((await iphone(A, { says: { body: { verified: true, mrz: bad } } })).status, 502);
});

test("iPhone: the MRZ values are those of fingerprint.js `fields`", () => {
  const f = FP.fields(dg1(A), 2026), v = mrzValues(mrzOf(A), 2026);
  for (const k of ["issuer", "natCode", "name0", "name1", "docNumber", "birthDay", "sexCode"]) assert.strictEqual(v[k], f[k], k);
});

test("iPhone: the core's fingerprint equals fingerprint.js (when core.wasm has it; always in CI)", (t) => {
  const arg = { secrets: { oprf: env.OPRF_KEY, credential: env.CREDENTIAL_KEY, revocation: env.REVOCATION_KEY }, tag: "2", values: ["1", "2", "3", "4", "5"] };
  let out;
  try { out = realCore.call("fingerprint", arg); } catch (e) {
    if (!process.env.CI) return t.skip("core.wasm without fingerprint (CI rebuilds it)");
    throw e;
  }
  assert.deepStrictEqual(out, fingerprintJs(arg));
});
