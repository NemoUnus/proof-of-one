// SPDX-License-Identifier: Apache-2.0
// What the PollAnswers contract does before accepting a ballot: rebuild the public
// inputs from the poll's own parameters, verify π_vote, then record the ballot.
"use strict";
const B = require("./ballot");

function createVerifiedPoll(P, { pollId, k = B.K, numOptions, PK, policy, idRoot, revRoot, openTime = 0n, eligible, vkey, maxRevotes = 10 }) {
  B.checkOptions(numOptions);
  if (!P.curve.isValidPoint(PK)) throw new Error("invalid tally key");
  const ledger = P.createLedger({ pollId, k, eligible, maxRevotes });
  async function submit({ nf, C, ctxHash, proof }) {
    if (C.length !== k) throw new Error("wrong ballot length");
    for (const { A, B: Bp } of C) if (!P.curve.isValidPoint(A) || !P.curve.isValidPoint(Bp)) throw new Error("invalid point");
    // slots from numOptions on must be the identity point; the proof enforces it as well (Decision #91)
    for (let j = numOptions; j < k; j++) if (!P.curve.eq(C[j].A, P.curve.O) || !P.curve.eq(C[j].B, P.curve.O)) throw new Error("slot outside the poll is not empty");
    const signals = B.publicSignals(P, { idRoot, revRoot, pollId, nf, PK, policy, ctxHash, openTime, numOptions, C });
    if (!(await B.verify(vkey, signals, proof))) throw new Error("ballot proof rejected");
    ledger.vote(nf, C);
  }
  return { ledger, submit };
}

module.exports = { createVerifiedPoll };
