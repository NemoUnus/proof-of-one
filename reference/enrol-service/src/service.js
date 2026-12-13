// SPDX-License-Identifier: Apache-2.0
// Proof of One — the pilot's enrolment service (Cloudflare Worker). TEST ONLY.
// Design: docs/specs/pilot-enrolment-service-v0.1.md. It stands in, for the pilot, for the
// attested enclave of the whitepaper (§6–7).
//
//   GET  /info                 public keys, counts
//   POST /session {issuer}     a session with a fresh challenge; the issuer's rule
//   POST /evaluate {session, pB, dB, nB}
//                              the OPRF answers with DLEQ proofs (once per session)
//   POST /enrol {session, proof, publicSignals}
//                              checks π_doc and the session, reserves the three keyed
//                              fingerprints (Decisions #47, #83), signs the credential
//   POST /signer {dsc, suite}  checks a document signer's certificate against the CSCAs
//                              held, adds its key to the tree of checked signers
//   GET  /path?leaf=…          the root and a signer's path, for π_doc
//   GET  /signers              the tree: leaves, suites, fingerprints of DSC and CSCA
//   POST /zkp/enrol {session, cm, proofs, result}
//                              the interim iPhone path (Decisions #81–#84): ZKPassport's proofs,
//                              checked by the verifier function (ZKP_VERIFIER_URL), which returns
//                              the MRZ characters they disclose; the service computes the same
//                              document key and name key as π_doc does on Android, applies the
//                              same rules in the same table, and signs the credential
//   POST /backup {session, backup?, backup2?}
//                              the member's encrypted backup, right after /enrol (#59), with
//                              two locks (Decision #85): `backup` opens with the password and
//                              the person key's OPRF value (Android only), `backup2` with the
//                              password and the document key's OPRF value (both paths). A later
//                              enrolment of the same person or passport, with verified proofs,
//                              gets them back to restore the identity on a new phone; a restore
//                              may add a missing lock
//
// On the Android path it never receives the face, the MRZ, the document number, the personal
// number or the name. On the interim iPhone path it receives the MRZ fields the proofs disclose
// for the length of one request, computes the keys and drops them (Decision #82); they are
// never written or logged. It stores per member: person key (Android only), document key,
// name key, issuing state, path, time, and the encrypted backup.
// The cryptography is the Rust core in core.wasm (reference/service-core), built and checked
// by the workflow enrol-service.yml; src/worker.js loads it.
//
// Configuration ("Variables and secrets" of the Worker; nothing secret in this repository):
//   OPRF_KEY, CREDENTIAL_KEY, REVOCATION_KEY   (secrets) 64 random bytes each, hex
//   RULES          {"ABC": {"path": 1, "pnSrc": 1, "pnTag": "5F10"}, ...}: the issuing
//                  states accepted, and where their person key comes from (spec §7)
//   CSCA_CERTS     the CSCA certificates the service checks signers against (base64 DER);
//                  only their SHA-256 fingerprints are published
//   DSC_ROOTS      extra accepted roots (comma-separated), for tests; the tree's own roots
//                  are always accepted
//   DOC_VERIFIER            π_doc's verifier contract on the test network, shown in /info as a
//                           public reference. /enrol checks π_doc inside the Worker with the same
//                           verifying key (keys/doc_s2_vkey.json), so that no outside RPC provider
//                           sees the keyed fingerprints (review of v0.19, A1). RPC_URL and
//                           RPC_FALLBACKS are no longer used.
//   EPOCH, DAILY_SESSIONS   credential epoch ("0"); sessions per day (300)
//   ZKP_VERIFIER_URL        the iPhone path's verifier function (reference/zkp-verifier), and
//   VERIFIER_KEY            (secret) the key it shares with this service (Decision #84)
//   DB             the D1 database (schema.sql)
import { randomHex } from "./core.js";
import { DEPTH, checkSigner } from "./signers.js";
import { fromBase64 } from "./x509.js";

const SESSION_SECONDS = 600;
// The iPhone path's session lasts longer: on 3 December 2026 the ZKPassport app took about ten
// minutes to read the chip and make the proofs, and the member then chooses a password.
const ZKP_SESSION_SECONDS = 1800;
const lifetime = (s) => (s.issuer === 0 ? ZKP_SESSION_SECONDS : SESSION_SECONDS);
const SIGNERS_PER_DAY = 100;
const CORS = { "access-control-allow-origin": "*", "access-control-allow-methods": "POST, GET, OPTIONS", "access-control-allow-headers": "content-type" };
const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...CORS } });
class Refusal extends Error { constructor(status, msg, extra = {}) { super(msg); this.status = status; this.extra = extra; } }
const refuse = (status, msg, extra) => { throw new Refusal(status, msg, extra); };
// Decision #59: the member's encrypted backup ("v1." + base64), opened only on the phone
// with the member's password and a value of the person key's OPRF that only the phone gets.
const BACKUP_MAX = 12000;
const isBackup = (b) => typeof b === "string" && b.length <= BACKUP_MAX && /^v1\.[A-Za-z0-9+/]+={0,2}$/.test(b);

