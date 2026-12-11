// SPDX-License-Identifier: Apache-2.0
// Proof of One — enrolment with the pilot's service (Decision Log #57, #58, #59; design
// v0.13: steps 3 to 5 of joining, one screen each: 3 information and consent, 4 face check,
// 5 password and enrolment, then the result;
// docs/specs/pilot-enrolment-service-v0.1.md). First, the face check (v0.10, #57 (3)): a
// selfie is compared with the chip photo on this phone (FaceMatcher.THRESHOLD); the selfie is
// deleted at once and no face data is sent. Enrolment (and restore) starts only once it has
// passed. A check on the phone can be bypassed by a modified app; in the pilot it is a
// safeguard for honest use, not a defence. Then, from the chip data read on the first screen:
//   1. the signer's certificate to /signer, and its path in the tree of checked signers;
//   2. a session (fresh challenge, the issuing state's rule);
//   3. the member's secrets, made here (only the commitment cm leaves the phone);
//   4. the keyed fingerprints: blinded points to /evaluate, the answers checked (DLEQ); from
//      the person key's OPRF value, the member number and the backup seed (#59);
//   5. π_doc on this phone, with the real tree path, challenge and date;
//   6. /enrol: the service checks π_doc and the fingerprints, and signs the credential;
//   7. /backup: the member file, encrypted under the member's password and the backup seed.
// When the person is already enrolled, the service answers with the encrypted backup instead,
// and the member's password restores the same membership on this phone (#59).
// The secrets and the credential are kept in this app's private storage, encrypted under the
// member's password and the phone's secure hardware, as one of up to four members on this
// phone (Profiles.kt; v0.16, Decision #67), with the chip photo's face template for the face
// check before each ballot; the template is never sent and is not in the backup. Uninstalling
// the app deletes them. The face, MRZ, document number, personal number and
// name never leave the phone. TEST: TEST-ONLY proving key, test network, pilot service.
package io.github.nemounus.proofofone.reader

import android.app.Activity
import android.content.Intent
import android.graphics.Typeface
import android.os.Bundle
import android.provider.MediaStore
import android.text.InputType
import android.util.Base64
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.CheckBox
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.File
import java.math.BigInteger
import java.security.SecureRandom
import java.time.LocalDate
import kotlin.concurrent.thread

class EnrolActivity : Activity() {
    private enum class P { CONSENT, FACE, PASSWORD, DONE, STOP }
    private var page: P? = null
    private var status: TextView? = null
    private var report: TextView? = null
    private var pw1: EditText? = null
    private var pw2: EditText? = null
    private var labelField: EditText? = null
    @Volatile private var savedHere = false
    private var start: Button? = null
    private var restore: Button? = null
    private var bottom: LinearLayout? = null
    private var shareText = ""
    // kept for a retried restore after a wrong password
    private var pendingBackup: String? = null
    private var pendingSeed: String? = null
    private var pendingNumber: String? = null
    // Decision #85: after a restore with the first lock, the second lock to add (its seed, session)
    private var pendingLock2: Pair<String, String>? = null
    // Decision #86: what the membership card shows (attrs and wave of the member just enrolled or restored)
    private var cardOf: JSONObject? = null
    private var restoreTries = 0
    // Wrong passwords when restoring from the backup: the wait is kept on disk by Profiles.restoreTry
    // (v0.18.1, review R2; v0.18 kept it in this screen only). From the third wrong password, a "forgot my
    // password" button says plainly what is and is not possible. A deterrent only: the backup is on the
    // phone, so a modified app could skip the wait; the password's strength is what protects it.
    // the face check (v0.10)
    private var faceStatus: TextView? = null
    private var selfieBtn: Button? = null
    private var matcher: FaceMatcher? = null
    private var chipFace: FaceMatcher.Face? = null
    private var faceNote: String? = null
    private var faceOk = false
    @Volatile private var consentOk = false
    private var faceSim = 0f
    private var faceTries = 0
    private val selfie by lazy { File(cacheDir, "enrol_selfie.jpg") }
    // the two photos shown on the face-check screen (v0.17.2): held in memory only, dropped with the screen
    private var photoBox: LinearLayout? = null
    private var selfieShown: android.graphics.Bitmap? = null
    // the member open when this screen began (normally none): a new member is opened at the end
    // only if it is still the open one (review F3)
    private var openedAtStart: String? = null
    // a membership already on this phone without a face template, to which it was added (review F6),
    // or which waits for its own password to add it (review N3)
    @Volatile private var faceAddedTo: String? = null
    @Volatile private var pendingFaceFor: Profiles.Meta? = null
    // the result, for the last page
    private var doneText = ""
    private var doneGood = true
    private var doneNumber: String? = null

