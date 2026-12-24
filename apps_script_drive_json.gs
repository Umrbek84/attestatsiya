/**
 * attestatsiya.umamatov.uz — Xavfsiz Server Backend (Google Apps Script)
 *
 * Qanday öqnatiş kerak:
 * 1. Google Sheet (19TqlrE8taUuZwdIwpun9Gm6rWmEHrhgCmpmLB482vfo) → Extensions → Apps Script ga joylang.
 * 2. Eski kodni töliq öçirib, uşbu kodni qöying va saqlang (Ctrl+S).
 * 3. Deploy → Manage deployments → Edit (qalamça) → Version: New version → Deploy bosing.
 *    (Yangi deployment yaratmang, /exec manzili özgarmaydi.)
 * 4. Şundan söng Google Sheet ulanışini "Restricted / Faqat özingiz" ga yopişingiz mumkin.
 */
const SPREADSHEET_ID = "19TqlrE8taUuZwdIwpun9Gm6rWmEHrhgCmpmLB482vfo";
const DRIVE_FOLDER_ID = "18n641LlUbFRy9Mtm7p6J0XM_taz0J2F4";
const RESULTS_JSON_FILENAME = "natijalar.json";
const QUESTIONS_JSON_FILENAME = "questions.json";
const QUESTIONS_PER_TEST = 40;

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getControl_() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sh = ss.getSheetByName("BOSHQARUV");
  const ctrl = { status: "Yopiq", pin: "", masterPin: "", notice: "" };
  if (!sh) return ctrl;
  const rows = sh.getDataRange().getDisplayValues();
  for (let i = 0; i < rows.length; i++) {
    const k = String(rows[i][0] || "").trim().toLowerCase();
    const v = String(rows[i][1] || "").trim();
    if (!v) continue;
    if (k.indexOf("status") !== -1 || k.indexOf("holat") !== -1) ctrl.status = v;
    else if (k === "pin" || k.indexOf("kunlik") !== -1) ctrl.pin = v;
    else if (k.indexOf("master") !== -1) ctrl.masterPin = v;
    else if (k.indexOf("notice") !== -1 || k.indexOf("elon") !== -1) ctrl.notice = v;
  }
  return ctrl;
}

function getTeachers_() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sh = ss.getSheetByName("OQITUVCHILAR");
  if (!sh) return [];
  const rows = sh.getDataRange().getDisplayValues();
  const list = [];
  for (let i = 1; i < rows.length; i++) {
    const school = String(rows[i][0] || "").trim();
    const subject = String(rows[i][1] || "").trim();
    const name = String(rows[i][2] || "").trim();
    if (school && subject && name) {
      list.push({ school: school, subject: subject, name: name });
    }
  }
  return list;
}

