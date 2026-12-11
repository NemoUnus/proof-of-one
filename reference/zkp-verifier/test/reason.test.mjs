// The reason returned to the page holds no long numbers, MRZ text, names or country codes
// (review of v0.22, L1).
import test from "node:test";
import assert from "node:assert";
import { reason } from "../src/verify.js";

test("reason() masks numbers, MRZ text and capitalised words", () => {
  const r = reason(new Error("Disclosed fullname JOHN<<SMITH does not match JANE DOE, nationality UTO 123456, key 0xdeadbeef01\nsecond line"));
  assert.doesNotMatch(r, /JOHN|SMITH|JANE|DOE|UTO|123456|deadbeef|second line/);
  assert.match(r, /^Disclosed fullname # does not match/);
  assert.strictEqual(reason(new Error("Invalid proof")), "Invalid proof");
});
