#!/usr/bin/env bash
# TEST-ONLY trusted setup for the ballot proof π_vote and the recovery proof π_recover:
# NOT secure, and on purpose REPRODUCIBLE (as tally-circuit/scripts/setup-test.sh).
#
# Every step is deterministic: the powers of tau start from the fixed initial values, and
# both phases get only a "beacon" contribution derived from a public string. Anyone who runs
# this script on the same circuits gets the same keys, byte for byte, so a lost key can be
# rebuilt and anyone can check the deployed verifiers against the sources. For the same
# reason the keys are worthless for security. Production needs a real multi-party ceremony.
#
# 10 slots per ballot (Decision #91): π_vote about 52,800 and π_recover about 62,400
# constraints, so powers of tau of size 2^16.
# Writes setup/ballot_test.zkey(.gz), setup/vkey_test.json, setup/recovery_test.zkey.gz,
# setup/vkey_recovery_test.json, ../contracts/src/Groth16Verifier.sol and RecoveryVerifier.sol.
set -euo pipefail
cd "$(dirname "$0")/.."
BEACON=$(printf '%s' "Proof of One - TEST ONLY - ballot setup v2 (10 slots) - public and insecure" | sha256sum | cut -c1-64)
SNARKJS="node node_modules/snarkjs/build/cli.cjs"
mkdir -p build setup
for c in ballot recovery; do
  [ -f build/$c.r1cs ] || npx circom2 circuits/$c.circom --r1cs --wasm --sym --O2 -o build
done
cd setup
SNARKJS="node ../node_modules/snarkjs/build/cli.cjs"
[ -f pot16_beacon_final.ptau ] || {
  $SNARKJS powersoftau new bn128 16 pot16_0.ptau
  $SNARKJS powersoftau beacon pot16_0.ptau pot16_1.ptau "$BEACON" 10 -n="TEST ONLY public beacon"
  $SNARKJS powersoftau prepare phase2 pot16_1.ptau pot16_beacon_final.ptau
  rm -f pot16_0.ptau pot16_1.ptau
}
for c in ballot recovery; do
  $SNARKJS groth16 setup ../build/$c.r1cs pot16_beacon_final.ptau ${c}_0.zkey
  $SNARKJS zkey beacon ${c}_0.zkey ${c}_test.zkey "$BEACON" 10 -n="TEST ONLY public beacon"
  rm -f ${c}_0.zkey
done
$SNARKJS zkey export verificationkey ballot_test.zkey vkey_test.json
$SNARKJS zkey export verificationkey recovery_test.zkey vkey_recovery_test.json
$SNARKJS zkey export solidityverifier ballot_test.zkey ../../contracts/src/Groth16Verifier.sol
$SNARKJS zkey export solidityverifier recovery_test.zkey ../../contracts/src/RecoveryVerifier.sol
sed -i 's/contract Groth16Verifier/contract RecoveryVerifier/' ../../contracts/src/RecoveryVerifier.sol
# kept gzipped in the repository (GitHub's web upload takes files up to 25 MB); src/zkey.js unpacks them
gzip -9 -n -k -f ballot_test.zkey
gzip -9 -n -k -f recovery_test.zkey
sha256sum ballot_test.zkey recovery_test.zkey vkey_test.json vkey_recovery_test.json
