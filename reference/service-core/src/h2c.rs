// SPDX-License-Identifier: Apache-2.0
// The keyed fingerprints computed by the service itself, for the interim iPhone path
// (Decisions #82–#84): the service sees the MRZ fields, so it computes x = HashToCurve(fields)
// and W = k·x directly, where the Android phone sends a blinded point. Same construction as
// reference/document-circuit/src/fingerprint.js (`map`, `hashToCurve`, `finish`, `memberSeeds`);
// the test vectors in h2c_vectors.json come from that file. TEST ONLY: not reviewed outside the
// project; NOT constant-time.
use crate::{dec, fr, of_ark, poseidon, pt_json, to_ark, Error, Pt, Secrets};
use ark_bn254::Fr;
use ark_ec::{AffineRepr, CurveGroup};
use ark_ff::{BigInteger, Field, MontFp, PrimeField, Zero};
use serde_json::{json, Value};

const MA: Fr = MontFp!("168698");   // Montgomery form: v² = u³ + A·u² + u
const Z: Fr = MontFp!("5");          // the smallest non-square mod p
// The domain tags, ASCII read as big-endian integers (fingerprint.js).
const DST_H2C: Fr = MontFp!("30094232237006380571442476825519183475862119910307377");    // PoO-fingerprint-h2c-v1
const DST_F: Fr = MontFp!("459201541702367867606238965233141837704844899889");           // PoO-fingerprint-F-v1
const DST_NUMBER: Fr = MontFp!("459201541711651673710748504338485314768977360433");      // PoO-member-number-v1
const DST_BACKUP: Fr = MontFp!("459201541711651673710748504115680429218227648049");      // PoO-member-backup-v1

fn is_square(a: &Fr) -> bool { a.is_zero() || a.legendre().is_qr() }
fn odd(a: &Fr) -> bool { a.into_bigint().is_odd() }

/// Elligator 2 on the Montgomery form, then to circomlib's twisted Edwards form
/// (x = u/v, y = (u−1)/(u+1)); v is odd exactly when the first candidate was used.
fn map(t: &Fr) -> Result<Pt, Error> {
    let den = Fr::from(1u64) + Z * t * t;
    if den.is_zero() { return Err("exceptional input to the map".into()); }
    let u1 = -MA * den.inverse().unwrap();
    let g = |u: &Fr| *u * u * u + MA * u * u + u;
    let e = is_square(&g(&u1));
    let u = if e { u1 } else { -u1 - MA };
    let mut v = g(&u).sqrt().ok_or("not a square")?;
    if odd(&v) != e { v = -v; }
    if v.is_zero() || (u + Fr::from(1u64)).is_zero() { return Err("exceptional input to the map".into()); }
    Ok((u * v.inverse().unwrap(), (u - Fr::from(1u64)) * (u + Fr::from(1u64)).inverse().unwrap()))
}

/// HashToCurve(tag, five values): u_i = Poseidon(DST, tag, values…, i), mapped, added, times 8.
pub fn hash_to_curve(tag: &Fr, vals: &[Fr]) -> Result<Pt, Error> {
    if vals.len() != 5 { return Err("five values expected".into()); }
    let u = |i: u64| -> Result<Fr, Error> {
        let mut inp = vec![DST_H2C, *tag];
        inp.extend_from_slice(vals);
        inp.push(Fr::from(i));
        poseidon(&inp)
    };
    let (m0, m1) = (to_ark(&map(&u(0)?)?)?, to_ark(&map(&u(1)?)?)?);
    let x = ((m0 + m1) * ark_ed_on_bn254::Fr::from(8u64)).into_affine();
    if x.is_zero() || !x.is_in_correct_subgroup_assuming_on_curve() { return Err("hash to curve failed".into()); }
    Ok(of_ark(&x))
}

/// {"tag", "values": [five decimals]} -> {"x", "W", "F", "numberSeed", "backupSeed"}, with
/// W = k·x and F = Poseidon(DST_F, x, W): the fingerprint the Android path's π_doc outputs for
/// the same fields, and the seeds of Decision #59 from the same x and W.
pub fn fingerprint(s: &Secrets, v: &Value) -> Result<Value, Error> {
    let tag = fr(v["tag"].as_str().ok_or("tag expected")?)?;
    let vals = v["values"].as_array().ok_or("values expected")?.iter()
        .map(|x| fr(x.as_str().ok_or("decimal string expected")?)).collect::<Result<Vec<_>, _>>()?;
    let x = hash_to_curve(&tag, &vals)?;
    let w = of_ark(&(to_ark(&x)? * s.k).into_affine());
    let h = |d: Fr| poseidon(&[d, x.0, x.1, w.0, w.1]);
    Ok(json!({ "x": pt_json(&x), "W": pt_json(&w), "F": dec(&h(DST_F)?),
               "numberSeed": dec(&h(DST_NUMBER)?), "backupSeed": dec(&h(DST_BACKUP)?) }))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn same_as_fingerprint_js() {
        let v: Value = serde_json::from_str(include_str!("h2c_vectors.json")).unwrap();
        let k = <ark_ed_on_bn254::Fr as std::str::FromStr>::from_str(v["k"].as_str().unwrap()).unwrap();
        let s = Secrets { k, a: k, kr: Fr::from(1u64) };
        for t in v["vectors"].as_array().unwrap() {
            let out = fingerprint(&s, &json!({ "tag": t["tag"], "values": t["values"] })).unwrap();
            for key in ["x", "W", "F", "numberSeed", "backupSeed"] { assert_eq!(out[key], t[key], "{key}"); }
        }
    }
    #[test]
    fn refuses_bad_input() {
        let s = Secrets { k: ark_ed_on_bn254::Fr::from(7u64), a: ark_ed_on_bn254::Fr::from(7u64), kr: Fr::from(1u64) };
        assert!(fingerprint(&s, &json!({ "tag": "2", "values": ["1", "2", "3", "4"] })).is_err());
        assert!(fingerprint(&s, &json!({ "tag": "2", "values": ["1", "2", "3", "4", "01"] })).is_err());
    }
}
