// SPDX-License-Identifier: Apache-2.0
// Proof of One — deployment 8: polls with 2 to 10 options (Decision #91).
//
// Every ballot now has 10 slots and a poll declares how many it uses (numOptions, 2 to 10),
// bound into pollHash (docs/specs/up-to-ten-options-v0.1.md). New on the test network:
//   1. Poseidon(4)          pollHash = Poseidon(7, h1, h2, numOptions)
//   2. Groth16Verifier      π_vote with 10 slots (43 public inputs)
//   3. BallotBatchVerifier  the same key, batched
//   4. RecoveryVerifier     π_recover with 10 slots (44 public inputs)
//   5. TallyVerifier        π_tally for five slots from slot j0 (46 public inputs)
//   6. ProofOfOnePolls      the contract of Decision #91
// The keys are the reproducible TEST-ONLY keys of ballot-circuit/scripts/setup-test.sh and
// tally-circuit/scripts/setup-test.sh. The IdentityRegistry and RevocationRegistry of
// deployment 6 are reused, so every registered membership stays valid. The polls of the
// wave are created by a later plan, once their texts are chosen.
//
// Usage: node plan12.js web/plan11.json <startNonce> > web/plan12.json
"use strict";
const fs = require("fs");
const path = require("path");
const { ethers } = require("../contracts/node_modules/ethers");
const { poseidonContract } = require("../contracts/node_modules/circomlibjs");

const ROOT = path.join(__dirname, "..");
const art = (n) => JSON.parse(fs.readFileSync(path.join(ROOT, "contracts", "build", n + ".json"), "utf8"));

const prev = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const startNonce = Number(process.argv[3]);
if (!Number.isInteger(startNonce) || startNonce < 0) throw new Error("give the deployer's current nonce");
const deployer = ethers.getAddress(prev.deployer);
const c = prev.contracts;
const coder = ethers.AbiCoder.defaultAbiCoder();
let nonce = startNonce;
const txs = [];
const at = () => ethers.getCreateAddress({ from: deployer, nonce: nonce++ });
const deploy = (name, label, data) => { const address = at(); txs.push({ step: txs.length + 1, kind: "deploy", name: label, expectedAddress: address, data, check: { type: "code" } }); return address; };

const p4 = deploy("Poseidon(4)", "Poseidon(4), for pollHash with the number of options", poseidonContract.createCode(4));
const bv = deploy("Groth16Verifier", "Groth16Verifier (π_vote, 10 slots; TEST-ONLY key)", art("Groth16Verifier").bytecode);
const bbv = deploy("BallotBatchVerifier", "BallotBatchVerifier (π_vote, 10 slots, batched)", art("BallotBatchVerifier").bytecode);
const rv = deploy("RecoveryVerifier", "RecoveryVerifier (π_recover, 10 slots; TEST-ONLY key)", art("RecoveryVerifier").bytecode);
const tv = deploy("TallyVerifier", "TallyVerifier (π_tally, five slots from j0; TEST-ONLY key)", art("TallyVerifier").bytecode);
const PP = art("ProofOfOnePolls");
const polls = deploy("ProofOfOnePolls", "ProofOfOnePolls (Decision #91: 2 to 10 options; registries of deployment 6)",
  ethers.concat([PP.bytecode, coder.encode(["address", "address", "address", "address", "address", "address", "address", "address", "address"],
    [bv, bbv, c.IdentityRegistry, c.RevocationRegistry, c["Poseidon(3)"], c["Poseidon(5)"], p4, tv, rv])]));

const old = (k) => ({ [k + "D6"]: c[k] });
const plan = {
  title: "Proof of One — deployment 8: polls with 2 to 10 options (Decision #91)",
  warning: "TEST-ONLY trusted setups (reproducible). Not audited. The test wallet never holds real funds.",
  chainId: prev.chainId, deployer, startNonce,
  contracts: { ...c, ...old("ProofOfOnePolls"), ...old("Groth16Verifier"), ...old("BallotBatchVerifier"), ...old("RecoveryVerifier"), ...old("TallyVerifier"),
    "Poseidon(4)": p4, Groth16Verifier: bv, BallotBatchVerifier: bbv, RecoveryVerifier: rv, TallyVerifier: tv, ProofOfOnePolls: polls },
  keySet: prev.keySet,
  abi: { ProofOfOnePolls: PP.abi, IdentityRegistry: prev.abi && prev.abi.IdentityRegistry, RevocationRegistry: prev.abi && prev.abi.RevocationRegistry },
  txs,
};
process.stdout.write(JSON.stringify(plan, null, 2) + "\n");
