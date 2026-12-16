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

  /* ---------------- 本地存储 ---------------- */
  const LS_KEY = 'pz-progress-v1';
  let DB = { rec: {}, fav: {}, mock: [] };
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      DB.rec = parsed.rec || {};
      DB.fav = parsed.fav || {};
      DB.mock = parsed.mock || [];
    }
  } catch (e) { /* 存储损坏时用空数据 */ }
  function save() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(DB)); } catch (e) { /* ignore */ }
  }

  /* ---------------- 应用状态 ---------------- */
  const S = {
    view: 'home',
    filter: { mod: '全部', topic: '全部', type: '全部', level: '全部', status: '全部', q: '' },
    session: null,
    draft: {},
    revealed: {},
    exam: null,
    examCfg: { scope: '综合', count: 25, minutes: 20 }
  };
  let examTimer = null;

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
  function overall() {
    let done = 0, correct = 0, wrong = 0;
    Object.keys(DB.rec).forEach(function (id) {
      if (!QMAP.has(id)) return;
      done++;
      if (DB.rec[id].s === 'c') correct++; else if (DB.rec[id].s === 'w') wrong++;
    });
    return { total: QUESTIONS.length, done: done, correct: correct, wrong: wrong, graded: correct + wrong, acc: correct + wrong > 0 ? correct / (correct + wrong) : null };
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
    document.querySelectorAll('#nav .nav-item').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-view') === S.view);
    });
    const cw = document.getElementById('cntWrong'), cf = document.getElementById('cntFav');
    if (cw) cw.textContent = st.wrong ? String(st.wrong) : '';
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
    if (crumb) crumb.textContent = { home: '总览', practice: '题库训练', wrong: '错题本', fav: '收藏夹', plan: '40 天学习计划', exam: '模拟考', stats: '数据统计' }[S.view] || '总览';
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
      (today ? '<button class="btn btn-primary" data-act="start-day" data-day="' + esc(today.day) + '">开始今日任务</button>' : '') +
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
      '<article class="sheet stat v-red"><div class="sheet-no"><span>NO. 04</span><span class="tag">REVIEW</span></div><span class="k">错题待复盘</span><span class="v">' + st.wrong + '<small>题</small></span><span class="s">收藏 ' + Object.keys(DB.fav).length + ' 题 · 模考 ' + DB.mock.length + ' 次</span></article>' +
      '</div>';

    return '<div class="fade-in">' +
      heroHtml + tickerHtml + statsHtml +
      '<div class="section-title"><h2>今日任务</h2><span class="hint">按 ' + DAYS.length + ' 天计划顺序推进，每天 25 题</span></div>' +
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
    return head + body + self + '</div>';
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

    return '<div class="q-card card fade-in">' +
      '<div class="q-head">' + modBadge(q.mod) + '<span class="badge">' + esc(q.topic) + '</span>' + typeBadge(q.type) + levelBadge(q.level) + '<span class="badge">' + esc(q.day || '') + '</span><span class="badge">' + esc(q.id) + '</span>' +
      '<span class="spacer"></span>' +
      '<button type="button" class="icon-btn' + (favOn ? ' fav-on' : '') + '" data-act="fav" title="收藏本题">★</button></div>' +
      '<p class="q-stem">' + esc(q.stem) + '</p>' + bodyHtml + actions + renderFeedback(q) + '</div>';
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
      sessBar = '<div class="card card-pad" style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px">' +
        '<div><div style="font-weight:650">' + esc(sess.title) + '</div><div class="muted" style="font-size:12.5px">共 ' + sess.ids.length + ' 题 · 当前第 ' + (sess.ids.length ? sess.pos + 1 : 0) + ' 题</div></div>' +
        '<span style="flex:1"></span>' +
        '<button class="btn btn-sm" data-act="go" data-view="' + backView + '">返回列表</button>' +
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
    let ids;
    if (isWrong) {
      ids = Object.keys(DB.rec).filter(function (id) { return QMAP.has(id) && DB.rec[id].s === 'w'; });
      ids.sort(function (a, b) { return (DB.rec[b].t || 0) - (DB.rec[a].t || 0); });
    } else {
      ids = Object.keys(DB.fav).filter(function (id) { return QMAP.has(id); });
    }
    const title = isWrong ? '错题本' : '收藏夹';
    const sub = isWrong ? '做错和自评「还需巩固」的题会自动进入这里，重做答对后移出。' : '你标记了 ★ 的题目会收在这里，方便集中回看核心题。';

    let rows = '';
    ids.forEach(function (id) {
      const q = QMAP.get(id);
      let tail;
      if (isWrong) {
        const r = DB.rec[id];
        tail = '<span class="badge b-red" title="上次作答时间">错 ' + esc(timeAgo(r.t || Date.now())) + '</span>';
      } else {
        tail = '<button type="button" class="icon-btn fav-on" data-act="fav" data-id="' + esc(id) + '" title="取消收藏">★</button>';
      }
      rows += '<button type="button" class="qrow" data-act="open-q" data-src="' + (isWrong ? 'wrong' : 'fav') + '" data-id="' + esc(id) + '">' +
        '<span class="qrow-main"><span class="qrow-stem">' + esc(q.id) + ' · ' + esc(q.stem) + '</span>' +
        '<span class="qrow-tags">' + modBadge(q.mod) + '<span class="badge">' + esc(q.topic) + '</span>' + typeBadge(q.type) + levelBadge(q.level) + '</span></span>' + tail + '</button>';
    });

    let body;
    if (!ids.length) {
      body = isWrong
        ? emptyState('✓', '错题本空空如也', isWrong ? '目前没有需要复盘的错题。做错的题、面试口述自评「还需巩固」的题都会自动收进来。' : '', '<button class="btn btn-primary" data-act="go" data-view="practice">去刷题</button>')
        : emptyState('☆', '还没有收藏题目', '刷题时点击题目右上角的 ★，就能把关键题收进收藏夹，随时回看。', '<button class="btn btn-primary" data-act="go" data-view="practice">去刷题</button>');
    } else {
      const toolbar = '<div class="list-toolbar">' +
        '<span class="muted" style="font-size:13px">共 <b style="color:var(--text)">' + ids.length + '</b> 题</span><span class="spacer"></span>' +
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
      '<div class="section-title" style="margin-top:4px"><h2>40 天学习计划</h2><span class="hint">每天 25 题，按 D01 → D40 顺序推进；点击任意一天即可开始或继续</span></div>' +
      '<div class="card plan-summary">' +
      '<span class="ps-item"><b>' + DAYS.length + '</b>天计划</span>' +
      '<span class="ps-item"><b>' + doneDays + '</b>天已完成</span>' +
      '<span class="ps-item"><b>' + overall().done + '</b>/ ' + QUESTIONS.length + ' 题已练</span>' +
      (curDay ? '<span class="ps-item">当前进度：<b class="accent">' + esc(curDay.day) + '</b></span>' : '<span class="ps-item"><b style="color:var(--green)">全部完成</b></span>') +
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
        return '<button type="button" class="' + cls + '" data-act="start-day" data-day="' + esc(d.day) + '">' +
          '<span class="dc-top"><span class="dc-day">' + esc(d.day) + (isToday ? ' · 当前' : '') + '</span><span class="dc-count">' + dp.done + ' / ' + dp.total + '</span></span>' +
          '<span class="dc-topic">' + esc(topicShort) + '</span>' +
          '<span class="dc-tags">' + modBadge(d.mod) + (done ? '<span class="badge b-green">已完成</span>' : '') + '</span>' +
          bar(dp.total ? dp.done * 100 / dp.total : 0, done ? 'green' : '') +
          '</button>';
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
    return '<div class="fade-in">' +
      '<div class="section-title" style="margin-top:4px"><h2>数据统计</h2><span class="hint">所有进度保存在本机浏览器，不上传任何数据</span></div>' +
      '<div class="grid g4">' +
      '<div class="card stat v-blue"><span class="k">已练题目</span><span class="v">' + st.done + '<small>/ ' + totalQ + '</small></span><span class="s">完成度 ' + fmtPct(st.done, totalQ) + '</span></div>' +
      '<div class="card stat v-green"><span class="k">整体正确率</span><span class="v">' + (st.acc == null ? '—' : Math.round(st.acc * 100) + '<small>%</small>') + '</span><span class="s">已判分 ' + st.graded + ' 题</span></div>' +
      '<div class="card stat v-red"><span class="k">错题数</span><span class="v">' + st.wrong + '<small>题</small></span><span class="s">收藏 ' + Object.keys(DB.fav).length + ' 题</span></div>' +
      '<div class="card stat v-amber"><span class="k">模考次数 / 最佳</span><span class="v">' + DB.mock.length + '<small>次</small></span><span class="s">最佳正确率 ' + mockBest + '</span></div>' +
      '</div>' +
      '<div class="stats-grid" style="margin-top:16px">' +
      '<div style="display:flex;flex-direction:column;gap:16px">' + modPanels + '</div>' +
      '<div class="card panel"><h3>题型表现</h3><table class="tbl"><thead><tr><th>题型</th><th class="num">题量</th><th class="num">已练</th><th class="num">正确</th><th class="num">正确率</th></tr></thead><tbody>' + typeRows + '</tbody></table></div>' +
      '</div>' +
      '<div class="card panel" style="margin-top:16px"><h3>薄弱知识点 TOP 10 <span class="sub">· 按正确率从低到高，优先复盘</span></h3>' + weakHtml + '</div>' +
      '</div>';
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
      case 'practice': html = renderPractice(); break;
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
    DB.rec[q.id] = { s: ok ? 'c' : 'w', a: Array.isArray(ua) ? ua.slice() : ua, t: Date.now() };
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
    DB.rec[q.id] = { s: ok ? 'c' : 'w', t: Date.now() };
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
      DB.rec[id] = { s: ok ? 'c' : 'w', a: Array.isArray(ua) ? ua.slice() : (ua == null ? '' : ua), t: Date.now() };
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
  function closeSidebar() {
    const sb = document.getElementById('sidebar'), sc = document.getElementById('scrim');
    if (sb) sb.classList.remove('open');
    if (sc) sc.classList.remove('show');
  }

  function onClick(e) {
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
          const ids = Object.keys(DB.rec).filter(function (x) { return QMAP.has(x) && DB.rec[x].s === 'w'; });
          ids.sort(function (a, b) { return (DB.rec[b].t || 0) - (DB.rec[a].t || 0); });
          openFromList(ids, id, 'wrong', '错题重练');
        } else {
          const ids = Object.keys(DB.fav).filter(function (x) { return QMAP.has(x); });
          openFromList(ids, id, 'fav', '收藏夹回看');
        }
        break;
      }
      case 'retry-all': {
        const ids = Object.keys(DB.rec).filter(function (x) { return QMAP.has(x) && DB.rec[x].s === 'w'; });
        ids.sort(function (a, b) { return (DB.rec[b].t || 0) - (DB.rec[a].t || 0); });
        if (ids.length) openFromList(ids, ids[0], 'wrong', '错题重练');
        break;
      }
      case 'clear-wrong':
        if (window.confirm('确定清空错题本吗？这会移除所有错题记录（已练题数和正确率统计也会相应变化）。')) {
          Object.keys(DB.rec).forEach(function (id) { if (DB.rec[id].s === 'w') delete DB.rec[id]; });
          save(); render(); toast('错题本已清空');
        }
        break;
      case 'reset-progress':
        if (window.confirm('确定重置全部学习进度吗？已练题数、错题本、收藏、模考成绩都会被清空，且无法恢复。')) {
          DB = { rec: {}, fav: {}, mock: [] };
          save();
          S.session = null; S.draft = {}; S.revealed = {}; S.exam = null;
          S.filter = { mod: '全部', topic: '全部', type: '全部', level: '全部', status: '全部', q: '' };
          toast('学习进度已重置');
          render();
        }
        break;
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
        if (unanswered > 0 && !window.confirm('还有 ' + unanswered + ' 题未作答，未作答按错误计分。确定交卷吗？')) break;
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
    const t = e.target;
    const tag = t && t.tagName ? t.tagName : '';
    const isTyping = /INPUT|TEXTAREA|SELECT/.test(tag);
    if (isTyping) {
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

    if (!QUESTIONS.length) {
      const view = document.getElementById('view');
      if (view) view.innerHTML = emptyState('⚠', '题库尚未加载', '没有读取到任何题目数据。请确认 data/ 目录下的 part-*.js 分片文件完整，再重新打开 index.html。', '');
      return;
    }
    S.exam = { phase: 'setup' };
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