// π_doc's public signals, in order (docs/specs/document-fingerprint-oprf-v0.1.md, §5).
// The newest app version (its versionCode), so that an older app can tell its user that a newer
// one is out (founder, 13 Dec 2026). Raised with every app release, in the same update.
export const LATEST_APP = 38;
export const MIN_APP = 34; // app v0.22, the first for deployment 8 (10 ballot slots, Decision #91); v0.19 (27) brought the name key (#83)
export const SIGNALS = ["birthDay", "sexCode", "natCode", "expMonth", "cFace", "personKey", "documentKey", "issuer", "nameKey",
  "dscRoot", "today", "currentYear", "cm", "challenge", "path", "pB0", "pB1", "pZ0", "pZ1", "dB0", "dB1", "dZ0", "dZ1",
  "nB0", "nB1", "nZ0", "nZ1", "pnSrc", "pnTag"];
const P = 21888242871839275222246405745257275088548364400416034343698204186575808495617n;
const isField = (x) => typeof x === "string" && /^(0|[1-9][0-9]{0,76})$/.test(x) && BigInt(x) < P;
const isPoint = (p) => Array.isArray(p) && p.length === 2 && p.every(isField);

export function natCode(s) {
  if (typeof s !== "string" || !/^[A-Z<]{3}$/.test(s)) refuse(400, "issuer: three capital letters expected");
  return s.charCodeAt(0) * 65536 + s.charCodeAt(1) * 256 + s.charCodeAt(2);
}
// Days since 1 January 1900 (as π_doc's `today`).
export const dayNumber = (ms) => Math.floor(ms / 86400000) + 25567;

function rules(env) {
  let r;
  try { r = JSON.parse(env.RULES || "{}"); } catch { throw new Refusal(500, "service not configured: RULES is not valid JSON"); }
  const out = new Map();
  for (const [code, v] of Object.entries(r)) out.set(natCode(code), { path: String(v.path), pnSrc: String(v.pnSrc ?? 0), pnTag: BigInt("0x" + String(v.pnTag ?? "0")).toString() });
  return out;
}
function secrets(env) {
  const s = { oprf: env.OPRF_KEY, credential: env.CREDENTIAL_KEY, revocation: env.REVOCATION_KEY };
  for (const [k, v] of Object.entries(s)) if (typeof v !== "string" || !/^[0-9a-fA-F]{128}$/.test(v.trim())) throw new Refusal(500, `service not configured: secret for ${k} missing or not 64 bytes of hex`);
  return Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v.trim()]));
}

const getCore = (deps) => deps.core;

async function count(db, name, by = 1) {
  await db.prepare("INSERT INTO counters (name, n) VALUES (?1, ?2) ON CONFLICT(name) DO UPDATE SET n = n + ?2").bind(name, by).run();
}
// Counts an enrolment and returns its wave of 1,000 (Decision #86): 1 for the first thousand
// members, 2 for the second, and so on. Shown only to the member, in the app.
async function enrolled(env) {
  await count(env.DB, "enrolments");
  return Math.floor(((await counter(env.DB, "enrolments")) - 1) / 1000) + 1;
}
async function counter(db, name) { return (await db.prepare("SELECT n FROM counters WHERE name = ?1").bind(name).first())?.n ?? 0; }

async function info(env, deps) {
  const pub = getCore(deps).call("public", { secrets: secrets(env) });
  const db = env.DB;
  return { service: "Proof of One pilot enrolment service (TEST)", K: pub.K, A: pub.A, keyLeaf: pub.keyLeaf, epoch: String(env.EPOCH ?? "0"),
    dscRoot: await currentRoot(env, deps), signers: await signerCount(env), docVerifier: env.DOC_VERIFIER || null, minApp: MIN_APP, latestApp: LATEST_APP,
    evaluations: await counter(db, "evaluations"), enrolments: await counter(db, "enrolments"), keySet: keySet(env, pub.keyLeaf) };
}