function getQuestions_() {
  // 1. Avval Drive papkadagi questions.json dan öqişga harakat qilamiz
  try {
    const folder = DriveApp.getFolderById(DRIVE_FOLDER_ID);
    const files = folder.getFilesByName(QUESTIONS_JSON_FILENAME);
    if (files.hasNext()) {
      const txt = files.next().getBlob().getDataAsString("UTF-8");
      const parsed = JSON.parse(txt);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (_) {}

  // 2. Zaxira: Google Sheet dagi SAVOLLAR varağidan öqiş
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sh = ss.getSheetByName("SAVOLLAR");
  if (!sh) return [];
  const rows = sh.getDataRange().getDisplayValues();
  if (rows.length < 2) return [];
  const hdr = rows[0].map(function (h) { return String(h || "").trim().toLowerCase(); });
  const idx = function (names, def) {
    for (let i = 0; i < names.length; i++) {
      const pos = hdr.indexOf(names[i]);
      if (pos !== -1) return pos;
    }
    return def;
  };
  const cId = idx(["id"], 0);
  const cSub = idx(["subject", "fan"], 1);
  const cTop = idx(["topic", "mavzu"], 2);
  const cQ = idx(["question", "savol"], 3);
  const cA = idx(["a", "opt_a", "variant_a"], 4);
  const cB = idx(["b", "opt_b", "variant_b"], 5);
  const cC = idx(["c", "opt_c", "variant_c"], 6);
  const cD = idx(["d", "opt_d", "variant_d"], 7);
  const cCor = idx(["correct", "togri", "javob"], 8);

  const out = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const qText = String(r[cQ] || "").trim();
    const sub = String(r[cSub] || "").trim();
    if (!qText || !sub) continue;
    const opts = [r[cA], r[cB], r[cC], r[cD]].map(function (x) { return String(x || "").trim(); });
    let cor = 0;
    const rawCor = String(r[cCor] || "").trim().toUpperCase();
    if (rawCor === "A" || rawCor === "0") cor = 0;
    else if (rawCor === "B" || rawCor === "1") cor = 1;
    else if (rawCor === "C" || rawCor === "2") cor = 2;
    else if (rawCor === "D" || rawCor === "3") cor = 3;
    out.push({
      id: String(r[cId] || ("q_" + i)).trim(),
      subject: sub,
      topic: String(r[cTop] || "Umumiy mavzu").trim(),
      question: qText,
      options: opts,
      correct: cor
    });
  }
  return out;
}

function getResultsArray_() {
  try {
    const folder = DriveApp.getFolderById(DRIVE_FOLDER_ID);
    const files = folder.getFilesByName(RESULTS_JSON_FILENAME);
    if (files.hasNext()) {
      const content = files.next().getBlob().getDataAsString("UTF-8");
      if (content && content.trim().startsWith("[")) {
        const arr = JSON.parse(content);
        if (Array.isArray(arr)) return arr;
      }
    }
  } catch (_) {}

  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sh = ss.getSheetByName("NATIJALAR");
  if (!sh) return [];
  const rows = sh.getDataRange().getDisplayValues();
  const out = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r[2] || !r[3] || !r[4]) continue;
    out.push({
      id: r[0] || ("r_" + i),
      date: r[1] || "",
      school: r[2] || "",
      subject: r[3] || "",
      name: r[4] || "",
      correct: Number(r[5]) || 0,
      total: Number(r[6]) || 40,
      percent: Number(r[7]) || 0,
      timeText: r[8] || "",
      weakTopics: r[9] ? String(r[9]).split(";").map(function (s) { return s.trim(); }).filter(Boolean) : [],
      switches: Number(r[10]) || 0,
      topics: []
    });
  }
  return out;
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

function blokKalit_(school, subject, name) {
  return [school, subject, name].map(function (x) { return String(x || "").trim().toLowerCase(); }).join("|");
}

function getBlockState_(school, subject, name) {
  const d = blokVaraq_().getDataRange().getDisplayValues();
  const k = blokKalit_(school, subject, name);
  for (let i = d.length - 1; i >= 1; i--) {
    if (blokKalit_(d[i][2], d[i][3], d[i][1]) === k) {
      return String(d[i][6] || "Yopiq").trim();
    }
  }
  return "";
}

function getWeekKey_(dateObj) {
  const d = new Date(dateObj.getTime());
  d.setHours(0, 0, 0, 0);
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day + 3);
  const firstThu = new Date(d.getFullYear(), 0, 4);
  const week = 1 + Math.round(((d - firstThu) / 86400000 - 3 + ((firstThu.getDay() + 6) % 7)) / 7);
  return d.getFullYear() + "-W" + (week < 10 ? "0" + week : week);
}

