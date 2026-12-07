// SPDX-License-Identifier: Apache-2.0
// Proof of One — the member's ballot in the browser (iPhone page, part 2b). A port of
// native-prover/src/ballot.rs, which the Android app uses; checked against the same reference
// vector (ballot-circuit/scripts/vote-vector.js) in the page's tests. TEST ONLY.
//   identityPath   the member's path in the identity tree for a root the registry has held
//   revocation     the non-revocation witness
//   ballotInput    π_vote's inputs, the ciphertexts and the nullifier
//   recorded       which answer the ballot recorded on the ledger opens to (Decision #62, principle 2)
//   nullifier      nf = H(1, pollId, s)
// Uses PoOLib (Poseidon, Keccak-256) and PoOCheck (Baby Jubjub).
(function (root) {
  "use strict";
  // K slots per ballot; a poll uses the first n of them, 2 ≤ n ≤ 10 (Decision #91)
  const K = 10, MIN_OPTIONS = 2, DEPTH = 32, TAG_NULLIFIER = 1n, TAG_POLL = 7n, TAG_BALLOT_RAND = 15n;
  const P = PoOLib, C = PoOCheck;
  const B = (x) => BigInt(x);
  const H = (xs) => {
    const f = { 2: P.poseidon2, 3: P.poseidon3, 4: P.poseidon4, 5: P.poseidon5, 6: P.poseidon6 }[xs.length];
    if (!f) throw new Error("no Poseidon of " + xs.length + " inputs");
    return f(xs.map(B));
  };
  const S = (x) => B(x).toString();

  // A binary Poseidon tree with empty leaves 0 (IncrementalTree in trees.js).
  let ZEROS = null;
  function zeros() {
    if (!ZEROS) { ZEROS = [0n]; for (let i = 0; i < DEPTH; i++) ZEROS.push(H([ZEROS[i], ZEROS[i]])); }
    return ZEROS;
  }
  function levels(leaves) {
    const z = zeros(), lv = [leaves.slice()];
    for (let d = 0; d < DEPTH; d++) {
      const cur = lv[d], next = [];
      for (let i = 0; i < cur.length; i += 2) next.push(H([cur[i], i + 1 < cur.length ? cur[i + 1] : z[d]]));
      lv.push(next);
    }
    return lv;
  }
  const rootOf = (lv) => (lv[DEPTH].length ? lv[DEPTH][0] : zeros()[DEPTH]);
  function pathOf(lv, index) {
    const z = zeros(), s = [], p = [];
    let i = index;
    for (let d = 0; d < DEPTH; d++) { const sib = i ^ 1; s.push(sib < lv[d].length ? lv[d][sib] : z[d]); p.push(B(i & 1)); i >>= 1; }
    return { s, p };
  }

  // {leaves, leaf, idRoot} → {siblings, pathIndex, index, n}
  function identityPath(v) {
    const leaves = v.leaves.map(B), leaf = B(v.leaf), root = B(v.idRoot), z = zeros();
    const index = leaves.findIndex((l) => l === leaf);
    if (index < 0) throw new Error("this membership is not in the published identity tree yet");
    let lv = levels(leaves), n = leaves.length;
    if (rootOf(lv) !== root) {
      const filled = new Array(DEPTH).fill(0n);
      let found = null;
      for (let i = 0; i < leaves.length; i++) {
        let cur = leaves[i];
        for (let d = 0; d < DEPTH; d++) {
          if (((i >> d) & 1) === 0) { filled[d] = cur; cur = H([cur, z[d]]); } else cur = H([filled[d], cur]);
        }
        if (i >= index && cur === root) { found = i + 1; break; }
      }
      if (found === null) throw new Error("the identity root given is not a root of the published leaves that holds this membership");
      n = found; lv = levels(leaves.slice(0, n));
    }
    const { s, p } = pathOf(lv, index);
    return { siblings: s.map(S), pathIndex: p.map(S), index, n };
  }

  // {revoked, rn, revRoot} → {lowValue, nextValue, siblings, pathIndex}
  function revocation(v) {
    const revoked = v.revoked.map(B), rn = B(v.rn), root = B(v.revRoot);
    const entries = [[0n, 0n]], leaves = [H([0n, 0n])];
    const low = (x) => entries.findIndex(([val, next]) => val < x && (next === 0n || x < next));
    for (const x of revoked) {
      if (entries.some(([val]) => val === x)) throw new Error("a handle is revoked twice in the published list");
      const li = low(x);
      if (li < 0) throw new Error("bad revocation list");
      const lowNext = entries[li][1];
      entries.push([x, lowNext]); leaves.push(H([x, lowNext]));
      entries[li][1] = x; leaves[li] = H([entries[li][0], x]);
    }
    const lv = levels(leaves);
    if (rootOf(lv) !== root) throw new Error("the published revocations do not give the poll's revocation root");
    const li = low(rn);
    if (li < 0) throw new Error("this membership has been revoked");
    const { s, p } = pathOf(lv, li);
    return { lowValue: S(entries[li][0]), nextValue: S(entries[li][1]), siblings: s.map(S), pathIndex: p.map(S) };
  }

  function options(n) {
    n = Number(n);
    if (!Number.isInteger(n) || n < MIN_OPTIONS || n > K) throw new Error("numOptions: from 2 to 10 expected");
    return n;
  }
  const O = [0n, 1n];   // the identity point: a slot the poll does not use (Decision #91)

  // r_j = H(15, s, pollId, revision, choice, j) mod ℓ for j < n, 0 from n on (ballot_randomness in ballot.rs)
  function randomness(s, pollId, revision, choice, n) {
    n = options(n);
    if (choice < 0 || choice >= n) throw new Error("choice out of range");
    return Array.from({ length: K }, (_, j) => {
      if (j >= n) return 0n;
      const r = H([TAG_BALLOT_RAND, B(s), B(pollId), B(revision), B(choice), B(j)]) % C.L;
      if (r === 0n) throw new Error("zero ballot randomness");
      return r;
    });
  }
  function cipher(PK, r, choice, n) {
    const A = r.map((x, j) => (j < n ? C.mul(C.G, x) : O));
    const Bs = r.map((x, j) => (j >= n ? O : j === choice ? C.add(C.G, C.mul(PK, x)) : C.mul(PK, x)));
    return { A, B: Bs };
  }
  const ctOf = (c) => [...c.A, ...c.B].flatMap((p) => [S(p[0]), S(p[1])]);

  function nullifier(pollId, s) { return S(H([TAG_NULLIFIER, B(pollId), B(s)])); }

  // π_vote's inputs (ballot_input in ballot.rs).
  function ballotInput(v) {
    const m = v.member, at = v.attrs, poll = v.poll, pol = poll.policy, idp = v.idPath, rev = v.rev, choice = v.choice;
    const n = options(poll.numOptions);
    if (!(choice >= 0 && choice < n)) throw new Error("choice out of range");
    const bd = B(at.birthDay), exp = B(at.expMonth), nat = B(at.natCode);
    const maxBd = B(pol.maxBirthDay), minBd = B(pol.minBirthDay || 0), minExp = B(pol.minExpiryMonth), req = B(pol.requiredNat);
    if (bd > maxBd || bd < minBd) throw new Error("outside this poll's age range");
    if (!(req === 0n || nat === req) || exp < minExp) throw new Error("no document satisfies this poll's policy");
    const notBefore = B(at.notBefore || 0), openTime = B(poll.openTime);
    if (notBefore > openTime) throw new Error("this identity was issued after the poll opened");
    const pollId = B(poll.pollId);
    const r = v.r ? v.r.map(B) : randomness(m.s, pollId, v.revision, choice, n);
    if (r.length !== K || r.some((x, j) => (x === 0n) !== (j >= n))) throw new Error("r: ten scalars expected, non-zero exactly in the poll's slots");
    const PK = poll.PK.map(B);
    if (!C.onCurve(PK)) throw new Error("the poll key is not a valid point");
    const c = cipher(PK, r, choice, n);
    const nf = H([TAG_NULLIFIER, pollId, B(m.s)]);
    const idRoot = B(poll.idRoot), revRoot = B(poll.revRoot), ctx = B(poll.ctxHash);
    const h1 = H([revRoot, pollId, PK[0], PK[1], openTime]);
    const h2 = H([maxBd, minBd, minExp, req, ctx]);
    const pollHash = H([TAG_POLL, h1, h2, B(n)]);
    const pj = (p) => [S(p[0]), S(p[1])];
    const input = {
      pollHash: S(pollHash), idRoot: S(idRoot), openTime: S(openTime), revRoot: S(revRoot), pollId: S(pollId), nf: S(nf),
      PK: pj(PK), maxBirthDay: S(maxBd), minBirthDay: S(minBd), minExpiryMonth: S(minExp), requiredNat: S(req), ctxHash: S(ctx), numOptions: String(n),
      CA: c.A.map(pj), CB: c.B.map(pj),
      s: S(m.s), birthDay: S(bd), sexCode: S(at.sexCode), nat: [S(nat), "0", "0"], exp: [S(exp), "0", "0"], docSel: ["1", "0", "0"], notBefore: S(notBefore),
      salt: S(m.salt), rn: S(v.credential.rn),
      idSiblings: idp.siblings.map(S), idPathIndex: idp.pathIndex.map(S),
      lowValue: S(rev.lowValue), nextValue: S(rev.nextValue), revSiblings: rev.siblings.map(S), revPathIndex: rev.pathIndex.map(S),
      v: Array.from({ length: K }, (_, j) => (j === choice ? "1" : "0")),
      r: r.map(S),
    };
    return { input, nf: S(nf), ct: ctOf(c), r: r.map(S) };
  }

  // The first 28 bytes of Keccak-256 over A_j.x, A_j.y, B_j.x, B_j.y for each of the 10 slots (the contract's ballotHash).
  function ballotHash(c) {
    const bytes = new Uint8Array(32 * 4 * K);
    let o = 0;
    for (let j = 0; j < K; j++) for (const x of [c.A[j][0], c.A[j][1], c.B[j][0], c.B[j][1]]) {
      let v = B(x); for (let i = 31; i >= 0; i--) { bytes[o + i] = Number(v & 255n); v >>= 8n; } o += 32;
    }
    return Array.from(P.keccak_256(bytes).slice(0, 28), (b) => b.toString(16).padStart(2, "0")).join("");
  }

  // {member {s}, poll {pollId, PK, numOptions}, count, ballotHash} → {choice, revision, ct} or {choice: null}
  function recorded(v) {
    const count = Number(v.count);
    if (!(count >= 0) || count > 64) throw new Error("count: more ballots than any poll allows");
    const want = String(v.ballotHash).replace(/^0x/, "").toLowerCase().slice(0, 56);
    const PK = v.poll.PK.map(B), n = options(v.poll.numOptions);
    for (let rev = count - 1; rev >= 0; rev--) for (let choice = 0; choice < n; choice++) {
      const c = cipher(PK, randomness(v.member.s, v.poll.pollId, rev, choice, n), choice, n);
      if (ballotHash(c) === want) return { choice, revision: rev, ct: ctOf(c) };
    }
    return { choice: null };
  }

  // Keccak-256 of a string's UTF-8 bytes, as hex (a poll's text against its metadataHash).
  const keccakText = (t) => Array.from(P.keccak_256(new TextEncoder().encode(t)), (b) => b.toString(16).padStart(2, "0")).join("");

  root.PoOBallot = { identityPath, revocation, ballotInput, recorded, nullifier, ballotHash, keccakText, K, MIN_OPTIONS };
})(typeof self !== "undefined" ? self : this);
