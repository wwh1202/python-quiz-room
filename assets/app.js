/* ============================================================
   Python 后端求职刷题作战室 — 应用逻辑（纯原生 JS，无依赖）
   题库以 window.BANK_PARTS 分片加载，进度保存在 localStorage
   ============================================================ */
(function () {
  'use strict';

  /* ---------------- 常量 ---------------- */
  const MODS = ['Python', 'Git', 'HTTP'];
  const MOD_LABEL = { Python: 'Python', Git: 'Git', HTTP: 'HTTP / REST / API' };
  const MOD_CLS = { Python: 'b-py', Git: 'b-git', HTTP: 'b-http' };
  const TYPE_LABEL = { single: '单选题', multi: '多选题', judge: '判断题', blank: '填空题', read: '代码阅读', code: '编程题', scenario: '场景分析', oral: '面试口述' };
  const TYPE_SHORT = { single: '单选', multi: '多选', judge: '判断', blank: '填空', read: '代码阅读', code: '编程', scenario: '场景', oral: '口述' };
  const AUTO_TYPES = ['single', 'multi', 'judge', 'blank', 'read', 'scenario'];
  const LEVELS = ['基础', '进阶', '挑战'];
  const LETTERS = 'ABCDE';
  const RING_C = 2 * Math.PI * 34;

  /* ---------------- 题库 ---------------- */
  const QUESTIONS = [];
  (window.BANK_PARTS || []).forEach(function (part) {
    (part || []).forEach(function (q) { QUESTIONS.push(q); });
  });
  const QMAP = new Map(QUESTIONS.map(function (q) { return [q.id, q]; }));
  const TOPICS_BY_MOD = {};
  MODS.forEach(function (m) {
    TOPICS_BY_MOD[m] = Array.from(new Set(QUESTIONS.filter(function (q) { return q.mod === m; }).map(function (q) { return q.topic; })));
  });
  const DAYS = (function () {
    const map = new Map();
    QUESTIONS.forEach(function (q) {
      const day = q.day || 'D00';
      if (!map.has(day)) map.set(day, { day: day, ids: [], topics: [], mod: q.mod });
      const d = map.get(day);
      d.ids.push(q.id);
      if (d.topics.indexOf(q.topic) < 0) d.topics.push(q.topic);
    });
    return Array.from(map.values()).sort(function (a, b) { return a.day.localeCompare(b.day); });
  })();

  /* ---------------- 学习资料（docs/*.md 编译产物，见 scripts/build_docs.py） ---------------- */
  const DOCS = (window.LEARNING_DOCS || []);
  const DOC_TOC = {};
  DOCS.forEach(function (d) {
    (d.toc || []).forEach(function (t) { DOC_TOC[d.id + '#' + t.id] = t.text; });
  });
  // 40 天计划 -> 当天配套的讲义 / 复习章节（l = 学习文档，r = 复习文档；第一项为卡片默认跳转）
  const DAY_DOCS = {
    D01: { l: ['doc-01#d01-s1'], r: ['doc-02#d02-s2'] },
    D02: { l: ['doc-01#d01-s4'], r: ['doc-02#d02-s2'] },
    D03: { l: ['doc-01#d01-s8'], r: ['doc-02#d02-s1'] },
    D04: { l: ['doc-01#d01-s8'], r: ['doc-02#d02-s1'] },
    D05: { l: ['doc-01#d01-s14'], r: ['doc-02#d02-s1'] },
    D06: { l: ['doc-01#d01-s16'], r: ['doc-02#d02-s1'] },
    D07: { l: ['doc-01#d01-s19'], r: ['doc-02#d02-s3'] },
    D08: { l: ['doc-01#d01-s21'], r: ['doc-02#d02-s3'] },
    D09: { l: ['doc-01#d01-s22'], r: ['doc-02#d02-s3'] },
    D10: { l: ['doc-01#d01-s20'], r: ['doc-02#d02-s3'] },
    D11: { l: ['doc-01#d01-s23'], r: ['doc-02#d02-s1'] },
    D12: { l: ['doc-01#d01-s23'], r: ['doc-02#d02-s1'] },
    D13: { l: ['doc-01#d01-s27'], r: ['doc-02#d02-s4'] },
    D14: { l: ['doc-01#d01-s29'], r: ['doc-02#d02-s4'] },
    D15: { l: ['doc-01#d01-s30'], r: ['doc-02#d02-s5'] },
    D16: { l: ['doc-01#d01-s36'], r: ['doc-02#d02-s5'] },
    D17: { l: ['doc-01#d01-s41'], r: ['doc-02#d02-s9'] },
    D18: { l: ['doc-01#d01-s42'], r: ['doc-02#d02-s9'] },
    D19: { l: ['doc-01#d01-s46'], r: ['doc-02#d02-s10'] },
    D20: { l: ['doc-01#d01-s47'], r: ['doc-02#d02-s10'] },
    D21: { l: ['doc-01#d01-s24'], r: ['doc-02#d02-s12'] },
    D22: { l: ['doc-01#d01-s72'], r: ['doc-02#d02-s12'] },
    D23: { l: ['doc-01#d01-s54'], r: ['doc-02#d02-s1'] },
    D24: { l: ['doc-01#d01-s56'], r: ['doc-02#d02-s1'] },
    D25: { l: ['doc-03#d03-s1', 'doc-03#d03-s5'], r: ['doc-04#d04-s1'] },
    D26: { l: ['doc-03#d03-s5', 'doc-03#d03-s12'], r: ['doc-04#d04-s2'] },
    D27: { l: ['doc-03#d03-s6'], r: ['doc-04#d04-s2'] },
    D28: { l: ['doc-03#d03-s9'], r: ['doc-04#d04-s4'] },
    D29: { l: ['doc-03#d03-s10'], r: ['doc-04#d04-s2'] },
    D30: { l: ['doc-03#d03-s11'], r: ['doc-04#d04-s4'] },
    D31: { l: ['doc-05#d05-s1'], r: ['doc-06#d06-s1'] },
    D32: { l: ['doc-05#d05-s4', 'doc-05#d05-s5'], r: ['doc-06#d06-s2'] },
    D33: { l: ['doc-05#d05-s8'], r: ['doc-06#d06-s6'] },
    D34: { l: ['doc-05#d05-s13', 'doc-05#d05-s17'], r: ['doc-06#d06-s7'] },
    D35: { l: ['doc-05#d05-s16'], r: ['doc-06#d06-s8'] },
    D36: { l: ['doc-05#d05-s15', 'doc-05#d05-s16'], r: ['doc-06#d06-s8'] },
    D37: { l: ['doc-05#d05-s21', 'doc-05#d05-s22'], r: ['doc-06#d06-s1'] },
    D38: { l: ['doc-05#d05-s17', 'doc-05#d05-s21'], r: ['doc-06#d06-s9'] },
    D39: { l: ['doc-05#d05-s23', 'doc-01#d01-s65'], r: ['doc-02#d02-s11'] },
    D40: { l: ['doc-01#d01-s69', 'doc-05#d05-s23'], r: ['doc-02#d02-s19'] }
  };

  /* ---------------- 学习教程（docs/tutorial 编译产物，见 scripts/build_tutorial.py） ---------------- */
  const TUT = window.TUTORIAL || { version: 1, modules: [], order: [], chapters: {} };
  const TUT_CH = TUT.chapters || {};
  function tutIds() { return (TUT.order || []).filter(function (id) { return !!TUT_CH[id]; }); }
  function tutState() {
    if (!DB.tutorial || typeof DB.tutorial !== 'object') DB.tutorial = { last: '', done: {}, review: {} };
    if (!DB.tutorial.done || typeof DB.tutorial.done !== 'object') DB.tutorial.done = {};
    if (!DB.tutorial.review || typeof DB.tutorial.review !== 'object') DB.tutorial.review = {};
    if (typeof DB.tutorial.last !== 'string') DB.tutorial.last = '';
    return DB.tutorial;
  }

  /* ---------------- 每日学习任务与主动推进系统（data/plan.js，见 scripts/build_plan.py） ---------------- */
  const PLAN = window.LEARNING_PLAN || { version: 0, meta: {}, schedule: [], reviewIntervals: [], phases: [], days: [], tasks: {}, interviews: {}, followups: {}, units: {}, tutorialExtras: {} };
  const PLAN_DAYS = PLAN.days || [];
  const PLAN_TASKS = PLAN.tasks || {};
  const PLAN_IV = PLAN.interviews || {};
  const PLAN_UNITS = PLAN.units || {};
  function coachDateKey(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function coachState() {
    if (!DB.coach || typeof DB.coach !== 'object') DB.coach = { startDate: '', checks: {}, quizzes: {}, done: {}, failed: {} };
    const c = DB.coach;
    ['checks', 'quizzes', 'done', 'failed'].forEach(function (k) {
      if (!c[k] || typeof c[k] !== 'object' || Array.isArray(c[k])) c[k] = {};
    });
    if (typeof c.startDate !== 'string') c.startDate = '';
    if (!c.startDate) c.startDate = (PLAN.meta && PLAN.meta.startDate) || coachDateKey(new Date());
    return c;
  }
  function coachDayIndex() {
    if (!PLAN_DAYS.length) return 0;
    const st = coachState();
    const a = Date.parse(st.startDate + 'T00:00:00');
    const b = Date.parse(coachDateKey(new Date()) + 'T00:00:00');
    let idx = (isFinite(a) && isFinite(b)) ? Math.round((b - a) / 86400000) : 0;
    return clamp(idx, 0, PLAN_DAYS.length - 1);
  }
  function coachDay(i) { return PLAN_DAYS[clamp(i, 0, PLAN_DAYS.length - 1)] || null; }
  function coachTaskState(t) {
    const st = coachState();
    if (st.failed[t.id]) return 'failed';
    if (st.done[t.id]) return 'done';
    const ck = st.checks[t.id] || {};
    const has = t.checks.some(function (c) { return ck[c.id]; }) || !!st.quizzes[t.id];
    return has ? 'doing' : 'todo';
  }
  function coachQuizOk(t) { return !t.quiz || coachState().quizzes[t.id] === t.quiz.answer; }
  function coachCanComplete(t) {
    const ck = coachState().checks[t.id] || {};
    return t.checks.every(function (c) { return ck[c.id]; }) && coachQuizOk(t);
  }
  function coachTaskProgress(t) {
    const ck = coachState().checks[t.id] || {};
    const n = t.checks.filter(function (c) { return ck[c.id]; }).length;
    return Math.round(n * 100 / Math.max(1, t.checks.length));
  }
  function coachDayStats(d) {
    const st = coachState();
    let done = 0, failed = 0;
    (d.tasks || []).forEach(function (id) {
      const t = PLAN_TASKS[id];
      if (!t) return;
      if (st.done[id]) done++;
      else if (st.failed[id]) failed++;
    });
    return { done: done, failed: failed, total: (d.tasks || []).length, pct: (d.tasks || []).length ? Math.round(done * 100 / d.tasks.length) : 0 };
  }
  function coachCodeHtml(text) {
    return '<div class="doc-code"><div class="doc-code-bar"><span>python</span>' +
      '<button type="button" class="code-copy" data-act="copy-code">复制</button></div>' +
      '<pre class="pre"><code>' + esc(text) + '</code></pre></div>';
  }
  // 答案引用 -> 完整 HTML（默认折叠展示）
  function coachAnswerHtml(a) {
    if (!a) return '';
    if (a.html) return a.html;
    if (a.ref === 'tut') {
      const ex = (PLAN.tutorialExtras || {})[a.chapter] || {};
      return ex[a.part] || '';
    }
    if (a.ref === 'tut-iv') {
      const ex = (PLAN.tutorialExtras || {})[a.chapter] || {};
      let h = '<p>来源：教程章节「' + esc(ex.title || '') + '」，以下为已有完整标准答案，展开后逐条对照。</p>';
      (ex.items || []).slice(0, 2).forEach(function (it) {
        h += '<h4>' + esc(it.q) + '</h4>' + (it.answerHtml || '') + (it.keywordsHtml || '');
      });
      return h;
    }
    if (a.ref === 'dictation') {
      const u = PLAN_UNITS[a.unit];
      return u ? coachCodeHtml(u.dictation.answer) : '';
    }
    if (a.ref === 'iv') {
      const iv = PLAN_IV[a.id];
      if (!iv) return '';
      let h = '<h4>' + esc(iv.q) + '</h4>';
      h += '<p><b>标准口述答案：</b>' + esc(iv.answer) + '</p>';
      h += '<p><b>必背关键词：</b>' + esc((iv.keywords || []).join('、')) + '</p>';
      h += '<p><b>通俗解释：</b>' + esc(iv.plain) + '</p>';
      h += '<p><b>代码 / 项目示例：</b>' + esc(iv.example) + '</p>';
      h += '<p><b>面试评分标准：</b>' + esc((iv.rubric || []).join('；')) + '</p>';
      h += '<p><b>追问及标准答案：</b></p><ul>';
      (iv.fuIds || []).forEach(function (fid) {
        const f = (PLAN.followups || {})[fid];
        if (f) h += '<li><b>追问：' + esc(f.q) + '</b><br>答案：' + esc(f.a) + '</li>';
      });
      h += '</ul>';
      return h;
    }
    return '';
  }
  // 落后重排：过去日期里未完成 / 未通过的任务顺延到今天，由系统决定，不交给学习者自己调整
  function coachOverdueTasks(idx) {
    const st = coachState();
    const out = [];
    for (let i = 0; i < idx && i < PLAN_DAYS.length; i++) {
      (PLAN_DAYS[i].tasks || []).forEach(function (id) {
        const t = PLAN_TASKS[id];
        if (t && !st.done[id]) out.push({ task: t, from: PLAN_DAYS[i] });
      });
    }
    return out.slice(0, 12);
  }

  /* ---------------- 本地存储 ---------------- */
  // key 保持不变，兼容线上已保存的旧数据；新增 codeDrafts / notes 两个字典，rec.inWrong 表示错题本在列状态
  const LS_KEY = 'pz-progress-v1';
  let DB = { rec: {}, fav: {}, mock: [], codeDrafts: {}, notes: {}, tutorial: { last: '', done: {}, review: {} }, coach: { startDate: '', checks: {}, quizzes: {}, done: {}, failed: {} } };
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      DB.rec = parsed.rec || {};
      DB.fav = parsed.fav || {};
      DB.mock = parsed.mock || [];
      DB.codeDrafts = parsed.codeDrafts || {};
      DB.notes = parsed.notes || {};
      const tRaw = parsed.tutorial && typeof parsed.tutorial === 'object' && !Array.isArray(parsed.tutorial) ? parsed.tutorial : {};
      DB.tutorial = {
        last: typeof tRaw.last === 'string' ? tRaw.last : '',
        done: (tRaw.done && typeof tRaw.done === 'object' && !Array.isArray(tRaw.done)) ? tRaw.done : {},
        review: (tRaw.review && typeof tRaw.review === 'object' && !Array.isArray(tRaw.review)) ? tRaw.review : {}
      };
      const cRaw = parsed.coach && typeof parsed.coach === 'object' && !Array.isArray(parsed.coach) ? parsed.coach : {};
      DB.coach = {
        startDate: typeof cRaw.startDate === 'string' ? cRaw.startDate : '',
        checks: (cRaw.checks && typeof cRaw.checks === 'object' && !Array.isArray(cRaw.checks)) ? cRaw.checks : {},
        quizzes: (cRaw.quizzes && typeof cRaw.quizzes === 'object' && !Array.isArray(cRaw.quizzes)) ? cRaw.quizzes : {},
        done: (cRaw.done && typeof cRaw.done === 'object' && !Array.isArray(cRaw.done)) ? cRaw.done : {},
        failed: (cRaw.failed && typeof cRaw.failed === 'object' && !Array.isArray(cRaw.failed)) ? cRaw.failed : {}
      };
    }
  } catch (e) { /* 存储损坏时用空数据 */ }
  function save() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(DB)); } catch (e) { /* ignore */ }
  }
  // 输入类内容（草稿 / 笔记）走 300ms 防抖，避免每次按键都序列化整个 DB
  let saveTimer = null;
  let saveHints = []; // 同一批防抖里可能有多个输入框（草稿 + 笔记），落盘后统一更新为「已保存」
  function markHintsSaved() {
    saveHints.forEach(function (h) { if (h && h.isConnected) h.textContent = '已保存'; });
    saveHints = [];
  }
  function saveSoon(hintEl) {
    if (hintEl) {
      hintEl.textContent = '保存中…';
      if (saveHints.indexOf(hintEl) < 0) saveHints.push(hintEl);
    }
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      saveTimer = null;
      save();
      markHintsSaved();
    }, 300);
  }
  function flushSave() {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; save(); markHintsSaved(); }
  }

  /* ---------------- 应用状态 ---------------- */
  const S = {
    view: 'home',
    filter: { mod: '全部', topic: '全部', type: '全部', level: '全部', status: '全部', q: '' },
    session: null,
    draft: {},
    revealed: {},
    exam: null,
    examCfg: { scope: '综合', count: 25, minutes: 20 },
    docId: 'doc-00',
    tutId: '',
    tutDaily: false,
    coachDay: 0,
    coachFocus: '',
    coachReport: false
  };
  let examTimer = null;
  let modalOpen = false;
  let modalResolver = null;

  /* ---------------- 小工具 ---------------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function letterOf(i) { return LETTERS[i] || '?'; }
  function fmtPct(c, t) { return t > 0 ? Math.round(c * 100 / t) + '%' : '—'; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function toast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.classList.remove('show'); }, 1900);
  }
  function timeAgo(ts) {
    const d = Math.floor((Date.now() - ts) / 1000);
    if (d < 60) return '刚刚';
    if (d < 3600) return Math.floor(d / 60) + ' 分钟前';
    if (d < 86400) return Math.floor(d / 3600) + ' 小时前';
    const dt = new Date(ts);
    return (dt.getMonth() + 1) + '-' + dt.getDate() + ' ' + String(dt.getHours()).padStart(2, '0') + ':' + String(dt.getMinutes()).padStart(2, '0');
  }
  function fmtClock(ms) {
    const s = Math.max(0, Math.round(ms / 1000));
    const m = Math.floor(s / 60), r = s % 60;
    return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
  }
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function normBlank(s) {
    return String(s == null ? '' : s).normalize('NFKC').replace(/\s+/g, '').replace(/["'“”‘’]/g, '').toLowerCase();
  }

  /* ---------------- 判分 ---------------- */
  function isCorrect(q, ua) {
    switch (q.type) {
      case 'single': case 'read': case 'scenario': return ua === q.answer;
      case 'judge': return ua === q.answer;
      case 'multi':
        return Array.isArray(ua) && ua.length > 0 && ua.slice().sort().join('') === q.answer.slice().sort().join('');
      case 'blank':
        return Array.isArray(ua) && q.answer.length > 0 && ua.length === q.answer.length &&
          q.answer.every(function (ans, i) { return normBlank(ua[i]) === normBlank(ans); });
      default: return false;
    }
  }
  function correctText(q) {
    if (q.type === 'single' || q.type === 'read' || q.type === 'scenario') {
      return q.answer + '. ' + (q.options[q.answer.charCodeAt(0) - 65] || '');
    }
    if (q.type === 'multi') {
      return q.answer.map(function (l) { return l + '. ' + (q.options[l.charCodeAt(0) - 65] || ''); }).join(' ｜ ');
    }
    if (q.type === 'judge') return q.answer;
    if (q.type === 'blank') return q.answer.join(' ； ');
    return '参考要点';
  }
  function userText(q, ua) {
    if (ua == null || ua === '' || (Array.isArray(ua) && ua.length === 0)) return '（未作答）';
    if (q.type === 'single' || q.type === 'read' || q.type === 'scenario') {
      const i = ua.charCodeAt(0) - 65;
      return ua + '. ' + (q.options[i] || '');
    }
    if (q.type === 'multi') {
      return ua.map(function (l) { return l + '. ' + (q.options[l.charCodeAt(0) - 65] || ''); }).join(' ｜ ');
    }
    if (q.type === 'judge') return ua;
    if (q.type === 'blank') return ua.map(function (x) { return String(x == null ? '' : x).trim() || '（空）'; }).join(' ； ');
    return String(ua);
  }

  /* ---------------- 进度统计 ---------------- */
  function getRec(id) { return DB.rec[id] ? DB.rec[id] : null; }
  function isRevealed(q) { return q.type === 'code' || q.type === 'oral' ? (!!S.revealed[q.id] || !!DB.rec[q.id]) : (!!S.revealed[q.id] || !!DB.rec[q.id]); }
  function inWrong(id) {
    const r = DB.rec[id];
    if (!r) return false;
    // v2：rec.inWrong 表示「是否在错题本」；旧数据没有该字段时按 s === 'w' 兼容
    if (typeof r.inWrong === 'boolean') return r.inWrong;
    return r.s === 'w';
  }
  function wrongIds() {
    return Object.keys(DB.rec).filter(function (id) { return QMAP.has(id) && inWrong(id); })
      .sort(function (a, b) { return (DB.rec[b].t || 0) - (DB.rec[a].t || 0); });
  }
  function overall() {
    let done = 0, correct = 0, wrong = 0, wrongBook = 0;
    Object.keys(DB.rec).forEach(function (id) {
      if (!QMAP.has(id)) return;
      done++;
      const r = DB.rec[id];
      if (r.s === 'c') correct++;
      else if (r.s === 'w') { wrong++; if (inWrong(id)) wrongBook++; }
    });
    return { total: QUESTIONS.length, done: done, correct: correct, wrong: wrong, wrongBook: wrongBook, graded: correct + wrong, acc: correct + wrong > 0 ? correct / (correct + wrong) : null };
  }
  function modStats(mod) {
    const qs = QUESTIONS.filter(function (q) { return q.mod === mod; });
    let done = 0, correct = 0;
    qs.forEach(function (q) { const r = DB.rec[q.id]; if (r) { done++; if (r.s === 'c') correct++; } });
    return { total: qs.length, done: done, correct: correct };
  }
  function dayProgress(d) {
    let done = 0, correct = 0;
    d.ids.forEach(function (id) { const r = DB.rec[id]; if (r) { done++; if (r.s === 'c') correct++; } });
    return { total: d.ids.length, done: done, correct: correct };
  }
  function currentQ() {
    if (!S.session) return null;
    return QMAP.get(S.session.ids[S.session.pos]) || null;
  }
  function draftOf(q) { return S.view === 'exam' && S.exam ? S.exam.draft : S.draft; }

  /* ---------------- 筛选 ---------------- */
  function filteredQuestions() {
    const f = S.filter;
    const kw = (f.q || '').trim().toLowerCase();
    return QUESTIONS.filter(function (q) {
      if (f.mod !== '全部' && q.mod !== f.mod) return false;
      if (f.topic !== '全部' && q.topic !== f.topic) return false;
      if (f.type !== '全部' && q.type !== f.type) return false;
      if (f.level !== '全部' && q.level !== f.level) return false;
      if (kw) {
        const hay = (q.stem + ' ' + (q.topic || '') + ' ' + q.id + ' ' + (q.options || []).join(' ')).toLowerCase();
        if (hay.indexOf(kw) < 0) return false;
      }
      const r = DB.rec[q.id];
      if (f.status === '未做' && r) return false;
      if (f.status === '做对' && !(r && r.s === 'c')) return false;
      if (f.status === '做错' && !(r && r.s === 'w')) return false;
      if (f.status === '收藏' && !DB.fav[q.id]) return false;
      return true;
    });
  }
  function buildFilterSession() {
    const ids = filteredQuestions().map(function (q) { return q.id; });
    let pos = 0;
    if (S.session && S.session.source === 'filter') {
      const cur = S.session.ids[S.session.pos];
      const i = ids.indexOf(cur);
      pos = i >= 0 ? i : clamp(S.session.pos, 0, Math.max(0, ids.length - 1));
    }
    S.session = { source: 'filter', ids: ids, pos: pos, title: '题库训练' };
  }

  /* ============================================================
     渲染：通用片段
     ============================================================ */
  function modBadge(mod) { return '<span class="badge ' + (MOD_CLS[mod] || '') + '">' + esc(MOD_LABEL[mod] || mod) + '</span>'; }
  function typeBadge(type) { return '<span class="badge">' + esc(TYPE_LABEL[type] || type) + '</span>'; }
  function levelBadge(level) { return '<span class="badge"><span class="lv-' + esc(level) + '">' + esc(level) + '</span></span>'; }
  function bar(p, cls) { return '<div class="bar ' + (cls || '') + '"><i style="width:' + clamp(p, 0, 100) + '%"></i></div>'; }
  function emptyState(icon, title, desc, actionHtml) {
    return '<div class="card empty"><div class="big">' + icon + '</div><h3>' + esc(title) + '</h3><p>' + desc + '</p>' + (actionHtml || '') + '</div>';
  }

  function refreshSidebar() {
    const st = overall();
    const navView = S.view === 'docs' ? 'tutorial' : S.view;
    document.querySelectorAll('#nav .nav-item').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-view') === navView);
    });
    const cw = document.getElementById('cntWrong'), cf = document.getElementById('cntFav');
    if (cw) cw.textContent = st.wrongBook ? String(st.wrongBook) : '';
    if (cf) cf.textContent = Object.keys(DB.fav).length ? String(Object.keys(DB.fav).length) : '';
    const sd = document.getElementById('sideDone'), stt = document.getElementById('sideTotal');
    if (sd) sd.textContent = String(st.done);
    if (stt) stt.textContent = String(st.total);
    const sa = document.getElementById('sideAcc');
    if (sa) sa.textContent = st.acc == null ? '—' : Math.round(st.acc * 100) + '%';
    const rp = document.getElementById('ringPct'), rf = document.getElementById('ringFg');
    const ratio = st.total ? st.done / st.total : 0;
    if (rp) rp.textContent = Math.round(ratio * 100) + '%';
    if (rf) { rf.style.strokeDashoffset = String(RING_C * (1 - ratio)); }
    const crumb = document.getElementById('crumb');
    if (crumb) crumb.textContent = { home: '总览', coach: '今日学习', practice: '题库训练', tutorial: '学习资料', docs: '12 月文档包', wrong: '错题本', fav: '收藏夹', plan: '40 天学习计划', exam: '模拟考', stats: '数据统计' }[S.view] || '总览';
  }

  /* ============================================================
     渲染：总览
     ============================================================ */
  function renderHome() {
    const st = overall();
    const today = DAYS.find(function (d) { return dayProgress(d).done < d.ids.length; }) || null;
    const totalQ = QUESTIONS.length;
    const cntPy = QUESTIONS.filter(function (q) { return q.mod === 'Python'; }).length;
    const cntGit = QUESTIONS.filter(function (q) { return q.mod === 'Git'; }).length;
    const cntHttp = QUESTIONS.filter(function (q) { return q.mod === 'HTTP'; }).length;

    // 三科进度卡：彩色标签页 + 进度条
    const modIdx = { Python: 'MOD 01', Git: 'MOD 02', HTTP: 'MOD 03' };
    const modCards = MODS.map(function (m) {
      const ms = modStats(m);
      const desc = { Python: '语法基础 · 数据结构 · 函数 · 文件 JSON · 异常 · 面向对象 · pytest', Git: '提交与回退 · 分支合并 · 冲突 · rebase · 远程协作 · 敏感文件保护', HTTP: '报文 · 方法与状态码 · REST 设计 · 认证与缓存 · requests 实战' }[m];
      return '<article class="card mod-card" data-mod="' + m + '">' +
        '<div class="mod-tab"><span>' + esc(MOD_LABEL[m]) + '</span><span class="mod-idx">' + modIdx[m] + ' · ' + ms.total + ' Q</span></div>' +
        '<div class="mod-body">' +
        '<div class="mod-desc">' + esc(desc) + '</div>' +
        bar(ms.total ? ms.done * 100 / ms.total : 0, '') +
        '<div class="bar-meta"><span>已练 ' + ms.done + ' / ' + ms.total + '</span><span>正确率 ' + fmtPct(ms.correct, ms.done) + '</span></div>' +
        '</div></article>';
    }).join('');

    // 今日任务：任务单
    let todayHtml;
    if (today) {
      const dp = dayProgress(today);
      todayHtml = '<div class="card today-card">' +
        '<div class="today-day">' + esc(today.day) + '</div>' +
        '<div class="today-info"><h3>' + esc(today.topics.slice(0, 3).join(' · ')) + '</h3>' +
        '<p>今日任务 · ' + dp.total + ' 题 · ' + esc(MOD_LABEL[today.mod] || today.mod) + ' · 已完成 ' + dp.done + ' / ' + dp.total + ' · 正确率 ' + fmtPct(dp.correct, dp.done) + '</p></div>' +
        '<button class="btn btn-primary" data-act="start-day" data-day="' + esc(today.day) + '">' + (dp.done > 0 ? '继续今日任务 →' : '开始今日任务 →') + '</button>' +
        '</div>';
    } else if (DAYS.length) {
      todayHtml = '<div class="card today-card"><div class="today-day">✓</div><div class="today-info"><h3>' + DAYS.length + ' 天计划已全部完成</h3><p>1000 题全部练过一遍了，去错题本和模拟考巩固薄弱点吧。</p></div>' +
        '<button class="btn btn-primary" data-act="go" data-view="wrong">复盘错题 →</button></div>';
    } else {
      todayHtml = '';
    }

    // 首屏：非对称双栏 + 印刷样本卡 + 朱砂印章
    const heroHtml = '<section class="hero">' +
      '<div class="hero-copy">' +
      '<div class="hero-kicker"><span class="k-no">FILE NO. 01</span><span>PYTHON BACKEND · ' + totalQ + ' QUESTIONS · ' + DAYS.length + ' DAYS</span></div>' +
      '<h1>从 Python 基础，<br>打到<em>后端面试</em><br>的硬功夫</h1>' +
      '<p>专为 Python 后端求职打造的刷题作战室：覆盖 Python 基础、Git 协作与 HTTP / REST / API，题目结合你的库存管理系统项目 Inventory_Manager_test，边刷边理解知识点在真实项目里怎么用。</p>' +
      '<div class="hero-stats">' +
      '<span class="chip"><b>' + totalQ + '</b> 道独立题目</span>' +
      '<span class="chip">Python <b>' + cntPy + '</b></span>' +
      '<span class="chip">Git <b>' + cntGit + '</b></span>' +
      '<span class="chip">HTTP <b>' + cntHttp + '</b></span>' +
      '<span class="chip"><b>' + DAYS.length + '</b> 天学习计划</span>' +
      '</div>' +
      '<div class="hero-actions">' +
      '<button class="btn btn-primary" data-act="coach-start">开始今日学习</button>' +
      '<button class="btn" data-act="go" data-view="practice">自由刷题</button>' +
      '<button class="btn btn-ghost" data-act="go" data-view="exam">模拟考</button>' +
      '</div>' +
      '</div>' +
      '<aside class="hero-side" aria-hidden="true">' +
      '<div class="specimen"><span class="specimen-label">TOTAL DRILLS</span><b class="specimen-num">' + totalQ + '</b><span class="specimen-sub">QUESTIONS / ' + DAYS.length + ' DAYS</span></div>' +
      '<div class="seal">作战</div>' +
      '</aside>' +
      '</section>';

    // 跑马灯：两遍内容首尾相接，无缝滚动
    const tickerItems = [
      'PYTHON × ' + cntPy, 'GIT × ' + cntGit, 'HTTP / REST / API × ' + cntHttp,
      '40 DAYS · 25 Q / DAY', 'INVENTORY_MANAGER_TEST 实战场景',
      '单选 · 多选 · 判断 · 填空 · 代码阅读 · 编程 · 场景分析 · 面试口述',
      '错题本 · 收藏夹 · 模拟考 · 薄弱点统计'
    ];
    const tickerHtml = '<div class="ticker" aria-hidden="true"><div class="ticker-track">' +
      tickerItems.concat(tickerItems).map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') +
      '</div></div>';

    // 统计单据
    const statsHtml = '<div class="grid g4 stats-row">' +
      '<article class="sheet stat v-amber"><div class="sheet-no"><span>NO. 01</span><span class="tag">TOTAL</span></div><span class="k">总题量</span><span class="v">' + totalQ + '<small>题</small></span><span class="s">Python ' + cntPy + ' · Git ' + cntGit + ' · HTTP ' + cntHttp + '</span></article>' +
      '<article class="sheet stat v-blue"><div class="sheet-no"><span>NO. 02</span><span class="tag">DONE</span></div><span class="k">已练题目</span><span class="v">' + st.done + '<small>/ ' + totalQ + '</small></span><span class="s">完成度 ' + fmtPct(st.done, totalQ) + '</span></article>' +
      '<article class="sheet stat v-green"><div class="sheet-no"><span>NO. 03</span><span class="tag">ACCURACY</span></div><span class="k">正确率</span><span class="v">' + (st.acc == null ? '—' : Math.round(st.acc * 100) + '<small>%</small>') + '</span><span class="s">已判分 ' + st.graded + ' 题</span></article>' +
      '<article class="sheet stat v-red"><div class="sheet-no"><span>NO. 04</span><span class="tag">REVIEW</span></div><span class="k">错题待复盘</span><span class="v">' + st.wrongBook + '<small>题</small></span><span class="s">收藏 ' + Object.keys(DB.fav).length + ' 题 · 模考 ' + DB.mock.length + ' 次</span></article>' +
      '</div>';

    return '<div class="fade-in">' +
      heroHtml + tickerHtml + statsHtml +
      '<div class="section-title"><h2>今日学习任务</h2><span class="hint">学习规划、任务拆分、进度推进与复习安排由系统负责，你只负责执行与反馈</span></div>' +
      coachTodayCard() +
      '<div class="section-title"><h2>题库训练 · 今日任务</h2><span class="hint">按 ' + DAYS.length + ' 天计划顺序推进，每天 25 题（原有功能保留）</span></div>' +
      todayHtml +
      '<div class="section-title"><h2>模块进度</h2><span class="hint">先 Python，再 Git，最后 HTTP</span></div>' +
      '<div class="grid g3">' + modCards + '</div>' +
      '</div>';
  }

  /* ============================================================
     渲染：题目卡片
     ============================================================ */
  function renderOptions(q, mode) {
    const drafts = mode === 'exam' ? S.exam.draft : S.draft;
    const ua = drafts[q.id];
    const rec = mode === 'exam' ? null : getRec(q.id);
    const revealed = mode === 'exam' ? false : isRevealed(q);
    const isJudge = q.type === 'judge';
    const vals = isJudge ? ['正确', '错误'] : q.options.map(function (_, i) { return letterOf(i); });
    return '<div class="opts' + (q.type === 'multi' ? ' multi-opts' : '') + '">' + vals.map(function (val, i) {
      let cls = 'opt';
      if (q.type === 'multi') cls += ' multi';
      const sel = q.type === 'multi' ? (Array.isArray(ua) && ua.indexOf(val) >= 0) : ua === val;
      if (sel) cls += ' sel';
      if (revealed) {
        const isAns = q.type === 'multi' ? q.answer.indexOf(val) >= 0 : q.answer === val;
        if (isAns) cls += ' ok';
        else if (sel) cls += ' bad';
        else cls += ' dim';
      }
      const key = letterOf(i);
      const text = isJudge ? (val === '正确' ? '✓ 正确' : '✗ 错误') : q.options[i];
      return '<button type="button" class="' + cls + '" data-act="opt" data-key="' + esc(val) + '"' + (revealed ? ' disabled' : '') + '>' +
        '<span class="opt-key">' + key + '</span><span class="opt-text">' + esc(text) + '</span></button>';
    }).join('') + '</div>';
  }

  function renderBlanks(q, mode) {
    const drafts = mode === 'exam' ? S.exam.draft : S.draft;
    const ua = drafts[q.id];
    const revealed = mode === 'exam' ? false : isRevealed(q);
    const graded = revealed && (mode !== 'exam');
    const ansArr = Array.isArray(q.answer) ? q.answer : [];
    const vals = Array.isArray(ua) ? ua : [];
    let html = '<div class="blank-row">';
    for (let i = 0; i < ansArr.length; i++) {
      const v = vals[i] == null ? '' : vals[i];
      let cls = '';
      if (graded) cls = normBlank(v) === normBlank(ansArr[i]) ? 'ok' : 'bad';
      html += '<div class="blank-item"><span class="blank-no">第 ' + (i + 1) + ' 空</span>' +
        '<input type="text" data-blank="' + i + '" value="' + esc(v) + '" placeholder="输入答案" autocomplete="off" spellcheck="false" class="' + cls + '"' + (revealed ? ' disabled' : '') + '>' +
        '<span class="blank-ref">' + (graded ? '正确答案：<b>' + esc(ansArr[i]) + '</b>' : '') + '</span></div>';
    }
    return html + '</div>';
  }

  function renderSpec(q) {
    if (q.type === 'code' && q.spec) {
      const sp = q.spec;
      return '<div class="spec-box">' +
        '<div class="si"><span class="k">输入要求</span>' + esc(sp.input) + '</div>' +
        '<div class="si"><span class="k">输出要求</span>' + esc(sp.output) + '</div>' +
        '<div class="si"><span class="k">约束条件</span>' + esc(sp.constraints) + '</div>' +
        '<div class="si"><span class="k">示例</span>' + (sp.examples || []).map(function (e) { return '<div class="mono" style="font-size:12.5px">' + esc(e) + '</div>'; }).join('') + '</div>' +
        '<div class="si wide"><span class="k">测试用例（输入 → 期望输出）</span>' + (sp.tests || []).map(function (t) { return '<div class="mono" style="font-size:12.5px">' + esc(JSON.stringify(t[0])) + ' → ' + esc(t[1]) + '</div>'; }).join('') + '</div>' +
        '<div class="si"><span class="k">验收标准</span>' + esc(sp.criteria) + '</div>' +
        '<div class="si"><span class="k">参考思路</span><ul>' + (sp.hints || []).map(function (h) { return '<li>' + esc(h) + '</li>'; }).join('') + '</ul></div>' +
        '</div>';
    }
    if (q.type === 'oral' && q.spec) {
      const sp = q.spec;
      return '<div class="spec-box">' +
        '<div class="si"><span class="k">回答结构</span><ul>' + (sp.structure || []).map(function (h) { return '<li>' + esc(h) + '</li>'; }).join('') + '</ul></div>' +
        '<div class="si"><span class="k">关键得分点</span><ul>' + (sp.points || []).map(function (h) { return '<li>' + esc(h) + '</li>'; }).join('') + '</ul></div>' +
        '</div>';
    }
    return '';
  }

  function renderFeedback(q) {
    const open = isRevealed(q);
    if (!open) return '';
    const rec = getRec(q.id);
    const auto = AUTO_TYPES.indexOf(q.type) >= 0;
    const ua = S.draft[q.id];
    let head = '';
    if (rec) {
      const ok = rec.s === 'c';
      head = '<div class="fb ' + (ok ? 'ok' : 'bad') + '">' +
        '<div class="fb-title">' + (ok ? '✓ 回答正确' : '✗ 回答错误') + '</div>' +
        (!auto ? '' : '<div class="ans-line">你的答案：<b>' + esc(userText(q, rec.a)) + '</b> ｜ 正确答案：<b>' + esc(correctText(q)) + '</b></div>');
    } else {
      head = '<div class="fb info"><div class="fb-title">参考答案与要点</div>' +
        '<div class="ans-line">参考答案：<b>' + esc(correctText(q)) + '</b></div>';
    }
    const body = '<p>' + esc(q.explain) + '</p>' +
      (q.type !== 'read' && q.code ? '<div class="code-label">参考代码 / 示例</div><pre class="pre">' + esc(q.code) + '</pre>' : '') +
      (q.type === 'code' || q.type === 'oral' ? renderSpec(q) : '') +
      '<div class="q-meta-grid">' +
      '<div class="mi"><span class="k">考查目标</span>' + esc(q.goal) + '</div>' +
      '<div class="mi"><span class="k">实际应用场景</span>' + esc(q.scene) + '</div>' +
      '<div class="mi" style="grid-column:1/-1"><span class="k">相关面试追问</span><ul>' + (q.interview || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' +
      '</div>';
    let self = '';
    if (!auto && !rec) {
      self = '<div class="self-check"><button class="btn btn-primary btn-sm" data-act="self" data-ok="1">✓ 答上来了，标记掌握</button>' +
        '<button class="btn btn-sm" data-act="self" data-ok="0">还需巩固，加入错题</button></div>';
    }
    if (!auto && rec) {
      self = '<div class="q-actions" style="margin-top:12px"><button class="btn btn-sm" data-act="redo">重新自评</button></div>';
    }
    let extra = '';
    if (rec && inWrong(q.id)) {
      extra = '<div class="fb-actions"><button type="button" class="btn btn-sm btn-primary" data-act="wrong-remove" data-id="' + esc(q.id) + '">✓ 已复习，移出错题本</button>' +
        '<span class="fb-note">只移出错题本；历史对错、正确率与笔记都会保留</span></div>';
    }
    return head + body + self + extra + '</div>';
  }

  function renderQuestionCard(q, mode) {
    const revealed = mode === 'exam' ? false : isRevealed(q);
    const favOn = !!DB.fav[q.id];
    const auto = AUTO_TYPES.indexOf(q.type) >= 0;
    let bodyHtml = '';

    if (q.type === 'read') {
      bodyHtml += '<div class="q-code"><div class="code-label">阅读代码</div><pre class="pre">' + esc(q.code || '') + '</pre></div>';
      bodyHtml += renderOptions(q, mode);
    } else if (q.type === 'single' || q.type === 'scenario' || q.type === 'multi' || q.type === 'judge') {
      bodyHtml += renderOptions(q, mode);
    } else if (q.type === 'blank') {
      bodyHtml += renderBlanks(q, mode);
    } else {
      bodyHtml += '<div class="fb info" style="margin-top:0"><div class="fb-title">作答提示</div><p>' +
        (q.type === 'code' ? '先在草稿纸或编辑器里写出你的实现，再查看参考答案对照验收标准与测试用例。' : '先在心里按「结论 → 原理 → 项目例子 → 注意点」组织语言，再查看回答结构与得分点。') + '</p></div>';
    }

    let actions;
    if (mode === 'exam') {
      actions = '<div class="q-actions">' +
        '<button class="btn btn-sm" data-act="exam-prev">← 上一题</button>' +
        '<span class="spacer"></span>' +
        '<button class="btn btn-sm" data-act="exam-next">下一题 →</button>' +
        '</div>' +
        '<div class="exam-nav">' + S.exam.ids.map(function (id, i) {
          const d = S.exam.draft[id];
          const done = d != null && d !== '' && !(Array.isArray(d) && d.length === 0);
          return '<button type="button" class="' + (done ? 'done' : '') + (i === S.exam.pos ? ' cur' : '') + '" data-act="exam-jump" data-i="' + i + '">' + (i + 1) + '</button>';
        }).join('') + '</div>';
      return '<div class="q-card card fade-in">' +
        '<div class="q-head">' + modBadge(q.mod) + '<span class="badge">' + esc(q.topic) + '</span>' + typeBadge(q.type) + levelBadge(q.level) + '<span class="badge">' + esc(q.id) + '</span></div>' +
        '<p class="q-stem">' + esc(q.stem) + '</p>' + bodyHtml + actions + '</div>';
    }

    if (!auto) {
      actions = '<div class="q-actions">' +
        (revealed ? '' : '<button class="btn btn-primary" data-act="reveal">查看参考答案与要点</button>') +
        '<span class="spacer"></span>' +
        (revealed ? '<button class="btn btn-sm" data-act="redo">重做本题</button>' : '') +
        '<button class="btn btn-sm" data-act="prev">← 上一题</button>' +
        '<button class="btn btn-sm" data-act="next">下一题 →</button>' +
        '</div>' +
        '<div class="kbd-hint"><kbd>←</kbd> <kbd>→</kbd> 切题 ｜ <kbd>Enter</kbd> 看答案 / 下一题</div>';
    } else {
      actions = '<div class="q-actions">' +
        (revealed ? '' : '<button class="btn btn-primary" data-act="submit">提交答案</button><button class="btn btn-ghost" data-act="skip">跳过</button>') +
        (revealed ? '<button class="btn btn-sm" data-act="redo">重做本题</button>' : '') +
        '<span class="spacer"></span>' +
        '<button class="btn btn-sm" data-act="prev">← 上一题</button>' +
        '<button class="btn btn-sm btn-primary" data-act="next">下一题 →</button>' +
        '</div>' +
        '<div class="kbd-hint"><kbd>1</kbd>-<kbd>' + (q.type === 'judge' ? '2' : q.type === 'multi' ? '4' : '4') + '</kbd> 选择 ｜ <kbd>Enter</kbd> 提交 / 下一题 ｜ <kbd>←</kbd> <kbd>→</kbd> 切题</div>';
    }

    // 编程草稿 / 口述提纲：持久化到 DB.codeDrafts，300ms 防抖写入，刷新不丢
    let draftHtml = '';
    if (q.type === 'code' || q.type === 'oral') {
      const dv = DB.codeDrafts[q.id] || '';
      draftHtml = '<div class="work-box">' +
        '<div class="work-head"><span class="code-label">' + (q.type === 'code' ? '我的代码草稿 · 自动保存，刷新不丢' : '我的口述提纲 · 自动保存，刷新不丢') + '</span><span class="save-hint">' + (dv ? '已保存' : '自动保存') + '</span></div>' +
        '<textarea class="work-area" data-work="codeDraft" rows="' + (q.type === 'code' ? 6 : 4) + '" spellcheck="false" autocomplete="off" placeholder="' + (q.type === 'code' ? '先独立写出你的实现或思路，再查看参考答案对照…' : '先写下提纲：结论 → 原理 → 项目例子 → 注意点…') + '">' + esc(dv) + '</textarea></div>';
    }
    // 错因 / 笔记：所有题型可用，持久化到 DB.notes，不随「重做本题」清空
    const nv = DB.notes[q.id] || '';
    const noteHtml = '<div class="note-box">' +
      '<div class="work-head"><span class="code-label">我的笔记 / 错因</span><span class="save-hint">' + (nv ? '已保存' : '自动保存') + '</span></div>' +
      '<textarea class="note-area" data-note="1" rows="2" spellcheck="false" placeholder="记下错因、易混点或面试补充…（自动保存）">' + esc(nv) + '</textarea></div>';

    return '<div class="q-card card fade-in">' +
      '<div class="q-head">' + modBadge(q.mod) + '<span class="badge">' + esc(q.topic) + '</span>' + typeBadge(q.type) + levelBadge(q.level) + '<span class="badge">' + esc(q.day || '') + '</span><span class="badge">' + esc(q.id) + '</span>' +
      '<span class="spacer"></span>' +
      '<button type="button" class="icon-btn' + (favOn ? ' fav-on' : '') + '" data-act="fav" title="收藏本题">★</button></div>' +
      '<p class="q-stem">' + esc(q.stem) + '</p>' + bodyHtml + draftHtml + actions + renderFeedback(q) + noteHtml + '</div>';
  }

  /* ============================================================
     渲染：题库训练
     ============================================================ */
  function renderPractice() {
    if (!S.session || S.session.source === 'filter') buildFilterSession();
    const sess = S.session;
    const f = S.filter;

    // 筛选栏（仅筛选模式）
    let filterHtml = '';
    if (sess.source === 'filter') {
      const modChips = ['全部'].concat(MODS).map(function (m) {
        return '<button type="button" class="fchip' + (f.mod === m ? ' on' : '') + '" data-act="chip" data-key="mod" data-val="' + esc(m) + '">' + esc(m === '全部' ? '全部' : MOD_LABEL[m]) + '</button>';
      }).join('');
      const topicOpts = f.mod === '全部'
        ? MODS.map(function (m) {
            return '<optgroup label="' + esc(MOD_LABEL[m]) + '">' + TOPICS_BY_MOD[m].map(function (t) { return '<option' + (f.topic === t ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</optgroup>';
          }).join('')
        : TOPICS_BY_MOD[f.mod].map(function (t) { return '<option' + (f.topic === t ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('');
      const sel = function (key, list) {
        return '<select class="fsel" data-filter="' + key + '">' + list.map(function (o) { return '<option' + (f[key] === o ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>';
      };
      filterHtml = '<div class="card filter-bar">' +
        '<div class="f-group"><span class="f-label">模块</span>' + modChips + '</div>' +
        '<div class="f-group"><span class="f-label">题型</span>' + sel('type', ['全部'].concat(Object.keys(TYPE_LABEL).map(function (t) { return TYPE_LABEL[t]; }))) + '</div>' +
        '<div class="f-group"><span class="f-label">难度</span>' + sel('level', ['全部'].concat(LEVELS)) + '</div>' +
        '<div class="f-group"><span class="f-label">状态</span>' + sel('status', ['全部', '未做', '做错', '做对', '收藏']) + '</div>' +
        '<div class="f-group"><span class="f-label">知识点</span><select class="fsel" data-filter="topic"><option' + (f.topic === '全部' ? ' selected' : '') + '>全部</option>' + topicOpts + '</select></div>' +
        '<input class="fsearch" data-filter="q" type="search" placeholder="搜索题干 / 选项关键词" value="' + esc(f.q) + '">' +
        '</div>';
    }

    // 非筛选会话的顶部条
    let sessBar = '';
    if (sess.source !== 'filter') {
      const backView = { day: 'plan', wrong: 'wrong', fav: 'fav', exam: 'exam' }[sess.source] || 'practice';
      let dayLinks = '';
      if (sess.source === 'day' && sess.day) {
        const dls = dayDocLinks(sess.day, true);
        if (dls) dayLinks = '<div class="sess-docs"><span class="sess-docs-k">今日配套资料</span>' + dls + '</div>';
      }
      sessBar = '<div class="card card-pad sess-bar">' +
        '<div class="sess-bar-row"><div><div style="font-weight:650">' + esc(sess.title) + '</div><div class="muted" style="font-size:12.5px">共 ' + sess.ids.length + ' 题 · 当前第 ' + (sess.ids.length ? sess.pos + 1 : 0) + ' 题</div></div>' +
        '<span style="flex:1"></span>' +
        '<button class="btn btn-sm" data-act="go" data-view="' + backView + '">返回列表</button></div>' + dayLinks +
        '</div>';
    }

    const total = sess.ids.length;
    let meta = '';
    if (total) {
      const q0 = QMAP.get(sess.ids[sess.pos]);
      const answeredInSess = sess.ids.filter(function (id) { return DB.rec[id]; }).length;
      meta = '<div class="practice-meta"><span>第 <b>' + (sess.pos + 1) + '</b> / <b>' + total + '</b> 题' + (q0 ? ' · <span class="badge ' + (MOD_CLS[q0.mod] || '') + '">' + esc(q0.topic) + '</span>' : '') + '</span>' +
        '<span>本组已练 <b>' + answeredInSess + '</b> / ' + total + ' · <button class="link-btn random-link" data-act="random">随机一题 ⟳</button></span></div>';
    }

    if (!total) {
      const isFilter = sess.source === 'filter';
      return '<div class="fade-in">' + filterHtml +
        emptyState('⌕', isFilter ? '没有符合筛选条件的题目' : '这里还没有题目',
          isFilter ? '换个关键词，或者把筛选条件放宽一些。' : '先去练几题，答案会自动收集到这里。',
          isFilter ? '<button class="btn btn-primary" data-act="clear-filter">清空筛选条件</button>' : '<button class="btn btn-primary" data-act="go" data-view="practice">去刷题</button>') +
        '</div>';
    }

    const q = QMAP.get(sess.ids[sess.pos]);
    if (!q) return '<div class="fade-in">' + filterHtml + emptyState('⚠', '题目数据异常', '未找到对应题目，请刷新页面重试。', '') + '</div>';

    return '<div class="fade-in">' + filterHtml + sessBar + meta + renderQuestionCard(q, 'practice') + '</div>';
  }

  /* ============================================================
     渲染：错题本 / 收藏夹
     ============================================================ */
  function renderList(kind) {
    const isWrong = kind === 'wrong';
    const ids = isWrong ? wrongIds() : Object.keys(DB.fav).filter(function (id) { return QMAP.has(id); });
    const title = isWrong ? '错题本' : '收藏夹';
    const sub = isWrong ? '做错和自评「还需巩固」的题自动进入这里；重做答对会自动移出，也可以点「移出」标记已复习（保留历史对错与统计）。' : '你标记了 ★ 的题目会收在这里，方便集中回看核心题。';

    let rows = '';
    ids.forEach(function (id) {
      const q = QMAP.get(id);
      let tail = '';
      let side = '';
      if (isWrong) {
        const r = DB.rec[id];
        tail = '<span class="badge b-red" title="上次作答时间">错 ' + esc(timeAgo(r.t || Date.now())) + '</span>';
        side = '<button type="button" class="btn btn-sm qrow-side" data-act="wrong-remove" data-id="' + esc(id) + '" title="标记已复习并移出错题本">✓ 移出</button>';
      } else {
        side = '<button type="button" class="icon-btn fav-on qrow-side-ico" data-act="fav" data-id="' + esc(id) + '" title="取消收藏">★</button>';
      }
      rows += '<div class="qrow-wrap">' +
        '<button type="button" class="qrow" data-act="open-q" data-src="' + (isWrong ? 'wrong' : 'fav') + '" data-id="' + esc(id) + '">' +
        '<span class="qrow-main"><span class="qrow-stem">' + esc(q.id) + ' · ' + esc(q.stem) + '</span>' +
        '<span class="qrow-tags">' + modBadge(q.mod) + '<span class="badge">' + esc(q.topic) + '</span>' + typeBadge(q.type) + levelBadge(q.level) + '</span></span>' + tail + '</button>' + side + '</div>';
    });

    let body;
    if (!ids.length) {
      body = isWrong
        ? emptyState('✓', '错题本空空如也', '目前没有需要复盘的错题。做错的题、口述题自评「还需巩固」的题都会自动收进来；也可以去「学习资料」按章节复习。', '<button class="btn btn-primary" data-act="go" data-view="practice">去刷题</button>')
        : emptyState('☆', '还没有收藏题目', '刷题时点击题目右上角的 ★，就能把关键题收进收藏夹，随时回看。', '<button class="btn btn-primary" data-act="go" data-view="practice">去刷题</button>');
    } else {
      const toolbar = '<div class="list-toolbar">' +
        '<span class="count-note">共<b>' + ids.length + '</b>题</span><span class="spacer"></span>' +
        (isWrong ? '<button class="btn btn-sm btn-primary" data-act="retry-all">全部重练</button><button class="btn btn-sm btn-danger" data-act="clear-wrong">清空错题本</button>' : '') +
        '</div>';
      body = toolbar + rows;
    }
    return '<div class="fade-in"><div class="section-title" style="margin-top:4px"><h2>' + title + '</h2><span class="hint">' + sub + '</span></div>' + body + '</div>';
  }

  /* ============================================================
     渲染：40 天计划
     ============================================================ */
  function renderPlan() {
    const doneDays = DAYS.filter(function (d) { return dayProgress(d).done >= d.ids.length && d.ids.length > 0; }).length;
    const curDay = DAYS.find(function (d) { return dayProgress(d).done < d.ids.length; }) || null;
    const phases = [
      { name: '阶段一 · Python 基础', range: ['D01', 'D24'], dot: '', desc: '环境 / 语法 / 数据结构 / 函数 / 文件 JSON / 异常 / 面向对象 / pytest' },
      { name: '阶段二 · Git 协作', range: ['D25', 'D30'], dot: 'red', desc: '提交与回退 / 分支 / merge / rebase / 冲突 / 远程协作 / 敏感文件保护' },
      { name: '阶段三 · HTTP / REST / API', range: ['D31', 'D40'], dot: 'blue', desc: '报文 / 方法与状态码 / REST 设计 / 认证缓存 CORS / requests 实战' }
    ];
    let html = '<div class="fade-in">' +
      '<div class="section-title" style="margin-top:4px"><h2>40 天学习计划</h2><span class="hint">每天 25 题 + 当天讲义与复习章节，按 D01 → D40 推进</span></div>' +
      '<div class="card plan-summary">' +
      '<span class="ps-item"><b>' + DAYS.length + '</b>天计划</span>' +
      '<span class="ps-item"><b>' + doneDays + '</b>天已完成</span>' +
      '<span class="ps-item"><b>' + overall().done + '</b>/ ' + QUESTIONS.length + ' 题已练</span>' +
      (curDay ? '<span class="ps-item">当前进度：<b class="accent">' + esc(curDay.day) + '</b></span>' : '<span class="ps-item"><b style="color:var(--green)">全部完成</b></span>') +
      '<span class="ps-spacer"></span>' +
      (DOCS.length ? '<button type="button" class="btn btn-sm" data-act="open-doc" data-doc="doc-00">12 月执行安排 · 每天 8 小时版 →</button>' : '') +
      '</div>';

    phases.forEach(function (ph) {
      const ds = DAYS.filter(function (d) { return d.day >= ph.range[0] && d.day <= ph.range[1]; });
      if (!ds.length) return;
      html += '<div class="phase-title"><span class="dot ' + ph.dot + '"></span>' + esc(ph.name) + '<span class="hint">' + esc(ds[0].day) + '–' + esc(ds[ds.length - 1].day) + ' · ' + esc(ph.desc) + '</span></div>';
      html += '<div class="plan-grid">' + ds.map(function (d) {
        const dp = dayProgress(d);
        const done = dp.total > 0 && dp.done >= dp.total;
        const isToday = curDay && curDay.day === d.day;
        const cls = 'day-card' + (done ? ' done' : '') + (isToday ? ' today' : '');
        const topicShort = d.topics.slice(0, 2).join(' / ') + (d.topics.length > 2 ? ' 等' : '');
        return '<div class="' + cls + '">' +
          '<button type="button" class="day-main" data-act="start-day" data-day="' + esc(d.day) + '">' +
          '<span class="dc-top"><span class="dc-day">' + esc(d.day) + (isToday ? ' · 当前' : '') + '</span><span class="dc-count">' + dp.done + ' / ' + dp.total + '</span></span>' +
          '<span class="dc-topic">' + esc(topicShort) + '</span>' +
          '<span class="dc-tags">' + modBadge(d.mod) + (done ? '<span class="badge b-green">已完成</span>' : '') + '</span>' +
          bar(dp.total ? dp.done * 100 / dp.total : 0, done ? 'green' : '') +
          '</button>' +
          '<div class="day-links">' + dayDocLinks(d.day, false) + '</div>' +
          '</div>';
      }).join('') + '</div>';
    });

    return html + '</div>';
  }

  /* ============================================================
     渲染：模拟考
     ============================================================ */
  function examPool(scope) {
    return QUESTIONS.filter(function (q) {
      return (scope === '综合' || q.mod === scope) && AUTO_TYPES.indexOf(q.type) >= 0;
    });
  }
  function renderExam() {
    const ex = S.exam;
    if (!ex || ex.phase === 'setup') {
      const cfg = S.examCfg;
      const pool = examPool(cfg.scope);
      const cnt = Math.min(cfg.count, pool.length);
      const chips = function (key, list, labelFn) {
        return list.map(function (v) {
          return '<button type="button" class="fchip' + (cfg[key] === v ? ' on' : '') + '" data-act="exam-cfg" data-key="' + key + '" data-val="' + esc(v) + '">' + esc(labelFn ? labelFn(v) : v) + '</button>';
        }).join('');
      };
      return '<div class="fade-in"><div class="section-title" style="margin-top:4px"><h2>模拟考</h2><span class="hint">从题库随机抽题、限时作答、交卷后自动判分，并写入学习记录</span></div>' +
        '<div class="card exam-setup">' +
        '<h2>组一套模拟卷</h2><p>模拟考只抽取可自动判分的客观题（单选 / 多选 / 判断 / 填空 / 代码阅读 / 场景分析）；交卷后立即出分，并给出错题清单。</p>' +
        '<div class="exam-opts">' +
        '<div class="exam-opt-row"><div class="k">考试范围</div><div class="f-group">' + chips('scope', ['综合', 'Python', 'Git', 'HTTP'], function (v) { return v === '综合' ? '综合（三科混合）' : MOD_LABEL[v]; }) + '</div></div>' +
        '<div class="exam-opt-row"><div class="k">题量</div><div class="f-group">' + chips('count', [10, 25, 50], function (v) { return v + ' 题'; }) + '</div></div>' +
        '<div class="exam-opt-row"><div class="k">限时</div><div class="f-group">' + chips('minutes', [10, 20, 30], function (v) { return v + ' 分钟'; }) + '</div></div>' +
        '</div>' +
        '<div class="muted" style="font-size:13px;margin-bottom:16px">当前配置：<b style="color:var(--text)">' + esc(cfg.scope === '综合' ? '综合' : MOD_LABEL[cfg.scope]) + '</b> · <b style="color:var(--text)">' + cnt + '</b> 题 · <b style="color:var(--text)">' + cfg.minutes + '</b> 分钟（题库内该范围可用客观题 ' + pool.length + ' 道）</div>' +
        '<button class="btn btn-primary" data-act="exam-start">开始考试 →</button>' +
        '</div>' +
        (DB.mock.length ? '<div class="section-title"><h2>历史成绩</h2></div>' + mockHistoryHtml() : '') +
        '</div>';
    }
    if (ex.phase === 'doing') {
      const q = QMAP.get(ex.ids[ex.pos]);
      const left = ex.endsAt - Date.now();
      const doneCnt = ex.ids.filter(function (id) { const d = ex.draft[id]; return d != null && d !== '' && !(Array.isArray(d) && d.length === 0); }).length;
      return '<div class="fade-in">' +
        '<div class="exam-head">' +
        '<span class="badge b-amber">模拟考 · ' + esc(ex.scope === '综合' ? '综合' : MOD_LABEL[ex.scope]) + '</span>' +
        '<span class="badge">第 ' + (ex.pos + 1) + ' / ' + ex.ids.length + ' 题</span>' +
        '<span class="badge">已作答 ' + doneCnt + '</span>' +
        '<span class="exam-timer' + (left < ex.minutes * 60000 * 0.2 ? ' warn' : '') + '" id="examTimer">' + fmtClock(left) + '</span>' +
        '</div>' +
        renderQuestionCard(q, 'exam') +
        '<div class="q-actions" style="margin-top:16px;padding:0 4px">' +
        '<button class="btn" data-act="exam-submit">交卷</button>' +
        '<span class="spacer"></span>' +
        '<span class="muted" style="font-size:12.5px">未作答的题目按错误计分，时间到会自动交卷</span>' +
        '</div></div>';
    }
    // done
    const res = ex.result;
    const wrongIds = res.wrongIds || [];
    let wrongHtml = '';
    if (wrongIds.length) {
      wrongHtml = '<div class="exam-review"><div class="section-title" style="margin-top:0"><h2>错题清单（' + wrongIds.length + ' 题）</h2><span class="hint">已自动写入错题本</span></div>' +
        wrongIds.map(function (id) {
          const q = QMAP.get(id);
          const rec = DB.rec[id] || {};
          return '<div class="rv bad"><div style="margin-bottom:4px"><b>' + esc(q.id) + '</b> · ' + esc(q.stem) + '</div>' +
            '<div class="muted" style="font-size:12.5px">你的答案：' + esc(AUTO_TYPES.indexOf(q.type) >= 0 ? userText(q, rec.a) : '（未作答）') + ' ｜ 正确答案：<b style="color:var(--green)">' + esc(correctText(q)) + '</b></div></div>';
        }).join('') + '</div>';
    }
    return '<div class="fade-in"><div class="card exam-result fade-in">' +
      '<div class="muted" style="font-size:12.5px;letter-spacing:1px">模拟考成绩 · ' + esc(res.scope === '综合' ? '综合' : MOD_LABEL[res.scope]) + ' · ' + esc(timeAgo(res.ts)) + '</div>' +
      '<div class="score"><b>' + res.correct + '</b><span>/ ' + res.total + ' 题正确 · 正确率 ' + Math.round(res.correct * 100 / Math.max(1, res.total)) + '%</span></div>' +
      '<div class="muted" style="font-size:13px;margin-top:6px">用时 ' + fmtClock(res.used) + ' ｜ 答对 ' + res.correct + ' 题 · 答错/未答 ' + (res.total - res.correct) + ' 题</div>' +
      '<div class="q-actions">' +
      (wrongIds.length ? '<button class="btn btn-primary" data-act="exam-review">逐题复盘错题 →</button>' : '') +
      '<button class="btn" data-act="exam-again">重新组卷</button>' +
      '<button class="btn btn-ghost" data-act="go" data-view="home">返回总览</button>' +
      '</div></div>' + wrongHtml + '</div>';
  }
  function mockHistoryHtml() {
    const list = DB.mock.slice().sort(function (a, b) { return b.ts - a.ts; }).slice(0, 6);
    if (!list.length) return '';
    return '<div class="card panel" style="margin-top:16px"><h3>历史成绩</h3><table class="tbl"><thead><tr><th>时间</th><th>范围</th><th class="num">得分</th><th class="num">正确率</th><th class="num">用时</th></tr></thead><tbody>' +
      list.map(function (m) {
        return '<tr><td>' + esc(new Date(m.ts).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })) + '</td><td>' + esc(m.scope === '综合' ? '综合' : MOD_LABEL[m.scope] || m.scope) + '</td>' +
          '<td class="num">' + m.correct + '/' + m.total + '</td><td class="num">' + Math.round(m.correct * 100 / Math.max(1, m.total)) + '%</td><td class="num">' + fmtClock(m.used) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  /* ============================================================
     渲染：统计
     ============================================================ */
  function renderStats() {
    const st = overall();
    const totalQ = QUESTIONS.length;
    // 题型表现
    const typeRows = Object.keys(TYPE_LABEL).map(function (t) {
      const qs = QUESTIONS.filter(function (q) { return q.type === t; });
      let done = 0, correct = 0;
      qs.forEach(function (q) { const r = DB.rec[q.id]; if (r) { done++; if (r.s === 'c') correct++; } });
      return '<tr><td>' + esc(TYPE_LABEL[t]) + '</td><td class="num">' + qs.length + '</td><td class="num">' + done + '</td><td class="num">' + correct + '</td><td class="num">' + fmtPct(correct, done) + '</td></tr>';
    }).join('');
    // 薄弱知识点
    const topicAgg = {};
    QUESTIONS.forEach(function (q) {
      const r = DB.rec[q.id]; if (!r) return;
      const key = q.mod + '|' + q.topic;
      if (!topicAgg[key]) topicAgg[key] = { mod: q.mod, topic: q.topic, done: 0, correct: 0 };
      topicAgg[key].done++; if (r.s === 'c') topicAgg[key].correct++;
    });
    const weak = Object.keys(topicAgg).map(function (k) { return topicAgg[k]; })
      .sort(function (a, b) { return (a.correct / a.done) - (b.correct / b.done) || b.done - a.done; })
      .slice(0, 10);
    const weakHtml = weak.length
      ? weak.map(function (t) {
          const p = t.correct * 100 / t.done;
          return '<div class="kv-row"><span class="k" title="' + esc(t.topic) + '">' + esc(t.topic) + '</span>' + bar(p, p < 60 ? '' : p < 85 ? 'blue' : 'green') + '<span class="v">' + t.correct + '/' + t.done + ' · ' + Math.round(p) + '%</span></div>';
        }).join('')
      : '<p class="panel-note">还没有练习记录，先去刷几题再来看看薄弱点。</p>';
    const modPanels = MODS.map(function (m) {
      const ms = modStats(m);
      return '<div class="panel card"><h3>' + esc(MOD_LABEL[m]) + ' <span class="sub">· 已练 ' + ms.done + '/' + ms.total + ' · 正确率 ' + fmtPct(ms.correct, ms.done) + '</span></h3>' +
        bar(ms.total ? ms.done * 100 / ms.total : 0, m === 'Python' ? '' : m === 'Git' ? 'green' : 'blue') +
        '<div class="bar-meta" style="margin-top:8px"><span>完成度 ' + fmtPct(ms.done, ms.total) + '</span><span>题量 ' + ms.total + '</span></div></div>';
    }).join('');
    const mockBest = DB.mock.length ? Math.max.apply(null, DB.mock.map(function (m) { return Math.round(m.correct * 100 / Math.max(1, m.total)); })) + '%' : '—';
    const allTut = tutIds();
    const tutDoneN = allTut.filter(function (id) { return tutState().done[id]; }).length;
    const tutRevN = allTut.filter(function (id) { return tutState().review[id]; }).length;
    return '<div class="fade-in">' +
      '<div class="section-title" style="margin-top:4px"><h2>数据统计</h2><span class="hint">所有进度保存在本机浏览器，不上传任何数据</span></div>' +
      '<div class="grid g4">' +
      '<div class="card stat v-blue"><span class="k">已练题目</span><span class="v">' + st.done + '<small>/ ' + totalQ + '</small></span><span class="s">完成度 ' + fmtPct(st.done, totalQ) + '</span></div>' +
      '<div class="card stat v-green"><span class="k">整体正确率</span><span class="v">' + (st.acc == null ? '—' : Math.round(st.acc * 100) + '<small>%</small>') + '</span><span class="s">已判分 ' + st.graded + ' 题</span></div>' +
      '<div class="card stat v-red"><span class="k">错题本在列</span><span class="v">' + st.wrongBook + '<small>题</small></span><span class="s">历史答错 ' + st.wrong + ' 题 · 收藏 ' + Object.keys(DB.fav).length + ' 题</span></div>' +
      '<div class="card stat v-amber"><span class="k">模考次数 / 最佳</span><span class="v">' + DB.mock.length + '<small>次</small></span><span class="s">最佳正确率 ' + mockBest + '</span></div>' +
      '</div>' +
      '<div class="stats-grid" style="margin-top:16px">' +
      '<div style="display:flex;flex-direction:column;gap:16px">' + modPanels + '</div>' +
      '<div class="card panel"><h3>题型表现</h3><table class="tbl"><thead><tr><th>题型</th><th class="num">题量</th><th class="num">已练</th><th class="num">正确</th><th class="num">正确率</th></tr></thead><tbody>' + typeRows + '</tbody></table></div>' +
      '</div>' +
      '<div class="card panel" style="margin-top:16px"><h3>薄弱知识点 TOP 10 <span class="sub">· 按正确率从低到高，优先复盘</span></h3>' + weakHtml + '</div>' +
      '<div class="card panel tut-stat-card"><h3>教程章节进度 <span class="sub">· 学习资料 → 章节树 · 必背 / 练习 / 面试 / 追问 / 默写</span></h3>' +
      '<div class="tut-stat-row"><span>已学完 <b>' + tutDoneN + '</b> / ' + allTut.length + ' 章</span><span>复习清单 <b>' + tutRevN + '</b> 章</span>' +
      '<div class="tut-stat-bar">' + bar(allTut.length ? tutDoneN * 100 / allTut.length : 0) + '</div>' +
      '<button type="button" class="btn btn-sm" data-act="go" data-view="tutorial">打开学习资料 →</button></div></div>' +
      '<div class="section-title"><h2>数据与备份</h2><span class="hint">学习记录只保存在本机浏览器；换设备或清缓存前请先导出备份（JSON v2）</span></div>' +
      '<div class="card panel backup-panel">' +
      '<div class="backup-col"><h3>导出学习进度</h3><p class="panel-note">导出含作答记录、错题本状态、收藏、模考成绩、编程草稿与笔记的 JSON 文件，带版本号与导出时间。</p>' +
      '<button type="button" class="btn btn-primary" data-act="export-data">导出备份 JSON</button></div>' +
      '<div class="backup-col"><h3>导入备份</h3><p class="panel-note">导入前先做字段与类型白名单校验，校验通过并确认后才覆盖当前进度；旧版备份（只有 rec / fav / mock）同样可导入。</p>' +
      '<button type="button" class="btn" data-act="import-open">选择备份文件…</button></div>' +
      '<div class="backup-col"><h3>重置全部进度</h3><p class="panel-note">清空全部作答记录、错题本、收藏、模考成绩、草稿与笔记，无法撤销。建议先导出备份。</p>' +
      '<button type="button" class="btn btn-danger" data-act="reset-progress">重置学习进度</button></div>' +
      '</div>' +
      '</div>';
  }

  /* ============================================================
     渲染：学习资料（docs/*.md 编译产物）
     ============================================================ */
  function docById(id) { return DOCS.find(function (d) { return d.id === id; }) || null; }
  function docRefs(day) {
    const m = DAY_DOCS[day];
    if (!m) return [];
    const out = [];
    [['l', '讲义'], ['r', '复习']].forEach(function (pair) {
      (m[pair[0]] || []).forEach(function (ref) {
        const p = ref.split('#');
        const text = DOC_TOC[ref] || '';
        if (text && docById(p[0])) out.push({ doc: p[0], anchor: p[1] || '', kind: pair[1], text: text });
      });
    });
    return out;
  }
  // full=false：天卡片上的紧凑入口（讲义 / 复习各一个）；full=true：带章节名的完整入口
  function dayDocLinks(day, full) {
    let refs = docRefs(day);
    if (!refs.length) return '';
    if (!full) refs = refs.filter(function (r, i) { return refs.findIndex(function (x) { return x.kind === r.kind; }) === i; });
    return refs.map(function (r) {
      return '<button type="button" class="doc-link' + (full ? ' doc-link-full' : '') + '" data-act="open-doc" data-doc="' + esc(r.doc) + '" data-anchor="' + esc(r.anchor) + '" title="' + esc(r.kind + '：' + r.text) + '">' +
        (full ? esc(r.kind) + ' · ' + esc(r.text) + ' →' : esc(r.kind)) + '</button>';
    }).join('');
  }
  function renderDocs() {
    if (!DOCS.length) {
      return emptyState('▤', '学习文档尚未生成', '在项目目录运行 <code>python scripts/build_docs.py</code> 生成 data/docs.js 后再刷新页面。', '');
    }
    let doc = docById(S.docId) || DOCS[0];
    S.docId = doc.id;
    const listHtml = DOCS.map(function (d) {
      const on = d.id === doc.id;
      return '<button type="button" class="doc-item' + (on ? ' on' : '') + '" data-act="open-doc" data-doc="' + d.id + '">' +
        '<span class="doc-no">' + esc(d.no) + '</span>' +
        '<span class="doc-item-main"><span class="doc-item-title">' + esc(String(d.title).replace(/（.*?）/g, '')) + '</span>' +
        '<span class="doc-item-meta">' + esc(d.kind + (d.mod ? ' · ' + d.mod : ' · 全程')) + '</span></span></button>';
    }).join('');
    const tocHtml = doc.toc.map(function (t) {
      return '<button type="button" class="doc-toc-item lv-' + t.level + '" data-act="doc-jump" data-anchor="' + esc(t.id) + '">' + esc(t.text) + '</button>';
    }).join('');
    const sibling = doc.mod ? DOCS.find(function (d) { return d.mod === doc.mod && d.id !== doc.id; }) : null;
    const actions = [];
    actions.push('<button type="button" class="btn" data-act="go" data-view="tutorial">← 返回章节学习</button>');
    if (doc.mod) actions.push('<button type="button" class="btn btn-primary" data-act="doc-practice" data-mod="' + esc(doc.mod) + '">去刷 ' + esc(MOD_LABEL[doc.mod] || doc.mod) + ' 题 →</button>');
    if (sibling) actions.push('<button type="button" class="btn" data-act="open-doc" data-doc="' + sibling.id + '">' + (sibling.kind === '复习文档' ? '配套复习文档 →' : '配套学习文档 →') + '</button>');
    if (doc.id === 'doc-00') actions.push('<button type="button" class="btn" data-act="go" data-view="plan">回到 40 天刷题计划 →</button>');
    const actionsHtml = actions.join('');
    return '<div class="fade-in docs-view">' +
      '<aside class="docs-side"><div class="docs-side-head"><div class="code-label">LIBRARY / 学习资料</div><h2>12 月学习文档包</h2><p>先读《执行安排》，再按「学习文档 → 刷题 → 复习文档」循环；40 天计划里每一天的卡片都挂着当天的讲义与复习章节。</p></div>' + listHtml + '</aside>' +
      '<article class="docs-main card">' +
      '<header class="doc-head">' +
      '<div class="doc-tags"><span class="badge b-amber">' + esc(doc.kind) + '</span>' + (doc.mod ? modBadge(doc.mod) : '<span class="badge">全程计划</span>') + '<span class="badge">DOC ' + esc(doc.no) + '</span></div>' +
      '<h1 class="doc-title">' + esc(doc.title) + '</h1>' +
      '<div class="doc-meta">' + esc(doc.meta) + '</div>' +
      (actionsHtml ? '<div class="doc-actions">' + actionsHtml + '</div>' : '') +
      '</header>' +
      '<div class="doc-content">' + doc.html + '</div>' +
      '<footer class="doc-foot"><span class="doc-foot-note">来源：docs/ 目录 · 12 月学习文档修订包（与 PDF/Word 同源 Markdown 编译）</span>' +
      (actionsHtml ? '<div class="doc-actions">' + actionsHtml + '</div>' : '') + '</footer>' +
      '</article>' +
      (tocHtml ? '<aside class="doc-toc"><div class="code-label">ON THIS PAGE / 目录</div><nav class="doc-toc-nav">' + tocHtml + '</nav></aside>' : '') +
      '</div>';
  }
  function openDoc(docId, anchor) {
    if (!DOCS.length) { toast('尚未生成学习文档，请先运行 scripts/build_docs.py'); return; }
    S.docId = docId && docById(docId) ? docId : (S.docId || DOCS[0].id);
    S.view = 'docs';
    stopExamTimer();
    closeSidebar();
    render();
    window.scrollTo(0, 0);
    if (anchor) {
      const el = document.getElementById(anchor);
      if (el) el.scrollIntoView({ block: 'start' });
    }
  }
  function jumpDocAnchor(anchor) {
    const el = document.getElementById(anchor);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ============================================================
     渲染：学习资料（教程章节树 + 章节正文 + 今日面试题）
     ============================================================ */
  function tutTodayKey() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function tutDailyPick() {
    const pool = [];
    tutIds().forEach(function (id) {
      const c = TUT_CH[id];
      (c.interviews || []).forEach(function (iv) { pool.push({ id: id, ch: c, iv: iv }); });
    });
    const key = 'tut-' + tutTodayKey();
    let seed = 2166136261;
    for (let i = 0; i < key.length; i++) { seed ^= key.charCodeAt(i); seed = Math.imul(seed, 16777619) >>> 0; }
    const arr = pool.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const j = seed % (i + 1);
      const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    return arr.slice(0, Math.min(3, arr.length));
  }
  function tutTreeHtml() {
    const st = tutState();
    let html = '';
    (TUT.modules || []).forEach(function (m) {
      const stagesHtml = (m.stages || []).map(function (stg) {
        const doneN = stg.chapterIds.filter(function (id) { return st.done[id]; }).length;
        const chHtml = stg.chapterIds.map(function (id) {
          const c = TUT_CH[id];
          if (!c) return '';
          const on = !S.tutDaily && S.tutId === id;
          const done = !!st.done[id], rev = !!st.review[id];
          return '<button type="button" class="tut-ch' + (on ? ' on' : '') + (done ? ' done' : '') + '" data-act="tut-open" data-id="' + esc(id) + '" data-search="' + esc(c.search || c.title) + '" title="' + esc(c.title) + '">' +
            '<span class="tut-ch-ico" aria-hidden="true">' + (done ? '✓' : '·') + '</span>' +
            '<span class="tut-ch-txt">' + esc(c.title) + '</span>' +
            (rev ? '<span class="tut-ch-rev" title="在复习清单中">↻</span>' : '') +
            '<span class="sr-only">' + (done ? '已学完' : '未学完') + (rev ? '，在复习清单' : '') + '</span></button>';
        }).join('');
        return '<div class="tut-stage" data-stage="' + esc(stg.id) + '">' +
          '<button type="button" class="tut-stage-head" data-act="tut-stage-toggle" aria-expanded="true"><span class="tut-stage-arrow" aria-hidden="true">▾</span><span class="tut-stage-name">' + esc(stg.title) + '</span><span class="tut-stage-count">' + doneN + '/' + stg.chapterIds.length + '</span></button>' +
          '<div class="tut-stage-list">' + chHtml + '</div></div>';
      }).join('');
      html += '<div class="tut-group"><div class="tut-group-title"><span class="mono">' + esc(m.id.toUpperCase()) + '</span> ' + esc(m.label) + '</div>' + stagesHtml + '</div>';
    });
    return html;
  }
  function renderTutSidebar(ids) {
    const st = tutState();
    const doneN = ids.filter(function (id) { return st.done[id]; }).length;
    const reviewIds = ids.filter(function (id) { return st.review[id]; });
    let legacy = '';
    if (DOCS.length) {
      legacy = '<div class="tut-group tut-legacy"><div class="tut-group-title"><span class="mono">DOCS</span> 12 月文档包（原有资料）</div>' +
        DOCS.map(function (d) {
          return '<button type="button" class="tut-doc-link" data-act="open-doc" data-doc="' + esc(d.id) + '" title="' + esc(d.title) + '"><span class="mono">' + esc(d.no) + '</span> ' + esc(String(d.title).replace(/（.*?）/g, '')) + '</button>';
        }).join('') + '</div>';
    }
    let reviewBox = '';
    if (reviewIds.length) {
      reviewBox = '<div class="tut-review-box"><div class="tut-group-title"><span class="mono">REVIEW</span> 复习清单 · ' + reviewIds.length + '</div>' +
        reviewIds.map(function (id) {
          const c = TUT_CH[id];
          return '<button type="button" class="tut-review-item' + (!S.tutDaily && S.tutId === id ? ' on' : '') + '" data-act="tut-open" data-id="' + esc(id) + '">↻ ' + esc(c.title) + '</button>';
        }).join('') + '</div>';
    }
    const stageTotal = (TUT.modules || []).reduce(function (n, m) { return n + (m.stages ? m.stages.length : 0); }, 0);
    return '<aside class="tut-side" id="tutSide" aria-label="章节目录">' +
      '<div class="tut-side-head"><div class="code-label">TUTORIAL / 学习资料</div><h2>Python 后端与 Agent 学习路线</h2>' +
      '<div class="tut-search-wrap"><span aria-hidden="true">⌕</span><input type="search" class="tut-search" data-tut-search placeholder="搜索章节 / 知识点…" autocomplete="off" aria-label="搜索章节"></div>' +
      '<div class="tut-prog"><div class="tut-prog-meta"><span>已完成 <b>' + doneN + '</b> / ' + ids.length + ' 章</span><span>待复习 <b>' + reviewIds.length + '</b></span></div>' + bar(ids.length ? doneN * 100 / ids.length : 0) + '</div>' +
      '<button type="button" class="tut-daily-btn' + (S.tutDaily ? ' on' : '') + '" data-act="tut-daily">▤ 今日面试题 <span>每日 3 道 · 带完整答案</span></button>' +
      '</div>' +
      '<nav class="tut-tree" aria-label="章节树">' + tutTreeHtml() + '<p class="tut-search-empty" id="tutSearchEmpty" hidden>没有匹配的章节，换个关键词试试。</p>' + reviewBox + legacy + '</nav>' +
      '<div class="tut-side-foot"><span>共 <b>' + stageTotal + '</b> 个阶段 · <b>' + ids.length + '</b> 篇章节</span><span>持续更新</span></div>' +
      '</aside>';
  }
  function tutPager(prev, next) {
    const prevHtml = prev
      ? '<button type="button" class="tut-pg prev" data-act="tut-prev"><span>← 上一章</span><b>' + esc(prev.title) + '</b></button>'
      : '<button type="button" class="tut-pg prev" data-act="tut-prev" disabled><span>← 上一章</span><b>已经是第一章</b></button>';
    const nextHtml = next
      ? '<button type="button" class="tut-pg next" data-act="tut-next"><span>下一章 →</span><b>' + esc(next.title) + '</b></button>'
      : '<button type="button" class="tut-pg next" data-act="tut-next" disabled><span>下一章 →</span><b>已经是最后一章</b></button>';
    return '<div class="tut-pager">' + prevHtml + nextHtml + '</div>';
  }
  function qaPart(label, body) {
    return '<div class="qa-part"><div class="qa-label">' + label + '</div>' + body + '</div>';
  }
  function renderTutChapter(c) {
    const ids = tutIds();
    const idx = ids.indexOf(c.id);
    const prev = idx > 0 ? TUT_CH[ids[idx - 1]] : null;
    const next = idx >= 0 && idx < ids.length - 1 ? TUT_CH[ids[idx + 1]] : null;
    const st = tutState();
    const done = !!st.done[c.id], rev = !!st.review[c.id];
    const secNo = ['一', '二', '三', '四', '五', '六', '七'];
    const sec = function (n, title, inner, extraCls) {
      return '<section class="tut-sec' + (extraCls ? ' ' + extraCls : '') + '" id="' + esc(c.id) + '-s' + n + '">' +
        '<h2 class="tut-h2"><span class="tut-num">' + secNo[n - 1] + '</span>' + title + '</h2>' + inner + '</section>';
    };

    let exHtml = '';
    (c.exercises || []).forEach(function (ex) {
      exHtml += '<div class="qa-item"><h3 class="qa-title">' + esc(ex.title) + '</h3>' +
        '<div class="qa-q">' + ex.questionHtml + '</div>' +
        '<details class="qa-ans"><summary><span>查看标准答案与详细解析</span></summary><div class="qa-ans-body">' +
        qaPart('标准答案', ex.answerHtml) + qaPart('详细解析', ex.analysisHtml) + qaPart('考察知识点', ex.pointHtml) + qaPart('常见错误', ex.mistakeHtml) +
        '</div></details></div>';
    });

    let ivHtml = '';
    (c.interviews || []).forEach(function (iv) {
      const fus = (iv.followups || []).map(function (q) { return '<li>' + esc(q) + '</li>'; }).join('');
      ivHtml += '<div class="qa-item"><h3 class="qa-title">' + esc(iv.title) + '</h3>' +
        '<details class="qa-ans"><summary><span>想好后展开：标准答案 · 关键词 · 考察目的 · 常见错误 · 追问</span></summary><div class="qa-ans-body">' +
        qaPart('标准答案', iv.answerHtml) + qaPart('回答关键词', iv.keywordsHtml) + qaPart('考察目的', iv.intentHtml) + qaPart('常见错误', iv.mistakeHtml) +
        '<div class="qa-part"><div class="qa-label">进一步追问</div><ul class="qa-follow">' + fus + '</ul></div>' +
        '</div></details></div>';
    });

    let fuHtml = '';
    (c.followups || []).forEach(function (fu) {
      fuHtml += '<div class="qa-item qa-sub"><h3 class="qa-title">' + esc(fu.title) + '</h3>' +
        '<details class="qa-ans"><summary><span>查看追问答案</span></summary><div class="qa-ans-body">' +
        qaPart('标准答案', fu.answerHtml) + (fu.pointHtml ? qaPart('考察点', fu.pointHtml) : '') +
        '</div></details></div>';
    });

    let dcHtml = '';
    (c.dictations || []).forEach(function (dc) {
      dcHtml += '<div class="qa-item qa-dict"><h3 class="qa-title">' + esc(dc.title) + '</h3>' +
        '<div class="qa-q">' + dc.promptHtml + '</div>' +
        '<details class="qa-ans"><summary><span>写完后再展开：参考答案 · 验收标准</span></summary><div class="qa-ans-body">' +
        qaPart('参考答案', dc.answerHtml) + qaPart('验收标准', dc.criteriaHtml) + qaPart('常见遗漏', dc.omissionsHtml) +
        '</div></details></div>';
    });

    const tocHtml = (c.toc || []).map(function (t) {
      return '<button type="button" class="tut-toc-item" data-act="tut-jump" data-anchor="' + esc(t.id) + '">' + esc(t.text) + '</button>';
    }).join('');

    const metaLine = '预计 ' + c.minutes + ' 分钟 · 约 ' + Math.round(c.words / 100) * 100 + ' 字 · ' +
      (c.exercises || []).length + ' 道练习 · ' + (c.interviews || []).length + ' 道面试题 · ' + (c.followups || []).length + ' 条追问 · ' + (c.dictations || []).length + ' 题默写';

    return '<article class="tut-article" data-ch="' + esc(c.id) + '">' +
      '<header class="tut-head">' +
      '<div class="tut-crumb">' + esc(c.modLabel) + ' / ' + esc(c.stageTitle) + '</div>' +
      '<h1 class="tut-title">' + esc(c.title) + '</h1>' +
      '<p class="tut-summary">' + esc(c.summary) + '</p>' +
      '<div class="tut-meta">' + esc(metaLine) + '</div>' +
      '<div class="tut-actions">' +
      '<button type="button" class="btn ' + (done ? 'btn-done' : 'btn-primary') + '" data-act="tut-done" data-id="' + esc(c.id) + '">' + (done ? '✓ 已学完（点击取消）' : '✓ 标记本章已学完') + '</button>' +
      '<button type="button" class="btn ' + (rev ? 'btn-review-on' : 'btn-ghost') + '" data-act="tut-review" data-id="' + esc(c.id) + '">' + (rev ? '↻ 已在复习清单（点击移出）' : '↻ 加入复习清单') + '</button>' +
      (c.keywords && c.keywords.length ? '<div class="tut-kws">' + c.keywords.map(function (k) { return '<span class="tut-kw">' + esc(k) + '</span>'; }).join('') + '</div>' : '') +
      '</div></header>' +

      sec(1, '知识点讲解', '<div class="doc-content tut-rich">' + c.knowledgeHtml + '</div>') +
      sec(2, '必背知识', '<p class="tut-sec-note">这一部分是可以直接背诵的完整表述，建议先读熟再进入代码示例。</p><div class="doc-content tut-rich tut-must">' + c.mustHtml + '</div>', 'tut-sec-must') +
      sec(3, '完整代码示例', '<p class="tut-sec-note">完整可运行示例，含逐行中文注释、预期输出、执行流程与常见错误；代码块右上角可一键复制。</p><div class="doc-content tut-rich">' + c.codeHtml + '</div>') +
      sec(4, '本章练习', '<p class="tut-sec-note">先独立作答，再点开「查看标准答案与详细解析」；每道题都给出了标准答案、解析、考察知识点与常见错误。</p>' + exHtml) +
      sec(5, '本章面试题', '<p class="tut-sec-note">先自己用 30–60 秒口述完整答案，再展开核对标准答案、回答关键词、考察目的、常见错误与追问。</p>' + ivHtml) +
      sec(6, '面试追问', '<p class="tut-sec-note">面试官通常沿着一个知识点连续追问；每一条追问都配有完整标准答案与考察点。</p>' + fuHtml) +
      sec(7, '闭卷默写', '<p class="tut-sec-note">先盖住答案，在纸上或编辑器里闭卷写出；写完再展开对照「参考答案 → 验收标准 → 常见遗漏」。</p>' + dcHtml) +

      '<footer class="tut-foot">' +
      '<div class="tut-foot-actions"><button type="button" class="btn ' + (done ? 'btn-done' : 'btn-primary') + '" data-act="tut-done" data-id="' + esc(c.id) + '">' + (done ? '✓ 已学完（点击取消）' : '✓ 标记本章已学完') + '</button>' +
      '<button type="button" class="btn ' + (rev ? 'btn-review-on' : 'btn-ghost') + '" data-act="tut-review" data-id="' + esc(c.id) + '">' + (rev ? '↻ 已在复习清单（点击移出）' : '↻ 加入复习清单') + '</button></div>' +
      tutPager(prev, next) +
      '<div class="tut-foot-note">来源：docs/tutorial/ · 教程内容为原创编写并配套 Inventory_Manager_test 库存项目场景 · 答案默认折叠，先作答再看</div>' +
      '</footer></article>';
  }
  function renderTutToc(c) {
    if (!c) {
      return '<aside class="tut-toc"><div class="code-label">TODAY / 今日安排</div><p class="tut-toc-note">每天从全部章节的面试题库中按日期稳定抽 3 道（同一天刷新不变）。先看问题口述 30–60 秒，再展开对照标准答案、关键词与追问。</p></aside>';
    }
    const items = (c.toc || []).map(function (t) {
      return '<button type="button" class="tut-toc-item" data-act="tut-jump" data-anchor="' + esc(t.id) + '">' + esc(t.text) + '</button>';
    }).join('');
    return '<aside class="tut-toc"><div class="code-label">ON THIS PAGE / 本章目录</div><nav class="tut-toc-nav">' + items + '</nav>' +
      '<p class="tut-toc-tip">提示：答案默认折叠，先作答再展开；右上角「标记已学完 / 加入复习清单」会保存在本机浏览器。</p></aside>';
  }
  function renderTutDaily() {
    const picks = tutDailyPick();
    let html = '<article class="tut-article tut-daily"><header class="tut-head"><div class="tut-crumb">每日面试题 · ' + esc(tutTodayKey()) + '</div><h1 class="tut-title">今日 3 道面试题</h1><p class="tut-summary">先看问题，自己用 30–60 秒口述完整答案，再展开对照「标准答案 / 回答关键词 / 考察目的 / 常见错误 / 追问」。</p><div class="tut-meta">按日期稳定抽题，同一天刷新不变 · 全部来自教程章节面试题库</div></header>';
    if (!picks.length) html += '<p class="qa-empty">当前没有可用的面试题数据。</p>';
    picks.forEach(function (p, i) {
      const iv = p.iv;
      const fus = (iv.followups || []).map(function (q) { return '<li>' + esc(q) + '</li>'; }).join('');
      html += '<div class="qa-item tut-today-q"><div class="tut-today-no">QUESTION ' + (i + 1) + ' / ' + picks.length + '</div>' +
        '<h3 class="qa-title">' + esc(iv.title) + '</h3>' +
        '<div class="tut-today-src">来自章节：<button type="button" class="link-btn" data-act="tut-open" data-id="' + esc(p.id) + '">' + esc(p.ch.title) + ' →</button></div>' +
        '<details class="qa-ans"><summary><span>想好后展开：标准答案 · 关键词 · 考察目的 · 常见错误 · 追问</span></summary><div class="qa-ans-body">' +
        qaPart('标准答案', iv.answerHtml) + qaPart('回答关键词', iv.keywordsHtml) + qaPart('考察目的', iv.intentHtml) + qaPart('常见错误', iv.mistakeHtml) +
        '<div class="qa-part"><div class="qa-label">进一步追问</div><ul class="qa-follow">' + fus + '</ul></div>' +
        '</div></details></div>';
    });
    html += '<footer class="tut-foot"><div class="tut-foot-note">每天 2–3 道面试题 · 完整答案 + 追问 · 先口述再看答案</div></footer></article>';
    return html;
  }
  function renderTutorial() {
    const ids = tutIds();
    if (!ids.length) {
      return emptyState('▤', '教程章节尚未生成', '请在项目目录运行 <code>python scripts/build_tutorial.py</code> 生成 data/tutorial.js 后再刷新页面。', '');
    }
    const st = tutState();
    if (!S.tutId || !TUT_CH[S.tutId]) S.tutId = (st.last && TUT_CH[st.last]) ? st.last : ids[0];
    if (!S.tutDaily && st.last !== S.tutId) { st.last = S.tutId; save(); }
    const c = TUT_CH[S.tutId];
    return '<div class="tut-view fade-in">' +
      '<button type="button" class="tut-menu-btn" data-act="tut-nav-open"><span aria-hidden="true">☰</span> 章节目录</button>' +
      '<div class="tut-scrim" id="tutScrim" data-act="tut-nav-close"></div>' +
      renderTutSidebar(ids) +
      '<div class="tut-main">' + (S.tutDaily ? renderTutDaily() : renderTutChapter(c)) + '</div>' +
      renderTutToc(S.tutDaily ? null : c) +
      '</div>';
  }
  function openTut(id) {
    if (!TUT_CH[id]) return;
    S.tutId = id; S.tutDaily = false;
    const st = tutState();
    st.last = id;
    save();
    closeTutNav();
    render();
    window.scrollTo(0, 0);
  }
  function stepTut(delta) {
    const ids = tutIds();
    const idx = ids.indexOf(S.tutId);
    const j = idx + delta;
    if (j >= 0 && j < ids.length) openTut(ids[j]);
  }
  function openTutNav() {
    const side = document.getElementById('tutSide'), sc = document.getElementById('tutScrim');
    if (side) side.classList.add('open');
    if (sc) sc.classList.add('show');
  }
  function closeTutNav() {
    const side = document.getElementById('tutSide'), sc = document.getElementById('tutScrim');
    if (side) side.classList.remove('open');
    if (sc) sc.classList.remove('show');
  }
  function filterTutTree(q) {
    const side = document.getElementById('tutSide');
    if (!side) return;
    const kw = String(q || '').trim().toLowerCase();
    let any = false;
    side.querySelectorAll('.tut-stage').forEach(function (st) {
      let shown = 0;
      st.querySelectorAll('.tut-ch').forEach(function (btn) {
        const hit = !kw || (btn.getAttribute('data-search') || '').indexOf(kw) >= 0;
        btn.hidden = !hit;
        if (hit) shown++;
      });
      st.hidden = shown === 0;
      if (kw) st.classList.remove('collapsed');
      if (shown) any = true;
    });
    const empty = document.getElementById('tutSearchEmpty');
    if (empty) empty.hidden = any || !kw;
  }
  function fallbackCopy(text, done) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      if (ok) done(); else toast('复制失败，请手动选择代码复制');
    } catch (e) { toast('复制失败，请手动选择代码复制'); }
  }
  function copyCodeToClipboard(text, btn) {
    const done = function () {
      if (!btn) return;
      const old = btn.getAttribute('data-old') || btn.textContent;
      btn.setAttribute('data-old', old);
      btn.textContent = '已复制 ✓'; btn.classList.add('copied');
      setTimeout(function () { btn.textContent = old; btn.classList.remove('copied'); }, 1500);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text, done); });
    } else { fallbackCopy(text, done); }
  }

  /* ============================================================
     渲染：今日学习任务与主动推进系统（data/plan.js）
     ============================================================ */
  const COACH_STATE_LABEL = { todo: '未开始', doing: '学习中', done: '已完成', failed: '未通过，需要补强' };
  const COACH_GAP_LABEL = { 0: '当天复习', 1: '1 天后', 3: '3 天后', 7: '7 天后', 14: '14 天后', 30: '30 天后' };

  function coachAnswerBlock(a) {
    const body = coachAnswerHtml(a);
    if (!body) return '';
    return '<details class="qa-ans coach-ans"><summary><span>' + esc(a.label || '查看标准答案') + '</span></summary>' +
      '<div class="qa-ans-body coach-rich">' + body + '</div></details>';
  }
  function coachCheckHtml(t) {
    const st = coachState();
    const ck = st.checks[t.id] || {};
    return '<div class="coach-checks">' + t.checks.map(function (c) {
      const on = !!ck[c.id];
      return '<button type="button" class="coach-check' + (on ? ' on' : '') + '" data-act="coach-check" data-task="' + esc(t.id) + '" data-check="' + esc(c.id) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
        '<span class="coach-box" aria-hidden="true">' + (on ? '✓' : '') + '</span><span>' + esc(c.label) + '</span></button>';
    }).join('') + '</div>';
  }
  function coachQuizHtml(t) {
    if (!t.quiz) return '';
    const st = coachState();
    const picked = st.quizzes[t.id] || '';
    const ok = picked === t.quiz.answer;
    let h = '<div class="coach-quiz"><div class="coach-quiz-q">' + esc(t.quiz.q) + '</div><div class="coach-quiz-opts">';
    t.quiz.options.forEach(function (o, i) {
      const v = letterOf(i);
      const cls = 'coach-quiz-opt' + (picked === v ? (ok ? ' right' : ' wrong') : '');
      h += '<button type="button" class="' + cls + '" data-act="coach-quiz" data-task="' + esc(t.id) + '" data-val="' + v + '"><b>' + v + '</b><span>' + esc(o) + '</span></button>';
    });
    h += '</div>';
    if (picked && !ok) h += '<p class="coach-quiz-tip bad">答错了：' + esc(t.quiz.explain) + ' 系统已把本题标记为「未通过，需要补强」并安排补强任务。</p>';
    else if (picked && ok) h += '<p class="coach-quiz-tip ok">✓ 回答正确。' + esc(t.quiz.explain) + '</p>';
    else h += '<p class="coach-quiz-tip">检测题答对才算通过本题（答错自动进入补强）。</p>';
    return h + '</div>';
  }
  function coachRemediationHtml(t) {
    const u = PLAN_UNITS[t.unitId] || PLAN_UNITS[t.reviewFor];
    const r = u && u.remediation;
    if (!r) return '';
    return '<div class="coach-remedy"><div class="coach-remedy-h">↻ 系统安排的补强任务（未通过检测后自动出现）</div>' +
      '<ol class="coach-remedy-list"><li><b>补充讲解：</b>' + esc(r.review) + '</li>' +
      '<li><b>追加练习：</b>' + esc(r.drill) + '</li>' +
      '<li><b>重新检测：</b>' + esc(r.check) + '</li></ol>' +
      '<button type="button" class="btn btn-sm" data-act="coach-retry" data-task="' + esc(t.id) + '">已补强，重新检测 →</button></div>';
  }
  function coachTaskCard(t, focus) {
    const st = coachState();
    const state = coachTaskState(t);
    const can = coachCanComplete(t);
    const pct = coachTaskProgress(t);
    const gap = t.kind === 'review' ? (COACH_GAP_LABEL[t.interval] || '专项复习') : '';
    const badge = '<span class="coach-state s-' + state + '">' + COACH_STATE_LABEL[state] + '</span>';
    let h = '<article class="coach-task' + (focus ? ' focus' : '') + (state === 'done' ? ' is-done' : '') + (state === 'failed' ? ' is-failed' : '') + '" id="task-' + esc(t.id) + '">' +
      '<div class="coach-task-head"><span class="coach-task-no">任务 ' + t.no + '</span>' + badge +
      (gap ? '<span class="coach-gap">' + esc(gap) + '</span>' : '') +
      '<span class="coach-task-slot">' + esc(t.slot) + ' · ' + t.minutes + ' 分钟</span></div>' +
      '<h3 class="coach-task-title">' + esc(t.title) + '</h3>' +
      '<p class="coach-task-detail">' + esc(t.detail) + '</p>';
    if (t.points && t.points.length) {
      h += '<div class="coach-task-points"><div class="coach-mini-label">必须掌握 / 复习内容</div><ul>' +
        t.points.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>';
    }
    if (t.criteria && t.criteria.length) {
      h += '<div class="coach-task-crit"><div class="coach-mini-label">完成标准</div><ul>' +
        t.criteria.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>';
    }
    h += '<div class="coach-prog"><span>验收进度 ' + pct + '%</span>' + bar(pct) + '</div>';
    h += coachCheckHtml(t);
    if (t.quiz) h += coachQuizHtml(t);
    if (t.answers && t.answers.length) {
      h += '<div class="coach-ans-wrap"><div class="coach-mini-label">标准答案 / 解析（先独立作答再展开）</div>' +
        t.answers.map(coachAnswerBlock).join('') + '</div>';
    }
    if (state === 'failed') h += coachRemediationHtml(t);
    h += '<div class="coach-task-foot">';
    if (state === 'done') {
      h += '<button type="button" class="btn btn-sm" data-act="coach-undone" data-task="' + esc(t.id) + '">↺ 取消完成标记</button>' +
        '<span class="coach-foot-note">✓ 本任务已通过验收</span>';
    } else if (can) {
      h += '<button type="button" class="btn btn-primary btn-sm" data-act="coach-done" data-task="' + esc(t.id) + '">完成并进入下一项 →</button>';
    } else {
      h += '<button type="button" class="btn btn-sm" disabled>完成并进入下一项 →</button>' +
        '<span class="coach-foot-note">需逐项勾选验收条件' + (t.quiz ? '并答对检测题' : '') + '，不能只点完成按钮</span>';
    }
    h += '</div></article>';
    return h;
  }
  function coachTodayCard() {
    const d = coachDay(coachDayIndex());
    if (!d) return '';
    const stats = coachDayStats(d);
    const nk = (d.new_knowledge || []).map(function (id) { return PLAN_TASKS[id]; }).filter(Boolean);
    const pj = (d.project_tasks || []).map(function (id) { return PLAN_TASKS[id]; }).filter(Boolean);
    const rv = (d.review_tasks || []).map(function (id) { return PLAN_TASKS[id]; }).filter(Boolean);
    const ivQ = (d.interview_questions || []).map(function (i) { return (PLAN_IV[i] || {}).q; }).filter(Boolean);
    const kps = nk.length && nk[0].points ? nk[0].points : (d.objectives || []);
    const list = function (arr, n) {
      return '<ul class="coach-home-list">' + (arr.length ? arr.slice(0, n).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') : '<li>今日无此类任务</li>') + '</ul>';
    };
    return '<section class="coach-home">' +
      '<div class="coach-home-head"><div><div class="code-label">TODAY / 今日学习任务 · 系统已安排</div>' +
      '<div class="coach-home-day">第 <b>' + d.no + '</b> 天 <span>' + esc(d.date) + ' ' + esc(d.weekday) + ' · ' + esc(d.phaseName) + '</span></div>' +
      '<h2>' + esc(d.title) + '</h2><p class="coach-home-obj">' + esc((d.objectives || []).join(' · ')) + '</p></div>' +
      '<div class="coach-home-side"><div class="coach-prog-big"><span>今日完成进度</span><b>' + stats.pct + '<small>%</small></b></div>' + bar(stats.pct) +
      '<div class="coach-hero-meta"><span>已完成 <b>' + stats.done + '</b> / ' + stats.total + '</span><span>未通过 <b>' + stats.failed + '</b></span></div>' +
      '<button type="button" class="btn btn-primary coach-start" data-act="coach-start">' + (stats.done > 0 ? '继续今日学习 →' : '开始今日学习 →') + '</button>' +
      '<button type="button" class="btn" data-act="coach-report">查看今日学习报告</button></div></div>' +
      '<div class="coach-home-grid">' +
      '<div><div class="coach-mini-label">今天必须学完的知识点</div>' + list(kps, 4) + '</div>' +
      '<div><div class="coach-mini-label">今天必须完成的项目任务</div>' + (pj.length ? list([pj[0].detail], 1) : list([], 1)) +
      '<p class="coach-home-note">配套题库 ' + esc((pj[0] && pj[0].bankDay) || '综合') + '</p></div>' +
      '<div><div class="coach-mini-label">今天必须复习的内容 · ' + rv.length + ' 项</div>' + list(rv.map(function (t) { return t.title; }), 4) + '</div>' +
      '<div><div class="coach-mini-label">今天必须背诵的面试题 · ' + ivQ.length + ' 道</div>' + list(ivQ, 3) + '</div>' +
      '</div>' +
      '<div class="coach-home-assess"><div class="coach-mini-label">今日验收标准（全部达标才算完成）</div><ul>' +
      (d.assessment || []).slice(0, 5).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' +
      '</section>';
  }

  function coachReportHtml(d) {
    const st = coachState();
    const stats = coachDayStats(d);
    const doneT = [], failedT = [], reviewDone = [], reviewFailed = [];
    (d.tasks || []).forEach(function (id) {
      const t = PLAN_TASKS[id];
      if (!t) return;
      if (st.done[id]) { doneT.push(t); if (t.kind === 'review') reviewDone.push(t); }
      else if (st.failed[id]) { failedT.push(t); if (t.kind === 'review') reviewFailed.push(t); }
    });
    const kp = [];
    (d.new_knowledge || []).forEach(function (id) {
      const t = PLAN_TASKS[id];
      if (t) (t.points || []).forEach(function (x) { kp.push(x); });
    });
    const ivQ = (d.interview_questions || []).map(function (i) { return (PLAN_IV[i] || {}).q; }).filter(Boolean);
    const nd = coachDay(S.coachDay + 1);
    let h = '<section class="coach-report" id="coachReport"><div class="coach-report-h"><span class="code-label">DAILY REPORT / 每日学习报告</span><h2>' + esc(d.date) + ' 今日学习报告</h2></div>';
    h += '<div class="coach-report-grid">';
    h += '<div class="coach-rep-col"><h3>今日完成情况</h3>' +
      '<p>完成任务 <b>' + stats.done + ' / ' + stats.total + '</b>（' + stats.pct + '%），未通过 <b>' + stats.failed + '</b> 项。</p>' +
      '<p><b>学习了哪些知识点：</b></p><ul>' + (kp.length ? kp.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') : '<li>今日无新知识任务（周检测 / 冲刺日）</li>') + '</ul>' +
      '<p><b>完成了哪些代码练习：</b></p><ul>' + (d.practice || []).map(function (id) { const t = PLAN_TASKS[id]; return t ? '<li>' + esc(t.title) + (st.done[id] ? ' ✓' : '（未完成）') + '</li>' : ''; }).join('') + '</ul>' +
      '<p><b>已掌握：</b>' + (doneT.length ? doneT.map(function (t) { return esc(t.title); }).join('、') : '暂无') + '</p>' +
      '<p><b>仍然薄弱（已自动安排补强）：</b>' + (failedT.length ? failedT.map(function (t) { return esc(t.title); }).join('、') : '无') + '</p>' +
      '<p><b>面试题能够独立回答：</b>' + (ivQ.length ? ivQ.join('；') : '—') + '</p>' +
      '<p><b>复习任务：</b>通过 ' + reviewDone.length + ' 项，未通过 ' + reviewFailed.length + ' 项' + (reviewFailed.length ? '（已安排补强，不视为已掌握）' : '') + '</p></div>';
    h += '<div class="coach-rep-col"><h3>明日安排（系统已制定）</h3>';
    if (!nd) {
      h += '<p>今天是计划最后一天。明天起进入 2027-03 投递与面试阶段：按简历项目口述稿与高频追问继续复习。</p>';
    } else {
      h += '<p class="coach-rep-day">' + esc(nd.day) + ' · ' + esc(nd.date) + ' · ' + esc(nd.title) + '</p>';
      h += '<p><b>明天学哪些知识点：</b></p><ul>' + (nd.objectives || []).map(function (x) { return '<li>' + esc(x); }).join('') + '</ul>';
      const nk = (nd.new_knowledge || []).map(function (id) { return PLAN_TASKS[id]; }).filter(Boolean);
      if (nk.length && nk[0].points) h += '<p><b>具体知识点：</b>' + nk[0].points.map(esc).join('；') + '</p>';
      const pj = (nd.project_tasks || []).map(function (id) { return PLAN_TASKS[id]; }).filter(Boolean);
      if (pj.length) h += '<p><b>明天完成哪些项目代码：</b>' + esc(pj[0].title) + ' —— ' + esc(pj[0].detail) + '</p>';
      const nq = (nd.interview_questions || []).map(function (i) { return (PLAN_IV[i] || {}).q; }).filter(Boolean);
      h += '<p><b>明天背诵哪些面试题：</b>' + (nq.length ? nq.join('；') : '—') + '</p>';
      h += '<p><b>明天复习什么：</b>' + (nd.review_tasks || []).length + ' 项间隔复习任务（当天 / 1 / 3 / 7 / 14 / 30 天由系统自动调度）</p>';
      h += '<p><b>明天的验收标准：</b></p><ul>' + (nd.assessment || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
      h += '<button type="button" class="btn btn-sm" data-act="coach-day-next">查看明天任务 →</button>';
    }
    h += '</div></div></section>';
    return h;
  }
  function renderCoach() {
    const d = coachDay(S.coachDay);
    if (!d) return emptyState('▦', '学习计划尚未生成', '请在项目目录运行 <code>python scripts/build_plan.py</code> 生成 data/plan.js 后再刷新页面。', '');
    const st = coachState();
    const stats = coachDayStats(d);
    const overdue = coachOverdueTasks(S.coachDay);
    const allDone = stats.done >= stats.total && stats.total > 0;

    // 顶部：第几天 / 主题 / 目标 / 进度 / 开始按钮
    let h = '<div class="coach-view fade-in">';
    h += '<section class="coach-hero">' +
      '<div class="coach-hero-l"><div class="code-label">DAY ' + String(d.no).padStart(2, '0') + ' / ' + esc(d.phaseName) + '</div>' +
      '<div class="coach-dayline">第 <b>' + d.no + '</b> 天 <span>· ' + esc(d.date) + ' ' + esc(d.weekday) + '</span></div>' +
      '<h1>' + esc(d.title) + '</h1>' +
      '<ul class="coach-obj">' + (d.objectives || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
      '<div class="coach-actions">' +
      '<button type="button" class="btn btn-primary coach-start" data-act="coach-start">' + (stats.done > 0 ? '继续今日学习 →' : '开始今日学习 →') + '</button>' +
      '<button type="button" class="btn" data-act="coach-report">查看今日学习报告</button></div></div>' +
      '<div class="coach-hero-r"><div class="coach-prog-big"><span>今日完成进度</span><b>' + stats.pct + '<small>%</small></b></div>' +
      bar(stats.pct) +
      '<div class="coach-hero-meta"><span>已完成 <b>' + stats.done + '</b> / ' + stats.total + ' 项</span><span>未通过 <b>' + stats.failed + '</b> 项</span></div>' +
      '<div class="coach-sched">' + (PLAN.schedule || []).map(function (x) {
        return '<div class="coach-sched-row' + (x.kind === 'review' ? ' rev' : '') + '"><span>' + esc(x.time) + '</span><b>' + esc(x.label) + '</b><span>' + x.hours + 'h</span></div>';
      }).join('') + '</div>' +
      '<div class="coach-duration-note">' + esc((PLAN.meta || {}).durationNote || '') + '</div>' +
      '</div></section>';

    // 今日必须完成什么
    const nk = (d.new_knowledge || []).map(function (id) { return PLAN_TASKS[id]; }).filter(Boolean);
    const pj = (d.project_tasks || []).map(function (id) { return PLAN_TASKS[id]; }).filter(Boolean);
    const rv = (d.review_tasks || []).map(function (id) { return PLAN_TASKS[id]; }).filter(Boolean);
    const ivQ = (d.interview_questions || []).map(function (i) { return (PLAN_IV[i] || {}).q; }).filter(Boolean);
    h += '<div class="section-title"><h2>今日学习任务</h2><span class="hint">由系统制定：今天学什么 / 练什么 / 复习什么 / 背什么 / 怎样算完成</span></div>';
    h += '<div class="coach-brief">';
    h += '<article class="coach-brief-card"><div class="code-label">01 / NEW KNOWLEDGE</div><h3>今天必须学完的知识点</h3><ul>' +
      (nk.length && nk[0].points ? nk[0].points.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') : (d.objectives || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('')) + '</ul></article>';
    h += '<article class="coach-brief-card"><div class="code-label">02 / PROJECT</div><h3>今天必须完成的项目任务</h3>' +
      (pj.length ? '<p>' + esc(pj[0].detail) + '</p><p class="coach-brief-crit">完成标准：' + esc((pj[0].criteria || []).join('；')) + '</p>' : '<p>今日无项目任务</p>') +
      '<p class="coach-brief-crit">配套题库：' + esc((pj[0] && pj[0].bankDay) || '综合') + '</p></article>';
    h += '<article class="coach-brief-card"><div class="code-label">03 / REVIEW · 2 小时</div><h3>今天必须复习的内容（' + rv.length + ' 项）</h3><ul>' +
      (rv.length ? rv.slice(0, 6).map(function (t) { return '<li>' + esc(t.title) + '</li>'; }).join('') : '<li>今日无间隔复习任务</li>') +
      (rv.length > 6 ? '<li>另有 ' + (rv.length - 6) + ' 项，见下方专项复习时段</li>' : '') + '</ul>' +
      '<p class="coach-brief-crit">复习通过标准：闭卷复述知识点、默写代码、口述面试题与追问、错题重做全对。</p></article>';
    h += '<article class="coach-brief-card"><div class="code-label">04 / INTERVIEW</div><h3>今天必须背诵的面试题（' + ivQ.length + ' 道）</h3><ul>' +
      (ivQ.length ? ivQ.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') : '<li>今日无面试题</li>') + '</ul>' +
      '<p class="coach-brief-crit">完整标准答案、关键词、通俗解释、项目示例、追问及答案、评分标准见下方任务卡。</p></article>';
    h += '</div>';
    h += '<div class="coach-rules"><div><div class="code-label">TODAY / 今日验收标准</div><ol>' +
      (d.assessment || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol></div>' +
      '<div><div class="code-label">COMPLETION / 完成条件</div><ol>' +
      (d.completion_rules || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol></div></div>';

    // 落后顺延（系统重排）
    if (overdue.length) {
      h += '<div class="coach-overdue"><div class="coach-overdue-h">⚑ 系统检测到有 ' + overdue.length + ' 项历史任务未完成，已自动顺延到今天（无需自己调整计划）</div><ul>' +
        overdue.map(function (o) { return '<li><span class="mono">' + esc(o.from.day) + '</span> ' + esc(o.task.title) +
          '<button type="button" class="btn btn-sm" data-act="coach-jump" data-task="' + esc(o.task.id) + '">去完成 →</button></li>'; }).join('') + '</ul></div>';
    }

    // 任务时间轴
    (PLAN.schedule || []).forEach(function (slot) {
      const ts = (d.tasks || []).map(function (id) { return PLAN_TASKS[id]; }).filter(function (t) { return t && t.slotKey === slot.key; });
      if (!ts.length) return;
      h += '<section class="coach-slot' + (slot.kind === 'review' ? ' rev' : '') + '"><div class="coach-slot-head">' +
        '<span class="coach-slot-time">' + esc(slot.time) + '</span><h2>' + esc(slot.label) + '</h2>' +
        '<span class="coach-slot-meta">' + slot.hours + ' 小时 · ' + ts.length + ' 项任务</span></div>' +
        '<div class="coach-slot-body">' + ts.map(function (t) { return coachTaskCard(t, S.coachFocus === t.id); }).join('') + '</div></section>';
    });

    // 报告
    if (S.coachReport || allDone) h += coachReportHtml(d);

    // 底部导航
    h += '<div class="coach-foot"><button type="button" class="btn btn-sm" data-act="coach-day-prev"' + (S.coachDay <= 0 ? ' disabled' : '') + '>← 前一天</button>' +
      '<span class="coach-foot-center">第 ' + d.no + ' / ' + PLAN_DAYS.length + ' 天 · 截止 ' + esc((PLAN.meta || {}).deadline || '') + ' · ' + esc((PLAN.meta || {}).interviewStart || '') + ' 开始投递</span>' +
      '<button type="button" class="btn btn-sm" data-act="coach-day-next"' + (S.coachDay >= PLAN_DAYS.length - 1 ? ' disabled' : '') + '>后一天 →</button>' +
      '<button type="button" class="btn btn-sm" data-act="coach-start-today">把开始日期设为今天</button></div>';
    h += '</div>';
    return h;
  }
  function coachNextTask(d) {
    const st = coachState();
    for (let i = 0; i < (d.tasks || []).length; i++) {
      const t = PLAN_TASKS[d.tasks[i]];
      if (t && !st.done[t.id]) return t;
    }
    return null;
  }
  function coachFocusTask(tid) {
    S.coachFocus = tid;
    render();
    const el = document.getElementById('task-' + tid);
    if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  /* ============================================================
     主渲染
     ============================================================ */
  function render() {
    const view = document.getElementById('view');
    if (!view) return;
    let html;
    switch (S.view) {
      case 'home': html = renderHome(); break;
      case 'coach': html = renderCoach(); break;
      case 'practice': html = renderPractice(); break;
      case 'tutorial': html = renderTutorial(); break;
      case 'docs': html = renderDocs(); break;
      case 'wrong': html = renderList('wrong'); break;
      case 'fav': html = renderList('fav'); break;
      case 'plan': html = renderPlan(); break;
      case 'exam': html = renderExam(); break;
      case 'stats': html = renderStats(); break;
      default: html = renderHome();
    }
    view.innerHTML = html;
    refreshSidebar();
  }

  function go(view) {
    if (view !== 'exam' && S.exam && S.exam.phase === 'doing') {
      // 离开考试页不销毁考试，但计时器继续；这里保持简单：保留状态即可
    }
    S.view = view;
    if (view === 'practice') {
      if (!S.session || S.session.source !== 'filter') buildFilterSession();
    }
    if (view === 'exam' && S.exam && S.exam.phase === 'doing') { startExamTimer(); }
    else if (view !== 'exam') { stopExamTimer(); }
    if (view !== 'exam' && view !== 'practice') { /* 保持 session 不变 */ }
    closeSidebar();
    render();
    window.scrollTo(0, 0);
  }

  /* ============================================================
     练习交互
     ============================================================ */
  function pickOption(q, val) {
    if (S.view === 'exam' && S.exam) {
      if (q.type === 'multi') {
        const arr = Array.isArray(S.exam.draft[q.id]) ? S.exam.draft[q.id].slice() : [];
        const i = arr.indexOf(val);
        if (i >= 0) arr.splice(i, 1); else arr.push(val);
        arr.sort();
        S.exam.draft[q.id] = arr;
      } else {
        S.exam.draft[q.id] = val;
      }
      render();
      return;
    }
    if (isRevealed(q)) return;
    if (q.type === 'multi') {
      const arr = Array.isArray(S.draft[q.id]) ? S.draft[q.id].slice() : [];
      const i = arr.indexOf(val);
      if (i >= 0) arr.splice(i, 1); else arr.push(val);
      arr.sort();
      S.draft[q.id] = arr;
    } else {
      S.draft[q.id] = val;
    }
    render();
  }

  function submitPractice() {
    const q = currentQ();
    if (!q) return;
    if (AUTO_TYPES.indexOf(q.type) < 0) { toast('本题为参考/自评题，请先查看参考答案'); return; }
    if (isRevealed(q)) { nextQuestion(1); return; }
    const ua = S.draft[q.id];
    if (q.type === 'blank') {
      if (!Array.isArray(ua) || ua.length < q.answer.length || ua.some(function (x) { return x == null || String(x).trim() === ''; })) { toast('请把所有空都填上'); return; }
    } else if (q.type === 'multi') {
      if (!Array.isArray(ua) || ua.length === 0) { toast('请至少选择一个选项'); return; }
    } else if (!ua) {
      toast('请先选择答案'); return;
    }
    const ok = isCorrect(q, ua);
    const prev = DB.rec[q.id];
    DB.rec[q.id] = { s: ok ? 'c' : 'w', a: Array.isArray(ua) ? ua.slice() : ua, t: Date.now(), inWrong: !ok };
    S.revealed[q.id] = true;
    save();
    render();
    if (ok) toast('回答正确 ✓');
    else toast(prev && prev.s === 'w' ? '还是不对，看看解析吧' : '回答错误，已收入错题本');
  }

  function revealCurrent() {
    const q = currentQ();
    if (!q) return;
    S.revealed[q.id] = true;
    render();
  }

  function selfAssess(ok) {
    const q = currentQ();
    if (!q) return;
    DB.rec[q.id] = { s: ok ? 'c' : 'w', t: Date.now(), inWrong: !ok };
    S.revealed[q.id] = true;
    save(); render();
    toast(ok ? '已标记为掌握 ✓' : '已加入错题本，稍后复盘');
  }

  function nextQuestion(delta) {
    if (!S.session || !S.session.ids.length) return;
    const np = S.session.pos + delta;
    if (np < 0) { toast('已经是第一题'); return; }
    if (np >= S.session.ids.length) { toast('已经是本组最后一题'); return; }
    S.session.pos = np;
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function redoCurrent() {
    const q = currentQ();
    if (!q) return;
    delete DB.rec[q.id];
    delete S.revealed[q.id];
    delete S.draft[q.id];
    save(); render();
  }

  function randomQuestion() {
    if (!S.session || !S.session.ids.length) return;
    if (S.session.ids.length === 1) return;
    let i = S.session.pos;
    let guard = 0;
    while (i === S.session.pos && guard++ < 30) i = Math.floor(Math.random() * S.session.ids.length);
    S.session.pos = i;
    render();
    window.scrollTo(0, 0);
  }

  function openFromList(ids, id, source, title) {
    if (!ids.length) return;
    S.session = { source: source, ids: ids.slice(), pos: Math.max(0, ids.indexOf(id)), title: title };
    S.view = 'practice';
    render();
    window.scrollTo(0, 0);
  }

  function startDay(day) {
    const d = DAYS.find(function (x) { return x.day === day; });
    if (!d) { toast('该天暂无题目'); return; }
    S.session = { source: 'day', ids: d.ids.slice(), pos: 0, title: d.day + ' · ' + d.topics.join(' / '), day: d.day };
    S.view = 'practice';
    render();
    window.scrollTo(0, 0);
  }

  /* ============================================================
     模拟考交互
     ============================================================ */
  function stopExamTimer() { if (examTimer) { clearInterval(examTimer); examTimer = null; } }
  function startExamTimer() {
    stopExamTimer();
    examTimer = setInterval(function () {
      if (!S.exam || S.exam.phase !== 'doing') { stopExamTimer(); return; }
      const el = document.getElementById('examTimer');
      const left = S.exam.endsAt - Date.now();
      if (el) {
        el.textContent = fmtClock(left);
        el.classList.toggle('warn', left < S.exam.minutes * 60000 * 0.2);
      }
      if (left <= 0) {
        toast('考试时间到，自动交卷');
        submitExam(true);
      }
    }, 500);
  }

  function startExam() {
    const cfg = S.examCfg;
    const pool = shuffle(examPool(cfg.scope));
    const n = Math.min(cfg.count, pool.length);
    if (!n) { toast('该范围暂无可用题目'); return; }
    const ids = pool.slice(0, n).map(function (q) { return q.id; });
    S.exam = {
      phase: 'doing', ids: ids, pos: 0, draft: {}, scope: cfg.scope, minutes: cfg.minutes,
      startedAt: Date.now(), endsAt: Date.now() + cfg.minutes * 60000
    };
    S.view = 'exam';
    startExamTimer();
    render();
    window.scrollTo(0, 0);
  }

  function submitExam(auto) {
    const ex = S.exam;
    if (!ex || ex.phase !== 'doing') return;
    stopExamTimer();
    let correct = 0;
    const wrongIds = [];
    ex.ids.forEach(function (id) {
      const q = QMAP.get(id);
      const ua = ex.draft[id];
      const ok = isCorrect(q, ua);
      DB.rec[id] = { s: ok ? 'c' : 'w', a: Array.isArray(ua) ? ua.slice() : (ua == null ? '' : ua), t: Date.now(), inWrong: !ok };
      if (ok) correct++; else wrongIds.push(id);
    });
    const used = Math.min(ex.minutes * 60000, Date.now() - ex.startedAt);
    ex.phase = 'done';
    ex.result = { correct: correct, total: ex.ids.length, wrongIds: wrongIds, used: used, ts: Date.now(), scope: ex.scope };
    DB.mock.push({ ts: Date.now(), scope: ex.scope, correct: correct, total: ex.ids.length, used: used });
    if (DB.mock.length > 30) DB.mock = DB.mock.slice(-30);
    save();
    render();
    window.scrollTo(0, 0);
  }

  function examNav(delta) {
    const ex = S.exam;
    if (!ex || ex.phase !== 'doing') return;
    const np = ex.pos + delta;
    if (np < 0 || np >= ex.ids.length) { toast(np < 0 ? '已经是第一题' : '已经是最后一题'); return; }
    ex.pos = np;
    render();
    window.scrollTo(0, 0);
  }

  /* ============================================================
     事件
     ============================================================ */
  /* ---------------- 页面内确认弹层（替代原生 confirm / alert） ---------------- */
  function ensureModal() {
    if (document.getElementById('modalLayer')) return;
    const layer = document.createElement('div');
    layer.className = 'modal-layer';
    layer.id = 'modalLayer';
    layer.hidden = true;
    layer.innerHTML = '<div class="modal-box" role="dialog" aria-modal="true" aria-labelledby="modalTitle">' +
      '<div class="modal-kicker">CONFIRM · 请确认</div>' +
      '<h3 class="modal-title" id="modalTitle"></h3>' +
      '<p class="modal-msg" id="modalMsg"></p>' +
      '<div class="modal-actions"><button type="button" class="btn" id="modalCancel">取消</button><button type="button" class="btn btn-primary" id="modalOk">确定</button></div>' +
      '</div>';
    document.body.appendChild(layer);
    layer.addEventListener('click', function (e) { if (e.target === layer) closeModal(false); });
    document.getElementById('modalCancel').addEventListener('click', function () { closeModal(false); });
    document.getElementById('modalOk').addEventListener('click', function () { closeModal(true); });
  }
  function closeModal(result) {
    const layer = document.getElementById('modalLayer');
    if (!layer || layer.hidden) return;
    layer.hidden = true;
    modalOpen = false;
    const r = modalResolver;
    modalResolver = null;
    if (r) r(result);
  }
  function askModal(opts) {
    ensureModal();
    return new Promise(function (resolve) {
      const layer = document.getElementById('modalLayer');
      document.getElementById('modalTitle').textContent = opts.title || '请确认';
      document.getElementById('modalMsg').textContent = opts.message || '';
      const ok = document.getElementById('modalOk');
      const cancel = document.getElementById('modalCancel');
      ok.textContent = opts.okText || '确定';
      cancel.textContent = opts.cancelText || '取消';
      cancel.style.display = opts.alert ? 'none' : '';
      ok.className = 'btn ' + (opts.danger ? 'btn-danger-solid' : 'btn-primary');
      layer.hidden = false;
      modalOpen = true;
      modalResolver = resolve;
      // 危险操作默认聚焦「取消」，避免误按回车直接确认；普通确认默认聚焦「确定」
      (opts.danger || !opts.alert ? cancel : ok).focus();
    });
  }
  function askConfirm(opts) { return askModal(Object.assign({}, opts, { alert: false })); }
  function askAlert(opts) { return askModal(Object.assign({}, opts, { alert: true, okText: opts.okText || '知道了' })); }

  /* ---------------- 导出 / 导入（JSON v2） ---------------- */
  function pad2(n) { return String(n).padStart(2, '0'); }
  function exportData() {
    const now = new Date();
    const payload = {
      version: 2,
      app: 'python-quiz-room',
      exportedAt: now.toISOString(),
      data: { rec: DB.rec, fav: DB.fav, mock: DB.mock, codeDrafts: DB.codeDrafts, notes: DB.notes, tutorial: DB.tutorial, coach: DB.coach }
    };
    const name = 'python-quiz-room-backup-' + now.getFullYear() + pad2(now.getMonth() + 1) + pad2(now.getDate()) + '-' + pad2(now.getHours()) + pad2(now.getMinutes()) + '.json';
    try {
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = name; a.style.display = 'none';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
      toast('已导出备份：' + name);
    } catch (e) { toast('导出失败：' + e.message); }
  }
  // 校验并清洗备份数据：字段白名单 + 类型校验；未知题目、未知字段一律丢弃
  function sanitizeImport(obj) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { error: '文件内容不是一个 JSON 对象。' };
    const keys = ['rec', 'fav', 'mock', 'codeDrafts', 'notes', 'tutorial', 'coach'];
    let src = obj;
    if (obj.data && typeof obj.data === 'object' && !Array.isArray(obj.data) && keys.some(function (k) { return k in obj.data; })) src = obj.data;
    if (!keys.some(function (k) { return k in src; })) return { error: '缺少 rec / fav / mock / codeDrafts / notes / tutorial / coach 字段，这不是本项目的备份文件。' };
    const out = { rec: {}, fav: {}, mock: [], codeDrafts: {}, notes: {}, tutorial: { last: '', done: {}, review: {} }, coach: { startDate: '', checks: {}, quizzes: {}, done: {}, failed: {} } };
    let skipped = 0;
    let tutProvided = false;
    if (src.rec && typeof src.rec === 'object' && !Array.isArray(src.rec)) {
      Object.keys(src.rec).forEach(function (id) {
        if (!QMAP.has(id)) { skipped++; return; }
        const r = src.rec[id];
        if (!r || typeof r !== 'object' || (r.s !== 'c' && r.s !== 'w')) { skipped++; return; }
        const item = { s: r.s, t: (typeof r.t === 'number' && isFinite(r.t) && r.t > 0) ? r.t : Date.now() };
        if (typeof r.a === 'string') item.a = r.a;
        else if (Array.isArray(r.a) && r.a.length <= 8 && r.a.every(function (x) { return typeof x === 'string'; })) item.a = r.a.slice(0, 8);
        else item.a = '';
        item.inWrong = typeof r.inWrong === 'boolean' ? r.inWrong : (r.s === 'w');
        out.rec[id] = item;
      });
    }
    if (src.fav && typeof src.fav === 'object' && !Array.isArray(src.fav)) {
      Object.keys(src.fav).forEach(function (id) { if (QMAP.has(id) && src.fav[id]) out.fav[id] = 1; });
    }
    if (Array.isArray(src.mock)) {
      src.mock.slice(-30).forEach(function (m) {
        if (!m || typeof m !== 'object') return;
        if (typeof m.correct !== 'number' || typeof m.total !== 'number' || !isFinite(m.correct) || !isFinite(m.total) || m.total <= 0) return;
        const total = Math.round(m.total);
        out.mock.push({
          ts: (typeof m.ts === 'number' && isFinite(m.ts) && m.ts > 0) ? m.ts : Date.now(),
          scope: typeof m.scope === 'string' ? m.scope.slice(0, 20) : '综合',
          correct: Math.max(0, Math.min(total, Math.round(m.correct))),
          total: total,
          used: (typeof m.used === 'number' && isFinite(m.used) && m.used >= 0) ? m.used : 0
        });
      });
    }
    if (src.codeDrafts && typeof src.codeDrafts === 'object' && !Array.isArray(src.codeDrafts)) {
      Object.keys(src.codeDrafts).forEach(function (id) {
        if (QMAP.has(id) && typeof src.codeDrafts[id] === 'string' && src.codeDrafts[id].trim()) out.codeDrafts[id] = src.codeDrafts[id].slice(0, 20000);
      });
    }
    if (src.notes && typeof src.notes === 'object' && !Array.isArray(src.notes)) {
      Object.keys(src.notes).forEach(function (id) {
        if (QMAP.has(id) && typeof src.notes[id] === 'string' && src.notes[id].trim()) out.notes[id] = src.notes[id].slice(0, 4000);
      });
    }
    // 教程章节进度（v2 追加字段，旧备份没有该字段时保留当前教程进度）
    if (src.tutorial && typeof src.tutorial === 'object' && !Array.isArray(src.tutorial)) {
      tutProvided = true;
      const t = src.tutorial;
      if (typeof t.last === 'string' && TUT_CH[t.last]) out.tutorial.last = t.last;
      ['done', 'review'].forEach(function (k) {
        if (t[k] && typeof t[k] === 'object' && !Array.isArray(t[k])) {
          Object.keys(t[k]).forEach(function (id) { if (TUT_CH[id] && t[k][id]) out.tutorial[k][id] = 1; });
        }
      });
    } else {
      const cur = tutState();
      out.tutorial = { last: cur.last || '', done: Object.assign({}, cur.done), review: Object.assign({}, cur.review) };
    }
    // 每日学习任务进度（v2 追加字段；旧备份没有该字段时保留当前进度）
    let coachProvided = false;
    if (src.coach && typeof src.coach === 'object' && !Array.isArray(src.coach)) {
      coachProvided = true;
      const c = src.coach;
      if (typeof c.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(c.startDate)) out.coach.startDate = c.startDate;
      ['checks', 'done', 'failed'].forEach(function (k) {
        if (c[k] && typeof c[k] === 'object' && !Array.isArray(c[k])) {
          Object.keys(c[k]).forEach(function (tid) {
            const t = PLAN_TASKS[tid];
            if (!t) { skipped++; return; }
            if (k === 'checks') {
              const raw = c[k][tid];
              if (!raw || typeof raw !== 'object') return;
              const clean = {};
              t.checks.forEach(function (ck) { if (raw[ck.id]) clean[ck.id] = 1; });
              if (Object.keys(clean).length) out.coach.checks[tid] = clean;
            } else if (c[k][tid]) out.coach[k][tid] = 1;
          });
        }
      });
      if (c.quizzes && typeof c.quizzes === 'object' && !Array.isArray(c.quizzes)) {
        Object.keys(c.quizzes).forEach(function (tid) {
          const t = PLAN_TASKS[tid];
          if (t && t.quiz && c.quizzes[tid] === t.quiz.answer) out.coach.quizzes[tid] = t.quiz.answer;
        });
      }
    } else {
      const cur = coachState();
      out.coach = { startDate: cur.startDate, checks: cur.checks, quizzes: cur.quizzes, done: cur.done, failed: cur.failed };
    }
    const coachTouched = Object.keys(out.coach.done).length + Object.keys(out.coach.failed).length + Object.keys(out.coach.checks).length;
    const tutTouched = function (k) { return Object.keys(out.tutorial[k]).filter(function (id) { return !!TUT_CH[id]; }); };
    const counts = {
      rec: Object.keys(out.rec).length, fav: Object.keys(out.fav).length, mock: out.mock.length,
      drafts: Object.keys(out.codeDrafts).length, notes: Object.keys(out.notes).length,
      tutDone: tutTouched('done').length, tutReview: tutTouched('review').length, tutorial: tutProvided,
      coachTasks: coachTouched, coach: coachProvided, skipped: skipped
    };
    if (counts.rec + counts.fav + counts.mock + counts.drafts + counts.notes + counts.tutDone + counts.tutReview + counts.coachTasks === 0) {
      return { error: '备份文件中没有可导入的有效记录（题目 ID / 章节 ID / 任务 ID 不存在或字段不合法）。' };
    }
    return { data: out, counts: counts };
  }
  function handleImportFile(file) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { askAlert({ title: '文件过大', message: '备份文件超过 5MB，已拒绝导入。' }); return; }
    const reader = new FileReader();
    reader.onerror = function () { askAlert({ title: '读取失败', message: '无法读取该文件，请重试。' }); };
    reader.onload = function () {
      let parsed;
      try { parsed = JSON.parse(String(reader.result || '')); }
      catch (e) { askAlert({ title: '无法解析 JSON', message: '文件内容不是合法的 JSON：' + e.message }); return; }
      const res = sanitizeImport(parsed);
      if (res.error) { askAlert({ title: '备份文件无效', message: res.error }); return; }
      const c = res.counts;
      const msg = '将恢复：作答记录 ' + c.rec + ' 题 · 收藏 ' + c.fav + ' 题 · 模考 ' + c.mock + ' 次 · 编程草稿 ' + c.drafts + ' 条 · 笔记 ' + c.notes + ' 条' +
        ' · 教程章节 已学完 ' + c.tutDone + ' / 复习清单 ' + c.tutReview + (c.tutorial ? '' : '（备份不含教程进度，保留当前章节进度）') +
        ' · 每日任务状态 ' + c.coachTasks + ' 项' + (c.coach ? '' : '（备份不含每日任务进度，保留当前进度）') +
        (c.skipped ? '；另有 ' + c.skipped + ' 条未知或无效记录将被忽略' : '') + '。\n\n导入会覆盖当前浏览器里的学习进度（含教程章节进度），且无法撤销。建议先把当前进度导出备份。';
      askConfirm({ title: '导入备份并覆盖当前进度？', message: msg, okText: '覆盖并导入', danger: true }).then(function (ok) {
        if (!ok) return;
        flushSave();
        DB = { rec: res.data.rec, fav: res.data.fav, mock: res.data.mock, codeDrafts: res.data.codeDrafts, notes: res.data.notes, tutorial: res.data.tutorial, coach: res.data.coach };
        S.tutId = res.data.tutorial.last || ''; S.tutDaily = false;
        S.coachDay = coachDayIndex(); S.coachFocus = ''; S.coachReport = false;
        save();
        S.draft = {}; S.revealed = {}; S.session = null;
        S.exam = { phase: 'setup' }; stopExamTimer();
        S.view = 'stats';
        render();
        window.scrollTo(0, 0);
        toast('导入成功：已恢复 ' + c.rec + ' 题作答记录');
      });
    };
    reader.readAsText(file, 'utf-8');
  }

  function closeSidebar() {
    const sb = document.getElementById('sidebar'), sc = document.getElementById('scrim');
    if (sb) sb.classList.remove('open');
    if (sc) sc.classList.remove('show');
  }

  async function onClick(e) {
    const navBtn = e.target.closest('#nav .nav-item');
    if (navBtn) { go(navBtn.getAttribute('data-view')); return; }
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = el.getAttribute('data-act');

    switch (act) {
      case 'go':
        go(el.getAttribute('data-view'));
        break;
      case 'start-day':
        startDay(el.getAttribute('data-day'));
        break;
      case 'chip': {
        const key = el.getAttribute('data-key'), val = el.getAttribute('data-val');
        S.filter[key] = val;
        if (key === 'mod') S.filter.topic = '全部';
        buildFilterSession();
        render();
        break;
      }
      case 'clear-filter':
        S.filter = { mod: '全部', topic: '全部', type: '全部', level: '全部', status: '全部', q: '' };
        buildFilterSession();
        render();
        break;
      case 'opt': {
        const q = currentQ();
        if (q) pickOption(q, el.getAttribute('data-key'));
        break;
      }
      case 'submit': submitPractice(); break;
      case 'reveal': revealCurrent(); break;
      case 'self': selfAssess(el.getAttribute('data-ok') === '1'); break;
      case 'next': nextQuestion(1); break;
      case 'prev': nextQuestion(-1); break;
      case 'skip': nextQuestion(1); break;
      case 'random': randomQuestion(); break;
      case 'redo': redoCurrent(); break;
      case 'fav': {
        const q = currentQ();
        let id = el.getAttribute('data-id');
        if (!id && q) id = q.id;
        if (!id) break;
        if (DB.fav[id]) { delete DB.fav[id]; toast('已取消收藏'); }
        else { DB.fav[id] = 1; toast('已收藏 ★'); }
        save(); render();
        break;
      }
      case 'open-q': {
        const id = el.getAttribute('data-id');
        const src = el.getAttribute('data-src');
        if (src === 'wrong') {
          const ids = wrongIds();
          openFromList(ids, id, 'wrong', '错题重练');
        } else {
          const ids = Object.keys(DB.fav).filter(function (x) { return QMAP.has(x); });
          openFromList(ids, id, 'fav', '收藏夹回看');
        }
        break;
      }
      case 'retry-all': {
        const ids = wrongIds();
        if (ids.length) openFromList(ids, ids[0], 'wrong', '错题重练');
        break;
      }
      case 'clear-wrong': {
        const ids = wrongIds();
        const ok = await askConfirm({
          title: '清空错题本？',
          message: '错题本里 ' + ids.length + ' 道题会全部标记为已复习并移出。历史作答、正确率统计、收藏、草稿与笔记都不受影响；以后再答错会重新进入错题本。',
          okText: '清空错题本', danger: true
        });
        if (!ok) break;
        ids.forEach(function (id) { if (DB.rec[id]) DB.rec[id].inWrong = false; });
        flushSave(); save(); render(); toast('错题本已清空，历史作答保留');
        break;
      }
      case 'reset-progress': {
        const ok = await askConfirm({
          title: '重置全部学习进度？',
          message: '已练记录、错题本、收藏、模考成绩、编程草稿与笔记、教程章节学习与复习标记、每日学习任务完成状态都会清空，且无法恢复。如果只是想清空错题本，请用错题本页的「清空错题本」。',
          okText: '全部重置', danger: true
        });
        if (!ok) break;
        if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
        DB = { rec: {}, fav: {}, mock: [], codeDrafts: {}, notes: {}, tutorial: { last: '', done: {}, review: {} }, coach: { startDate: '', checks: {}, quizzes: {}, done: {}, failed: {} } };
        save();
        S.session = null; S.draft = {}; S.revealed = {}; S.exam = { phase: 'setup' }; stopExamTimer();
        S.tutId = ''; S.tutDaily = false;
        S.coachDay = coachDayIndex(); S.coachFocus = ''; S.coachReport = false;
        S.filter = { mod: '全部', topic: '全部', type: '全部', level: '全部', status: '全部', q: '' };
        toast('学习进度已重置');
        render();
        break;
      }
      case 'exam-cfg': {
        const key = el.getAttribute('data-key'), raw = el.getAttribute('data-val');
        S.examCfg[key] = key === 'scope' ? raw : Number(raw);
        render();
        break;
      }
      case 'exam-start': startExam(); break;
      case 'exam-submit': {
        const ex = S.exam;
        if (!ex) break;
        const unanswered = ex.ids.filter(function (id) { const d = ex.draft[id]; return d == null || d === '' || (Array.isArray(d) && d.length === 0); }).length;
        if (unanswered > 0) {
          const ok = await askConfirm({
            title: '还有 ' + unanswered + ' 题未作答',
            message: '未作答的题目按错误计分，交卷后会立即出分并写入学习记录。确定现在交卷吗？',
            okText: '确定交卷', cancelText: '再检查一下', danger: true
          });
          if (!ok) break;
        }
        submitExam(false);
        break;
      }
      case 'exam-prev': examNav(-1); break;
      case 'exam-next': examNav(1); break;
      case 'exam-jump': {
        const ex = S.exam;
        if (!ex) break;
        ex.pos = Number(el.getAttribute('data-i'));
        render(); window.scrollTo(0, 0);
        break;
      }
      case 'exam-again':
        S.exam = { phase: 'setup' };
        render(); window.scrollTo(0, 0);
        break;
      case 'exam-review': {
        const res = S.exam && S.exam.result;
        if (res && res.wrongIds.length) openFromList(res.wrongIds, res.wrongIds[0], 'wrong', '模拟考错题复盘');
        break;
      }
      case 'wrong-remove': {
        let id = el.getAttribute('data-id');
        if (!id) { const q = currentQ(); if (q) id = q.id; }
        if (!id || !DB.rec[id]) break;
        DB.rec[id].inWrong = false;
        flushSave(); save(); render();
        toast('已移出错题本，历史作答与统计保留');
        break;
      }
      case 'coach-start': {
        S.view = 'coach'; S.coachDay = coachDayIndex(); S.coachReport = false;
        const d0 = coachDay(S.coachDay);
        if (!d0) break;
        const nx = coachNextTask(d0);
        if (nx) coachFocusTask(nx.id);
        else { S.coachReport = true; render(); const rp = document.getElementById('coachReport'); if (rp) rp.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
        toast(nx ? '已定位到今日第一项待完成任务' : '今日任务已全部完成，查看学习报告');
        break;
      }
      case 'coach-check': {
        const tid = el.getAttribute('data-task'), cid = el.getAttribute('data-check');
        const t = PLAN_TASKS[tid];
        if (!t || !t.checks.some(function (c) { return c.id === cid; })) break;
        const st = coachState();
        if (!st.checks[tid]) st.checks[tid] = {};
        if (st.checks[tid][cid]) delete st.checks[tid][cid]; else st.checks[tid][cid] = 1;
        if (!Object.keys(st.checks[tid]).length) delete st.checks[tid];
        save();
        const y = window.scrollY;
        render();
        window.scrollTo(0, y);
        break;
      }
      case 'coach-quiz': {
        const tid = el.getAttribute('data-task'), val = el.getAttribute('data-val');
        const t = PLAN_TASKS[tid];
        if (!t || !t.quiz) break;
        const st = coachState();
        st.quizzes[tid] = val;
        if (val !== t.quiz.answer) { st.failed[tid] = 1; delete st.done[tid]; toast('检测未通过：已安排补强任务'); }
        else { delete st.failed[tid]; toast('检测通过 ✓'); }
        save();
        const y = window.scrollY;
        render();
        window.scrollTo(0, y);
        break;
      }
      case 'coach-done': {
        const tid = el.getAttribute('data-task');
        const t = PLAN_TASKS[tid];
        if (!t || !coachCanComplete(t)) { toast('请先完成全部验收条件'); break; }
        const st = coachState();
        st.done[tid] = 1; delete st.failed[tid];
        save();
        const d = coachDay(S.coachDay);
        const nx = coachNextTask(d);
        if (nx) { coachFocusTask(nx.id); toast('任务已完成 ✓ 自动进入下一项'); }
        else {
          S.coachFocus = ''; S.coachReport = true;
          render();
          const rp = document.getElementById('coachReport');
          if (rp) rp.scrollIntoView({ block: 'start', behavior: 'smooth' });
          toast('今日全部任务完成，已生成学习报告与明日安排');
        }
        break;
      }
      case 'coach-undone': {
        const tid = el.getAttribute('data-task');
        const st = coachState();
        delete st.done[tid];
        save();
        const y = window.scrollY;
        render(); window.scrollTo(0, y);
        toast('已取消完成标记');
        break;
      }
      case 'coach-retry': {
        const tid = el.getAttribute('data-task');
        const st = coachState();
        delete st.failed[tid]; delete st.quizzes[tid]; delete st.checks[tid];
        save();
        render();
        coachFocusTask(tid);
        toast('已按补强任务重置验收，请重新逐项完成并作答检测题');
        break;
      }
      case 'coach-jump': {
        const tid = el.getAttribute('data-task');
        const t = PLAN_TASKS[tid];
        if (!t) break;
        let idx = S.coachDay;
        for (let i = 0; i < PLAN_DAYS.length; i++) {
          if ((PLAN_DAYS[i].tasks || []).indexOf(tid) >= 0) { idx = i; break; }
        }
        S.coachDay = idx;
        render();
        coachFocusTask(tid);
        toast('系统已把未完成的历史任务顺延到该日');
        break;
      }
      case 'coach-report':
        S.coachReport = true;
        render();
        {
          const rp = document.getElementById('coachReport');
          if (rp) rp.scrollIntoView({ block: 'start', behavior: 'smooth' });
        }
        break;
      case 'coach-day-prev':
        S.coachDay = Math.max(0, S.coachDay - 1); S.coachFocus = ''; S.coachReport = false;
        render(); window.scrollTo(0, 0);
        break;
      case 'coach-day-next':
        S.coachDay = Math.min(PLAN_DAYS.length - 1, S.coachDay + 1); S.coachFocus = ''; S.coachReport = false;
        render(); window.scrollTo(0, 0);
        break;
      case 'coach-start-today': {
        const ok = await askConfirm({
          title: '把学习计划开始日期设为今天？',
          message: '当前开始日期为 ' + coachState().startDate + '。设为今天后，今天将成为第 1 天，后续计划由系统按新日期重新推进（已完成任务状态保留）。',
          okText: '设为今天'
        });
        if (!ok) break;
        coachState().startDate = coachDateKey(new Date());
        S.coachDay = coachDayIndex(); S.coachFocus = ''; S.coachReport = false;
        save(); render(); window.scrollTo(0, 0);
        toast('开始日期已设为今天，计划已重排');
        break;
      }
      case 'tut-open':
        openTut(el.getAttribute('data-id'));
        break;
      case 'tut-daily':
        S.tutDaily = true; closeTutNav(); render(); window.scrollTo(0, 0);
        break;
      case 'tut-done': {
        const id = el.getAttribute('data-id');
        if (!TUT_CH[id]) break;
        const ts = tutState();
        if (ts.done[id]) { delete ts.done[id]; toast('已取消本章「已学完」标记'); }
        else { ts.done[id] = 1; toast('已标记本章为学完 ✓'); }
        save(); render();
        break;
      }
      case 'tut-review': {
        const rid = el.getAttribute('data-id');
        if (!TUT_CH[rid]) break;
        const trs = tutState();
        if (trs.review[rid]) { delete trs.review[rid]; toast('已移出复习清单'); }
        else { trs.review[rid] = 1; toast('已加入复习清单 ↻'); }
        save(); render();
        break;
      }
      case 'tut-prev': stepTut(-1); break;
      case 'tut-next': stepTut(1); break;
      case 'tut-nav-open': openTutNav(); break;
      case 'tut-nav-close': closeTutNav(); break;
      case 'tut-stage-toggle': {
        const stg = el.closest('.tut-stage');
        if (stg) {
          const col = stg.classList.toggle('collapsed');
          el.setAttribute('aria-expanded', col ? 'false' : 'true');
        }
        break;
      }
      case 'tut-jump':
        jumpDocAnchor(el.getAttribute('data-anchor'));
        break;
      case 'copy-code': {
        const box = el.closest('.doc-code');
        const codeEl = box ? box.querySelector('pre code') : null;
        if (codeEl) copyCodeToClipboard(codeEl.textContent || '', el);
        break;
      }
      case 'open-doc':
        openDoc(el.getAttribute('data-doc'), el.getAttribute('data-anchor') || '');
        break;
      case 'doc-jump':
        jumpDocAnchor(el.getAttribute('data-anchor'));
        break;
      case 'doc-practice': {
        const mod = el.getAttribute('data-mod');
        S.filter = { mod: mod && MOD_LABEL[mod] ? mod : '全部', topic: '全部', type: '全部', level: '全部', status: '全部', q: '' };
        S.session = null;
        go('practice');
        break;
      }
      case 'export-data':
        flushSave();
        exportData();
        break;
      case 'import-open': {
        const inp = document.getElementById('importFile');
        if (inp) inp.click();
        break;
      }
      default: break;
    }
  }

  function onChange(e) {
    const t = e.target;
    if (!t || !t.getAttribute) return;
    const key = t.getAttribute('data-filter');
    if (key) {
      const v = t.value;
      if (key === 'type') {
        const back = Object.keys(TYPE_LABEL).find(function (k) { return TYPE_LABEL[k] === v; });
        S.filter.type = back || '全部';
      } else {
        S.filter[key] = v;
        if (key === 'mod') S.filter.topic = '全部';
      }
      buildFilterSession();
      render();
    }
  }

  function onInput(e) {
    const t = e.target;
    if (!t || !t.getAttribute) return;
    // 教程章节树搜索：只隐藏/显示节点，不整页重绘，避免输入框失焦
    if (t.hasAttribute && t.hasAttribute('data-tut-search')) { filterTutTree(t.value); return; }
    // 编程草稿 / 口述提纲：写入 DB.codeDrafts，300ms 防抖落盘
    if (t.getAttribute('data-work') === 'codeDraft') {
      const qd = currentQ();
      if (qd && (qd.type === 'code' || qd.type === 'oral') && S.view === 'practice') {
        DB.codeDrafts[qd.id] = t.value;
        const wbox = t.closest('.work-box');
        saveSoon(wbox ? wbox.querySelector('.save-hint') : null);
      }
      return;
    }
    // 笔记 / 错因：写入 DB.notes，300ms 防抖落盘
    if (t.hasAttribute('data-note')) {
      const qn = currentQ();
      if (qn && S.view === 'practice') {
        if (t.value.trim()) DB.notes[qn.id] = t.value; else delete DB.notes[qn.id];
        const nbox = t.closest('.note-box');
        saveSoon(nbox ? nbox.querySelector('.save-hint') : null);
      }
      return;
    }
    const blankIdx = t.getAttribute('data-blank');
    if (!blankIdx) return;
    const q = currentQ();
    if (!q || isRevealed(q)) return;
    const idx = Number(blankIdx);
    const store = S.view === 'exam' && S.exam ? S.exam.draft : S.draft;
    const arr = Array.isArray(store[q.id]) ? store[q.id].slice() : [];
    while (arr.length < q.answer.length) arr.push('');
    arr[idx] = t.value;
    store[q.id] = arr;
  }

  function onKeydown(e) {
    // 弹层打开时：只响应 Esc 取消；Enter 交给聚焦的按钮原生触发，避免误确认或穿透到题卡快捷键
    if (modalOpen) {
      if (e.key === 'Escape') { e.preventDefault(); closeModal(false); }
      return;
    }
    const t = e.target;
    const tag = t && t.tagName ? t.tagName : '';
    const isTyping = /INPUT|TEXTAREA|SELECT/.test(tag);
    if (isTyping) {
      // 在输入框 / 草稿 textarea / 笔记 textarea 里打字时，自动跳过 1-4 选项、Enter 提交、←/→ 翻题、/ 搜索等快捷键
      if (e.key === 'Enter' && t && t.getAttribute && t.getAttribute('data-blank') != null) {
        e.preventDefault();
        if (S.view === 'exam') { examNav(1); } else submitPractice();
      }
      return;
    }
    if (e.key === '/' && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      const gs = document.getElementById('globalSearch');
      if (gs) gs.focus();
      return;
    }
    if (S.view === 'exam' && S.exam && S.exam.phase === 'doing') {
      const q = QMAP.get(S.exam.ids[S.exam.pos]);
      if (!q) return;
      const idx = '12345'.indexOf(e.key);
      if (idx >= 0 && (q.type === 'single' || q.type === 'read' || q.type === 'scenario' || q.type === 'multi')) {
        if (idx < q.options.length) { e.preventDefault(); pickOption(q, letterOf(idx)); }
      } else if (idx >= 0 && idx < 2 && q.type === 'judge') {
        e.preventDefault(); pickOption(q, idx === 0 ? '正确' : '错误');
      } else if (e.key === 'ArrowRight') { examNav(1); }
      else if (e.key === 'ArrowLeft') { examNav(-1); }
      return;
    }
    if (S.view !== 'practice' || !S.session) return;
    const q = currentQ();
    if (!q) return;
    const revealed = isRevealed(q);
    if (e.key === 'Enter') {
      e.preventDefault();
      if (revealed) nextQuestion(1);
      else if (AUTO_TYPES.indexOf(q.type) >= 0) submitPractice();
      else revealCurrent();
      return;
    }
    if (e.key === 'ArrowRight') { e.preventDefault(); nextQuestion(1); return; }
    if (e.key === 'ArrowLeft') { e.preventDefault(); nextQuestion(-1); return; }
    if (revealed) return;
    const idx = '12345'.indexOf(e.key);
    if (idx >= 0 && (q.type === 'single' || q.type === 'read' || q.type === 'scenario' || q.type === 'multi')) {
      if (idx < q.options.length) { e.preventDefault(); pickOption(q, letterOf(idx)); }
    } else if (idx >= 0 && idx < 2 && q.type === 'judge') {
      e.preventDefault(); pickOption(q, idx === 0 ? '正确' : '错误');
    }
  }

  /* ============================================================
     启动
     ============================================================ */
  function init() {
    const menuBtn = document.getElementById('menuBtn');
    const scrim = document.getElementById('scrim');
    if (menuBtn) menuBtn.addEventListener('click', function () {
      const sb = document.getElementById('sidebar'), sc = document.getElementById('scrim');
      sb.classList.add('open'); sc.classList.add('show');
    });
    if (scrim) scrim.addEventListener('click', closeSidebar);

    const gs = document.getElementById('globalSearch');
    if (gs) gs.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        S.filter = { mod: '全部', topic: '全部', type: '全部', level: '全部', status: '全部', q: gs.value.trim() };
        S.session = null;
        S.view = 'practice';
        closeSidebar();
        render();
        window.scrollTo(0, 0);
      }
    });

    document.addEventListener('click', onClick);
    document.addEventListener('change', onChange);
    document.addEventListener('input', onInput);
    document.addEventListener('keydown', onKeydown);

    const imp = document.getElementById('importFile');
    if (imp) imp.addEventListener('change', function () {
      const f = imp.files && imp.files[0];
      imp.value = ''; // 允许连续导入同一个文件
      if (f) handleImportFile(f);
    });
    // 离开页面前把 300ms 防抖里还没落盘的草稿/笔记写进 localStorage
    window.addEventListener('pagehide', flushSave);
    window.addEventListener('beforeunload', flushSave);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') flushSave(); });

    if (!QUESTIONS.length) {
      const view = document.getElementById('view');
      if (view) view.innerHTML = emptyState('⚠', '题库尚未加载', '没有读取到任何题目数据。请确认 data/ 目录下的 part-*.js 分片文件完整，再重新打开 index.html。', '');
      return;
    }
    // 记住上次阅读的教程章节（进入学习资料时回到该章），但首页始终默认展示今日学习任务
    const tsInit = tutState();
    if (tsInit.last && TUT_CH[tsInit.last]) S.tutId = tsInit.last;
    S.exam = { phase: 'setup' };
    S.coachDay = coachDayIndex();
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
