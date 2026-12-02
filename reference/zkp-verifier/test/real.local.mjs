// SPDX-License-Identifier: Apache-2.0
// Checks a real captured proof set (reference/iphone-zkpassport-test/capture.html) with the
// built function file itself (api/verify.js), and that a changed query or scope is refused.
// Not run in CI; the proof file is never published. Run as Vercel runs Node:
//   node --no-experimental-require-module test/real.local.mjs <capture.json>
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const { ZKPassport, lib } = createRequire(import.meta.url)("../api/verify.js").forTests;
const { verifyEnrolment } = await lib;
const cap = JSON.parse(readFileSync(process.argv[2], "utf8"));
const zk = new ZKPassport(cap.domain);
const base = { zk, scope: cap.scope, now: Date.now, writingDirectory: process.env.WD };
const quiet = console.log; const say = (...a) => quiet(...a);
console.log = console.info = console.warn = () => {};
const t0 = Date.now();
const r1 = await verifyEnrolment({ proofs: cap.proofs, result: cap.result }, { ...base, query: cap.query }).then((r) => r.verified, (e) => e.message);
say("as captured:", r1, `${Date.now() - t0} ms`);
say("query changed:", await verifyEnrolment({ proofs: cap.proofs, result: cap.result }, { ...base, query: { ...cap.query, age: { gte: 21 } } }).then((r) => r.verified, (e) => e.message));
say("other scope:", await verifyEnrolment({ proofs: cap.proofs, result: cap.result }, { ...base, scope: cap.scope + "-x", query: cap.query }).then((r) => r.verified, (e) => e.message));