// Decision #61: the registry's key set as the phone needs it for π_reg, from the public
// variable KEY_SET ({root, leaves}, made by testnet/plan6.js), with this service's key's path.
// null until the key set is published; the phone then waits and tries again later.
export function keySet(env, keyLeaf) {
  if (!env.KEY_SET) return null;
  let ks;
  try { ks = typeof env.KEY_SET === "string" ? JSON.parse(env.KEY_SET) : env.KEY_SET; } catch { return null; }
  const i = (ks.leaves || []).indexOf(keyLeaf);
  if (i < 0 || !ks.paths || !ks.paths[i]) return null;
  return { root: ks.root, siblings: ks.paths[i].siblings, pathIndex: ks.paths[i].pathIndex };
}

async function session(env, deps, body, now) {
  // The interim iPhone path does not know the issuing state before ZKPassport's proofs come
  // back; its session has issuer 0 and is checked against the rules in /zkp/enrol.
  const zkp = body?.via === "zkp";
  const issuer = zkp ? 0 : natCode(body?.issuer);
  const rule = zkp ? null : rules(env).get(issuer);
  if (!zkp && !rule) refuse(403, "documents of this issuing state are not part of the pilot");
  const day = `sessions:${dayNumber(now)}`;
  if ((await counter(env.DB, day)) >= Number(env.DAILY_SESSIONS || 300)) refuse(429, "the pilot's sessions for today are used up; try tomorrow");
  await count(env.DB, day);
  const id = randomHex(16);
  const challenge = (BigInt("0x" + randomHex(31))).toString();
  await env.DB.prepare("DELETE FROM sessions WHERE created < ?1 OR (issuer <> 0 AND created < ?2)")
    .bind(Math.floor(now / 1000) - ZKP_SESSION_SECONDS, Math.floor(now / 1000) - SESSION_SECONDS).run();
  await env.DB.prepare("INSERT INTO sessions (id, created, issuer, challenge) VALUES (?1, ?2, ?3, ?4)").bind(id, Math.floor(now / 1000), issuer, challenge).run();
  const d = new Date(now);
  return { session: id, challenge, rule, today: String(dayNumber(now)), currentYear: String(d.getUTCFullYear()), expiresIn: zkp ? ZKP_SESSION_SECONDS : SESSION_SECONDS };
}

async function liveSession(env, id, now) {
  if (typeof id !== "string" || !/^[0-9a-f]{32}$/.test(id)) refuse(400, "session expected");
  const s = await env.DB.prepare("SELECT * FROM sessions WHERE id = ?1").bind(id).first();
  if (!s || s.created < Math.floor(now / 1000) - lifetime(s)) refuse(410, "session expired; start again");
  return s;
}

async function evaluate(env, deps, body, now) {
  const s = await liveSession(env, body?.session, now);
  if (s.issuer === 0) refuse(409, "this session is for the iPhone path");
  // An app older than v0.19 sends no name key's point (review of v0.19, A7)
  if (isPoint(body.pB) && isPoint(body.dB) && body.nB === undefined) refuse(426, "update the app: this service needs version 0.19 or later", { minApp: MIN_APP });
  if (!isPoint(body.pB) || !isPoint(body.dB) || !isPoint(body.nB)) refuse(400, "blinded points expected (pB, dB, nB)");
  // From app v0.22 the app sends its versionCode; older apps cannot answer polls with 10 slots (Decision #91)
  if (!(Number(body.app) >= MIN_APP)) refuse(426, "update the app: this service needs version 0.22 or later", { minApp: MIN_APP });
  // one evaluation per session (Decision #53): claim the session before answering
  const claim = await env.DB.prepare("UPDATE sessions SET state = 1, pB = ?2, dB = ?3, nB = ?4 WHERE id = ?1 AND state = 0")
    .bind(s.id, JSON.stringify(body.pB), JSON.stringify(body.dB), JSON.stringify(body.nB)).run();
  if (claim.meta.changes !== 1) refuse(409, "this session has already been evaluated; start again");
  let ans, an;
  try {
    ans = getCore(deps).call("evaluate", { secrets: secrets(env), pB: body.pB, dB: body.dB, rand: randomHex(128) });
    // The name key (Decision #83): the core answers two points per call, so the third point is
    // answered by a second call, and only that call's first answer is used.
    an = getCore(deps).call("evaluate", { secrets: secrets(env), pB: body.nB, dB: body.nB, rand: randomHex(128) });
  }
  catch (e) { if (e instanceof Refusal) throw e; refuse(400, `refused: ${e.message}`); }
  const out = { ...ans, nZ: an.pZ, nC: an.pC, nS: an.pS };
  await env.DB.prepare("UPDATE sessions SET pZ = ?2, dZ = ?3, nZ = ?4 WHERE id = ?1").bind(s.id, JSON.stringify(out.pZ), JSON.stringify(out.dZ), JSON.stringify(out.nZ)).run();
  await count(env.DB, "evaluations", 3);
  return out;
}

