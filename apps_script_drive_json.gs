/**
 * attestatsiya.umamatov.uz — server (Google Apps Script)
 * Kodlar, röyxat, savollar va töğri javoblar faqat jadvalda va Driveʼda: bu faylga yozilmaydi.
 *
 * Yangilaş tartibi:
 *   1. Drive papkasidagi savollar.json örniga yangi nusxani yuklang (qölda, bu kod unga tegmaydi).
 *   2. Şu kodni qöying va ornatish() ni bir marta işga tuşiring.
 *   3. Deploy → Manage deployments → Edit → New version.
 */
const SPREADSHEET_ID = "19TqlrE8taUuZwdIwpun9Gm6rWmEHrhgCmpmLB482vfo";
const DRIVE_FOLDER_ID = "18n641LlUbFRy9Mtm7p6J0XM_taz0J2F4";
const NATIJA_FILE = "natijalar.json";
const SAVOL_FILE = "savollar.json";
const SONI = 40;        // bitta testdagi savollar
const DAQIQA = 60;      // test vaqti
const MUDDAT = 65;      // javob qabul qilinadigan oxirgi daqiqa
const KOD_UZUNLIGI = 8; // şaxsiy kod raqamlari

// Eski fan nomlari yangisiga ötkaziladi (jadvalda eski nom qolgan bölsa ham fan topiladi)
const FAN_NOMI = { "boshlang'ich ta'lim": "Boşlanğiç taʼlim", "tasviriy san'at": "Tasviriy sanʼat" };
const NATIJA_USTUN = ["ID", "Sana", "Maktab", "Fan", "F.I.Ş.", "Töğri", "Jami", "Foiz", "Sarflangan vaqt",
  "Eng sust mavzular", "Çiqişlar", "Mavzular", "Javobsiz", "Vaqt (ms)"];
const TEST_USTUN = ["Test kodi", "Boşlandi (ms)", "Vaqt", "Kalit", "Holat", "Maʼlumot"];

// ---------- BIR MARTALIK SOZLAŞ ----------
// Qayta işga tuşirsa ham boladi: mavjud kodlar va Master PIN özgarmaydi, savollar.json ga tegilmaydi.
function ornatish() {
  masterniTekshir_();
  natijaVaraq_(); testVaraq_(); blokVaraq_();
  const eski = eskiNatijalarniKochir_();
  const fan = fanNomlariniYangila_();
  const kod = kodlarniYarat();
  DriveApp.getFileById(SPREADSHEET_ID).setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
  Logger.log("Tayyor. Yangi şaxsiy kodlar: " + kod + " ta; fan nomi yangilangan kataklar: " + fan +
    "; mavzulari köçirilgan eski natijalar: " + eski + ".");
  savollarniTekshir();
}

// Savollar bazasini tekşiradi (özgartirmaydi)
function savollarniTekshir() {
  const s = {};
  savollar_().forEach(function (q) { s[q.subject] = (s[q.subject] || 0) + 1; });
  const kam = Object.keys(s).filter(function (f) { return s[f] < 80; });
  const yoq = royxat_().map(function (t) { return t.subject; })
    .filter(function (f, i, a) { return a.indexOf(f) === i && !s[f]; });
  Logger.log("Savollar: " + JSON.stringify(s));
  Logger.log(kam.length ? "DIQQAT, 80 tadan kam: " + kam.join(", ") : "Har fanda kamida 80 ta savol bor.");
  if (yoq.length) Logger.log("DIQQAT, savoli yöq fanlar: " + yoq.join(", "));
}

// OQITUVCHILAR varağining D ustuniga har pedagog uçun şaxsiy kod yozadi.
// Bitta pedagogning kodini almaştiriş: D katagini öçirib, şu funksiyani qayta işga tuşiring.
function kodlarniYarat() {
  const sh = varaq_("OQITUVCHILAR"), n = sh.getLastRow() - 1;
  if (n < 1) return 0;
  const d = sh.getRange(2, 1, n, 4).getDisplayValues();
  const band = {}, egasi = {}, togri = new RegExp("^\\d{" + KOD_UZUNLIGI + "}$");
  const kim = function (r) { return kalit_(r[0], "", r[2]); };
  d.forEach(function (r) { if (togri.test(r[3])) { band[r[3]] = 1; egasi[kim(r)] = r[3]; } });
  let yangi = 0;
  const ustun = d.map(function (r) {
    if (!r[2]) return [r[3]];
    const k = kim(r);
    if (!egasi[k]) {
      let kod; do { kod = raqam_(KOD_UZUNLIGI); } while (band[kod]);
      band[kod] = 1; egasi[k] = kod; yangi++;
    }
    return [egasi[k]]; // ikki fanli pedagogda bitta kod
  });
  sh.getRange(2, 4, n, 1).setNumberFormat("@").setValues(ustun);
  sh.getRange(1, 4).setValue("Şaxsiy kod");
  return yangi;
}

