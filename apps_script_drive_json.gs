/**
 * attestatsiya.umamatov.uz — Google Apps Script (Sheet + Drive natijalar.json)
 * 1. Google Sheet (19TqlrE8taUuZwdIwpun9Gm6rWmEHrhgCmpmLB482vfo) → Extensions → Apps Script ga joylang.
 * 2. Deploy → New deployment → Web app (Execute as: Me, Who has access: Anyone).
 * 3. Olingan /exec URL ni config.js dagi submitScriptUrl ga qöying.
 */
const SPREADSHEET_ID = "19TqlrE8taUuZwdIwpun9Gm6rWmEHrhgCmpmLB482vfo";
const DRIVE_FOLDER_ID = "18n641LlUbFRy9Mtm7p6J0XM_taz0J2F4";
const JSON_FILENAME = "natijalar.json";

function doPost(e) {
  try {
    const payload = JSON.parse(e.postData.contents || "{}");
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName("NATIJALAR") || ss.insertSheet("NATIJALAR");

    // 1. Google Sheet NATIJALAR varag'iga qator qo'shish
    sheet.appendRow([
      payload.id || ("att_" + Date.now()),
      payload.date || new Date().toISOString(),
      payload.school || "",
      payload.subject || "",
      payload.name || "",
      Number(payload.correct || 0),
      Number(payload.total || 40),
      Number(payload.percent || 0),
      payload.timeText || "",
      payload.weakTopics || "",
      Number(payload.switches || 0)
    ]);

    // 2. Drive papkadagi natijalar.json faylini yangilash
    const folder = DriveApp.getFolderById(DRIVE_FOLDER_ID);
    const files = folder.getFilesByName(JSON_FILENAME);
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
      id: payload.id || ("att_" + Date.now()),
      date: payload.date || new Date().toISOString(),
      school: payload.school || "",
      subject: payload.subject || "",
      name: payload.name || "",
      correct: Number(payload.correct || 0),
      total: Number(payload.total || 40),
      percent: Number(payload.percent || 0),
      timeText: payload.timeText || "",
      weakTopics: payload.weakTopics ? String(payload.weakTopics).split(";").map(s => s.trim()).filter(Boolean) : [],
      topics: Array.isArray(payload.topics) ? payload.topics : [],
      answers: Array.isArray(payload.answers) ? payload.answers : [],
      switches: Number(payload.switches || 0)
    });

    const jsonText = JSON.stringify(arr, null, 2);
    if (file) {
      file.setContent(jsonText);
    } else {
      folder.createFile(JSON_FILENAME, jsonText, MimeType.PLAIN_TEXT);
    }

    return ContentService.createTextOutput(JSON.stringify({ ok: true, count: arr.length }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