async function enrol(env, deps, body, now) {
  const s = await liveSession(env, body?.session, now);
  if (s.issuer === 0) refuse(409, "this session is for the iPhone path");
  if (s.state !== 1) refuse(409, s.state === 0 ? "evaluate first" : "this session has already been used; start again");
  const ps = body.publicSignals;
  if (!Array.isArray(ps) || ps.length !== SIGNALS.length || !ps.every(isField)) refuse(400, `${SIGNALS.length} public signals expected`);
  const v = Object.fromEntries(SIGNALS.map((n, i) => [n, ps[i]]));
  if (!s.nB || !s.nZ) refuse(410, "this session was started before the name key; start again"); // review of v0.19, A7
  const pB = JSON.parse(s.pB), dB = JSON.parse(s.dB), pZ = JSON.parse(s.pZ), dZ = JSON.parse(s.dZ), nB = JSON.parse(s.nB), nZ = JSON.parse(s.nZ);
  const same = [[v.challenge, s.challenge], [v.pB0, pB[0]], [v.pB1, pB[1]], [v.dB0, dB[0]], [v.dB1, dB[1]], [v.pZ0, pZ[0]], [v.pZ1, pZ[1]], [v.dZ0, dZ[0]], [v.dZ1, dZ[1]],
    [v.nB0, nB[0]], [v.nB1, nB[1]], [v.nZ0, nZ[0]], [v.nZ1, nZ[1]], [v.issuer, String(s.issuer)]];
  if (!same.every(([a, b]) => a === b)) refuse(403, "the proof is not for this session");
  if (Math.abs(Number(v.today) - dayNumber(now)) > 1) refuse(403, "the proof's date is not today");
  if (v.currentYear !== String(new Date((Number(v.today) - 25567) * 86400000).getUTCFullYear())) refuse(403, "the proof's year is not the year of its date");
  const extra = String(env.DSC_ROOTS || "").split(",").map((x) => x.trim()).filter(Boolean);
  const rootKnown = extra.includes(v.dscRoot) || (await env.DB.prepare("SELECT 1 AS ok FROM roots WHERE root = ?1").bind(v.dscRoot).first());
  if (!rootKnown) refuse(403, "the document's signer is not in the tree of checked signers");
  const rule = rules(env).get(Number(v.issuer));
  if (!rule || v.path !== rule.path || v.pnSrc !== rule.pnSrc || v.pnTag !== rule.pnTag) refuse(403, "the proof does not follow the issuing state's rule");
  // one attempt per session
  const claim = await env.DB.prepare("UPDATE sessions SET state = 2 WHERE id = ?1 AND state = 1").bind(s.id).run();
  if (claim.meta.changes !== 1) refuse(409, "this session has already been used; start again");
  // π_doc is checked here, with its verifying key (review of v0.19, A1): its public signals,
  // among them the three keyed fingerprints, are no longer sent to outside RPC providers.
  let verified = false;
  try { verified = getCore(deps).call("verifyGroth16", { vk: deps.docVkey, proof: body.proof, publicSignals: ps }) === true; }
  catch (e) { verified = false; }
  if (!verified) refuse(403, "the enrolment proof does not verify");
  // the credential first (pure), then the reservation, which is the commitment point
  const cred = getCore(deps).call("sign", { secrets: secrets(env), fp: v.personKey, attrs: [v.birthDay, v.sexCode, v.natCode, v.expMonth, "0", "0", "0", "0", "0"], // notBefore 0: the pilot issues first identities only (Decision #62)
    cm: v.cm, epoch: String(env.EPOCH ?? "0"), generation: "0", rand: randomHex(64) });
  // Matching order (Decision #83): the document key, always; the person key whenever both sides
  // have one (UNIQUE); the name key only against members without a person key, since two
  // different person keys are two different people even with the same name and birth date.
  // The known person and the known document are looked up first (review of v0.19, A3), so that
  // a restore is never refused for a namesake and a known document is reported as such.
  const known = async () => {
    const p = await env.DB.prepare("SELECT backup, backup2 FROM members WHERE fp = ?1").bind(v.personKey).first();
    if (p) {
      // A member enrolled before Decision #83 gets the name key just proven (review of v0.19, A2).
      await env.DB.prepare("UPDATE members SET fn = ?2 WHERE fp = ?1 AND fn IS NULL").bind(v.personKey, v.nameKey).run();
      // the restoring phone may add the second lock (Decision #85) in this session
      await env.DB.prepare("UPDATE sessions SET fp = ?2 WHERE id = ?1").bind(s.id, v.personKey).run();
      await count(env.DB, "refused:known-person");
      refuse(409, "this person is already enrolled", { alreadyEnrolled: true, backup: p.backup || null, backup2: p.backup2 || null });
    }
    const d = await env.DB.prepare("SELECT fp, backup2 FROM members WHERE fd = ?1").bind(v.documentKey).first();
    // A member of the interim iPhone path restores on Android with the second lock (Decision #85).
    if (d && d.fp === null) { await count(env.DB, "refused:known-document"); refuse(409, "this passport is already enrolled", { alreadyEnrolled: true, backup: null, backup2: d.backup2 || null }); }
    if (d) refuse(409, "this document is already enrolled");
  };
  await known();
  // Then one guarded statement, so that two enrolments cannot both pass (Decision #43, point 2).
  let ins;
  try {
    ins = await env.DB.prepare("INSERT INTO members (fp, fd, fn, issuer, path, created) SELECT ?1, ?2, ?3, ?4, ?5, ?6 " +
      "WHERE NOT EXISTS (SELECT 1 FROM members WHERE fn = ?3 AND fp IS NULL)")
      .bind(v.personKey, v.documentKey, v.nameKey, Number(v.issuer), Number(v.path), Math.floor(now / 1000)).run();
  } catch (e) {
    const m = String(e.message || e);
    if (!m.includes("UNIQUE")) throw e;
    // A concurrent enrolment of the same person or document won the race: answered as above
    // (Decision #59: the same person gets the member's encrypted backup, if one was kept).
    await known();
    refuse(409, "this document is already enrolled");
  }
  if (ins.meta.changes !== 1) {
    await count(env.DB, "refused:same-name");
    refuse(409, "a person with the same name, birth date, sex and nationality is already enrolled; if this is not you, contact the coordinator", { sameName: true });
  }
  await env.DB.prepare("UPDATE sessions SET fp = ?2 WHERE id = ?1").bind(s.id, v.personKey).run();
  return { credential: { rn: cred.rn, link: "0", epoch: String(env.EPOCH ?? "0"), A: cred.A, R8: cred.R8, S: cred.S }, msg: cred.msg, wave: await enrolled(env) };
}

