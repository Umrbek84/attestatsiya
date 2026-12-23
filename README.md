# Attestatsiya Platformasi (`attestatsiya.umamatov.uz`)

O'qituvchilar uchun bepul attestatsiya tayyorgarlik platformasi.

## Sayt manzili
- Domen: `http://attestatsiya.umamatov.uz` (HTTPS sertifikat GitHub Pages tomonidan avtomatik chiqariladi)
- Hosting: GitHub Pages (`main` branch, `/` root)
- Repozitoriy: `https://github.com/Umrbek84/attestatsiya`

## Imkoniyatlar
- Fanlar bo'yicha testlar va barcha fanlardan aralash test
- **Mashq rejimi** (darhol to'g'ri javob va izoh bilan) va **Imtihon rejimi** (taymer bilan)
- Savollarni belgilab qo'yish va savollar xaritasi
- Natijalar tahlili: to'g'ri / xato / javobsiz, filtr va "Xatolar ustida ishlash"
- Oxirgi natijalar tarixi (`localStorage`)
- O'z savollar bazangizni `.json` yoki `.csv` formatida yuklash (brauzer ichida)
- Yorug' / qorong'u rejim va mobil qurilmalarga moslashuvchan dizayn

## Yangi savol qo'shish
Barcha foydalanuvchilar uchun umumiy savollarni doimiy qo'shish uchun [`data/questions.json`](data/questions.json) faylini tahrirlab `main` branch'ga push qiling.

## DNS sozlamalari (`ahost.uz`)
| Type  | Name / Host    | Value / Target       | TTL   |
|-------|----------------|----------------------|-------|
| CNAME | `attestatsiya` | `umrbek84.github.io` | 14440 |
