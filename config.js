/**
 * attestatsiya.umamatov.uz — Markaziy sozlamalar fayli
 * Google Drive va Google Sheets ulanganda faqat shu yerdagi havolalar yangilanadi.
 */
window.ATTEST_CONFIG = {
  siteName: "attestatsiya.umamatov.uz",
  title: "Dastlabki diagnostika — Attestatsiya",
  orgName: "Qöşköpir tumani taʼlim bölimi",
  responsible: "Umrbek Mamatov",
  phone: "+998 99 660 14 15",
  telegram: "@umrbek_mamatov",
  email: "umrbek84@gmail.com",

  // Test sozlamalari (2026-yilgi spetsifikatsiya kelganda yangilanadi)
  questionsPerTest: 40,
  defaultMinutes: 60,
  maxTabSwitches: 3,
  phoneCallImmunityMs: 7000, // Telefonda qöngʼiroq/bildirişnoma uçun 7 soniya immunitet

  // Kirish va boshqaruv (Google Sheet ulanganda avtomatik jonli yangilanadi)
  defaultPin: "",
  masterPin: "",
  defaultStatus: "Ochiq", // "Ochiq" | "Yopiq"
  allowDemoMode: true, // Oʼqituvçilar röyxati yuklangunça namuna rejimini yoqib turiş

  // Google Sheets / Apps Script manzillari (ПЕД АТТЕСТАЦИЯ → attestatsiya.umamatov.uz)
  spreadsheetId: "19TqlrE8taUuZwdIwpun9Gm6rWmEHrhgCmpmLB482vfo",
  sheets: {
    controlCsvUrl: "https://docs.google.com/spreadsheets/d/19TqlrE8taUuZwdIwpun9Gm6rWmEHrhgCmpmLB482vfo/gviz/tq?tqx=out:csv&sheet=BOSHQARUV",
    teachersCsvUrl: "https://docs.google.com/spreadsheets/d/19TqlrE8taUuZwdIwpun9Gm6rWmEHrhgCmpmLB482vfo/gviz/tq?tqx=out:csv&sheet=OQITUVCHILAR",
    resultsCsvUrl: "https://docs.google.com/spreadsheets/d/19TqlrE8taUuZwdIwpun9Gm6rWmEHrhgCmpmLB482vfo/gviz/tq?tqx=out:csv&sheet=NATIJALAR",
    submitScriptUrl: "https://script.google.com/macros/s/AKfycbzm6QQHpGQKHQ1ztZM1zR_GkOXZaZu5nR99U_7HtDrPh0HkDkirVLFvJ5tHg9MdNaUP/exec"  // Google Apps Script Web App URL (POST natija yuboriş uçun)
  },

  // Kiriş-çiqiş hisoblagič (GoatCounter)
  goatCounterEndpoint: "https://umamatov.goatcounter.com/count",
  goatCounterSite: "https://umamatov.goatcounter.com"
};
