// SPDX-License-Identifier: Apache-2.0
// POST /api/verify, called only by the enrolment service, with the header x-verifier-key.
// Environment: VERIFIER_KEY (shared with the enrolment service, at least 32 characters),
// ZKP_DOMAIN and ZKP_SCOPE (the page's domain and the pilot's scope).
// Nothing in the request is written or logged. TEST ONLY.
process.env.HOME = "/tmp";               // the prover's reference string is cached here
process.env.CRS_PATH = "/tmp/.bb-crs";
import { createRequire } from "node:module";
import { verifyEnrolment, sameKey, Refusal } from "../src/verify.js";

const { ZKPassport } = createRequire(import.meta.url)("@zkpassport/sdk");
let zk;

export const config = { maxDuration: 60 };

export default async function handler(req, res) {
  res.setHeader("cache-control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  if (!sameKey(req.headers["x-verifier-key"], process.env.VERIFIER_KEY)) return res.status(401).json({ error: "not allowed" });
  const quiet = { log: console.log, info: console.info, debug: console.debug, warn: console.warn };
  console.log = console.info = console.debug = console.warn = () => {};   // the SDK may print what it checks
  try {
    zk ??= new ZKPassport(process.env.ZKP_DOMAIN);
    const out = await verifyEnrolment(req.body, { zk, scope: process.env.ZKP_SCOPE, now: Date.now, writingDirectory: "/tmp" });
    return res.status(200).json(out);
  } catch (e) {
    if (e instanceof Refusal) return res.status(e.status).json({ error: e.message });
    return res.status(500).json({ error: "verifier error" });
  } finally {
    Object.assign(console, quiet);
  }
}
