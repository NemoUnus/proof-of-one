// SPDX-License-Identifier: Apache-2.0
// The recovery proof's TEST-ONLY key is larger than the 25 MB a file added through GitHub's
// web page may have, so the repository keeps it gzipped (setup/recovery_test.zkey.gz).
// zkey(name) returns the path of setup/<name>, unpacking <name>.gz next to it first if the
// unpacked file is missing or older than the archive. The unpacked file is not committed.
"use strict";
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

function zkey(name) {
  const file = path.join(__dirname, "..", "setup", name);
  const gz = file + ".gz";
  // Unpacked again unless the file has exactly the size the archive records (its last four
  // bytes, the size mod 2^32): file times are not reliable in a fresh checkout, and an older
  // unpacked key (4 slots, before Decision #91) may still be present.
  const stale = () => {
    if (!fs.existsSync(file)) return true;
    const fd = fs.openSync(gz, "r"), b = Buffer.alloc(4);
    fs.readSync(fd, b, 0, 4, fs.statSync(gz).size - 4); fs.closeSync(fd);
    return fs.statSync(file).size % 2 ** 32 !== b.readUInt32LE(0);
  };
  if (fs.existsSync(gz) && stale()) {
    const tmp = file + ".part";
    fs.writeFileSync(tmp, zlib.gunzipSync(fs.readFileSync(gz)));
    fs.renameSync(tmp, file);
  }
  return file;
}
module.exports = { zkey };
