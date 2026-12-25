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
  phoneCallImmunityMs: 3000, // Şundan qisqa çalğiş (qönğiroq, bildirişnoma) çiqiş deb sanalmaydi

  // Server (Google Apps Script). PIN, röyxat va töğri javoblar faqat serverda.
  apiUrl: "https://script.google.com/macros/s/AKfycbzm6QQHpGQKHQ1ztZM1zR_GkOXZaZu5nR99U_7HtDrPh0HkDkirVLFvJ5tHg9MdNaUP/exec",

  // Kiriş-çiqiş hisoblagiç (GoatCounter)
  goatCounterEndpoint: "https://umamatov.goatcounter.com/count",
  goatCounterSite: "https://umamatov.goatcounter.com"
};
