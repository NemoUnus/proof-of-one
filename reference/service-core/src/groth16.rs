// SPDX-License-Identifier: Apache-2.0
// Groth16 verification on BN254 for snarkjs-format keys and proofs (review of v0.19, A1):
// e(A, B) = e(alpha, beta) · e(vk_x, gamma) · e(C, delta), with vk_x = IC0 + Σ s_i·IC_i.
// Points are checked to be on the curve and in the right subgroup; public signals must be
// canonical field elements (below r), so that a value and value + r are not both accepted.
// TEST ONLY: not reviewed outside the project.

use ark_bn254::{Bn254, Fq, Fq2, Fr, G1Affine, G2Affine, G1Projective};
use ark_ec::{pairing::{Pairing, PairingOutput}, AffineRepr, CurveGroup, VariableBaseMSM};
use ark_ff::PrimeField;
use serde_json::Value;
use std::cell::RefCell;
use std::str::FromStr;

// The verifying key, checked and prepared once per instance (a Worker isolate serves many
// requests): e(alpha, beta), -gamma and -delta prepared for the Miller loop, and the IC points.
// It is kept with the exact JSON it came from and rebuilt if a different key is given.
struct Prepared {
    alpha_beta: PairingOutput<Bn254>,
    gamma_neg: <Bn254 as Pairing>::G2Prepared,
    delta_neg: <Bn254 as Pairing>::G2Prepared,
    ic: Vec<G1Affine>,
}
thread_local! {
    static PREPARED: RefCell<Option<(String, std::rc::Rc<Prepared>)>> = const { RefCell::new(None) };
}

fn prepared(vk: &Value) -> Result<std::rc::Rc<Prepared>, E> {
    let key = serde_json::to_string(vk).map_err(|e| e.to_string())?;
    if let Some(p) = PREPARED.with(|c| c.borrow().as_ref().filter(|(k, _)| *k == key).map(|(_, p)| p.clone())) {
        return Ok(p);
    }
    let ic = vk["IC"].as_array().ok_or("IC expected")?.iter().map(g1).collect::<Result<Vec<_>, _>>()?;
    if ic.len() < 2 { return Err("IC expected".into()); }
    let (alpha, beta, gamma, delta) = (g1(&vk["vk_alpha_1"])?, g2(&vk["vk_beta_2"])?, g2(&vk["vk_gamma_2"])?, g2(&vk["vk_delta_2"])?);
    let p = std::rc::Rc::new(Prepared {
        alpha_beta: Bn254::pairing(alpha, beta),
        gamma_neg: (-gamma).into(),
        delta_neg: (-delta).into(),
        ic,
    });
    PREPARED.with(|c| *c.borrow_mut() = Some((key, p.clone())));
    Ok(p)
}

type E = String;

fn num<F: PrimeField + FromStr>(v: &Value) -> Result<F, E> {
    let s = v.as_str().ok_or("decimal string expected")?;
    if s.is_empty() || !s.bytes().all(|b| b.is_ascii_digit()) { return Err("decimal string expected".into()); }
    let x = F::from_str(s).map_err(|_| "not a field element".to_string())?;
    if x.into_bigint().to_string() != s.trim_start_matches('0').to_string() && !(s.chars().all(|c| c == '0') && x.is_zero()) {
        return Err("not canonical".into());
    }
    Ok(x)
}

fn g1(v: &Value) -> Result<G1Affine, E> {
    let a = v.as_array().ok_or("G1 point expected")?;
    if a.len() < 2 { return Err("G1 point expected".into()); }
    if a.len() > 2 && a[2].as_str() != Some("1") { return Err("G1 point must be affine".into()); }
    let p = G1Affine::new_unchecked(num::<Fq>(&a[0])?, num::<Fq>(&a[1])?);
    if !p.is_on_curve() || !p.is_in_correct_subgroup_assuming_on_curve() { return Err("G1 point not on the curve".into()); }
    Ok(p)
}

// snarkjs writes an Fq2 element as [c0, c1].
fn g2(v: &Value) -> Result<G2Affine, E> {
    let a = v.as_array().ok_or("G2 point expected")?;
    if a.len() < 2 { return Err("G2 point expected".into()); }
    let f = |w: &Value| -> Result<Fq2, E> {
        let c = w.as_array().ok_or("Fq2 expected")?;
        if c.len() != 2 { return Err("Fq2 expected".into()); }
        Ok(Fq2::new(num::<Fq>(&c[0])?, num::<Fq>(&c[1])?))
    };
    if a.len() > 2 {
        let z = a[2].as_array().ok_or("G2 point must be affine")?;
        if z.len() != 2 || z[0].as_str() != Some("1") || z[1].as_str() != Some("0") { return Err("G2 point must be affine".into()); }
    }
    let p = G2Affine::new_unchecked(f(&a[0])?, f(&a[1])?);
    if !p.is_on_curve() || !p.is_in_correct_subgroup_assuming_on_curve() { return Err("G2 point not on the curve".into()); }
    Ok(p)
}

