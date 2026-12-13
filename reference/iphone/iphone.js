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
      consentStep: "Information and consent", consentSummary: "This pilot tests an open-source, non-commercial polling system: each real person answers once, nobody can see who answered what, and anyone can check the count. About 100 volunteers try it with their own passport. The questions are harmless, everything runs on a test network, and taking part is voluntary and free.\n• The software has not yet been reviewed by independent experts and may contain mistakes. Finding them is part of the pilot's purpose.\n• On Android, the app reads your passport's chip and takes a selfie. On an iPhone, you use a web page and the free ZKPassport app. Then you choose a password and answer the polls.\n• On Android, your passport data and your face never leave your phone. On an iPhone, your name, date of birth, sex, nationality and passport number pass through the pilot's services for a moment and are not stored. The ZKPassport app is made by a company separate from this project; it keeps a list of verifications on your phone that you can delete.\n• Only a few random-looking codes, to stop a second enrolment, and an encrypted backup of your membership are kept. All of it is deleted at the latest 30 days after the pilot ends. Your answers are encrypted, and nobody can read them.\n• Do not lose your password: nobody, not even the project, can recover it. With your passport and your password you can open your membership on another phone, Android or iPhone. Whoever knows your password can see your answers.\n• Keep the pilot private: do not talk about it outside the group, do not send screenshots, and do not give your member number to anyone.\n• If the internet is restricted where you are, use a VPN throughout the pilot.\n• You can stop at any time, without giving a reason.",
      consentRead: "Read the full text", consentAgree: "I am 18 or older, the passport is my own, I have read this summary, and I take part voluntarily.", consentFirst: "Please read the summary and tick the box first.",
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
      cardNote: "Only you see this card, here. Please do not take screenshots of this page.",
      showNumber: "Show my member number", hideNumber: "Hide my member number",
      backupFail: "Your membership was made, but its backup could not be stored yet. Do not close this page: tap \"Store the backup again\". Without the backup, the membership cannot be restored if this browser loses it.",
      backupRetry: "Store the backup again",
      backupGone: "The backup of this membership was not stored. It cannot be restored if this browser loses it. Tap \"Finish storing the backup\": it needs your passport in ZKPassport once more.",
      finishBtn: "Finish storing the backup",
      busyHere: "This browser already holds a membership. Open it first, or remove it from this browser, before starting a new one.",
      otherPassport: "This membership was made with another passport. Use the same passport to finish it.",
      finishPending: "Your enrolment was not finished on this browser. Tick the box and tap Start: ZKPassport will ask for your passport once more, and the same membership will be finished.",
      orphan: "This passport is enrolled, but its backup was never stored, so it cannot be restored. Contact the coordinator.",
      askPw: "This passport is already enrolled. Enter its password to restore the membership.", restore: "Restore", badPw: "Wrong password.",
      sameName: "Someone with the same name, birth date, sex and nationality is already a member. If that is not you, tell the group's coordinator.",
      onAndroid: "This passport is enrolled with the Android app. Open the membership there once with the latest version; after that it can be restored here too.",
      noBackup: "This passport is enrolled, but no backup is kept, so the membership cannot be restored.",
      here: "Your membership on this browser", unlock: "Open", forget: "Remove from this browser",
      forgetSure: "Remove the membership from this browser? It can be restored with your passport and password. A registration on the public ledger that was already sent stays.", error: "Something went wrong: ",
      regWait: (n) => "Registration on the public ledger: in about " + n + " min, while this page is open.", regBusy: "Registering on the public ledger (making the proof in this browser, then up to a minute)…",
      regDone: "Registered on the public ledger.", regTime: (s) => " The proof took " + s + " s.", regLater: "Registration will be tried again in two minutes", regFail: "Registration failed; it will be tried again in two minutes",
      polls: "Polls", back: "Back",
      catProject: "About the project", catProjectDesc: "Your view of this app and the pilot", catSocial: "Social and sports", catSocialDesc: "Everyday life, sport and leisure",
      catRegional: "Regional polls", catRegionalDesc: "About where you live, without naming any place", catAgenda: "Topics of the next polls", catAgendaDesc: "Choose what the next polls will ask about",
      catActive: (n) => n + " open", catEmpty: "There are no polls in this group yet.", loading: "Reading the polls from the public ledger…", noPolls: "No polls yet.",
      gOpen: "Open, not answered yet", gAnswered: "Answered, still open (you can change your answer)", gDone: "Finished",
      closes: (d) => "Closes " + d, closed: (d) => "Closed " + d, notOpen: (d) => "Opens " + d,
      unverified: "The poll's text could not be checked against the ledger, so it is not shown.",
      recordedAs: (o) => "Your recorded answer: " + o + " (shown on this phone only)", recNone: "You have not answered yet.",
      recForeign: "A ballot is recorded for this membership, but it was not made with this membership's secret, so it cannot be changed here.",
      choose: "Choose an answer first.", same: "That is already your recorded answer.", send: "Send my answer", change: "Change my answer",
      vProving: "Making the proof in this browser (a few seconds)…", sending: "Sending through the relay…", confirming: "Waiting for the public ledger (up to a minute)…",
      voted: "Recorded on the public ledger; it opens to the answer you chose.", notYet: "Sent, but not in a block yet. Open the poll again in a minute.",
      differs: "The recorded ballot does not open to your answer.", late: "This membership was issued after the poll opened.", notEligible: "This poll's rules do not include this membership.",
      notRegistered: "Your membership is not registered on the public ledger yet; keep this page open for a few minutes.",
      waitCount: "Closed; waiting for the count.", withheld: "Closed; the result was not published.",
      took: (v, n, pct) => v + " of " + n + " members took part (" + pct + "%)", changes: (c) => "Answers changed: " + c,
      counted: (o) => "Your answer is counted: " + o + " (shown on this phone only)", proofTime: (s) => " The proof took " + s + " s.",
    },
    fa: {
      consentStep: "اطلاعات و رضایت", consentSummary: "این پروژه یک سامانه‌ی متن‌باز و غیرتجاری برای نظرسنجی است که در آن هر انسان واقعی فقط یک بار پاسخ می‌دهد، هیچ‌کس نمی‌بیند چه کسی چه پاسخی داده، و هر کسی می‌تواند شمارش را بررسی کند. در این آزمایش حدود ۱۰۰ داوطلب کل مراحل را با پاسپورت خودشان امتحان می‌کنند. پرسش‌ها بی‌خطرند، همه چیز روی یک شبکه‌ی آزمایشی است، و شرکت داوطلبانه و رایگان است.\n• نرم‌افزار هنوز توسط کارشناسان مستقل بازبینی نشده است و ممکن است اشتباه داشته باشد. پیدا کردن همین اشتباه‌ها بخشی از هدف آزمایش است.\n• در اندروید، برنامه تراشه‌ی پاسپورت را می‌خواند و یک سلفی می‌گیرد. در آیفون، از یک صفحه‌ی وب و برنامه‌ی رایگان ZKPassport استفاده می‌کنید. بعد یک رمز انتخاب می‌کنید و به نظرسنجی‌ها پاسخ می‌دهید.\n• در اندروید، اطلاعات پاسپورت و چهره‌ی شما از گوشی بیرون نمی‌رود. در آیفون، نام، تاریخ تولد، جنسیت، ملیت و شماره‌ی پاسپورت برای یک لحظه از سرویس‌های آزمایش می‌گذرد و ذخیره نمی‌شود. سازنده‌ی برنامه‌ی ZKPassport شرکتی جدا از این پروژه است. این برنامه فهرستی از تأییدها روی گوشی نگه می‌دارد که می‌توانید پاکش کنید.\n• فقط چند کد تصادفی‌نما برای جلوگیری از ثبت‌نام دوباره، و یک نسخه‌ی پشتیبان رمزدار از عضویت شما نگه داشته می‌شود. همه‌ی این‌ها حداکثر ۳۰ روز پس از پایان آزمایش پاک می‌شود. پاسخ‌های شما رمزنگاری‌شده‌اند و هیچ‌کس نمی‌تواند آن‌ها را بخواند.\n• رمزتان را گم نکنید: هیچ‌کس، حتی پروژه، نمی‌تواند آن را بازیابی کند. با پاسپورت و رمزتان می‌توانید عضویت را روی گوشی دیگری، اندروید یا آیفون، باز کنید. هر کس رمزتان را بداند می‌تواند پاسخ‌هایتان را ببیند.\n• آزمایش را خصوصی نگه دارید: بیرون از گروه درباره‌اش صحبت نکنید، اسکرین‌شات نفرستید، و شماره‌ی عضویت‌تان را به کسی ندهید.\n• اگر اینترنت جایی که هستید محدود است، در کل آزمایش از VPN استفاده کنید.\n• هر وقت خواستید می‌توانید کنار بکشید، بدون این‌که دلیلی بگویید.",
      consentRead: "خواندن متن کامل", consentAgree: "۱۸ سال یا بیشتر دارم، پاسپورت مال خودم است، این خلاصه را خوانده‌ام، و داوطلبانه شرکت می‌کنم.", consentFirst: "لطفاً اول خلاصه را بخوانید و تیک موافقت را بزنید.",
      title: "نسخه‌ی آیفون (آزمایشی)",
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
      cardNote: "این کارت را فقط خودتان، همین‌جا، می‌بینید. لطفاً از این صفحه اسکرین‌شات نگیرید.",
      showNumber: "نمایش شماره‌ی عضویت", hideNumber: "پنهان کردن شماره‌ی عضویت",
      backupFail: "عضویت شما ساخته شد، ولی نسخه‌ی پشتیبانش هنوز ذخیره نشده است. این صفحه را نبندید و «ذخیره‌ی دوباره‌ی پشتیبان» را بزنید. بدون پشتیبان، اگر این مرورگر عضویت را پاک کند، بازیابی نمی‌شود.",
      backupRetry: "ذخیره‌ی دوباره‌ی پشتیبان",
      backupGone: "نسخه‌ی پشتیبان این عضویت ذخیره نشده است. اگر این مرورگر آن را پاک کند، بازیابی نمی‌شود. دکمه‌ی «تکمیل ذخیره‌ی پشتیبان» را بزنید؛ لازم است پاسپورتتان را یک بار دیگر در زدکی‌پاسپورت بخوانید.",
      finishBtn: "تکمیل ذخیره‌ی پشتیبان",
      busyHere: "این مرورگر از قبل یک عضویت دارد. پیش از شروع عضویت تازه، اول آن را باز کنید یا از این مرورگر حذفش کنید.",
      otherPassport: "این عضویت با پاسپورت دیگری ساخته شده است. برای تکمیل آن از همان پاسپورت استفاده کنید.",
      finishPending: "عضویت شما در این مرورگر کامل نشده است. گزینه‌ی موافقت را علامت بزنید و «شروع» را بزنید؛ زدکی‌پاسپورت یک بار دیگر پاسپورتتان را می‌خواهد و همان عضویت کامل می‌شود.",
      orphan: "این پاسپورت عضو شده، ولی نسخه‌ی پشتیبانش هیچ‌وقت ذخیره نشده، پس بازیابی نمی‌شود. با هماهنگ‌کننده تماس بگیرید.",
      askPw: "این پاسپورت قبلاً عضو شده است. رمزش را وارد کنید تا عضویت بازیابی شود.", restore: "بازیابی", badPw: "رمز اشتباه است.",
      sameName: "فردی با همین نام، تاریخ تولد، جنسیت و ملیت پیش‌تر عضو شده است. اگر آن فرد شما نیستید، به هماهنگ‌کننده‌ی گروه خبر دهید.",
      onAndroid: "این پاسپورت با برنامه‌ی اندروید عضو شده است. یک بار عضویت را در آخرین نسخه‌ی آن برنامه باز کنید؛ بعد از آن همین‌جا هم بازیابی می‌شود.",
      noBackup: "این پاسپورت عضو شده، ولی نسخه‌ی پشتیبانی از آن نیست، پس عضویت بازیابی نمی‌شود.",
      here: "عضویت شما در این مرورگر", unlock: "باز کردن", forget: "حذف از این مرورگر",
      forgetSure: "عضویت از این مرورگر حذف شود؟ با پاسپورت و رمز بازیابی می‌شود. ثبتی که روی دفتر کل عمومی فرستاده شده باشد، می‌ماند.", error: "خطایی پیش آمد: ",
      regWait: (n) => "ثبت روی دفتر کل عمومی: حدود " + n + " دقیقه‌ی دیگر، تا وقتی این صفحه باز است.", regBusy: "در حال ثبت روی دفتر کل عمومی (ساختن اثبات در همین مرورگر، سپس تا یک دقیقه)…",
      regDone: "روی دفتر کل عمومی ثبت شد.", regTime: (s) => " ساختن اثبات " + s + " ثانیه طول کشید.", regLater: "ثبت دو دقیقه‌ی دیگر دوباره امتحان می‌شود", regFail: "ثبت ناموفق بود؛ دو دقیقه‌ی دیگر دوباره امتحان می‌شود",
      polls: "نظرسنجی‌ها", back: "بازگشت",
      catProject: "درباره‌ی پروژه", catProjectDesc: "نظر شما درباره‌ی همین برنامه و آزمایش", catSocial: "اجتماعی - ورزشی", catSocialDesc: "زندگی روزمره، ورزش و سرگرمی",
      catRegional: "نظرسنجی‌های منطقه‌ای", catRegionalDesc: "درباره‌ی جایی که زندگی می‌کنید، بدون نام بردن از جایی", catAgenda: "انتخاب موضوع نظرسنجی‌های آینده", catAgendaDesc: "انتخاب کنید نظرسنجی‌های بعدی درباره‌ی چه باشند",
      catActive: (n) => n + " فعال", catEmpty: "هنوز نظرسنجی‌ای در این گروه نیست.", loading: "خواندن نظرسنجی‌ها از دفتر کل عمومی…", noPolls: "هنوز نظرسنجی‌ای نیست.",
      gOpen: "باز، هنوز پاسخ نداده‌اید", gAnswered: "پاسخ داده‌اید، هنوز باز (می‌توانید پاسخ را عوض کنید)", gDone: "پایان‌یافته",
      closes: (d) => "پایان: " + d, closed: (d) => "بسته شد: " + d, notOpen: (d) => "شروع: " + d,
      unverified: "متن این نظرسنجی با دفتر کل تطبیق داده نشد، پس نشان داده نمی‌شود.",
      recordedAs: (o) => "پاسخ ثبت‌شده‌ی شما: " + o + " (فقط روی همین گوشی دیده می‌شود)", recNone: "هنوز پاسخ نداده‌اید.",
      recForeign: "برای این عضویت پاسخی ثبت شده، ولی با رمز این عضویت ساخته نشده است؛ پس این‌جا قابل تغییر نیست.",
      choose: "اول یک پاسخ انتخاب کنید.", same: "این همان پاسخ ثبت‌شده‌ی شماست.", send: "فرستادن پاسخ", change: "تغییر پاسخ",
      vProving: "ساختن اثبات در همین مرورگر (چند ثانیه)…", sending: "فرستادن از طریق سرویس واسطه…", confirming: "منتظر دفتر کل عمومی (تا یک دقیقه)…",
      voted: "روی دفتر کل عمومی ثبت شد و به همان پاسخی باز می‌شود که انتخاب کردید.", notYet: "فرستاده شد، ولی هنوز در بلاک نیامده. یک دقیقه‌ی دیگر نظرسنجی را دوباره باز کنید.",
      differs: "پاسخ ثبت‌شده با انتخاب شما یکی نیست.", late: "این عضویت بعد از شروع این نظرسنجی صادر شده است.", notEligible: "قواعد این نظرسنجی شامل این عضویت نمی‌شود.",
      notRegistered: "عضویت شما هنوز روی دفتر کل عمومی ثبت نشده است؛ این صفحه را چند دقیقه باز نگه دارید.",
      waitCount: "بسته شد؛ منتظر شمارش.", withheld: "بسته شد؛ نتیجه منتشر نشد.",
      took: (v, n, pct) => v + " نفر از " + n + " عضو شرکت کردند (" + pct + "٪)", changes: (c) => "پاسخ‌های عوض‌شده: " + c,
      counted: (o) => "پاسخ شما شمرده شد: " + o + " (فقط روی همین گوشی دیده می‌شود)", proofTime: (s) => " ساختن اثبات " + s + " ثانیه طول کشید.",
    },
  };
  Object.assign(T, root_texts());
  function root_texts() { return (typeof PoOTexts !== "undefined" && PoOTexts) || {}; }
  // the app's eight languages (L10n.LANGS on Android); the choice is remembered in this browser
  const ALL = [["en", "English"], ["fa", "فارسی"], ["ar", "العربية"], ["fr", "Français"], ["es", "Español"], ["de", "Deutsch"], ["ru", "Русский"], ["zh", "中文"]];
  // only the languages a native reader has checked are offered (Decision #90); the others stay in texts.js
  const READ = ["en", "fa"];
  const LANGS = ALL.filter((l) => READ.includes(l[0]));
  const pick = (x) => { x = String(x || "").slice(0, 2).toLowerCase(); return LANGS.some((l) => l[0] === x) ? x : null; };
  let saved = null; try { saved = localStorage.getItem("poo-lang"); } catch (e) { }
  let lang = pick(new URLSearchParams(location.search).get("lang")) || pick(saved) || pick(navigator.language) || "en";
  const t = (k, ...a) => { const v = (T[lang] && T[lang][k] !== undefined) ? T[lang][k] : T.en[k]; return typeof v === "function" ? v(...a) : v; };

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
    // the member number is shown only on request, and hidden again on leaving (review of v0.22, M4)
    $("n-label").textContent = t("number"); $("n-value").textContent = m.number || ""; $("n-note").textContent = t("numberNote");
    $("n-box").hidden = true; $("n-show").textContent = t("showNumber");
    $("n-show").onclick = () => { const h = !$("n-box").hidden; $("n-box").hidden = h; $("n-show").textContent = t(h ? "showNumber" : "hideNumber"); };
  }
  // The open membership and its password, kept in memory while the page is open, so that the
  // registration's result can be saved into this browser's encrypted copy.
  let open_ = null;
  function finish(m, text, pw) {
    $("n-box").hidden = true; $("n-show").textContent = t("showNumber"); show("s-done"); $("done-text").textContent = text; card(m); say(""); open_ = { m, pw };
    $("bfinish").hidden = m.backupStored !== false; $("bfinish").textContent = t("finishBtn");
    registerWhenDue();
  }
  // An enrolment to finish with the SAME secrets (review of v0.22, H1): a membership whose backup
  // was not stored, or an enrolment whose answer never arrived. The service finishes it only for
  // the commitment it was made for, which keeps one registration per passport.
  let resume = null;
  function finishLater(m, pw) {
    resume = { m, pw };
    $("bfinish").hidden = true; $("n-box").hidden = true;
    show("s-start"); $("go").disabled = !$("agree").checked; say(t("finishPending"));
  }

  // The passport first, then the password (the founder's test of 3 December 2026): the
  // password is asked once ZKPassport has finished and before anything is sent to the service,
  // so a new membership is never made without its backup.
  async function enrol() {
    if (!$("agree").checked) return say(t("consentFirst"), "no");   // consent on the summary v0.8 (docs/pilot/consent-v0.8-summary*.md)
    // never overwrite a membership this browser holds, for example from another tab (H1 completed, review M1)
    if (!resume && localStorage.getItem(STORE)) return say(t("busyHere"), "no");
    $("go").disabled = true; say(t("making"));
    try {
      const info = (await api("GET", "/info")).body;
      const member = resume ? resume.m.member : newMember();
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
      r.onSuccess(async (res) => {
        if (got) return true;
        got = true; stop();
        $("open").hidden = true; $("qr").innerHTML = "";
        show("s-pw"); say("");
        // a fresh password screen: an earlier attempt may have hidden Continue (review of v0.22, H1)
        $("next").hidden = false; $("bretry").hidden = true;
        for (const id of ["pw", "pw2"]) { $(id).disabled = false; $(id).value = ""; }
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
    // The secrets are kept in this browser BEFORE they are sent, so that a lost answer can be
    // finished later with the same commitment (review of v0.22, H1).
    const fresh = !resume;
    let wrote = null;
    if (fresh) {
      const pending = { version: FORMAT, service: ENROL, pending: true, member, enrolledDay: ses.today, path: "zkp" };
      await keep(JSON.stringify(pending), pw);
      wrote = localStorage.getItem(STORE);
      // a second tap on Continue after a lost answer is then a finish, and never removes these secrets
      resume = { m: pending, pw };
    }
    const e = await api("POST", "/zkp/enrol", { session, cm: member.cm, proofs: res.proofs, result: res.result });
    const j = e.body;
    // a refusal: nothing was made for these secrets, so they are not kept (a restore keeps its own copy)
    // only the record this attempt wrote, and only if nothing else replaced it meanwhile (review M1)
    if (fresh && e.status >= 400 && e.status < 500) { if (localStorage.getItem(STORE) === wrote) localStorage.removeItem(STORE); resume = null; }
    // finishing: only the same membership, from the same passport (review M2)
    if (!fresh && e.status === 200) {
      const had0 = resume && resume.m.credential ? resume.m : null;
      const same = j.resumed === true && (!had0 || JSON.stringify(had0.attrs) === JSON.stringify({ birthDay: j.attrs[0], sexCode: j.attrs[1], natCode: j.attrs[2], expMonth: j.attrs[3] }));
      if (!same) return say(t("otherPassport"), "no");
    }
    if (e.status === 409 && j.otherPassport) return say(t("otherPassport"), "no");
    if (e.status === 200) {
      // a membership that only lacked its backup keeps everything it had (its credential is for the
      // same commitment, so a new one changes nothing); otherwise the new credential is kept
      const had = resume && resume.m.credential ? resume.m : null;
      resume = null;
      const saved = had || {
        version: FORMAT, service: ENROL, enrolledDay: ses.today,
        number: memberNumber(j.numberSeed), member, rFace: "0",   // no face commitment on this path (Decision #82); part 2 decides what registration needs
        attrs: { birthDay: j.attrs[0], sexCode: j.attrs[1], natCode: j.attrs[2], expMonth: j.attrs[3] },
        credential: j.credential, msg: j.msg,
        serviceKeys: { K: info.K, A: info.A, keyLeaf: info.keyLeaf },
        registerAfter: Date.now() + 60000 + Math.floor(Math.random() * 9 * 60000),
        wave: j.wave || 1, path: "zkp",
      };
      // This browser's copy first, so that nothing is lost if the backup fails; then the backup
      // (#59) as its second lock (Decision #85), checked and retried while the session lives
      // (review of v0.22, H1). Registration is scheduled only once the backup is stored; a membership
      // reopened later without one is registered, with a warning.
      saved.backupStored = false;
      await keep(JSON.stringify(saved), pw);
      const sealed = await seal(JSON.stringify({ ...saved, backupStored: true }), pw, be32(j.backupSeed));
      const store = async () => {
        for (let i = 0; i < 3; i++) {
          const b = await api("POST", "/backup", { session, backup2: sealed }).catch(() => ({ status: 0, body: {} }));
          if (b.status === 200 || (b.status === 409 && /already kept/.test(b.body.error || ""))) return true;
          if (b.status === 410) return null;   // the session expired: a retry cannot succeed (fixes review, N2)
          await new Promise((ok) => setTimeout(ok, 3000));
        }
        return false;
      };
      const stored = async () => { saved.backupStored = true; await keep(JSON.stringify(saved), pw); finish(saved, t("done"), pw); };
      const r0 = await store();
      if (r0) return stored();
      // the session expired: the membership stays in this browser, without a backup (fixes review, N2)
      const expired = () => { $("next").hidden = true; finish(saved, t("done"), pw); };
      if (r0 === null) return expired();
      say(t("backupFail"), "no");
      // a button of its own, so that a language switch does not turn it back into "Continue" (fixes review, N5)
      $("next").hidden = true; $("pw").disabled = true; $("pw2").disabled = true;
      $("bretry").hidden = false; $("bretry").textContent = t("backupRetry");
      $("bretry").onclick = async () => {
        $("bretry").disabled = true; say(t("checking"));
        try {
          const r = await store();
          if (r) { $("bretry").hidden = true; return stored(); }
          if (r === null) { $("bretry").hidden = true; return expired(); }
          say(t("backupFail"), "no");
        } catch (e) { say(t("error") + (e.message || e), "no"); }
        finally { $("bretry").disabled = false; }
      };
      return;
    }
    if (e.status === 409 && j.alreadyEnrolled) {
      if (!j.backup2) return say(t(j.orphan ? "orphan" : "noBackup"), "no");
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
  const POLLS = "0x5E92C1fe31d5EAB443A69B78C3fF1fe96e3ac0Ff";   // deployment 8 (Decision #91), as Chain.POLLS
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
  async function register(m, cancelled = () => false) {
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
    if (cancelled()) throw new Error("cancelled: the membership was removed from this browser");
    const r = await fetch(RELAY + "/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (r.status !== 200 && !j.alreadyRegistered) throw new Error(j.error || "the relay answered " + r.status);
    // saved only once the leaf is in the registry on the chain (review of deployment 5, C2)
    let index = null;
    for (let i = 0; i < 12 && index === null; i++) { index = await findLeaf(registry, ri.leaf); if (index === null) await new Promise((ok) => setTimeout(ok, 5000)); }
    if (index === null) throw new Error("the registration is not on the public ledger yet");
    return { leaf: ri.leaf, day: new Date().toISOString().slice(0, 10), registry, tx: j.tx || "", index: String(index), ms };
  }
  let regTimer = null, regBusy = false, regEpoch = 0;   // regEpoch: a removal cancels a registration in flight (review of v0.22, M2)
  function registerWhenDue() {
    if (regTimer) clearTimeout(regTimer);
    const o = open_; if (!o) return;
    const m = o.m;
    if (m.registered) { $("pollsBtn").hidden = false; return $("reg").textContent = t("regDone"); }
    if (m.backupStored === false && !m._warned) { m._warned = true; say(t("backupGone"), "no"); }
    const wait = Number(m.registerAfter || 0) - Date.now();
    if (wait > 0) { $("reg").textContent = t("regWait", Math.ceil(wait / 60000)); regTimer = setTimeout(registerWhenDue, Math.min(wait, 60000)); return; }
    if (regBusy) return;
    regBusy = true; $("reg").textContent = t("regBusy");
    const epoch = regEpoch;
    register(m, () => epoch !== regEpoch).then(async (rec) => {
      if (epoch !== regEpoch) return;
      const ms = rec.ms; delete rec.ms;
      m.registered = rec;
      // the current password: finishing the backup meanwhile may have set a new one (review of v0.22, H1)
      await keep(JSON.stringify(m), open_ && open_.m === m ? open_.pw : o.pw);
      $("reg").textContent = t("regDone") + t("regTime", (ms / 1000).toFixed(1)); $("pollsBtn").hidden = false;
    }).catch((e) => {
      $("reg").textContent = (e instanceof NotReady ? t("regLater") : t("regFail")) + " (" + (e.message || e) + ")";
      if (epoch !== regEpoch) return;
      regTimer = setTimeout(registerWhenDue, 120000);
    }).finally(() => { regBusy = false; });
  }

  // ---- the polls and answering (part 2b), as PollsActivity.kt and VoteActivity.kt on Android.
  // Everything that decides what the browser encrypts, proves or shows is read from the
  // contracts; the relay supplies only the poll texts (accepted only if their Keccak-256 is the
  // poll's metadataHash) and the public lists of members and revocations, checked against the
  // roots read from the chain. There is no face check before a ballot on this path (Decision #82).
  const PSEL = { getPoll: "1a8cbcaa", contextHash: "2a9fdb1b", revocation: "8597a9c3", root: "ebf0c717", ballots: "ff3aa422",
    getResult: "995e4339", distinctVoters: "bf1be786", totalSubmissions: "78850c68" };
  const STATES = ["None", "Open", "Published", "Final", "Withheld", "Rejected"];
  // 10 slots per ballot (Decision #91); the key is kept gzipped in the repository (25 MB upload limit)
  const BALLOT = { wasm: "../phone-bench/ballot.wasm?v=91", zkeyGz: "../ballot-circuit/setup/ballot_test.zkey.gz?v=91", vkey: "../ballot-circuit/setup/vkey_test.json?v=91" };
  let zkeyMem = null;
  async function ballotZkey() {
    if (zkeyMem) return zkeyMem;
    const r = await fetch(BALLOT.zkeyGz);
    if (!r.ok) throw new Error("the ballot key could not be loaded (" + r.status + ")");
    let data = new Uint8Array(await r.arrayBuffer());
    // gzip unless the server already unpacked it (Content-Encoding)
    if (data[0] === 0x1f && data[1] === 0x8b && typeof DecompressionStream === "undefined") throw new Error("this browser is too old for the ballot proof (iOS 16.4 or later is needed)");
    if (data[0] === 0x1f && data[1] === 0x8b) data = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
    return (zkeyMem = { type: "mem", data });
  }
  const hexw = (x) => x.toString(16).padStart(64, "0");
  async function chainPoll(pollId) {
    const w = await ethCall(POLLS, PSEL.getPoll + word(pollId));
    if (w.length < 21) throw new Error("unexpected poll record");
    const numOptions = Number(w[20]);   // Decision #91: last field of the record
    if (!(numOptions >= 2 && numOptions <= 10)) throw new Error("unexpected number of options");
    const ctx = (await ethCall(POLLS, PSEL.contextHash + word(pollId)))[0];
    return { pollId: String(pollId), PK: [String(w[4]), String(w[5])], policy: { maxBirthDay: String(w[6]), minBirthDay: String(w[7]), minExpiryMonth: String(w[8]), requiredNat: String(w[9]) },
      maxRevotes: Number(w[10]), openTime: String(w[11]), closeTime: String(w[12]), metadataHash: hexw(w[13]), state: STATES[Number(w[19])] || String(w[19]), ctxHash: String(ctx), numOptions };
  }
  async function slot(pollId, nf) {
    const w = await ethCall(POLLS, PSEL.ballots + word(pollId) + word(nf));
    return { ballotHash: hexw(w[0]).slice(0, 56), count: Number(w[1]) };
  }
  // The relay reads the ledger through a public node, which sometimes fails for a moment
  // (3 December 2026: "the relay could not reach the network"): a read is tried three times.
  async function relayGet(path) {
    for (let i = 0; ; i++) {
      const r = await fetch(RELAY + path); const j = await r.json().catch(() => ({}));
      if (r.ok) return j;
      if (i >= 2 || r.status < 500) throw new Error((j.error || "the relay answered " + r.status) + " [" + path.split("?")[0] + "]");
      await new Promise((ok) => setTimeout(ok, 3000 * (i + 1)));
    }
  }
  const textOf = (txt) => (txt ? txt[lang] || txt.en : null);
  // local time as yyyy-MM-dd HH:mm, as on Android
  const when = (sec) => { const d = new Date(Number(sec) * 1000), z = (n) => String(n).padStart(2, "0");
    return "\u2066" + d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate()) + " " + z(d.getHours()) + ":" + z(d.getMinutes()) + "\u2069"; };

  // Two screens, as PollsActivity.kt: the categories (with the number of open polls), then one
  // category's polls in three groups. The category is part of each poll's verified text.
  const CATS = [["project", "catProject", "catProjectDesc"], ["social", "catSocial", "catSocialDesc"],
    ["regional", "catRegional", "catRegionalDesc"], ["agenda", "catAgenda", "catAgendaDesc"]];
  let pollItems = null, curCat = null;
  async function loadPolls() {
    const o = open_;
    const r = await relayGet("/polls");
    if (String(r.polls).toLowerCase() !== POLLS.toLowerCase()) throw new Error("the relay serves another polls contract than this page's");
    const items = [], now = Date.now() / 1000;
    for (const e of r.entries || []) {
      const p = await chainPoll(e.pollId);
      if (p.state === "None" || PoOBallot.keccakText(e.textJson || "") !== p.metadataHash) continue;   // not the poll's text: not listed
      const full = JSON.parse(e.textJson), txt = textOf(full);
      const nf = PoOBallot.nullifier(p.pollId, o.m.member.s);
      const answered = (await slot(p.pollId, nf)).count > 0;
      items.push({ p, category: full.category || "project", question: txt.question, answered,
        open: p.state === "Open" && now < Number(p.closeTime) });   // as PollsActivity: not yet open counts as open
    }
    return items;
  }
  function row(title, sub, extra, onclick) {
    const b = document.createElement("button"); b.className = "row";
    const q = document.createElement("div"); q.textContent = title;
    if (extra) { const x = document.createElement("span"); x.className = "badge"; x.textContent = extra; q.appendChild(x); }
    const d = document.createElement("div"); d.className = "note"; d.textContent = sub;
    b.append(q, d); b.onclick = onclick; return b;
  }
  async function showPolls(cat, reload) {
    const o = open_; if (!o) return;
    curCat = cat || null;
    show("s-polls"); $("plist").innerHTML = "";
    $("ptitle").textContent = curCat ? t(CATS.find((c) => c[0] === curCat)[1]) : t("polls");
    if (!o.m.registered) return say(t("notRegistered"), "no");
    try {
      if (!pollItems || reload !== false) { say(t("loading")); pollItems = await loadPolls(); }
      say("");
      const now = Date.now() / 1000;
      if (!curCat) {
        for (const [code, title, desc] of CATS) {
          const n = pollItems.filter((i) => i.category === code && i.open).length;
          $("plist").appendChild(row(t(title), t(desc), n ? t("catActive", n) : null, () => showPolls(code, false)));
        }
        return;
      }
      const items = pollItems.filter((i) => i.category === curCat);
      if (!items.length) return say(t("catEmpty"));
      const groups = [["gOpen", items.filter((i) => i.open && !i.answered)], ["gAnswered", items.filter((i) => i.open && i.answered)], ["gDone", items.filter((i) => !i.open)]];
      for (const [g, list] of groups) {
        if (!list.length) continue;
        const h = document.createElement("h3"); h.textContent = t(g); $("plist").appendChild(h);
        for (const i of list) {
          const sub = i.open ? (Number(i.p.openTime) > now ? t("notOpen", when(i.p.openTime)) : t("closes", when(i.p.closeTime))) : t("closed", when(i.p.closeTime));
          $("plist").appendChild(row(i.question, sub, null, () => showPoll(i.p.pollId)));
        }
      }
    } catch (e) { say(t("error") + (e.message || e), "no"); }
  }

  // The poll as the browser may rely on it (verifiedState in VoteActivity.kt).
  async function verifiedState(pollId, nf) {
    const p = await chainPoll(pollId);
    if (p.state === "None") throw new Error("no such poll");
    const identity = await address(POLLS, SEL.identity), revAddr = await address(POLLS, PSEL.revocation);
    const n = Number((await ethCall(identity, SEL.leafCount))[0]);
    const idRoot = String((await ethCall(identity, PSEL.root))[0]), revRoot = String((await ethCall(revAddr, PSEL.root))[0]);
    const b = await slot(pollId, nf);
    const closedNow = p.state !== "Open" || Date.now() / 1000 >= Number(p.closeTime);
    let stats = null, result = null;
    if (closedNow) stats = { voters: Number((await ethCall(POLLS, PSEL.distinctVoters + word(pollId)))[0]), submissions: Number((await ethCall(POLLS, PSEL.totalSubmissions + word(pollId)))[0]), members: n };
    if (p.state === "Final") result = (await ethCall(POLLS, PSEL.getResult + word(pollId))).slice(0, p.numOptions).map(Number);
    const s = await relayGet("/state?poll=" + pollId);
    if (String(s.polls).toLowerCase() !== POLLS.toLowerCase()) throw new Error("the relay serves another polls contract than this page's");
    const all = s.identity.leaves;
    if (all.length < n) throw new Error("the relay's list of members is behind the ledger; try again in a minute");
    const textJson = s.text && s.text.textJson || "";
    let text = textJson && PoOBallot.keccakText(textJson) === p.metadataHash ? JSON.parse(textJson) : null;
    // a text whose options do not match the poll's number of options is not used (Decision #91)
    if (text && !Object.keys(text).filter((l) => l !== "category").every((l) => Array.isArray(text[l].options) && text[l].options.length === p.numOptions)) text = null;
    return { p, identity: { root: idRoot, leaves: all.slice(0, n) }, revocation: { root: revRoot, revoked: s.revocation.revoked }, ballot: b, text, stats, result };
  }

  let cur = null;   // {pollId, nf, st, recorded}
  async function showPoll(pollId) {
    const m = open_.m;
    show("s-poll"); $("pq").textContent = ""; $("popts").innerHTML = ""; $("prec").textContent = ""; $("pres").innerHTML = ""; $("psend").hidden = true; $("pinfo").textContent = "";
    say(t("loading"));
    try {
      const nf = PoOBallot.nullifier(pollId, m.member.s);
      const st = await verifiedState(pollId, nf);
      const rec = st.ballot.count > 0 ? PoOBallot.recorded({ member: m.member, poll: st.p, count: st.ballot.count, ballotHash: st.ballot.ballotHash }) : null;
      cur = { pollId, nf, st, rec };
      render();
      say("");
    } catch (e) { say(t("error") + (e.message || e), "no"); }
  }
  function render() {
    const { st, rec } = cur, p = st.p, txt = textOf(st.text);
    const opts = txt ? txt.options : Array.from({ length: p.numOptions }, (_, i) => "#" + (i + 1));
    $("pq").textContent = txt ? txt.question : t("unverified");
    const now = Date.now() / 1000, open = p.state === "Open" && now < Number(p.closeTime);
    const mine = rec && rec.choice !== null ? rec.choice : null;
    if (!open) return renderResult(opts, mine);
    $("pinfo").textContent = now < Number(p.openTime) ? t("notOpen", when(p.openTime)) : t("closes", when(p.closeTime));
    $("prec").textContent = mine !== null ? t("recordedAs", opts[mine]) : st.ballot.count > 0 ? t("recForeign") : t("recNone");
    if (!txt || now < Number(p.openTime) || (st.ballot.count > 0 && mine === null)) return;
    opts.forEach((o, i) => {
      const l = document.createElement("label"); l.className = "opt";
      const r = document.createElement("input"); r.type = "radio"; r.name = "opt"; r.value = i; r.checked = i === mine;
      l.append(r, document.createTextNode(" " + o)); $("popts").appendChild(l);
    });
    $("psend").textContent = st.ballot.count > 0 ? t("change") : t("send"); $("psend").hidden = false;
  }
  function renderResult(opts, mine) {
    const { st } = cur, box = $("pres");
    $("pinfo").textContent = t("closed", when(st.p.closeTime));
    if (st.result) {
      const total = st.result.reduce((a, x) => a + x, 0), top = Math.max(...st.result);
      st.result.slice(0, opts.length).forEach((n, i) => {
        const pct = total ? Math.round(100 * n / total) : 0;
        const row = document.createElement("div"); row.className = "bar" + (total && n === top ? " lead" : "");
        row.innerHTML = '<div class="bl"><span></span><span></span></div><div class="bt"><div></div></div>';
        row.querySelector(".bl span").textContent = opts[i]; row.querySelector(".bl span + span").textContent = pct + "% (" + n + ")";
        row.querySelector(".bt div").style.width = pct + "%"; box.appendChild(row);
      });
      if (mine !== null) { const c = document.createElement("p"); c.className = "ok"; c.textContent = t("counted", opts[mine]); box.appendChild(c); }
    } else { const w = document.createElement("p"); w.textContent = st.p.state === "Open" ? t("waitCount") : t("withheld"); box.appendChild(w); }
    if (st.stats) {
      const s = st.stats, pct = s.members ? Math.round(100 * s.voters / s.members) : 0;
      const n = document.createElement("p"); n.className = "note"; n.textContent = t("took", s.voters, s.members, pct) + " · " + t("changes", Math.max(0, s.submissions - s.voters)); box.appendChild(n);
    }
  }

  let casting = false;
  async function cast() {
    const sel = document.querySelector('input[name="opt"]:checked');
    if (!sel) return say(t("choose"), "no");
    const choice = Number(sel.value), m = open_.m;
    if (cur.rec && cur.rec.choice === choice) return say(t("same"), "no");
    if (casting) return;
    casting = true; $("psend").disabled = true;
    try {
      const st = await verifiedState(cur.pollId, cur.nf);   // fresh roots and count from the chain
      if (!st.text) throw new Error(t("unverified"));
      const p = st.p, count = st.ballot.count;
      const rec = count > 0 ? PoOBallot.recorded({ member: m.member, poll: p, count, ballotHash: st.ballot.ballotHash }) : null;
      if (rec && rec.choice === null) throw new Error(t("recForeign"));
      say(t("vProving"));
      const idPath = PoOBallot.identityPath({ leaves: st.identity.leaves, leaf: m.registered.leaf, idRoot: st.identity.root });
      const rev = PoOBallot.revocation({ revoked: st.revocation.revoked, rn: m.credential.rn, revRoot: st.revocation.root });
      let built;
      try {
        built = PoOBallot.ballotInput({ member: m.member, attrs: m.attrs, credential: m.credential, choice, revision: count, idPath, rev,
          poll: { pollId: p.pollId, PK: p.PK, idRoot: st.identity.root, revRoot: st.revocation.root, ctxHash: p.ctxHash, openTime: p.openTime, policy: p.policy, numOptions: p.numOptions } });
      } catch (e) {
        const msg = e.message || "";
        throw new Error(/issued after/.test(msg) ? t("late") : /age range|policy/.test(msg) ? t("notEligible") : msg);
      }
      if (built.nf !== cur.nf) throw new Error("nullifier mismatch");
      const t0 = Date.now();
      const { proof, publicSignals } = await snarkjs.groth16.fullProve(built.input, BALLOT.wasm, await ballotZkey());
      const vk = await (await fetch(BALLOT.vkey)).json();
      if (!(await snarkjs.groth16.verify(vk, publicSignals, proof)) || publicSignals[1] !== cur.nf || publicSignals[2] !== st.identity.root) throw new Error("π_vote did not verify in this browser");
      const ms = Date.now() - t0;
      const b = proof.pi_b;
      const body = { pollId: p.pollId, nf: cur.nf, idRoot: st.identity.root, ct: built.ct, prev: rec ? rec.ct : new Array(40).fill("0"),
        a: proof.pi_a.slice(0, 2), b: [[b[0][1], b[0][0]], [b[1][1], b[1][0]]], c: proof.pi_c.slice(0, 2) };
      say(t("sending"));
      const r = await fetch(RELAY + "/", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error((j.error || "the relay answered " + r.status) + " [send]");
      say(t("confirming"));
      let mine = null;
      for (let i = 0; i < 20 && !mine; i++) {
        await new Promise((ok) => setTimeout(ok, 4000));
        let sl; try { sl = await slot(p.pollId, cur.nf); } catch (e) { continue; }
        if (sl.count <= count) continue;
        mine = PoOBallot.recorded({ member: m.member, poll: p, count: sl.count, ballotHash: sl.ballotHash });
      }
      if (!mine) return say(t("notYet"), "no");
      cur.st = await verifiedState(cur.pollId, cur.nf).catch(() => cur.st); cur.rec = mine;
      $("popts").innerHTML = ""; render();
      say(mine.choice === choice ? t("voted") + t("proofTime", (ms / 1000).toFixed(1)) : t("differs"), mine.choice === choice ? "ok" : "no");
    } catch (e) { say(t("error") + (e.message || e), "no"); }
    finally { casting = false; $("psend").disabled = false; }
  }

  // The full information text (docs/pilot/consent-v0.8*.md, turned into blocks by
  // docs/pilot/consent-blocks.mjs), in Persian or in English, shown in the page.
  async function showFull() {
    show("s-full"); const box = $("fullText"); box.innerHTML = ""; say(t("making"));
    try {
      const blocks = await (await fetch("consent-v0.8-" + (lang === "fa" ? "fa" : "en") + ".json?v=233")).json();
      box.dir = lang === "fa" ? "rtl" : "ltr";
      for (const b of blocks) {
        let e;
        if (b.t === "h") { e = document.createElement("h3"); e.textContent = b.s; }
        else if (b.t === "p") { e = document.createElement("p"); e.textContent = b.s; }
        else if (b.t === "li") { e = document.createElement("p"); e.textContent = (b.n ? b.n + ". " : "• ") + b.s; }
        else if (b.t === "row") { e = document.createElement("div"); e.className = "row"; const a = document.createElement("b"); a.textContent = b.a; e.append(a, document.createTextNode(b.b)); }
        if (e) box.appendChild(e);
      }
      say("");
    } catch (err) { say(t("error") + (err.message || err), "no"); }
  }

  async function openHere() {
    say(t("checking"));
    const pw = $("hpw").value;
    const plain = await unlock(pw);
    if (!plain) return say(t("badPw"), "no");
    const m = JSON.parse(plain);
    if (m.pending) return finishLater(m, pw);
    finish(m, "", pw);
  }

  function texts() {
    document.documentElement.lang = lang; document.documentElement.dir = lang === "fa" || lang === "ar" ? "rtl" : "ltr";
    $("lang").value = lang;
    for (const e of document.querySelectorAll("[data-t]")) e.textContent = t(e.dataset.t);
    for (const e of document.querySelectorAll("[data-p]")) e.placeholder = t(e.dataset.p);
  }
  window.addEventListener("DOMContentLoaded", () => {
    for (const [c, n] of LANGS) { const o = document.createElement("option"); o.value = c; o.textContent = n; $("lang").appendChild(o); }
    texts();
    $("lang").onchange = () => { lang = $("lang").value; try { localStorage.setItem("poo-lang", lang); } catch (e) { } texts(); if (open_ && !$("s-done").hidden) card(open_.m); };
    $("go").onclick = enrol;
    $("unlock").onclick = openHere;
    // a registration already running is not stopped: it saves into the same membership object
    $("bfinish").onclick = () => { if (open_) { if (regTimer) clearTimeout(regTimer); regTimer = null; finishLater(open_.m, open_.pw); } };
    $("readFull").onclick = showFull;
    $("fullBack").onclick = () => { show("s-start"); say(""); };
    $("agree").onchange = () => { $("go").disabled = !$("agree").checked; };
    $("go").disabled = true;
    $("pollsBtn").onclick = () => { $("n-box").hidden = true; $("n-show").textContent = t("showNumber"); showPolls(null, true); };   // fixes review, N3
    $("pback").onclick = () => { if (curCat) showPolls(null, false); else if (open_) { show("s-done"); say(""); } };
    $("pback2").onclick = () => showPolls(curCat, true);   // again after answering, so that the groups are current
    $("psend").onclick = cast;
    $("forget").onclick = () => {
      if (!confirm(t("forgetSure"))) return;
      // stop a registration that is waiting or running, and drop the open membership (review of v0.22, M2)
      regEpoch++; if (regTimer) clearTimeout(regTimer); regTimer = null;
      open_ = null; resume = null; for (const id of ["pw", "pw2", "rpw", "hpw"]) if ($(id)) $(id).value = "";
      localStorage.removeItem(STORE); $("n-box").hidden = true; show("s-start");
    };
    show(localStorage.getItem(STORE) ? "s-here" : "s-start");
  });
  // for tests
  window.PoOiPhone = { newMember, memberNumber, seal, open, be32, regInput, register, openForTest: (m, pw) => finish(m, "", pw) };
})();
