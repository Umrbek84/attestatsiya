# attestatsiya.umamatov.uz

Qöşköpir tumani pedagoglari uçun haftalik dastlabki diagnostika (attestatsiyaga tayyorgarlik). Sayt GitHub Pagesʼda, server Google Apps Scriptʼda, maʼlumot Google Sheets va Driveʼda turadi.

## Qanday işlaydi
- Pedagog maktabini tanlaydi va **şaxsiy kodini** (8 raqam) kiritadi. Röyxatda faqat özi körinadi.
- 40 ta savol, 60 daqiqa. Sahifadan çiqib ketsa, öşa kod bilan qaytib davom etadi: savollar, javoblar va vaqt saqlanadi. Server 65 daqiqadan keyin javobni qabul qilmaydi.
- Haftada bir marta topşiriladi (hafta duşanbadan boşlanadi, Toşkent vaqti). Qayta urinişga Master PIN bilan ruxsat beriladi.
- Natijada ball va mavzular böyiça tahlil çiqadi. Qaysi savol töğri, qaysi biri xato ekani körsatilmaydi.
- Monitoring va Davomat Master PIN bilan oçiladi, har daqiqada özi yangilanadi. Bir haftada bir neça uriniş bölsa, eng past natija olinadi.

## Fayllar
| Fayl | Vazifasi |
|---|---|
| `index.html`, `app.js`, `styles.css` | Sayt |
| `config.js` | Apps Script manzili va test sozlamalari |
| `apps_script_drive_json.gs` | Server kodi (Apps Scriptʼga qölda qöyiladi) |
| `data/subjects_meta.json`, `data/questions_meta.json` | Fan va mavzular soni, **javobsiz** |

## Repoga qöyilmaydi
Repo oçiq. Savollar bazasi (`savollar.json`), töğri javoblar, PIN, şaxsiy kodlar, pedagoglar röyxati va natijalar bu yerga **heç qaçon** qöşilmaydi. Ular faqat Driveʼdagi yopiq papkada turadi.

## Serverni yangilaş
1. Driveʼdagi papkada `savollar.json` ning yangi nusxasini yuklang (eski fayl ustidan, «Versiyalarni boşqariş» orqali).
2. Apps Scriptʼga `apps_script_drive_json.gs` matnini töliq qöying va saqlang.
3. `ornatish` funksiyasini işga tuşiring, jurnalni öqing.
4. **Deploy → Manage deployments → Edit → New version → Deploy**. Manzil özgarmaydi.
5. Şu zahoti saytni ham yangilang: eski sayt yangi server bilan işlamaydi.

## Google jadval varaqlari
- `BOSHQARUV`: holat, Master PIN, eʼlon.
- `OQITUVCHILAR`: röyxat va şaxsiy kodlar. Kodni almaştiriş uçun katakni böşatib, `kodlarniYarat` ni işga tuşiring.
- `NATIJALAR`: natijalarning asosiy manbai. Qator öçirilsa, monitoringdan ham yöqoladi.
- `TESTLAR`: boşlangan testlar va javob kaliti. Qölda tahrirlanmaydi.
- `BLOKLANGANLAR`: bloklangan pedagoglar.

## DNS (ahost.uz)
| Type | Host | Target |
|---|---|---|
| CNAME | `attestatsiya` | `umrbek84.github.io` |
