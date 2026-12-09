'use strict';
/* ============================================================
   자료함 (Jaryoham) v0.2 — 화면
   · 대시보드 / 새 요청 / 요청 상세(승인·반려·독촉) / 설정 / 클라이언트 제출
   · 언어: 한국어 · English (헤더 토글, localStorage + ?lang=)
   ============================================================ */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s = '') => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const T = (k, v) => window.JH.t(k, v);
const L = o => window.JH.L(o);
const lang = () => window.JH.getLang();
const store = () => window.JHStore.api;

/* ---------- 날짜 유틸 ---------- */
const pad = n => String(n).padStart(2, '0');
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const addDays = (iso, n) => { const d = new Date((iso || todayISO()) + 'T00:00:00'); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
function dayDiff(iso) {
  if (!iso) return null;
  const a = new Date(String(iso).slice(0, 10) + 'T00:00:00');
  const b = new Date(todayISO() + 'T00:00:00');
  return Math.round((a - b) / 86400000);
}
const fmtDate = (iso, o) => window.JH.fmtDate(iso, o);
const fmtDateTime = ts => window.JH.fmtDateTime(ts);
const fmtSize = b => window.JH.fmtSize(b);
const num = n => window.JH.num(n);
function ddayText(iso) {
  const d = dayDiff(iso); if (d === null) return '';
  if (d < 0) return lang() === 'ko' ? `${-d}일 지남` : `${-d}d late`;
  if (d === 0) return lang() === 'ko' ? '오늘 마감' : 'due today';
  return lang() === 'ko' ? `${d}일 남음` : `${d}d left`;
}

/* ---------- 상태 ---------- */
const S = {
  ui: { filter: 'all', view: 'home', loading: true },
  reqs: [], org: {}, logs: [],
  draft: null,
  justCreated: null,
  remDrafts: {},
  client: null,
  authNeeded: false
};

const STAGE_OFFSET = { d3: -3, d1: -1, d0: 0, dp1: 1 };
const STAGES = ['d3', 'd1', 'd0', 'dp1'];

/* ---------- 파생 ---------- */
const reqPct = r => {
  const n = r.items.length;
  if (!n) return 0;
  const done = r.items.filter(i => i.status === 'approved' || (i.status === 'submitted' && (i.files || []).length)).length;
  return Math.round(done / n * 100);
};
const doneCount = r => r.items.filter(i => i.status !== 'pending').length;
const approvedCount = r => r.items.filter(i => i.status === 'approved').length;
const missingItems = r => r.items.filter(i => i.status === 'pending' || i.status === 'rejected');
const fileCount = r => r.items.reduce((a, i) => a + (i.files || []).length, 0);

function ddayChip(r) {
  if (r.status === 'completed') return `<span class="chip ok">${T('status.completed')}</span>`;
  const d = dayDiff(r.due);
  if (d === null) return '';
  if (d < 0) return `<span class="chip danger">D+${-d}</span>`;
  if (d === 0) return `<span class="chip danger">D-day</span>`;
  if (d <= 3) return `<span class="chip warn">D-${d}</span>`;
  return `<span class="chip mute">D-${d}</span>`;
}

function reminderState(r) {
  const e = (r.reminder && r.reminder.email) || {};
  const k = (r.reminder && r.reminder.kakao) || {};
  const eo = !!e.on, ko = !!k.on;
  if (eo && ko) return { kind: 'both', on: true, label: T('reminderBadge.both'), title: T('reminderBadge.titleBoth') };
  if (eo) return { kind: 'email', on: true, label: T('reminderBadge.email'), title: T('reminderBadge.titleOne') };
  if (ko) return { kind: 'kakao', on: true, label: T('reminderBadge.kakao'), title: T('reminderBadge.titleOne') };
  return { kind: 'off', on: false, label: T('reminderBadge.off'), title: T('reminderBadge.titleOff') };
}

function nextRun(r) {
  if (r.status === 'completed' || !missingItems(r).length) return null;
  const rem = r.reminder || {};
  const cands = [];
  ['email', 'kakao'].forEach(ch => {
    const cfg = rem[ch] || {};
    if (!cfg.on) return;
    (cfg.schedule || []).forEach(st => {
      if (STAGE_OFFSET[st] === undefined) return;
      const date = addDays(r.due, STAGE_OFFSET[st]);
      if (dayDiff(date) >= 0) cands.push({ date, stage: st, channel: ch });
    });
  });
  cands.sort((a, b) => a.date.localeCompare(b.date));
  return cands[0] || null;
}

/* ---------- 토스트 / 클립보드 ---------- */
let toastTimer = null;
function toast(msg) {
  const el = $('#toast'); if (!el) return;
  el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}
async function copyText(text, okMsg) {
  try { await navigator.clipboard.writeText(text); }
  catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (_) { }
    ta.remove();
  }
  toast(okMsg || T('common.copyDone'));
}

