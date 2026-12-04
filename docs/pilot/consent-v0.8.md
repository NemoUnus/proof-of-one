# Proof of One pilot — information for volunteers and consent

*Version 0.8, 4 December 2026; replaces version 0.7, from app version 0.21 and on the iPhone page. Consent is given on the one-page summary (`consent-v0.8-summary.md`); this is the full text behind it. What changed:*

- *Volunteers with an **iPhone** can take part through a web page and the free **ZKPassport** app, which is made by a separate company. This path shows more of your passport data to the project's services than the Android app does, for a moment. Section 4a says exactly what, and section 7b how it works (Decisions #81 to #85).*
- *On both paths, the enrolment service keeps a third fingerprint, made from your name, date of birth, sex and nationality. It stops one person from enrolling twice with two different passports (section 10, Decision #83).*
- *Your encrypted backup now has a second lock. With the same passport and password you can open your membership on an Android phone or on an iPhone (sections 7 and 9, Decision #85).*
- *After you enrol, the app shows you a **membership card** (section 7, Decision #86).*

*Everything else is as in version 0.7.*

## 1. Why this project exists

Many people cannot say freely what they think. Polls are often run by those who want a certain answer, and nobody can check how the results were counted. Online polls can also be filled by fake accounts, so that one person counts as a thousand.

Proof of One is an open-source project for polls in which:

- **each real person can answer once**, so fake accounts cannot change the result;
- **nobody can see who answered what**, not even the people who run the system;
- **anyone can check the count**, because the result is computed from public records.

The aim is to let people anywhere be heard honestly and safely. The project is non-commercial: nobody earns money from it.

## 2. How it works, in simple words

1. **Your passport shows that you are a real person.** The chip in your passport is signed by the country that issued it, so it cannot be faked. Your phone reads it.
2. **Your membership does not say who you are.** On Android, the phone proves with mathematics that this is a genuine passport, used only once, without sending your name, number or photo. On an iPhone, the ZKPassport app does the proving, and for a moment the project's services see some of your passport data (section 4a). On both, you receive a membership: a long random code that stays on your phone.
3. **You answer polls with that membership.** Your answer is encrypted before it leaves the phone. Only the totals of all answers are ever decrypted, and the system rejects a second answer from the same person.
4. **Anyone can check.** The encrypted answers and the proof of the count are kept on a public record, so the result can be verified by anyone, without revealing who answered what.

## 3. What this pilot is

Before anyone else uses the system, about 100 adult volunteers try the whole process with their own passport.

- The poll's question is harmless (for example, which football team you support). Nothing depends on the answers.
- Taking part is voluntary and free.
- Everything runs on a **public test network**, not a real one.
- **The software has not yet been reviewed by independent experts.** It may contain mistakes, including mistakes that affect privacy. Finding them is part of the pilot's purpose. If you are not comfortable with this, please do not take part; saying no is completely fine.

## 4. Your information stays private

- **Nothing that identifies you is published anywhere**: not your name, passport number, photo, date of birth, or phone number.
- **On Android**, your passport data and your selfie **never leave your phone**. (One exception we cannot control: some phones' camera apps also save a copy of the selfie in the gallery. After enrolment, look in your gallery and delete it if it is there.) **On an iPhone**, this is different: see section 4a.
- To check before each answer that it is you, the Android app keeps a **face template** made from the photo in your passport's chip: 512 numbers, not a picture. It stays on your phone only, encrypted with your password, is never sent anywhere, and is not part of your backup. Removing your membership from the phone, or removing the app, deletes it. The iPhone page has no face template and no face check before an answer.
- What is kept on the public test network is only random-looking codes and encrypted answers. Nobody can read your answer there.
- **On your phone, your answers can be seen.** The app does not keep a list of your answers, but it can find each of them again from the public record with your membership's secret. So anyone who can open your membership (with your password, or because they watched you type it) can see what you answered in every poll you took part in. This is true on any phone where your membership is opened, Android or iPhone. Keep your password to yourself.
- The few things the enrolment service keeps (section 10) are **deleted when the pilot ends**.

One honest limit: in this pilot, the service that enrols members and the service that sends answers to the network are run by the same organiser, on a commercial cloud service, and both see your phone's internet address. The full design runs the enrolment checks inside protected hardware with independent operators; the pilot does not. With effort, that organiser could guess which code on the public network is yours. Even then, your answers stay encrypted. With only about 100 members, it is also easier than it will be in the full system to infer that a particular person took part.

A second limit: to show which polls you have answered and to check results, the app reads the public test network through a public access point run by a third party (not the organiser). That access point sees your phone's internet address and the random-looking codes your phone asks about; from them it could tell that several of these codes belong to the same phone. It cannot see your name or your answers. A VPN (section 9) hides your internet address from it.

## 4a. If you enrol on an iPhone

An iPhone cannot run the project's own passport reader, so on an iPhone you enrol through a web page and the **ZKPassport** app. The path works, but it shows more than the Android app does. Read this before you choose it.

- **ZKPassport is a separate company**, not part of this project. Its app reads your passport's chip and checks that your face matches the photo in the chip. ZKPassport's servers carry the messages between the web page and the app. They see that this page asked for a proof, when, and from which internet address.
- **The ZKPassport app keeps a history** on your phone: the name of each service you proved something to ("Proof of One"), the exact time, the type of document and your passport country's flag. This includes failed attempts. Anyone who can open your phone can see it. You can delete these entries in the app. We have asked ZKPassport whether the history is also kept in iCloud backups, and will tell you their answer.
- **The face check may use an earlier scan.** In our test, the app did not ask for a new face scan; it had done one when the passport was added. We have asked ZKPassport whether it reuses that scan, and will tell you their answer. Until then, assume that whoever can open the ZKPassport app on your phone could also prove with your passport.
- **During enrolment, the project's services briefly see your passport data**: your name, date of birth, sex, nationality, the passport's number and its expiry date. They pass through the enrolment service (on Cloudflare) and through a separate checking service (on Vercel, a company in the United States; the service runs in Frankfurt). They are used to check the proof and compute the fingerprints in section 10, and are not written down anywhere. On Android, these services never see them. You have to trust the organiser on this point: the code is public, but nothing proves to you which code actually ran.
- **The organiser could compute your member number** from your passport data, and could try to guess your backup password. Choose a long password that nobody could guess.
- **Your membership lives in Safari.** It is kept in the browser's storage, encrypted with your password. If Safari's website data is cleared, or Safari removes it, you restore it with your passport and your password.
- **There is no face check before each answer** on the iPhone page.
- **The web page could be changed** by whoever controls the project's code repository or its hosting, and a changed page could read your password. The same is true of an app update on Android.

## 5. Please keep the pilot private

- **Do not talk about the pilot or the project outside this group.** Do not post about it on social media.
- **Do not take screenshots or photos of the app or the page.** When asked for a result, use the app's **Share result** button on Android, or copy the text of the message on the iPhone page. That text holds no name, document number, member number or photo. On Android it does hold technical details, such as how closely your selfie matched (rounded) and, for a passport that could not be read, the public certificate that signed that kind of passport.
- **Keep your member number private** (it looks like `ONE-XXXX-XXXX-XXXX-XXXX-X`). Do not share it with anyone, not even the organiser. Whoever runs the enrolment service, or anyone who obtained its key, could compute the same number from your passport data, so a number you shared could be linked to you.

## 6. Who runs the pilot

The pilot is organised by the person who invited you, who is also the coordinator of this group and runs the pilot's services (section 4).

- The project's developers stay anonymous, for their safety. **Please do not ask or guess who they are, and do not name anyone as a developer**, inside or outside the group.
- Send your questions to the coordinator, in the group or privately. The coordinator passes them on to the project and brings back the answers.

## 7. What you will do on Android

1. Install the app and choose your language.
2. Type three values from the bottom lines of your passport's photo page, then hold the passport to the phone. These values only open the chip and are cleared after reading.
3. Take a selfie. The phone compares it with the photo in the chip, and deletes it. It keeps only the face template of the chip photo (section 4).
4. Give your membership a name on this phone, a nickname only you recognise rather than your real name, and choose a password (at least 8 characters, hard to guess). The password opens your membership on this phone each time, and lets you move it to another phone, Android or iPhone. Nobody can recover it for you, not even the project: if you forget it, this membership cannot be opened on any phone during the pilot, and you cannot enrol again with the same passport. Keep it somewhere safe. This is a limit of the pilot only: the full version is to let someone who has lost their phone or forgotten their password cancel the old membership and receive a new one, after a waiting period.
5. The app enrols you. This takes about a minute. It then shows your **membership card**: "verified human", your nationality, an age range (for example 30–39) and which thousand members you joined in (the first thousand, the second, and so on). The card is only for you. It is shown only in the app, cannot be shared, and the app blocks screenshots of it. It never shows your member number.
6. A few minutes later (between 1 and 10), while the app is open or the next time you open it, it registers your membership on the public test network by itself. While the app shows this registration page, your membership stays open until the registration is done. From then on you can answer every open poll.
7. Answer the test polls and change your answer if you like. Before each answer is sent, the app asks for a selfie and compares it, on the phone only, with your face template. This check discourages someone else from answering for you on your phone; it cannot stop a changed version of the app, and it may not stop a good photo of you. After three failed selfies, the app waits ten minutes (while it stays open). If you move your membership to another phone with your password, the app shows the answer recorded for you, and you can keep it or change it. After the poll closes, see the result and check that your own answer was counted.

## 7a. Results and statistics

With each result, the app shows the number of people who took part, their share of all registered members, and how many times answers were changed before the poll closed. These numbers come from the public record. Nobody can see which answer anyone changed, from or to.

Results by group, such as by sex or age group, are **not** published in this pilot. If they are added later, this text will first be updated, and they would be shown only for groups large enough that no one's answer can be worked out.

## 7b. What you will do on an iPhone

1. Install the free **ZKPassport** app from the App Store, or update it to the latest version if you already have it, and add your passport to it, as the app explains.
2. Open the iPhone page the coordinator gives you, in Safari, and tap **Start**. The page opens the ZKPassport app, which asks you to approve a request from Proof of One. It shows what will be shared: that you are 18 or older, that your face matches the chip, and your passport data listed in section 4a. Approve it only if this is what you expect.
3. Back on the page, choose a password (at least 8 characters, hard to guess). If this passport is already a member, on Android or on an iPhone, type the password of that membership instead: the page then opens your existing membership, with the same number. The password cannot be recovered, as in section 7, step 4.
4. The page enrols you and shows your membership card, as in section 7, step 5. On the iPhone page, screenshots cannot be blocked: please do not take any.
5. A few minutes later, while the page is open, it registers your membership on the public test network, as in section 7, step 6.
6. Tap **Polls**, answer and change your answer if you like. There is no selfie before an answer on this path. An answer you gave on Android is shown here, and an answer you change here is shown on Android.

## 8. Who can take part

- You are 18 or older.
- You have your own valid chip passport from the pilot's issuing country.
- You have either an Android phone that can read the passport's chip (NFC), or an iPhone with the ZKPassport app installed and your passport added to it.

## 9. Staying safe

- If the internet is restricted where you are, use a VPN for the whole pilot: installing, enrolling and voting. On an iPhone, ZKPassport's servers also see your internet address (section 4a). In our tests, a VPN made the ZKPassport step much slower with some VPN servers; if it takes more than a few minutes, try another VPN server rather than turning the VPN off.
- The app is called **Proof of One** and shows the project's logo on the home screen, so anyone who sees your phone's screen can see that it is installed. If that is a risk for you, do not install it, or remove it when you are not using it: removing it removes all its data in one step, and your membership can be brought back with your passport and password.
- **On an iPhone**, the page is in Safari's history, and the ZKPassport app shows Proof of One in its history (section 4a). If that is a risk for you, delete both after use: the Safari history entry, and the entry in the ZKPassport app's history. Deleting Safari's website data also removes your membership from that phone; you restore it with your passport and password.
- If you change or lose your phone, open your membership on the new one with your passport and your password: it comes back with the same number, on Android or on an iPhone. This works across Android and iPhone until your passport is renewed. In this pilot a lost or stolen phone's membership **cannot be cancelled**: it stays protected only by your password (and, on Android, the face check), so choose a strong password. This is a limit of the pilot only: the full version is to let someone who has lost their phone or forgotten their password cancel the old membership and receive a new one, after a waiting period. Moving the phone's data with a phone-to-phone transfer does not move the membership: the app's data is not copied, by design.
- **Sharing a phone (Android).** Up to four people can each keep their own membership on one phone, for example a parent without a suitable phone. Each membership opens only with its own password and closes by itself after five minutes without use. Anyone holding the phone can try passwords; after the third wrong one the app makes them wait, longer each time (up to an hour; restarting the phone starts the wait again), so choose a password that is hard to guess. Do not let anyone watch you type your password: whoever knows it can open your membership on that phone. The names given to the memberships, and the day each was added, can be seen by anyone who opens the app, so use nicknames. Anyone holding the phone can also remove a membership from it, as they could remove the app; the membership itself can then be restored with the passport and the password, if its backup was stored at enrolment. Each person enrols with their own passport and their own face. The iPhone page keeps one membership per browser.

## 10. Details: what goes where

| What | Where it goes | Kept for |
|---|---|---|
| Your passport's chip data: name, document number, national number, photo | **Android:** nowhere; used only on your phone. **iPhone:** read by the ZKPassport app on your phone (see the next rows). | Until you remove the app |
| On an iPhone: your name, date of birth, sex, nationality, passport number and expiry date | ZKPassport's servers carry them, encrypted, from the app to the page. The enrolment service (Cloudflare) and the checking service (Vercel) see them for a moment. | Not stored |
| On an iPhone: that Proof of One asked for a proof, when, and from which internet address | ZKPassport's servers | As ZKPassport keeps its records; the organiser does not control it |
| On an iPhone: the history of proofs (service name, time, document type, country flag) | The ZKPassport app on your phone | Until you delete the entries in the app |
| Your selfie (Android, at enrolment and before each answer) | Nowhere. Compared on the phone, then deleted. (Some camera apps also save a copy in the gallery: see section 4.) | Not kept by the app |
| Face template of your passport's photo (Android; 512 numbers, not a picture) | Nowhere. Kept on your phone, encrypted with your password. | Until you remove your membership from the phone or remove the app |
| The name you give your membership on the phone (Android) | Nowhere | Until you remove it from the phone or remove the app |
| A mathematical proof that your passport is genuine, with your date of birth, sex, nationality and the month your passport expires | The enrolment service. It needs these to sign your membership. | Not stored |
| Three random-looking fingerprints, used only to stop a second enrolment: one of your passport, one of the person, and one of your name, date of birth, sex and nationality; the issuing country; the time of enrolment | The enrolment service. On an iPhone, the person fingerprint cannot be made, so the other two are used. Two different people with exactly the same name, date of birth, sex and nationality could be mistaken for one; the second is then asked to contact the coordinator. | Deleted when the pilot ends |
| How many members had enrolled before you, as "which thousand" | The enrolment service counts enrolments; your thousand is kept in your backup and shown on your card | The count is deleted when the pilot ends |
| Your membership, encrypted with your password, with two locks: one that only an Android phone can open, one that both paths can open | The enrolment service. It cannot decrypt it from what it holds; someone who also knew your passport data would still have to guess your password. | Deleted when the pilot ends |
| On an iPhone: your membership, encrypted with your password | Safari's storage on your phone | Until Safari's website data is cleared, or you remove it on the page |
| Your registration (random-looking codes) and your encrypted answers | The public test network | Permanently, like everything on a public network |
| Your phone's internet address, and the random-looking codes your phone asks about when it shows polls and results | A public test-network access point, run by a third party (section 4) | As that third party keeps its records; the organiser does not control it |

## 11. Ending and deletion

- You can stop at any time by removing the app, or on an iPhone by removing your membership on the page and clearing Safari's data for it. You do not need to give a reason.
- All data of the enrolment service is deleted **at the latest 30 days after the pilot's last poll closes**, and the deletion is announced.
- What is on the public test network cannot be deleted by anyone, but it contains nothing that identifies you.
- What ZKPassport keeps is under ZKPassport's control, not the organiser's.

## 12. Agreement

By ticking the box in the app or on the page, you confirm that:

- you are 18 or older and the passport is your own;
- you have read this text and understood that the software has not been independently reviewed;
- if you use an iPhone, you have read section 4a and accept that ZKPassport and the project's services see what it describes;
- you will not talk about the pilot outside the group, share screenshots or share your member number;
- you take part voluntarily and can stop at any time.
