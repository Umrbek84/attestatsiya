/**
 * attestatsiya.umamatov.uz — server (Google Apps Script)
 * PIN va töğri javoblar faqat şu yerda. Sirlar kodda saqlanmaydi.
 * Birinçi marta: ornatish() ni işga tuşiring, söng Deploy → Manage deployments → Edit → New version.
 */
const SPREADSHEET_ID = "19TqlrE8taUuZwdIwpun9Gm6rWmEHrhgCmpmLB482vfo";
const DRIVE_FOLDER_ID = "18n641LlUbFRy9Mtm7p6J0XM_taz0J2F4";
const NATIJA_FILE = "natijalar.json";
const SAVOL_FILE = "savollar.json";
const SAVOL_URL = "https://raw.githubusercontent.com/Umrbek84/attestatsiya/22f2d80/data/questions.json";
const SONI = 40;

function ornatish() {
  const text = UrlFetchApp.fetch(SAVOL_URL).getContentText("UTF-8");
  const n = JSON.parse(text).length;
  faylYoz_(SAVOL_FILE, text);
  const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName("BOSHQARUV");
  const d = sh.getDataRange().getDisplayValues();
  for (let i = 1; i < d.length; i++) {
    const k = String(d[i][0]).trim().toLowerCase();
    if (k === "pin") sh.getRange(i + 1, 2).setNumberFormat("@").setValue(raqam_(6));
    if (k === "masterpin") sh.getRange(i + 1, 2).setNumberFormat("@").setValue(raqam_(10));
  }
  DriveApp.getFileById(SPREADSHEET_ID).setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
  Logger.log(n + " ta savol yuklandi. PINlar yangilandi (BOSHQARUV varağida). Jadval yopildi.");
}

function raqam_(n) {
  let s = String(1 + Math.floor(Math.random() * 9));
  while (s.length < n) s += Math.floor(Math.random() * 10);
  return s;
}
function papka_() { return DriveApp.getFolderById(DRIVE_FOLDER_ID); }
function faylOqi_(nom) {
  const it = papka_().getFilesByName(nom);
  return it.hasNext() ? it.next().getBlob().getDataAsString("UTF-8") : "";
}
function faylYoz_(nom, matn) {
  const it = papka_().getFilesByName(nom);
  if (it.hasNext()) it.next().setContent(matn);
  else papka_().createFile(nom, matn, MimeType.PLAIN_TEXT);
}
function natijalar_() {
  const t = faylOqi_(NATIJA_FILE);
  if (!t.trim()) return [];
  const a = JSON.parse(t); // buzuq fayl ustidan yozib yubormaslik uçun xato çiqsin
  if (!Array.isArray(a)) throw new Error("natijalar.json buzuq");
  return a;
}
function varaq_(nom) { return SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(nom); }

function sozlama_() {
  const r = { status: "Yopiq", pin: "", master: "", notice: "" };
  varaq_("BOSHQARUV").getDataRange().getDisplayValues().forEach(function (x) {
    const k = String(x[0]).trim().toLowerCase(), v = String(x[1]).trim();
    if (k === "status") r.status = v;
    if (k === "pin") r.pin = v;
    if (k === "masterpin") r.master = v;
    if (k === "notice") r.notice = v;
  });
  return r;
}
function royxat_() {
  return varaq_("OQITUVCHILAR").getDataRange().getDisplayValues().slice(1)
    .map(function (r) { return { school: r[0], subject: r[1], name: r[2], prevScore: r[4] }; })
    .filter(function (t) { return t.name && t.subject; });
}

// Notöğri PIN urinişlarini çeklaş
function pinTekshir_(pin, faqatAdmin) {
  const c = CacheService.getScriptCache();
  const xato = Number(c.get("xato") || 0);
  const s = sozlama_();
  const master = s.master !== "" && pin === s.master;
  if (master) return { s: s, master: true };
  if (xato >= 100) throw new Error("Juda köp notöğri uriniş. 10 daqiqadan söng qayta urining.");
  if (!faqatAdmin && s.pin !== "" && pin === s.pin) {
    if (String(s.status).toLowerCase() === "yopiq") throw new Error("Test tizimi hozirda yopiq.");
    return { s: s, master: false };
  }
  c.put("xato", String(xato + 1), 600);
  throw new Error("PIN-kod notöğri.");
}

function kalit_(school, subject, name) {
  return [school, subject, name].map(function (x) { return String(x || "").trim().toLowerCase(); }).join("|");
}
function blokVaraq_() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  let sh = ss.getSheetByName("BLOKLANGANLAR");
  if (!sh) {
    sh = ss.insertSheet("BLOKLANGANLAR");
    sh.appendRow(["Vaqt", "F.I.Sh.", "Maktab", "Fan", "Chiqishlar", "", "Ruxsat"]);
  }
  return sh;
}
function bloklangan_(k) {
  const d = blokVaraq_().getDataRange().getDisplayValues();
  for (let i = d.length - 1; i >= 1; i--) {
    if (kalit_(d[i][2], d[i][3], d[i][1]) === k) return String(d[i][6] || "Yopiq").trim() !== "Ochiq";
  }
  return false;
}
function blokYoz_(t, chiqish, ruxsat) {
  blokVaraq_().appendRow([Utilities.formatDate(new Date(), "Asia/Tashkent", "dd.MM.yyyy HH:mm"),
    t.name, t.school, t.subject, chiqish, "", ruxsat]);
}
function hafta_(ms) {
  return Utilities.formatDate(new Date(ms), "Asia/Tashkent", "YYYY-ww");
}
function aralash_(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}