// ---- the interim iPhone path (Decisions #81–#84; docs/specs/two-enrolment-paths-v0.1.md §4)

// What ZKPassport's proofs are bound to: the member's commitment and the session's challenge,
// so that a proof cannot be replayed for another member or session (§4.1, step 3). The page
// computes the same value and passes it to ZKPassport as `custom_data`.
// The hash of an iPhone member's commitment, kept in its row so that an enrolment whose backup
// was never stored can be finished with the same commitment (review of v0.22, H1). The commitment
// hides the identity (cm = Poseidon(4, idc, salt, ρ)) and is never published.
export async function commitmentHash(cm) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`PoO-zkp-cm-v1:${cm}`));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function zkpBinding(cm, challenge) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`PoO-zkp-bind-v1:${cm}:${challenge}`));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// The values the Android path hashes, from the same MRZ characters (fingerprint.js `fields`,
// document.js `expected`): issuer, nationality, name (two parts: 31 + 8 bytes), document number,
// birth day (days since 1900; a two-digit year above this year's is in the 1900s), sex, expiry.
const bytesBig = (s) => BigInt("0x" + [...s].map((c) => c.charCodeAt(0).toString(16).padStart(2, "0")).join(""));
const code3 = (s) => BigInt(s.charCodeAt(0) * 65536 + s.charCodeAt(1) * 256 + s.charCodeAt(2));
const dayOf = (y, m, d) => Math.round((Date.UTC(y, m - 1, d) - Date.UTC(1900, 0, 1)) / 86400000);
export function mrzValues(mrz, currentYear) {
  const ok = (k, re) => { if (typeof mrz?.[k] !== "string" || !re.test(mrz[k])) refuse(502, `the verifier returned a bad field: ${k}`); };
  ok("issuer", /^[A-Z<]{3}$/); ok("nationality", /^[A-Z<]{3}$/); ok("name", /^[A-Z0-9<]{39}$/); ok("documentNumber", /^[A-Z0-9<]{9}$/);
  ok("birth", /^\d{6}$/); ok("sex", /^[MF<X]$/); ok("expiry", /^\d{6}$/);
  const yy = +mrz.birth.slice(0, 2), by = yy > currentYear % 100 ? 1900 + yy : 2000 + yy;
  const ey = 2000 + +mrz.expiry.slice(0, 2), em = +mrz.expiry.slice(2, 4);
  return {
    issuer: code3(mrz.issuer), natCode: code3(mrz.nationality),
    name0: bytesBig(mrz.name.slice(0, 31)), name1: bytesBig(mrz.name.slice(31, 39)),
    docNumber: bytesBig(mrz.documentNumber),
    birthDay: BigInt(dayOf(by, +mrz.birth.slice(2, 4), +mrz.birth.slice(4, 6))),
    sexCode: mrz.sex === "M" ? 1n : mrz.sex === "F" ? 2n : 0n,
    expMonth: BigInt(ey * 12 + em),
  };
}

