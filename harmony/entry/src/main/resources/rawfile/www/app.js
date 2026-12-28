/* 静学刷题 · 界面与交互 */
(function () {
  'use strict';
  const { state } = JX;
  const ROOTS = ['home', 'banks', 'memory', 'me'];
  const appEl = document.getElementById('app');
  const overlayEl = document.getElementById('overlay');
  const toastEl = document.getElementById('toast');
  const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  let view = { name: 'home' };
  const ui = {
    memoryTab: 'wrong', openGroups: {}, pick: [], busy: false, loading: false, questionStart: 0,
    lastImportedBankId: null, pickMode: 'normal', aiNameDraft: '', afterAiSettings: null, pendingAiImport: null
  };
  let modalAction = null, modalLoading = false, toastTimer = null, exitArmed = false, exitTimer = null;
  let filePicker = null;

  /* ---------------- 基础 ---------------- */
  function esc(v) {
    return String(v === null || v === undefined ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  const ICONS = {
    home: '<path d="M3 10.8 12 3l9 7.8"/><path d="M5.2 9.6V21h13.6V9.6"/><path d="M9.3 21v-6.2h5.4V21"/>',
    library: '<path d="M4 19.5V5.2A2.2 2.2 0 0 1 6.2 3H20v15.8H6.2A2.2 2.2 0 0 0 4 21V19.5Z"/><path d="M4 19.5A2.2 2.2 0 0 1 6.2 17.3H20"/><path d="M8 7.5h7"/>',
    layers: '<path d="m12 3 9 4.8-9 4.8-9-4.8L12 3Z"/><path d="m3 12.2 9 4.8 9-4.8"/><path d="m3 16.7 9 4.7 9-4.7"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    arrowLeft: '<path d="M19 12H5m0 0 6-6m-6 6 6 6"/>',
    chevRight: '<path d="m9 18 6-6-6-6"/>',
    chevDown: '<path d="m6 9 6 6 6-6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    upload: '<path d="M12 16V4m0 0L7 9m5-5 5 5M4 20h16"/>',
    download: '<path d="M12 4v12m0 0 5-5m-5 5-5-5M4 20h16"/>',
    play: '<path d="m8 4 12 8-12 8V4Z" fill="currentColor" stroke="none"/>',
    shuffle: '<path d="M16 3h5v5M4 20l17-17M21 16v5h-5M15 15l6 6M4 4l5 5"/>',
    refresh: '<path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5"/>',
    check: '<path d="m5 12 4.2 4.2L19 6"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15M10 11v5M14 11v5"/>',
    shield: '<path d="M12 3 4.5 5.8v5.7c0 4.4 3.1 7.4 7.5 9 4.4-1.6 7.5-4.6 7.5-9V5.8L12 3Z"/><path d="m8.7 12 2.2 2.2 4.4-4.6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    fileText: '<path d="M6 3h8l4 4v14H6V3Z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
    bookOpen: '<path d="M3 5.5c3.2-.8 6.2-.2 9 2 2.8-2.2 5.8-2.8 9-2V19c-3.2-.8-6.2-.2-9 2-2.8-2.2-5.8-2.8-9-2V5.5Z"/><path d="M12 7.5V21"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
    star: '<path d="m12 3 2.8 5.7 6.3.9-4.6 4.5 1.1 6.3L12 17.4 6.4 20.4l1.1-6.3L2.9 9.6l6.3-.9L12 3Z"/>',
    flask: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3"/><path d="M7.5 15h9"/>',
    spark: '<path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3ZM19 16l.7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7L19 16Z"/>'
  };
  function ic(name, cls) {
    return '<svg class="icon ' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
  }
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
  }
  function openModal(html) {
    overlayEl.innerHTML = '<div class="sheet" role="dialog" aria-modal="true"><div class="sheet-handle"></div>' + html + '</div>';
    overlayEl.classList.remove('hidden');
  }
  function closeModal() {
    overlayEl.classList.add('hidden');
    overlayEl.innerHTML = '';
    modalLoading = false;
    modalAction = null;
    ui.afterAiSettings = null;
    ui.pendingAiImport = null;
  }
  function showLoading(text) {
    modalLoading = true;
    openModal('<div style="text-align:center;padding:8px 0 6px"><div class="empty-icon" style="margin-bottom:13px;background:var(--brand-light);color:var(--brand)">' + ic('refresh', 'lg') + '</div><h2 style="font-size:17px">' + esc(text) + '</h2><p class="sheet-desc">正在处理，请稍候…</p></div>');
  }
  function openConfirm(title, desc, label, fn, danger) {
    modalAction = fn;
    openModal('<h2>' + esc(title) + '</h2><p class="sheet-desc">' + esc(desc) + '</p><div class="sheet-actions"><button class="btn btn-block ' + (danger ? 'btn-danger' : 'btn-primary') + '" data-action="modal-confirm">' + esc(label) + '</button><button class="btn btn-ghost btn-block" data-action="close-modal">取消</button></div>');
  }
  function topbar(title) {
    return '<header class="topbar"><button class="icon-btn" data-action="back" aria-label="返回">' + ic('arrowLeft', 'lg') + '</button><div class="topbar-title">' + esc(title) + '</div><div class="topbar-right"></div></header>';
  }
  function emptyBlock(iconName, title, desc, action, label) {
    return '<div class="empty"><div class="empty-icon">' + ic(iconName, 'lg') + '</div><h3>' + esc(title) + '</h3><p>' + esc(desc) + '</p>' + (action ? '<button class="btn btn-primary btn-sm" data-action="' + action + '">' + (label || '') + '</button>' : '') + '</div>';
  }
  function renderNav(active) {
    const items = [['home', 'home', '首页'], ['banks', 'library', '题库'], ['memory', 'layers', '记忆'], ['me', 'user', '我的']];
    return '<nav class="bottom-nav" aria-label="主导航">' + items.map(([key, icon, label]) =>
      '<button class="nav-item ' + (active === key ? 'active' : '') + '" data-action="go" data-tab="' + key + '" aria-label="' + label + '">' + ic(icon) + '<span>' + label + '</span></button>'
    ).join('') + '</nav>';
  }
  function fromSnapshot() {
    if (view.name === 'bank') return { name: 'bank', bankId: view.bankId, from: view.from || { name: 'banks' } };
    if (ROOTS.includes(view.name)) return { name: view.name };
    if (view.name === 'point') return { name: 'point', point: view.point, bankId: view.bankId, from: view.from || { name: 'memory' } };
    if (view.name === 'summary') return { name: 'summary', sessionId: view.sessionId, from: view.from || { name: 'home' } };
    return { name: 'home' };
  }
  function bankCard(b, index, origin) {
    const s = JX.bankStats(b.id);
    const tone = ['teal', 'blue', 'amber', 'purple'][index % 4];
    return '<button class="bank-card" data-action="open-bank" data-bank="' + b.id + '" data-origin="' + (origin || '') + '">' +
      '<div class="bank-icon tone-' + tone + '">' + ic('library') + '</div>' +
      '<div class="bank-info"><div class="bank-name">' + esc(b.name) + '</div>' +
      '<div class="bank-meta"><span><b>' + s.total + '</b> 题</span><span>·</span><span>已练 ' + s.seenQuestions + ' 题</span>' +
      (s.attempts ? '<span>·</span><span>正确率 ' + JX.pct(s.accuracy) + '</span>' : '') + '</div>' +
      '<div class="progress ' + (s.attempts && s.accuracy < 0.6 ? 'warm' : '') + '"><span style="width:' + Math.round(s.progress * 100) + '%"></span></div></div>' +
      ic('chevRight', 'chev') + '</button>';
  }

  /* ---------------- 页面：首页 ---------------- */
  function renderHome() {
    const g = JX.globalStats();
    const active = JX.latestActive();
    const banks = state.banks;
    const primaryBank = active ? banks.find(b => b.id === active.bankId) : banks[0];
    const primaryId = primaryBank ? primaryBank.id : '';
    const d = new Date();
    const week = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()];
    const hour = d.getHours();
    const greet = hour < 5 ? '夜深了' : hour < 11 ? '早上好' : hour < 14 ? '中午好' : hour < 18 ? '下午好' : '晚上好';
    let resume = '';
    if (active) {
      const done = Math.min(active.currentIndex || 0, active.qids.length);
      const total = active.qids.length;
      const p = total ? Math.round(done / total * 100) : 0;
      resume = '<section class="card resume-card"><div class="resume-top"><span class="eyebrow">' + ic('play', 'sm') + ' 上次练到</span><span class="tag gray">' + esc(JX.modeLabel(active.mode)) + '</span></div>' +
        '<div class="resume-title">' + esc(active.title || active.bankName) + '</div>' +
        '<div class="resume-desc">已完成 ' + done + ' / ' + total + ' 题 · 当前正确率 ' + (done ? JX.pct((active.correctCount || 0) / done) : '—') + '</div>' +
        '<div class="progress"><span style="width:' + p + '%"></span></div>' +
        '<div class="resume-foot"><span style="font-size:11px;color:var(--muted)">继续保持，稳稳进步</span><button class="btn btn-primary btn-sm" data-action="resume-session" data-session="' + active.id + '">继续答题' + ic('chevRight', 'sm') + '</button></div></section>';
    } else if (primaryBank) {
      const st = JX.bankStats(primaryBank.id);
      resume = '<section class="card resume-card"><div class="resume-top"><span class="eyebrow">' + ic('spark', 'sm') + ' 今日开练</span><span class="tag gray">共 ' + st.total + ' 题</span></div>' +
        '<div class="resume-title">' + esc(primaryBank.name) + '</div>' +
        '<div class="resume-desc">' + (st.seenQuestions ? '已练 ' + st.seenQuestions + ' / ' + st.total + ' 题，继续按顺序巩固' : '从第一题开始，按题库原顺序练习') + '</div>' +
        '<div class="progress"><span style="width:' + Math.round(st.progress * 100) + '%"></span></div>' +
        '<div class="resume-foot"><span style="font-size:11px;color:var(--muted)">无广告 · 随时暂停自动保存</span><button class="btn btn-primary btn-sm" data-action="start-seq" data-bank="' + primaryBank.id + '">开始顺序练习' + ic('chevRight', 'sm') + '</button></div></section>';
    } else {
      resume = '<section class="card resume-card"><div class="resume-top"><span class="eyebrow">' + ic('spark', 'sm') + ' 今日开练</span></div>' +
        '<div class="resume-title">开始你的第一组练习</div><div class="resume-desc">导入 Excel、CSV、JSON 或 TXT 题库，马上开始离线刷题。</div>' +
        '<div class="resume-foot"><button class="btn btn-primary btn-sm" data-action="pick-files">' + ic('upload', 'sm') + ' 导入题库</button><button class="btn btn-ghost btn-sm" data-action="download-template">查看模板</button></div></section>';
    }
    const recent = banks.slice(0, 3).map((b, i) => bankCard(b, i, 'home')).join('');
    const seqAction = primaryId ? 'start-seq' : 'pick-files';
    const randAction = primaryId ? 'start-random' : 'pick-files';
    return '<header class="hero"><div class="hero-top"><div class="brand-mark">' + ic('bookOpen', 'sm') + '</div><span class="brand-name">静学刷题</span><span class="hero-badge">无广告 · 可离线</span></div>' +
      '<div class="hero-date">' + (d.getMonth() + 1) + '月' + d.getDate() + '日 · ' + week + ' · ' + greet + '</div>' +
      '<h1>今天，也稳稳进步。</h1><p class="hero-sub">静学刷题，无扰专注。</p>' +
      '<div class="hero-stats"><div class="hero-stat"><b>' + g.todayAttempts + '</b><span>今日已练</span></div><div class="hero-stat"><b>' + (g.attempts ? JX.pct(g.accuracy) : '—') + '</b><span>累计正确率</span></div><div class="hero-stat"><b>' + g.wrong + '</b><span>错题待复习</span></div></div></header>' +
      '<div class="page home-page">' + resume +
      '<button class="paper-entry" data-action="open-mock-setup"><span class="paper-icon">' + ic('fileText') + '</span><span class="paper-txt"><b>模拟练习</b><span>自选题型与数量，随机抽题组成一套卷</span></span><span class="paper-arrow">' + ic('chevRight') + '</span></button>' +
      '<div class="quick-grid">' +
      '<button class="quick-item" data-action="' + seqAction + '" data-bank="' + primaryId + '"><span class="quick-icon tone-teal">' + ic('play') + '</span><span>顺序练习</span></button>' +
      '<button class="quick-item" data-action="' + randAction + '" data-bank="' + primaryId + '"><span class="quick-icon tone-blue">' + ic('shuffle') + '</span><span>乱序练习</span></button>' +
      '<button class="quick-item" data-action="go-memory-wrong"><span class="quick-icon tone-red">' + ic('refresh') + '</span>' + (g.wrong ? '<small>' + g.wrong + '</small>' : '') + '<span>错题重练</span></button>' +
      '<button class="quick-item" data-action="go-memory-points"><span class="quick-icon tone-amber">' + ic('target') + '</span><span>考点复习</span></button></div>' +
      '<div class="section-head"><h2>我的题库</h2><button class="text-btn" data-action="go" data-tab="banks">全部' + ic('chevRight', 'sm') + '</button></div>' +
      (recent || emptyBlock('library', '暂无题库内容', '请先导入题库，开始你的第一次练习吧。', 'pick-files', ic('upload', 'sm') + ' 导入题库')) +
      '<div class="tip-card">' + ic('shield', 'sm') + '<div>无广告。普通刷题完全离线；只有你主动使用 AI 智能导入时，才会访问自己配置的接口。</div></div></div>';
  }

  /* ---------------- 页面：题库 ---------------- */
  function renderBanks() {
    const cards = state.banks.map((b, i) => bankCard(b, i, 'banks')).join('');
    return '<div class="page"><div class="tab-title"><h1>题库</h1><p>导入你的题库，离线也能安心刷题</p></div>' +
      '<div class="btn-row" style="margin-bottom:8px"><button class="btn btn-primary" data-action="pick-files">' + ic('plus') + '导入题库</button><button class="btn btn-soft" data-action="open-ai-import">' + ic('spark', 'sm') + 'AI 智能导入</button></div>' +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 2px 13px"><span style="font-size:11.5px;color:var(--muted)">格式不固定？交给 AI 整理成题目</span><button class="text-btn" data-action="download-template" style="font-size:12px;padding:3px 2px">' + ic('download', 'sm') + '导入模板</button></div>' +
      (cards || emptyBlock('library', '暂无题库内容', '支持 Excel、CSV、JSON、TXT。也可以先下载导入模板，照着示例填写。', 'pick-files', ic('upload', 'sm') + ' 选择文件导入')) +
      '<details class="details-card"><summary><span style="display:flex;align-items:center;gap:7px">' + ic('info', 'sm') + ' 支持哪些题库格式？</span>' + ic('chevDown', 'sm') + '</summary><div class="details-body">' +
      '<p><span class="format-badge">XLSX</span><span class="format-badge">XLS</span><span class="format-badge">CSV</span><span class="format-badge">JSON</span><span class="format-badge">TXT</span></p>' +
      '<p>表格至少需要 <code>题干</code> 和 <code>正确答案</code> 两列；还可以有 <code>题型</code>、<code>解析</code>、<code>考点</code>、<code>选项A—选项H</code>、<code>原题号</code>。</p>' +
      '<p>多选题答案写成 <code>A,C</code> 或 <code>AC</code>；判断题答案写 <code>对</code> / <code>错</code>。没有“考点”列时，会按题干关键词自动归类。</p>' +
      '<p>可以一次选择多个文件。原文件只读，不会被修改；同名题库会自动加序号。</p>' +
      '<p><strong>普通导入</strong>按表头识别；列名不统一、选项挤在一格、文本题等格式混乱的内容，可以用 <strong>AI 智能导入</strong>：配置 OpenAI 兼容接口后，先由 AI 识别成标准题目并预览，确认后才入库。</p></div></details>' +
      '<div class="tip-card">' + ic('shield', 'sm') + '<div>普通导入和刷题不需要联网。AI 智能导入只在你主动点击时，把所选题库文本发送给你配置的 AI 服务；密钥仅保存在本机。</div></div></div>';
  }
  function renderBank() {
    const b = state.banks.find(x => x.id === view.bankId);
    if (!b) return renderBanks();
    const st = JX.bankStats(b.id);
    const seq = JX.findActiveSession(b.id, 'seq');
    const rnd = JX.findActiveSession(b.id, 'random');
    return topbar('题库详情') + '<div class="page">' +
      '<div class="bank-detail-head"><div class="bank-icon tone-teal">' + ic('library', 'lg') + '</div><div><h1>' + esc(b.name) + '</h1><div class="meta">' + st.total + ' 道题 · ' + esc(b.source || '本地导入') + ' · ' + JX.fmtTime(b.createdAt).slice(0, 10) + ' 导入</div></div></div>' +
      '<div class="stat-trio"><div class="stat-box"><b>' + st.seenQuestions + '/' + st.total + '</b><span>已练题数</span></div><div class="stat-box"><b>' + (st.attempts ? JX.pct(st.accuracy) : '—') + '</b><span>累计正确率</span></div><div class="stat-box"><b style="color:' + (st.wrong ? 'var(--red)' : 'var(--ink)') + '">' + st.wrong + '</b><span>待复习错题</span></div></div>' +
      '<div class="progress"><span style="width:' + Math.round(st.progress * 100) + '%"></span></div>' +
      '<div class="action-stack" style="margin-top:16px">' +
      '<button class="btn btn-primary" data-action="start-seq" data-bank="' + b.id + '">' + ic('play') + '<span class="btn-main">' + (seq ? '继续顺序练习' : '顺序练习') + '</span><span class="btn-sub">' + (seq ? '已答 ' + Math.min(seq.currentIndex || 0, seq.qids.length) + ' / ' + seq.qids.length : '按题库原顺序') + '</span></button>' +
      (seq ? '<button class="text-btn" data-action="restart-seq" data-bank="' + b.id + '">' + ic('refresh', 'sm') + '重新开始顺序练习</button>' : '') +
      '<button class="btn btn-ghost" data-action="start-random" data-bank="' + b.id + '">' + ic('shuffle') + '<span class="btn-main">' + (rnd ? '继续乱序练习' : '乱序练习') + '</span><span class="btn-sub">' + (rnd ? '已答 ' + Math.min(rnd.currentIndex || 0, rnd.qids.length) + ' / ' + rnd.qids.length : '随机打乱题目顺序') + '</span></button>' +
      (rnd ? '<button class="text-btn" data-action="restart-random" data-bank="' + b.id + '">' + ic('refresh', 'sm') + '换一套乱序题</button>' : '') +
      '<button class="btn btn-ghost" data-action="open-mock-setup" data-bank="' + b.id + '">' + ic('fileText') + '<span class="btn-main">模拟组卷</span><span class="btn-sub">自选题型与数量</span></button>' +
      '</div>' +
      '<details class="details-card"><summary><span style="display:flex;align-items:center;gap:7px">' + ic('info', 'sm') + ' 练习规则</span>' + ic('chevDown', 'sm') + '</summary><div class="details-body"><p>顺序练习按题库原顺序出题；乱序练习会把本套题目随机打乱。退出后进度自动保存，可在首页继续。</p><p>答错的题会自动进入“记忆 · 错题本”；之后连续答对 2 次，或手动标记为“已掌握”，会移入已掌握。</p></div></details>' +
      '<button class="danger-link" data-action="delete-bank" data-bank="' + b.id + '">' + ic('trash', 'sm') + '删除这个题库</button></div>';
  }

  /* ---------------- 页面：记忆 ---------------- */
  function memoryQuestionCard(q, mode) {
    const st = JX.statsOf(q.id);
    const bank = state.banks.find(b => b.id === q.bankId);
    const acc = st.seen ? st.correct / st.seen : 0;
    let idxCls, idxText;
    if (mode === 'mastered') { idxCls = 'ok'; idxText = '✓'; }
    else if (mode === 'star') { idxCls = 'star'; idxText = '★'; }
    else { idxCls = st.wrong >= 2 ? 'bad' : 'warm'; idxText = String(st.wrong); }
    const meta = mode === 'star'
      ? '<span>作答 ' + st.seen + ' 次</span><span>' + (st.seen ? '正确率 ' + JX.pct(acc) : '尚未作答') + '</span>'
      : '<span>错 ' + st.wrong + ' 次</span><span>正确率 ' + JX.pct(acc) + '</span>';
    return '<button class="memory-card" data-action="open-review" data-q="' + q.id + '"><span class="memory-index ' + idxCls + '">' + idxText + '</span><div class="memory-main"><div class="memory-q">' + esc(q.stem) + '</div><div class="memory-meta"><span>' + esc(bank ? bank.name : '题库已删除') + '</span><span class="dot"></span><span class="tag teal">' + esc(q.point || '综合知识') + '</span>' + meta + '</div></div>' + ic('chevRight', 'chev') + '</button>';
  }
  function bankTone(bankId) {
    const idx = state.banks.findIndex(b => b.id === bankId);
    return ['teal', 'blue', 'amber', 'purple'][idx >= 0 ? idx % 4 : 0];
  }
  function groupQuestionsByBank(questions) {
    const groups = new Map();
    state.banks.forEach(b => groups.set(b.id, { bankId: b.id, bankName: b.name, items: [] }));
    questions.forEach(q => {
      if (!groups.has(q.bankId)) groups.set(q.bankId, { bankId: q.bankId, bankName: '题库已删除', items: [] });
      groups.get(q.bankId).items.push(q);
    });
    return [...groups.values()].filter(g => g.items.length > 0);
  }
  function bankGroupHead(bankId, sub, isOpen) {
    const bank = state.banks.find(b => b.id === bankId);
    return '<button type="button" class="bank-group-head" data-action="toggle-bank-group" data-bank="' + bankId + '" aria-expanded="' + (isOpen ? 'true' : 'false') + '"><span class="group-icon tone-' + bankTone(bankId) + '">' + ic('library', 'sm') + '</span><span class="group-info"><span class="group-name">' + esc(bank ? bank.name : '题库已删除') + '</span><span class="group-sub">' + esc(sub) + '</span></span><span class="group-arrow">' + ic('chevDown', 'sm') + '</span></button>';
  }
  function bankGroupBtn(action, bankId, label) {
    return '<button class="group-btn" data-action="' + action + '" data-bank="' + bankId + '">' + ic('play', 'sm') + '<span>' + esc(label) + '</span></button>';
  }
  const LAB_SETTINGS_KEY = 'jx_lab_settings_v1';
  function getLabSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(LAB_SETTINGS_KEY) || '{}');
      return { shuffleOptions: !!saved.shuffleOptions };
    } catch (e) { return { shuffleOptions: false }; }
  }
  function saveLabSettings(settings) {
    try { localStorage.setItem(LAB_SETTINGS_KEY, JSON.stringify({ shuffleOptions: !!settings.shuffleOptions })); return true; }
    catch (e) { return false; }
  }
  function labSummary() {
    return getLabSettings().shuffleOptions ? '选项乱序已开启 · 点这里管理' : '默认关闭 · 选项乱序等实验功能';
  }
  const AUTHOR_GITHUB_URL = 'https://github.com/Hang1818';
  const PROJECT_UPDATE_URL = 'https://github.com/Hang1818/jingxue-quiz/releases/latest';
  function openExternalLink(url) {
    if (window.Harmony && typeof window.Harmony.openExternal === 'function') { window.Harmony.openExternal(url); return; }
    if (window.Android && typeof window.Android.openExternal === 'function') { window.Android.openExternal(url); return; }
    const opened = window.open(url, '_blank', 'noopener');
    if (!opened) location.href = url;
  }
  function displayOptionsFor(q, session) {
    const options = q.options || [];
    if (!getLabSettings().shuffleOptions || q.type === 'judge' || options.length < 3) return options;
    let seed = 2166136261;
    const seedText = String((session && session.id) || '') + '|' + q.id;
    for (let i = 0; i < seedText.length; i++) { seed ^= seedText.charCodeAt(i); seed = Math.imul(seed, 16777619); }
    const arranged = options.slice();
    for (let i = arranged.length - 1; i > 0; i--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const j = seed % (i + 1);
      const temp = arranged[i]; arranged[i] = arranged[j]; arranged[j] = temp;
    }
    if (arranged.every((o, i) => o.key === options[i].key)) arranged.push(arranged.shift());
    return arranged;
  }
  function openLabModal() {
    const settings = getLabSettings();
    openModal('<h2>开发者实验室</h2><p class="sheet-desc">实验性功能默认关闭，需要时手动打开；可随时关闭，不会改动题库原文件。</p>' +
      '<div class="lab-item"><div class="lab-info"><b>选项乱序</b><span>答题时打乱单选题、多选题的选项展示顺序；判断题保持“正确 / 错误”顺序。选项字母跟随原选项内容，本次练习中每道题的展示顺序保持稳定，不影响答案判定与做题记录。</span></div>' +
      '<label class="toggle" aria-label="选项乱序开关"><input type="checkbox" id="labShuffleOptions" ' + (settings.shuffleOptions ? 'checked' : '') + '><span class="toggle-slider"></span></label></div>' +
      '<p class="form-tip">默认关闭。只改变答题页的选项展示顺序，不改变题库原文和题目顺序；题目顺序仍由“顺序 / 乱序练习”决定。</p>' +
      '<div class="sheet-actions"><button class="btn btn-primary btn-block" data-action="lab-save">保存</button><button class="btn btn-ghost btn-block" data-action="close-modal">取消</button></div>');
  }
  function renderMemory() {
    const g = JX.globalStats();
    const tab = ui.memoryTab || 'wrong';
    let body = '';
    if (tab === 'wrong') {
      const wrong = JX.wrongList(), mastered = JX.masteredList();
      body = '<div class="memory-toolbar"><div class="hint">按题库收起，点开某题库再查看或重练该题库的错题；标了“重点记忆”的题不会自动移出。</div></div>';
      const groups = groupQuestionsByBank([...wrong, ...mastered]);
      if (!groups.length) {
        body += emptyBlock('refresh', '暂无错题记录', '完成练习后，错题会自动归集于此；普通错题连续答对 2 次或手动斩掉后可移入已掌握。');
      } else {
        body += groups.map(group => {
          const w = wrong.filter(q => q.bankId === group.bankId);
          const m = mastered.filter(q => q.bankId === group.bankId);
          const sub = '待复习 ' + w.length + ' 题 · 已掌握 ' + m.length + ' 题';
          const isOpen = !!ui.openGroups[tab + ':' + group.bankId];
          const content = isOpen ? '<div class="bank-group-body">' +
            (w.length ? '<div class="bank-group-actions">' + bankGroupBtn('start-wrong', group.bankId, '重练本组错题') + '</div>' : '') +
            '<div class="bank-group-items">' + w.map(q => memoryQuestionCard(q, 'wrong')).join('') +
            (m.length ? '<div class="subgroup-label">已掌握（' + m.length + '）</div>' + m.map(q => memoryQuestionCard(q, 'mastered')).join('') : '') + '</div></div>' : '';
          return '<section class="bank-group' + (isOpen ? ' open' : '') + '" data-bank="' + group.bankId + '">' + bankGroupHead(group.bankId, sub, isOpen) + content + '</section>';
        }).join('');
      }
    } else if (tab === 'weak') {
      const weak = JX.weakList();
      body = '<div class="memory-toolbar"><div class="hint">按题库收起，点开某题库查看该题库的易错题并单独重练。作答 2 次以上且正确率低于 70%，或累计答错 2 次，会自动进入易错题。</div></div>';
      if (!weak.length) body += emptyBlock('target', '暂无易错题', '练习中反复出错的题会自动沉淀在这里。先把各题库错题本里的题目弄懂，再来巩固。');
      else body += groupQuestionsByBank(weak).map(group => {
        const isOpen = !!ui.openGroups[tab + ':' + group.bankId];
        const content = isOpen ? '<div class="bank-group-body"><div class="bank-group-actions">' + bankGroupBtn('start-weak', group.bankId, '重练本组易错题') + '</div><div class="bank-group-items">' + group.items.map(q => memoryQuestionCard(q, 'weak')).join('') + '</div></div>' : '';
        return '<section class="bank-group' + (isOpen ? ' open' : '') + '" data-bank="' + group.bankId + '">' + bankGroupHead(group.bankId, '易错题 ' + group.items.length + ' 题', isOpen) + content + '</section>';
      }).join('');
    } else if (tab === 'starred') {
      const starred = JX.starredList();
      body = '<div class="memory-toolbar"><div class="hint">按题库收起，点开某题库查看该题库的重点题并单独重练；答对不会自动取消，要你亲手“斩掉”或取消重点。</div></div>';
      if (!starred.length) body += emptyBlock('star', '暂无重点记忆', '正常刷题时，点题目上方的“重点记忆”，还需要反复记的题会按题库集中到这里。');
      else body += groupQuestionsByBank(starred).map(group => {
        const isOpen = !!ui.openGroups[tab + ':' + group.bankId];
        const content = isOpen ? '<div class="bank-group-body"><div class="bank-group-actions">' + bankGroupBtn('start-starred', group.bankId, '重练本组重点') + '</div><div class="bank-group-items">' + group.items.map(q => memoryQuestionCard(q, 'star')).join('') + '</div></div>' : '';
        return '<section class="bank-group' + (isOpen ? ' open' : '') + '" data-bank="' + group.bankId + '">' + bankGroupHead(group.bankId, '重点记忆 ' + group.items.length + ' 题', isOpen) + content + '</section>';
      }).join('');
    } else {
      const points = JX.pointsStats();
      body = '<div class="memory-toolbar"><div class="hint">按题库收起，点开某题库查看它的考点；同一考点在不同题库中分开计算，薄弱考点排在前面。</div></div>';
      if (!points.length) body += emptyBlock('target', '暂无考点', '导入题库后，这里会按题库汇总考点。');
      else {
        body += groupQuestionsByBank(state.questions).map(group => {
          const list = points.filter(p => p.bankId === group.bankId);
          if (!list.length) return '';
          const weakCount = list.filter(p => p.attempts > 0 && p.accuracy < 0.7).length;
          const sub = list.length + ' 个考点' + (weakCount ? ' · 待加强 ' + weakCount + ' 个' : '');
          const isOpen = !!ui.openGroups[tab + ':' + group.bankId];
          const cards = list.map(gp => {
            const cls = gp.attempts === 0 ? '' : gp.accuracy < 0.7 ? 'weak' : 'good';
            return '<button class="point-card" data-action="open-point" data-point="' + esc(gp.point) + '" data-bank="' + gp.bankId + '"><div class="point-top"><span class="point-icon">' + ic('target', 'sm') + '</span><span class="point-name">' + esc(gp.point) + '</span><span class="point-pct ' + cls + '">' + (gp.attempts ? JX.pct(gp.accuracy) : '—') + '</span></div>' +
              '<div class="progress ' + (gp.attempts && gp.accuracy < 0.7 ? 'red' : '') + '"><span style="width:' + Math.round(gp.seenQuestions / Math.max(1, gp.total) * 100) + '%"></span></div>' +
              '<div class="point-foot"><span>已练 ' + gp.seenQuestions + ' / ' + gp.total + ' 题</span><span>' + (gp.attempts ? '答对 ' + gp.correct + ' / ' + gp.attempts + ' 次 · ' + gp.status : gp.status) + '</span></div></button>';
          }).join('');
          return '<section class="bank-group' + (isOpen ? ' open' : '') + '" data-bank="' + group.bankId + '">' + bankGroupHead(group.bankId, sub, isOpen) + (isOpen ? '<div class="bank-group-body"><div class="bank-group-items">' + cards + '</div></div>' : '') + '</section>';
        }).join('');
      }
    }
    return '<div class="page"><div class="tab-title"><h1>记忆</h1><p>题库按组叠放，点开哪套就看哪套的题目与考点</p></div>' +
      '<div class="memory-summary"><div class="memory-tile"><div class="num"><b style="color:var(--red)">' + g.wrong + '</b><span>题</span></div><div class="label">错题待复习</div></div><div class="memory-tile"><div class="num"><b style="color:var(--amber)">' + g.weak + '</b><span>题</span></div><div class="label">易错题</div></div><div class="memory-tile"><div class="num"><b style="color:#C47C0B">' + g.starred + '</b><span>题</span></div><div class="label">重点记忆</div></div><div class="memory-tile"><div class="num"><b style="color:var(--blue)">' + g.points + '</b><span>个</span></div><div class="label">记忆考点</div></div></div>' +
      '<div class="segmented"><button class="seg-item ' + (tab === 'wrong' ? 'active' : '') + '" data-action="memory-tab" data-tab="wrong">错题本</button><button class="seg-item ' + (tab === 'weak' ? 'active' : '') + '" data-action="memory-tab" data-tab="weak">易错题</button><button class="seg-item ' + (tab === 'starred' ? 'active' : '') + '" data-action="memory-tab" data-tab="starred">重点记忆</button><button class="seg-item ' + (tab === 'points' ? 'active' : '') + '" data-action="memory-tab" data-tab="points">考点</button></div>' +
      body + '</div>';
  }
  function renderPoint() {
    const bankId = view.bankId || '';
    const qs = JX.pointQuestions(view.point, bankId);
    const gp = JX.pointsStats(bankId || null).find(x => x.point === view.point);
    if (!gp && !qs.length) return renderMemory();
    const bank = state.banks.find(b => b.id === bankId);
    const rows = qs.map(q => {
      const st = JX.statsOf(q.id);
      const dot = st.seen > 0 ? (st.lastCorrect ? 'ok' : 'bad') : '';
      return '<button class="q-row" data-action="open-review" data-q="' + q.id + '"><span class="q-status ' + dot + '"></span><span class="t">' + esc(q.num) + '. ' + esc(q.stem) + '</span>' + (st.seen ? '<span style="font-size:10.5px;color:' + (st.lastCorrect ? 'var(--green)' : 'var(--red)') + ';flex:none">' + (st.lastCorrect ? '最近答对' : '最近答错') + '</span>' : '') + '</button>';
    }).join('');
    return topbar('考点详情') + '<div class="page"><div class="point-detail-hero"><h1>' + esc(view.point) + '</h1><p>' + esc(bank ? bank.name : '题库') + ' · 共 ' + gp.total + ' 道题 · 已练 ' + gp.seenQuestions + ' 题 · 状态：' + gp.status + '</p>' +
      '<div class="point-detail-stats"><div><b>' + (gp.attempts ? JX.pct(gp.accuracy) : '—') + '</b><span>累计正确率</span></div><div><b>' + gp.correct + ' / ' + gp.attempts + '</b><span>答对 / 作答</span></div><div><b style="color:' + (gp.wrong > 0 ? 'var(--red)' : 'var(--ink)') + '">' + gp.wrong + '</b><span>累计答错</span></div></div>' +
      '<div class="progress ' + (gp.attempts && gp.accuracy < 0.7 ? 'red' : '') + '" style="margin-top:14px"><span style="width:' + Math.round(gp.seenQuestions / Math.max(1, gp.total) * 100) + '%"></span></div></div>' +
      '<div class="section-head"><h2>包含题目</h2><span style="font-size:11.5px;color:var(--muted)">' + qs.length + ' 题 · 仅本题库 · 点击看解析</span></div>' + rows + '</div>' +
      '<div class="action-bar"><button class="btn btn-primary btn-block" data-action="start-point" data-point="' + esc(view.point) + '">' + ic('play') + ' 练习本题库该考点</button></div>';
  }

  /* ---------------- 页面：练习（含答题卡） ---------------- */
  function attemptForSessionQuestion(session, qid) {
    for (let i = state.attempts.length - 1; i >= 0; i--) {
      const a = state.attempts[i];
      if (a.sessionId === session.id && a.questionId === qid) return a;
    }
    return null;
  }
  function firstUnansweredIndex(session) {
    for (let i = 0; i < session.qids.length; i++) if (!attemptForSessionQuestion(session, session.qids[i])) return i;
    return -1;
  }
  function nextUnansweredIndex(session, from) {
    const total = session.qids.length;
    for (let step = 1; step <= total; step++) {
      const i = (from + step) % total;
      if (!attemptForSessionQuestion(session, session.qids[i])) return i;
    }
    return -1;
  }
  function allAnswered(session) { return (session.currentIndex || 0) >= session.qids.length; }
  function currentPracticeIndex(session) {
    let idx = view.practiceIndex;
    if (!Number.isInteger(idx) || idx < 0 || idx >= session.qids.length) {
      idx = firstUnansweredIndex(session);
      if (idx < 0) idx = Math.max(0, session.qids.length - 1);
    }
    return idx;
  }
  function renderPracticeView() {
    const s = JX.activeSessionById(view.sessionId);
    if (!s) return topbar('练习') + '<div class="page">' + emptyBlock('info', '练习记录不存在', '请返回题库重新开始。') + '</div>';
    const total = s.qids.length;
    const idx = currentPracticeIndex(s);
    view.practiceIndex = idx;
    const q = state.questionMap.get(s.qids[idx]);
    if (!q) return topbar('练习') + '<div class="page">' + emptyBlock('info', '题目数据缺失', '这道题所在的题库可能已被删除，请返回重新选择。') + '</div>';
    const attempt = attemptForSessionQuestion(s, q.id);
    const answered = !!attempt;
    const picked = answered ? attempt.chosen.split('') : (ui.pick || []);
    const shownOptions = displayOptionsFor(q, s);
    let optsHtml = '';
    shownOptions.forEach(o => {
      const isPick = picked.includes(o.key), right = q.answer.includes(o.key);
      let cls = 'option';
      if (answered) {
        cls += ' submitted';
        if (right) cls += ' correct';
        if (isPick && !right) cls += ' wrong';
      } else if (isPick) cls += ' selected';
      const keyTxt = q.type === 'judge' ? (o.key === 'A' ? '✓' : '✕') : o.key;
      const mark = answered ? (right ? ic('check', 'sm') : isPick ? ic('x', 'sm') : '') : '';
      optsHtml += '<button class="' + cls + '" data-action="pick-option" data-key="' + o.key + '" ' + (answered ? 'disabled' : '') + '><span class="opt-key">' + keyTxt + '</span><span class="opt-text">' + esc(o.text) + '</span><span class="opt-mark">' + mark + '</span></button>';
    });
    const hint = q.type === 'multiple' ? '多选题 · 请选出所有正确选项' : q.type === 'judge' ? '判断题 · 请选择“正确”或“错误”' : '单选题 · 请选择一个答案';
    const typeTone = q.type === 'multiple' ? 'blue' : q.type === 'judge' ? 'amber' : 'teal';
    const qBank = state.banks.find(b => b.id === q.bankId);
    const headerTitle = (s.mode === 'point' || s.mode === 'wrong' || s.mode === 'weak' || s.mode === 'starred') ? (s.title || JX.modeLabel(s.mode)) : (JX.modeLabel(s.mode) + (s.point ? ' · ' + s.point : ''));
    const st = JX.statsOf(q.id);
    const markRow = '<div class="mark-row"><button class="mark-btn star ' + (st.starred ? 'active' : '') + '" data-action="toggle-star" data-q="' + q.id + '" aria-pressed="' + (st.starred ? 'true' : 'false') + '" aria-label="切换重点记忆标记">' + ic('star', 'sm') + '<span>' + (st.starred ? '已标重点' : '重点记忆') + '</span></button><button class="mark-btn done ' + (st.mastered ? 'active' : '') + '" data-action="toggle-mastered" data-q="' + q.id + '" aria-pressed="' + (st.mastered ? 'true' : 'false') + '" aria-label="切换斩掉标记">' + ic('check', 'sm') + '<span>' + (st.mastered ? '已斩掉' : '斩掉') + '</span></button></div>';
    let fbHtml = '';
    if (answered) {
      const isCorrect = attempt.isCorrect;
      const yourTxt = JX.answerDisplay(q.type, attempt.chosen);
      const correctTxt = JX.answerDisplay(q.type, q.answer);
      fbHtml = '<div class="feedback ' + (isCorrect ? 'good' : 'bad') + '" id="feedback"><div class="fb-head"><span class="fb-icon">' + (isCorrect ? ic('check', 'sm') : ic('x', 'sm')) + '</span>' + (isCorrect ? '回答正确' : '回答错误') + '</div>' +
        '<div class="fb-ans">正确答案 <span class="correct-text">' + esc(correctTxt) + '</span>' + (isCorrect ? '' : '　·　你的答案 <span class="wrong-text">' + esc(yourTxt) + '</span>') + '</div>' +
        '<div class="explain"><div class="explain-title">' + ic('fileText', 'sm') + ' 答案解析</div><div class="explain-text">' + esc(q.explanation || '本题暂无解析。') + '</div></div>' +
        '<div class="fb-point">' + ic('target', 'sm') + ' 考点：' + esc(q.point || '综合知识') + '</div></div>';
    }
    const actions = answered
      ? '<button class="btn btn-ghost" data-action="back">退出</button><button class="btn btn-primary" data-action="next-question">' + (allAnswered(s) ? '查看答题报告' : '下一题') + ic('chevRight', 'sm') + '</button>'
      : '<button class="btn btn-ghost" data-action="back">退出</button><button class="btn btn-primary" id="submitBtn" data-action="submit-answer" ' + (picked.length ? '' : 'disabled') + '>确认答案</button>';
    const progress = total ? Math.round(((s.currentIndex || 0) / total) * 100) : 0;
    return '<header class="practice-top"><button class="icon-btn" data-action="back" aria-label="返回">' + ic('arrowLeft', 'lg') + '</button><div class="topbar-title" title="' + esc(headerTitle) + '">' + esc(headerTitle) + '</div><div class="topbar-right"><button class="sheet-btn" data-action="open-answer-sheet" aria-label="打开答题卡">' + ic('grid', 'sm') + ' 答题卡</button></div></header>' +
      '<div class="practice-progress"><div class="meta"><span>第 <b>' + (idx + 1) + '</b> / ' + total + ' 题</span><span>已答 ' + (s.currentIndex || 0) + ' / ' + total + '</span></div><div class="progress"><span style="width:' + progress + '%"></span></div></div>' +
      '<div class="practice-body"><div class="q-card"><div class="q-tags"><span class="tag ' + typeTone + '">' + esc(JX.typeLabel(q)) + '</span><span class="tag teal">' + esc(q.point || '综合知识') + '</span>' + (qBank ? '<span class="tag gray">' + esc(qBank.name) + '</span>' : '') + '<span class="q-num">' + (q.num ? '原题 ' + esc(q.num) : '') + '</span></div>' +
      markRow + '<div class="q-stem">' + esc(q.stem) + '</div><div class="q-hint">' + hint + '</div><div class="options">' + optsHtml + '</div></div>' + fbHtml + '</div>' +
      '<div class="action-bar">' + actions + '</div>';
  }
  function refreshChoiceUI() {
    if (view.name !== 'practice') return;
    document.querySelectorAll('#app .option[data-action="pick-option"]').forEach(el => {
      el.classList.toggle('selected', ui.pick.includes(el.dataset.key));
    });
    const btn = document.getElementById('submitBtn');
    if (btn) btn.disabled = ui.pick.length === 0;
  }
  function openAnswerSheet() {
    if (view.name !== 'practice') return;
    const s = JX.activeSessionById(view.sessionId);
    if (!s) return;
    const total = s.qids.length, currentIdx = currentPracticeIndex(s);
    let ok = 0, bad = 0, todo = 0, items = '';
    s.qids.forEach((qid, i) => {
      const a = attemptForSessionQuestion(s, qid);
      let cls = 'ans-num', label = '未做';
      if (a) {
        if (a.isCorrect) { cls += ' ok'; ok++; label = '已做'; }
        else { cls += ' bad'; bad++; label = '做错'; }
      } else { cls += ' todo'; todo++; }
      if (i === currentIdx) cls += ' current';
      items += '<button class="' + cls + '" data-action="jump-question" data-index="' + i + '" aria-label="第 ' + (i + 1) + ' 题，' + label + (i === currentIdx ? '，当前题' : '') + '">' + (i + 1) + '</button>';
    });
    openModal('<h2>答题卡</h2><p class="sheet-desc">' + esc(s.title || JX.modeLabel(s.mode)) + ' · 共 ' + total + ' 题 · 已答 ' + (s.currentIndex || 0) + ' 题</p>' +
      '<div class="answer-legend"><span><i class="legend-dot ok"></i>已做 <b>' + ok + '</b></span><span><i class="legend-dot bad"></i>做错 <b>' + bad + '</b></span><span><i class="legend-dot todo"></i>未做 <b>' + todo + '</b></span></div>' +
      '<div class="answer-grid">' + items + '</div>' +
      '<p class="form-tip">点击题号可跳转；绿=已做（答对），红=做错，灰=未做；蓝框为当前题。</p>' +
      '<div class="sheet-actions"><button class="btn btn-ghost btn-block" data-action="close-modal">返回答题</button></div>');
  }

  /* ---------------- 页面：练习报告 ---------------- */
  function renderSummaryView(s) {
    const total = s.qids.length;
    const correct = s.correctCount || 0;
    const score = total ? Math.round(correct / total * 100) : 0;
    const duration = Math.max(0, (s.finishedAt || Date.now()) - s.startedAt);
    const wrongAttempts = state.attempts.filter(a => a.sessionId === s.id && !a.isCorrect);
    const title = score >= 90 ? '太稳了，继续保持' : score >= 70 ? '不错，再巩固一下' : '错题已帮你记下';
    const wrongHtml = wrongAttempts.map(a => {
      const questionExists = state.questionMap.has(a.questionId);
      return '<button class="wrong-item" style="display:block;width:100%;text-align:left" data-action="open-review" data-q="' + a.questionId + '"' + (questionExists ? '' : ' disabled') + '><div class="q">' + esc(a.stem) + '</div><div class="ans"><span>你的答案 <b>' + esc(JX.answerDisplay(a.type, a.chosen)) + '</b></span><span>正确答案 <b class="good">' + esc(JX.answerDisplay(a.type, a.answer)) + '</b></span><span>' + esc(a.point || '') + '</span></div></button>';
    }).join('');
    const actions = wrongAttempts.length
      ? '<button class="btn btn-primary btn-block" data-action="review-session" data-session="' + s.id + '">' + ic('refresh') + '只练本次错题（' + wrongAttempts.length + '）</button><button class="btn btn-ghost btn-block" data-action="repeat-session" data-session="' + s.id + '">' + ic('play') + '再练一组</button><button class="btn btn-ghost btn-block" data-action="back-summary" data-session="' + s.id + '">返回</button>'
      : '<button class="btn btn-primary btn-block" data-action="repeat-session" data-session="' + s.id + '">' + ic('play') + '再来一组</button><button class="btn btn-ghost btn-block" data-action="back-summary" data-session="' + s.id + '">返回</button>';
    return topbar('练习报告') + '<div class="page"><div class="summary-hero"><div class="score-ring" style="--pct:' + score + '"><div class="score-inner"><b>' + score + '%</b><span>本次正确率</span></div></div>' +
      '<h1>' + title + '</h1><p>' + esc(s.title || JX.modeLabel(s.mode)) + ' · 共 ' + total + ' 题</p>' +
      '<div class="summary-stats"><div class="summary-stat"><b style="color:var(--green)">' + correct + '</b><span>答对</span></div><div class="summary-stat"><b style="color:var(--red)">' + Math.max(0, total - correct) + '</b><span>答错</span></div><div class="summary-stat"><b>' + JX.fmtDuration(duration) + '</b><span>用时</span></div></div></div>' +
      '<div class="summary-actions">' + actions + '</div>' +
      (wrongAttempts.length ? '<div class="wrong-review"><h2>本次错题（' + wrongAttempts.length + '）</h2>' + wrongHtml + '</div>' : '') + '</div>';
  }

  /* ---------------- 页面：题目回顾 ---------------- */
  function renderReview() {
    const q = state.questionMap.get(view.qid);
    if (!q) return topbar('题目回顾') + '<div class="page">' + emptyBlock('info', '题目不存在', '这道题可能已随题库一起被删除。') + '</div>';
    const st = JX.statsOf(q.id);
    const bank = state.banks.find(b => b.id === q.bankId);
    const typeTone = q.type === 'multiple' ? 'blue' : q.type === 'judge' ? 'amber' : 'teal';
    const optsHtml = q.options.map(o => {
      let cls = 'option submitted';
      const right = q.answer.includes(o.key);
      if (right) cls += ' correct';
      else if (st.seen > 0 && !st.lastCorrect && st.lastChoice && st.lastChoice.includes(o.key)) cls += ' wrong';
      return '<div class="' + cls + '"><span class="opt-key">' + (q.type === 'judge' ? (o.key === 'A' ? '✓' : '✕') : o.key) + '</span><span class="opt-text">' + esc(o.text) + '</span><span class="opt-mark">' + (right ? ic('check', 'sm') : '') + '</span></div>';
    }).join('');
    const markRow = '<div class="mark-row"><button class="mark-btn star ' + (st.starred ? 'active' : '') + '" data-action="toggle-star" data-q="' + q.id + '" aria-pressed="' + (st.starred ? 'true' : 'false') + '">' + ic('star', 'sm') + '<span>' + (st.starred ? '已标重点' : '重点记忆') + '</span></button></div>';
    const actions = '<button class="btn ' + (st.mastered ? 'btn-soft' : 'btn-primary') + ' btn-block" data-action="toggle-mastered" data-q="' + q.id + '">' + (st.mastered ? '重新加入错题本' : '标记为已掌握') + '</button><button class="btn btn-ghost btn-block" data-action="back">返回</button>';
    return topbar('题目回顾') + '<div class="page"><div class="review-meta"><span class="tag ' + typeTone + '">' + esc(JX.typeLabel(q)) + '</span><span class="tag teal">' + esc(q.point || '综合知识') + '</span>' + (bank ? '<span class="tag gray">' + esc(bank.name) + '</span>' : '') + (q.num ? '<span class="tag gray">原题 ' + esc(q.num) + '</span>' : '') + '</div>' +
      markRow + '<div class="q-card"><div class="q-stem">' + esc(q.stem) + '</div><div class="options">' + optsHtml + '</div></div>' +
      '<div class="review-stats"><div class="review-stat"><b>' + st.seen + '</b><span>作答次数</span></div><div class="review-stat"><b>' + st.correct + '</b><span>答对次数</span></div><div class="review-stat"><b>' + (st.seen ? JX.pct(st.correct / st.seen) : '—') + '</b><span>正确率</span></div><div class="review-stat"><b>' + st.streak + '</b><span>连续答对</span></div></div>' +
      '<div class="review-answer"><div class="label">正确答案</div><div class="val">' + esc(JX.answerDisplay(q.type, q.answer)) + '</div></div>' +
      '<div class="explain" style="margin-top:12px;background:#fff;border:1px solid var(--line)"><div class="explain-title">' + ic('fileText', 'sm') + ' 答案解析</div><div class="explain-text">' + esc(q.explanation || '本题暂无解析。') + '</div></div>' +
      '<div class="summary-actions">' + actions + '</div></div>';
  }

  /* ---------------- 页面：我的 ---------------- */
  function renderMe() {
    const g = JX.globalStats();
    return '<div class="page"><div class="profile-hero"><span class="eyebrow">' + ic('shield', 'sm') + ' 本地存储 · 无广告</span><h1>你的学习，<br>只属于你。</h1><p>所有题库、作答与记忆，仅保存在本机。</p>' +
      '<div class="profile-stats"><div class="profile-stat"><b>' + g.attempts + '</b><span>累计作答</span></div><div class="profile-stat"><b>' + (g.attempts ? JX.pct(g.accuracy) : '—') + '</b><span>正确率</span></div><div class="profile-stat"><b>' + g.studyDays + '</b><span>学习天数</span></div><div class="profile-stat"><b>' + g.streak + '</b><span>连续学习</span></div></div></div>' +
      '<div class="profile-section"><div class="profile-section-title">做题记录</div><div class="profile-list">' +
      '<button class="profile-row" data-action="export-records"><span class="icon-tile tone-blue">' + ic('download', 'sm') + '</span><span class="txt"><b>导出做题记录</b><span>' + (g.attempts ? '已记录 ' + g.attempts + ' 次作答 · Excel / CSV / JSON' : '完成练习后，可导出 Excel / CSV / JSON') + '</span></span>' + ic('chevRight', 'chev') + '</button>' +
      '<button class="profile-row" data-action="pick-files"><span class="icon-tile tone-teal">' + ic('upload', 'sm') + '</span><span class="txt"><b>导入题库</b><span>Excel / CSV / JSON / TXT，支持多选</span></span>' + ic('chevRight', 'chev') + '</button></div></div>' +
      '<div class="profile-section"><div class="profile-section-title">题库与数据</div><div class="profile-list">' +
      '<button class="profile-row" data-action="open-ai-settings"><span class="icon-tile tone-purple">' + ic('spark', 'sm') + '</span><span class="txt"><b>AI 智能导入接口</b><span>' + esc(aiSettingsSummary()) + '</span></span>' + ic('chevRight', 'chev') + '</button>' +
      '<button class="profile-row" data-action="download-template"><span class="icon-tile tone-amber">' + ic('download', 'sm') + '</span><span class="txt"><b>下载题库导入模板</b><span>带示例与填写说明的 Excel 模板</span></span>' + ic('chevRight', 'chev') + '</button>' +
      (g.attempts ? '<button class="profile-row danger" data-action="clear-records"><span class="icon-tile tone-red">' + ic('trash', 'sm') + '</span><span class="txt"><b>清空做题记录</b><span>保留题库，清除作答、错题与重点记忆和练习汇总</span></span>' + ic('chevRight', 'chev') + '</button>' : '') +
      '</div></div>' +
      '<div class="profile-section"><div class="profile-section-title">开发者实验室</div><div class="profile-list">' +
      '<button class="profile-row" data-action="open-lab"><span class="icon-tile tone-purple">' + ic('flask', 'sm') + '</span><span class="txt"><b>开发者实验室</b><span>' + esc(labSummary()) + '</span></span>' + ic('chevRight', 'chev') + '</button>' +
      '</div></div>' +
      '<div class="profile-section"><div class="profile-section-title">关于作者</div><div class="profile-list">' +
      '<button class="profile-row" data-action="open-author"><span class="icon-tile tone-blue">' + ic('user', 'sm') + '</span><span class="txt"><b>GitHub · @Hang1818</b><span>作者主页 · 欢迎 Star、Issue 和 Pull Request</span></span>' + ic('chevRight', 'chev') + '</button>' +
      '<button class="profile-row" data-action="check-update"><span class="icon-tile tone-teal">' + ic('spark', 'sm') + '</span><span class="txt"><b>检查更新</b><span>前往 GitHub 获取静学刷题最新版本</span></span>' + ic('chevRight', 'chev') + '</button>' +
      '</div></div>' +
      '<div class="about-note">' + ic('shield', 'sm') + '<div>静学刷题 v1.5.0 · 无广告。普通刷题完全离线；只有你主动使用 AI 智能导入时，才会把所选题库文本发送至你配置的 AI 接口。清理应用数据或更换设备前，请先导出记录。</div></div></div>';
  }

  /* ---------------- 主导航 / 渲染 ---------------- */
  function render() {
    if (view.name === 'summary' && !JX.activeSessionById(view.sessionId)) view = { name: 'home' };
    if (view.name === 'bank' && !state.banks.some(b => b.id === view.bankId)) view = { name: 'banks' };
    if (view.name === 'detail' && !state.questionMap.has(view.qid)) view = view.from || { name: 'home' };
    if (view.name === 'point' && !JX.pointQuestions(view.point, view.bankId).length) { view = { name: 'memory' }; ui.memoryTab = 'points'; }
    let html = '';
    switch (view.name) {
      case 'home': html = renderHome(); break;
      case 'banks': html = renderBanks(); break;
      case 'bank': html = renderBank(); break;
      case 'memory': html = renderMemory(); break;
      case 'point': html = renderPoint(); break;
      case 'practice': html = renderPracticeView(); break;
      case 'summary': { const s = JX.activeSessionById(view.sessionId); html = s ? renderSummaryView(s) : renderHome(); break; }
      case 'detail': html = renderReview(); break;
      case 'me': html = renderMe(); break;
      default: html = renderHome();
    }
    const root = ROOTS.includes(view.name);
    appEl.className = 'app-shell ' + (root ? 'with-nav' : 'no-nav');
    appEl.innerHTML = html + (root ? renderNav(view.name) : '');
  }
  function goRoot(tab) {
    view = { name: tab || 'home' };
    ui.pick = [];
    render(); window.scrollTo(0, 0);
  }
  function goBack() {
    if (!overlayEl.classList.contains('hidden')) { if (!modalLoading) closeModal(); return; }
    const v = view;
    if (v.name === 'summary') { ui.pick = []; }
    if (v.from) { view = v.from; render(); window.scrollTo(0, 0); return; }
    if (v.name === 'bank') { view = { name: 'banks' }; }
    else if (v.name === 'point') { view = { name: 'memory' }; ui.memoryTab = 'points'; }
    else if (v.name === 'practice' || v.name === 'summary' || v.name === 'detail') { view = { name: 'home' }; }
    else { view = { name: 'home' }; }
    ui.pick = [];
    render(); window.scrollTo(0, 0);
  }
  window.handleAndroidBack = function () {
    if (!overlayEl.classList.contains('hidden')) { if (!modalLoading) closeModal(); return true; }
    if (ROOTS.includes(view.name) && view.name !== 'home') { goRoot('home'); return true; }
    if (!ROOTS.includes(view.name)) { goBack(); return true; }
    if (!exitArmed) {
      exitArmed = true;
      toast('再按一次返回键退出');
      clearTimeout(exitTimer);
      exitTimer = setTimeout(() => { exitArmed = false; }, 2000);
      return true;
    }
    return false;
  };

  /* ---------------- 练习流程 ---------------- */
  function openPractice(sessionId, from) {
    const s = JX.activeSessionById(sessionId);
    if (!s) { toast('练习记录不存在'); return; }
    ui.pick = []; ui.busy = false; ui.questionStart = Date.now();
    const first = firstUnansweredIndex(s);
    view = { name: 'practice', sessionId, from: from || { name: 'home' }, practiceIndex: first >= 0 ? first : Math.max(0, s.qids.length - 1) };
    render(); window.scrollTo(0, 0);
  }
  async function launchSession(bankId, mode, opts, from) {
    opts = opts || {};
    let s = null;
    if (!opts.forceNew && (mode === 'seq' || mode === 'random')) s = JX.findActiveSession(bankId, mode);
    if (!s) {
      if (opts.forceNew && (mode === 'seq' || mode === 'random')) await JX.closeActiveSessions(bankId, mode);
      s = await JX.createSession(bankId, mode, opts);
    }
    if (!s) {
      const fallback = mode === 'wrong' ? '暂无错题，先去练几道题吧' : mode === 'weak' ? '暂无需巩固的易错题' : mode === 'point' ? '该考点暂无题目' : '还没有题库，请先导入题库';
      toast(opts.emptyMsg || fallback);
      return false;
    }
    await JX.touchSession(s);
    openPractice(s.id, from || { name: 'home' });
    return true;
  }
  function practiceOriginFromCurrent() {
    if (view.name === 'bank') return { name: 'bank', bankId: view.bankId, from: view.from || { name: 'banks' } };
    if (view.name === 'home') return { name: 'home' };
    return { name: 'banks' };
  }
  async function submitCurrent() {
    if (ui.busy) return;
    const s = JX.activeSessionById(view.sessionId);
    if (!s) return;
    const idx = currentPracticeIndex(s);
    const q = state.questionMap.get(s.qids[idx]);
    if (!q) { toast('题目数据缺失，请返回重新开始'); return; }
    if (attemptForSessionQuestion(s, q.id)) return;
    const chosen = [...ui.pick].sort().join('');
    if (!chosen) { toast('请先选择答案'); return; }
    ui.busy = true;
    const btn = document.getElementById('submitBtn');
    if (btn) btn.disabled = true;
    try {
      await JX.submitAnswer(s, idx, chosen, Date.now() - ui.questionStart);
      ui.pick = [];
      ui.busy = false;
      render();
      setTimeout(() => {
        const el = document.getElementById('feedback');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 60);
    } catch (e) {
      ui.busy = false;
      toast('保存失败：' + (e && e.message ? e.message : '请重试'));
      render();
    }
  }
  function nextQuestion() {
    const s = JX.activeSessionById(view.sessionId);
    if (!s) return;
    ui.pick = [];
    if (allAnswered(s)) {
      view = { name: 'summary', sessionId: s.id, from: view.from || { name: 'home' } };
    } else {
      const from = currentPracticeIndex(s);
      const next = nextUnansweredIndex(s, from);
      view.practiceIndex = next >= 0 ? next : 0;
      ui.questionStart = Date.now();
    }
    render(); window.scrollTo(0, 0);
  }
  async function repeatSession(s, origin) {
    if (!s) return;
    origin = origin || { name: 'home' };
    ui.pick = [];
    if (s.mode === 'mock') { openMockSetup(s.bankId && s.bankId !== 'ALL' ? s.bankId : null); return; }
    if (s.mode === 'seq' || s.mode === 'random') {
      if (!state.banks.some(b => b.id === s.bankId)) { toast('题库已删除，无法再练一组'); return; }
      await launchSession(s.bankId, s.mode, {}, origin);
    } else if (s.mode === 'point') {
      await launchSession(s.bankId || 'ALL', 'point', { point: s.point, bankName: s.bankName, emptyMsg: '该考点暂无题目' }, origin);
    } else if (s.mode === 'review') {
      await launchSession(s.bankId || 'ALL', 'review', { qids: s.qids.slice(), bankName: s.bankName, emptyMsg: '本次没有可重练的题目' }, origin);
    } else {
      const scope = (s.mode === 'wrong' || s.mode === 'weak' || s.mode === 'starred') && s.bankId && s.bankId !== 'ALL' ? s.bankId : 'ALL';
      await launchSession(scope, s.mode, {}, origin);
    }
  }
  async function reviewWrongOfSession(s, origin) {
    if (!s) return;
    const qids = [...new Set(state.attempts.filter(a => a.sessionId === s.id && !a.isCorrect && state.questionMap.has(a.questionId)).map(a => a.questionId))];
    if (!qids.length) { toast('本次没有错题，做得很棒'); return; }
    ui.pick = [];
    await launchSession(s.bankId || 'ALL', 'review', { qids, bankName: s.bankName, emptyMsg: '本次错题所在题库已删除' }, { name: 'summary', sessionId: s.id, from: origin || { name: 'home' } });
  }

  /* ---------------- 模拟练习：自选题型与数量，随机组卷 ---------------- */
  const MOCK_TYPES = [['single', '单选题', 'teal'], ['multiple', '多选题', 'blue'], ['judge', '判断题', 'amber']];
  function mockCounts(bankId) {
    const pool = state.questions.filter(q => !bankId || q.bankId === bankId);
    const counts = { single: 0, multiple: 0, judge: 0 };
    pool.forEach(q => { if (counts[q.type] !== undefined) counts[q.type]++; });
    return counts;
  }
  function shuffledCopy(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function openMockSetup(bankId) {
    if (!state.banks.length) { toast('还没有题库，请先导入题库'); return; }
    const hasBank = !!(bankId && state.banks.some(b => b.id === bankId));
    const counts = mockCounts(hasBank ? bankId : null);
    const defaults = { single: Math.min(10, counts.single), multiple: Math.min(5, counts.multiple), judge: Math.min(5, counts.judge) };
    const opts = '<option value="ALL" ' + (hasBank ? '' : 'selected') + '>全部题库（' + state.questions.length + ' 题）</option>' +
      state.banks.map(b => '<option value="' + b.id + '" ' + (hasBank && b.id === bankId ? 'selected' : '') + '>' + esc(b.name) + '（' + b.count + ' 题）</option>').join('');
    const rows = MOCK_TYPES.map(([type, label, tone]) =>
      '<div class="mock-type-row"><div class="mt-label"><span class="tag ' + tone + '">' + label + '</span><span class="mt-avail" id="mockAvail-' + type + '">题库中 ' + counts[type] + ' 题</span></div>' +
      '<div class="stepper"><button type="button" data-action="mock-step" data-type="' + type + '" data-delta="-1" aria-label="减少' + label + '数量">−</button><input id="mockNum-' + type + '" data-mock-type="' + type + '" type="number" inputmode="numeric" min="0" max="' + counts[type] + '" value="' + defaults[type] + '" aria-label="' + label + '数量"><button type="button" data-action="mock-step" data-type="' + type + '" data-delta="1" aria-label="增加' + label + '数量">+</button></div></div>'
    ).join('');
    openModal('<h2>模拟练习</h2><p class="sheet-desc">自己选题型和数量，系统从所选题库随机抽题，组成一套模拟卷。</p>' +
      '<div class="field"><label for="mockScope">抽题范围</label><select id="mockScope">' + opts + '</select></div>' +
      '<div class="mock-types">' + rows + '</div>' +
      '<div class="mock-total"><span>本次模拟卷共</span><b id="mockTotal">0</b><span>题</span></div>' +
      '<p class="form-tip" id="mockHint">同一题不会重复抽取；题型混合后随机排序，可在答题卡中随时跳题。</p>' +
      '<div class="sheet-actions"><button class="btn btn-primary btn-block" id="mockGenerateBtn" data-action="mock-generate">生成模拟卷</button><button class="btn btn-ghost btn-block" data-action="close-modal">取消</button></div>');
    refreshMockSetup();
  }
  function refreshMockSetup() {
    const scopeEl = document.getElementById('mockScope');
    if (!scopeEl) return;
    const counts = mockCounts(scopeEl.value === 'ALL' ? null : scopeEl.value);
    let total = 0;
    MOCK_TYPES.forEach(([type]) => {
      const avail = document.getElementById('mockAvail-' + type), input = document.getElementById('mockNum-' + type);
      if (avail) avail.textContent = '题库中 ' + counts[type] + ' 题';
      if (input) {
        input.max = String(counts[type]);
        let v = parseInt(input.value, 10);
        if (isNaN(v) || v < 0) v = 0;
        if (v > counts[type]) v = counts[type];
        input.value = String(v);
        total += v;
      }
    });
    const totalEl = document.getElementById('mockTotal');
    if (totalEl) totalEl.textContent = String(total);
    const btn = document.getElementById('mockGenerateBtn');
    if (btn) btn.disabled = total === 0;
    const hint = document.getElementById('mockHint');
    if (hint) hint.textContent = total === 0 ? '请至少选择 1 道题。' : '同一题不会重复抽取；题型混合后随机排序，可在答题卡中随时跳题。';
  }
  function stepMock(type, delta) {
    const input = document.getElementById('mockNum-' + type);
    if (!input) return;
    const max = parseInt(input.max, 10) || 0;
    let v = parseInt(input.value, 10);
    if (isNaN(v)) v = 0;
    v = Math.max(0, Math.min(max, v + delta));
    input.value = String(v);
    refreshMockSetup();
  }
  async function generateMock() {
    if (ui.busy) return;
    const scopeEl = document.getElementById('mockScope');
    if (!scopeEl) return;
    const scope = scopeEl.value;
    const counts = mockCounts(scope === 'ALL' ? null : scope);
    const wanted = {};
    let total = 0;
    for (const [type] of MOCK_TYPES) {
      const input = document.getElementById('mockNum-' + type);
      let v = input ? parseInt(input.value, 10) : 0;
      if (isNaN(v) || v < 0) v = 0;
      if (v > counts[type]) v = counts[type];
      wanted[type] = v;
      total += v;
    }
    if (total === 0) { toast('请至少选择 1 道题'); return; }
    const bank = scope === 'ALL' ? null : state.banks.find(b => b.id === scope);
    if (scope !== 'ALL' && !bank) { toast('所选题库不存在'); return; }
    const pool = state.questions.filter(q => scope === 'ALL' || q.bankId === scope);
    const picked = [];
    for (const [type] of MOCK_TYPES) {
      picked.push(...shuffledCopy(pool.filter(q => q.type === type).map(q => q.id)).slice(0, wanted[type]));
    }
    if (picked.length !== total) { toast('题库数量不足，请调整题量'); return; }
    shuffledCopy(picked).forEach((id, i) => { picked[i] = id; });
    const bankName = bank ? bank.name : '全部题库';
    const origin = practiceOriginFromCurrent();
    closeModal();
    ui.pick = [];
    await launchSession(bank ? bank.id : 'ALL', 'mock', { qids: picked, bankName: bankName, title: '模拟卷 · ' + total + ' 题' }, origin);
  }

  /* ---------------- 导入 / 导出 ---------------- */
  function readFileBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => { const s = String(reader.result || ''); const i = s.indexOf(','); resolve(i >= 0 ? s.slice(i + 1) : ''); };
      reader.onerror = () => reject(new Error('读取文件失败'));
      reader.readAsDataURL(file);
    });
  }
  function ensurePicker() {
    if (filePicker) return filePicker;
    filePicker = document.createElement('input');
    filePicker.type = 'file';
    filePicker.multiple = true;
    filePicker.accept = '.xlsx,.xls,.csv,.tsv,.json,.txt';
    filePicker.style.display = 'none';
    document.body.appendChild(filePicker);
    filePicker.addEventListener('change', async () => {
      const mode = ui.pickMode || 'normal';
      ui.pickMode = 'normal';
      const files = Array.from(filePicker.files || []);
      filePicker.value = '';
      if (!files.length) return;
      showLoading('正在读取题库文件…');
      const items = [];
      for (const f of files) {
        if (f.size > 30 * 1024 * 1024) { items.push({ name: f.name, error: '文件超过 30MB 限制' }); continue; }
        try { items.push({ name: f.name, mime: f.type, base64: await readFileBase64(f) }); }
        catch (e) { items.push({ name: f.name, error: '读取失败' }); }
      }
      if (mode === 'ai') await handleAiImportItems(items); else await handleImportFiles(items);
    });
    return filePicker;
  }
  function pickFiles(mode) {
    ui.pickMode = mode || 'normal';
    if (window.Harmony && typeof window.Harmony.pickFiles === 'function') { window.Harmony.pickFiles(); return; }
    if (window.Android && typeof window.Android.pickFiles === 'function') { window.Android.pickFiles(); return; }
    const picker = ensurePicker();
    picker.value = '';
    picker.click();
  }
  async function handleImportFiles(items) {
    if (ui.loading) return;
    ui.loading = true;
    showLoading('正在解析并导入题库…');
    let res;
    try {
      res = await JX.importFiles(items || []);
    } catch (e) {
      ui.loading = false; closeModal();
      toast('导入失败：' + (e && e.message ? e.message : '请检查文件格式'));
      return;
    }
    ui.loading = false;
    const firstOk = res.results.find(r => r.ok);
    const bank = firstOk ? state.banks.find(b => b.name === firstOk.bankName) : null;
    ui.lastImportedBankId = bank ? bank.id : null;
    closeModal();
    if (ROOTS.includes(view.name)) render();
    if (!res.results.length) { toast('没有收到文件'); return; }
    showImportResult(res);
  }
  function showImportResult(res) {
    const ok = res.results.filter(r => r.ok);
    const rows = res.results.map(r => r.ok
      ? '<div class="modal-list-item"><b>' + esc(r.bankName) + '</b> · 已导入 ' + r.imported + ' 道题' + (r.skipped ? '，跳过 ' + r.skipped + ' 行无效或重复的数据' : '') + '</div>'
      : '<div class="modal-list-item"><b>' + esc(r.file) + '</b><br>未导入：' + esc(r.error || '格式无法识别') + '</div>').join('');
    const head = ok.length
      ? '<div class="modal-result-head"><div class="r-icon ok">' + ic('check') + '</div><div><h2>题库导入完成</h2><p class="sheet-desc">成功导入 ' + res.total + ' 道题' + (res.results.length > 1 ? '，处理了 ' + res.results.length + ' 个文件' : '') + '。</p></div></div>'
      : '<div class="modal-result-head"><div class="r-icon warn">' + ic('info') + '</div><div><h2>没有导入成功</h2><p class="sheet-desc">请对照导入模板检查表头和答案格式。</p></div></div>';
    openModal(head + '<div class="modal-list">' + rows + '</div>' +
      (res.results.some(r => !r.ok) ? '<p class="sheet-desc" style="margin-top:12px">表格至少要有“题干”和“正确答案”两列；判断题答案写“对/错”，多选题答案写“A,C”。</p>' : '') +
      '<div class="sheet-actions">' + (ok.length ? '<button class="btn btn-primary btn-block" data-action="open-imported">查看导入的题库</button>' : '') + '<button class="btn btn-ghost btn-block" data-action="close-modal">完成</button></div>');
  }

  /* ---------------- AI 智能导入（OpenAI 兼容接口） ---------------- */
  const AI_PRESETS = {
    deepseek: { label: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat', note: 'DeepSeek 开放平台：在 platform.deepseek.com 创建 API Key。' },
    openai: { label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini', note: 'OpenAI 平台：在 platform.openai.com 创建 API Key。' },
    qwen: { label: '通义千问（百炼）', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus', note: '阿里云百炼：在 bailian.console.aliyun.com 创建 API Key。' },
    zhipu: { label: '智谱 AI', baseUrl: 'https://open.bigmodel.cn/api/paas/v4', model: 'glm-4-flash', note: '智谱开放平台：在 open.bigmodel.cn 创建 API Key。' },
    kimi: { label: 'Kimi（月之暗面）', baseUrl: 'https://api.moonshot.cn/v1', model: 'moonshot-v1-8k', note: 'Moonshot 开放平台：在 platform.moonshot.cn 创建 API Key。' },
    custom: { label: '自定义（OpenAI 兼容）', baseUrl: '', model: '', note: '自定义接口：填写完整的 OpenAI 兼容 Base URL（通常以 /v1 结尾）。' }
  };
  const AI_PROFILE_KEY = 'jx_ai_profile_v1', AI_KEY_STORE = 'jx_ai_key_v1';
  const AI_SYSTEM_PROMPT = '你是严谨的题库结构化助手。把用户给出的任意格式题目（表格行、纯文本、JSON、混杂排版都可以）拆分成题目数组。只输出一个 JSON 对象，不要 Markdown 代码块，不要解释。格式：{"questions":[{"num":"原题号","type":"单选|多选|判断","stem":"题干","options":["选项A文本","选项B文本"],"answer":"A 或 A,C 或 对/错","explanation":"解析","point":"考点"}]}。要求：1. 忠实保留原题、选项、答案和解析，不编造、不改写题意；找不到答案时不要输出该题，不要猜测。2. 单选/多选：options 按 A、B、C… 顺序只放选项内容（去掉前面的 A. 标记）；answer 用对应大写字母。3. 判断：options 输出空数组，answer 写“对”或“错”。4. 考点能由题干或解析判断就填写简短词，否则留空。5. 不输出无题干或无有效答案的题目。6. 本段可能从一大段文本中截取；只提取本段能完整识别的题目，不要猜测被截断的内容。';
  function lsGet(k) { try { return window.localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function lsSet(k, v) { window.localStorage.setItem(k, v); }
  function lsRemove(k) { try { window.localStorage.removeItem(k); } catch (e) {} }
  function ssGet(k) { try { return window.sessionStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function ssSet(k, v) { window.sessionStorage.setItem(k, v); }
  function ssRemove(k) { try { window.sessionStorage.removeItem(k); } catch (e) {} }
  function getAiProfile() {
    const raw = lsGet(AI_PROFILE_KEY);
    if (!raw) return null;
    try {
      const p = JSON.parse(raw);
      if (!p || typeof p !== 'object') return null;
      return { provider: p.provider || 'custom', baseUrl: p.baseUrl || '', model: p.model || '', remember: !!p.remember };
    } catch (e) { return null; }
  }
  function getAiConfig() {
    const p = getAiProfile();
    if (!p) return { provider: 'deepseek', baseUrl: '', model: '', key: '', remember: false };
    const key = p.remember ? lsGet(AI_KEY_STORE) : ssGet(AI_KEY_STORE);
    return { provider: p.provider, baseUrl: p.baseUrl, model: p.model, key: key, remember: p.remember };
  }
  function hasAiConfig(cfg) { return !!(cfg && cfg.baseUrl && cfg.model && cfg.key); }
  function providerLabel(id) { return AI_PRESETS[id] ? AI_PRESETS[id].label : '自定义（OpenAI 兼容）'; }
  function aiSettingsSummary() {
    const p = getAiProfile();
    if (!p || !p.baseUrl || !p.model) return '未配置 · 接入 OpenAI 兼容接口';
    const hasKey = !!(p.remember ? lsGet(AI_KEY_STORE) : ssGet(AI_KEY_STORE));
    return providerLabel(p.provider) + ' · ' + p.model + (hasKey ? '' : ' · 缺少 API Key');
  }
  const pendingAiRequests = new Map();
  let aiRequestSeq = 0;
  function nativeAiPost(url, headers, bodyStr, timeoutMs) {
    return new Promise((resolve, reject) => {
      const id = 'ai_' + Date.now() + '_' + (++aiRequestSeq);
      const timer = setTimeout(() => {
        if (pendingAiRequests.has(id)) { pendingAiRequests.delete(id); reject(new Error('AI 请求超时，请检查网络或稍后重试')); }
      }, timeoutMs || 120000);
      pendingAiRequests.set(id, { resolve: resolve, reject: reject, timer: timer });
      try {
        if (window.Harmony && typeof window.Harmony.aiRequest === 'function') window.Harmony.aiRequest(id, url, JSON.stringify(headers), bodyStr);
        else window.Android.aiRequest(id, url, JSON.stringify(headers), bodyStr);
      }
      catch (e) { clearTimeout(timer); pendingAiRequests.delete(id); reject(new Error('无法调用原生网络代理：' + (e && e.message ? e.message : '未知错误'))); }
    });
  }
  window.onAndroidAiResult = function (id, ok, status, body, error) {
    const p = pendingAiRequests.get(id);
    if (!p) return;
    pendingAiRequests.delete(id);
    clearTimeout(p.timer);
    if (error) { p.reject(new Error(error)); return; }
    p.resolve({ ok: !!ok, status: status || 0, raw: body || '' });
  };
  async function chatCompletion(cfg, messages, opts) {
    opts = opts || {};
    const base = cfg.baseUrl.replace(/\/+$/, '');
    const url = /\/chat\/completions$/.test(base) ? base : base + '/chat/completions';
    const headers = { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + cfg.key };
    const bodyStr = JSON.stringify({ model: cfg.model, messages: messages, temperature: opts.temperature === undefined ? 0.1 : opts.temperature, max_tokens: opts.maxTokens || 4096 });
    let res, raw;
    const hasNativeBridge = (window.Harmony && typeof window.Harmony.aiRequest === 'function') || (window.Android && typeof window.Android.aiRequest === 'function');
    if (hasNativeBridge) {
      const r = await nativeAiPost(url, headers, bodyStr, opts.timeoutMs || 120000);
      res = { ok: r.ok, status: r.status, statusText: '' };
      raw = r.raw;
    } else {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs || 120000);
      try {
        const r = await fetch(url, { method: 'POST', headers: headers, body: bodyStr, signal: ctrl.signal });
        res = { ok: r.ok, status: r.status, statusText: r.statusText };
        raw = await r.text();
      } catch (e) {
        if (e && e.name === 'AbortError') throw new Error('AI 请求超时，请检查网络或稍后重试');
        if (e && /failed to fetch|networkerror|load failed/i.test(String(e.message || ''))) {
          throw new Error('无法连接 AI 接口：请检查 Base URL 和网络；也可能是该服务商不允许浏览器跨域访问（CORS），可换用支持浏览器调用的接口');
        }
        throw e;
      } finally { clearTimeout(timer); }
    }
    let data = null;
    try { data = JSON.parse(raw); } catch (e) {}
    if (!res.ok) {
      let msg = raw ? String(raw).slice(0, 180) : (res.statusText || '请检查 Base URL 是否正确');
      if (data && data.error) msg = typeof data.error === 'string' ? data.error : (data.error.message || data.error.code || msg);
      else if (data && data.message) msg = data.message;
      throw new Error('AI 接口返回 HTTP ' + res.status + '：' + msg);
    }
    const message = data && data.choices && data.choices[0] && data.choices[0].message;
    let content = message ? message.content : '';
    if (Array.isArray(content)) content = content.map(p => typeof p === 'string' ? p : (p.text || p.content || '')).join('');
    if (typeof content !== 'string' || !content.trim()) {
      if (message && message.reasoning_content) throw new Error('AI 只返回了思考内容，没有输出题目结果，请重试或更换模型');
      throw new Error('AI 接口没有返回有效内容');
    }
    return content.trim();
  }
  function readAndSaveAiForm() {
    const provider = document.getElementById('aiProvider').value;
    const baseUrl = document.getElementById('aiBaseUrl').value.trim().replace(/\/+$/, '');
    const model = document.getElementById('aiModel').value.trim();
    const key = document.getElementById('aiKey').value.trim();
    const remember = document.getElementById('aiRemember').checked;
    if (!/^https?:\/\//i.test(baseUrl)) throw new Error('Base URL 需要以 http:// 或 https:// 开头');
    try { const u = new URL(baseUrl); if (!u.hostname) throw new Error('bad'); } catch (e) { throw new Error('Base URL 格式不正确，请填写完整的接口地址'); }
    if (!model) throw new Error('请填写模型名称');
    if (!key) throw new Error('请填写 API Key');
    try {
      lsSet(AI_PROFILE_KEY, JSON.stringify({ provider: provider, baseUrl: baseUrl, model: model, remember: remember }));
      if (remember) { lsSet(AI_KEY_STORE, key); ssRemove(AI_KEY_STORE); }
      else { ssSet(AI_KEY_STORE, key); lsRemove(AI_KEY_STORE); }
    } catch (e) { throw new Error('无法保存 API Key：浏览器禁止了本地存储，或当前处于无痕模式'); }
    return { provider: provider, baseUrl: baseUrl, model: model, key: key, remember: remember };
  }
  async function saveAiSettings(test) {
    const tip = document.getElementById('aiSettingsTip');
    let cfg;
    try { cfg = readAndSaveAiForm(); }
    catch (e) { if (tip) { tip.className = 'form-tip error'; tip.textContent = e.message; } return; }
    if (!test) {
      const cb = ui.afterAiSettings;
      closeModal();
      toast('AI 接口设置已保存');
      if (cb) cb();
      return;
    }
    const btn = document.querySelector('[data-action="ai-save-test"]');
    const saveBtn = document.querySelector('[data-action="ai-save"]');
    const cancelBtn = document.querySelector('.sheet [data-action="close-modal"]');
    const old = btn ? btn.innerHTML : '';
    if (btn) { btn.disabled = true; btn.innerHTML = ic('refresh', 'sm spin') + ' 正在测试…'; }
    if (saveBtn) saveBtn.disabled = true;
    if (cancelBtn) cancelBtn.disabled = true;
    if (tip) { tip.className = 'form-tip'; tip.textContent = '正在连接 ' + cfg.model + '，请稍候…'; }
    try {
      const reply = await chatCompletion(cfg, [{ role: 'system', content: '你是连接测试助手。只回复 OK，不要输出其他内容。' }, { role: 'user', content: '请只回复：OK' }], { maxTokens: 24, timeoutMs: 30000, temperature: 0 });
      const cb = ui.afterAiSettings;
      closeModal();
      toast('AI 连接成功：' + (reply.replace(/\s+/g, ' ').slice(0, 24) || '模型已响应'));
      if (cb) cb();
    } catch (e) {
      if (btn) { btn.disabled = false; btn.innerHTML = old; }
      if (saveBtn) saveBtn.disabled = false;
      if (cancelBtn) cancelBtn.disabled = false;
      if (tip) { tip.className = 'form-tip error'; tip.textContent = '连接失败：' + (e && e.message ? e.message : '请检查接口配置'); }
    }
  }
  function openAiSettings(afterCb) {
    ui.afterAiSettings = afterCb || null;
    const p = getAiProfile() || { provider: 'deepseek', baseUrl: AI_PRESETS.deepseek.baseUrl, model: AI_PRESETS.deepseek.model, remember: false };
    const key = p.remember ? lsGet(AI_KEY_STORE) : ssGet(AI_KEY_STORE);
    const preset = AI_PRESETS[p.provider] || AI_PRESETS.custom;
    const options = Object.keys(AI_PRESETS).map(id => '<option value="' + id + '" ' + (p.provider === id ? 'selected' : '') + '>' + esc(AI_PRESETS[id].label) + '</option>').join('');
    openModal('<h2>AI 接口设置</h2><p class="sheet-desc">用于“AI 智能导入”。接入 OpenAI 兼容的 Chat Completions 接口即可；API Key 只保存在本机，不会随做题记录导出。</p>' +
      '<div class="field"><label for="aiProvider">服务商</label><select id="aiProvider">' + options + '</select></div>' +
      '<div class="field"><label for="aiBaseUrl">Base URL（OpenAI 兼容）</label><input id="aiBaseUrl" class="input" type="url" autocomplete="off" spellcheck="false" value="' + esc(p.baseUrl) + '" placeholder="https://api.deepseek.com/v1"></div>' +
      '<div class="field"><label for="aiModel">模型名称</label><input id="aiModel" class="input" type="text" autocomplete="off" spellcheck="false" value="' + esc(p.model) + '" placeholder="deepseek-chat"></div>' +
      '<div class="field"><label for="aiKey">API Key</label><input id="aiKey" class="input" type="password" autocomplete="off" spellcheck="false" value="' + esc(key) + '" placeholder="粘贴你的 API Key"></div>' +
      '<label class="check-row"><input type="checkbox" id="aiRemember" ' + (p.remember ? 'checked' : '') + '><span>在本机记住 API Key（明文保存；公共电脑请勿勾选）</span></label>' +
      '<p class="form-tip" id="aiSettingsTip">' + esc(preset.note) + ' 只调用 <code>/chat/completions</code>；若提示无法连接，可能是网络或该服务商限制了浏览器跨域（CORS）。</p>' +
      '<div class="sheet-actions"><button class="btn btn-primary btn-block" data-action="ai-save-test">保存并测试连接</button><button class="btn btn-ghost btn-block" data-action="ai-save">仅保存</button><button class="btn btn-ghost btn-block" data-action="close-modal">取消</button></div>');
  }
  function openAiImport() {
    const cfg = getAiConfig();
    if (!hasAiConfig(cfg)) { openAiSettings(openAiImport); return; }
    openModal('<h2>AI 智能导入题库</h2><p class="sheet-desc">遇到格式不固定的题库，交给 AI 整理成“题干 / 选项 / 答案 / 解析 / 考点”。导入前会先给你预览，不会直接写入。</p>' +
      '<div class="ai-callout">' + ic('spark', 'sm') + '<div style="flex:1"><b>' + esc(providerLabel(cfg.provider)) + ' · ' + esc(cfg.model) + '</b><br>点击解析后，所选题库文本会发送到该 AI 接口</div><button class="text-btn" data-action="open-ai-settings-from-import">修改</button></div>' +
      '<div class="field"><label for="aiBankName">题库名称（可选）</label><input id="aiBankName" class="input" type="text" maxlength="60" autocomplete="off" placeholder="默认使用文件名，例如：我的练习题库" value="' + esc(ui.aiNameDraft || '') + '"></div>' +
      '<div class="field"><label>选择题库文件</label><button class="btn btn-primary btn-block" data-action="ai-pick-files">' + ic('upload', 'sm') + ' 选择文件交给 AI</button><p class="form-tip" style="margin-top:0">支持 .xlsx / .xls / .csv / .json / .txt；可多选，建议单个文件不超过 30MB。</p></div>' +
      '<div class="field"><label for="aiPasteText">或直接粘贴任意格式的题目文本</label><textarea id="aiPasteText" rows="5" placeholder="例如：1. 题干内容（ ） A. 选项一 B. 选项二 … 答案：A 解析：…"></textarea></div>' +
      '<div class="sheet-actions"><button class="btn btn-primary btn-block" data-action="ai-parse-paste">' + ic('spark', 'sm') + ' 让 AI 解析粘贴的文本</button><button class="btn btn-ghost btn-block" data-action="close-modal">取消</button></div>' +
      '<p class="form-tip">适合格式混乱、题量不大的题库；AI 会逐批识别，消耗你的 API 额度。规范表格或大题库建议用普通导入，更快更省。</p>');
  }
  function handleAiPickFiles() {
    const nameEl = document.getElementById('aiBankName');
    ui.aiNameDraft = nameEl ? nameEl.value.trim() : '';
    pickFiles('ai');
  }
  async function handleAiPaste() {
    const nameEl = document.getElementById('aiBankName');
    const textEl = document.getElementById('aiPasteText');
    const draft = nameEl ? nameEl.value.trim() : '';
    const text = textEl ? textEl.value.trim() : '';
    ui.aiNameDraft = draft;
    if (!text) { toast('请先粘贴题目文本'); return; }
    closeModal();
    await runAiImport(text, draft || 'AI粘贴题库');
  }
  async function handleAiImportItems(items) {
    const docs = [], errors = [];
    for (const it of (items || [])) {
      if (!it || it.error) { errors.push(((it && it.name) || '文件') + '：' + ((it && it.error) || '读取失败')); continue; }
      try {
        const text = JX.extractFileText(it.name, it.base64);
        if (text && text.trim()) docs.push({ name: it.name, text: text }); else errors.push(it.name + '：没有读取到文字');
      } catch (e) { errors.push(it.name + '：' + (e && e.message ? e.message : '读取失败')); }
    }
    if (!docs.length) { closeModal(); toast(errors[0] || '未能读取文件内容'); openAiImport(); return; }
    if (errors.length) toast('部分文件未读取：' + errors[0]);
    const defaultName = docs.length === 1 ? docs[0].name.replace(/^.*[\\\/]/, '').replace(/\.[^.]+$/, '') + '（AI解析）' : 'AI导入题库';
    const bankName = (ui.aiNameDraft || '').trim() || defaultName;
    await runAiImport(docs.map(d => d.text).join('\n\n'), bankName);
  }
  function showAiProgress(done, total, found) {
    modalLoading = true;
    openModal('<div style="text-align:center;padding:8px 0 6px"><div class="empty-icon" style="margin-bottom:13px;background:var(--brand-light);color:var(--brand)">' + ic('refresh', 'lg spin') + '</div><h2 style="font-size:17px">AI 正在识别题目…</h2><p class="sheet-desc">第 <b>' + done + '</b> / ' + total + ' 批 · 已识别 ' + found + ' 道题</p><p class="form-tip">正在调用你配置的 AI 接口，请勿关闭页面。</p></div>');
  }
  async function runAiImport(text, bankName) {
    const cfg = getAiConfig();
    if (!hasAiConfig(cfg)) { ui.aiNameDraft = bankName; openAiSettings(openAiImport); return; }
    const chunks = JX.chunkAiText(text, 4500);
    if (!chunks.length) { toast('没有可解析的题目文本'); return; }
    if (chunks.length > 30) {
      modalLoading = false;
      openModal('<h2>内容较长，建议拆分导入</h2><p class="sheet-desc">这份内容预计需要调用 AI ' + chunks.length + ' 次，超过单次 30 批的上限。请拆成多个小文件，或先用普通导入处理规范表格。</p><div class="sheet-actions"><button class="btn btn-primary btn-block" data-action="close-modal">知道了</button></div>');
      return;
    }
    showAiProgress(0, chunks.length, 0);
    const rawQuestions = [], failures = [];
    for (let i = 0; i < chunks.length; i++) {
      showAiProgress(i + 1, chunks.length, rawQuestions.length);
      try {
        const content = await chatCompletion(cfg, [
          { role: 'system', content: AI_SYSTEM_PROMPT },
          { role: 'user', content: '请解析下面的题库内容（第 ' + (i + 1) + '/' + chunks.length + ' 段）：\n\n' + chunks[i] }
        ], { maxTokens: 4096, timeoutMs: 120000, temperature: 0.1 });
        const qs = JX.aiQuestionsFromContent(content);
        rawQuestions.push(...qs);
      } catch (e) { failures.push({ part: i + 1, message: (e && e.message) ? e.message : '解析失败' }); }
    }
    const seen = new Set();
    const unique = rawQuestions.filter(r => {
      if (!r || !r.stem) return false;
      const k = String(r.stem).replace(/\s+/g, '') + '|' + String(r.answer || '').trim().toUpperCase();
      if (seen.has(k)) return false;
      seen.add(k); return true;
    });
    const normalized = unique.map((r, i) => JX.normalizeRawQuestion(r, 'preview', i + 1, '')).filter(Boolean);
    modalLoading = false;
    if (!normalized.length) {
      const reason = failures.length ? 'AI 接口返回了错误或无法解析的内容：' + esc(failures[0].message) : 'AI 返回了内容，但没有形成可入库的题目；请检查原文或换一个模型再试。';
      openModal('<div class="modal-result-head"><div class="r-icon warn">' + ic('info') + '</div><div><h2>没有识别到有效题目</h2><p class="sheet-desc">' + reason + '</p></div></div><div class="sheet-actions"><button class="btn btn-ghost btn-block" data-action="ai-settings-retry">检查接口设置</button><button class="btn btn-ghost btn-block" data-action="close-modal">关闭</button></div>');
      return;
    }
    ui.pendingAiImport = { bankName: bankName, rawQuestions: unique, valid: normalized.length, invalid: unique.length - normalized.length, normalizedPreview: normalized.slice(0, 3), failures: failures, chunks: chunks.length };
    showAiPreview();
  }
  function showAiPreview() {
    const p = ui.pendingAiImport;
    if (!p) return;
    modalLoading = false;
    const cards = p.normalizedPreview.map((q, i) => '<div class="ai-preview-card"><div class="q-tags" style="margin-bottom:0"><span class="tag ' + (q.type === 'multiple' ? 'blue' : q.type === 'judge' ? 'amber' : 'teal') + '">' + esc(JX.typeLabel(q)) + '</span><span class="tag teal">' + esc(q.point || '综合知识') + '</span><span class="q-num">预览 ' + (i + 1) + '</span></div><div class="s">' + esc(q.stem) + '</div><div class="m">答案：<b>' + esc(JX.answerDisplay(q.type, q.answer)) + '</b>' + (q.options.length ? ' · ' + q.options.length + ' 个选项' : '') + '</div>' + (q.explanation ? '<div class="m">解析：' + esc(q.explanation.length > 80 ? q.explanation.slice(0, 80) + '…' : q.explanation) + '</div>' : '') + '</div>').join('');
    const warn = p.failures.length ? '<p class="form-tip error">有 ' + p.failures.length + ' 批解析失败：' + esc(p.failures[0].message) + '。其余有效题目已保留，可先导入。</p>' : '';
    const skipped = p.invalid > 0 ? '；另有 ' + p.invalid + ' 条字段不完整，会被跳过' : '';
    openModal('<div class="modal-result-head"><div class="r-icon ok">' + ic('spark') + '</div><div><h2>AI 解析完成</h2><p class="sheet-desc">识别到 ' + p.valid + ' 道有效题' + skipped + '。确认后才写入题库。</p></div></div>' + warn +
      '<div class="modal-list">' + cards + '</div>' + (p.valid > p.normalizedPreview.length ? '<p class="form-tip">仅预览前 ' + p.normalizedPreview.length + ' 道；导入后可在题库内查看全部。</p>' : '') +
      '<p class="form-tip">将写入题库 <b>「' + esc(p.bankName) + '」</b>。AI 识别可能有误，导入后请抽查题目与答案。</p>' +
      '<div class="sheet-actions"><button class="btn btn-primary btn-block" data-action="ai-confirm-import">确认导入 ' + p.valid + ' 道题</button><button class="btn btn-ghost btn-block" data-action="close-modal">取消</button></div>');
  }
  async function confirmAiImport() {
    const p = ui.pendingAiImport;
    if (!p || ui.busy) return;
    ui.busy = true;
    try {
      const added = await JX.addBankQuestions(p.bankName, p.rawQuestions, { source: 'AI 智能导入' });
      ui.busy = false;
      closeModal();
      if (!added.bank) { toast('没有可导入的有效题目'); return; }
      view = { name: 'bank', bankId: added.bank.id, from: { name: 'banks' } };
      render(); window.scrollTo(0, 0);
      toast('AI 导入成功：' + added.imported + ' 道题' + (added.skipped ? '，跳过 ' + added.skipped + ' 条' : ''));
    } catch (e) { ui.busy = false; toast('导入失败：' + (e && e.message ? e.message : '请重试')); }
  }
  function openExportModal() {
    const g = JX.globalStats();
    if (!g.attempts) { toast('还没有做题记录，先完成一组练习吧'); return; }
    openModal('<h2>导出做题记录</h2><p class="sheet-desc">共 ' + g.attempts + ' 次作答、' + state.sessions.length + ' 组练习。选择格式后保存到你选择的位置。</p>' +
      '<div class="sheet-actions">' +
      '<button class="export-option" data-action="export-format" data-format="xlsx"><span class="icon-tile tone-teal">' + ic('fileText', 'sm') + '</span><span style="flex:1"><b>Excel 工作簿（.xlsx）</b><span>含做题记录、练习汇总、错题与易错题、重点记忆、考点统计、题库概览</span></span>' + ic('chevRight', 'chev') + '</button>' +
      '<button class="export-option" data-action="export-format" data-format="csv"><span class="icon-tile tone-blue">' + ic('fileText', 'sm') + '</span><span style="flex:1"><b>CSV 表格（.csv）</b><span>仅做题记录明细，带 UTF-8 BOM，适合继续加工</span></span>' + ic('chevRight', 'chev') + '</button>' +
      '<button class="export-option" data-action="export-format" data-format="json"><span class="icon-tile tone-amber">' + ic('fileText', 'sm') + '</span><span style="flex:1"><b>JSON 数据（.json）</b><span>包含汇总与全部明细表，适合备份或程序读取</span></span>' + ic('chevRight', 'chev') + '</button>' +
      '</div><div class="sheet-actions"><button class="btn btn-ghost btn-block" data-action="close-modal">取消</button></div>');
  }
  function stamp() {
    const d = new Date();
    const p = n => String(n).padStart(2, '0');
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes());
  }
  function saveBase64(filename, mime, base64) {
    if (window.Harmony && typeof window.Harmony.saveFile === 'function') {
      toast('请选择保存位置…');
      try { window.Harmony.saveFile(filename, mime, base64); } catch (e) { toast('无法调用保存：' + (e && e.message ? e.message : '未知错误')); }
      return;
    }
    if (window.Android && typeof window.Android.saveFile === 'function') {
      toast('请选择保存位置…');
      try { window.Android.saveFile(filename, mime, base64); } catch (e) { toast('无法调用保存：' + (e && e.message ? e.message : '未知错误')); }
      return;
    }
    try {
      const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
      const blob = new Blob([bytes], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      toast('已生成下载：' + filename);
    } catch (e) { toast('导出失败：' + (e && e.message ? e.message : '未知错误')); }
  }
  function exportRecords(format) {
    closeModal();
    if (!state.attempts.length) { toast('还没有做题记录'); return; }
    try {
      if (format === 'csv') saveBase64('静学刷题-做题记录-' + stamp() + '.csv', 'text/csv;charset=utf-8', JX.exportCsvBase64());
      else if (format === 'json') saveBase64('静学刷题-做题记录-' + stamp() + '.json', 'application/json;charset=utf-8', JX.exportJsonBase64());
      else saveBase64('静学刷题-做题记录-' + stamp() + '.xlsx', XLSX_MIME, JX.exportXlsxBase64());
    } catch (e) { toast('生成导出文件失败：' + (e && e.message ? e.message : '未知错误')); }
  }
  function downloadTemplate() {
    try { saveBase64('静学刷题-题库导入模板.xlsx', XLSX_MIME, JX.buildTemplateBase64()); }
    catch (e) { toast('生成模板失败：' + (e && e.message ? e.message : '未知错误')); }
  }

  /* ---------------- 事件 ---------------- */
  document.addEventListener('click', async function (e) {
    if (e.target === overlayEl) {
      if (!modalLoading) closeModal();
      return;
    }
    const el = e.target.closest && e.target.closest('[data-action]');
    if (!el || el.disabled) return;
    const act = el.dataset.action;
    try {
      switch (act) {
        case 'go': goRoot(el.dataset.tab); break;
        case 'back': goBack(); break;
        case 'close-modal': closeModal(); break;
        case 'modal-confirm': { const fn = modalAction; closeModal(); if (fn) await fn(); break; }
        case 'pick-files': pickFiles('normal'); break;
        case 'download-template': downloadTemplate(); break;
        case 'open-ai-import': openAiImport(); break;
        case 'open-mock-setup': openMockSetup(el.dataset.bank || null); break;
        case 'mock-step': stepMock(el.dataset.type, parseInt(el.dataset.delta, 10) || 0); break;
        case 'mock-generate': await generateMock(); break;
        case 'open-ai-settings': openAiSettings(null); break;
        case 'open-lab': openLabModal(); break;
        case 'open-author': openExternalLink(AUTHOR_GITHUB_URL); break;
        case 'check-update': openExternalLink(PROJECT_UPDATE_URL); break;
        case 'lab-save': {
          const checkbox = document.getElementById('labShuffleOptions');
          const enabled = !!(checkbox && checkbox.checked);
          if (!saveLabSettings({ shuffleOptions: enabled })) { toast('无法保存实验室设置：浏览器禁止了本地存储'); break; }
          closeModal();
          toast(enabled ? '选项乱序已开启' : '选项乱序已关闭');
          render();
          break;
        }
        case 'open-ai-settings-from-import': {
          const nameEl = document.getElementById('aiBankName');
          ui.aiNameDraft = nameEl ? nameEl.value.trim() : ui.aiNameDraft;
          openAiSettings(openAiImport);
          break;
        }
        case 'ai-settings-retry': openAiSettings(openAiImport); break;
        case 'ai-save-test': await saveAiSettings(true); break;
        case 'ai-save': await saveAiSettings(false); break;
        case 'ai-pick-files': handleAiPickFiles(); break;
        case 'ai-parse-paste': await handleAiPaste(); break;
        case 'ai-confirm-import': await confirmAiImport(); break;
        case 'open-bank': {
          const from = el.dataset.origin === 'home' ? { name: 'home' } : el.dataset.origin === 'banks' ? { name: 'banks' } : fromSnapshot();
          view = { name: 'bank', bankId: el.dataset.bank, from };
          render(); window.scrollTo(0, 0); break;
        }
        case 'delete-bank': {
          const bankId = el.dataset.bank;
          const b = state.banks.find(x => x.id === bankId);
          if (!b) break;
          openConfirm('删除《' + b.name + '》？', '题库内题目和该题库的错题记忆会被删除，历史做题记录保留。此操作不可恢复。', '确认删除', async () => {
            await JX.deleteBank(bankId);
            toast('已删除题库');
            view = { name: 'banks' };
            render(); window.scrollTo(0, 0);
          }, true);
          break;
        }
        case 'start-seq': {
          const bankId = el.dataset.bank;
          if (!bankId || !state.banks.some(b => b.id === bankId)) { toast('还没有题库，请先导入题库'); break; }
          await launchSession(bankId, 'seq', {}, practiceOriginFromCurrent()); break;
        }
        case 'start-random': {
          const bankId = el.dataset.bank;
          if (!bankId || !state.banks.some(b => b.id === bankId)) { toast('还没有题库，请先导入题库'); break; }
          await launchSession(bankId, 'random', {}, practiceOriginFromCurrent()); break;
        }
        case 'restart-seq': case 'restart-random': {
          const bankId = el.dataset.bank, mode = act === 'restart-seq' ? 'seq' : 'random';
          const origin = practiceOriginFromCurrent();
          openConfirm(mode === 'seq' ? '重新开始顺序练习？' : '换一套乱序题？', '当前未完成的同类练习进度会结束，已经提交的作答记录和错题记忆会保留。', '重新开始', async () => {
            await launchSession(bankId, mode, { forceNew: true }, origin);
          }, false);
          break;
        }
        case 'start-wrong': await launchSession(el.dataset.bank || 'ALL', 'wrong', {}, view.name === 'memory' ? { name: 'memory' } : { name: 'home' }); break;
        case 'start-weak': await launchSession(el.dataset.bank || 'ALL', 'weak', {}, view.name === 'memory' ? { name: 'memory' } : { name: 'home' }); break;
        case 'start-starred': await launchSession(el.dataset.bank || 'ALL', 'starred', {}, view.name === 'memory' ? { name: 'memory' } : { name: 'home' }); break;
        case 'start-point': {
          const bankId = view.name === 'point' ? (view.bankId || el.dataset.bank || 'ALL') : (el.dataset.bank || 'ALL');
          const point = el.dataset.point || view.point;
          const bank = state.banks.find(b => b.id === bankId);
          const origin = view.name === 'point' ? { name: 'point', point: view.point, bankId: view.bankId, from: view.from || { name: 'memory' } } : { name: 'memory' };
          ui.memoryTab = 'points';
          await launchSession(bankId, 'point', { point, bankName: bank ? bank.name : '全部题库', emptyMsg: '该考点暂无题目' }, origin); break;
        }
        case 'go-memory-wrong': ui.memoryTab = 'wrong'; goRoot('memory'); break;
        case 'go-memory-points': ui.memoryTab = 'points'; goRoot('memory'); break;
        case 'memory-tab': ui.memoryTab = el.dataset.tab; ui.openGroups = {}; render(); window.scrollTo(0, 0); break;
        case 'toggle-bank-group': {
          const tab = ui.memoryTab || 'wrong';
          const bankId = el.dataset.bank;
          const key = tab + ':' + bankId;
          if (ui.openGroups[key]) delete ui.openGroups[key];
          else {
            Object.keys(ui.openGroups).forEach(k => { if (k.indexOf(tab + ':') === 0) delete ui.openGroups[k]; });
            ui.openGroups[key] = true;
          }
          render();
          break;
        }
        case 'open-point': {
          view = { name: 'point', point: el.dataset.point, bankId: el.dataset.bank || '', from: { name: 'memory' } };
          render(); window.scrollTo(0, 0); break;
        }
        case 'open-review': {
          view = { name: 'detail', qid: el.dataset.q, from: fromSnapshot() };
          render(); window.scrollTo(0, 0); break;
        }
        case 'toggle-mastered': {
          const qid = el.dataset.q;
          const st = JX.statsOf(qid);
          const next = !st.mastered;
          await JX.markMastered(qid, next);
          toast(next ? '已斩掉，移入“已掌握”' : '已取消斩掉');
          render(); break;
        }
        case 'toggle-star': {
          const qid = el.dataset.q;
          const st = JX.statsOf(qid);
          const next = !st.starred;
          await JX.setStarred(qid, next);
          toast(next ? '已标为重点记忆' : '已取消重点标记');
          render(); break;
        }
        case 'resume-session': {
          const s = JX.activeSessionById(el.dataset.session);
          if (!s) { toast('练习记录不存在'); break; }
          openPractice(s.id, view.name === 'home' ? { name: 'home' } : fromSnapshot()); break;
        }
        case 'open-answer-sheet': openAnswerSheet(); break;
        case 'jump-question': {
          const s = JX.activeSessionById(view.sessionId);
          const idx = parseInt(el.dataset.index, 10);
          if (!s || isNaN(idx) || idx < 0 || idx >= s.qids.length) break;
          closeModal();
          view.practiceIndex = idx;
          ui.pick = []; ui.questionStart = Date.now();
          render(); window.scrollTo(0, 0);
          break;
        }
        case 'pick-option': {
          if (ui.busy) break;
          const s = JX.activeSessionById(view.sessionId);
          if (!s) break;
          const q = state.questionMap.get(s.qids[currentPracticeIndex(s)]);
          if (!q || attemptForSessionQuestion(s, q.id)) break;
          const key = el.dataset.key;
          if (q.type === 'multiple') {
            ui.pick = ui.pick.includes(key) ? ui.pick.filter(k => k !== key) : [...ui.pick, key].sort();
          } else ui.pick = [key];
          refreshChoiceUI(); break;
        }
        case 'submit-answer': await submitCurrent(); break;
        case 'next-question': nextQuestion(); break;
        case 'repeat-session': await repeatSession(JX.activeSessionById(el.dataset.session), view.from || { name: 'home' }); break;
        case 'review-session': await reviewWrongOfSession(JX.activeSessionById(el.dataset.session), view.from || { name: 'home' }); break;
        case 'back-summary': {
          view = (view.name === 'summary' && view.sessionId === el.dataset.session && view.from) ? view.from : { name: 'home' };
          ui.pick = [];
          render(); window.scrollTo(0, 0); break;
        }
        case 'export-records': openExportModal(); break;
        case 'export-format': exportRecords(el.dataset.format); break;
        case 'clear-records': openConfirm('清空全部做题记录？', '将删除全部作答明细、练习汇总、错题/易错题记忆、重点记忆和考点统计，题库本身保留。此操作不可恢复。', '确认清空', async () => {
          await JX.clearRecords();
          toast('已清空做题记录');
          render(); window.scrollTo(0, 0);
        }, true); break;
        case 'open-imported': {
          closeModal();
          const bankId = ui.lastImportedBankId;
          if (bankId) { view = { name: 'bank', bankId, from: { name: 'banks' } }; render(); window.scrollTo(0, 0); }
          else goRoot('banks');
          break;
        }
      }
    } catch (err) {
      console.error(err);
      ui.busy = false; ui.loading = false;
      toast('操作失败：' + (err && err.message ? err.message : '请重试'));
      if (modalLoading) closeModal();
    }
  });

  document.addEventListener('change', function (e) {
    if (e.target && e.target.id === 'mockScope') { refreshMockSetup(); return; }
    if (e.target && e.target.id === 'aiProvider') {
      const p = AI_PRESETS[e.target.value];
      if (!p) return;
      const base = document.getElementById('aiBaseUrl'), model = document.getElementById('aiModel'), tip = document.getElementById('aiSettingsTip');
      if (p.baseUrl && base) base.value = p.baseUrl;
      if (p.model && model) model.value = p.model;
      if (tip && p.note) { tip.className = 'form-tip'; tip.textContent = p.note + ' 只调用 /chat/completions；若提示无法连接，可能是网络或该服务商限制了浏览器跨域（CORS）。'; }
    }
  });
  document.addEventListener('input', function (e) {
    if (e.target && e.target.id === 'aiBankName') ui.aiNameDraft = e.target.value.trim();
    if (e.target && e.target.dataset && e.target.dataset.mockType) refreshMockSetup();
  });

  /* ---------------- 安卓桥回调 ---------------- */
  window.onAndroidFiles = function (json) {
    let files;
    try { files = JSON.parse(json); } catch (e) { toast('读取文件失败'); return; }
    const mode = ui.pickMode || 'normal';
    ui.pickMode = 'normal';
    if (mode === 'ai') handleAiImportItems(files); else handleImportFiles(files);
  };
  window.onAndroidPickCancelled = function () { ui.pickMode = 'normal'; };
  window.onAndroidSaveResult = function (ok, message) { toast(message || (ok ? '保存成功' : '已取消保存')); };
  window.onAndroidBridgeNotice = function (message) { toast(message); };

  /* ---------------- 启动 ---------------- */
  JX.init().then(() => { render(); window.scrollTo(0, 0); }).catch(err => {
    console.error(err);
    appEl.innerHTML = '<div class="empty" style="margin:24px 16px"><div class="empty-icon">' + ic('info', 'lg') + '</div><h3>本地数据初始化失败</h3><p>' + esc(err && err.message ? err.message : '请关闭其他标签页后重试') + '</p></div>';
  });
})();