pub fn verify(vk: &Value, proof: &Value, signals: &Value) -> Result<bool, E> {
    let k = prepared(vk)?;
    let s = signals.as_array().ok_or("public signals expected")?;
    if k.ic.len() != s.len() + 1 { return Err(format!("{} public signals expected", k.ic.len() - 1)); }
    let (a, b, c) = (g1(&proof["pi_a"])?, g2(&proof["pi_b"])?, g1(&proof["pi_c"])?);
    if a.is_zero() { return Ok(false); }
    let x = s.iter().map(num::<Fr>).collect::<Result<Vec<_>, _>>()?;
    let vk_x = (k.ic[0].into_group() + G1Projective::msm(&k.ic[1..], &x).map_err(|_| "msm")?).into_affine();
    // e(A, B) == e(alpha, beta) · e(vk_x, gamma) · e(C, delta)
    let ml = Bn254::multi_miller_loop([a, vk_x, c], [<Bn254 as Pairing>::G2Prepared::from(b), k.gamma_neg.clone(), k.delta_neg.clone()]);
    let lhs = Bn254::final_exponentiation(ml).ok_or("final exponentiation")?;
    Ok(lhs == k.alpha_beta)
}

#[cfg(test)]
mod tests {
    use super::*;
    use ark_ff::One;
    fn load() -> (Value, Value) {
        let vk: Value = serde_json::from_str(&std::fs::read_to_string("../enrol-service/keys/doc_s2_vkey.json").unwrap()).unwrap();
        let ex: Value = serde_json::from_str(&std::fs::read_to_string("../enrol-service/keys/doc_s2_proof_example.json").unwrap()).unwrap();
        (vk, ex)
    }
    #[test]
    fn timing() {
        let (vk, ex) = load();
        let t = std::time::Instant::now(); verify(&vk, &ex["proof"], &ex["publicSignals"]).unwrap();
        let first = t.elapsed();
        let t = std::time::Instant::now();
        for _ in 0..20 { verify(&vk, &ex["proof"], &ex["publicSignals"]).unwrap(); }
        eprintln!("verify: first {:?}, then {:?} per proof", first, t.elapsed() / 20);
    }
    #[test]
    fn example_proof() {
        let (vk, ex) = load();
        assert_eq!(verify(&vk, &ex["proof"], &ex["publicSignals"]), Ok(true));
    }
    #[test]
    fn changed_signal_or_proof_is_refused() {
        let (vk, ex) = load();
        for i in [5usize, 6, 8, 13, 23, 28] {
            let mut s = ex["publicSignals"].clone();
            let v: Fr = num::<Fr>(&s[i]).unwrap() + Fr::one();
            s[i] = Value::String(v.into_bigint().to_string());
            assert_eq!(verify(&vk, &ex["proof"], &s), Ok(false), "signal {i}");
        }
        let mut p = ex["proof"].clone();
        p["pi_c"] = p["pi_a"].clone();
        assert_eq!(verify(&vk, &p, &ex["publicSignals"]), Ok(false));
        // value + r is refused, not accepted as the same signal
        let mut s = ex["publicSignals"].clone();
        let big = num_bigint_add_r(s[5].as_str().unwrap());
        s[5] = Value::String(big);
        assert!(verify(&vk, &ex["proof"], &s).is_err());
        // wrong number of signals
        let mut s = ex["publicSignals"].clone(); s.as_array_mut().unwrap().pop();
        assert!(verify(&vk, &ex["proof"], &s).is_err());
        // a point off the curve
        let mut p = ex["proof"].clone(); p["pi_a"][0] = Value::String("1".into());
        assert!(verify(&vk, &p, &ex["publicSignals"]).is_err());
    }
    fn num_bigint_add_r(s: &str) -> String {
        // decimal addition of r = 21888242871839275222246405745257275088548364400416034343698204186575808495617
        let r = "21888242871839275222246405745257275088548364400416034343698204186575808495617";
        let (a, b): (Vec<u8>, Vec<u8>) = (s.bytes().rev().map(|c| c - b'0').collect(), r.bytes().rev().map(|c| c - b'0').collect());
        let mut out = Vec::new(); let mut carry = 0;
        for i in 0..a.len().max(b.len()) { let d = a.get(i).copied().unwrap_or(0) + b.get(i).copied().unwrap_or(0) + carry; out.push(d % 10); carry = d / 10; }
        if carry > 0 { out.push(carry); }
        out.iter().rev().map(|d| (d + b'0') as char).collect()
    }
}
