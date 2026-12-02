// SPDX-License-Identifier: Apache-2.0
// π_doc's verifier contract (DocVerifier, generated from the TEST-ONLY suite-2 key by
// ../enrol-service/scripts/gen-doc-verifier.cjs) with a real proof of a SYNTHETIC passport,
// called by eth_call. Since v0.19.1 (review of v0.19, A1) the enrolment service checks π_doc in
// its own core with the same key; this contract stays a public reference.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const ganache = require("ganache");
const { ethers } = require("ethers");

const art = (n) => JSON.parse(fs.readFileSync(path.join(__dirname, "..", "build", n + ".json"), "utf8"));
const ex = require("../../enrol-service/keys/doc_s2_proof_example.json");

// verifyProof(uint256[2],uint256[2][2],uint256[2],uint256[29]); snarkjs gives G2 as [c0, c1],
// the precompile takes [c1, c0]
function verifyCalldata(proof, signals) {
  const { pi_a: a, pi_b: b, pi_c: c } = proof;
  const words = [a[0], a[1], b[0][1], b[0][0], b[1][1], b[1][0], c[0], c[1], ...signals];
  return "0x54b8a146" + words.map((w) => BigInt(w).toString(16).padStart(64, "0")).join("");
}

test("DocVerifier accepts the synthetic π_doc and refuses changed signals or proofs", async () => {
  const provider = new ethers.BrowserProvider(ganache.provider({ logging: { quiet: true } }));
  const signer = await provider.getSigner();
  const a = art("DocVerifier");
  const c = await new ethers.ContractFactory(a.abi, a.bytecode, signer).deploy();
  await c.waitForDeployment();
  const to = await c.getAddress();
  const ask = async (proof, signals) => BigInt(await provider.call({ to, data: verifyCalldata(proof, signals) }));
  assert.equal(await ask(ex.proof, ex.publicSignals), 1n);
  for (const i of [5, 6, 8, 13, 15, 23, 26, 28]) { // person key, document key, name key, challenge, pB0, nB0, nZ1, pnTag
    const s = [...ex.publicSignals];
    s[i] = (BigInt(s[i]) + 1n).toString();
    assert.equal(await ask(ex.proof, s), 0n, `signal ${i}`);
  }
  const bad = JSON.parse(JSON.stringify(ex.proof));
  bad.pi_c = ex.proof.pi_a;
  assert.equal(await ask(bad, ex.publicSignals), 0n);
  const gas = await provider.estimateGas({ to, data: verifyCalldata(ex.proof, ex.publicSignals) });
  console.log(`# verifyProof: ${gas} gas (free by eth_call)`);
});
