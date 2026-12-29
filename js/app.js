/* Life Planner 1405 — vanilla JS app. Data persists in localStorage. */
(function () {
  'use strict';
  var KEY = 'lifePlanner1405.v1';
  var uid = function () { return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  /* ---------- default state (editable personalization) ---------- */
  function defaults() {
    return {
      settings: {
        nameFa: '', nameEn: '', year: 1405, onboarded: false,
        wordFa: '', wordEn: '', lang: 'fa', theme: 'light',
        timezone: 'Asia/Tehran', weekStart: 'sat', currency: 'تومان',
        color1: '#2e6b4f', color2: '#8fbc94'
      },
      habits: [],
      goals: [],
      // Weekly schedule: dow 0=Saturday … 6=Friday. Empty until the user fills it (Settings).
      schedule: [],
      daily: [],
      days: {}, events: [], finances: [], savings: [], content: [], vision: [], monthly: {}
    };
  }
  var S;
  try { S = JSON.parse(localStorage.getItem(KEY)) || defaults(); } catch (e) { S = defaults(); }
  if (!S.settings) S = defaults();
  // Migration: earlier builds shipped one person's name/goals/habits/schedule as
  // defaults. Treat that old default name as unset so onboarding runs, and clear
  // the old personal schedule; the user's own logged data is kept.
  (function migrate() {
    var OLD_FA = '\u0645\u0628\u06cc\u0646\u0020\u0641\u062a\u062d\u200c\u0627\u0644\u0647\u06cc';
    var OLD_EN = 'Mob' + 'in Fath' + 'olahi';
    if (S.settings.nameFa === OLD_FA || S.settings.nameEn === OLD_EN) {
      S.settings.nameFa = ''; S.settings.nameEn = ''; S.settings.onboarded = false;
      S.schedule = []; S.daily = [];
      if (S.goals.length && S.goals.every(function (g) { return ['g1','g2','g3'].indexOf(g.id) >= 0; })) S.goals = [];
      if (S.habits.length && S.habits.every(function (h) { return ['h1','h2','h3','h4','h5'].indexOf(h.id) >= 0; })) S.habits = [];
      if (S.settings.wordFa === '\u062a\u0645\u0631\u06a9\u0632') { S.settings.wordFa = ''; S.settings.wordEn = ''; }
    }
    if (S.settings.onboarded === undefined) S.settings.onboarded = !!(S.settings.nameFa || S.settings.nameEn);
  })();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('⚠ storage full'); } }
  save();

  /* ---------- helpers ---------- */
  var page = 'today';
  var viewDate = todayISO();          // day being viewed (Today page / dots)
  var calCursor = null;               // {jy, jm} for calendar
  var calMode = 'month';
  function t() { return I18N[S.settings.lang]; }
  function L(fa, en) { return S.settings.lang === 'fa' ? fa : en; }
  function num(n) {
    n = Number(n) || 0;
    return S.settings.lang === 'fa' ? n.toLocaleString('fa-IR', { useGrouping: false }) : n.toLocaleString('en-US');
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function isoOf(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseISO(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addDays(iso, n) { var d = parseISO(iso); d.setDate(d.getDate() + n); return isoOf(d); }
  function todayISO() {
    try {
      var parts = new Intl.DateTimeFormat('en-CA', { timeZone: S.settings.timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
      return parts; // en-CA gives YYYY-MM-DD
    } catch (e) { return isoOf(new Date()); }
  }
  function nowHour() {
    try { return +new Intl.DateTimeFormat('en-GB', { timeZone: S.settings.timezone, hour: '2-digit', hour12: false }).format(new Date()); }
    catch (e) { return new Date().getHours(); }
  }
  function jal(iso) { var d = parseISO(iso); return Jalali.toJalaali(d.getFullYear(), d.getMonth() + 1, d.getDate()); }
  function fmtJalali(iso) { var j = jal(iso); return num(j.jd) + ' ' + t().jMonths[j.jm - 1] + ' ' + num(j.jy); }
  function fmtGreg(iso) { var d = parseISO(iso); return num(d.getDate()) + ' ' + t().gMonths[d.getMonth()] + ' ' + num(d.getFullYear()); }
  function dowSat(iso) { return (parseISO(iso).getDay() + 1) % 7; } // 0=Sat
  function day(iso) {
    if (!S.days[iso]) S.days[iso] = { todos: [], habits: {}, mood: 0, water: 0, journal: '', priorities: [], sleep: '', exercise: '' };
    return S.days[iso];
  }
  function toast(msg) {
    var el = document.getElementById('toast'); el.textContent = msg; el.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }
  function streak(habitId, upto) {
    var n = 0, iso = upto;
    if (!(day(iso).habits || {})[habitId]) iso = addDays(iso, -1);
    while ((S.days[iso] && S.days[iso].habits || {})[habitId]) { n++; iso = addDays(iso, -1); }
    return n;
  }
  function completion(iso) {
    var d = day(iso), total = 0, done = 0;
    d.todos.forEach(function (x) { total++; if (x.done) done++; });
    S.habits.forEach(function (h) { total++; if (d.habits[h.id]) done++; });
    if (d.mood) { total++; done++; } else total++;
    total++; if (d.water >= 8) done++; else done += d.water / 8;
    return total ? Math.round(done / total * 100) : 0;
  }
  function eventsOn(iso) {
    return S.events.filter(function (e) {
      if (e.date === iso) return true;
      if (!e.repeat || e.repeat === 'none' || iso < e.date) return false;
      var a = parseISO(e.date), b = parseISO(iso);
      if (e.repeat === 'daily') return true;
      if (e.repeat === 'weekly') return a.getDay() === b.getDay();
      if (e.repeat === 'monthly') return a.getDate() === b.getDate();
      return false;
    }).sort(function (a, b) { return (a.from || '').localeCompare(b.from || ''); });
  }
  function scheduleOn(iso) {
    var dow = dowSat(iso);
    return S.schedule.filter(function (s) { return s.dow === dow; })
      .concat(S.daily).sort(function (a, b) { return a.from.localeCompare(b.from); });
  }

  /* ---------- scene (time-of-day landscape + mountain) ---------- */
  function renderScene() {
    var h = nowHour(), dark = S.settings.theme === 'dark';
    var sky = dark ? ['#16241d', '#1e3329'] :
      h < 6 ? ['#22392e', '#35594a'] : h < 11 ? ['#f3ecd9', '#eef3e4'] :
      h < 16 ? ['#f7f1de', '#edf3e2'] : h < 19 ? ['#f6dfc2', '#f9ecd8'] : ['#2c4238', '#5d7263'];
    var sunX = 12 + (Math.max(5, Math.min(19, h)) - 5) / 14 * 76;
    var sunY = h < 6 || h >= 19 ? 22 : 58 - Math.sin((h - 6) / 13 * Math.PI) * 38;
    var pct = yearProgress();
    var cx = 60 + pct * 8.8, cy = 330 - pct * 2.5; // climber on the slope (viewBox 1000x380)
    document.getElementById('scene').innerHTML =
      '<svg viewBox="0 0 1000 380" preserveAspectRatio="none" aria-hidden="true">' +
      '<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + sky[0] + '"/><stop offset="1" stop-color="' + sky[1] + '"/></linearGradient>' +
      '<linearGradient id="mtn" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + S.settings.color1 + '"/><stop offset="1" stop-color="' + S.settings.color2 + '"/></linearGradient></defs>' +
      '<rect width="1000" height="380" fill="url(#sky)"/>' +
      '<circle cx="' + (sunX * 10) + '" cy="' + (sunY * 3.2) + '" r="34" fill="' + (h < 6 || h >= 19 ? '#f4f6fb' : '#ffd166') + '" opacity=".9"/>' +
      '<path d="M0 380 L240 170 L420 300 L640 90 L820 260 L1000 150 L1000 380 Z" fill="url(#mtn)" opacity=".34"/>' +
      '<path d="M0 380 L180 250 L400 340 L620 190 L840 330 L1000 250 L1000 380 Z" fill="url(#mtn)" opacity=".5"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="9" fill="#fff" stroke="' + S.settings.color1 + '" stroke-width="4"/>' +
      '</svg>';
  }
  function yearProgress() {
    var y = S.settings.year;
    var start = Jalali.toGregorian(y, 1, 1), end = Jalali.toGregorian(y + 1, 1, 1);
    var s = new Date(start.gy, start.gm - 1, start.gd), e = new Date(end.gy, end.gm - 1, end.gd);
    var now = parseISO(todayISO());
    return Math.max(0, Math.min(100, Math.round((now - s) / (e - s) * 100)));
  }

  /* ---------- confetti ---------- */
  function confetti() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var cv = document.getElementById('confetti'), ctx = cv.getContext('2d');
    cv.width = innerWidth; cv.height = innerHeight;
    var colors = [S.settings.color1, S.settings.color2, '#ffd166', '#f472b6', '#60a5fa'];
    var parts = Array.from({ length: 140 }, function () {
      return { x: Math.random() * cv.width, y: -20 - Math.random() * cv.height * .4, w: 6 + Math.random() * 7,
        h: 8 + Math.random() * 9, vy: 2.4 + Math.random() * 3.4, vx: -1.6 + Math.random() * 3.2,
        r: Math.random() * Math.PI, vr: -.12 + Math.random() * .24, c: colors[~~(Math.random() * colors.length)] };
    });
    var t0 = performance.now();
    (function frame(now) {
      ctx.clearRect(0, 0, cv.width, cv.height);
      parts.forEach(function (p) {
        p.y += p.vy; p.x += p.vx; p.r += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
      });
      if (now - t0 < 2600) requestAnimationFrame(frame); else ctx.clearRect(0, 0, cv.width, cv.height);
    })(t0);
  }

  /* ---------- shell ---------- */
  var PAGES = [
    ['today', '☀️'], ['calendar', '🗓️'], ['goals', '🎯'], ['health', '💚'], ['finances', '💰'],
    ['content', '✍️'], ['vision', '🖼️'], ['dots', '🔵'], ['reset', '🌙'], ['settings', '⚙️']
  ];
  function renderShell() {
    var st = S.settings;
    document.documentElement.lang = st.lang;
    document.documentElement.dir = st.lang === 'fa' ? 'rtl' : 'ltr';
    document.documentElement.dataset.theme = st.theme;
    document.documentElement.style.setProperty('--c1', st.color1);
    document.documentElement.style.setProperty('--c2', st.color2);
    document.getElementById('sidebar').innerHTML =
      '<div class="brand"><div class="logo">' + esc(t().appName) + ' ' + num(st.year) + '</div>' +
      '<div class="sub">' + esc(L(st.nameFa, st.nameEn)) +
      (L(st.wordFa, st.wordEn) ? ' · ' + esc(t().wordOfYear) + ': ' + esc(L(st.wordFa, st.wordEn)) : '') + '</div></div>' +
      PAGES.map(function (p) {
        return '<button class="nav-btn' + (page === p[0] ? ' active' : '') + '" data-page="' + p[0] + '">' +
          '<span class="ic">' + p[1] + '</span><span class="lbl">' + esc(t()[p[0]]) + '</span></button>';
      }).join('') +
      '<div class="side-foot"><button class="chip-btn" id="lang-btn">' + (st.lang === 'fa' ? 'EN' : 'فارسی') + '</button>' +
      '<button class="chip-btn" id="theme-btn">' + (st.theme === 'dark' ? '☀️' : '🌙') + '</button></div>';
    document.querySelectorAll('[data-page]').forEach(function (b) {
      b.onclick = function () { page = b.dataset.page; render(); };
    });
    document.getElementById('lang-btn').onclick = function () {
      st.lang = st.lang === 'fa' ? 'en' : 'fa'; save(); render();
    };
    document.getElementById('theme-btn').onclick = function () {
      st.theme = st.theme === 'dark' ? 'light' : 'dark'; save(); render();
    };
    renderScene();
  }
  function needsOnboarding() { return !S.settings.onboarded || !(S.settings.nameFa || S.settings.nameEn); }
  function render() {
    renderShell();
    if (needsOnboarding()) { pageOnboarding(document.getElementById('main')); window.scrollTo(0, 0); return; }
    var m = document.getElementById('main');
    ({ today: pageToday, calendar: pageCalendar, goals: pageGoals, health: pageHealth,
       finances: pageFinances, content: pageContent, vision: pageVision, dots: pageDots,
       reset: pageReset, settings: pageSettings })[page](m);
    window.scrollTo(0, 0);
  }
  function ring(pct) {
    var r = 48, c = 2 * Math.PI * r;
    return '<svg class="ring" viewBox="0 0 118 118" role="img" aria-label="' + pct + '%">' +
      '<defs><linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + S.settings.color1 + '"/><stop offset="1" stop-color="' + S.settings.color2 + '"/></linearGradient></defs>' +
      '<circle class="track" cx="59" cy="59" r="' + r + '"/>' +
      '<circle class="bar" cx="59" cy="59" r="' + r + '" stroke-dasharray="' + c + '" stroke-dashoffset="' + (c * (1 - pct / 100)) + '" transform="rotate(-90 59 59)"/>' +
      '<text x="59" y="68" text-anchor="middle" font-size="26">' + pct + '%</text></svg>';
  }
  function modal(html) {
    var root = document.getElementById('modal-root');
    root.innerHTML = '<div class="modal-bg"><div class="modal" role="dialog" aria-modal="true">' + html + '</div></div>';
    root.querySelector('.modal-bg').addEventListener('click', function (e) { if (e.target === e.currentTarget) closeModal(); });
    var f = root.querySelector('input,textarea,select'); if (f) f.focus();
  }
  function closeModal() { document.getElementById('modal-root').innerHTML = ''; }
  function download(name, text, type) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: type || 'application/json' }));
    a.download = name; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 800);
  }


  /* ---------- ONBOARDING (first run: user chooses their own name) ---------- */
  function pageOnboarding(m) {
    var st = S.settings;
    document.body.classList.add('onboarding');
    m.innerHTML =
      '<section class="card onboard tape"><div class="row" style="justify-content:space-between;align-items:start">' +
      '<div><h1 class="ob-title">' + esc(t().obTitle) + '</h1><p class="muted">' + esc(t().obSub) + '</p></div>' +
      '<button class="chip-btn" id="ob-lang" style="flex:0 0 auto">' + (st.lang === 'fa' ? 'EN' : 'فارسی') + '</button></div>' +
      '<label class="f">' + esc(t().obName) + ' *</label>' +
      '<input id="ob-name" class="pill-input" placeholder="' + esc(t().obNamePh) + '" autocomplete="name">' +
      '<label class="f">' + esc(t().obWord) + '</label>' +
      '<input id="ob-word" class="pill-input" placeholder="' + esc(t().obWordPh) + '">' +
      '<label class="f">' + esc(t().obGoals) + '</label>' +
      [1, 2, 3].map(function (i) {
        return '<input class="pill-input ob-goal" placeholder="' + esc(t().obGoalPh) + ' ' + num(i) + '" style="margin-bottom:10px">';
      }).join('') +
      '<label class="f">' + esc(t().obHabits) + '</label><div class="preset-row">' +
      t().habitPresets.map(function (h, i) {
        return '<label class="preset-chip"><input type="checkbox" class="ob-habit" value="' + i + '"' + (i < 3 ? ' checked' : '') + '> ' + esc(L(h[0], h[1])) + '</label>';
      }).join('') + '</div>' +
      '<input id="ob-custom" class="pill-input" placeholder="' + esc(t().obCustomHabit) + '" style="margin-top:12px">' +
      '<button class="btn ob-start" id="ob-start">' + esc(t().obStart) + '</button></section>';
    m.querySelector('#ob-lang').onclick = function () {
      st.lang = st.lang === 'fa' ? 'en' : 'fa'; save(); render();
    };
    m.querySelector('#ob-start').onclick = function () {
      var name = m.querySelector('#ob-name').value.trim();
      if (!name) { toast(t().obNameRequired); m.querySelector('#ob-name').focus(); return; }
      st.nameFa = name; st.nameEn = name;
      var word = m.querySelector('#ob-word').value.trim();
      st.wordFa = word; st.wordEn = word;
      var goals = Array.prototype.map.call(m.querySelectorAll('.ob-goal'), function (i) { return i.value.trim(); })
        .filter(Boolean);
      if (goals.length) S.goals = goals.map(function (g) {
        return { id: uid(), fa: g, en: g, progress: 0, deadline: '', milestones: [] };
      });
      var habits = Array.prototype.filter.call(m.querySelectorAll('.ob-habit'), function (c) { return c.checked; })
        .map(function (c) { var h = t().habitPresets[+c.value]; return { id: uid(), fa: h[0], en: h[1] }; });
      var custom = m.querySelector('#ob-custom').value.trim();
      if (custom) habits.push({ id: uid(), fa: custom, en: custom });
      if (habits.length) S.habits = habits;
      st.onboarded = true;
      document.body.classList.remove('onboarding');
      save(); page = 'today'; viewDate = todayISO(); render(); confetti();
    };
    m.querySelector('#ob-name').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') m.querySelector('#ob-start').click();
    });
  }

  /* ---------- TODAY ---------- */
  function pageToday(m) {
    var st = S.settings, iso = viewDate, d = day(iso), h = nowHour();
    var greet = h < 5 ? t().night : h < 12 ? t().morning : h < 15 ? t().afternoon : h < 20 ? t().evening : t().night;
    var pct = completion(iso);
    var sched = scheduleOn(iso), evs = eventsOn(iso);
    m.innerHTML = '<div class="today-col">' +
      '<section class="today-head"><div class="hero-flex"><div>' +
      '<h1>' + esc(greet) + '، ' + esc(L(st.nameFa, st.nameEn).split(' ')[0]) + ' 👋</h1>' +
      '<div class="dates">' + esc(t().weekdays[dowSat(iso)]) + ' · ' + fmtJalali(iso) + ' &nbsp;|&nbsp; ' + fmtGreg(iso) + '</div>' +
      (L(st.wordFa, st.wordEn) ? '<span class="word">' + esc(t().wordOfYear) + ': ' + esc(L(st.wordFa, st.wordEn)) + '</span>' : '') +
      '<div class="row" style="margin-top:14px;max-width:340px">' +
      '<button class="btn ghost small" id="d-prev">‹ ' + esc(t().prev) + '</button>' +
      '<button class="btn ghost small" id="d-today">' + esc(t().goToday) + '</button>' +
      '<button class="btn ghost small" id="d-next">' + esc(t().next) + ' ›</button></div></div>' +
      '<div style="text-align:center">' + ring(pct) + '<div class="muted small">' + esc(t().completion) + '</div>' +
      '<div class="muted small">⛰️ ' + esc(t().mountain) + ': <span class="num">' + num(yearProgress()) + '%</span> ' + esc(t().ofYear) + '</div></div>' +
      '</div></section>' +
      '<div class="row quick-add"><input id="quick-in" class="pill-input" placeholder="' + esc(t().quickAdd) + '">' +
      '<button class="btn" id="quick-add">' + esc(t().add) + '</button></div>' +
      '<section class="card tape focus-card"><h3>🎯 ' + esc(t().focusToday) + '</h3>' +
      (d.priorities.length ? d.priorities.map(function (p, i) {
        return '<div class="item"><span class="tag">' + num(i + 1) + '</span><span class="grow">' + esc(p) + '</span></div>';
      }).join('') : '<p class="muted">' + esc(t().empty) + '</p>') +
      '<div class="bar-wrap thick" style="margin-top:14px"><div class="bar-fill" style="width:' + pct + '%"></div></div>' +
      '<div class="muted small" style="margin-top:8px">' + esc(t().completion) + ': <span class="num">' + num(pct) + '%</span></div></section>' +
      '<div class="grid cols2" style="margin-top:18px">' +
      // todos + priorities
      '<section class="card"><h3>✅ ' + esc(t().todos) + '</h3><div id="todo-list">' +
      (d.todos.length ? d.todos.map(function (x, i) {
        var g = S.goals.find(function (gg) { return gg.id === x.goalId; });
        return '<div class="item' + (x.done ? ' done' : '') + '"><input type="checkbox" class="check" data-todo="' + i + '"' + (x.done ? ' checked' : '') + ' aria-label="' + esc(x.text) + '">' +
          '<span class="grow">' + esc(x.text) + '</span>' + (g ? '<span class="tag">🎯 ' + esc(L(g.fa, g.en)) + '</span>' : '') +
          '<button class="icon-btn" data-todo-del="' + i + '" aria-label="×">✕</button></div>';
      }).join('') : '<p class="muted">' + esc(t().empty) + '</p>') + '</div>' +
      '<div class="row" style="margin-top:12px"><input id="todo-in" placeholder="' + esc(t().addTodo) + '">' +
      '<select id="todo-goal" style="flex:0 0 130px" aria-label="' + esc(t().linkGoal) + '"><option value="">' + esc(t().noGoal) + '</option>' +
      S.goals.map(function (g) { return '<option value="' + g.id + '">' + esc(L(g.fa, g.en)) + '</option>'; }).join('') + '</select>' +
      '<button class="btn" id="todo-add">' + esc(t().add) + '</button></div>' +
      '<h3 style="margin-top:22px">⭐ ' + esc(t().priorities) + '</h3>' +
      d.priorities.map(function (p, i) {
        return '<div class="item"><span class="tag">' + num(i + 1) + '</span><span class="grow">' + esc(p) + '</span>' +
          '<button class="icon-btn" data-pri-del="' + i + '">✕</button></div>';
      }).join('') +
      '<div class="row" style="margin-top:10px"><input id="pri-in" placeholder="' + esc(t().addPriority) + '">' +
      '<button class="btn ghost" id="pri-add">' + esc(t().add) + '</button></div></section>' +
      // habits + mood + water
      '<section class="card"><h3>🔁 ' + esc(t().habits) + '</h3>' +
      S.habits.map(function (hb) {
        return '<div class="item' + (d.habits[hb.id] ? ' done' : '') + '"><input type="checkbox" class="check" data-habit="' + hb.id + '"' + (d.habits[hb.id] ? ' checked' : '') + ' aria-label="' + esc(L(hb.fa, hb.en)) + '">' +
          '<span class="grow">' + esc(L(hb.fa, hb.en)) + '</span><span class="tag">🔥 ' + num(streak(hb.id, iso)) + ' ' + esc(t().streak) + '</span></div>';
      }).join('') +
      '<h3 style="margin-top:22px">🙂 ' + esc(t().mood) + '</h3><div class="mood-row">' +
      ['😖', '😕', '😐', '🙂', '🤩'].map(function (e, i) {
        return '<button class="mood-btn' + (d.mood === i + 1 ? ' sel' : '') + '" data-mood="' + (i + 1) + '">' + e + '<small>' + esc(t().moods[i]) + '</small></button>';
      }).join('') + '</div>' +
      '<h3 style="margin-top:22px">💧 ' + esc(t().water) + ' — <span class="num">' + num(d.water) + '</span> ' + esc(t().glasses) + '</h3><div class="water-row">' +
      Array.from({ length: 8 }, function (_, i) {
        return '<button class="drop' + (i < d.water ? ' full' : '') + '" data-water="' + (i + 1) + '" aria-label="' + (i + 1) + '">💧</button>';
      }).join('') + '</div></section>' +
      // schedule
      '<section class="card"><h3>🗓️ ' + esc(t().schedule) + '</h3>' +
      (sched.length || evs.length ?
        sched.map(function (s) {
          return '<div class="sched-row"><span class="sched-time num" dir="ltr">' + s.from + '–' + s.to + '</span><span class="grow">' + esc(L(s.fa, s.en)) + '</span></div>';
        }).join('') +
        evs.map(function (e) {
          return '<div class="sched-row"><span class="sched-time num" dir="ltr">' + esc(e.from || '') + (e.to ? '–' + esc(e.to) : '') + '</span><span class="grow">📌 ' + esc(e.title) + '</span></div>';
        }).join('')
        : '<p class="muted">' + esc(t().noSchedule) + '</p>') + '</section>' +
      // journal
      '<section class="card"><h3>📓 ' + esc(t().journal) + '</h3>' +
      '<textarea id="journal" rows="7" placeholder="' + esc(t().journalPh) + '">' + esc(d.journal) + '</textarea></section>' +
      '</div></div>';
    // wire
    m.querySelector('#d-prev').onclick = function () { viewDate = addDays(iso, -1); render(); };
    m.querySelector('#d-next').onclick = function () { viewDate = addDays(iso, 1); render(); };
    m.querySelector('#d-today').onclick = function () { viewDate = todayISO(); render(); };
    function addTodo() {
      var v = m.querySelector('#todo-in').value.trim(); if (!v) return;
      d.todos.push({ text: v, done: false, goalId: m.querySelector('#todo-goal').value || '' });
      save(); render();
    }
    m.querySelector('#todo-add').onclick = addTodo;
    function quickAdd() {
      var v = m.querySelector('#quick-in').value.trim(); if (!v) return;
      d.todos.push({ text: v, done: false, goalId: '' }); save(); render();
    }
    m.querySelector('#quick-add').onclick = quickAdd;
    m.querySelector('#quick-in').onkeydown = function (e) { if (e.key === 'Enter') quickAdd(); };
    m.querySelector('#todo-in').onkeydown = function (e) { if (e.key === 'Enter') addTodo(); };
    m.querySelectorAll('[data-todo]').forEach(function (c) {
      c.onchange = function () {
        d.todos[+c.dataset.todo].done = c.checked; save();
        if (c.checked && d.todos.length && d.todos.every(function (x) { return x.done; })) confetti();
        render();
      };
    });
    m.querySelectorAll('[data-todo-del]').forEach(function (b) {
      b.onclick = function () { d.todos.splice(+b.dataset.todoDel, 1); save(); render(); };
    });
    function addPri() {
      var v = m.querySelector('#pri-in').value.trim(); if (!v) return;
      d.priorities.push(v); save(); render();
    }
    m.querySelector('#pri-add').onclick = addPri;
    m.querySelector('#pri-in').onkeydown = function (e) { if (e.key === 'Enter') addPri(); };
    m.querySelectorAll('[data-pri-del]').forEach(function (b) {
      b.onclick = function () { d.priorities.splice(+b.dataset.priDel, 1); save(); render(); };
    });
    m.querySelectorAll('[data-habit]').forEach(function (c) {
      c.onchange = function () { d.habits[c.dataset.habit] = c.checked; save(); render(); };
    });
    m.querySelectorAll('[data-mood]').forEach(function (b) {
      b.onclick = function () { d.mood = +b.dataset.mood; save(); render(); };
    });
    m.querySelectorAll('[data-water]').forEach(function (b) {
      b.onclick = function () { var n = +b.dataset.water; d.water = (d.water === n ? n - 1 : n); save(); render(); };
    });
    m.querySelector('#journal').oninput = function (e) { d.journal = e.target.value; save(); };
  }

  /* ---------- CALENDAR ---------- */
  function eventModal(ev, presetDate) {
    ev = ev || { id: '', title: '', date: presetDate || todayISO(), from: '09:00', to: '10:00', repeat: 'none' };
    modal('<h3>' + esc(ev.id ? t().editEvent : t().newEvent) + '</h3>' +
      '<label class="f">' + esc(t().title) + '</label><input id="ev-title" value="' + esc(ev.title) + '">' +
      '<label class="f">' + esc(t().date) + '</label><input id="ev-date" type="date" value="' + ev.date + '">' +
      '<div class="row"><div style="flex:1"><label class="f">' + esc(t().start) + '</label><input id="ev-from" type="time" value="' + ev.from + '"></div>' +
      '<div style="flex:1"><label class="f">' + esc(t().end) + '</label><input id="ev-to" type="time" value="' + ev.to + '"></div></div>' +
      '<label class="f">' + esc(t().repeat) + '</label><select id="ev-repeat">' +
      [['none', t().none], ['daily', t().daily], ['weekly', t().weekly], ['monthly', t().monthlyR]].map(function (o) {
        return '<option value="' + o[0] + '"' + (ev.repeat === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
      }).join('') + '</select>' +
      '<div class="row" style="margin-top:20px;justify-content:flex-end">' +
      (ev.id ? '<button class="btn danger" id="ev-del">' + esc(t().del) + '</button>' : '') +
      '<button class="btn ghost" id="ev-cancel">' + esc(t().cancel) + '</button>' +
      '<button class="btn" id="ev-save">' + esc(t().save) + '</button></div>');
    var q = function (s) { return document.querySelector(s); };
    q('#ev-cancel').onclick = closeModal;
    q('#ev-save').onclick = function () {
      var title = q('#ev-title').value.trim(); if (!title) return;
      var data = { id: ev.id || uid(), title: title, date: q('#ev-date').value || todayISO(),
        from: q('#ev-from').value, to: q('#ev-to').value, repeat: q('#ev-repeat').value };
      var i = S.events.findIndex(function (e) { return e.id === data.id; });
      if (i >= 0) S.events[i] = data; else S.events.push(data);
      save(); closeModal(); toast(t().saved); render();
    };
    if (ev.id) q('#ev-del').onclick = function () {
      S.events = S.events.filter(function (e) { return e.id !== ev.id; });
      save(); closeModal(); render();
    };
  }
  function pageCalendar(m) {
    var today = todayISO();
    if (!calCursor) { var j = jal(today); calCursor = { jy: j.jy, jm: j.jm }; }
    var jy = calCursor.jy, jm = calCursor.jm;
    var firstG = Jalali.toGregorian(jy, jm, 1);
    var firstISO = firstG.gy + '-' + pad(firstG.gm) + '-' + pad(firstG.gd);
    var len = Jalali.jalaaliMonthLength(jy, jm);
    var startDow = S.settings.weekStart === 'sat' ? dowSat(firstISO) : (parseISO(firstISO).getDay() + 6) % 7;
    var dowNames = S.settings.weekStart === 'sat' ? t().weekdays
      : [t().weekdays[2], t().weekdays[3], t().weekdays[4], t().weekdays[5], t().weekdays[6], t().weekdays[0], t().weekdays[1]];
    var cells = '';
    if (calMode === 'month') {
      for (var i = 0; i < startDow; i++) cells += '<div class="cal-day out"></div>';
      for (var dnum = 1; dnum <= len; dnum++) {
        var iso = addDays(firstISO, dnum - 1), g = parseISO(iso), evs = eventsOn(iso);
        cells += '<div class="cal-day' + (iso === today ? ' today' : '') + '" data-day="' + iso + '" tabindex="0" role="button">' +
          '<span class="d num">' + num(dnum) + '</span> <span class="g">' + num(g.getDate()) + ' ' + t().gMonths[g.getMonth()].slice(0, 3) + '</span>' +
          evs.slice(0, 3).map(function (e) { return '<div class="ev">' + esc(e.title) + '</div>'; }).join('') + '</div>';
      }
    } else {
      var base = addDays(today, -dowSat(today));
      cells = Array.from({ length: 7 }, function (_, i) {
        var iso = addDays(base, i), evs = eventsOn(iso), sch = scheduleOn(iso);
        return '<div class="cal-day' + (iso === today ? ' today' : '') + '" data-day="' + iso + '" style="min-height:170px">' +
          '<div class="d">' + esc(t().weekdays[dowSat(iso)]) + '</div><div class="g">' + fmtJalali(iso) + '</div>' +
          sch.slice(0, 4).map(function (s) { return '<div class="ev" style="background:rgba(37,99,235,.75)">' + s.from + ' ' + esc(L(s.fa, s.en)) + '</div>'; }).join('') +
          evs.map(function (e) { return '<div class="ev">' + esc(e.from || '') + ' ' + esc(e.title) + '</div>'; }).join('') + '</div>';
      }).join('');
    }
    var upcoming = S.events.slice().sort(function (a, b) { return a.date.localeCompare(b.date); });
    m.innerHTML = '<h2 class="page-title">🗓️ ' + esc(t().calendar) + '</h2><section class="card">' +
      '<div class="cal-head"><div class="row">' +
      '<button class="btn ghost small" id="cal-prev">‹</button>' +
      '<strong style="font-size:1.15rem">' + esc(t().jMonths[jm - 1]) + ' ' + num(jy) + '</strong>' +
      '<button class="btn ghost small" id="cal-next">›</button>' +
      '<button class="btn ghost small" id="cal-today">' + esc(t().goToday) + '</button></div>' +
      '<div class="row"><div class="seg"><button data-mode="month" class="' + (calMode === 'month' ? 'active' : '') + '">' + esc(t().month) + '</button>' +
      '<button data-mode="week" class="' + (calMode === 'week' ? 'active' : '') + '">' + esc(t().week) + '</button></div>' +
      '<button class="btn" id="ev-new">＋ ' + esc(t().newEvent) + '</button></div></div>' +
      '<div class="cal-grid">' + dowNames.map(function (n) { return '<div class="cal-dow">' + esc(n) + '</div>'; }).join('') + '</div>' +
      '<div class="' + (calMode === 'month' ? 'cal-grid' : 'week-grid') + '" style="margin-top:7px">' + cells + '</div></section>' +
      '<section class="card" style="margin-top:18px"><h3>📌 ' + esc(t().events) + '</h3>' +
      (upcoming.length ? upcoming.map(function (e) {
        return '<div class="item"><span class="tag">' + fmtJalali(e.date) + '</span><span class="grow">' + esc(e.title) +
          (e.repeat !== 'none' ? ' <span class="muted small">(' + esc(t()[e.repeat === 'monthly' ? 'monthlyR' : e.repeat]) + ')</span>' : '') + '</span>' +
          '<span class="muted num" dir="ltr">' + esc(e.from || '') + '</span>' +
          '<button class="btn ghost small" data-ev-edit="' + e.id + '">✏️</button></div>';
      }).join('') : '<p class="muted">' + esc(t().empty) + '</p>') + '</section>';
    m.querySelector('#cal-prev').onclick = function () { jm--; if (jm < 1) { jm = 12; jy--; } calCursor = { jy: jy, jm: jm }; render(); };
    m.querySelector('#cal-next').onclick = function () { jm++; if (jm > 12) { jm = 1; jy++; } calCursor = { jy: jy, jm: jm }; render(); };
    m.querySelector('#cal-today').onclick = function () { var j = jal(todayISO()); calCursor = { jy: j.jy, jm: j.jm }; render(); };
    m.querySelectorAll('[data-mode]').forEach(function (b) { b.onclick = function () { calMode = b.dataset.mode; render(); }; });
    m.querySelector('#ev-new').onclick = function () { eventModal(null); };
    m.querySelectorAll('[data-day]').forEach(function (c) {
      c.onclick = function () { eventModal(null, c.dataset.day); };
    });
    m.querySelectorAll('[data-ev-edit]').forEach(function (b) {
      b.onclick = function () { eventModal(S.events.find(function (e) { return e.id === b.dataset.evEdit; })); };
    });
  }

  /* ---------- GOALS ---------- */
  function goalPct(g) {
    if (g.milestones && g.milestones.length) {
      return Math.round(g.milestones.filter(function (x) { return x.done; }).length / g.milestones.length * 100);
    }
    return g.progress || 0;
  }
  function pageGoals(m) {
    var overall = S.goals.length ? Math.round(S.goals.reduce(function (a, g) { return a + goalPct(g); }, 0) / S.goals.length) : 0;
    m.innerHTML = '<h2 class="page-title">🎯 ' + esc(t().goals) + ' ' + num(S.settings.year) + '</h2>' +
      '<section class="card hero"><div class="hero-flex"><div><h3>' + esc(t().goalProgress) + '</h3>' +
      '<div class="big-num num">' + num(overall) + '%</div></div>' + ring(overall) + '</div>' +
      '<div class="bar-wrap" style="margin-top:14px"><div class="bar-fill" style="width:' + overall + '%"></div></div></section>' +
      '<div class="grid cols3" style="margin-top:18px">' +
      S.goals.map(function (g) {
        var pct = goalPct(g);
        return '<section class="card"><div class="goal-head"><strong>' + esc(L(g.fa, g.en)) + '</strong>' +
          '<span class="num" style="font-size:1.4rem">' + num(pct) + '%</span></div>' +
          '<div class="bar-wrap" style="margin:12px 0"><div class="bar-fill" style="width:' + pct + '%"></div></div>' +
          (g.deadline ? '<div class="muted small">⏳ ' + esc(t().deadline) + ': ' + fmtJalali(g.deadline) + ' | ' + fmtGreg(g.deadline) + '</div>' : '') +
          '<label class="f">' + esc(t().progress) + '</label>' +
          '<input type="range" min="0" max="100" value="' + (g.progress || 0) + '" data-goal-range="' + g.id + '">' +
          '<h4 style="margin:16px 0 6px">' + esc(t().milestones) + '</h4>' +
          g.milestones.map(function (ms, i) {
            return '<div class="item' + (ms.done ? ' done' : '') + '"><input type="checkbox" class="check" data-ms="' + g.id + ':' + i + '"' + (ms.done ? ' checked' : '') + '>' +
              '<span class="grow">' + esc(ms.text) + '</span><button class="icon-btn" data-ms-del="' + g.id + ':' + i + '">✕</button></div>';
          }).join('') +
          '<div class="row" style="margin-top:10px"><input data-ms-in="' + g.id + '" placeholder="' + esc(t().addMilestone) + '">' +
          '<button class="btn ghost small" data-ms-add="' + g.id + '">' + esc(t().add) + '</button></div></section>';
      }).join('') + '</div>' +
      '<section class="card" style="margin-top:18px"><h3>＋ ' + esc(t().newGoal) + '</h3><div class="row">' +
      '<input id="goal-fa" placeholder="' + esc(t().goalName) + ' (FA)"><input id="goal-en" placeholder="' + esc(t().goalName) + ' (EN)">' +
      '<input id="goal-deadline" type="date" style="flex:0 0 170px" aria-label="' + esc(t().deadline) + '">' +
      '<button class="btn" id="goal-add">' + esc(t().add) + '</button></div></section>';
    m.querySelectorAll('[data-goal-range]').forEach(function (r) {
      r.oninput = function () {
        S.goals.find(function (g) { return g.id === r.dataset.goalRange; }).progress = +r.value; save();
      };
      r.onchange = render;
    });
    m.querySelectorAll('[data-ms]').forEach(function (c) {
      c.onchange = function () {
        var p = c.dataset.ms.split(':');
        S.goals.find(function (g) { return g.id === p[0]; }).milestones[+p[1]].done = c.checked;
        save(); render();
      };
    });
    m.querySelectorAll('[data-ms-del]').forEach(function (b) {
      b.onclick = function () {
        var p = b.dataset.msDel.split(':');
        S.goals.find(function (g) { return g.id === p[0]; }).milestones.splice(+p[1], 1);
        save(); render();
      };
    });
    m.querySelectorAll('[data-ms-add]').forEach(function (b) {
      b.onclick = function () {
        var inp = m.querySelector('[data-ms-in="' + b.dataset.msAdd + '"]');
        if (!inp.value.trim()) return;
        S.goals.find(function (g) { return g.id === b.dataset.msAdd; }).milestones.push({ text: inp.value.trim(), done: false });
        save(); render();
      };
    });
    m.querySelector('#goal-add').onclick = function () {
      var fa = m.querySelector('#goal-fa').value.trim(), en = m.querySelector('#goal-en').value.trim();
      if (!fa && !en) return;
      S.goals.push({ id: uid(), fa: fa || en, en: en || fa, progress: 0,
        deadline: m.querySelector('#goal-deadline').value, milestones: [] });
      save(); render();
    };
  }

  /* ---------- HEALTH ---------- */
  function pageHealth(m) {
    var today = todayISO(), d = day(today);
    var last30 = Array.from({ length: 30 }, function (_, i) { return addDays(today, i - 29); });
    var moodDays = last30.filter(function (iso) { return S.days[iso] && S.days[iso].mood; });
    var avgMood = moodDays.length ? (moodDays.reduce(function (a, iso) { return a + S.days[iso].mood; }, 0) / moodDays.length).toFixed(1) : '—';
    var moodColors = ['#ef4444', '#f97316', '#eab308', '#84cc16', '#10b981'];
    m.innerHTML = '<h2 class="page-title">💚 ' + esc(t().health) + '</h2><div class="grid cols2">' +
      '<section class="card"><h3>🏃 ' + esc(t().logToday) + '</h3>' +
      '<label class="f">' + esc(t().exercise) + ' (' + esc(t().minutes) + ')</label>' +
      '<input id="h-ex" type="number" min="0" value="' + esc(d.exercise) + '">' +
      '<label class="f">' + esc(t().sleep) + ' (' + esc(t().hours) + ')</label>' +
      '<input id="h-sleep" type="number" min="0" max="24" step="0.5" value="' + esc(d.sleep) + '">' +
      '<label class="f">💧 ' + esc(t().water) + ' (' + esc(t().glasses) + ')</label>' +
      '<input id="h-water" type="number" min="0" max="30" value="' + d.water + '">' +
      '<div class="stat-row" style="margin-top:14px"><span>' + esc(t().avgMood) + ' (' + esc(t().last30) + ')</span><strong class="num">' + num(avgMood) + ' / ۵</strong></div></section>' +
      '<section class="card"><h3>🙂 ' + esc(t().moodHistory) + ' · ' + esc(t().last30) + '</h3>' +
      '<div class="dots">' + last30.map(function (iso) {
        var md = S.days[iso] && S.days[iso].mood;
        return '<button class="dot' + (iso === today ? ' today' : '') + '" data-open-day="' + iso + '" title="' + fmtJalali(iso) + '"' +
          (md ? ' style="background:' + moodColors[md - 1] + '"' : '') + ' aria-label="' + fmtJalali(iso) + '"></button>';
      }).join('') + '</div>' +
      '<div class="legend">' + t().moods.map(function (n, i) { return '<span><i style="background:' + moodColors[i] + '"></i>' + esc(n) + '</span>'; }).join('') + '</div></section>' +
      '<section class="card"><h3>🔁 ' + esc(t().habitStats) + ' · ' + esc(t().last30) + '</h3>' +
      S.habits.map(function (hb) {
        var done = last30.filter(function (iso) { return S.days[iso] && S.days[iso].habits[hb.id]; }).length;
        var pct = Math.round(done / 30 * 100);
        return '<div style="margin-bottom:14px"><div class="goal-head"><span>' + esc(L(hb.fa, hb.en)) + '</span>' +
          '<span class="muted small">🔥 ' + num(streak(hb.id, today)) + ' · ' + num(done) + '/۳۰ · ' + num(pct) + '%</span></div>' +
          '<div class="bar-wrap"><div class="bar-fill" style="width:' + pct + '%"></div></div></div>';
      }).join('') + '</section>' +
      '<section class="card"><h3>📊 ' + esc(t().last30) + '</h3>' +
      [['🏃 ' + t().exercise, last30.reduce(function (a, iso) { return a + (+(S.days[iso] || {}).exercise || 0); }, 0) + ' ' + t().minutes],
       ['😴 ' + t().sleep, (function () { var x = last30.filter(function (iso) { return +(S.days[iso] || {}).sleep; });
          return x.length ? (x.reduce(function (a, iso) { return a + +S.days[iso].sleep; }, 0) / x.length).toFixed(1) : '—'; })() + ' ' + t().hours],
       ['💧 ' + t().water, last30.reduce(function (a, iso) { return a + ((S.days[iso] || {}).water || 0); }, 0) + ' ' + t().glasses]
      ].map(function (r) { return '<div class="stat-row"><span>' + esc(r[0]) + '</span><strong>' + esc(r[1]) + '</strong></div>'; }).join('') +
      '</section></div>';
    [['#h-ex', 'exercise'], ['#h-sleep', 'sleep'], ['#h-water', 'water']].forEach(function (p) {
      m.querySelector(p[0]).oninput = function (e) {
        d[p[1]] = p[1] === 'water' ? Math.max(0, +e.target.value || 0) : e.target.value; save();
      };
    });
    m.querySelectorAll('[data-open-day]').forEach(function (b) {
      b.onclick = function () { viewDate = b.dataset.openDay; page = 'today'; render(); };
    });
  }

  /* ---------- FINANCES ---------- */
  function pageFinances(m) {
    var cur = S.settings.currency, today = todayISO(), jm = jal(today);
    var monthEntries = S.finances.filter(function (f) { var j = jal(f.date); return j.jy === jm.jy && j.jm === jm.jm; });
    var inc = monthEntries.filter(function (f) { return f.type === 'income'; }).reduce(function (a, f) { return a + +f.amount; }, 0);
    var exp = monthEntries.filter(function (f) { return f.type === 'expense'; }).reduce(function (a, f) { return a + +f.amount; }, 0);
    var money = function (n) { return (S.settings.lang === 'fa' ? (+n).toLocaleString('fa-IR') : (+n).toLocaleString('en-US')) + ' ' + esc(cur); };
    m.innerHTML = '<h2 class="page-title">💰 ' + esc(t().finances) + '</h2><div class="grid cols3">' +
      '<section class="card"><h3>' + esc(t().monthlyOverview) + ' · ' + esc(t().jMonths[jm.jm - 1]) + '</h3>' +
      '<div class="stat-row"><span>⬆️ ' + esc(t().income) + '</span><strong>' + money(inc) + '</strong></div>' +
      '<div class="stat-row"><span>⬇️ ' + esc(t().expense) + '</span><strong>' + money(exp) + '</strong></div>' +
      '<div class="stat-row"><span>' + esc(t().balance) + '</span><strong class="num">' + money(inc - exp) + '</strong></div></section>' +
      S.savings.map(function (sv) {
        var pct = sv.target ? Math.min(100, Math.round(sv.saved / sv.target * 100)) : 0;
        return '<section class="card" style="text-align:center"><h3>🫙 ' + esc(sv.name) + '</h3>' +
          '<div class="jar"><div class="fill" style="height:' + pct + '%"></div></div>' +
          '<div class="num" style="font-size:1.5rem">' + num(pct) + '%</div>' +
          '<div class="muted small">' + money(sv.saved) + ' / ' + money(sv.target) + '</div>' +
          '<div class="row" style="margin-top:12px"><input type="number" min="0" data-sv-in="' + sv.id + '" placeholder="' + esc(t().amount) + '">' +
          '<button class="btn small" data-sv-add="' + sv.id + '">' + esc(t().addMoney) + '</button></div></section>';
      }).join('') +
      '<section class="card"><h3>🫙 ' + esc(t().savingsGoal) + '</h3>' +
      '<label class="f">' + esc(t().goalName) + '</label><input id="sv-name">' +
      '<label class="f">' + esc(t().target) + ' (' + esc(cur) + ')</label><input id="sv-target" type="number" min="0">' +
      '<button class="btn" id="sv-add" style="margin-top:14px">' + esc(t().add) + '</button></section></div>' +
      '<section class="card" style="margin-top:18px"><h3>＋ ' + esc(t().newEntry) + '</h3><div class="row" style="flex-wrap:wrap">' +
      '<select id="fin-type" style="flex:0 0 140px"><option value="income">' + esc(t().income) + '</option><option value="expense">' + esc(t().expense) + '</option></select>' +
      '<input id="fin-amount" type="number" min="0" placeholder="' + esc(t().amount) + '" style="flex:1 1 140px">' +
      '<input id="fin-cat" placeholder="' + esc(t().category) + '" style="flex:1 1 140px">' +
      '<input id="fin-date" type="date" value="' + today + '" style="flex:0 0 170px">' +
      '<button class="btn" id="fin-add">' + esc(t().add) + '</button></div>' +
      '<div style="margin-top:14px">' +
      (S.finances.length ? S.finances.slice().sort(function (a, b) { return b.date.localeCompare(a.date); }).map(function (f) {
        return '<div class="item"><span class="tag">' + (f.type === 'income' ? '⬆️ ' + esc(t().income) : '⬇️ ' + esc(t().expense)) + '</span>' +
          '<span class="grow">' + esc(f.category || '—') + ' <span class="muted small">' + fmtJalali(f.date) + '</span></span>' +
          '<strong>' + money(f.amount) + '</strong><button class="icon-btn" data-fin-del="' + f.id + '">✕</button></div>';
      }).join('') : '<p class="muted">' + esc(t().empty) + '</p>') + '</div></section>';
    m.querySelector('#fin-add').onclick = function () {
      var amt = +m.querySelector('#fin-amount').value; if (!amt) return;
      S.finances.push({ id: uid(), type: m.querySelector('#fin-type').value, amount: amt,
        category: m.querySelector('#fin-cat').value.trim(), date: m.querySelector('#fin-date').value || today });
      save(); render();
    };
    m.querySelectorAll('[data-fin-del]').forEach(function (b) {
      b.onclick = function () { S.finances = S.finances.filter(function (f) { return f.id !== b.dataset.finDel; }); save(); render(); };
    });
    m.querySelector('#sv-add').onclick = function () {
      var name = m.querySelector('#sv-name').value.trim(), target = +m.querySelector('#sv-target').value;
      if (!name || !target) return;
      S.savings.push({ id: uid(), name: name, target: target, saved: 0 }); save(); render();
    };
    m.querySelectorAll('[data-sv-add]').forEach(function (b) {
      b.onclick = function () {
        var inp = m.querySelector('[data-sv-in="' + b.dataset.svAdd + '"]');
        var sv = S.savings.find(function (x) { return x.id === b.dataset.svAdd; });
        sv.saved += +inp.value || 0; save(); render();
      };
    });
  }

  /* ---------- CONTENT ---------- */
  function pageContent(m) {
    var stages = [['idea', '💡'], ['draft', '✏️'], ['producing', '🎬'], ['published', '🚀']];
    m.innerHTML = '<h2 class="page-title">✍️ ' + esc(t().content) + '</h2>' +
      '<section class="card"><h3>💡 ' + esc(t().ideas) + '</h3><div class="row" style="flex-wrap:wrap">' +
      '<input id="ct-title" placeholder="' + esc(t().addIdea) + '" style="flex:2 1 220px">' +
      '<input id="ct-platform" placeholder="' + esc(t().platform) + '" style="flex:1 1 140px">' +
      '<input id="ct-date" type="date" style="flex:0 0 170px" aria-label="' + esc(t().publishDate) + '">' +
      '<button class="btn" id="ct-add">' + esc(t().add) + '</button></div></section>' +
      '<h3 style="margin:22px 0 12px">' + esc(t().pipeline) + '</h3><div class="pipe">' +
      stages.map(function (st) {
        var items = S.content.filter(function (c) { return c.status === st[0]; });
        return '<div class="pipe-col"><h4>' + st[1] + ' ' + esc(t()[st[0]]) + ' (' + num(items.length) + ')</h4>' +
          (items.length ? items.map(function (c) {
            return '<div class="pipe-card"><strong>' + esc(c.title) + '</strong>' +
              '<div class="muted small">' + esc(c.platform || '') + (c.date ? ' · ' + fmtJalali(c.date) : '') + '</div>' +
              '<div class="row" style="margin-top:8px"><select data-ct-status="' + c.id + '" style="flex:1">' +
              stages.map(function (s2) { return '<option value="' + s2[0] + '"' + (c.status === s2[0] ? ' selected' : '') + '>' + esc(t()[s2[0]]) + '</option>'; }).join('') +
              '</select><button class="icon-btn" data-ct-del="' + c.id + '">✕</button></div></div>';
          }).join('') : '<p class="muted small">' + esc(t().empty) + '</p>') + '</div>';
      }).join('') + '</div>';
    m.querySelector('#ct-add').onclick = function () {
      var title = m.querySelector('#ct-title').value.trim(); if (!title) return;
      S.content.push({ id: uid(), title: title, platform: m.querySelector('#ct-platform').value.trim(),
        date: m.querySelector('#ct-date').value, status: 'idea' });
      save(); render();
    };
    m.querySelectorAll('[data-ct-status]').forEach(function (s) {
      s.onchange = function () {
        S.content.find(function (c) { return c.id === s.dataset.ctStatus; }).status = s.value; save(); render();
      };
    });
    m.querySelectorAll('[data-ct-del]').forEach(function (b) {
      b.onclick = function () { S.content = S.content.filter(function (c) { return c.id !== b.dataset.ctDel; }); save(); render(); };
    });
  }

  /* ---------- VISION BOARD ---------- */
  function pageVision(m) {
    m.innerHTML = '<h2 class="page-title">🖼️ ' + esc(t().vision) + '</h2>' +
      '<div class="row" style="margin-bottom:14px;flex-wrap:wrap">' +
      '<label class="btn" style="cursor:pointer">📷 ' + esc(t().addImage) + '<input id="v-file" type="file" accept="image/*" hidden></label>' +
      '<input id="v-quote" placeholder="' + esc(t().quotePh) + '" style="flex:1 1 220px">' +
      '<button class="btn ghost" id="v-add-quote">' + esc(t().addQuote) + '</button></div>' +
      '<p class="muted small">' + esc(t().visionHint) + '</p>' +
      '<div class="board card" id="board">' +
      S.vision.map(function (v) {
        return '<div class="v-item" data-v="' + v.id + '" style="left:' + v.x + 'px;top:' + v.y + 'px;width:' + v.w + 'px;height:' + v.h + 'px">' +
          (v.type === 'image' ? '<img src="' + v.src + '" alt="">' : '<div class="quote">' + esc(v.text) + '</div>') +
          '<button class="del" data-v-del="' + v.id + '" aria-label="×">✕</button><div class="rz" data-v-rz="' + v.id + '"></div></div>';
      }).join('') + '</div>';
    m.querySelector('#v-file').onchange = function (e) {
      var f = e.target.files[0]; if (!f) return;
      var img = new Image(), url = URL.createObjectURL(f);
      img.onload = function () {
        var cv = document.createElement('canvas'), scale = Math.min(1, 720 / img.width);
        cv.width = img.width * scale; cv.height = img.height * scale;
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        S.vision.push({ id: uid(), type: 'image', src: cv.toDataURL('image/jpeg', .82),
          x: 30 + Math.random() * 120, y: 30 + Math.random() * 80, w: 240, h: Math.round(240 * cv.height / cv.width) });
        save(); render();
      };
      img.src = url;
    };
    m.querySelector('#v-add-quote').onclick = function () {
      var v = m.querySelector('#v-quote').value.trim(); if (!v) return;
      S.vision.push({ id: uid(), type: 'quote', text: v, x: 40 + Math.random() * 140, y: 40 + Math.random() * 90, w: 250, h: 130 });
      save(); render();
    };
    m.querySelectorAll('[data-v-del]').forEach(function (b) {
      b.onclick = function (e) {
        e.stopPropagation();
        S.vision = S.vision.filter(function (v) { return v.id !== b.dataset.vDel; }); save(); render();
      };
    });
    m.querySelectorAll('.v-item').forEach(function (el) {
      var item = S.vision.find(function (v) { return v.id === el.dataset.v; });
      el.addEventListener('pointerdown', function (e) {
        if (e.target.closest('.del')) return;
        var resizing = !!e.target.closest('.rz');
        var sx = e.clientX, sy = e.clientY, ox = item.x, oy = item.y, ow = item.w, oh = item.h;
        el.setPointerCapture(e.pointerId);
        function move(ev) {
          if (resizing) {
            item.w = Math.max(90, ow + (ev.clientX - sx) * (document.dir === 'rtl' ? -1 : 1));
            item.h = Math.max(70, oh + (ev.clientY - sy));
            el.style.width = item.w + 'px'; el.style.height = item.h + 'px';
          } else {
            item.x = Math.max(0, ox + ev.clientX - sx); item.y = Math.max(0, oy + ev.clientY - sy);
            el.style.left = item.x + 'px'; el.style.top = item.y + 'px';
          }
        }
        function up() {
          el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); save();
        }
        el.addEventListener('pointermove', move); el.addEventListener('pointerup', up);
      });
    });
  }

  /* ---------- YEAR IN DOTS ---------- */
  function pageDots(m) {
    var y = S.settings.year, today = todayISO();
    var startG = Jalali.toGregorian(y, 1, 1);
    var startISO = startG.gy + '-' + pad(startG.gm) + '-' + pad(startG.gd);
    var total = Jalali.isLeapJalaaliYear(y) ? 366 : 365;
    var moodColors = ['#ef4444', '#f97316', '#eab308', '#84cc16', '#10b981'];
    var logged = 0, moodSum = 0, moodN = 0;
    var dots = '';
    for (var i = 0; i < total; i++) {
      var iso = addDays(startISO, i), d = S.days[iso];
      var has = d && (d.mood || d.todos.length || Object.keys(d.habits).some(function (k) { return d.habits[k]; }) || d.journal);
      if (has) logged++;
      if (d && d.mood) { moodSum += d.mood; moodN++; }
      dots += '<button class="dot' + (iso === today ? ' today' : '') + '" data-open-day="' + iso + '" title="' + fmtJalali(iso) + ' | ' + fmtGreg(iso) + '"' +
        (d && d.mood ? ' style="background:' + moodColors[d.mood - 1] + '"' : has ? ' style="background:' + S.settings.color1 + '"' : '') +
        ' aria-label="' + fmtJalali(iso) + '"></button>';
    }
    var best = Math.max.apply(null, S.habits.map(function (h) { return streak(h.id, today); }).concat([0]));
    m.innerHTML = '<h2 class="page-title">🔵 ' + esc(t().yearDots) + ' · ' + num(y) + '</h2>' +
      '<div class="grid cols3" style="margin-bottom:18px">' +
      '<section class="card" style="text-align:center"><div class="big-num num">' + num(logged) + '</div><div class="muted">' + esc(t().daysLogged) + ' / ' + num(total) + '</div></section>' +
      '<section class="card" style="text-align:center"><div class="big-num num">' + num(best) + '</div><div class="muted">🔥 ' + esc(t().bestStreak) + '</div></section>' +
      '<section class="card" style="text-align:center"><div class="big-num num">' + (moodN ? num((moodSum / moodN).toFixed(1)) : '—') + '</div><div class="muted">🙂 ' + esc(t().avgMood) + '</div></section></div>' +
      '<section class="card"><p class="muted small">' + esc(t().clickDay) + '</p><div class="dots">' + dots + '</div>' +
      '<div class="legend">' + t().moods.map(function (n, i) { return '<span><i style="background:' + moodColors[i] + '"></i>' + esc(n) + '</span>'; }).join('') + '</div></section>';
    m.querySelectorAll('[data-open-day]').forEach(function (b) {
      b.onclick = function () { viewDate = b.dataset.openDay; page = 'today'; render(); };
    });
  }

  /* ---------- MONTHLY RESET ---------- */
  var resetCursor = null;
  function pageReset(m) {
    var today = todayISO();
    if (!resetCursor) { var j = jal(today); resetCursor = { jy: j.jy, jm: j.jm }; }
    var jy = resetCursor.jy, jm = resetCursor.jm, key = jy + '-' + jm;
    if (!S.monthly[key]) S.monthly[key] = { reflection: '', wins: '', challenges: '', goalReview: '', nextPriorities: '' };
    var r = S.monthly[key];
    var firstG = Jalali.toGregorian(jy, jm, 1);
    var firstISO = firstG.gy + '-' + pad(firstG.gm) + '-' + pad(firstG.gd);
    var len = Jalali.jalaaliMonthLength(jy, jm);
    var monthDays = Array.from({ length: len }, function (_, i) { return addDays(firstISO, i); });
    function field(id, label, icon) {
      return '<section class="card"><h3>' + icon + ' ' + esc(label) + '</h3>' +
        '<textarea rows="5" data-reset="' + id + '" placeholder="' + esc(t().writeHere) + '">' + esc(r[id]) + '</textarea></section>';
    }
    m.innerHTML = '<h2 class="page-title">🌙 ' + esc(t().reset) + '</h2>' +
      '<div class="row" style="margin-bottom:18px"><button class="btn ghost small" id="rs-prev">‹</button>' +
      '<strong style="font-size:1.15rem">' + esc(t().jMonths[jm - 1]) + ' ' + num(jy) + '</strong>' +
      '<button class="btn ghost small" id="rs-next">›</button></div>' +
      '<div class="grid cols2">' +
      field('reflection', t().reflection, '🪞') + field('wins', t().wins, '🏆') +
      field('challenges', t().challenges, '🧗') + field('goalReview', t().goalReview, '🎯') +
      '<section class="card"><h3>🔁 ' + esc(t().habitPerf) + '</h3>' +
      S.habits.map(function (hb) {
        var done = monthDays.filter(function (iso) { return S.days[iso] && S.days[iso].habits[hb.id]; }).length;
        var pct = Math.round(done / len * 100);
        return '<div style="margin-bottom:12px"><div class="goal-head"><span>' + esc(L(hb.fa, hb.en)) + '</span>' +
          '<span class="muted small">' + num(done) + '/' + num(len) + ' · ' + num(pct) + '%</span></div>' +
          '<div class="bar-wrap"><div class="bar-fill" style="width:' + pct + '%"></div></div></div>';
      }).join('') + '</section>' +
      field('nextPriorities', t().nextPriorities, '⭐') +
      '</div>';
    m.querySelector('#rs-prev').onclick = function () { jm--; if (jm < 1) { jm = 12; jy--; } resetCursor = { jy: jy, jm: jm }; render(); };
    m.querySelector('#rs-next').onclick = function () { jm++; if (jm > 12) { jm = 1; jy++; } resetCursor = { jy: jy, jm: jm }; render(); };
    m.querySelectorAll('[data-reset]').forEach(function (ta) {
      ta.oninput = function () { r[ta.dataset.reset] = ta.value; save(); };
    });
  }

  /* ---------- SETTINGS ---------- */
  function pageSettings(m) {
    var st = S.settings;
    function txt(id, label, val, type) {
      return '<label class="f">' + esc(label) + '</label><input id="' + id + '" type="' + (type || 'text') + '" value="' + esc(val) + '">';
    }
    m.innerHTML = '<h2 class="page-title">⚙️ ' + esc(t().settings) + '</h2><div class="grid cols2">' +
      '<section class="card"><h3>👤 ' + esc(t().personal) + '</h3>' +
      txt('s-nameFa', t().nameFa, st.nameFa) + txt('s-nameEn', t().nameEn, st.nameEn) +
      txt('s-year', t().year, st.year, 'number') +
      txt('s-wordFa', t().wordFa, st.wordFa) + txt('s-wordEn', t().wordEn, st.wordEn) +
      txt('s-currency', t().currency, st.currency) + txt('s-timezone', t().timezone, st.timezone) +
      '<label class="f">' + esc(t().weekStart) + '</label><select id="s-weekStart">' +
      '<option value="sat"' + (st.weekStart === 'sat' ? ' selected' : '') + '>' + esc(t().saturday) + '</option>' +
      '<option value="mon"' + (st.weekStart === 'mon' ? ' selected' : '') + '>' + esc(t().monday) + '</option></select>' +
      '<label class="f">' + esc(t().language) + '</label><select id="s-lang">' +
      '<option value="fa"' + (st.lang === 'fa' ? ' selected' : '') + '>فارسی</option>' +
      '<option value="en"' + (st.lang === 'en' ? ' selected' : '') + '>English</option></select>' +
      '<label class="f">' + esc(t().theme) + '</label><select id="s-theme">' +
      '<option value="light"' + (st.theme === 'light' ? ' selected' : '') + '>' + esc(t().light) + '</option>' +
      '<option value="dark"' + (st.theme === 'dark' ? ' selected' : '') + '>' + esc(t().dark) + '</option></select></section>' +
      '<section class="card"><h3>🎨 ' + esc(t().colors) + '</h3>' +
      '<label class="f">' + esc(t().primary) + '</label><input id="s-color1" type="color" value="' + st.color1 + '" style="height:48px;padding:4px">' +
      '<label class="f">' + esc(t().secondary) + '</label><input id="s-color2" type="color" value="' + st.color2 + '" style="height:48px;padding:4px">' +
      '<h3 style="margin-top:26px">💾 ' + esc(t().backup) + '</h3>' +
      '<div class="row" style="flex-wrap:wrap"><button class="btn ghost" id="exp-json">⬇️ ' + esc(t().exportJson) + '</button>' +
      '<button class="btn ghost" id="exp-csv">⬇️ ' + esc(t().exportCsv) + '</button>' +
      '<label class="btn ghost" style="cursor:pointer">⬆️ ' + esc(t().importJson) +
      '<input id="imp-json" type="file" accept="application/json" hidden></label></div></section>' +
      '<section class="card"><h3>🔁 ' + esc(t().editHabits) + '</h3>' +
      S.habits.map(function (hb) {
        return '<div class="row" style="margin-bottom:10px"><input data-hb-fa="' + hb.id + '" value="' + esc(hb.fa) + '" placeholder="' + esc(t().habitFa) + '">' +
          '<input data-hb-en="' + hb.id + '" value="' + esc(hb.en) + '" placeholder="' + esc(t().habitEn) + '">' +
          '<button class="icon-btn" data-hb-del="' + hb.id + '">✕</button></div>';
      }).join('') +
      '<button class="btn ghost small" id="hb-add">＋ ' + esc(t().add) + '</button></section>' +
      '<section class="card"><h3>🎯 ' + esc(t().editGoals) + '</h3>' +
      S.goals.map(function (g) {
        return '<div class="row" style="margin-bottom:10px"><input data-gl-fa="' + g.id + '" value="' + esc(g.fa) + '">' +
          '<input data-gl-en="' + g.id + '" value="' + esc(g.en) + '">' +
          '<button class="icon-btn" data-gl-del="' + g.id + '">✕</button></div>';
      }).join('') +
      '<button class="btn ghost small" id="gl-add">＋ ' + esc(t().add) + '</button></section>' +
      '<section class="card"><h3>🗓️ ' + esc(t().editSchedule) + '</h3>' +
      S.schedule.map(function (x, i) {
        return '<div class="item"><span class="tag">' + esc(t().weekdays[x.dow]) + '</span>' +
          '<span class="sched-time num" dir="ltr">' + esc(x.from) + '–' + esc(x.to) + '</span>' +
          '<span class="grow">' + esc(L(x.fa, x.en)) + '</span>' +
          '<button class="icon-btn" data-sch-del="' + i + '">✕</button></div>';
      }).join('') +
      S.daily.map(function (x, i) {
        return '<div class="item"><span class="tag">' + esc(t().everyDay) + '</span>' +
          '<span class="sched-time num" dir="ltr">' + esc(x.from) + '–' + esc(x.to) + '</span>' +
          '<span class="grow">' + esc(L(x.fa, x.en)) + '</span>' +
          '<button class="icon-btn" data-daily-del="' + i + '">✕</button></div>';
      }).join('') +
      '<label class="f">' + esc(t().day) + '</label><select id="sch-dow">' +
      t().weekdays.map(function (n, i) { return '<option value="' + i + '">' + esc(n) + '</option>'; }).join('') +
      '<option value="daily">' + esc(t().everyDay) + '</option></select>' +
      '<div class="row" style="margin-top:10px"><input id="sch-from" type="time" value="09:00"><input id="sch-to" type="time" value="10:00"></div>' +
      '<input id="sch-fa" placeholder="' + esc(t().schedTitleFa) + '" style="margin-top:10px">' +
      '<input id="sch-en" placeholder="' + esc(t().schedTitleEn) + '" style="margin-top:10px">' +
      '<button class="btn" id="sch-add" style="margin-top:14px">＋ ' + esc(t().addSchedule) + '</button></section>' +
      '</div>';
    ['nameFa', 'nameEn', 'wordFa', 'wordEn', 'currency', 'timezone'].forEach(function (k) {
      m.querySelector('#s-' + k).oninput = function (e) { st[k] = e.target.value; save(); renderShell(); };
    });
    m.querySelector('#s-year').oninput = function (e) { st.year = +e.target.value || st.year; save(); renderShell(); };
    ['weekStart', 'lang', 'theme'].forEach(function (k) {
      m.querySelector('#s-' + k).onchange = function (e) { st[k] = e.target.value; save(); render(); };
    });
    ['color1', 'color2'].forEach(function (k) {
      m.querySelector('#s-' + k).oninput = function (e) { st[k] = e.target.value; save(); renderShell(); };
    });
    m.querySelectorAll('[data-hb-fa]').forEach(function (i) {
      i.oninput = function () { S.habits.find(function (h) { return h.id === i.dataset.hbFa; }).fa = i.value; save(); };
    });
    m.querySelectorAll('[data-hb-en]').forEach(function (i) {
      i.oninput = function () { S.habits.find(function (h) { return h.id === i.dataset.hbEn; }).en = i.value; save(); };
    });
    m.querySelectorAll('[data-hb-del]').forEach(function (b) {
      b.onclick = function () { S.habits = S.habits.filter(function (h) { return h.id !== b.dataset.hbDel; }); save(); render(); };
    });
    m.querySelector('#hb-add').onclick = function () {
      S.habits.push({ id: uid(), fa: 'عادت جدید', en: 'New habit' }); save(); render();
    };
    m.querySelectorAll('[data-gl-fa]').forEach(function (i) {
      i.oninput = function () { S.goals.find(function (g) { return g.id === i.dataset.glFa; }).fa = i.value; save(); };
    });
    m.querySelectorAll('[data-gl-en]').forEach(function (i) {
      i.oninput = function () { S.goals.find(function (g) { return g.id === i.dataset.glEn; }).en = i.value; save(); };
    });
    m.querySelectorAll('[data-gl-del]').forEach(function (b) {
      b.onclick = function () { S.goals = S.goals.filter(function (g) { return g.id !== b.dataset.glDel; }); save(); render(); };
    });
    m.querySelector('#gl-add').onclick = function () {
      S.goals.push({ id: uid(), fa: 'هدف جدید', en: 'New goal', progress: 0, deadline: '', milestones: [] }); save(); render();
    };
    m.querySelectorAll('[data-sch-del]').forEach(function (b) {
      b.onclick = function () { S.schedule.splice(+b.dataset.schDel, 1); save(); render(); };
    });
    m.querySelectorAll('[data-daily-del]').forEach(function (b) {
      b.onclick = function () { S.daily.splice(+b.dataset.dailyDel, 1); save(); render(); };
    });
    m.querySelector('#sch-add').onclick = function () {
      var fa = m.querySelector('#sch-fa').value.trim(), en = m.querySelector('#sch-en').value.trim();
      if (!fa && !en) return;
      var entry = { from: m.querySelector('#sch-from').value || '09:00', to: m.querySelector('#sch-to').value || '10:00',
        fa: fa || en, en: en || fa };
      var dow = m.querySelector('#sch-dow').value;
      if (dow === 'daily') S.daily.push(entry);
      else { entry.dow = +dow; S.schedule.push(entry); }
      save(); render();
    };
    m.querySelector('#exp-json').onclick = function () {
      download('life-planner-' + st.year + '-backup.json', JSON.stringify(S, null, 2));
    };
    m.querySelector('#exp-csv').onclick = function () {
      var rows = [['date_gregorian', 'date_jalali', 'mood', 'water_glasses', 'sleep_hours', 'exercise_minutes', 'todos_done', 'todos_total', 'journal']];
      Object.keys(S.days).sort().forEach(function (iso) {
        var d = S.days[iso], j = jal(iso);
        rows.push([iso, j.jy + '-' + pad(j.jm) + '-' + pad(j.jd), d.mood || '', d.water || 0, d.sleep || '', d.exercise || '',
          d.todos.filter(function (x) { return x.done; }).length, d.todos.length,
          '"' + String(d.journal || '').replace(/"/g, '""') + '"']);
      });
      download('life-planner-' + st.year + '.csv', '﻿' + rows.map(function (r) { return r.join(','); }).join('\n'), 'text/csv');
    };
    m.querySelector('#imp-json').onchange = function (e) {
      var f = e.target.files[0]; if (!f) return;
      f.text().then(function (text) {
        try {
          var data = JSON.parse(text);
          if (!data.settings || !data.days) throw new Error('bad file');
          S = data; save(); toast(t().saved); render();
        } catch (err) { toast('⚠ ' + err.message); }
      });
    };
  }

  render();
})();
