// SPDX-License-Identifier: Apache-2.0
// Proof of One — the interim iPhone path, part 1: enrolment, restore and the membership card
// (Decisions #81–#86; docs/specs/two-enrolment-paths-v0.1.md §4). TEST ONLY; not reviewed outside
// the project. No volunteer uses this page before ZKPassport has fixed its bridge or consent v0.8
// says what the bridge can see (session of 3 December 2026, proposal 2).
//
// What happens, all in this browser except where said:
//  1. the member's secrets are made here, as on Android (enrolment.js newMember): s, salt, ρ;
//     idc = H(s·Base8), cm = H(4, idc, salt, ρ), cn = H(3, ρ). Only cm leaves the browser;
//  2. the enrolment service opens a session; the ZKPassport app proves the passport (chip only,
//     age 18 or over, strict face match) and discloses the MRZ fields the service needs, bound
//     to H("PoO-zkp-bind-v1:" + cm + ":" + challenge);
//  3. the service checks the proofs (through its verifier), computes the same document key and
//     name key as on Android, and signs the credential; or, for a known passport, returns the
//     backup's second lock (Decision #85);
//  4. the membership is kept in this browser, encrypted with the member's password (Argon2id +
//     AES-GCM), and as the backup's second lock on the service, the same format as Android's.
// Registering on the ledger and voting are part 2.
(function () {
  "use strict";
  const ENROL = "https://proof-of-one-enrol.nemounus.workers.dev";
  const SCOPE = "proof-of-one-pilot-1";
  const FORMAT = 3;                      // the member file's version, as Registration.FORMAT on Android
  const STORE = "poo-member-v1";
  const L = PoOCheck.L, G = PoOCheck.G;
  const H2 = (a, b) => PoOLib.poseidon2([a, b]), H4 = (a, b, c, d) => PoOLib.poseidon4([a, b, c, d]);
  const A3A2 = "AFGAFALBALDZADZASMASANDADAGOAOAIAAIATAAQATGAGARGARARMAMABWAWAUSAUAUTATAZEAZBHSBSBHRBHBGDBDBRBBBBLRBYBELBEBLZBZBENBJBMUBMBTNBTBOLBOBIHBABWABWBVTBVBRABRIOTIOBRNBNBGRBGBFABFBDIBIKHMKHCMRCMCANCACPVCVCYMKYCAFCFTCDTDCHLCLCHNCNCXRCXCCKCCCOLCOCOMKMCOGCGCODCDCOKCKCRICRCIVCIHRVHRCUBCUCYPCYCZECZDNKDKDJIDJDMADMDOMDOECUECEGYEGSLVSVGNQGQERIERESTEEETHETFLKFKFROFOFJIFJFINFIFRAFRGUFGFPYFPFATFTFGABGAGMBGMGEOGEDEUDEGHAGHGIBGIGRCGRGRLGLGRDGDGLPGPGUMGUGTMGTGINGNGNBGWGUYGYHTIHTHMDHMVATVAHNDHNHKGHKHUNHUISLISINDINIDNIDIRNIRIRQIQIRLIEISRILITAITJAMJMJPNJPJORJOKAZKZKENKEKIRKIPRKKPKORKRKWTKWKGZKGLAOLALVALVLBNLBLSOLSLBRLRLBYLYLIELILTULTLUXLUMACMOMDGMGMWIMWMYSMYMDVMVMLIMLMLTMTMHLMHMTQMQMRTMRMUSMUMYTYTMEXMXFSMFMMDAMDMCOMCMNGMNMSRMSMARMAMOZMZMMRMMNAMNANRUNRNPLNPNLDNLNCLNCNZLNZNICNINERNENGANGNIUNUNFKNFMNPMPMKDMKNORNOOMNOMPAKPKPLWPWPSEPSPANPAPNGPGPRYPYPERPEPHLPHPCNPNPOLPLPRTPTPRIPRQATQAREUREROURORUSRURWARWSHNSHKNAKNLCALCSPMPMVCTVCWSMWSSMRSMSTPSTSAUSASENSNSYCSCSLESLSGPSGSVKSKSVNSISLBSBSOMSOZAFZASGSGSESPESLKALKSDNSDSURSRSJMSJSWZSZSWESECHECHSYRSYTWNTWTJKTJTZATZTHATHTLSTLTGOTGTKLTKTONTOTTOTTTUNTNTURTRTKMTMTCATCTUVTVUGAUGUKRUAAREAEGBRGBUSAUSUMIUMURYUYUZBUZVUTVUVENVEVNMVNVGBVGVIRVIWLFWFESHEHYEMYEZMBZMZWEZWALAAXBESBQCUWCWGGYGGIMNIMJEYJEMNEMEBLMBLMAFMFSRBRSSXMSXSSDSSXKKXK";

  // ---- texts (English and Persian for the founder's tests; all eight languages before volunteers)
  const T = {
    en: {
      title: "Proof of One on iPhone (test)",
      intro: "Join with your passport and the free ZKPassport app. Your membership stays in this browser, and an encrypted copy on the service lets you restore it with your passport and password, here or in the Android app.",
      warn: "Test only. The passport fields (name, birth date, sex, nationality, passport number) pass through ZKPassport's relay and, for one moment, through our service; they are never stored.",
      pw: "ZKPassport has finished. Now choose a password (at least 8 characters). It opens your membership here and restores it on another phone; it cannot be replaced. If this passport is already a member, here or in the Android app, enter the password of that membership.",
      pw2: "The same password again", start: "Start", next: "Continue", minutes: (m) => " (" + m + " min)", pwShort: "The password is too short.", pwDiff: "The two passwords differ.",
      making: "Preparing…", open: "Open ZKPassport", wait: "Waiting for the ZKPassport app…", received: "Continue in the ZKPassport app.",
      proving: "The ZKPassport app is making the proof. This can take several minutes; keep the app open…", checking: "Checking the passport (up to 30 seconds)…",
      rejected: "The request was declined in the ZKPassport app.", done: "You are a member.", restored: "Your membership is restored.",
      number: "Your member number", numberNote: "Keep it private. It is the same on every phone.",
      card: "Verified human", nat: "Nationality", age: "Age", joined: "Joined", waveOf: (n) => "thousand no. " + n, band: (a, b) => a + "–" + b,
      cardNote: "Only you see this card, here. Do not share a picture of it together with your member number.",
      askPw: "This passport is already enrolled. Enter its password to restore the membership.", restore: "Restore", badPw: "Wrong password.",
      sameName: "Someone with the same name, birth date, sex and nationality is already a member. If that is not you, tell the group's coordinator.",
      onAndroid: "This passport is enrolled with the Android app. Open the membership there once with the latest version; after that it can be restored here too.",
      noBackup: "This passport is enrolled, but no backup is kept, so the membership cannot be restored.",
      here: "Your membership on this browser", unlock: "Open", forget: "Remove from this browser",
      forgetSure: "Remove the membership from this browser? It can be restored with your passport and password.", error: "Something went wrong: ",
      regWait: (n) => "Registration on the public ledger: in about " + n + " min, while this page is open.", regBusy: "Registering on the public ledger (making the proof in this browser, then up to a minute)…",
      regDone: "Registered on the public ledger.", regTime: (s) => " The proof took " + s + " s.", regLater: "Registration will be tried again in two minutes", regFail: "Registration failed; it will be tried again in two minutes",
    },
    fa: {
      title: "Proof of One روی آیفون (آزمایشی)",
      intro: "با پاسپورت و برنامه‌ی رایگان ZKPassport عضو شوید. عضویت در همین مرورگر می‌ماند و یک نسخه‌ی رمزدار روی سرویس هست که با پاسپورت و رمز، همین‌جا یا در برنامه‌ی اندروید، بازیابی‌اش می‌کند.",
      warn: "فقط برای آزمایش. مشخصات پاسپورت (نام، تاریخ تولد، جنسیت، ملیت، شماره‌ی پاسپورت) از «پل» ZKPassport و برای یک لحظه از سرویس ما رد می‌شود و هرگز ذخیره نمی‌شود.",
      pw: "کار ZKPassport تمام شد. حالا یک رمز انتخاب کنید (دست‌کم ۸ نویسه). این رمز عضویت را همین‌جا باز می‌کند و روی گوشی دیگر بازیابی می‌کند و قابل جایگزینی نیست. اگر این پاسپورت قبلاً عضو شده است (همین‌جا یا در برنامه‌ی اندروید)، رمز همان عضویت را بنویسید.",
      pw2: "همان رمز، دوباره", start: "شروع", next: "ادامه", minutes: (m) => " (" + m + " دقیقه)", pwShort: "رمز کوتاه است.", pwDiff: "دو رمز با هم فرق دارند.",
      making: "در حال آماده‌سازی…", open: "باز کردن ZKPassport", wait: "منتظر برنامه‌ی ZKPassport…", received: "در برنامه‌ی ZKPassport ادامه دهید.",
      proving: "برنامه‌ی ZKPassport در حال ساختن اثبات است. ممکن است چند دقیقه طول بکشد؛ برنامه را باز نگه دارید…", checking: "بررسی پاسپورت (تا ۳۰ ثانیه)…",
      rejected: "درخواست در برنامه‌ی ZKPassport رد شد.", done: "عضو شدید.", restored: "عضویت شما بازیابی شد.",
      number: "شماره‌ی عضویت شما", numberNote: "آن را محرمانه نگه دارید. روی هر گوشی همین است.",
      card: "انسان تأییدشده", nat: "ملیت", age: "سن", joined: "پیوستن",
      waveOf: (n) => "هزار نفرِ " + (["اول", "دوم", "سوم", "چهارم", "پنجم", "ششم", "هفتم", "هشتم", "نهم", "دهم"][n - 1] || n + "‌ام"), band: (a, b) => a + " تا " + b,
      cardNote: "این کارت را فقط خودتان، همین‌جا، می‌بینید. تصویرش را همراه شماره‌ی عضویت برای کسی نفرستید.",
      askPw: "این پاسپورت قبلاً عضو شده است. رمزش را وارد کنید تا عضویت بازیابی شود.", restore: "بازیابی", badPw: "رمز اشتباه است.",
      sameName: "فردی با همین نام، تاریخ تولد، جنسیت و ملیت پیش‌تر عضو شده است. اگر آن فرد شما نیستید، به هماهنگ‌کننده‌ی گروه خبر دهید.",
      onAndroid: "این پاسپورت با برنامه‌ی اندروید عضو شده است. یک بار عضویت را در آخرین نسخه‌ی آن برنامه باز کنید؛ بعد از آن همین‌جا هم بازیابی می‌شود.",
      noBackup: "این پاسپورت عضو شده، ولی نسخه‌ی پشتیبانی از آن نیست، پس عضویت بازیابی نمی‌شود.",
      here: "عضویت شما در این مرورگر", unlock: "باز کردن", forget: "حذف از این مرورگر",
      forgetSure: "عضویت از این مرورگر حذف شود؟ با پاسپورت و رمز بازیابی می‌شود.", error: "خطایی پیش آمد: ",
      regWait: (n) => "ثبت روی دفتر کل عمومی: حدود " + n + " دقیقه‌ی دیگر، تا وقتی این صفحه باز است.", regBusy: "در حال ثبت روی دفتر کل عمومی (ساختن اثبات در همین مرورگر، سپس تا یک دقیقه)…",
      regDone: "روی دفتر کل عمومی ثبت شد.", regTime: (s) => " ساختن اثبات " + s + " ثانیه طول کشید.", regLater: "ثبت دو دقیقه‌ی دیگر دوباره امتحان می‌شود", regFail: "ثبت ناموفق بود؛ دو دقیقه‌ی دیگر دوباره امتحان می‌شود",
    },
  };
  let lang = (new URLSearchParams(location.search).get("lang") || (navigator.language || "en")).startsWith("fa") ? "fa" : "en";
  const t = (k, ...a) => { const v = T[lang][k]; return typeof v === "function" ? v(...a) : v; };

  // ---- small helpers
  const $ = (id) => document.getElementById(id);
  const hex = (b) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  const b64 = (b) => btoa(String.fromCharCode(...b));
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const be32 = (n) => { const o = new Uint8Array(32); let v = BigInt(n); for (let i = 31; i >= 0; i--) { o[i] = Number(v & 255n); v >>= 8n; } return o; };
  async function api(method, path, body) {
    const r = await fetch(ENROL + path, { method, headers: body ? { "content-type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined });
    let j = {}; try { j = await r.json(); } catch (e) { }
    return { status: r.status, body: j };
  }
  async function sha256hex(s) { return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))); }

  // ---- the backup's format, exactly as Backup.kt on Android: "v1." + base64(iv ‖ AES-GCM(plain) ‖ tag),
  // key = Argon2id(password, salt = the seed as 32 big-endian bytes; t = 3, m = 64 MiB, p = 1), AAD "PoO-backup-v1"
  const AAD = new TextEncoder().encode("PoO-backup-v1");
  async function keyOf(password, salt) {
    const raw = await PoOLib.argon2id({ password, salt, iterations: 3, memorySize: 65536, parallelism: 1, hashLength: 32, outputType: "binary" });
    return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
  }
  async function seal(plain, password, salt) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const c = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: AAD }, await keyOf(password, salt), new TextEncoder().encode(plain)));
    const out = new Uint8Array(12 + c.length); out.set(iv); out.set(c, 12);
    return "v1." + b64(out);
  }
  async function open(blob, password, salt) {
    if (!blob || !blob.startsWith("v1.")) return null;
    const b = unb64(blob.slice(3));
    try { return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12), additionalData: AAD }, await keyOf(password, salt), b.slice(12))); }
    catch (e) { return null; }
  }

  // ---- the member's secrets, as newMember in enrolment.js and member.rs
  function randScalar() { return PoOCheck.randScalar(); }
  function newMember() {
    const s = randScalar(), salt = randScalar(), rho = randScalar();
    const [px, py] = PoOCheck.mul(G, s);
    const idc = H2(px, py), cm = H4(4n, idc, salt, rho), cn = H2(3n, rho);
    return { s: String(s), salt: String(salt), rho: String(rho), idc: String(idc), cm: String(cm), cn: String(cn) };
  }
  // the readable member number of Decision #59, as member_number in member.rs
  function memberNumber(seed) {
    const B = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
    const v = BigInt(seed) & ((1n << 80n) - 1n);
    const d = []; for (let i = 15; i >= 0; i--) d.push(Number((v >> BigInt(5 * i)) & 31n));
    const check = d.reduce((a, x, i) => a + (i + 1) * x, 0) % 31;
    const s = d.map((x) => B[x]).join("");
    return "ONE-" + s.slice(0, 4) + "-" + s.slice(4, 8) + "-" + s.slice(8, 12) + "-" + s.slice(12, 16) + "-" + B[check];
  }

  // ---- this browser's copy, encrypted with the password (a random salt, the same format)
  async function keep(plain, password) {
    const salt = crypto.getRandomValues(new Uint8Array(32));
    localStorage.setItem(STORE, JSON.stringify({ salt: hex(salt), blob: await seal(plain, password, salt) }));
  }
  async function unlock(password) {
    const k = JSON.parse(localStorage.getItem(STORE) || "null");
    if (!k) return null;
    return open(k.blob, password, Uint8Array.from(k.salt.match(/../g).map((h) => parseInt(h, 16))));
  }

  // ---- screens
  function say(s, kind) { const e = $("status"); e.textContent = s || ""; e.className = kind || ""; if (s) e.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
  function show(id) { for (const s of document.querySelectorAll("section")) s.hidden = s.id !== id; window.scrollTo(0, 0); }
  function card(m) {
    const a = m.attrs || {}, nat = Number(a.natCode || 0);
    const code = String.fromCharCode((nat >> 16) & 255, (nat >> 8) & 255, nat & 255);
    let name = code;
    for (let i = 0; i < A3A2.length; i += 5) if (A3A2.slice(i, i + 3) === code) {
      try { name = new Intl.DisplayNames([lang], { type: "region" }).of(A3A2.slice(i + 3, i + 5)) || code; } catch (e) { }
    }
    const born = new Date(Date.UTC(1900, 0, 1) + Number(a.birthDay || 0) * 86400000), now = new Date();
    let age = now.getUTCFullYear() - born.getUTCFullYear();
    if (now.getUTCMonth() < born.getUTCMonth() || (now.getUTCMonth() === born.getUTCMonth() && now.getUTCDate() < born.getUTCDate())) age--;
    const lo = Math.floor(age / 10) * 10;
    $("c-human").textContent = t("card"); $("c-nat-l").textContent = t("nat"); $("c-nat").textContent = name;
    $("c-age-l").textContent = t("age"); $("c-age").textContent = t("band", lo, lo + 9);
    $("c-wave-l").textContent = t("joined"); $("c-wave").textContent = t("waveOf", Number(m.wave || 1));
    $("c-note").textContent = t("cardNote");
    $("n-label").textContent = t("number"); $("n-value").textContent = m.number || ""; $("n-note").textContent = t("numberNote");
  }
  // The open membership and its password, kept in memory while the page is open, so that the
  // registration's result can be saved into this browser's encrypted copy.
  let open_ = null;
  function finish(m, text, pw) { show("s-done"); $("done-text").textContent = text; card(m); say(""); open_ = { m, pw }; registerWhenDue(); }

  // The passport first, then the password (the founder's test of 3 December 2026): the
  // password is asked once ZKPassport has finished and before anything is sent to the service,
  // so a new membership is never made without its backup.
  async function enrol() {
    $("go").disabled = true; say(t("making"));
    try {
      const info = (await api("GET", "/info")).body;
      const member = newMember();
      const ses = await api("POST", "/session", { via: "zkp" });
      if (ses.status !== 200) throw new Error(ses.body.error || ses.status);
      const customData = await sha256hex("PoO-zkp-bind-v1:" + member.cm + ":" + ses.body.challenge);
      const zk = new ZKP.ZKPassport(location.hostname);
      const qb = await zk.request({
        name: "Proof of One", logo: new URL("../iphone-zkpassport-test/logo.png", location.href).href,
        purpose: "Join Proof of One: prove that your passport is genuine and valid, that you are over 18 and its holder, and share the fields needed to enrol you once.",
        scope: SCOPE, verifierMode: "local", devMode: false, uniqueIdentifierType: 4, allowedVerificationMethods: [100],
      });
      // the same query as reference/zkp-verifier/src/policy.js, which the verifier checks
      let b = qb.gte("age", 18);
      for (const f of ["document_type", "issuing_country", "document_number", "nationality", "fullname", "birthdate", "gender", "expiry_date"]) b = b.disclose(f);
      const r = b.facematch("strict").bind("custom_data", customData).done();
      $("open").href = r.url; $("open").hidden = false;
      const q = ZKP.qrcode(0, "M"); q.addData(r.url); q.make(); $("qr").innerHTML = q.createImgTag(5, 8);
      say(t("wait"));
      const t0 = Date.now(); let tick = null;
      const proving = () => say(t("proving") + t("minutes", Math.floor((Date.now() - t0) / 60000)));
      // the proofs arrive in onSuccess; the SDK may then try its own check in the browser, which
      // cannot run here (the service checks them); its errors after that point are ignored
      let got = false;
      const stop = () => { if (tick) clearInterval(tick); tick = null; };
      r.onRequestReceived(() => say(t("received")));
      r.onGeneratingProof(() => { proving(); stop(); tick = setInterval(proving, 30000); });
      r.onReject(() => { stop(); say(t("rejected"), "no"); $("go").disabled = false; });
      r.onError((e) => { if (got) return; stop(); say(t("error") + e, "no"); $("go").disabled = false; });
      r.onResult(() => { });
      r.onSuccess(async (res) => {
        if (got) return true;
        got = true; stop();
        $("open").hidden = true; $("qr").innerHTML = "";
        show("s-pw"); say("");
        $("next").onclick = async () => {
          const pw = $("pw").value, pw2 = $("pw2").value;
          if (pw.length < 8) return say(t("pwShort"), "no");
          if (pw !== pw2) return say(t("pwDiff"), "no");
          $("next").disabled = true; say(t("checking"));
          try { await afterProof(info, member, ses.body, pw, res); }
          catch (e) { say(t("error") + (e.message || e), "no"); }
          $("next").disabled = false;
        };
        return true;
      });
    } catch (e) { say(t("error") + (e.message || e), "no"); $("go").disabled = false; }
  }

  async function afterProof(info, member, ses, pw, res) {
    const session = ses.session;
    const e = await api("POST", "/zkp/enrol", { session, cm: member.cm, proofs: res.proofs, result: res.result });
    const j = e.body;
    if (e.status === 200) {
      const saved = {
        version: FORMAT, service: ENROL, enrolledDay: ses.today,
        number: memberNumber(j.numberSeed), member, rFace: "0",   // no face commitment on this path (Decision #82); part 2 decides what registration needs
        attrs: { birthDay: j.attrs[0], sexCode: j.attrs[1], natCode: j.attrs[2], expMonth: j.attrs[3] },
        credential: j.credential, msg: j.msg,
        serviceKeys: { K: info.K, A: info.A, keyLeaf: info.keyLeaf },
        registerAfter: Date.now() + 60000 + Math.floor(Math.random() * 9 * 60000),
        wave: j.wave || 1, path: "zkp",
      };
      const plain = JSON.stringify(saved);
      // the backup first (#59), as its second lock (Decision #85), then this browser's copy
      await api("POST", "/backup", { session, backup2: await seal(plain, pw, be32(j.backupSeed)) });
      await keep(plain, pw);
      return finish(saved, t("done"), pw);
    }
    if (e.status === 409 && j.alreadyEnrolled) {
      if (!j.backup2) return say(t("noBackup"), "no");
      // the password was just typed: try it first, then ask
      const plain = await open(j.backup2, pw, be32(j.backupSeed));
      if (plain) { await keep(plain, pw); return finish(JSON.parse(plain), t("restored"), pw); }
      show("s-restore"); say(t("askPw"));
      $("restore").onclick = async () => {
        const p = $("rpw").value; say(t("checking"));
        const pl = await open(j.backup2, p, be32(j.backupSeed));
        if (!pl) return say(t("badPw"), "no");
        await keep(pl, p); finish(JSON.parse(pl), t("restored"), p);
      };
      return;
    }
    if (j.sameName) return say(t("sameName"), "no");
    if (j.enrolledOnAndroid) return say(t("onAndroid"), "no");
    throw new Error(j.error || e.status);
  }


  // ---- registration on the public ledger (Decisions #61, #62), as Registration.kt on Android.
  // A random moment 1–10 minutes after enrolment (registerAfter), while the page is open, the
  // browser proves π_reg (enrolment-circuit/circuits/registration.circom) and sends only
  // (leaf, cn, proof) through the relay; the registry inserts the leaf, and the page reads it
  // back from the ledger before saving. What decides anything is read from the contracts.
  const RELAY = "https://proof-of-one-relay.nemounus.workers.dev";
  const RPC = "https://sepolia.base.org";
  const POLLS = "0x50Bd199Ff42FaBa4b4Bf5C545a84E91003D51F5F";   // deployment 6, as Chain.POLLS
  const SEL = { identity: "2c159a1a", keySetRoot: "3e1d5bb1", leafCount: "30e69fc3", getLeaves: "62ce3a03" };
  const REG = { wasm: "registration.wasm", zkey: "../enrolment-circuit/setup/registration_test.zkey", vkey: "../enrolment-circuit/setup/vkey_test.json" };
  const word = (x) => BigInt(x).toString(16).padStart(64, "0");
  let rpcId = 0;
  async function ethCall(to, data) {
    const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: ++rpcId, method: "eth_call", params: [{ to, data: "0x" + data }, "latest"] }) });
    const j = await r.json();
    if (j.error || typeof j.result !== "string") throw new Error("the network refused the request");
    const h = j.result.slice(2);
    return Array.from({ length: Math.floor(h.length / 64) }, (_, i) => BigInt("0x" + h.slice(i * 64, i * 64 + 64)));
  }
  const address = async (c, sel) => "0x" + (await ethCall(c, sel))[0].toString(16).padStart(40, "0");
  async function findLeaf(registry, leaf) {
    let end = Number((await ethCall(registry, SEL.leafCount))[0]);
    while (end > 0) {
      const start = Math.max(0, end - 100);
      const w = await ethCall(registry, SEL.getLeaves + word(start) + word(end - start));
      const n = Number(w[1]);
      for (let i = n - 1; i >= 0; i--) if (w[2 + i] === BigInt(leaf)) return start + i;
      end = start;
    }
    return null;
  }
  // The inputs of π_reg, as registration_input in native-prover/src/member.rs
  function regInput(m, keySet) {
    const B = (x) => BigInt(x ?? 0);
    const mem = m.member, at = m.attrs, c = m.credential;
    if (H2(3n, B(mem.rho)) !== B(mem.cn)) throw new Error("cn does not match rho");
    const nb = B(at.notBefore);
    const attrHash = PoOLib.poseidon10([B(at.birthDay), B(at.sexCode), B(at.natCode), B(at.expMonth), 0n, 0n, 0n, 0n, nb, B(mem.salt)]);
    const leaf = PoOLib.poseidon3([B(mem.idc), attrHash, B(c.rn)]);
    const s = String;
    return { leaf: s(leaf), cn: s(B(mem.cn)), input: {
      leaf: s(leaf), cn: s(B(mem.cn)), keySetRoot: s(B(keySet.root)), s: s(mem.s),
      birthDay: s(B(at.birthDay)), sexCode: s(B(at.sexCode)), nat: [s(B(at.natCode)), "0", "0"], exp: [s(B(at.expMonth)), "0", "0"], notBefore: s(nb),
      salt: s(B(mem.salt)), rho: s(B(mem.rho)), rn: s(B(c.rn)), epoch: s(B(c.epoch)),
      Ax: s(c.A[0]), Ay: s(c.A[1]), R8x: s(c.R8[0]), R8y: s(c.R8[1]), S: s(B(c.S)),
      keySiblings: keySet.siblings.map(s), keyPathIndex: keySet.pathIndex.map(s) } };
  }
  class NotReady extends Error { }
  async function register(m) {
    const registry = (await address(POLLS, SEL.identity)).toLowerCase();
    const st = await (await fetch(RELAY + "/")).json();
    if (!st.registry) throw new NotReady("the relay accepts no registrations");
    if (String(st.registry).toLowerCase() !== registry) throw new Error("the relay sends registrations to another registry than the polls contract uses");
    const keySet = (await api("GET", "/info")).body.keySet;
    if (!keySet) throw new NotReady("the key set is not published yet");
    if (BigInt(keySet.root) !== (await ethCall(registry, SEL.keySetRoot))[0]) throw new NotReady("the service's key set is not the registry's yet");
    const ri = regInput(m, keySet);
    const t0 = Date.now();
    const { proof, publicSignals } = await snarkjs.groth16.fullProve(ri.input, REG.wasm, REG.zkey);
    const vkey = await (await fetch(REG.vkey)).json();
    if (!(await snarkjs.groth16.verify(vkey, publicSignals, proof)) || publicSignals[0] !== ri.leaf || publicSignals[1] !== ri.cn || publicSignals[2] !== String(BigInt(keySet.root)))
      throw new Error("π_reg did not verify in this browser");
    const ms = Date.now() - t0;
    const b = proof.pi_b;   // the verifier contract takes G2 coordinates in the other order
    const body = { leaf: ri.leaf, cn: ri.cn, a: proof.pi_a.slice(0, 2), b: [[b[0][1], b[0][0]], [b[1][1], b[1][0]]], c: proof.pi_c.slice(0, 2) };
    const r = await fetch(RELAY + "/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (r.status !== 200 && !j.alreadyRegistered) throw new Error(j.error || "the relay answered " + r.status);
    // saved only once the leaf is in the registry on the chain (review of deployment 5, C2)
    let index = null;
    for (let i = 0; i < 12 && index === null; i++) { index = await findLeaf(registry, ri.leaf); if (index === null) await new Promise((ok) => setTimeout(ok, 5000)); }
    if (index === null) throw new Error("the registration is not on the public ledger yet");
    return { leaf: ri.leaf, day: new Date().toISOString().slice(0, 10), registry, tx: j.tx || "", index: String(index), ms };
  }
  let regTimer = null, regBusy = false;
  function registerWhenDue() {
    if (regTimer) clearTimeout(regTimer);
    const o = open_; if (!o) return;
    const m = o.m;
    if (m.registered) return $("reg").textContent = t("regDone");
    const wait = Number(m.registerAfter || 0) - Date.now();
    if (wait > 0) { $("reg").textContent = t("regWait", Math.ceil(wait / 60000)); regTimer = setTimeout(registerWhenDue, Math.min(wait, 60000)); return; }
    if (regBusy) return;
    regBusy = true; $("reg").textContent = t("regBusy");
    register(m).then(async (rec) => {
      const ms = rec.ms; delete rec.ms;
      m.registered = rec;
      await keep(JSON.stringify(m), o.pw);
      $("reg").textContent = t("regDone") + t("regTime", (ms / 1000).toFixed(1));
    }).catch((e) => {
      $("reg").textContent = (e instanceof NotReady ? t("regLater") : t("regFail")) + " (" + (e.message || e) + ")";
      regTimer = setTimeout(registerWhenDue, 120000);
    }).finally(() => { regBusy = false; });
  }

  async function openHere() {
    say(t("checking"));
    const pw = $("hpw").value;
    const plain = await unlock(pw);
    if (!plain) return say(t("badPw"), "no");
    finish(JSON.parse(plain), "", pw);
  }

  function texts() {
    document.documentElement.lang = lang; document.documentElement.dir = lang === "fa" ? "rtl" : "ltr";
    for (const e of document.querySelectorAll("[data-t]")) e.textContent = t(e.dataset.t);
    for (const e of document.querySelectorAll("[data-p]")) e.placeholder = t(e.dataset.p);
  }
  window.addEventListener("DOMContentLoaded", () => {
    texts();
    $("lang").onclick = () => { lang = lang === "fa" ? "en" : "fa"; texts(); };
    $("go").onclick = enrol;
    $("unlock").onclick = openHere;
    $("forget").onclick = () => { if (confirm(t("forgetSure"))) { localStorage.removeItem(STORE); show("s-start"); } };
    show(localStorage.getItem(STORE) ? "s-here" : "s-start");
  });
  // for tests
  window.PoOiPhone = { newMember, memberNumber, seal, open, be32, regInput, register };
})();
