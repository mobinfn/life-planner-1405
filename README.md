# Life Planner 1405 · برنامه‌ریز زندگی ۱۴۰۵

A fully functional, personalized, **bilingual (Persian/English)** interactive life planner for the Jalali year **1405** — built as a pure web app with no build step. Open `index.html` and it works; all data is saved automatically in your browser.

برنامه‌ریز زندگی دوزبانه (فارسی/انگلیسی) و کاملاً کاربردی برای سال **۱۴۰۵** — یک وب‌اپ خالص بدون نیاز به بیلد. کافی است `index.html` را باز کنید؛ همه داده‌ها خودکار در مرورگر ذخیره می‌شوند.

![Screenshot placeholder](docs/screenshot.png)
<!-- TODO: add a real screenshot at docs/screenshot.png -->

## ✨ Features · امکانات

- **Bilingual UI** — instant Persian ⇄ English switching with proper RTL/LTR layouts
- **Jalali + Gregorian dates** everywhere, configurable timezone (default `Asia/Tehran`), Saturday/Monday week start
- **Today** — personalized greeting, word of the year, editable to-dos (linkable to goals), habit tracker with streaks, 5-level mood picker, water tracker, journal, fixed weekly schedule, priorities, completion ring, confetti when all tasks are done
- **Calendar** — Jalali monthly + weekly views, add/edit/delete events, daily/weekly/monthly recurrence
- **Goals** — annual goals with progress bars, milestones/subtasks, deadlines, overall progress
- **Health** — exercise, sleep, water, mood history, habit-consistency statistics
- **Finances** — income/expense tracking, savings goals with an animated savings jar, monthly overview, configurable currency
- **Content** — idea bank, production pipeline (idea → draft → producing → published), platform & publish date
- **Vision Board** — upload images, drag/resize/rearrange, motivational quotes
- **Year in Dots** — one dot per day of 1405, colored by mood; click a dot to open that day
- **Monthly Reset** — reflection, wins, challenges, goal review, habit performance, next-month priorities
- **Settings** — edit all personal info, goals & habits, colors/themes, light/dark mode, JSON backup/restore, CSV export
- **Design** — minimalist frosted-glass UI on a blue + green foundation, time-of-day landscape scene, mountain-climb progress, responsive (mobile/tablet/desktop), `prefers-reduced-motion` support
- **Typography** — Estedad (Persian, embedded locally), Fraunces + Manrope + Doto (English, Google Fonts)
- **Persistence** — automatic `localStorage` saving, works offline as static files

## 🚀 How to run · اجرا

No build step, no dependencies.

```bash
# Option 1 — just open the file
open index.html

# Option 2 — any static server
npx serve .
# or
python3 -m http.server 8000
# then visit http://localhost:8000
```

اجرای برنامه نیاز به بیلد یا نصب چیزی ندارد؛ فایل `index.html` را باز کنید یا با یک سرور استاتیک ساده اجراش کنید.

## 🛠️ Tech · فناوری

- Vanilla **HTML / CSS / JavaScript** — no framework, no bundler
- Jalali calendar conversion implemented in `js/jalali.js` (verified: 2026-12-29 = 1405-10-08, Nowruz 1405 = 2026-03-21)
- `localStorage` persistence with JSON backup/restore and CSV export
- Fonts: [Estedad](https://github.com/aminabedi68/Estedad) (SIL OFL 1.1, embedded in `assets/fonts/`), Fraunces, Manrope, Doto via Google Fonts

## 📁 Structure

```
life-planner-1405/
├── index.html
├── css/style.css
├── js/
│   ├── jalali.js    # Jalali ⇄ Gregorian conversion
│   ├── i18n.js      # Persian/English strings
│   └── app.js       # the whole app
└── assets/fonts/    # Estedad woff2 (300–900) + OFL.txt
```

## 👤 Personalization

Defaults are set for **Mobin Fatholahi · مبین فتح‌الهی** (year 1405, word of the year «تمرکز» / Focus). Everything — name, goals, habits, colors, schedule defaults, currency, timezone — is editable in **Settings**.

## 📄 License

[MIT](LICENSE) © Mobin Fatholahi. The Estedad font is licensed separately under the SIL Open Font License 1.1 (see `assets/fonts/OFL.txt`).