function masterniTekshir_() {
  const sh = varaq_("BOSHQARUV"), d = sh.getDataRange().getDisplayValues();
  for (let i = 1; i < d.length; i++) {
    if (String(d[i][0]).trim().toLowerCase() === "masterpin" && !String(d[i][1]).trim())
      sh.getRange(i + 1, 2).setNumberFormat("@").setValue(raqam_(10));
  }
}

function fanNomlariniYangila_() {
  let soni = 0;
  [["OQITUVCHILAR", 2], ["NATIJALAR", 4], ["BLOKLANGANLAR", 4]].forEach(function (x) {
    const sh = varaq_(x[0]), n = sh.getLastRow() - 1;
    if (n < 1) return;
    const r = sh.getRange(2, x[1], n, 1), d = r.getDisplayValues();
    let bor = false;
    const y = d.map(function (v) { const f = fan_(v[0]); if (f !== v[0]) { bor = true; soni++; } return [f]; });
    if (bor) r.setValues(y);
  });
  return soni;
}

// Avval faqat natijalar.json da turgan mavzular tahlili NATIJALAR varağiga köçiriladi.
// Fayldan oldin zaxira nusxa olinadi: varaqda yöq natijalar şu nusxada qoladi.
function eskiNatijalarniKochir_() {
  const it = papka_().getFilesByName(NATIJA_FILE);
  if (!it.hasNext()) return 0;
  const f = it.next();
  let a = [];
  try { a = JSON.parse(f.getBlob().getDataAsString("UTF-8") || "[]"); } catch (e) { a = []; }
  const byId = {};
  a.forEach(function (r) { byId[r.id] = r; });
  const sh = natijaVaraq_(), n = sh.getLastRow() - 1;
  if (n < 1 || !a.length) return 0;
  const ids = sh.getRange(2, 1, n, 1).getDisplayValues(), r = sh.getRange(2, 12, n, 3), v = r.getValues();
  let soni = 0;
  ids.forEach(function (x, i) {
    const e = byId[x[0]];
    if (!e || v[i][0]) return;
    v[i] = [JSON.stringify(e.topics || []), Number(e.skipped || 0), Number(e.ts || 0)];
    soni++;
  });
  if (soni) {
    f.makeCopy("natijalar_zaxira_" + sana_("yyyy-MM-dd_HHmm") + ".json", papka_());
    r.setValues(v);
  }
  return soni;
}