    private fun t(k: String, vararg a: Any) = L10n.t(k, *a)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        L10n.load(this)
        window.setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE)
        openedAtStart = Profiles.current
        when {
            Profiles.list(this).size >= Profiles.MAX -> stop(t("membersFull", Profiles.MAX))
            DocStore.chip == null -> stop(t("readFirst"))
            DocStore.chip?.dscDer == null -> stop(t("noCert"))
            // Clear reasons first, on the phone, before the face check (v0.10.1).
            !DocStore.genuine -> stop(t("notGenuine"))
            DocInput.suiteOf(DocStore.chip!!).first == null -> stop(t("unsupported"))
            expired(DocStore.chip!!) -> stop(t("expired"))
            FaceStore.chipPhoto == null -> stop(t("faceNoPhoto"))
            else -> { faceNote = t("facePrep"); thread { prepareChipFace() }; consent() }
        }
    }

    private fun menu() = Ui.menu(this, listOfNotNull(
        t("language") to { Ui.language(this) },
        if (shareText.isNotEmpty()) t("shareResult") to { share() } else null))
    private fun share() { Profiles.Away.outside = true; startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).apply { type = "text/plain"; putExtra(Intent.EXTRA_TEXT, shareText) }, "Share")) }

    // Every page change: the selfie copy goes, and the decoded chip photo outside the face-check step (review R4).
    private fun clear() { selfieShown = null; if (page != P.FACE) FaceStore.dropBitmap()
        photoBox = null; status = null; report = null; pw1 = null; pw2 = null; labelField = null; start = null; restore = null; faceStatus = null; selfieBtn = null; bottom = null }

    // ---- a reason to stop before step 3
    private fun stop(why: String) {
        page = P.STOP; clear()
        val pg = Ui.page(this, t("enrolTitle"), 2) { menu() }
        pg.content.addView(Ui.symbol(this, "!", Ui.c(this).bad))
        pg.content.addView(Ui.body(this, why))
        if (faceTries > 0) pg.content.addView(Ui.card(this, tint = true).apply { addView(Ui.body(this@EnrolActivity, t("galleryCheck"))) })   // review S4
        pg.bottom.addView(Ui.primary(this, t("back")) { finish() })
    }

    // ---- step 3: information and consent (docs/pilot/consent-v0.8-summary*.md; Decision #57, point 4).
    // Consent is given on the summary; the full text (consent-v0.8*.md, turned into blocks by
    // docs/pilot/consent-blocks.mjs) is shown in the app, so that reading it needs no browser.
    private fun consent() {
        page = P.CONSENT; clear()
        val pg = Ui.page(this, t("consentStep"), 3) { menu() }
        pg.content.addView(Ui.body(this, t("enrolIntro")))
        val card = Ui.card(this, tint = true)
        card.addView(Ui.body(this, t("consentSummary")))
        card.addView(Ui.secondary(this, t("consentRead")) { fullText() })
        pg.content.addView(card)
        val next = Ui.primary(this, t("next")) { if (consentOk) face() }
        pg.content.addView(Ui.check(this, t("consentAgree")) { on -> consentOk = on; Ui.enable(next, on) }.apply { isChecked = consentOk })
        Ui.enable(next, consentOk)
        pg.bottom.addView(next)
    }

    // The full information text, in Persian or in English (the other languages have only the summary
    // translated so far).
    private fun fullText() {
        page = P.CONSENT; clear()
        val pg = Ui.page(this, t("consentRead"), 3) { menu() }
        val f = if (L10n.lang == "fa") "consent-v0.8-fa.json" else "consent-v0.8-en.json"
        val blocks = org.json.JSONArray(assets.open(f).bufferedReader().use { it.readText() })
        for (i in 0 until blocks.length()) {
            val b = blocks.getJSONObject(i)
            when (b.getString("t")) {
                "h" -> pg.content.addView(Ui.heading(this, b.getString("s")))
                "p" -> pg.content.addView(Ui.body(this, b.getString("s")))
                "li" -> pg.content.addView(Ui.body(this, (if (b.has("n")) b.getString("n") + ". " else "• ") + b.getString("s")))
                "row" -> pg.content.addView(Ui.card(this).apply {
                    addView(Ui.heading(this@EnrolActivity, b.getString("a")))
                    addView(Ui.body(this@EnrolActivity, b.getString("b")))
                })
            }
        }
        pg.bottom.addView(Ui.primary(this, t("back")) { consent() })
    }

    // ---- step 4: the face check, on the phone only
    private fun face() {
        page = P.FACE; clear()
        val pg = Ui.page(this, t("faceStep"), 4) { menu() }
        pg.content.addView(Ui.body(this, t("faceIntro")))
        val pb = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        photoBox = pb; pg.content.addView(pb); showPhotos()
        val st = Ui.status(this); faceStatus = st; pg.content.addView(st)
        bottom = pg.bottom
        if (faceOk) { faceDone(); return }
        faceNote?.let { Ui.say(st, it) }
        val b = Ui.primary(this, t("takeSelfie")) { takeSelfie() }
        selfieBtn = b; Ui.enable(b, chipFace != null)
        pg.bottom.addView(Ui.secondary(this, t("back")) { consent() })
        pg.bottom.addView(b)
    }
    // The chip photo, and below it the last selfie once one is taken (founder's proposal, v0.17.2).
    private fun showPhotos() {
        val box = photoBox ?: return
        box.removeAllViews()
        // decoded again if it was let go when the step was left (review S2)
        val chip = FaceStore.chipBitmap ?: run { thread { if (FaceStore.bitmap() != null) runOnUiThread { if (page == P.FACE) showPhotos() } }; return }
        box.addView(Ui.photo(this, chip, t("chipPhoto"), 150))
        selfieShown?.let { box.addView(Ui.photo(this, it, t("yourSelfie"), 150)) }
        box.addView(Ui.note(this, t("photosStay")).apply { gravity = android.view.Gravity.CENTER })
    }
    private fun faceDone() {
        faceStatus?.let { Ui.say(it, t("facePass"), 1) }   // the gallery reminder is on the result and stop pages (review S4, F1)
        bottom?.removeAllViews()
        bottom?.addView(Ui.primary(this, t("next")) { password() })
    }

    // ---- step 5: password and enrolment (or restore)
    private fun password() {
        page = P.PASSWORD; clear()
        val pg = Ui.page(this, t("pwStep"), 5) { menu() }
        val (b0, e0) = Ui.field(this, t("memberLabel"), t("memberLabelHint"))
        e0.inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_CAP_WORDS
        pg.content.addView(b0); labelField = e0
        pg.content.addView(Ui.body(this, t("pwLabel")))
        val (b1, e1) = Ui.field(this, t("pw1"), "", password = true)
        val (b2, e2) = Ui.field(this, t("pw2"), "", password = true)
        pg.content.addView(b1); pg.content.addView(b2); pw1 = e1; pw2 = e2
        val st = Ui.status(this); status = st; pg.content.addView(st)
        val rp = Ui.mono(this).apply { visibility = View.GONE }; report = rp; pg.content.addView(rp)
        bottom = pg.bottom
        val r = Ui.primary(this, t("restore")) { retryRestore() }.apply { visibility = View.GONE }; restore = r
        val s = Ui.primary(this, t("enrol")) { run() }; start = s
        pg.bottom.addView(r); pg.bottom.addView(s)
    }
    /** After wrong backup passwords ([fails] so far, kept on disk): from the third, shows the forgot button. */
    private fun wrongBackupPassword(fails: Int) {
        if (fails >= 3) {
            val b = bottom ?: return
            if (b.findViewWithTag<View>("forgot") == null)
                b.addView(Ui.secondary(this, t("forgotPw")) {
                    android.app.AlertDialog.Builder(this).setTitle(t("forgotPw")).setMessage(t("forgotPwBody"))
                        .setPositiveButton(t("back"), null).show()
                }.apply { tag = "forgot" }, 0)
        }
    }
    private fun waitText(sec: Long) = t("unlockWait", Ui.digits("%d:%02d".format(java.util.Locale.ROOT, sec / 60, sec % 60)))

    private fun showDetailsButton() {
        val b = bottom ?: return
        if (b.findViewWithTag<View>("details") != null) return
        b.addView(Ui.secondary(this, t("shareResult")) { share() }.apply { tag = "details" }, 0)
    }

    // ---- the result
    private fun done(text: String, good: Boolean, number: String?) {
        page = P.DONE; clear()
        doneText = text; doneGood = good; doneNumber = number
        Profiles.clearChip()   // the enrolment is over: the passport read is forgotten (review F1)
        val pg = Ui.page(this, t("enrolledTitle"), 5) { menu() }
        val c = Ui.c(this)
        pg.content.addView(Ui.symbol(this, if (good) "✓" else "!", if (good) c.good else c.accent))
        pg.content.addView(Ui.status(this).also { Ui.say(it, text, if (good) 0 else 2) })
        // Decision #86: the membership card, only here and only for this member
        cardOf?.takeIf { good }?.optJSONObject("attrs")?.let { a ->
            try {
                pg.content.addView(Ui.memberCard(this, a.getString("natCode").toLong(), a.getString("birthDay").toLong(), cardOf?.optInt("wave", 1)))
                pg.content.addView(Ui.note(this, t("cardOnlyYou")))
            } catch (x: Exception) { }
        }
        if (!number.isNullOrEmpty()) {
            val card = Ui.card(this)
            card.addView(Ui.note(this, t("yourNumber")))
            card.addView(TextView(this).apply {
                this.text = number; textSize = 17f; typeface = Typeface.MONOSPACE; setTextColor(c.heading); setTextIsSelectable(true)
                textDirection = View.TEXT_DIRECTION_LTR
            })
            card.addView(Ui.note(this, t("numberPrivate")))
            pg.content.addView(card)
        }
        pg.content.addView(Ui.note(this, t("nextReg")))
        // some camera apps keep their own copy of the selfie (review R3; consent v0.7 §4)
        if (faceTries > 0) pg.content.addView(Ui.card(this, tint = true).apply { addView(Ui.body(this@EnrolActivity, t("galleryCheck"))) })
        if (shareText.isNotEmpty()) pg.bottom.addView(Ui.secondary(this, t("shareResult")) { share() })
        pg.bottom.addView(Ui.primary(this, t("next")) { finish() })
    }


    /** The expiry date in the MRZ is before today (π_doc would refuse it: document_core, step 6). */
    private fun expired(c: DocInput.Chip): Boolean = try {
        val now = LocalDate.now()
        DocInput.expected(c.dg1, now.year).expiryDay < DocInput.dayNumber(now.year, now.monthValue, now.dayOfMonth)
    } catch (e: Exception) { false }

    /** A refusal of the service, in words the member can act on; the report keeps the details. */
    private fun explain(e: EnrolService.Failure, stage: String): String {
        val m = e.message ?: ""
        return when {
            e.body?.optBoolean("sameName") == true -> L10n.t("sameName")
            e.status == 426 || "update the app" in m -> L10n.t("updateApp")
            "started before the name key" in m -> L10n.t("sessionExpired")
            "not part of the pilot" in m -> L10n.t("notInPilot")
            "used up" in m || "too many new signers" in m -> L10n.t("busyToday")
            "session expired" in m -> L10n.t("sessionExpired")
            "document is already enrolled" in m -> L10n.t("already")
            stage == "signer" || "signer" in m -> L10n.t("signerRefused")
            "test network did not answer" in m || e.status >= 500 -> L10n.t("serviceBusy")
            else -> L10n.t("refused", m)
        }
    }

    // The chip photo's face, once per screen (and again if Android closed the screen while the
    // camera app was open).
    @Synchronized private fun prepareChipFace(): Boolean {
        chipFace?.let { return true }
        return try {
            val bytes = FaceStore.chipPhoto ?: error("no chip photo")
            val m = matcher ?: FaceMatcher(this).also { matcher = it }
            val f = m.analyse(FaceStore.bitmap() ?: FaceMatcher.decodeChip(bytes, FaceStore.chipMime))
            chipFace = f
            runOnUiThread {
                showPhotos()
                faceNote = if (f == null) L10n.t("faceNoChipFace") else if (!faceOk) L10n.t("faceReady") else null
                if (!faceOk) faceNote?.let { n -> faceStatus?.let { Ui.say(it, n, if (f == null) 2 else 0) } }
                selfieBtn?.let { Ui.enable(it, f != null && !faceOk) }
            }
            f != null
        } catch (e: Throwable) {
            runOnUiThread { faceNote = L10n.t("faceError", e.message ?: e.javaClass.simpleName); faceStatus?.let { Ui.say(it, faceNote!!, 2) } }
            false
        }
    }

    private fun takeSelfie() {
        val uri = FileProvider.getUriForFile(this, "$packageName.files", selfie)
        val i = Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
            putExtra(MediaStore.EXTRA_OUTPUT, uri)
            putExtra("android.intent.extras.CAMERA_FACING", 1)          // front camera, where supported
            putExtra("android.intent.extras.LENS_FACING_FRONT", 1)
            putExtra("android.intent.extra.USE_FRONT_CAMERA", true)
            addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        Profiles.Away.outside = true
        @Suppress("DEPRECATION") startActivityForResult(i, 1)
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        @Suppress("DEPRECATION") super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != 1) return
        // the passport read was forgotten while the camera app was open (review R1): nothing to compare with
        if (FaceStore.chipPhoto == null || DocStore.chip == null) { selfie.delete(); if (page != P.STOP) stop(t("passportForgotten")); return }
        if (page != P.FACE) { consentOk = true; face() }   // the screen was rebuilt while the camera was open
        if (resultCode != RESULT_OK || !selfie.exists()) { faceStatus?.let { Ui.say(it, L10n.t("faceNoSelfie"), 2) }; selfie.delete(); return }
        faceStatus?.let { Ui.say(it, L10n.t("faceComparing")) }; selfieBtn?.let { Ui.enable(it, false) }
        thread {
            try {
                val bm = try { FaceMatcher.loadSelfie(selfie) } finally { selfie.delete() }
                if (!prepareChipFace()) return@thread
                val f = matcher!!.analyse(bm)
                faceTries++
                val sim = f?.let { FaceMatcher.cosine(chipFace!!.embedding, it.embedding) }
                // a small copy for the screen only; the selfie file is already deleted
                val k = 480f / maxOf(bm.width, bm.height)
                val shown = if (k >= 1f) bm else android.graphics.Bitmap.createScaledBitmap(bm, (bm.width * k).toInt(), (bm.height * k).toInt(), true)
                runOnUiThread {
                    selfieShown = shown; showPhotos()
                    selfieBtn?.let { Ui.enable(it, true) }
                    when {
                        sim == null -> faceStatus?.let { Ui.say(it, L10n.t("faceNone"), 2) }
                        sim >= FaceMatcher.THRESHOLD -> { faceOk = true; faceSim = sim; faceDone() }
                        else -> faceStatus?.let { Ui.say(it, L10n.t("faceFail"), 2) }
                    }
                }
            } catch (e: Throwable) {
                runOnUiThread { selfieBtn?.let { Ui.enable(it, true) }; faceStatus?.let { Ui.say(it, L10n.t("faceError", e.message ?: e.javaClass.simpleName), 2) } }
            }
        }
    }

    // The passport read is forgotten a few minutes after the app leaves the screen (review R1, Profiles.Away).
    override fun onStart() {
        super.onStart(); Profiles.Away.started()
        if (forgotten()) stop(t("passportForgotten")) else if (page == P.FACE) showPhotos()
    }
    // onResume runs after onStart and onActivityResult: back from the other app (review S1)
    override fun onResume() { super.onResume(); Profiles.Away.outside = false }
    // the photos are not kept in views while the screen is not shown (review S7)
    override fun onStop() { super.onStop(); photoBox?.removeAllViews(); selfieShown = null; Profiles.Away.stopped() }
    /** The passport read was forgotten while this screen still needs it. */
    private fun forgotten() = (page == P.CONSENT || page == P.FACE || page == P.PASSWORD) && !working &&
        (DocStore.chip == null || FaceStore.chipPhoto == null)
    @Volatile private var working = false   // an enrolment or restore is running
    private fun busy(on: Boolean) { working = on; Profiles.Away.busy(on) }

    override fun onDestroy() {
        super.onDestroy(); selfie.delete(); matcher?.close(); selfieShown = null
        if (isFinishing) Profiles.clearChip()   // left for good, not only rebuilt (rotation)
    }

    // A restored membership registers again after its own random delay; if the old phone
    // had already registered it, the relay answers "already registered" and nothing is sent.
    private fun restored(plain: String, day: LocalDate): String =
        JSONObject(plain).put("restoredDay", day.toString()).put("registerAfter", Registration.pickTime()).toString()
    /**
     * Keeps the membership as a member of this phone, with the chip photo's face template
     * (Decision #67). Returns null, or why it was not kept: the same membership is already here.
     * Slow (Argon2): not on the UI thread.
     */
    private fun saveMember(j: String, password: String): String? {
        val m = JSONObject(j)
        Profiles.withNumber(this, m.optString("number"))?.let { return t("memberHere", it.label) }
        chipFace?.let { m.put("face", Profiles.faceJson(it.embedding)) }
        val label = labelField?.text?.toString().orEmpty()   // cleaned, or "Member N", by Profiles.create (review R6, R10)
        Profiles.create(this, label, password, m, openedAtStart)
        savedHere = true
        return null
    }
    /**
     * Decision #85: a membership restored with the first lock gets the second one, so that it can
     * also be opened on the interim iPhone path. Best effort, once, in the same session; slow (Argon2).
     */
    private fun addLock2(plain: String, password: String): String? {
        val (seed, session) = pendingLock2 ?: return null
        pendingLock2 = null
        return try { EnrolService().backup(session, null, Backup.seal(plain, password, seed)); "second lock of the backup added (Decision #85)" }
        catch (x: Exception) { "second lock NOT added: ${x.message}" }
    }
    /** The message after a restore: restored, or the face check added to the member already here. */
    private fun restoredText() = faceAddedTo?.let { t("faceAdded", it) } ?: t("restored")

    private fun file(name: String): String {
        val f = File(filesDir, name)
        if (!f.exists() || f.length() == 0L) {
            val tmp = File(filesDir, "$name.part")
            assets.open(name).use { i -> tmp.outputStream().use { o -> i.copyTo(o, 1 shl 20) } }
            tmp.renameTo(f)
        }
        return f.absolutePath
    }

    /**
     * The same membership is already on this phone (found by its member number, known in this
     * session from the service's answer): add the chip photo's face template to it, with that
     * member's own password, if it has none (review F6, N3). Returns what to show.
     */
    private fun addFaceHere(here: Profiles.Meta, password: String): Pair<String, Boolean> {
        val f = chipFace ?: return t("memberHere", here.label) to false
        return when (val r = Profiles.addFace(this, here.id, password, Profiles.faceJson(f.embedding))) {
            Profiles.FaceAdd.ADDED -> { pendingFaceFor = null; savedHere = true; t("faceAdded", here.label) to true }
            Profiles.FaceAdd.HAD_ONE -> { pendingFaceFor = null; t("memberHere", here.label) to false }
            is Profiles.Opened.Wait -> { pendingFaceFor = here; t("unlockWait", "%d:%02d".format(java.util.Locale.ROOT, r.seconds / 60, r.seconds % 60)) to false }
            is Profiles.Opened.WrongPassword -> { pendingFaceFor = here; t("addFacePw", here.label) to false }
            else -> { pendingFaceFor = null; t("unlockOtherPhone") to false }
        }
    }

    private fun retryRestore() {
        pendingFaceFor?.let { here ->
            val pw = pw1?.text.toString()
            restore?.let { Ui.enable(it, false) }
            busy(true)   // review S10
            thread {
                val (text, ok) = try { addFaceHere(here, pw) } catch (e: OutOfMemoryError) { t("lowMemory") to false }
                    catch (e: Throwable) { t("error", "face", e.message ?: e.javaClass.simpleName) to false }
                runOnUiThread {
                    busy(false)
                    restore?.let { Ui.enable(it, true) }; pw1?.text?.clear()
                    when {
                        ok -> done(text, true, null)
                        pendingFaceFor != null -> status?.let { Ui.say(it, text, 2) }
                        else -> done(text, false, null)
                    }
                }
            }
            return
        }
        val blob = pendingBackup ?: return
        val seed = pendingSeed ?: return
        val number = pendingNumber ?: return
        val pw = pw1?.text.toString()
        restore?.let { Ui.enable(it, false) }
        busy(true)
        thread {
            // F9: a phone short of memory, or a full phone, gives a message instead of closing the app
            var tr: Profiles.RestoreTry? = null
            val r = try {
                tr = Profiles.restoreTry(this, number) { Backup.open(blob, pw, seed) }
                val plain = (tr as? Profiles.RestoreTry.Opened)?.plain
                Triple(plain, plain?.let { saveMember(restored(it, LocalDate.now()), pw) }, null as String?)
            } catch (e: OutOfMemoryError) { Triple(null, null, t("lowMemory")) }
              catch (e: Throwable) { Triple(null, null, t("error", "restore", e.message ?: e.javaClass.simpleName)) }
            val (plain, notKept, failed) = r
            runOnUiThread {
                busy(false)
                if (failed != null) { restore?.let { Ui.enable(it, true) }; status?.let { Ui.say(it, failed, 2) }; return@runOnUiThread }
                restore?.let { Ui.enable(it, true) }
                val w = tr
                if (w is Profiles.RestoreTry.Wait) { status?.let { Ui.say(it, waitText(w.seconds), 2) }; wrongBackupPassword(w.fails); return@runOnUiThread }
                restoreTries++
                if (plain == null) {
                    wrongBackupPassword((w as? Profiles.RestoreTry.Wrong)?.fails ?: 0)
                    status?.let { Ui.say(it, L10n.t("wrongPw"), 2) }
                    shareText += "\nretry $restoreTries: backup not opened (password)"
                    return@runOnUiThread
                }
                pendingBackup = null; pendingSeed = null
                cardOf = JSONObject(plain)
                thread { addLock2(plain, pw)?.let { l -> runOnUiThread { shareText += "\n" + l } } }
                if (notKept != null) { shareText += "\nretry $restoreTries: backup opened; this membership is already on this phone"; done(notKept, false, null); return@runOnUiThread }
                shareText += "\nretry $restoreTries: RESTORED with the password"
                done(restoredText(), true, JSONObject(plain).optString("number"))
            }
        }
    }

    private fun run() {
        val chip = DocStore.chip ?: run { status?.let { Ui.say(it, L10n.t("readFirst"), 2) }; return }   // N6
        fun t(k: String, vararg a: Any) = L10n.t(k, *a)
        val say = { s: String, k: Int -> status?.let { Ui.say(it, s, k) }; Unit }
        if (!consentOk) { say(t("consentFirst"), 2); return }
        if (!faceOk) { say(t("faceFirst"), 2); return }
        val password = pw1?.text.toString()
        if (password.length < 8) { say(t("pwShort"), 2); return }
        if (password != pw2?.text.toString()) { say(t("pwDiffer"), 2); return }
        start?.let { Ui.enable(it, false) }
        busy(true)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        val log = mutableListOf("Proof of One pilot enrolment v0.22.2", "consent: summary v0.8 read and agreed",
            "face check: passed on the phone (similarity %.1f, threshold %.2f, %d selfie%s); no face data sent".format(
                java.util.Locale.ROOT, faceSim, FaceMatcher.THRESHOLD, faceTries, if (faceTries == 1) "" else "s"))
        fun step(s: String) = runOnUiThread { status?.let { Ui.say(it, s) } }
        thread {
            var stage = "start"
            var number: String? = null
            try {
                val rnd = SecureRandom()
                val hexOf = { x: ByteArray -> x.joinToString("") { "%02x".format(it) } }
                val (suite, why) = DocInput.suiteOf(chip)
                require(suite != null) { "this passport does not fit the proof yet: $why" }
                // The files first: copying takes a minute the first time, and a session lasts 10.
                stage = "files"; step(t("sFiles"))
                val pk = file("doc_s2_pk_c.bin"); val m = file("doc_s2_matrices.gzdata")
                val g = file("document_s2.graph"); val tt = file("dsc_test_tree_s2.graph"); val h = file("fp_helper.graph")
                require(suite.id == 2) { "the app carries the suite-2 proving key only" }
                val svc = EnrolService()
                val t0 = System.currentTimeMillis()
                stage = "info"; step(t("sService"))
                val info = svc.info()
                log += "service: reached; ${info.getInt("enrolments")} enrolments before this one"
                stage = "signer"; step(t("sSigner"))
                val sg = svc.signer(Base64.encodeToString(chip.dscDer, Base64.NO_WRAP), suite.id)
                val path = svc.path(sg.getString("leaf"))
                log += "signer: accepted (${if (sg.getBoolean("added")) "added to the tree now" else "already in the tree"}; tree position ${sg.getInt("index")})"
                stage = "session"; step(t("sService"))
                val ses = svc.session(DocInput.issuerOf(chip.dg1))
                val rule = ses.getJSONObject("rule")
                val pathNo = rule.getString("path").toInt(); val pnSrc = rule.getString("pnSrc").toInt()
                val pnTag = if (pnSrc == 1) rule.getString("pnTag").toInt() else null
                log += "rule of the issuing state: person-key path $pathNo" + if (pnTag != null) ", number in DG13" else ""
                val today = LocalDate.of(1900, 1, 1).plusDays(ses.getString("today").toLong())
                require(today.year.toString() == ses.getString("currentYear")) { "the service's date and year disagree" }
                // The member's secrets: only cm leaves the phone.
                stage = "member"
                val rb = ByteArray(192).also { rnd.nextBytes(it) }
                val member = JSONObject(NativeProver.memberNew(hexOf(rb)))
                if (member.has("error")) error("member secrets: " + member.getString("error"))
                val rFace = BigInteger(128, rnd)
                val built = DocInput.build(chip, today, BigInteger(member.getString("cm")), BigInteger(ses.getString("challenge")), rFace, pnTag)
                // Keyed fingerprints, then the member number and backup seed (#59).
                stage = "fingerprints"; step(t("sKeys"))
                val prep = JSONObject(NativeProver.fpPrepare(h, hexOf(chip.dg1), today.year, pathNo, if (pnTag != null) hexOf(chip.dg13!!) else "", pnTag ?: 0))
                if (prep.has("error")) error("fingerprint, round 1: " + prep.getString("error"))
                val ans = svc.evaluate(ses.getString("session"), prep.getJSONArray("pB"), prep.getJSONArray("dB"), prep.getJSONArray("nB"))
                val keys = NativeProver.fpComplete(h, prep.toString(), info.getJSONArray("K").toString(), ans.toString())
                if (JSONObject(keys).has("error")) error("fingerprint, round 2: " + JSONObject(keys).getString("error"))
                val mem = JSONObject(NativeProver.fpMember(prep.toString(), ans.toString()))
                // review of v0.19, B2: round 1's secrets (pX, dX, nX and their blinds) are not kept
                // after this point and never go into the report
                for (k in prep.keys().asSequence().toList()) prep.remove(k)
                if (mem.has("error")) error("member number: " + mem.getString("error"))
                number = mem.getString("memberNumber")
                val backupSeed = mem.getString("backupSeed")
                // Decision #85: the second lock, from the document key's OPRF value
                val docSeed = mem.optString("docBackupSeed").ifEmpty { null }
                log += "fingerprints: the service's answers verified (DLEQ) under its published key"
                // π_doc with the real tree path.
                stage = "proof"; step(t("sProof"))
                val sib = path.getJSONArray("siblings"); val idx = path.getJSONArray("pathIndex")
                val input = DocInput.withTree(DocInput.withKeys(built.json, keys), path.getString("root"),
                    List(sib.length()) { sib.getString(it) }, List(idx.length()) { idx.getString(it) })
                val r = JSONObject(NativeProver.proveDocInputs(pk, m, g, tt, input))
                if (r.has("error")) error("proof: " + r.getString("error"))
                require(r.getBoolean("verified")) { "the proof did not verify on the phone" }
                require(!r.optBoolean("testTree")) { "the test tree was used" }
                log += "proof: made and verified on the phone in ${r.getLong("witnessMs") + r.getLong("proveMs")} ms"
                // Enrol, or learn that this person is already enrolled.
                stage = "enrol"; step(t("sSend"))
                val res = try {
                    svc.enrol(ses.getString("session"), r.getJSONObject("proof"), r.getJSONArray("public"))
                } catch (e: EnrolService.Failure) {
                    val b = e.body
                    if (e.status == 409 && b != null && b.optBoolean("alreadyEnrolled")) {
                        // Already on this phone (moved from an older version, without a face
                        // template): its own password adds the template; no backup is needed (N3).
                        Profiles.withNumber(this@EnrolActivity, number ?: "")?.let { here ->
                            log += "ALREADY ENROLLED, and this membership is on this phone: adding the face template"
                            val (text, ok) = addFaceHere(here, password)
                            log += if (ok) "face template added to the member on this phone" else "face template not added (${if (pendingFaceFor != null) "password" else "nothing to add"})"
                            shareText = log.joinToString("\n")
                            runOnUiThread {
                                when {
                                    ok -> done(text, true, null)
                                    pendingFaceFor != null -> {
                                        status?.let { Ui.say(it, text, 2) }
                                        start?.visibility = View.GONE; restore?.visibility = View.VISIBLE
                                        pw2?.visibility = View.GONE; pw1?.text?.clear()
                                    }
                                    else -> done(text, false, null)
                                }
                            }
                            return@thread
                        }
                        // Decision #85: the first lock (person key) when kept; otherwise the second lock
                        // (document key), which a member of the iPhone path has
                        val blob1 = if (b.isNull("backup")) null else b.optString("backup").ifEmpty { null }
                        val blob2 = if (b.isNull("backup2")) null else b.optString("backup2").ifEmpty { null }
                        val (blob, seed) = when {
                            blob1 != null -> blob1 to backupSeed
                            blob2 != null && docSeed != null -> blob2 to docSeed
                            else -> null to backupSeed
                        }
                        pendingLock2 = if (blob1 != null && blob2 == null && docSeed != null) docSeed to ses.getString("session") else null
                        log += "ALREADY ENROLLED: the service recognised this person" + when { blob == null -> " (no backup kept)"; blob == blob1 -> " (encrypted backup returned, first lock)"; else -> " (encrypted backup returned, second lock)" }
                        val tr = blob?.let { bl -> Profiles.restoreTry(this@EnrolActivity, number ?: "") { Backup.open(bl, password, seed) } }
                        val plain = (tr as? Profiles.RestoreTry.Opened)?.plain
                        val notKept = plain?.let { saveMember(restored(it, today), password) }
                        plain?.let { addLock2(it, password)?.let { l -> log += l }; cardOf = JSONObject(it) }
                        log += if (notKept != null) "backup opened; this membership is already on this phone" else if (plain != null) "RESTORED with the password; face template of the chip photo kept on this phone only" else if (tr is Profiles.RestoreTry.Wait) "backup not tried yet (wait after wrong passwords)" else if (blob != null) "backup not opened (password)" else "nothing to restore"
                        shareText = log.joinToString("\n")
                        runOnUiThread {
                            when {
                                notKept != null -> done(notKept, false, null)
                                // the number kept in the backup, the same on either path (Decision #85; review of v0.22, M3)
                                plain != null -> done(t("already") + "\n\n" + restoredText(), true, JSONObject(plain).optString("number").ifEmpty { number })
                                blob != null -> {
                                    pendingBackup = blob; pendingSeed = seed; pendingNumber = number ?: ""
                                    val why = if (tr is Profiles.RestoreTry.Wait) waitText(tr.seconds) else t("wrongPw") + " " + t("restoreAsk")
                                    status?.let { Ui.say(it, t("already") + "\n\n" + why, 2) }
                                    start?.visibility = View.GONE; restore?.visibility = View.VISIBLE
                                    pw2?.visibility = View.GONE; pw1?.text?.clear()
                                    showDetailsButton()
                                    wrongBackupPassword(when (tr) { is Profiles.RestoreTry.Wrong -> tr.fails; is Profiles.RestoreTry.Wait -> tr.fails; else -> 0 })
                                }
                                else -> done(t("already") + "\n\n" + t("noBackup"), false, number)
                            }
                        }
                        return@thread
                    }
                    throw e
                }
                val cred = res.getJSONObject("credential")
                val e = built.expected
                val saved = JSONObject()
                    .put("version", Registration.FORMAT).put("service", EnrolService.BASE).put("enrolledDay", ses.getString("today"))
                    .put("number", number)
                    .put("member", member).put("rFace", rFace.toString())
                    .put("attrs", JSONObject().put("birthDay", e.birthDay.toString()).put("sexCode", e.sexCode.toString())
                        .put("natCode", e.natCode.toString()).put("expMonth", e.expMonth.toString()))
                    .put("credential", cred).put("msg", res.getString("msg"))
                    .put("serviceKeys", JSONObject().put("K", info.getJSONArray("K")).put("A", info.getJSONArray("A")).put("keyLeaf", info.getString("keyLeaf")))
                    .put("registerAfter", Registration.pickTime())
                    .put("wave", res.optInt("wave", 1))   // Decision #86, kept in the backup
                cardOf = saved
                log += "ENROLLED: credential signed by the service"
                log += "credential key equals the published key: ${if (cred.getJSONArray("A").toString() == info.getJSONArray("A").toString()) "yes" else "NO"}"
                // The encrypted backup first, in the same session (#59), so that a failure to keep
                // the membership on this phone cannot lose it for good (review N4).
                stage = "backup"; step(t("sBackup"))
                val backedUp = try {
                    svc.backup(ses.getString("session"), Backup.seal(saved.toString(), password, backupSeed), docSeed?.let { Backup.seal(saved.toString(), password, it) }); true
                } catch (x: Exception) { log += "backup NOT stored: ${x.message}"; false }
                if (backedUp) log += "backup: stored, encrypted (Argon2id + AES-GCM), with two locks (Decision #85)"
                stage = "save"
                val notSaved = try { saveMember(saved.toString(), password) } catch (x: OutOfMemoryError) { "lowMemory" } catch (x: Throwable) { x.message ?: x.javaClass.simpleName }
                if (notSaved != null) {
                    log += "NOT kept on this phone: $notSaved"
                    shareText = log.joinToString("\n")
                    runOnUiThread { done(if (backedUp) t("notSavedHere") else t("error", "save", notSaved), false, number) }
                    return@thread
                }
                log += "kept on this phone, encrypted under the password and the phone's secure hardware; face template of the chip photo kept on this phone only, not in the backup"
                log += "registration on the ledger: automatic, 1-10 minutes after enrolment (Decision #62)"
                log += "total time: ${(System.currentTimeMillis() - t0) / 1000} s (after the files)"
                shareText = log.joinToString("\n")
                runOnUiThread { done(if (backedUp) t("enrolled") else t("noBackupStored"), backedUp, number) }
            } catch (e: EnrolService.Failure) {
                log += "REFUSED at step '$stage' (HTTP ${e.status}): ${e.message}"
                shareText = log.joinToString("\n")
                runOnUiThread { say(explain(e, stage), 2); showDetailsButton(); start?.let { Ui.enable(it, !savedHere) } }
            } catch (e: Throwable) {
                log += "ERROR at step '$stage': ${e.javaClass.simpleName}: ${e.message}"
                shareText = log.joinToString("\n")
                val why = when {
                    e is java.io.IOException -> t("noService")
                    stage == "proof" -> t("proofFail")
                    else -> t("error", stage, e.message ?: "")
                }
                runOnUiThread { say(why, 2); showDetailsButton(); start?.let { Ui.enable(it, !savedHere) } }
            } finally {
                runOnUiThread { window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); busy(false) }
            }
        }
    }
}
