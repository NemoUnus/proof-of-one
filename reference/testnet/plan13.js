// SPDX-License-Identifier: Apache-2.0
// Proof of One — the polls of the first wave, on deployment 8 (Decisions #90, #91).
//
// Eight polls with 2 to 10 options, texts in Persian and English (the languages of the first
// wave, Decision #90), chosen by the founder on 7 December 2026. They are created on the day
// the wave starts (each poll opens when its transaction is sent) and stay open for 7 days.
// Categories: project, social ("social and sports"), regional. No poll names a country or a
// place, and none is limited to a nationality, so the public texts and the ledger do not show
// where the pilot runs (as plan9.js). Answering any poll is optional.
// The category is part of the poll's text, so it is bound by the poll's metadataHash.
//
// Writes: stdout (web/plan13.json), ../relay/src/pilot-polls.json (adds polls 1–8 of
// deployment 8), and $POLL_SECRETS (default ../../private/wave1-secrets.json): PRIVATE
// synthetic trustee shares, kept to decrypt and publish the results (testnet/publish.js).
// Usage: node plan13.js web/plan12.json > web/plan13.json
"use strict";
const fs = require("fs");
const path = require("path");
const { ethers } = require("../contracts/node_modules/ethers");
const { create } = require("../tally/src/protocol");
const A = require("../ballot-circuit/src/attrs");
const B = require("../ballot-circuit/src/ballot");

const ROOT = path.join(__dirname, "..");
const SECRETS = process.env.POLL_SECRETS || path.join(ROOT, "..", "private", "wave1-secrets.json");
const json = (o) => JSON.stringify(o, (k, v) => (typeof v === "bigint" ? v.toString() : v), 2);

const POLLS = [
  { category: "project",
    en: { question: "Which step of joining was hardest for you?", options: ["Reading the passport", "Taking the selfie", "Choosing a password", "Using the ZKPassport app", "None was hard"] },
    fa: { question: "کدام گام عضویت برایتان سخت‌تر بود؟", options: ["خواندن پاسپورت", "گرفتن سلفی", "انتخاب رمز", "کار با برنامه‌ی ZKPassport", "هیچ‌کدام سخت نبود"] } },
  { category: "project",
    en: { question: "Would you recommend this app to a friend?", options: ["Yes", "No"] },
    fa: { question: "این برنامه را به یک دوست پیشنهاد می‌کنید؟", options: ["بله", "نه"] } },
  { category: "project",
    en: { question: "What would most make you trust an app like this?", options: ["Review by independent experts", "Code open to everyone", "Knowing who makes it", "More people using it"] },
    fa: { question: "چه چیزی بیشتر باعث می‌شود به برنامه‌ای مثل این اعتماد کنید؟", options: ["بررسی کارشناسان مستقل", "باز بودن کد برای همه", "شناختن سازندگان", "استفاده‌ی آدم‌های بیشتر"] } },
  { category: "social",
    en: { question: "Which is the greatest national football team in history?", options: ["Brazil 1970", "Hungary 1954", "Netherlands 1974", "West Germany 1974", "Argentina 1986", "France 1998", "Brazil 2002", "Spain 2010", "Germany 2014", "Argentina 2022"] },
    fa: { question: "بهترین تیم ملی فوتبال تاریخ کدام است؟", options: ["برزیل ۱۹۷۰", "مجارستان ۱۹۵۴", "هلند ۱۹۷۴", "آلمان غربی ۱۹۷۴", "آرژانتین ۱۹۸۶", "فرانسه ۱۹۹۸", "برزیل ۲۰۰۲", "اسپانیا ۲۰۱۰", "آلمان ۲۰۱۴", "آرژانتین ۲۰۲۲"] } },
  { category: "social",
    en: { question: "If you could have one superpower, which would you choose?", options: ["Reading minds", "Flying", "Becoming invisible", "Time travel", "Understanding every language"] },
    fa: { question: "اگر می‌توانستید یک ابرقدرت داشته باشید، کدام را انتخاب می‌کردید؟", options: ["خواندن ذهن دیگران", "پرواز", "نامرئی شدن", "سفر در زمان", "فهمیدن همه‌ی زبان‌ها"] } },
  { category: "social",
    en: { question: "How many meals a week do you eat out or order in?", options: ["None", "1", "2–3", "4–6", "7–10", "More than 10"] },
    fa: { question: "در هفته چند وعده غذا از بیرون می‌گیرید یا بیرون می‌خورید؟", options: ["هیچ", "یک وعده", "۲ تا ۳ وعده", "۴ تا ۶ وعده", "۷ تا ۱۰ وعده", "بیشتر از ۱۰ وعده"] } },
  { category: "social",
    en: { question: "For a trip abroad, which country would you most like to visit?", options: ["Japan", "Italy", "Spain", "France", "Türkiye", "Greece", "Thailand", "Egypt", "Brazil", "Canada"] },
    fa: { question: "برای سفر به یک کشور دیگر، کدام را بیشتر دوست دارید؟", options: ["ژاپن", "ایتالیا", "اسپانیا", "فرانسه", "ترکیه", "یونان", "تایلند", "مصر", "برزیل", "کانادا"] } },
  { category: "regional",
    en: { question: "In ten years, will the country you live in be a better or worse place to live?", options: ["Better", "Worse", "No change", "I don't know (no opinion)"] },
    fa: { question: "به نظر شما، ده سال دیگر کشوری که در آن زندگی می‌کنید برای زندگی بهتر می‌شود یا بدتر؟", options: ["بهتر", "بدتر", "تغییری نمی‌کند", "نمی‌دانم (نظری ندارم)"] } },
];