async function askVerifier(env, deps, payload) {
  if (!env.ZKP_VERIFIER_URL || !env.VERIFIER_KEY) refuse(503, "the iPhone path is not configured");
  const f = deps.fetch || fetch;
  let r, out;
  try {
    r = await f(env.ZKP_VERIFIER_URL, { method: "POST", headers: { "content-type": "application/json", "x-verifier-key": env.VERIFIER_KEY },
      body: JSON.stringify(payload), signal: AbortSignal.timeout(60000) });
    out = await r.json();
  } catch { refuse(502, "the passport check could not be reached; try again"); }
  if (r.status === 401 || r.status >= 500) refuse(502, "the passport check failed; try again");
  if (r.status !== 200 || out?.verified !== true) refuse(403, `the passport check refused: ${out?.error || "not verified"}`);
  return out;
}

async function zkpEnrol(env, deps, body, now) {
  const s = await liveSession(env, body?.session, now);
  if (s.issuer !== 0) refuse(409, "this session is for the Android app");
  if (!isField(body?.cm) || body.cm === "0") refuse(400, "commitment expected");
  if (!Array.isArray(body.proofs) || body.result === null || typeof body.result !== "object") refuse(400, "proofs and result expected");
  // one attempt per session, claimed before the proofs are checked
  // state 0 → 2; a session put back once after a check that could not be made is state 3 → 2
  const claim = await env.DB.prepare("UPDATE sessions SET state = 2 WHERE id = ?1 AND state IN (0, 3)").bind(s.id).run();
  if (claim.meta.changes !== 1) refuse(409, "this session has already been used; start again");
  const customData = await zkpBinding(body.cm, s.challenge);
  let checked;
  try { checked = await askVerifier(env, deps, { proofs: body.proofs, result: body.result, customData }); }
  catch (e) {
    // The check could not be made (502): nothing was learned or stored, so the session may be
    // tried again with the same proofs, which are bound to this session (review of v0.22, M1).
    // Only once per session, so that a failing verifier cannot turn one session into many calls (fixes review, N1).
    if (e instanceof Refusal && e.status === 502 && s.state === 0) await env.DB.prepare("UPDATE sessions SET state = 3 WHERE id = ?1 AND state = 2 AND fp IS NULL").bind(s.id).run();
    throw e;
  }
  const f = mrzValues(checked.mrz, new Date(now).getUTCFullYear());
  const rule = rules(env).get(Number(f.issuer));
  if (!rule) refuse(403, "documents of this issuing state are not part of the pilot");
  // Pilot limit: on a name-path issuer the person key would be the name key; not yet built.
  if (rule.path !== "1") refuse(403, "the iPhone path does not yet take documents of this issuing state");
  const core = getCore(deps), sec = secrets(env);
  const fd = core.call("fingerprint", { secrets: sec, tag: "3", values: [f.issuer, f.docNumber, 0n, 0n, 0n].map(String) });
  const fn = core.call("fingerprint", { secrets: sec, tag: "2", values: [f.natCode, f.name0, f.name1, f.birthDay, f.sexCode].map(String) });
  // The member number and the backup key of an iPhone member come from the document key's
  // OPRF value, which this service computes (§4.2a; stated in consent v0.8).
  const seeds = { numberSeed: fd.numberSeed, backupSeed: fd.backupSeed };
  // Matching order (Decision #83), the iPhone side: no person key here, so the document key,
  // then the name key against every member (review of v0.19, A4).
  const known = async () => {
    const d = await env.DB.prepare("SELECT fp, backup2 FROM members WHERE fd = ?1").bind(fd.F).first();
    // The same passport, enrolled on either path, restores with the second lock (Decision #85).
    if (d && d.backup2) { await count(env.DB, "refused:known-document"); refuse(409, "this passport is already enrolled", { alreadyEnrolled: true, backup2: d.backup2, ...seeds }); }
    // An Android member from before Decision #85 has no second lock until it restores once on Android.
    if (d && d.fp !== null) refuse(409, "this passport is enrolled with the Android app; open it there once with the latest version, then it can be restored here too", { enrolledOnAndroid: true });
    // A membership whose backup was never stored, asked with another commitment (review of v0.22,
    // H1): this page no longer has the secrets it was made with, so the coordinator decides.
    if (d) { await count(env.DB, "refused:no-backup"); refuse(409, "this passport is already enrolled, but its backup was never stored; contact the coordinator", { alreadyEnrolled: true, backup2: null, orphan: true }); }
    if (await env.DB.prepare("SELECT 1 AS ok FROM members WHERE fn = ?1").bind(fn.F).first()) {
      await count(env.DB, "refused:same-name");
      refuse(409, "a person with the same name, birth date, sex and nationality is already enrolled; if this is not you, contact the coordinator", { sameName: true });
    }
  };
  const sign = () => core.call("sign", { secrets: sec, fp: fd.F, attrs: [f.birthDay, f.sexCode, f.natCode, f.expMonth, 0n, 0n, 0n, 0n, 0n].map(String),
    cm: body.cm, epoch: String(env.EPOCH ?? "0"), generation: "0", rand: randomHex(64) });
  const answer = async (cred, extra) => ({ credential: { rn: cred.rn, link: "0", epoch: String(env.EPOCH ?? "0"), A: cred.A, R8: cred.R8, S: cred.S }, msg: cred.msg,
    attrs: [f.birthDay, f.sexCode, f.natCode, f.expMonth].map(String), ...seeds, wave: await enrolled(env), ...extra });
  // Finishing an enrolment whose backup was never stored (review of v0.22, H1, completed after
  // the wave's start was delayed). The row keeps a hash of the commitment it was made for. The
  // same passport with the SAME commitment may finish: a new credential for the same commitment
  // has the same ρ, hence the same registration tag cn = Poseidon(3, ρ), and the registry takes
  // each cn once (Registries.sol, credentialUsed), so this cannot make a second identity. A
  // different commitment is still refused (orphan), as before.
  const cmh = await commitmentHash(body.cm);
  const half = await env.DB.prepare("SELECT fp, backup2, cmh FROM members WHERE fd = ?1").bind(fd.F).first();
  if (half && half.fp === null && !half.backup2 && half.cmh && half.cmh === cmh) {
    const cred = sign();
    await env.DB.prepare("UPDATE sessions SET fp = ?2 WHERE id = ?1").bind(s.id, fd.F).run();
    await count(env.DB, "enrolments:zkp-finished");
    return answer(cred, { resumed: true });
  }
  await known();
  const cred = sign();
  let ins;
  try {
    ins = await env.DB.prepare("INSERT INTO members (fp, fd, fn, issuer, path, created, cmh) SELECT NULL, ?1, ?2, ?3, ?4, ?5, ?6 " +
      "WHERE NOT EXISTS (SELECT 1 FROM members WHERE fn = ?2)")
      .bind(fd.F, fn.F, Number(f.issuer), Number(rule.path), Math.floor(now / 1000), cmh).run();
  } catch (e) {
    if (!String(e.message || e).includes("UNIQUE")) throw e;
    await known();
    // the same commitment with another passport (H1 completed, review M2): one commitment, one row
    if (await env.DB.prepare("SELECT 1 AS ok FROM members WHERE cmh = ?1").bind(cmh).first())
      refuse(409, "this membership was made with another passport; finish it with that passport", { otherPassport: true });
    refuse(409, "this passport is already enrolled");
  }
  if (ins.meta.changes !== 1) { await known(); refuse(409, "this passport could not be enrolled; start again"); }
  await env.DB.prepare("UPDATE sessions SET fp = ?2 WHERE id = ?1").bind(s.id, fd.F).run();
  await count(env.DB, "enrolments:zkp");
  return answer(cred, {});
}