function shuffleArr_(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function doGet(e) {
  try {
    const p = (e && e.parameter) || {};
    const action = String(p.action || "").trim();
    const tur = String(p.tur || "").trim();

    if (tur === "blokHolat") {
      return jsonOut_({ ok: true, ruxsat: getBlockState_(p.school, p.subject, p.name) });
    }

    if (action === "init") {
      const ctrl = getControl_();
      const teachers = getTeachers_();
      const qs = getQuestions_();
      const subMap = {};
      for (let i = 0; i < qs.length; i++) {
        subMap[qs[i].subject] = (subMap[qs[i].subject] || 0) + 1;
      }
      return jsonOut_({
        ok: true,
        status: ctrl.status,
        notice: ctrl.notice,
        questionsCount: qs.length,
        subjectsCount: Object.keys(subMap).length,
        teachers: teachers
      });
    }

    if (action === "unlock") {
      const ctrl = getControl_();
      const mPin = String(p.masterPin || "").trim();
      if (!ctrl.masterPin || mPin !== ctrl.masterPin) {
        return jsonOut_({ ok: false, error: "Master PIN notöğri!" });
      }
      blokVaraq_().appendRow([
        Utilities.formatDate(new Date(), "Asia/Tashkent", "dd.MM.yyyy HH:mm"),
        p.name || "", p.school || "", p.subject || "", 0, "", "Ochiq"
      ]);
      return jsonOut_({ ok: true });
    }

    if (action === "startTest") {
      const ctrl = getControl_();
      const school = String(p.school || "").trim();
      const subject = String(p.subject || "").trim();
      const name = String(p.name || "").trim();
      const pin = String(p.pin || "").trim();

      const isMaster = !!(ctrl.masterPin && pin === ctrl.masterPin);
      const isOpen = String(ctrl.status || "").toLowerCase() !== "yopiq";

      if (!isOpen && !isMaster) {
        return jsonOut_({ ok: false, error: "Test tizimi hozirda yopiq. Maʼlumot uçun boş mutaxassis bilan boğlaning." });
      }
      if (!isMaster && (!ctrl.pin || pin !== ctrl.pin)) {
        return jsonOut_({ ok: false, error: "PIN-kod notöğri. Qayta tekşiring." });
      }

      if (!isMaster) {
        const teachers = getTeachers_();
        if (teachers.length > 0) {
          const exists = teachers.some(function (t) {
            return t.school === school && t.subject === subject && t.name === name;
          });
          if (!exists) {
            return jsonOut_({ ok: false, error: "Siz uşbu diagnostika röyxatida topilmadingiz." });
          }
        }
        const blk = getBlockState_(school, subject, name);
        if (blk === "Yopiq") {
          return jsonOut_({ ok: false, blocked: true, error: "Bloklangan" });
        }
        const curWeek = getWeekKey_(new Date());
        const results = getResultsArray_();
        for (let i = 0; i < results.length; i++) {
          const r = results[i];
          if (r.school === school && r.subject === subject && r.name === name && r.date) {
            const d = new Date(r.date);
            if (!isNaN(d.getTime()) && getWeekKey_(d) === curWeek) {
              return jsonOut_({
                ok: false,
                alreadySubmitted: true,
                error: "Siz joriy haftada diagnostikani allaqachon topşirgansiz (" + r.correct + "/" + r.total + " · " + String(r.percent).replace(".", ",") + "%). Keyingi hafta qayta topşirişingiz mumkin."
              });
            }
          }
        }
      }

      const allQ = getQuestions_().filter(function (q) { return q.subject === subject; });
      if (!allQ.length) {
        return jsonOut_({ ok: false, error: "Uşbu fan böyiça savollar topilmadi." });
      }

      const picked = shuffleArr_(allQ).slice(0, QUESTIONS_PER_TEST);
      const sessionId = "ses_" + Utilities.getUuid();
      const answerKey = {};
      const clientQuestions = picked.map(function (q) {
        const opts = Array.isArray(q.options) ? q.options : [];
        const indexed = opts.map(function (text, idx) {
          return { text: text, isCorrect: idx === Number(q.correct) };
        });
        const shuf = shuffleArr_(indexed);
        let newCorrect = 0;
        const cleanOpts = shuf.map(function (o, idx) {
          if (o.isCorrect) newCorrect = idx;
          return o.text;
        });
        answerKey[q.id] = { correct: newCorrect, topic: q.topic || "Umumiy mavzu" };
        return {
          id: q.id,
          subject: q.subject,
          topic: q.topic || "Umumiy mavzu",
          question: q.question,
          options: cleanOpts,
          images: Array.isArray(q.images) ? q.images : undefined
        };
      });

      CacheService.getScriptCache().put(sessionId, JSON.stringify({
        school: school,
        subject: subject,
        name: name,
        isMaster: isMaster,
        keys: answerKey
      }), 21600);

      return jsonOut_({
        ok: true,
        sessionId: sessionId,
        isMaster: isMaster,
        questions: clientQuestions
      });
    }

    // Default / action=results -> Drive natijalar.json
    return jsonOut_(getResultsArray_());
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    const payload = JSON.parse((e && e.postData && e.postData.contents) || "{}");

    if (payload.tur === "blok") {
      blokVaraq_().appendRow([
        Utilities.formatDate(new Date(), "Asia/Tashkent", "dd.MM.yyyy HH:mm"),
        payload.name || "", payload.school || "", payload.subject || "",
        Number(payload.switches || 4), "", "Yopiq"
      ]);
      return jsonOut_({ ok: true });
    }

    // Serverda ball hisoblaş
    let correct = 0;
    let wrong = 0;
    let skipped = 0;
    const topicMap = {};
    const itemResults = [];

    const sessionId = String(payload.sessionId || "").trim();
    const cachedRaw = sessionId ? CacheService.getScriptCache().get(sessionId) : null;
    const sessionData = cachedRaw ? JSON.parse(cachedRaw) : null;
    const keys = (sessionData && sessionData.keys) || null;

    let fallbackMap = null;
    if (!keys) {
      fallbackMap = {};
      const allQ = getQuestions_();
      for (let i = 0; i < allQ.length; i++) {
        fallbackMap[allQ[i].id] = allQ[i];
      }
    }

    const submittedAnswers = Array.isArray(payload.answers) ? payload.answers : [];
    for (let i = 0; i < submittedAnswers.length; i++) {
      const item = submittedAnswers[i];
      const qid = item.id;
      const userAns = (item.userAns === null || item.userAns === undefined) ? null : Number(item.userAns);
      const isSkipped = userAns === null || isNaN(userAns);

      let isCorrect = false;
      let topic = item.topic || "Umumiy mavzu";

      if (keys && keys[qid]) {
        topic = keys[qid].topic || topic;
        isCorrect = !isSkipped && userAns === Number(keys[qid].correct);
      } else if (fallbackMap && fallbackMap[qid]) {
        const fq = fallbackMap[qid];
        topic = fq.topic || topic;
        const correctText = (fq.options && fq.options[Number(fq.correct)]) || "";
        isCorrect = !isSkipped && String(item.selectedText || "") === String(correctText);
      }

      if (isSkipped) skipped++;
      else if (isCorrect) correct++;
      else wrong++;

      if (!topicMap[topic]) topicMap[topic] = { topic: topic, correct: 0, total: 0 };
      topicMap[topic].total++;
      if (isCorrect) topicMap[topic].correct++;

      itemResults.push({ id: qid, isCorrect: isCorrect, isSkipped: isSkipped });
    }

    if (sessionId) {
      try { CacheService.getScriptCache().remove(sessionId); } catch (_) {}
    }

    const total = submittedAnswers.length || 40;
    const percent = total ? Math.round((correct / total) * 1000) / 10 : 0;
    const topics = Object.keys(topicMap).map(function (k) {
      const t = topicMap[k];
      return { topic: t.topic, correct: t.correct, total: t.total, percent: Math.round((t.correct / t.total) * 100) };
    }).sort(function (a, b) {
      return a.percent - b.percent || b.total - a.total;
    });
    const weakTopics = topics.filter(function (t) { return t.percent < 60; }).slice(0, 3).map(function (t) { return t.topic; });

    const recId = "att_" + Date.now();
    const recDate = new Date().toISOString();

    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName("NATIJALAR") || ss.insertSheet("NATIJALAR");
    sheet.appendRow([
      recId,
      recDate,
      payload.school || "",
      payload.subject || "",
      payload.name || "",
      correct,
      total,
      percent,
      payload.timeText || "",
      weakTopics.join("; "),
      Number(payload.switches || 0)
    ]);

    const folder = DriveApp.getFolderById(DRIVE_FOLDER_ID);
    const files = folder.getFilesByName(RESULTS_JSON_FILENAME);
    let arr = [];
    let file = null;
    if (files.hasNext()) {
      file = files.next();
      try {
        const parsed = JSON.parse(file.getBlob().getDataAsString("UTF-8"));
        if (Array.isArray(parsed)) arr = parsed;
      } catch (_) {}
    }

    arr.unshift({
      id: recId,
      date: recDate,
      school: payload.school || "",
      subject: payload.subject || "",
      name: payload.name || "",
      correct: correct,
      total: total,
      percent: percent,
      timeText: payload.timeText || "",
      weakTopics: weakTopics,
      topics: topics,
      switches: Number(payload.switches || 0)
    });

    const jsonText = JSON.stringify(arr, null, 2);
    if (file) file.setContent(jsonText);
    else folder.createFile(RESULTS_JSON_FILENAME, jsonText, MimeType.PLAIN_TEXT);

    return jsonOut_({
      ok: true,
      result: {
        id: recId,
        date: recDate,
        correct: correct,
        wrong: wrong,
        skipped: skipped,
        total: total,
        percent: percent,
        timeText: payload.timeText || "",
        weakTopics: weakTopics,
        topics: topics,
        itemResults: itemResults
      }
    });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}
