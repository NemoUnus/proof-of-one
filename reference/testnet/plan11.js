// SPDX-License-Identifier: Apache-2.0
// Proof of One — deployment 7: π_doc's verifier with the name key (Decision #83).
// One step: deploy DocVerifier (reference/contracts/src/DocVerifier.sol), generated from the
// verifying key of the TEST-ONLY suite-2 proving key that app v0.19 uses
// (reference/enrol-service/keys/doc_s2_vkey.json, 29 public signals; the Android workflow
// checks that the app's key gives exactly this one). As before, the enrolment service only
// calls it with eth_call. The other contracts of deployment 6 are unchanged and kept in the
// plan; the earlier DocVerifier is kept as DocVerifierV1.
//
// Usage: node plan11.js web/plan10.json <startNonce> > web/plan11.json
"use strict";
const fs = require("fs");
const path = require("path");
const { ethers } = require("../contracts/node_modules/ethers");

const ROOT = path.join(__dirname, "..");
const art = (n) => JSON.parse(fs.readFileSync(path.join(ROOT, "contracts", "build", n + ".json"), "utf8"));

const prev = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const startNonce = Number(process.argv[3]);
if (!Number.isInteger(startNonce) || startNonce < 0) throw new Error("give the deployer's current nonce");
const deployer = ethers.getAddress(prev.deployer);
const a = art("DocVerifier");
const vk = fs.readFileSync(path.join(ROOT, "enrol-service", "keys", "doc_s2_vkey.json"));
const address = ethers.getCreateAddress({ from: deployer, nonce: startNonce });
const plan = {
  title: "Proof of One — deployment 7: π_doc's verifier with the name key (Decision #83)",
  warning: "TEST-ONLY trusted setup (reproducible). Not audited. The test wallet never holds real funds.",
  chainId: prev.chainId, deployer, startNonce, pollId: prev.pollId,
  contracts: { ...prev.contracts, DocVerifierV1: prev.contracts.DocVerifier, DocVerifier: address },
  docVerifierKey: { file: "reference/enrol-service/keys/doc_s2_vkey.json", sha256: require("crypto").createHash("sha256").update(vk).digest("hex") },
  abi: { ...prev.abi, DocVerifier: a.abi },
  txs: [{ step: 1, kind: "deploy", name: "DocVerifier (π_doc, suite 2, with the name key; TEST-ONLY key of app v0.19)", expectedAddress: address, data: a.bytecode, check: { type: "code" } }],
};
process.stdout.write(JSON.stringify(plan, null, 2) + "\n");