/* ---------- 라우팅 ---------- */
function parseRoute() {
  const h = (location.hash || '#/').replace(/^#/, '');
  if (h.startsWith('/c/')) return { name: 'client', token: h.slice(3) };
  if (h.startsWith('/r/')) return { name: 'detail', id: h.slice(3) };
  if (h === '/new') return { name: 'new' };
  if (h === '/settings') return { name: 'settings' };
  return { name: 'home' };
}

async function route(keepScroll) {
  const r = parseRoute();
  const app = $('#app');
  document.body.classList.toggle('client-body', r.name === 'client');
  const y = keepScroll ? window.scrollY : 0;

  if (r.name === 'client') { await renderClientRoute(r.token); if (keepScroll) requestAnimationFrame(() => window.scrollTo(0, y)); return; }

  S.ui.loading = true;
  if (!S.reqs.length) app.innerHTML = `<div class="boot">${T('common.loading')}</div>`;

  try {
    S.org = await store().getOrg();
    S.reqs = await store().listRequests();
    S.authNeeded = window.JHStore.mode === 'cloud' && !(await store().isAuthed());
  } catch (e) {
    console.warn('load failed', e);
    S.reqs = [];
    toast(String(e.message || e));
  }
  S.ui.loading = false;

  let view = '';
  if (r.name === 'settings') view = renderSettings();
  else if (S.authNeeded) view = renderAuthGate();
  else if (r.name === 'new') view = renderNew();
  else if (r.name === 'detail') view = await renderDetailRoute(r.id);
  else view = renderDashboard();

  app.innerHTML = siteHeader(r.name) + `<main class="wrap">${view}</main>` + siteFooter();
  if (r.name === 'detail') bindDetail(r.id);
  if (keepScroll) requestAnimationFrame(() => window.scrollTo(0, y));
}

/* ---------- 공통 레이아웃 ---------- */
function iconFolder(s = 16) { return `<svg class="icon" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>`; }
function iconPlus(s = 16) { return `<svg class="icon" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`; }
function iconCheck(s = 18) { return `<svg class="icon" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>`; }
function iconLink(s = 14) { return `<svg class="icon" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg>`; }
function iconSend(s = 15) { return `<svg class="icon" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/></svg>`; }
function iconMail(s = 15) { return `<svg class="icon" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.5 7 8.5 6 8.5-6"/></svg>`; }
function iconChat(s = 15) { return `<svg class="icon" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 21l1.9-4.4A8 8 0 1 1 21 12z"/></svg>`; }
function iconDownload(s = 15) { return `<svg class="icon" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7 11 5 5 5-5"/><path d="M4 20h16"/></svg>`; }
function iconBack(s = 15) { return `<svg class="icon" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m14 6-6 6 6 6"/></svg>`; }
function iconFile(s = 14) { return `<svg class="icon" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></svg>`; }
function iconCloud(s = 14) { return `<svg class="icon" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18h9.5a3.5 3.5 0 0 0 .4-7A5 5 0 0 0 7.4 9.6 4.2 4.2 0 0 0 7 18z"/></svg>`; }

function langToggle(small) {
  const l = lang();
  return `<div class="lang-toggle ${small ? 'sm' : ''}" role="group" aria-label="${T('lang.switch')}">
    <button data-act="lang" data-lang="ko" class="${l === 'ko' ? 'on' : ''}" aria-pressed="${l === 'ko'}">KO</button>
    <button data-act="lang" data-lang="en" class="${l === 'en' ? 'on' : ''}" aria-pressed="${l === 'en'}">EN</button>
  </div>`;
}

function siteHeader(viewName) {
  const on = viewName;
  return `<header class="site-head">
    <div class="head-inner">
      <a class="brand" href="#/">
        <span class="brand-mark">${iconFolder(18)}</span>
        <span class="brand-text">
          <span class="brand-name">${T('brand.name')}</span>
          <span class="brand-sub">${T('brand.sub')}</span>
        </span>
      </a>
      <nav class="head-nav">
        <a href="#/" class="${on === 'home' ? 'is-on' : ''}">${T('nav.dashboard')}</a>
        <a href="#/new" class="${on === 'new' ? 'is-on' : ''}">${T('nav.new')}</a>
        <a href="#/settings" class="${on === 'settings' ? 'is-on' : ''}">${T('nav.settings')}</a>
      </nav>
      <div class="head-actions">
        <span class="mode-chip ${window.JHStore.mode}" title="${window.JHStore.mode === 'demo' ? T('dash.demoTitle') : T('mode.cloud')}">
          ${window.JHStore.mode === 'demo' ? iconCloud(12) : iconCheck(12)}${T(window.JHStore.mode === 'demo' ? 'mode.demo' : 'mode.cloud')}
        </span>
        ${langToggle()}
        <button class="btn btn-primary btn-sm-hide" data-act="new">${iconPlus(15)} ${T('dash.newCta')}</button>
      </div>
    </div>
  </header>`;
}

function siteFooter() {
  return `<footer class="site-foot"><div class="foot-inner">
    <span>${T('footer.ver', { mode: T(window.JHStore.mode === 'demo' ? 'mode.demo' : 'mode.cloud') })}</span>
    <span class="dot">·</span>
    <span>${T('footer.noPay')}</span>
    <span class="sp">
      <button data-act="pricing">${T('footer.pricing')}</button>
      <button data-act="reset">${T('footer.reset')}</button>
    </span>
  </div></footer>`;
}

/* ============================================================
   대시보드
   ============================================================ */
function filteredReqs() {
  const f = S.ui.filter;
  if (f === 'active') return S.reqs.filter(r => r.status !== 'completed');
  if (f === 'due') return S.reqs.filter(r => r.status !== 'completed' && (dayDiff(r.due) === null ? false : dayDiff(r.due) <= 3));
  if (f === 'done') return S.reqs.filter(r => r.status === 'completed');
  return S.reqs;
}

function renderDashboard() {
  const active = S.reqs.filter(r => r.status !== 'completed');
  const avg = active.length ? Math.round(active.reduce((a, r) => a + reqPct(r), 0) / active.length) : 0;
  const soon = active.filter(r => { const d = dayDiff(r.due); return d !== null && d <= 3; }).length;
  const files = S.reqs.reduce((a, r) => a + fileCount(r), 0);
  const list = filteredReqs();

  return `
  <section class="page-head">
    <div>
      <h1>${T('dash.title')}</h1>
      <p class="page-sub">${T('dash.sub', { n: active.length, soon })}</p>
    </div>
  </section>

  ${window.JHStore.mode === 'demo' ? `<div class="mode-banner">
    <span class="mb-icon">${iconCloud(16)}</span>
    <div class="mb-text"><strong>${T('dash.demoTitle')}</strong><span>${T('dash.demoBody')}</span></div>
    <a class="btn btn-sm" href="#/settings">${T('dash.demoCta')}</a>
  </div>` : ''}

  <div class="stats">
    <div class="stat"><div class="k">${T('dash.statActive')}</div><div class="v">${active.length}<small>${T('dash.unitCount')}</small></div></div>
    <div class="stat"><div class="k">${T('dash.statAvg')}</div><div class="v">${avg}<small>${T('dash.unitPct')}</small></div></div>
    <div class="stat"><div class="k">${T('dash.statDue')}</div><div class="v">${soon}<small>${T('dash.unitCount')}</small></div></div>
    <div class="stat"><div class="k">${T('dash.statFiles')}</div><div class="v">${num(files)}<small>${T('common.count')}</small></div></div>
  </div>

  <section class="section">
    <div class="section-head">
      <h2>${T('dash.listTitle')}</h2>
      <span class="muted">${S.reqs.length}${T('common.count')} · ${T('dash.listSort')}</span>
      <div class="filters" role="tablist">
        ${[['all', 'dash.filterAll'], ['active', 'dash.filterActive'], ['due', 'dash.filterDue'], ['done', 'dash.filterDone']]
      .map(([k, key]) => `<button role="tab" aria-selected="${S.ui.filter === k}" data-act="filter" data-f="${k}" class="${S.ui.filter === k ? 'is-on' : ''}">${T(key)}${k === 'all' ? ` ${S.reqs.length}` : ''}</button>`).join('')}
      </div>
    </div>

    ${list.length ? `<div class="req-list">${list.map(reqRow).join('')}</div>`
      : S.reqs.length ? `<div class="empty">${T('dash.emptyFilter')}</div>`
        : `<div class="empty big">
        <strong>${T('dash.emptyTitle')}</strong>
        <p>${T('dash.emptyBody')}</p>
        <button class="btn btn-primary" data-act="new">${iconPlus(15)} ${T('dash.emptyCta')}</button>
      </div>`}
  </section>`;
}

function reqRow(r) {
  const pct = reqPct(r);
  const rem = reminderState(r);
  const cls = ['c1', 'c2', 'c3', 'c4'][Math.abs((String(L(r.clientName)).length + r.items.length)) % 4];
  const initial = String(L(r.clientName) || '?').slice(0, 1);
  return `<article class="req-row" data-act="open" data-id="${r.id}" tabindex="0" role="link" aria-label="${esc(L(r.clientName))} ${esc(L(r.project))}">
    <div class="rr-id">
      <span class="avatar ${cls}">${esc(initial)}</span>
      <div class="rr-text">
        <div class="rr-client">${esc(L(r.clientName))}<span class="type-chip">${esc(window.JH.typeLabel(r.typeKey))}</span></div>
        <div class="rr-project">${esc(L(r.project))}</div>
      </div>
    </div>
    <div class="rr-progress">
      <div class="bar ${pct === 100 ? 'done' : ''}" aria-label="${T('dash.progressAria', { p: pct })}"><i style="width:${pct}%"></i></div>
      <div class="rr-nums"><span>${T('dash.submittedLine', { done: doneCount(r), total: r.items.length })}</span><b>${pct}%</b></div>
    </div>
    <div class="rr-side">
      <div class="rr-badges">${ddayChip(r)}${r.status === 'completed' ? '' : `<span class="rem-badge ${rem.on ? 'on' : ''} ${rem.kind}" title="${esc(rem.title)}">${rem.on ? iconMail(11) : ''}${rem.on && rem.kind === 'both' ? iconChat(11) : (rem.kind === 'kakao' && rem.on ? iconChat(11) : '')} ${esc(rem.label)}</span>`}</div>
      <div class="rr-meta">${T('dash.dueLine', { date: fmtDate(r.due) })} · ${T('dash.filesLine', { n: fileCount(r) })}</div>
    </div>
    <div class="rr-actions">
      <button class="btn btn-sm" data-act="copy-link" data-id="${r.id}" title="${T('common.copyLink')}">${iconLink(13)}<span class="rr-btn-label">${T('common.copyLink')}</span></button>
      <button class="btn btn-sm btn-soft" data-act="open" data-id="${r.id}">${T('common.open')}</button>
    </div>
  </article>`;
}

/* ============================================================
   요청 상세
   ============================================================ */
async function renderDetailRoute(id) {
  let r = S.reqs.find(x => x.id === id);
  if (!r) { try { r = await store().getRequest(id); } catch (e) { r = null; } }
  if (!r) return `<div class="empty big"><strong>${T('common.notFound')}</strong><p>${T('detail.notFoundBody')}</p><a class="btn" href="#/">${T('common.goDashboard')}</a></div>`;
  return renderDetail(r);
}

function renderDetail(r) {
  const pct = reqPct(r);
  const cats = [];
  r.items.forEach(i => { if (!cats.includes(i.cat)) cats.push(i.cat); });
  const rem = S.remDrafts[r.id] || r.reminder || { email: { on: false, to: '', schedule: [] }, kakao: { on: false, to: '', schedule: [] } };
  const created = S.justCreated === r.id;
  const submittedN = r.items.filter(i => i.status === 'submitted').length;
  const days = (S.org && S.org.plan === 'pro') ? 90 : 30;

  return `
  ${created ? `<div class="panel created-panel">
    <div class="created-hero">
      <div class="created-icon">${iconCheck(20)}</div>
      <div class="created-body">
        <h2>${T('create.createdTitle')}</h2>
        <p class="tiny muted">${T('create.createdBody')}</p>
        <div class="copy-box"><code>${esc(clientUrl(r))}</code><button class="btn btn-sm" data-act="copy-link" data-id="${r.id}">${T('common.copy')}</button></div>
        <div class="created-actions">
          <button class="btn btn-sm btn-primary" data-act="copy-message" data-id="${r.id}">${iconSend(13)} ${T('create.copyKakao')}</button>
          <a class="btn btn-sm" href="${esc(clientUrl(r))}" target="_blank" rel="noopener">${T('create.openClient')}</a>
          <button class="btn btn-sm btn-ghost" data-act="print-req" data-id="${r.id}">${T('detail.printReq')}</button>
        </div>
      </div>
    </div>
  </div>` : ''}

  <div class="detail-head">
    <button class="btn btn-ghost btn-sm" data-act="back">${iconBack(14)} ${T('common.back')}</button>
    <div class="dh-main">
      <div class="dh-title-row">
        <h1>${esc(L(r.project))}</h1>
        ${ddayChip(r)}
        <span class="chip ${r.status === 'completed' ? 'ok' : 'brand'}">${T(r.status === 'completed' ? 'status.completed' : 'status.active')}</span>
      </div>
      <p class="page-sub">${esc(L(r.clientName))} · ${esc(r.contact || '—')} · ${T('detail.retention', { days })}</p>
    </div>
    <div class="ring" style="--p:${pct}" title="${T('dash.progressAria', { p: pct })}"><span>${pct}%</span></div>
  </div>

  <div class="stats stats-tight">
    <div class="stat"><div class="k">${T('detail.approvedLabel')}</div><div class="v">${approvedCount(r)}<small>/${r.items.length}</small></div></div>
    <div class="stat"><div class="k">${T('status.pending')}</div><div class="v">${missingItems(r).length}<small>${T('common.count')}</small></div></div>
    <div class="stat"><div class="k">${T('common.files')}</div><div class="v">${num(fileCount(r))}<small>${T('common.count')}</small></div></div>
    <div class="stat"><div class="k">${T('reminder.title')}</div><div class="v sm">${esc(reminderState(r).label)}</div></div>
  </div>

  <div class="detail-grid">
    <section class="panel items-panel">
      <div class="panel-head">
        <div>
          <h2>${T('detail.itemsTitle')}</h2>
          <p class="tiny muted">${T('detail.itemsHint')}</p>
        </div>
        <div class="panel-head-actions">
          ${submittedN ? `<button class="btn btn-sm" data-act="approve-all" data-id="${r.id}">${iconCheck(13)} ${T('detail.reviewAll')}</button>` : ''}
          <button class="btn btn-sm btn-soft" data-act="zip" data-id="${r.id}" ${fileCount(r) ? '' : 'disabled'} title="${T('detail.zipHint', { n: fileCount(r) })}">${iconDownload(13)} ${T('detail.zip')}${fileCount(r) ? ` (${fileCount(r)})` : ''}</button>
        </div>
      </div>

      ${cats.map(cat => `<div class="cat-block">
        <div class="cat-name">${esc(window.JH.catLabel(r.typeKey, cat))}</div>
        ${r.items.filter(i => i.cat === cat).map(i => itemRow(r, i)).join('')}
      </div>`).join('')}
    </section>

    <aside class="detail-aside">
      ${reminderPanel(r, rem)}
      ${reminderLogPanel(r)}
      ${activityPanel(r)}
      <div class="panel">
        <h2 class="panel-title">${T('detail.openClient')}</h2>
        <div class="copy-box small"><code>${esc(clientUrl(r))}</code></div>
        <div class="aside-actions">
          <button class="btn btn-sm" data-act="copy-link" data-id="${r.id}">${iconLink(13)} ${T('detail.copyLink')}</button>
          <a class="btn btn-sm" href="${esc(clientUrl(r))}" target="_blank" rel="noopener">${T('common.open')}</a>
        </div>
        <div class="aside-actions" style="margin-top:8px">
          <button class="btn btn-sm btn-ghost" data-act="print-req" data-id="${r.id}">${T('detail.printReq')}</button>
          <button class="btn btn-sm btn-ghost" data-act="print-status" data-id="${r.id}">${T('detail.printStatus')}</button>
        </div>
        <button class="btn btn-sm btn-block ${r.status === 'completed' ? '' : 'btn-soft'}" style="margin-top:10px" data-act="toggle-complete" data-id="${r.id}">
          ${r.status === 'completed' ? T('detail.reopen') : T('detail.complete')}
        </button>
      </div>
    </aside>
  </div>`;
}

function itemRow(r, i) {
  const st = i.status;
  const label = L(i.label);
  const desc = L(i.desc);
  const files = i.files || [];
  const actions = [];
  if (st === 'submitted') {
    actions.push(`<button class="btn btn-sm btn-approve" data-act="approve" data-id="${r.id}" data-item="${i.id}">${iconCheck(12)} ${T('detail.approve')}</button>`);
    actions.push(`<button class="btn btn-sm btn-reject" data-act="reject" data-id="${r.id}" data-item="${i.id}">${T('detail.reject')}</button>`);
  } else if (st === 'rejected') {
    actions.push(`<button class="btn btn-sm btn-approve" data-act="approve" data-id="${r.id}" data-item="${i.id}">${iconCheck(12)} ${T('detail.approve')}</button>`);
  } else if (st === 'approved') {
    actions.push(`<button class="btn btn-sm btn-ghost" data-act="reopen-item" data-id="${r.id}" data-item="${i.id}">${T('detail.revert')}</button>`);
  } else {
    actions.push(`<button class="btn btn-sm btn-ghost item-quick" data-act="mark-received" data-id="${r.id}" data-item="${i.id}" title="${T('detail.markReceived')}">${iconCheck(12)} ${T('detail.markReceived')}</button>`);
  }
  return `<div class="item st-${st}">
    <div class="item-top">
      <span class="pill ${st}">${T('status.' + st)}</span>
      <div class="item-name">${esc(label)}${i.required ? `<span class="req">${T('common.required')}</span>` : ''}</div>
      <div class="item-actions">${actions.join('')}</div>
    </div>
    ${desc ? `<div class="item-desc">${esc(desc)}</div>` : ''}
    ${files.length ? `<div class="item-files">${files.map((f, n) => `<button class="file-chip" data-act="file" data-id="${r.id}" data-item="${i.id}" data-file="${f.id}" title="${T('common.download')}">${iconFile(12)}<span>${esc(f.name)}</span><em>${fmtSize(f.size)}</em></button>`).join('')}</div>` : ''}
    ${st === 'rejected' && i.note ? `<div class="item-note"><b>${T('detail.rejectedNote')}</b> ${esc(i.note)}</div>` : ''}
  </div>`;
}

function reminderPanel(r, rem) {
  const e = rem.email || { on: false, to: '', schedule: [] };
  const k = rem.kakao || { on: false, to: '', schedule: [] };
  const nr = nextRun({ ...r, reminder: rem });
  return `<section class="panel rem-panel" data-req="${r.id}">
    <div class="panel-head">
      <div>
        <h2>${T('reminder.title')}</h2>
        <p class="tiny muted">${T('reminder.hint')}</p>
      </div>
      <span class="chip ${(e.on || k.on) ? 'ok' : 'mute'}">${(e.on || k.on) ? T('reminder.on') : T('reminder.off')}</span>
    </div>

    <div class="rem-channel ${e.on ? 'on' : ''}">
      <div class="rem-ch-head">
        <span class="rem-ico mail">${iconMail(14)}</span>
        <div class="rem-ch-name"><b>${T('reminder.email')}</b><small>${T('reminder.emailDesc')}</small></div>
        <button class="switch ${e.on ? 'on' : ''}" data-act="rem-toggle" data-ch="email" aria-pressed="${e.on}" aria-label="${T('reminder.email')}"><i></i></button>
      </div>
      <input type="email" class="rem-to" data-rem="email.to" value="${esc(e.to || '')}" placeholder="${T('reminder.emailPh')}" aria-label="${T('reminder.emailTo')}">
    </div>

    <div class="rem-channel ${k.on ? 'on' : ''}">
      <div class="rem-ch-head">
        <span class="rem-ico kakao">${iconChat(14)}</span>
        <div class="rem-ch-name"><b>${T('reminder.kakao')}</b><small>${T('reminder.kakaoDesc')}</small></div>
        <button class="switch ${k.on ? 'on' : ''}" data-act="rem-toggle" data-ch="kakao" aria-pressed="${k.on}" aria-label="${T('reminder.kakao')}"><i></i></button>
      </div>
      <input type="tel" class="rem-to" data-rem="kakao.to" value="${esc(k.to || '')}" placeholder="${T('reminder.kakaoPh')}" aria-label="${T('reminder.kakaoTo')}">
    </div>

    <div class="rem-sched">
      <div class="rem-sched-label">${T('reminder.schedule')}</div>
      <div class="sched-chips">
        ${STAGES.map(st => `<button class="sched ${(e.schedule || []).includes(st) || (k.schedule || []).includes(st) ? 'on' : ''}" data-act="rem-stage" data-stage="${st}" title="${T('reminder.' + st + 'Desc')}">${T('reminder.' + st)}</button>`).join('')}
      </div>
      <div class="rem-next ${nr ? '' : 'muted'}">${nr ? T('reminder.nextRun', { date: fmtDate(nr.date, { weekday: true }) }) : T('reminder.noNextRun')}</div>
    </div>

    <div class="rem-preview">
      <div class="rem-preview-head">
        <div class="seg" role="tablist">
          <button role="tab" aria-selected="${S.ui.preview !== 'kakao'}" data-act="rem-preview" data-ch="email" class="${S.ui.preview !== 'kakao' ? 'on' : ''}">${T('reminder.previewEmail')}</button>
          <button role="tab" aria-selected="${S.ui.preview === 'kakao'}" data-act="rem-preview" data-ch="kakao" class="${S.ui.preview === 'kakao' ? 'on' : ''}">${T('reminder.previewKakao')}</button>
        </div>
        <span class="tiny muted">${T('reminder.preview')}</span>
      </div>
      <div class="preview-slot" id="previewSlot">${previewHtml(r, rem)}</div>
      <p class="tiny muted preview-note">${T('reminder.previewNote')}</p>
    </div>

    <div class="rem-actions">
      <button class="btn btn-primary btn-block" data-act="rem-save" data-id="${r.id}">${T('reminder.save')}</button>
      <button class="btn btn-sm btn-ghost btn-block" data-act="rem-test" data-id="${r.id}">${T('reminder.testSend')}</button>
    </div>
  </section>`;
}

function reminderLogPanel(r) {
  const logs = r.reminderLogs || [];
  return `<section class="panel">
    <h2 class="panel-title">${T('detail.reminderLog')}</h2>
    ${logs.length ? `<div class="log">${logs.slice(0, 6).map(l => `<div class="log-item">
      <time>${fmtDateTime(l.at)}</time>
      <span>${l.channel === 'email' ? iconMail(12) : iconChat(12)} ${T('reminder.' + l.stage)} · ${l.channel === 'email' ? T('reminder.email') : T('reminder.kakao')}</span>
      <span class="log-tag">${l.status === 'sent' ? 'sent' : 'test'}</span>
    </div>`).join('')}</div>` : `<p class="tiny muted">${T('detail.reminderLogEmpty')}</p>`}
  </section>`;
}

function activityPanel(r) {
  return `<section class="panel">
    <h2 class="panel-title">${T('detail.activity')}</h2>
    <div class="log" id="activityLog"><p class="tiny muted">${T('detail.activityEmpty')}</p></div>
  </section>`;
}

/* ---------- 미리보기 문구 ---------- */
function stageLead(stage) {
  const ko = {
    d3: '아직 받지 못한 자료가 있어 미리 안내드립니다.',
    d1: '마감이 하루 앞으로 다가왔습니다.',
    d0: '오늘이 자료 마감일입니다.',
    dp1: '자료 마감일이 지났습니다. 일정에 영향이 가지 않도록 확인 부탁드립니다.'
  };
  const en = {
    d3: 'A few items are still outstanding, so here is an early reminder.',
    d1: 'The deadline is tomorrow.',
    d0: 'Today is the deadline for these documents.',
    dp1: 'The deadline has passed. Please help us keep the schedule on track.'
  };
  return (lang() === 'ko' ? ko : en)[stage] || ko.d1;
}

function missingList(r, max = 5) {
  const miss = missingItems(r);
  const lines = miss.slice(0, max).map(i => `· ${L(i.label)}`);
  if (miss.length > max) lines.push(lang() === 'ko' ? `· 외 ${miss.length - max}개` : `· ${miss.length - max} more`);
  return { text: lines.join('\n'), count: miss.length };
}

function emailParts(r, stage) {
  const org = S.org || {};
  const miss = missingList(r);
  const subject = T('reminder.subject', { org: L(org.name) || T('brand.name'), client: L(r.clientName), project: L(r.project) });
  const body = lang() === 'ko'
    ? `안녕하세요, ${L(r.clientName)} 담당자님.
${L(org.name) || ''} ${L(org.owner) || ''}입니다.

'${L(r.project)}' 진행을 위해 아래 자료를 아직 기다리고 있습니다. (${miss.count}개)
${stageLead(stage)}

${miss.text}

아래 버튼에서 파일을 올려주시면 바로 확인하겠습니다. 앱 설치나 로그인은 필요 없습니다.

마감: ${fmtDate(r.due, { weekday: true })}${r.due ? ` (${ddayText(r.due)})` : ''}

감사합니다.
${L(org.name) || ''} · ${L(org.owner) || ''}${org.phone ? ` · ${org.phone}` : ''}`
    : `Hi ${L(r.clientName)} team,

This is ${L(org.owner) || ''} from ${L(org.name) || ''}.

We are still waiting on ${miss.count} item(s) for “${L(r.project)}”. ${stageLead(stage)}

${miss.text}

Use the button below to upload — no account or app needed.

Due: ${fmtDate(r.due, { weekday: true })}${r.due ? ` (${ddayText(r.due)})` : ''}

Thanks,
${L(org.name) || ''} · ${L(org.owner) || ''}${org.phone ? ` · ${org.phone}` : ''}`;
  return { subject, body, count: miss.count };
}

function kakaoParts(r, stage) {
  const org = S.org || {};
  const miss = missingList(r, 4);
  const body = lang() === 'ko'
    ? `${L(r.clientName)} 담당자님, ${L(org.name) || ''}입니다.

‘${L(r.project)}’ 자료 중 ${miss.count}개가 아직 도착하지 않았습니다.
${stageLead(stage)}

${miss.text}

마감 ${fmtDate(r.due)} (${ddayText(r.due)})`
    : `${L(r.clientName)} team, this is ${L(org.name) || ''}.

${miss.count} item(s) for “${L(r.project)}” have not arrived yet.
${stageLead(stage)}

${miss.text}

Due ${fmtDate(r.due)} (${ddayText(r.due)})`;
  return { header: T('reminder.kakaoHeader'), body, button: T('reminder.kakaoBtn'), count: miss.count };
}

function previewHtml(r, rem) {
  const stage = pickStage(rem);
  if (S.ui.preview === 'kakao') {
    const k = kakaoParts(r, stage);
    return `<div class="kakao-preview">
      <div class="kp-bubble">
        <div class="kp-head">${esc(k.header)}</div>
        <div class="kp-body">${esc(k.body)}</div>
        <div class="kp-btn">${esc(k.button)}</div>
      </div>
      <div class="kp-foot">${T('reminder.kakaoDesc')}</div>
    </div>`;
  }
  const e = emailParts(r, stage);
  return `<div class="mail-preview">
    <div class="mp-row"><span>${lang() === 'ko' ? '받는 사람' : 'To'}</span><b>${esc((rem.email && rem.email.to) || T('reminder.emailPh'))}</b></div>
    <div class="mp-row"><span>${lang() === 'ko' ? '제목' : 'Subject'}</span><b>${esc(e.subject)}</b></div>
    <div class="mp-body">${esc(e.body)}</div>
    <div class="mp-btn-row"><span class="mp-btn">${T('reminder.kakaoBtn')}</span></div>
  </div>`;
}

function pickStage(rem) {
  const all = [...((rem.email && rem.email.schedule) || []), ...((rem.kakao && rem.kakao.schedule) || [])];
  if (!all.length) return 'd1';
  return all.includes('d1') ? 'd1' : all[0];
}

/* ---------- 상세 화면 인터랙션 ---------- */
function bindDetail(id) {
  const r = S.reqs.find(x => x.id === id) || { id };
  const remInputs = $$('[data-rem]');
  remInputs.forEach(inp => {
    inp.addEventListener('input', () => {
      const cur = remFor(r);
      const [ch, field] = inp.dataset.rem.split('.');
      cur[ch] = cur[ch] || { on: false, to: '', schedule: [] };
      cur[ch][field] = inp.value;
      S.remDrafts[r.id] = cur;
    });
  });
  // 활동 기록 채우기
  const box = $('#activityLog');
  if (box) {
    store().activity(r.id, 8).then(items => {
      if (!items || !items.length) return;
      box.innerHTML = items.map(l => `<div class="log-item"><time>${fmtDateTime(l.at)}</time><span>${esc(L(l.text))}</span></div>`).join('');
    }).catch(() => { });
  }
}

function remFor(r) {
  return S.remDrafts[r.id] || JSON.parse(JSON.stringify(r.reminder || { email: { on: false, to: '', schedule: [] }, kakao: { on: false, to: '', schedule: [] } }));
}

function refreshPreview(r) {
  const slot = $('#previewSlot');
  if (slot) slot.innerHTML = previewHtml(r, remFor(r));
  const next = $('.rem-next');
  if (next) {
    const nr = nextRun({ ...r, reminder: remFor(r) });
    next.textContent = nr ? T('reminder.nextRun', { date: fmtDate(nr.date, { weekday: true }) }) : T('reminder.noNextRun');
  }
}

/* ---------- 클라이언트 링크 + 메시지 ---------- */
function clientBase() {
  return location.origin + location.pathname;
}
function clientUrl(r) {
  return `${clientBase()}#/c/${r.token}`;
}
function messageText(r) {
  const org = S.org || {};
  const miss = missingList(r, 5);
  if (lang() === 'ko') {
    return `안녕하세요, ${L(r.clientName)} 담당자님.
${L(org.name) || ''} ${L(org.owner) || ''}입니다.

‘${L(r.project)}’ 진행을 위해 아래 자료를 부탁드립니다.
${miss.count ? `\n${miss.text}\n` : ''}
아래 링크에서 파일을 올려주시면 바로 전달됩니다. 앱 설치나 로그인은 필요 없습니다.
${clientUrl(r)}

마감: ${fmtDate(r.due)}${r.due ? ` (${ddayText(r.due)})` : ''}
감사합니다.`;
  }
  return `Hi ${L(r.clientName)} team,

This is ${L(org.owner) || ''} from ${L(org.name) || ''}.

Please send the documents below for “${L(r.project)}”.
${miss.count ? `\n${miss.text}\n` : ''}
Upload them here — no account or app needed:
${clientUrl(r)}

Due: ${fmtDate(r.due)}${r.due ? ` (${ddayText(r.due)})` : ''}

Thanks!`;
}

/* ============================================================
   새 요청
   ============================================================ */
function ensureDraft() {
  if (!S.draft) {
    S.draft = {
      clientName: '', contact: '', typeKey: 'branding', project: '', due: addDays(todayISO(), 7),
      memo: T('create.memoDefault'), items: makeDraftItems('branding'),
      reminder: { email: { on: true, to: '', schedule: ['d3', 'd1', 'd0'] }, kakao: { on: false, to: '', schedule: ['d1', 'd0'] } }
    };
  }
  return S.draft;
}
function makeDraftItems(typeKey) {
  const ty = window.JH.TYPES[typeKey];
  return ty.items.map((it, idx) => ({
    id: 'i_' + it.id, cat: it.cat, label: it.label, desc: it.desc,
    required: !!it.required, position: idx, on: true, custom: false, status: 'pending', files: []
  }));
}

function renderNew() {
  const d = ensureDraft();
  const onItems = d.items.filter(i => i.on);
  const cats = [];
  onItems.forEach(i => { if (!cats.includes(i.cat)) cats.push(i.cat); });
  const reqCount = onItems.filter(i => i.required).length;

  return `
  <section class="page-head">
    <div><h1>${T('create.title')}</h1><p class="page-sub">${T('create.sub')}</p></div>
    <button class="btn btn-ghost btn-sm" data-act="back">${iconBack(14)} ${T('common.back')}</button>
  </section>

  <div class="create-grid">
    <div class="panel">
      <div class="field">
        <label for="fClient">${T('create.client')}</label>
        <input id="fClient" type="text" placeholder="${T('create.clientPh')}" value="${esc(d.clientName)}" data-draft="clientName" autocomplete="organization">
      </div>
      <div class="field">
        <label for="fContact">${T('create.contact')} <span class="hint">${T('common.optional')}</span></label>
        <input id="fContact" type="text" placeholder="${T('create.contactPh')}" value="${esc(d.contact)}" data-draft="contact">
      </div>
      <div class="field">
        <label>${T('create.type')} <span class="hint">${T('create.typeHint')}</span></label>
        <div class="type-grid">
          ${window.JH.TYPE_KEYS.map(k => `<button class="type-btn ${d.typeKey === k ? 'is-on' : ''}" data-act="type" data-type="${k}">
            <strong>${esc(window.JH.typeLabel(k))}</strong><span>${esc(window.JH.typeShort(k))}</span>
            <em>${window.JH.TYPES[k].items.length}</em>
          </button>`).join('')}
        </div>
      </div>
      <div class="field">
        <label for="fProject">${T('create.project')}</label>
        <input id="fProject" type="text" placeholder="${T('create.projectPh')}" value="${esc(d.project)}" data-draft="project">
      </div>
      <div class="row-2">
        <div class="field">
          <label for="fDue">${T('create.due')}</label>
          <input id="fDue" type="date" value="${esc(d.due)}" data-draft="due">
        </div>
        <div class="field">
          <label>${T('create.itemsCount')}</label>
          <div class="summary-strip"><span id="draftSummary">${T('create.summaryRequired', { r: reqCount, t: onItems.length })}</span></div>
        </div>
      </div>
      <div class="field">
        <label for="fMemo">${T('create.memo')} <span class="hint">${T('create.memoHint')}</span></label>
        <textarea id="fMemo" data-draft="memo">${esc(d.memo)}</textarea>
      </div>

      <div class="mini-rem">
        <div class="mini-rem-head"><b>${T('create.reminderTitle')}</b><span class="tiny muted">${T('create.reminderHint')}</span></div>
        <div class="mini-rem-row">
          <label class="check"><input type="checkbox" ${d.reminder.email.on ? 'checked' : ''} data-draft-rem="email.on"> ${T('reminder.email')}</label>
          <input type="email" class="mini-input" placeholder="${T('reminder.emailPh')}" value="${esc(d.reminder.email.to)}" data-draft-remto="email">
        </div>
        <div class="mini-rem-row">
          <label class="check"><input type="checkbox" ${d.reminder.kakao.on ? 'checked' : ''} data-draft-rem="kakao.on"> ${T('reminder.kakao')}</label>
          <input type="tel" class="mini-input" placeholder="${T('reminder.kakaoPh')}" value="${esc(d.reminder.kakao.to)}" data-draft-remto="kakao">
        </div>
      </div>

      <button class="btn btn-primary btn-block" data-act="create">${iconSend(15)} ${T('create.submit')}</button>
    </div>

    <div class="panel checklist-panel">
      <div class="checklist-head"><strong>${T('create.checklist')}</strong><span class="muted">${T('create.checklistHint')}</span></div>
      <div class="checklist">
        ${cats.map(cat => `<div class="cat">
          <div class="cat-name">${esc(window.JH.catLabel(d.typeKey, cat))}</div>
          ${onItems.filter(i => i.cat === cat).map(i => `<div class="ci">
            <input type="checkbox" checked data-act="toggle-on" data-item="${i.id}" aria-label="${esc(L(i.label))}">
            <label class="lbl">${esc(L(i.label))}${i.required ? `<span class="req">${T('common.required')}</span>` : ''}<small>${esc(L(i.desc))}</small></label>
            ${i.custom ? `<button class="del" data-act="del-item" data-item="${i.id}" aria-label="${T('common.delete')}">×</button>` : ''}
          </div>`).join('')}
        </div>`).join('')}
        <div class="add-item">
          <input type="text" placeholder="${T('create.addItemPh')}" id="fNewItem">
          <button class="btn btn-sm" data-act="add-item">${T('common.add')}</button>
        </div>
      </div>
    </div>
  </div>`;
}

/* ============================================================
   설정
   ============================================================ */
function renderSettings() {
  const cfg = window.JHStore.readConfig();
  const org = S.org || {};
  return `
  <section class="page-head">
    <div><h1>${T('settings.title')}</h1><p class="page-sub">${T('settings.sub')}</p></div>
    <button class="btn btn-ghost btn-sm" data-act="back">${iconBack(14)} ${T('common.back')}</button>
  </section>

  <div class="settings-grid">
    <section class="panel">
      <h2 class="panel-title">${T('settings.orgTitle')}</h2>
      <p class="tiny muted" style="margin:-4px 0 12px">${T('settings.orgHint')}</p>
      <div class="field"><label for="sName">${T('settings.orgName')}</label><input id="sName" type="text" value="${esc(L(org.name))}"></div>
      <div class="field"><label for="sOwner">${T('settings.owner')}</label><input id="sOwner" type="text" value="${esc(L(org.owner))}"></div>
      <div class="row-2">
        <div class="field"><label for="sPhone">${T('settings.phone')}</label><input id="sPhone" type="tel" value="${esc(org.phone || '')}"></div>
        <div class="field"><label for="sEmail">${T('settings.email')}</label><input id="sEmail" type="email" value="${esc(org.email || '')}"></div>
      </div>
      <button class="btn btn-primary" data-act="org-save">${T('common.save')}</button>
    </section>

    <section class="panel">
      <h2 class="panel-title">${T('settings.langTitle')}</h2>
      <p class="tiny muted" style="margin:-4px 0 12px">${T('settings.langHint')}</p>
      <div class="lang-choice">
        ${langToggle()}
        <span class="muted tiny">${T('lang.ko')} / ${T('lang.en')}</span>
      </div>
      <h2 class="panel-title" style="margin-top:20px">${T('settings.retentionTitle')}</h2>
      <p class="tiny muted">${T('settings.retentionBody', { days: org.plan === 'pro' ? 90 : 30 })}</p>
    </section>

    <section class="panel span-2">
      <div class="panel-head">
        <div>
          <h2>${T('settings.sbTitle')}</h2>
          <p class="tiny muted">${T('settings.sbHint')}</p>
        </div>
        <span class="chip ${window.JHStore.mode === 'cloud' ? 'ok' : 'mute'}">${T(window.JHStore.mode === 'cloud' ? 'mode.cloud' : 'mode.demo')}</span>
      </div>
      <div class="field"><label for="sbUrl">${T('settings.sbUrl')}</label><input id="sbUrl" type="text" placeholder="https://xxxx.supabase.co" value="${esc(cfg.url || '')}" spellcheck="false" autocomplete="off"></div>
      <div class="field"><label for="sbKey">${T('settings.sbKey')}</label><input id="sbKey" type="text" placeholder="eyJhbGciOi..." value="${esc(cfg.key || '')}" spellcheck="false" autocomplete="off"></div>
      <div class="aside-actions">
        <button class="btn btn-primary" data-act="sb-save">${T('settings.sbSave')}</button>
        <button class="btn" data-act="sb-test">${T('settings.sbTest')}</button>
        <button class="btn btn-ghost" data-act="sb-clear">${T('settings.sbClear')}</button>
      </div>
      <div id="sbStatus" class="inline-status" hidden></div>
    </section>

    ${window.JHStore.mode === 'cloud' ? `<section class="panel">
      <h2 class="panel-title">${T('settings.accountTitle')}</h2>
      <div id="accountBox" class="tiny muted">${T('common.loading')}</div>
      <div class="field" style="margin-top:12px"><label for="otpEmail">${T('settings.signInHint')}</label><input id="otpEmail" type="email" placeholder="you@studio.com"></div>
      <div class="aside-actions"><button class="btn btn-sm" data-act="otp-send">${T('settings.sendLink')}</button></div>
      <div class="row-2" style="margin-top:10px">
        <div class="field"><input id="otpCode" type="text" inputmode="numeric" placeholder="${T('settings.codePh')}"></div>
        <div class="field"><button class="btn btn-sm btn-primary" data-act="otp-verify">${T('settings.verify')}</button></div>
      </div>
    </section>` : `<section class="panel">
      <h2 class="panel-title">${T('settings.accountTitle')}</h2>
      <p class="tiny muted">${T('settings.demoOnly')}</p>
    </section>`}

    <section class="panel">
      <h2 class="panel-title">${T('settings.dataTitle')}</h2>
      <button class="btn btn-sm" data-act="reset">${T('settings.reset')}</button>
    </section>
  </div>`;
}

function renderAuthGate() {
  return `<div class="empty big">
    <strong>${T('settings.signInTitle')}</strong>
    <p>${T('settings.signInHint')}</p>
    <div class="auth-row">
      <input id="gateEmail" type="email" placeholder="you@studio.com">
      <button class="btn btn-primary" data-act="otp-send">${T('settings.sendLink')}</button>
    </div>
    <div class="auth-row">
      <input id="gateCode" type="text" inputmode="numeric" placeholder="${T('settings.codePh')}">
      <button class="btn" data-act="otp-verify">${T('settings.verify')}</button>
    </div>
    <a class="btn btn-ghost" href="#/settings">${T('nav.settings')}</a>
  </div>`;
}

/* ============================================================
   클라이언트 제출 화면
   ============================================================ */
async function renderClientRoute(token) {
  S.client = { token, loading: true };
  $('#app').innerHTML = `<div class="boot">${T('common.loading')}</div>`;
  let data = null;
  try { data = await store().clientLoad(token); } catch (e) { data = null; }
  if (!data || !data.request) {
    $('#app').innerHTML = clientShell(`
      <div class="client-card"><div class="done-panel">
        <div class="big warn">!</div>
        <h2>${T('client.invalidTitle')}</h2>
        <p>${T('client.invalidBody')}</p>
      </div></div>`);
    bindClientChrome();
    return;
  }
  S.client = {
    token, request: data.request, live: !!data.live,
    files: filesMap(data.request, data.live ? null : store().clientLocal ? store().clientLocal(token) : null),
    progress: {}, done: {}, submitted: false
  };
  renderClientView();
}

function filesMap(request, local) {
  const map = {};
  (request.items || []).forEach(it => {
    const localItem = local && local.items && local.items[it.id];
    map[it.id] = (localItem && localItem.files && localItem.files.length) ? localItem.files : (it.files || []);
  });
  return map;
}

function renderClientView() {
  const c = S.client;
  const r = c.request;
  const items = r.items;
  const cats = [];
  items.forEach(i => { if (!cats.includes(i.cat)) cats.push(i.cat); });
  const total = items.length;
  const doneN = items.filter(i => clientItemDone(i)).length;
  const pct = total ? Math.round(doneN / total * 100) : 0;
  const reqLeft = items.filter(i => i.required && !clientItemDone(i)).length;

  $('#app').innerHTML = clientShell(`
    <div class="client-card">
      <div class="client-hero">
        <div class="client-org">${esc(L((r.orgSnapshot || S.org || {}).name) || T('brand.name'))}</div>
        <h1>${esc(T('client.requestFor', { client: L(r.clientName) }))}</h1>
        <p class="client-sub">${esc(L(r.project))}</p>
        <div class="client-chips">
          <span class="chip brand">${esc(window.JH.typeLabel(r.typeKey))}</span>
          ${r.due ? `<span class="chip ${dayDiff(r.due) <= 1 ? 'danger' : 'warn'}">${esc(T('client.dueChip', { date: fmtDate(r.due), dday: ddayText(r.due) }))}</span>` : ''}
          <span class="chip mute">${T('client.requiredChip', { n: items.filter(i => i.required).length })}</span>
        </div>
        ${r.memo ? `<p class="client-memo">${esc(L(r.memo))}</p>` : ''}
        <p class="client-intro">${T('client.intro')}</p>
        ${!c.live ? `<p class="client-warn">${T('client.localOnly')}</p>` : ''}
      </div>

      ${cats.map(cat => `<div class="client-sec">
        <h3>${esc(window.JH.catLabel(r.typeKey, cat))}</h3>
        ${items.filter(i => i.cat === cat).map(i => clientItem(i)).join('')}
      </div>`).join('')}

      <div class="client-foot-note">
        <span>${iconCloud(13)} ${c.live ? T('client.savedCloud') : T('client.savedLocal')}</span>
      </div>
    </div>

    <div class="client-viral">
      <a href="${clientBase()}#/" target="_blank" rel="noopener">${esc(T('client.badge'))}</a>
    </div>
    <div class="client-meta">
      <span>${esc(T('client.poweredBy'))}</span>
      <span>·</span>
      <span>${esc((r.orgSnapshot || S.org || {}).phone ? T('client.contact', { phone: (r.orgSnapshot || S.org).phone }) : T('client.contactFallback'))}</span>
    </div>

    <div class="sticky-bar">
      <div class="sticky-inner">
        <div class="sticky-progress">
          <div class="bar ${pct === 100 ? 'done' : ''}"><i style="width:${pct}%"></i></div>
          <div class="sticky-txt">${T('client.progress', { done: doneN, total })}${reqLeft ? ` · ${T('client.progressLeft', { n: reqLeft })}` : ` · ${T('client.progressAllRequired')}`}</div>
        </div>
        <button class="btn btn-primary" data-act="client-submit">${T('client.submit')}</button>
      </div>
    </div>
  `);
  bindClientChrome();
  bindClientInteractions();
}

function clientShell(inner) {
  return `<div class="client-page">
    <div class="client-topbar">
      <a class="client-brand" href="${clientBase()}#/" target="_blank" rel="noopener">
        <span class="brand-mark sm">${iconFolder(15)}</span>
        <span class="brand-name">${T('brand.name')}</span>
      </a>
      ${langToggle(true)}
    </div>
    ${inner}
  </div>`;
}

function clientItemDone(it) {
  const c = S.client;
  if (!c) return false;
  const files = c.files[it.id] || [];
  return files.length > 0 || c.done[it.id] || it.status === 'submitted' || it.status === 'approved';
}

function clientItem(it) {
  const c = S.client;
  const files = c.files[it.id] || [];
  const done = clientItemDone(it);
  const rejected = it.status === 'rejected';
  const marked = !files.length && (!!c.done[it.id] || it.status === 'submitted' || it.status === 'approved');
  const prog = c.progress[it.id];
  return `<div class="q ${done ? 'done' : ''} ${rejected ? 'returned' : ''}" id="q-${it.id}" data-drop="${it.id}">
    <div class="q-head">
      <div class="q-title-wrap">
        <div class="q-title">${esc(L(it.label))}${it.required ? `<span class="req">${T('common.required')}</span>` : ''}</div>
        ${L(it.desc) ? `<div class="q-desc">${esc(L(it.desc))}</div>` : ''}
      </div>
      ${done ? `<span class="q-state ok">${iconCheck(11)} ${T('client.markDone')}</span>` : `<span class="q-state">${T('status.pending')}</span>`}
    </div>
    ${rejected ? `<div class="q-returned">${T('client.rejected')}${it.note ? `<b>${T('client.rejectedNote')}:</b> ${esc(it.note)}` : ''}</div>` : ''}
    <div class="q-body">
      <label class="drop-btn">
        ${iconFile(13)} ${T('client.upload')}
        <input type="file" multiple data-file="${it.id}" aria-label="${esc(T('client.upload'))} ${esc(L(it.label))}">
      </label>
      <label class="drop-btn cam">
        ${iconChat(13)} ${T('client.camera')}
        <input type="file" accept="image/*" capture="environment" data-file="${it.id}" aria-label="${esc(T('client.camera'))}">
      </label>
      ${!files.length ? `<button class="drop-btn ghost ${marked ? 'on' : ''}" data-act="client-done" data-item="${it.id}" aria-pressed="${marked}">${iconCheck(12)} ${T('client.markSent')}</button>` : ''}
      <span class="drop-hint">${T('client.maxSize', { size: '50MB' })}</span>
    </div>
    ${files.length ? `<div class="q-files">${files.map(f => `<span class="file-pill">
      <b>${esc(f.name)}</b><em>${fmtSize(f.size)}</em>
      <button data-act="client-unfile" data-item="${it.id}" data-file="${f.id}" aria-label="${T('client.removeFile')}">×</button>
    </span>`).join('')}</div>` : `<div class="q-empty">${T('client.drop')}</div>`}
    <div class="q-progress" data-progress="${it.id}" ${prog ? '' : 'hidden'}>
      <div class="bar"><i style="width:${prog || 0}%"></i></div>
      <span class="qp-txt">${T('client.uploading', { p: prog || 0 })}</span>
    </div>
  </div>`;
}

function bindClientChrome() {
  // 언어 토글은 전역 위임으로 처리
}

function bindClientInteractions() {
  $$('.q[data-drop]').forEach(el => {
    const id = el.dataset.drop;
    ['dragenter', 'dragover'].forEach(ev => el.addEventListener(ev, e => { e.preventDefault(); e.stopPropagation(); el.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(ev => el.addEventListener(ev, e => { e.preventDefault(); e.stopPropagation(); el.classList.remove('over'); }));
    el.addEventListener('drop', e => {
      const dt = e.dataTransfer;
      if (dt && dt.files && dt.files.length) uploadClientFiles(id, dt.files);
    });
  });
  $$('input[type=file][data-file]').forEach(inp => {
    inp.addEventListener('change', () => {
      if (inp.files && inp.files.length) uploadClientFiles(inp.dataset.file, inp.files);
      inp.value = '';
    });
  });
}

function setItemProgress(itemId, pct) {
  S.client.progress[itemId] = pct;
  const box = document.querySelector(`[data-progress="${itemId}"]`);
  if (!box) return;
  box.hidden = false;
  const bar = box.querySelector('.bar i');
  const txt = box.querySelector('.qp-txt');
  if (bar) bar.style.width = pct + '%';
  if (txt) txt.textContent = T('client.uploading', { p: pct });
}

async function uploadClientFiles(itemId, fileList) {
  const c = S.client; if (!c) return;
  const files = Array.from(fileList || []);
  for (const f of files) {
    if (f.size > window.JHStore.MAX_FILE) { toast(T('client.tooBig', { size: '50MB' })); continue; }
    setItemProgress(itemId, 1);
    try {
      await store().clientUpload(c.token, itemId, { name: f.name, size: f.size, type: f.type || 'application/octet-stream', blob: f }, p => setItemProgress(itemId, p));
      delete c.progress[itemId];
      await reloadClient();
      toast(T('client.uploadedToast', { name: f.name }));
    } catch (e) {
      console.warn(e);
      toast(T('client.uploadFail'));
      setItemProgress(itemId, 0);
    }
  }
}

async function reloadClient() {
  const c = S.client; if (!c) return;
  let data = null;
  try { data = await store().clientLoad(c.token); } catch (e) { data = null; }
  if (data && data.request) {
    c.request = data.request;
    c.live = !!data.live;
    const local = !data.live && store().clientLocal ? store().clientLocal(c.token) : null;
    c.files = filesMap(data.request, local);
    if (local) (data.request.items || []).forEach(it => { if (local.items[it.id] && local.items[it.id].done) c.done[it.id] = true; });
  }
  renderClientView();
}

/* ---------- 클라이언트: ZIP / 요약 ---------- */
function clientManifest(r, items) {
  const lines = [];
  lines.push(lang() === 'ko' ? '[자료함] 제출 요약' : '[Jaryoham] Submission summary');
  lines.push('');
  lines.push(`${lang() === 'ko' ? '요청' : 'Request'}: ${L(r.project)}`);
  lines.push(`${lang() === 'ko' ? '의뢰' : 'From'}: ${L((r.orgSnapshot || S.org || {}).name)}`);
  lines.push(`${lang() === 'ko' ? '클라이언트' : 'Client'}: ${L(r.clientName)}`);
  lines.push(`${lang() === 'ko' ? '제출일시' : 'Submitted'}: ${fmtDateTime(Date.now())}`);
  lines.push('');
  lines.push(lang() === 'ko' ? '[제출 항목]' : '[Submitted]');
  items.forEach((i, n) => {
    const files = S.client.files[i.id] || [];
    lines.push(`${pad(n + 1)} ${L(i.label)}: ${files.length ? files.map(f => f.name).join(', ') : (lang() === 'ko' ? '완료 표시(파일 없음)' : 'marked done (no file)')}`);
  });
  return lines.join('\r\n');
}

/* ============================================================
   ZIP 생성 (외부 라이브러리 없이)
   ============================================================ */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(bytes) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function zipBlob(entries) {
  const enc = new TextEncoder();
  const parts = []; const central = []; let localSize = 0;
  for (const e of entries) {
    const name = enc.encode(e.name);
    const data = e.bytes;
    const crc = crc32(data);
    const local = new Uint8Array(30 + name.length);
    const dv = new DataView(local.buffer);
    dv.setUint32(0, 0x04034b50, true);
    dv.setUint16(4, 20, true);
    dv.setUint16(6, 0x0800, true);
    dv.setUint16(8, 0, true); dv.setUint16(10, 0, true); dv.setUint16(12, 0, true);
    dv.setUint32(14, crc, true);
    dv.setUint32(18, data.length, true);
    dv.setUint32(22, data.length, true);
    dv.setUint16(26, name.length, true);
    dv.setUint16(28, 0, true);
    local.set(name, 30);
    parts.push(local, data);
    const c = new Uint8Array(46 + name.length);
    const cv = new DataView(c.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true); cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true);
    cv.setUint16(28, name.length, true);
    cv.setUint16(30, 0, true); cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true); cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, localSize, true);
    c.set(name, 46);
    central.push(c);
    localSize += local.length + data.length;
  }
  const centralSize = central.reduce((a, b) => a + b.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, localSize, true);
  return new Blob([...parts, ...central, end], { type: 'application/zip' });
}
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
const safeName = s => String(s || '').replace(/[\\/:*?"<>|]/g, '_');

async function downloadReqZip(r) {
  toast(T('common.loading'));
  let files = [];
  try { files = await store().collectFiles(r.id); } catch (e) { files = []; }
  if (!files.length) { toast(T('detail.zipEmpty')); return; }
  const manifest = [
    lang() === 'ko' ? '[자료함] 제출 파일' : '[Jaryoham] Submission files', '',
    `${lang() === 'ko' ? '클라이언트' : 'Client'}: ${L(r.clientName)}`,
    `${lang() === 'ko' ? '프로젝트' : 'Project'}: ${L(r.project)}`,
    `${lang() === 'ko' ? '마감' : 'Due'}: ${fmtDate(r.due)}`,
    `${lang() === 'ko' ? '제출률' : 'Complete'}: ${reqPct(r)}%`,
    '', lang() === 'ko' ? '[항목 상태]' : '[Item status]',
    ...r.items.map((i, n) => `${pad(n + 1)} ${L(i.label)} — ${T('status.' + i.status)}`)
  ].join('\r\n');
  const entries = files.map(f => ({ name: f.name, bytes: f.bytes }));
  entries.push({ name: '_제출요약.txt', bytes: new TextEncoder().encode(manifest) });
  const fname = safeName(`${L(r.clientName)}_${L(r.project)}_${lang() === 'ko' ? '제출자료' : 'documents'}`) + '.zip';
  downloadBlob(zipBlob(entries), fname);
  toast(T('common.download'));
}

/* ============================================================
   인쇄
   ============================================================ */
function printSheet(html) {
  $('#printArea').innerHTML = html;
  window.print();
}
function requestSheet(r) {
  const cats = [];
  r.items.forEach(i => { if (!cats.includes(i.cat)) cats.push(i.cat); });
  const org = S.org || {};
  return `<div class="p-sheet">
    <h1>${T('print.requestTitle')}</h1>
    <div class="p-sub">${esc(L(org.name))} · ${esc(L(org.owner))} · ${esc(org.phone || '')}</div>
    <table>
      <tr><th style="width:22%">${T('print.client')}</th><td>${esc(L(r.clientName))}</td><th style="width:18%">${T('print.contact')}</th><td>${esc(r.contact || '-')}</td></tr>
      <tr><th>${T('print.project')}</th><td colspan="3">${esc(L(r.project))}</td></tr>
      <tr><th>${T('print.requested')}</th><td>${fmtDate(todayISO())}</td><th>${T('print.due')}</th><td>${fmtDate(r.due)}</td></tr>
    </table>
    ${r.memo ? `<p style="margin-top:10pt">${esc(L(r.memo))}</p>` : ''}
    <h2>${T('print.items')} (${r.items.length})</h2>
    ${cats.map(cat => `<h2>${esc(window.JH.catLabel(r.typeKey, cat))}</h2>
      ${r.items.filter(i => i.cat === cat).map(i => `<div class="p-item"><span class="box"></span><span>${esc(L(i.label))}${i.required ? ` <b>[${T('common.required')}]</b>` : ''}${L(i.desc) ? ` — ${esc(L(i.desc))}` : ''}</span></div>`).join('')}
    `).join('')}
    <h2>${T('print.howTitle')}</h2>
    <p>${T('print.howBody')}</p>
    <p style="font-size:9pt;color:#555">${T('print.howFoot')}</p>
  </div>`;
}
function statusSheet(r) {
  const org = S.org || {};
  return `<div class="p-sheet">
    <h1>${T('print.statusTitle')}</h1>
    <div class="p-sub">${esc(L(org.name))} · ${fmtDate(todayISO())}</div>
    <table>
      <tr><th style="width:22%">${T('print.client')}</th><td>${esc(L(r.clientName))}</td><th style="width:18%">${T('print.project')}</th><td>${esc(L(r.project))}</td></tr>
      <tr><th>${T('print.due')}</th><td>${fmtDate(r.due)}</td><th>${T('print.rate')}</th><td>${reqPct(r)}% (${doneCount(r)}/${r.items.length})</td></tr>
    </table>
    <h2>${T('print.status')}</h2>
    <table>
      <tr><th style="width:18%">${T('print.category')}</th><th>${T('print.item')}</th><th style="width:14%">${T('common.required')}</th><th style="width:18%">${T('common.status')}</th></tr>
      ${r.items.map(i => `<tr><td>${esc(window.JH.catLabel(r.typeKey, i.cat))}</td><td>${esc(L(i.label))}</td><td>${i.required ? T('common.required') : '-'}</td><td>${T('status.' + i.status)}</td></tr>`).join('')}
    </table>
  </div>`;
}

/* ============================================================
   요금제 모달
   ============================================================ */
function openPricing() {
  const root = $('#modalRoot');
  root.innerHTML = `<dialog class="modal" id="priceModal">
    <div class="modal-card">
      <div class="modal-head">
        <div><h2>${T('pricing.title')}</h2><p>${T('pricing.sub')}</p></div>
        <button class="modal-close" data-act="close-modal" aria-label="${T('common.close')}">✕</button>
      </div>
      <div class="plans">
        <div class="plan"><h3>${T('pricing.free')}</h3><div class="price">${T('pricing.freePrice')}<small>${T('pricing.freeUnit')}</small></div>
          <ul><li>${T('pricing.f1')}</li><li>${T('pricing.f2')}</li><li>${T('pricing.f3')}</li><li>${T('pricing.f4')}</li></ul></div>
        <div class="plan is-best"><h3>${T('pricing.std')} <span class="chip brand" style="font-size:10px">${T('pricing.best')}</span></h3><div class="price">${T('pricing.stdPrice')}<small>${T('pricing.stdUnit')}</small></div>
          <ul><li>${T('pricing.s1')}</li><li>${T('pricing.s2')}</li><li>${T('pricing.s3')}</li><li>${T('pricing.s4')}</li></ul></div>
        <div class="plan"><h3>${T('pricing.pro')}</h3><div class="price">${T('pricing.proPrice')}<small>${T('pricing.proUnit')}</small></div>
          <ul><li>${T('pricing.p1')}</li><li>${T('pricing.p2')}</li><li>${T('pricing.p3')}</li><li>${T('pricing.p4')}</li></ul></div>
      </div>
      <p class="pay-note">${T('pricing.note')}</p>
    </div>
  </dialog>`;
  const dlg = $('#priceModal');
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  dlg.showModal();
}

/* ============================================================
   반려 사유 모달
   ============================================================ */
function openReject(reqId, itemId) {
  const r = S.reqs.find(x => x.id === reqId);
  const it = r && r.items.find(i => i.id === itemId);
  if (!it) return;
  const root = $('#modalRoot');
  root.innerHTML = `<dialog class="modal narrow" id="rejectModal">
    <div class="modal-card">
      <div class="modal-head">
        <div><h2>${T('detail.rejectTitle')}</h2><p>${esc(L(it.label))}</p></div>
        <button class="modal-close" data-act="close-modal" aria-label="${T('common.close')}">✕</button>
      </div>
      <p class="tiny muted" style="margin-bottom:10px">${T('detail.rejectHint')}</p>
      <textarea id="rejectNote" rows="4" placeholder="${T('detail.rejectPlaceholder')}">${esc(it.note || '')}</textarea>
      <div class="modal-actions">
        <button class="btn" data-act="close-modal">${T('common.cancel')}</button>
        <button class="btn btn-reject-solid" data-act="reject-confirm" data-id="${reqId}" data-item="${itemId}">${T('detail.rejectSubmit')}</button>
      </div>
    </div>
  </dialog>`;
  const dlg = $('#rejectModal');
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  dlg.showModal();
  setTimeout(() => { const t = $('#rejectNote'); if (t) t.focus(); }, 60);
}

/* ============================================================
   이벤트 위임
   ============================================================ */
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;

  /* --- 언어 --- */
  if (act === 'lang') {
    const l = el.dataset.lang;
    window.JH.setLang(l);
    window.JH.applyStatic();
    await route(true);
    return;
  }

  /* --- 공통 --- */
  if (act === 'back') { S.justCreated = null; location.hash = '#/'; return; }
  if (act === 'new') { S.justCreated = null; location.hash = '#/new'; return; }
  if (act === 'filter') { S.ui.filter = el.dataset.f; await route(true); return; }
  if (act === 'pricing') { openPricing(); return; }
  if (act === 'close-modal') { const d = $('dialog[open]'); if (d) d.close(); $('#modalRoot').innerHTML = ''; return; }
  if (act === 'open') { S.justCreated = null; location.hash = '#/r/' + el.dataset.id; return; }

  if (act === 'copy-link') {
    const r = findReq(el.dataset.id); if (!r) return;
    await copyText(clientUrl(r), T('common.copyDone')); return;
  }
  if (act === 'copy-message') {
    const r = findReq(el.dataset.id); if (!r) return;
    await copyText(messageText(r), T('common.copyDone')); return;
  }
  if (act === 'print-req') { const r = findReq(el.dataset.id); if (r) printSheet(requestSheet(r)); return; }
  if (act === 'print-status') { const r = findReq(el.dataset.id); if (r) printSheet(statusSheet(r)); return; }
  if (act === 'toggle-complete') {
    const r = findReq(el.dataset.id); if (!r) return;
    const next = r.status === 'completed' ? 'active' : 'completed';
    await store().setStatus(r.id, next);
    await route(true);
    toast(next === 'completed' ? T('detail.completedToast') : T('detail.reopenedToast'));
    return;
  }

  /* --- 상세: 승인/반려 --- */
  if (act === 'approve') {
    const r = findReq(el.dataset.id); if (!r) return;
    await store().setItemStatus(r.id, el.dataset.item, 'approved');
    await route(true); toast(T('detail.approvedToast')); return;
  }
  if (act === 'reopen-item') {
    const r = findReq(el.dataset.id); if (!r) return;
    await store().setItemStatus(r.id, el.dataset.item, 'submitted');
    await route(true); return;
  }
  if (act === 'mark-received') {
    const r = findReq(el.dataset.id); if (!r) return;
    await store().setItemStatus(r.id, el.dataset.item, 'approved');
    await route(true); toast(T('detail.approvedToast')); return;
  }
  if (act === 'reject') { openReject(el.dataset.id, el.dataset.item); return; }
  if (act === 'reject-confirm') {
    const note = ($('#rejectNote') || {}).value || '';
    if (!note.trim()) { toast(T('detail.rejectNeedNote')); $('#rejectNote')?.focus(); return; }
    const d = $('#rejectModal'); if (d) d.close();
    $('#modalRoot').innerHTML = '';
    await store().setItemStatus(el.dataset.id, el.dataset.item, 'rejected', note.trim());
    await route(true); toast(T('detail.rejectDone')); return;
  }
  if (act === 'approve-all') {
    const r = findReq(el.dataset.id); if (!r) return;
    const targets = r.items.filter(i => i.status === 'submitted');
    for (const it of targets) await store().setItemStatus(r.id, it.id, 'approved');
    await route(true); toast(T('detail.approvedToast')); return;
  }
  if (act === 'zip') { const r = findReq(el.dataset.id); if (r) await downloadReqZip(r); return; }
  if (act === 'file') {
    const r = findReq(el.dataset.id); if (!r) return;
    const it = r.items.find(i => i.id === el.dataset.item);
    const f = it && (it.files || []).find(x => x.id === el.dataset.file);
    if (!f) return;
    try {
      const bytes = await store().getFileBytes(f);
      downloadBlob(new Blob([bytes], { type: f.type || 'application/octet-stream' }), f.name);
    } catch (err) { toast(T('detail.fileFail')); }
    return;
  }

  /* --- 독촉 설정 --- */
  if (act === 'rem-toggle') {
    const r = findReq($('.rem-panel').dataset.req); if (!r) return;
    const rem = remFor(r); const ch = el.dataset.ch;
    rem[ch] = rem[ch] || { on: false, to: '', schedule: [] };
    rem[ch].on = !rem[ch].on;
    if (rem[ch].on && !(rem[ch].schedule || []).length) rem[ch].schedule = ['d1', 'd0'];
    S.remDrafts[r.id] = rem;
    el.classList.toggle('on', rem[ch].on);
    el.setAttribute('aria-pressed', String(rem[ch].on));
    el.closest('.rem-channel').classList.toggle('on', rem[ch].on);
    refreshPreview(r);
    return;
  }
  if (act === 'rem-stage') {
    const r = findReq($('.rem-panel').dataset.req); if (!r) return;
    const rem = remFor(r); const st = el.dataset.stage;
    const chans = ['email', 'kakao'].filter(ch => rem[ch] && rem[ch].on);
    if (!chans.length) chans.push('email');
    chans.forEach(ch => {
      rem[ch] = rem[ch] || { on: true, to: '', schedule: [] };
      const set = new Set(rem[ch].schedule || []);
      if (set.has(st)) set.delete(st); else set.add(st);
      rem[ch].schedule = Array.from(set);
    });
    S.remDrafts[r.id] = rem;
    el.classList.toggle('on');
    refreshPreview(r);
    return;
  }
  if (act === 'rem-preview') {
    S.ui.preview = el.dataset.ch;
    $$('[data-act=rem-preview]').forEach(b => { const on = b.dataset.ch === S.ui.preview; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
    const r = findReq($('.rem-panel').dataset.req);
    if (r) refreshPreview(r);
    return;
  }
  if (act === 'rem-save') {
    const r = findReq(el.dataset.id); if (!r) return;
    const rem = remFor(r);
    if (rem.email.on && !String(rem.email.to || '').trim()) { toast(T('reminder.needTarget')); return; }
    if (rem.kakao.on && !String(rem.kakao.to || '').trim()) { toast(T('reminder.needTarget')); return; }
    const sched = new Set([...(rem.email.on ? rem.email.schedule : []), ...(rem.kakao.on ? rem.kakao.schedule : [])]);
    if ((rem.email.on || rem.kakao.on) && !sched.size) { toast(T('reminder.needSchedule')); return; }
    await store().saveReminder(r.id, rem);
    delete S.remDrafts[r.id];
    await route(true);
    toast(T('reminder.saved'));
    return;
  }
  if (act === 'rem-test') {
    const r = findReq(el.dataset.id); if (!r) return;
    const rem = remFor(r);
    const ch = rem.email.on ? 'email' : (rem.kakao.on ? 'kakao' : 'email');
    await store().addReminderLog(r.id, { channel: ch, stage: 'd1', status: 'test' });
    await route(true);
    toast(T('reminder.testSent'));
    return;
  }

  /* --- 새 요청 --- */
  if (act === 'type') {
    const d = ensureDraft();
    d.typeKey = el.dataset.type;
    d.items = makeDraftItems(d.typeKey);
    await route(true);
    return;
  }
  if (act === 'add-item') {
    const input = $('#fNewItem');
    const label = ((input && input.value) || '').trim();
    if (!label) { input && input.focus(); return; }
    const d = ensureDraft();
    d.items.push({ id: 'i_custom_' + Math.random().toString(36).slice(2, 8), cat: 'custom', label: { ko: label, en: label }, desc: { ko: '', en: '' }, required: false, on: true, custom: true, status: 'pending', files: [] });
    await route(true);
    const again = $('#fNewItem'); if (again) again.focus();
    return;
  }
  if (act === 'del-item') {
    const d = ensureDraft();
    d.items = d.items.filter(i => i.id !== el.dataset.item);
    await route(true);
    return;
  }
  if (act === 'create') {
    const d = ensureDraft();
    if (!String(d.clientName || '').trim()) { toast(T('create.needClient')); $('#fClient')?.focus(); return; }
    if (!String(d.project || '').trim()) { toast(T('create.needProject')); $('#fProject')?.focus(); return; }
    const items = d.items.filter(i => i.on);
    if (!items.length) { toast(T('create.needItems')); return; }
    const created = await store().createRequest({
      clientName: d.clientName, contact: d.contact, typeKey: d.typeKey, project: d.project,
      due: d.due, memo: d.memo, lang: lang(), items, reminder: d.reminder
    });
    S.draft = null;
    S.justCreated = created.id;
    if (location.hash === '#/r/' + created.id) await route();
    else location.hash = '#/r/' + created.id;
    toast(T('create.createdToast'));
    return;
  }

  /* --- 설정 --- */
  if (act === 'org-save') {
    const name = ($('#sName') || {}).value || '';
    const owner = ($('#sOwner') || {}).value || '';
    const phone = ($('#sPhone') || {}).value || '';
    const email = ($('#sEmail') || {}).value || '';
    await store().saveOrg({ name, owner, phone, email });
    S.org = await store().getOrg();
    toast(T('common.saved'));
    return;
  }
  if (act === 'sb-save') {
    const url = (($('#sbUrl') || {}).value || '').trim();
    const key = (($('#sbKey') || {}).value || '').trim();
    if (!url || !key) { toast(T('settings.sbNeedBoth')); return; }
    window.JHStore.saveConfig(url, key);
    await window.JHStore.switchTo(window.JHStore.readConfig());
    S.reqs = []; S.draft = null;
    await route(true);
    toast(T('settings.sbSaved'));
    return;
  }
  if (act === 'sb-test') {
    const box = $('#sbStatus');
    const cfg = { url: (($('#sbUrl') || {}).value || '').trim().replace(/\/+$/, ''), key: (($('#sbKey') || {}).value || '').trim(), ok: true };
    if (!cfg.url || !cfg.key) { toast(T('settings.sbNeedBoth')); return; }
    if (box) { box.hidden = false; box.className = 'inline-status'; box.textContent = T('settings.sbTesting'); }
    try {
      const c = new window.JHStore.CloudStore(cfg);
      await c.testConnection();
      if (box) { box.className = 'inline-status ok'; box.textContent = T('settings.sbOk'); }
    } catch (err) {
      if (box) { box.className = 'inline-status err'; box.textContent = T('settings.sbFail', { err: (err && err.message) || 'error' }); }
    }
    return;
  }
  if (act === 'sb-clear') {
    window.JHStore.clearConfig();
    await window.JHStore.switchTo(null);
    S.reqs = [];
    await route(true);
    toast(T('settings.sbCleared'));
    return;
  }
  if (act === 'reset') {
    if (!confirm(T('settings.resetConfirm'))) return;
    await store().reset();
    S.draft = null; S.remDrafts = {}; S.justCreated = null;
    await route(true);
    toast(T('settings.resetDone'));
    return;
  }
  if (act === 'otp-send') {
    const email = (($('#otpEmail') || $('#gateEmail') || {}).value || '').trim();
    if (!email) { toast(T('settings.signInHint')); return; }
    try { await store().signInWithOtp(email); toast(T('settings.linkSent')); }
    catch (err) { toast(String(err.message || err)); }
    return;
  }
  if (act === 'otp-verify') {
    const email = (($('#otpEmail') || $('#gateEmail') || {}).value || '').trim();
    const code = (($('#otpCode') || $('#gateCode') || {}).value || '').trim();
    if (!email || !code) { toast(T('settings.signInHint')); return; }
    try { await store().verifyOtp(email, code); S.reqs = []; await route(true); }
    catch (err) { toast(String(err.message || err)); }
    return;
  }

  /* --- 클라이언트 화면 --- */
  if (act === 'client-done') {
    const c = S.client; if (!c) return;
    const id = el.dataset.item;
    const it = (c.request.items || []).find(x => x.id === id) || {};
    const cur = !!c.done[id] || it.status === 'submitted' || it.status === 'approved';
    const next = !cur;
    try { await store().clientMarkDone(c.token, id, next); } catch (err) { console.warn(err); }
    c.done[id] = next;
    await reloadClient();
    return;
  }
  if (act === 'client-unfile') {
    try {
      await store().clientRemove(S.client.token, el.dataset.item, el.dataset.file);
      await reloadClient();
    } catch (err) { toast(String(err.message || err)); }
    return;
  }
  if (act === 'client-submit') {
    const c = S.client; if (!c) return;
    const missing = c.request.items.filter(i => i.required && !clientItemDone(i));
    if (missing.length) {
      toast(T('client.missing', { n: missing.length, names: missing.slice(0, 2).map(i => L(i.label)).join(', ') }));
      const first = document.getElementById('q-' + missing[0].id);
      if (first) {
        first.scrollIntoView({ behavior: 'smooth', block: 'center' });
        first.classList.add('flash');
        setTimeout(() => first.classList.remove('flash'), 1600);
      }
      return;
    }
    const btn = el; btn.disabled = true; btn.textContent = T('client.submitting');
    try { await store().clientFinish(c.token); } catch (err) { console.warn(err); }
    const r = c.request;
    const items = r.items;
    $('#app').innerHTML = clientShell(`
      <div class="client-card"><div class="done-panel">
        <div class="big">${iconCheck(26)}</div>
        <h2>${T('client.doneTitle')}</h2>
        <p>${T('client.doneBody', { org: L((r.orgSnapshot || S.org || {}).name) || T('brand.name') })}</p>
        <p class="tiny muted">${c.live && window.JHStore.mode === 'cloud' ? T('client.doneCloud') : T('client.doneLocal')}</p>
        <div class="done-actions">
          <button class="btn btn-primary" data-act="client-zip">${iconDownload(14)} ${T('client.zipForMe')}</button>
          <button class="btn" data-act="client-more">${T('client.doneAgain')}</button>
          ${c.live && window.JHStore.mode === 'demo' ? `<a class="btn btn-ghost" href="${clientBase()}#/r/${r.id}">${T('common.open')} · ${T('mode.demo')}</a>` : ''}
        </div>
      </div></div>
      <div class="client-viral"><a href="${clientBase()}#/" target="_blank" rel="noopener">${esc(T('client.badge'))}</a></div>
    `);
    S.clientSubmitted = { token: c.token, request: r };
    return;
  }
  if (act === 'client-more') {
    await reloadClient();
    return;
  }
  if (act === 'client-zip') {
    const cur = S.client;
    let files = [];
    try { files = await store().clientFiles(cur.token); } catch (err) { files = []; }
    const r = cur.request;
    if (!files.length) {
      // live 모드에서 아직 아무것도 없으면 요약만
      files = [];
    }
    const items = r.items;
    const lines = [clientManifest(r, items)];
    const entries = files.map(f => ({ name: f.name, bytes: f.bytes }));
    entries.push({ name: '_제출요약.txt', bytes: new TextEncoder().encode(lines.join('\r\n')) });
    const fname = safeName(`${L(r.clientName)}_${L(r.project)}_${lang() === 'ko' ? '제출자료' : 'documents'}`) + '.zip';
    downloadBlob(zipBlob(entries), fname);
    toast(T('common.download'));
    return;
  }
});

document.addEventListener('change', async e => {
  const t = e.target;
  if (t.matches('[data-act="toggle-on"]')) {
    const d = ensureDraft();
    const it = d.items.find(i => i.id === t.dataset.item);
    if (it) it.on = t.checked;
    const strip = $('#draftSummary');
    if (strip) {
      const on = d.items.filter(i => i.on);
      strip.textContent = T('create.summaryRequired', { r: on.filter(i => i.required).length, t: on.length });
    }
    return;
  }
  if (t.matches('[data-draft-rem]')) {
    const d = ensureDraft();
    const [ch, field] = t.dataset.draftRem.split('.');
    d.reminder[ch][field] = t.checked;
    return;
  }
});

document.addEventListener('input', e => {
  const t = e.target;
  if (t.matches('[data-draft]')) {
    const d = ensureDraft();
    d[t.dataset.draft] = t.value;
    return;
  }
  if (t.matches('[data-draft-remto]')) {
    const d = ensureDraft();
    d.reminder[t.dataset.draftRemto].to = t.value;
    return;
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.matches('[data-act="open"]')) { e.preventDefault(); e.target.click(); }
  if (e.key === 'Escape') { const d = $('dialog[open]'); if (d) d.close(); }
});

function findReq(id) { return S.reqs.find(r => r.id === id); }

/* ============================================================
   부팅
   ============================================================ */
async function boot() {
  window.JH.applyStatic();
  await window.JHStore.boot();
  // 짧은 링크 지원: ?t=<token> → #/c/<token> (메일·문자에 붙이기 쉬운 형태)
  try {
    const q = new URLSearchParams(location.search);
    const t = q.get('t');
    if (t && !location.hash.startsWith('#/c/')) {
      q.delete('t');
      const qs = q.toString();
      history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + '#/c/' + t);
    }
  } catch (e) { }
  window.addEventListener('hashchange', () => { route(); });
  if (!location.hash) history.replaceState(null, '', '#/');
  await route();
}
document.addEventListener('DOMContentLoaded', boot);
if (document.readyState !== 'loading') { /* 이미 로드된 경우 */ }
