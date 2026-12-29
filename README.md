# Life Planner 1405 · برنامه‌ریز زندگی ۱۴۰۵

A fully functional, **bilingual (Persian/English)** interactive life planner for the Jalali year **1405** — built as a pure web app with no build step. On first run it asks **your** name, word of the year, goals and habits, then makes the notebook yours. Open `index.html` and it works; all data is saved automatically in your browser.

🌐 **Live demo:** https://mobinfn.github.io/life-planner-1405/ · **Repository:** https://github.com/mobinfn/life-planner-1405

برنامه‌ریز زندگی دوزبانه (فارسی/انگلیسی) و کاملاً کاربردی برای سال **۱۴۰۵** — یک وب‌اپ خالص بدون نیاز به بیلد. در اولین اجرا اسم، کلمه سال، هدف‌ها و عادت‌های **خودتان** را می‌پرسد و دفتر را مال شما می‌کند. کافی است `index.html` را باز کنید؛ همه داده‌ها خودکار در مرورگر ذخیره می‌شوند.

![Screenshot placeholder](docs/screenshot.png)
<!-- TODO: add a real screenshot at docs/screenshot.png -->

## ✨ Features · امکانات

- **Bilingual UI** — instant Persian ⇄ English switching with proper RTL/LTR layouts
- **Jalali + Gregorian dates** everywhere, configurable timezone (default `Asia/Tehran`), Saturday/Monday week start
- **First-run onboarding** — choose your own name, word of the year, up to three goals and the habits you want to track (presets + custom); everything stays editable in Settings
- **Today** — greeting with your name, word of the year, large quick-add, featured focus card with thick progress bar, editable to-dos (linkable to goals), habit tracker with streaks, 5-level mood picker, water tracker, journal, your own weekly schedule (editable in Settings), priorities, completion ring, confetti when all tasks are done
- **Calendar** — Jalali monthly + weekly views, add/edit/delete events, daily/weekly/monthly recurrence
- **Goals** — annual goals with progress bars, milestones/subtasks, deadlines, overall progress
- **Health** — exercise, sleep, water, mood history, habit-consistency statistics
- **Finances** — income/expense tracking, savings goals with an animated savings jar, monthly overview, configurable currency
- **Content** — idea bank, production pipeline (idea → draft → producing → published), platform & publish date
- **Vision Board** — upload images, drag/resize/rearrange, motivational quotes
- **Year in Dots** — one dot per day of 1405, colored by mood; click a dot to open that day
- **Monthly Reset** — reflection, wins, challenges, goal review, habit performance, next-month priorities
- **Settings** — edit all personal info, goals & habits, colors/themes, light/dark mode, JSON backup/restore, CSV export
- **Design** — warm paper-notebook minimalism: ivory background with faint ruled lines, deep/sage green, soft sage chips, peach tape accents on featured cards, off-white cards with thin sage borders and pill buttons, floating sidebar, time-of-day scene, mountain-climb progress, responsive (mobile/tablet/desktop), `prefers-reduced-motion` support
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

There is no built-in person: on first run the planner asks **your name**, your word of the year, up to three goals and your habits, and starts with an empty weekly schedule for you to fill in. Everything — name, goals, habits, colors, weekly schedule, currency, timezone — stays editable in **Settings**. Your data never leaves your browser.

## 📄 License

[MIT](LICENSE) — see the LICENSE file for the copyright notice. The Estedad font is licensed separately under the SIL Open Font License 1.1 (see `assets/fonts/OFL.txt`).