async function main() {
  const prev = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
  const chainId = BigInt(prev.chainId), deployer = ethers.getAddress(prev.deployer);
  const polls = prev.contracts.ProofOfOnePolls;
  const P = await create({ dleq: "poseidon" });
  const pt = (X) => P.curve.coords(X);
  // 18 or older on the wave's first day; passports valid at least through December 2026
  const POLICY = { ...A.ageRange([2026, 12, 7], { minAge: 18 }), minExpiryMonth: 2026 * 12 + 11, requiredNat: 0 };
  const DURATION = 7n * 24n * 3600n;
  const txs = [], secrets = [], entries = [];
  for (const [i, text] of POLLS.entries()) {
    const pollId = BigInt(i + 1);
    const n = text.en.options.length;
    B.checkOptions(n);
    for (const [l, v] of Object.entries(text)) if (l !== "category" && v.options.length !== n) throw new Error(`poll ${pollId}: ${l} has ${v.options.length} options, en has ${n}`);
    const keys = P.dkg(5, 3);
    const textJson = JSON.stringify(text);
    const metadataHash = ethers.keccak256(ethers.toUtf8Bytes(textJson));
    txs.push({ step: txs.length + 1, kind: "createPoll", name: `Create wave poll ${pollId} (${text.category}; ${n} options, open for 7 days, Persian and English)`, to: polls,
      params: { tallyPK: pt(keys.PK), maxBirthDay: POLICY.maxBirthDay, minBirthDay: POLICY.minBirthDay, minExpiryMonth: POLICY.minExpiryMonth, requiredNat: 0, maxRevotes: 20,
        metadataHash, trusteeKeys: keys.publicShares.map((s) => pt(s.PK)), threshold: 3, sampleThreshold: 0, numOptions: n },
      duration: DURATION.toString(), check: { type: "pollCount", min: Number(pollId) } });
    secrets.push({ pollId, numOptions: n, PK: pt(keys.PK), shares: keys.shares, publicShares: keys.publicShares.map((s) => ({ index: s.index, PK: pt(s.PK) })) });
    entries.push({ chainId: chainId.toString(), polls, pollId: pollId.toString(), metadataHash, textJson, text });
  }
  fs.mkdirSync(path.dirname(SECRETS), { recursive: true });
  fs.writeFileSync(SECRETS, json({ note: "PRIVATE. Synthetic trustee shares of the first wave's polls 1–8 (deployment 8), kept to decrypt and publish their results.", chainId, polls, dleq: "poseidon", polls_: secrets }));
  const file = path.join(ROOT, "relay", "src", "pilot-polls.json");
  const pilot = JSON.parse(fs.readFileSync(file, "utf8"));
  pilot.polls = pilot.polls.filter((p) => !(p.polls === polls && entries.some((e) => e.pollId === p.pollId))).concat(entries);
  fs.writeFileSync(file, JSON.stringify(pilot, null, 1) + "\n");
  process.stdout.write(json({
    title: "Proof of One — the first wave's polls (8 polls, 2 to 10 options) on deployment 8",
    warning: "TEST-ONLY trusted setups. Not audited. The test wallet never holds real funds.",
    chainId, deployer, startNonce: prev.startNonce, pollId: BigInt(POLLS.length), tally: "slots10", contracts: prev.contracts, keySet: prev.keySet, policy: POLICY,
    abi: prev.abi, txs,
  }) + "\n");
  if (globalThis.curve_bn128) await globalThis.curve_bn128.terminate();
}
module.exports = { POLLS };
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