// Decision #59: right after enrolment, in the same session, the phone stores the member's
// encrypted backup (it holds the credential, so it can only be made after /enrol). Once.
async function backup(env, deps, body, now) {
  const s = await liveSession(env, body?.session, now);
  if (s.state !== 2 || !s.fp) refuse(409, "enrol first");
  const locks = [["backup", body?.backup], ["backup2", body?.backup2]].filter(([, b]) => b !== undefined);
  if (locks.length === 0 || !locks.every(([, b]) => isBackup(b))) refuse(400, "backup or backup2 expected (v1., base64, at most 12,000 characters)");
  // The session's key is the person key on Android, the document key on the iPhone path. Each lock
  // is kept once; a restore may add a lock that is missing (Decision #85), never replace one.
  const m = await env.DB.prepare("SELECT fp, backup, backup2 FROM members WHERE fp = ?1 OR (fp IS NULL AND fd = ?1)").bind(s.fp).first();
  if (!m) refuse(409, "enrol first");
  if (body.backup !== undefined && m.fp === null) refuse(400, "the first lock needs the person key (Android)");
  const stored = [];
  for (const [col, b] of locks) {
    // once the second lock is kept, the commitment's hash is no longer needed (H1 completed, review L1)
    const clear = col === "backup2" ? ", cmh = NULL" : "";
    const r = await env.DB.prepare(`UPDATE members SET ${col} = ?2${clear} WHERE (fp = ?1 OR (fp IS NULL AND fd = ?1)) AND ${col} IS NULL`).bind(s.fp, b).run();
    if (r.meta.changes === 1) stored.push(col);
  }
  if (stored.length === 0) refuse(409, "a backup is already kept for this member");
  return { stored: true, locks: stored };
}