// ---------- YORDAMÇI ----------
function raqam_(n) {
  let s = "";
  while (s.length < n) s += parseInt(Utilities.getUuid().replace(/-/g, "").slice(0, 10), 16) % 1000000007;
  s = s.slice(-n);
  return s[0] === "0" ? "7" + s.slice(1) : s;
}
function sana_(f, ms) { return Utilities.formatDate(ms ? new Date(ms) : new Date(), "Asia/Tashkent", f); }
function matn_(v) { return "'" + String(v === undefined || v === null ? "" : v); } // jadval matnni sana yoki formulaga aylantirmasin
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
function kitob_() { return SpreadsheetApp.openById(SPREADSHEET_ID); }
function varaq_(nom) { return kitob_().getSheetByName(nom); }
function yangiVaraq_(nom, ustun) {
  const ss = kitob_();
  let sh = ss.getSheetByName(nom);
  if (!sh) { sh = ss.insertSheet(nom); sh.appendRow(ustun); sh.setFrozenRows(1); }
  return sh;
}
function testVaraq_() { return yangiVaraq_("TESTLAR", TEST_USTUN); }
function blokVaraq_() { return yangiVaraq_("BLOKLANGANLAR", ["Vaqt", "F.I.Ş.", "Maktab", "Fan", "Çiqişlar", "", "Ruxsat"]); }
function natijaVaraq_() {
  const sh = yangiVaraq_("NATIJALAR", NATIJA_USTUN);
  if (!sh.getRange(1, 12).getDisplayValue()) sh.getRange(1, 1, 1, NATIJA_USTUN.length).setValues([NATIJA_USTUN]);
  return sh;
}
function fan_(s) {
  const t = String(s || "").trim();
  return FAN_NOMI[t.toLowerCase().replace(/[‘’ʻʼ`´]/g, "'")] || t;
}
function kalit_(school, subject, name) {
  return [school, fan_(subject), name].map(function (x) { return String(x || "").trim().toLowerCase(); }).join("|");
}
function ochiqmi_(v) { return /^o(ç|ch)iq$/.test(String(v || "").trim().toLowerCase()); }
// Hafta raqami: duşanbadan yakşanbagaça, Toşkent vaqti (UTC+5)
function hafta_(ms) { return Math.floor((Math.floor((Number(ms) + 18000000) / 86400000) + 3) / 7); }
function aralash_(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}
function xato_(matn, kod) { const e = new Error(matn); e.kod = kod; return e; }

// ---------- JADVAL ----------
function sozlama_() {
  const r = { status: "Yopiq", master: "", notice: "" };
  varaq_("BOSHQARUV").getDataRange().getDisplayValues().forEach(function (x) {
    const k = String(x[0]).trim().toLowerCase(), v = String(x[1]).trim();
    if (k === "status") r.status = v;
    if (k === "masterpin") r.master = v;
    if (k === "notice") r.notice = v;
  });
  return r;
}
function royxat_() {
  return varaq_("OQITUVCHILAR").getDataRange().getDisplayValues().slice(1)
    .map(function (r) {
      return { school: r[0].trim(), subject: fan_(r[1]), name: r[2].trim(), kod: String(r[3]).trim(), prevScore: r[4] };
    })
    .filter(function (t) { return t.name && t.subject; });
}
function savollar_() {
  return JSON.parse(faylOqi_(SAVOL_FILE) || "[]").map(function (q) { q.subject = fan_(q.subject); return q; });
}

// Natijalarning yagona manbai — NATIJALAR varaği. Qator öçirilsa, monitoringdan ham yöqoladi.
function natijalar_() {
  const r = natijaVaraq_().getDataRange(), d = r.getDisplayValues(), v = r.getValues(), a = [];
  for (let i = d.length - 1; i >= 1; i--) {
    const x = d[i];
    if (!x[4]) continue;
    let topics = [];
    try { topics = JSON.parse(x[11] || "[]"); } catch (e) { topics = []; }
    const correct = Number(v[i][5]) || 0, total = Number(v[i][6]) || 0, skipped = Number(v[i][12]) || 0;
    const m = /^att_(\d+)/.exec(x[0]);
    a.push({
      id: x[0] || "q" + (i + 1), ts: Number(v[i][13]) || (m ? Number(m[1]) : 0), date: x[1],
      school: x[2], subject: fan_(x[3]), name: x[4], correct: correct, total: total, skipped: skipped,
      wrong: Math.max(0, total - correct - skipped), percent: total ? Math.round(correct / total * 1000) / 10 : 0,
      timeText: x[8], weakTopics: x[9].split(";").map(function (t) { return t.trim(); }).filter(String),
      switches: Number(v[i][10]) || 0, topics: topics
    });
  }
  return a;
}
// natijalar.json — varaqning nusxasi: faqat varaq özgargan bölsa qayta yoziladi
function natijaFayl_(a) {
  const t = JSON.stringify(a), p = PropertiesService.getScriptProperties();
  const iz = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, t, Utilities.Charset.UTF_8));
  if (p.getProperty("natija_iz") === iz) return;
  faylYoz_(NATIJA_FILE, t);
  p.setProperty("natija_iz", iz);
}
function haftadaBormi_(k) {
  const h = hafta_(Date.now());
  return natijalar_().some(function (r) { return r.ts && hafta_(r.ts) === h && kalit_(r.school, r.subject, r.name) === k; });
}

function bloklangan_(k) {
  const d = blokVaraq_().getDataRange().getDisplayValues();
  for (let i = d.length - 1; i >= 1; i--) {
    if (kalit_(d[i][2], d[i][3], d[i][1]) === k) return !ochiqmi_(d[i][6]);
  }
  return false;
}
function blokYoz_(t, chiqish, ruxsat) {
  blokVaraq_().appendRow([matn_(sana_("dd.MM.yyyy HH:mm")), matn_(t.name), matn_(t.school), matn_(t.subject), chiqish, "", ruxsat]);
}

// ---------- KIRIŞ ----------
// Çeklov avval tekşiriladi (Master PIN uçun ham) va maktab hamda qurilma kesimida hisoblanadi:
// bitta maktab yoki qurilmadagi xatolar boşqalarni töxtatmaydi.
function kirish_(p, faqatAdmin) {
  const c = CacheService.getScriptCache();
  const pin = String(p.pin || "").trim(), school = String(p.school || "").trim().slice(0, 60);
  const q = String(p.q || "").replace(/[^\w-]/g, "").slice(0, 40) || "nomalum";
  const kesim = faqatAdmin ? [["xa|" + q, 5], ["xa_hamma", 200]] : [["xq|" + q, 10], ["xm|" + school, 40]];
  const son = kesim.map(function (k) { return Number(c.get(k[0]) || 0); });
  if (son.some(function (n, i) { return n >= kesim[i][1]; }))
    throw new Error("Juda köp notöğri uriniş. 10 daqiqadan söng qayta urining.");
  const s = sozlama_();
  const list = faqatAdmin ? [] : royxat_().filter(function (t) { return t.school === school; });
  if (s.master !== "" && pin === s.master) return { master: true, list: list };
  const ozi = pin.length === KOD_UZUNLIGI ? list.filter(function (t) { return t.kod === pin; }) : [];
  if (ozi.length) {
    if (!ochiqmi_(s.status)) throw new Error("Test tizimi hozirda yopiq.");
    return { master: false, list: ozi };
  }
  kesim.forEach(function (k, i) { c.put(k[0], String(son[i] + 1), 600); });
  throw new Error(faqatAdmin ? "Master PIN notöğri." : "Maktab yoki şaxsiy kod notöğri.");
}

// ---------- TESTLAR ----------
function testTop_(sh, token) {
  token = String(token || "").replace(/[^\w-]/g, "");
  if (token.length < 30) return null;
  const f = sh.getRange("A:A").createTextFinder(token).matchEntireCell(true).findNext();
  return f ? testOqi_(sh, f.getRow()) : null;
}
function testOqi_(sh, row) {
  const v = sh.getRange(row, 1, 1, TEST_USTUN.length).getValues()[0];
  return { row: row, token: String(v[0]), t0: Number(v[1]), kalit: String(v[3]), holat: String(v[4]), d: JSON.parse(v[5] || "{}") };
}
function testlari_(sh, k) {
  return sh.getRange("D:D").createTextFinder(k).matchEntireCell(true).findAll()
    .map(function (r) { return testOqi_(sh, r.getRow()); });
}
function testHolat_(sh, t, holat, d) { sh.getRange(t.row, 5, 1, 2).setValues([[holat, JSON.stringify(d || t.d)]]); }
// Varaq kattalaşsa, 60 kundan eski qatorlar öçiriladi
function testTozala_(sh) {
  if (sh.getLastRow() < 6000) return;
  const v = sh.getRange(2, 2, 2000, 1).getValues(), chegara = Date.now() - 60 * 86400000;
  let n = 0;
  while (n < v.length && Number(v[n][0]) < chegara) n++;
  if (n) sh.deleteRows(2, n);
}
// Öquvçiga faqat matn ketadi: savol ID si va töğri javob yuborilmaydi
function savolRoyxati_(d, byId) {
  return d.ids.map(function (id, i) {
    const q = byId[id];
    return { topic: q.topic || "Umumiy mavzu", question: q.question, images: q.images, options: d.tart[i].map(function (j) { return q.options[j]; }) };
  });
}

const AMAL = {
  holat: function () {
    const c = CacheService.getScriptCache(), bor = c.get("holat");
    if (bor) return JSON.parse(bor);
    const s = sozlama_(), topshirgan = {};
    natijalar_().forEach(function (r) { topshirgan[kalit_(r.school, r.subject, r.name)] = 1; });
    const o = { status: ochiqmi_(s.status) ? "Oçiq" : "Yopiq", notice: s.notice, teachers: royxat_().length, submitted: Object.keys(topshirgan).length };
    c.put("holat", JSON.stringify(o), 60);
    return o;
  },
  // Şaxsiy kod: faqat özining qatorlari. Master PIN: faqat tanlangan maktab.
  royxat: function (p) {
    return { list: kirish_(p, false).list.map(function (t) { return { school: t.school, subject: t.subject, name: t.name }; }) };
  },
  boshlash: function (p) {
    const a = kirish_(p, false);
    const k = kalit_(p.school, p.subject, p.name);
    const t = a.list.filter(function (x) { return kalit_(x.school, x.subject, x.name) === k; })[0];
    if (!t) throw new Error("Siz uşbu diagnostika röyxatida topilmadingiz.");
    if (bloklangan_(k)) {
      if (!a.master) return { blocked: true };
      blokYoz_(t, 0, "Oçiq");
    }
    const pool = savollar_().filter(function (q) { return q.subject === t.subject; }), byId = {};
    if (!pool.length) throw new Error("Uşbu fan böyiça savollar topilmadi.");
    pool.forEach(function (q) { byId[q.id] = q; });

    const lock = LockService.getScriptLock();
    lock.waitLock(30000);
    try {
      if (!a.master && haftadaBormi_(k))
        throw new Error("Siz joriy haftada diagnostikani topşirgansiz. Keyingi hafta qayta topşirasiz.");
      const sh = testVaraq_(), eski = testlari_(sh, k), korgan = {};
      for (let i = 0; i < eski.length; i++) {
        const e = eski[i], daq = (Date.now() - e.t0) / 60000;
        (e.d.ids || []).forEach(function (id) { korgan[id] = 1; });
        if (e.holat !== "Faol") continue;
        if (daq >= MUDDAT || !e.d.ids.every(function (id) { return byId[id]; })) { testHolat_(sh, e, "Muddati ötgan"); continue; }
        if (daq >= DAQIQA) throw new Error("Oldingi testingiz vaqti tugadi. Javoblar şu qurilmada qolgan bölsa, sahifani yangilab «Tasdiqlaş»ni bosing; aks holda 5 daqiqadan söng qayta kiring.");
        // Qayta kiriş: öşa kod, öşa savollar, qolgan vaqt
        return { token: e.token, list: savolRoyxati_(e.d, byId), qoldi: Math.round((DAQIQA - daq) * 60), davom: true };
      }
      // Avval körmagan savollar, yetmasa qolganlari
      const yangi = pool.filter(function (q) { return !korgan[q.id]; }), kor = pool.filter(function (q) { return korgan[q.id]; });
      const tanlov = aralash_(aralash_(yangi).concat(aralash_(kor)).slice(0, SONI));
      const d = { ids: [], tart: [], javob: [], mavzu: [], m: a.master ? 1 : 0 };
      tanlov.forEach(function (q) {
        const o = aralash_(q.options.map(function (x, i) { return i; }));
        d.ids.push(q.id); d.tart.push(o); d.javob.push(o.indexOf(q.correct)); d.mavzu.push(q.topic || "Umumiy mavzu");
      });
      const token = Utilities.getUuid();
      testTozala_(sh);
      sh.appendRow([token, Date.now(), matn_(sana_("dd.MM.yyyy HH:mm")), matn_(k), "Faol", JSON.stringify(Object.assign({ t: { school: t.school, subject: t.subject, name: t.name } }, d))]);
      SpreadsheetApp.flush();
      return { token: token, list: savolRoyxati_(d, byId), qoldi: DAQIQA * 60 };
    } finally { lock.releaseLock(); }
  },
  topshirish: function (p) {
    const lock = LockService.getScriptLock();
    lock.waitLock(30000);
    try {
      const sh = testVaraq_(), e = testTop_(sh, p.token);
      if (!e) throw xato_("Test kodi topilmadi. Masʼul xodimga murojaat qiling.", "yoq");
      if (e.holat === "Topşirildi") return e.d.javobi; // javob yetib bormay, qayta yuborilgan
      if (e.holat === "Bloklandi") throw xato_("Bu test bloklangan.", "blok");
      const v = e.d, now = Date.now();
      if (e.holat !== "Faol" || now - e.t0 > MUDDAT * 60000) {
        if (e.holat === "Faol") testHolat_(sh, e, "Muddati ötgan");
        throw xato_("Test vaqti (" + MUDDAT + " daqiqa) ötib ketgan, natija qabul qilinmadi.", "muddat");
      }
      if (!v.m && haftadaBormi_(e.kalit)) {
        testHolat_(sh, e, "Takror");
        throw xato_("Joriy haftada bu fandan natijangiz bor. Takroriy natija qabul qilinmaydi.", "takror");
      }
      const ans = p.answers && typeof p.answers === "object" ? p.answers : {};
      let correct = 0, wrong = 0, skipped = 0;
      const mm = {};
      v.javob.forEach(function (j, i) {
        const m = v.mavzu[i];
        if (!mm[m]) mm[m] = { topic: m, correct: 0, total: 0 };
        mm[m].total++;
        if (ans[i] === undefined || ans[i] === null || ans[i] === "") skipped++;
        else if (Number(ans[i]) === j) { correct++; mm[m].correct++; } else wrong++;
      });
      const foizla = function (o) {
        return Object.keys(o).map(function (m) { const x = o[m]; x.percent = Math.round(x.correct / x.total * 100); return x; })
          .sort(function (a, b) { return a.percent - b.percent || b.total - a.total; });
      };
      const total = v.javob.length, percent = Math.round(correct / total * 1000) / 10, topics = foizla(mm);
      const weak = topics.filter(function (x) { return x.percent < 60; }).slice(0, 3).map(function (x) { return x.topic; });
      const sec = Math.max(1, Math.round((now - e.t0) / 1000));
      const rec = {
        id: "att_" + now, ts: now, date: sana_("dd.MM.yyyy HH:mm", now), school: v.t.school, subject: v.t.subject, name: v.t.name,
        correct: correct, wrong: wrong, skipped: skipped, total: total, percent: percent,
        timeText: ("0" + Math.floor(sec / 60)).slice(-2) + ":" + ("0" + sec % 60).slice(-2), switches: Number(p.switches) || 0
      };
      natijaVaraq_().appendRow([rec.id, matn_(rec.date), matn_(rec.school), matn_(rec.subject), matn_(rec.name), correct, total, percent,
        matn_(rec.timeText), matn_(weak.join("; ")), rec.switches, JSON.stringify(topics), skipped, now]);
      // Pedagogga 3 tadan kam savolli mavzular birlaştirib beriladi: aks holda qaysi savol xato ekani bilinib qoladi
      const uch = {};
      topics.forEach(function (x) {
        const n = x.total < 3 ? "Boşqa mavzular" : x.topic;
        if (!uch[n]) uch[n] = { topic: n, correct: 0, total: 0 };
        uch[n].correct += x.correct; uch[n].total += x.total;
      });
      rec.topics = foizla(uch);
      const out = { record: rec };
      testHolat_(sh, e, "Topşirildi", { ids: v.ids, javobi: out });
      SpreadsheetApp.flush();
      CacheService.getScriptCache().remove("holat");
      return out;
    } finally { lock.releaseLock(); }
  },
  blok: function (p) {
    const lock = LockService.getScriptLock();
    lock.waitLock(30000);
    try {
      const sh = testVaraq_(), e = testTop_(sh, p.token);
      if (e && e.holat === "Faol") { blokYoz_(e.d.t, Number(p.switches) || 4, "Yopiq"); testHolat_(sh, e, "Bloklandi"); }
      return {};
    } finally { lock.releaseLock(); }
  },
  blokdanChiqarish: function (p) {
    kirish_(p, true);
    const k = kalit_(p.school, p.subject, p.name);
    const t = royxat_().filter(function (x) { return kalit_(x.school, x.subject, x.name) === k; })[0];
    if (!t) throw new Error("Pedagog röyxatda topilmadi.");
    blokYoz_(t, 0, "Oçiq");
    return {};
  },
  admin: function (p) {
    kirish_(p, true);
    const a = natijalar_();
    try { natijaFayl_(a); } catch (e) { console.error(e); } // nusxa yozilmasa ham monitoring işlaydi
    return {
      teachers: royxat_().map(function (t) { return { school: t.school, subject: t.subject, name: t.name, prevScore: t.prevScore }; }),
      results: a
    };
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
    return javob_({ ok: false, error: String(err.message || err), kod: err.kod });
  }
}