const AMAL = {
  holat: function () {
    const s = sozlama_();
    return { status: s.status, notice: s.notice, teachers: royxat_().length, submitted: natijalar_().length };
  },
  royxat: function (p) {
    pinTekshir_(String(p.pin || ""), false);
    return { list: royxat_().map(function (t) { return { school: t.school, subject: t.subject, name: t.name }; }) };
  },
  boshlash: function (p) {
    const a = pinTekshir_(String(p.pin || ""), false);
    const k = kalit_(p.school, p.subject, p.name);
    const t = royxat_().filter(function (x) { return kalit_(x.school, x.subject, x.name) === k; })[0];
    if (!t) throw new Error("Siz uşbu diagnostika röyxatida topilmadingiz.");
    if (!a.master) {
      if (bloklangan_(k)) return { blocked: true };
      const h = hafta_(Date.now());
      if (natijalar_().some(function (r) { return r.ts && kalit_(r.school, r.subject, r.name) === k && hafta_(r.ts) === h; }))
        throw new Error("Siz joriy haftada diagnostikani topşirgansiz. Keyingi hafta qayta topşirasiz.");
    } else if (bloklangan_(k)) blokYoz_(t, 0, "Ochiq");
    const pool = JSON.parse(faylOqi_(SAVOL_FILE) || "[]").filter(function (q) { return q.subject === t.subject; });
    if (!pool.length) throw new Error("Uşbu fan böyiça savollar topilmadi.");
    const javob = [];
    const list = aralash_(pool).slice(0, SONI).map(function (q) {
      const o = aralash_(q.options.map(function (x, i) { return { x: x, ok: i === q.correct }; }));
      javob.push(o.map(function (v) { return v.ok; }).indexOf(true));
      return { id: q.id, topic: q.topic, question: q.question, images: q.images, options: o.map(function (v) { return v.x; }) };
    });
    const token = Utilities.getUuid();
    CacheService.getScriptCache().put(token, JSON.stringify({
      t: t, t0: Date.now(), javob: javob,
      mavzu: list.map(function (q) { return q.topic || "Umumiy mavzu"; }),
      ids: list.map(function (q) { return q.id; })
    }), 21600);
    return { token: token, list: list };
  },
  topshirish: function (p) {
    const c = CacheService.getScriptCache();
    const lock = LockService.getScriptLock();
    lock.waitLock(30000);
    try {
      const done = c.get("r_" + p.token);
      if (done) return JSON.parse(done);
      const v = JSON.parse(c.get(String(p.token)) || "null");
      if (!v) throw new Error("Test muddati tugagan yoki uriniş topilmadi.");
      const ans = p.answers || {};
      let correct = 0, wrong = 0, skipped = 0;
      const mm = {};
      const flags = v.javob.map(function (j, i) {
        const m = v.mavzu[i];
        if (!mm[m]) mm[m] = { topic: m, correct: 0, total: 0 };
        mm[m].total++;
        const bor = ans[i] !== undefined && ans[i] !== null;
        const ok = bor && Number(ans[i]) === j;
        if (!bor) skipped++; else if (ok) { correct++; mm[m].correct++; } else wrong++;
        return ok;
      });
      const total = v.javob.length;
      const percent = Math.round(correct / total * 1000) / 10;
      const topics = Object.keys(mm).map(function (m) {
        const x = mm[m]; x.percent = Math.round(x.correct / x.total * 100); return x;
      }).sort(function (a, b) { return a.percent - b.percent || b.total - a.total; });
      const weak = topics.filter(function (x) { return x.percent < 60; }).slice(0, 3).map(function (x) { return x.topic; });
      const sec = Math.max(1, Math.round((Date.now() - v.t0) / 1000));
      const rec = {
        id: "att_" + Date.now(), ts: Date.now(),
        date: Utilities.formatDate(new Date(), "Asia/Tashkent", "dd.MM.yyyy HH:mm"),
        school: v.t.school, subject: v.t.subject, name: v.t.name,
        correct: correct, wrong: wrong, skipped: skipped, total: total, percent: percent,
        timeText: ("0" + Math.floor(sec / 60)).slice(-2) + ":" + ("0" + sec % 60).slice(-2),
        switches: Number(p.switches || 0), weakTopics: weak, topics: topics
      };
      const arr = natijalar_();
      arr.unshift(rec);
      faylYoz_(NATIJA_FILE, JSON.stringify(arr));
      varaq_("NATIJALAR").appendRow([rec.id, rec.date, rec.school, rec.subject, rec.name,
        correct, total, percent, rec.timeText, weak.join("; "), rec.switches]);
      const out = { record: rec, flags: flags };
      c.put("r_" + p.token, JSON.stringify(out), 21600);
      c.remove(String(p.token));
      return out;
    } finally { lock.releaseLock(); }
  },
  blok: function (p) {
    const v = JSON.parse(CacheService.getScriptCache().get(String(p.token)) || "null");
    if (v) { blokYoz_(v.t, Number(p.switches || 4), "Yopiq"); CacheService.getScriptCache().remove(String(p.token)); }
    return {};
  },
  blokdanChiqarish: function (p) {
    pinTekshir_(String(p.pin || ""), true);
    blokYoz_({ name: p.name, school: p.school, subject: p.subject }, 0, "Ochiq");
    return {};
  },
  admin: function (p) {
    pinTekshir_(String(p.pin || ""), true);
    return { teachers: royxat_(), results: natijalar_() };
  }
};

function javob_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
function doGet() { return javob_({ ok: true }); }
function doPost(e) {
  try {
    const p = JSON.parse(e.postData.contents || "{}");
    if (!Object.prototype.hasOwnProperty.call(AMAL, p.amal)) throw new Error("Notöğri sörov. Sahifani yangilang.");
    const o = AMAL[p.amal](p);
    o.ok = true;
    return javob_(o);
  } catch (err) {
    return javob_({ ok: false, error: String(err.message || err) });
  }
}