// ---- the tree of checked signers (design §5)
async function leaves(env) {
  return (await env.DB.prepare("SELECT leaf FROM signers ORDER BY idx").all()).results.map((r) => r.leaf);
}
async function signerCount(env) { return (await env.DB.prepare("SELECT count(*) AS n FROM signers").first()).n; }
async function currentRoot(env, deps) { return getCore(deps).call("tree", { leaves: await leaves(env), depth: DEPTH }).root; }

async function signer(env, deps, body, now) {
  const suite = Number(body?.suite);
  if (suite !== 1 && suite !== 2) refuse(400, "suite 1 or 2 expected");
  if (typeof body?.dsc !== "string" || body.dsc.length > 8000) refuse(400, "the certificate (base64) expected");
  let der;
  try { der = fromBase64(body.dsc); } catch { refuse(400, "the certificate (base64) expected"); }
  let s;
  try { s = await checkSigner(getCore(deps), env, der, suite, now); } catch (e) { refuse(403, e.message); }
  const known = await env.DB.prepare("SELECT idx FROM signers WHERE leaf = ?1").bind(s.leaf).first();
  if (known) return { leaf: s.leaf, index: known.idx, root: await currentRoot(env, deps), added: false };
  const day = `signers:${dayNumber(now)}`;
  if ((await counter(env.DB, day)) >= SIGNERS_PER_DAY) refuse(429, "too many new signers today; try tomorrow");
  await count(env.DB, day);
  const idx = await signerCount(env);
  try {
    await env.DB.prepare("INSERT INTO signers (idx, leaf, suite, dsc, csca, created) VALUES (?1, ?2, ?3, ?4, ?5, ?6)")
      .bind(idx, s.leaf, suite, s.dsc, s.csca, Math.floor(now / 1000)).run();
  } catch { refuse(409, "the tree changed meanwhile; send the certificate again"); }
  const root = await currentRoot(env, deps);
  await env.DB.prepare("INSERT OR IGNORE INTO roots (root, size, created) VALUES (?1, ?2, ?3)").bind(root, idx + 1, Math.floor(now / 1000)).run();
  return { leaf: s.leaf, index: idx, root, added: true };
}

async function signerPath(env, deps, url) {
  const leaf = url.searchParams.get("leaf");
  if (!isField(leaf || "")) refuse(400, "leaf expected");
  const all = await leaves(env);
  const index = all.indexOf(leaf);
  if (index < 0) refuse(404, "this signer is not in the tree; send its certificate to /signer");
  const t = getCore(deps).call("tree", { leaves: all, depth: DEPTH, index });
  return { leaf, index, root: t.root, siblings: t.siblings, pathIndex: t.pathIndex };
}

async function signerList(env, deps) {
  const rows = (await env.DB.prepare("SELECT idx, leaf, suite, dsc, csca, created FROM signers ORDER BY idx").all()).results;
  return { depth: DEPTH, root: await currentRoot(env, deps), signers: rows };
}

export async function handle(request, env, deps = {}) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  const now = deps.now ? deps.now() : Date.now();
  const url = new URL(request.url), path = url.pathname;
  try {
    if (request.method === "GET" && path === "/info") return reply(200, await info(env, deps));
    if (request.method === "GET" && path === "/path") return reply(200, await signerPath(env, deps, url));
    if (request.method === "GET" && path === "/signers") return reply(200, await signerList(env, deps));
    if (request.method !== "POST") return reply(404, { error: "not found" });
    let body;
    try { body = await request.json(); } catch { refuse(400, "JSON expected"); }
    if (path === "/session") return reply(200, await session(env, deps, body, now));
    if (path === "/evaluate") return reply(200, await evaluate(env, deps, body, now));
    if (path === "/enrol") return reply(200, await enrol(env, deps, body, now));
    if (path === "/signer") return reply(200, await signer(env, deps, body, now));
    if (path === "/backup") return reply(200, await backup(env, deps, body, now));
    if (path === "/zkp/enrol") return reply(200, await zkpEnrol(env, deps, body, now));
    return reply(404, { error: "not found" });
  } catch (e) {
    if (e instanceof Refusal) return reply(e.status, { error: e.message, ...e.extra });
    return reply(500, { error: "internal error" });
  }
}
