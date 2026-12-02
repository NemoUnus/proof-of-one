// SPDX-License-Identifier: Apache-2.0
// Checks a real captured proof set (reference/iphone-zkpassport-test/capture.html) with the
// verifier, and that a changed query is refused. Not run in CI; the proof file is never published.
// Usage: node test/real.local.mjs <capture.json>
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { verifyEnrolment } from "../src/verify.js";
const { ZKPassport } = createRequire(import.meta.url)("@zkpassport/sdk");
const cap = JSON.parse(readFileSync(process.argv[2], "utf8"));
const zk = new ZKPassport(cap.domain);
const base = { zk, scope: cap.scope, now: Date.now, writingDirectory: process.env.WD };
const t0 = Date.now();
console.log("as captured:", await verifyEnrolment({ proofs: cap.proofs, result: cap.result }, { ...base, query: cap.query }).then((r) => r.verified, (e) => e.message), `${Date.now() - t0} ms`);
const changed = { ...cap.query, age: { gte: 21 } };
console.log("query changed:", await verifyEnrolment({ proofs: cap.proofs, result: cap.result }, { ...base, query: changed }).then((r) => r.verified, (e) => e.message));
console.log("other scope:", await verifyEnrolment({ proofs: cap.proofs, result: cap.result }, { ...base, scope: cap.scope + "-x", query: cap.query }).then((r) => r.verified, (e) => e.message));
