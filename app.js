'use strict';
/* ============================================================
   자료함 (JaryoHam) v0.1 — 고객 자료 수집 도구
   정적 웹앱: 프레임워크/서버/외부 CDN 없이 동작합니다.
   ============================================================ */

/* ---------- utils ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s = '') => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 9);
const num = n => Number(n || 0).toLocaleString('ko-KR');
const pad = n => String(n).padStart(2, '0');
const LS = 'jaryoham.v2';

const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const dayDiff = iso => {
  if (!iso) return null;
  const a = new Date(iso + 'T00:00:00'); const b = new Date(todayISO() + 'T00:00:00');
  return Math.round((a - b) / 86400000);
};
const fmtDate = iso => { if (!iso) return '-'; const [y, m, d] = iso.split('-'); return `${Number(m)}월 ${Number(d)}일`; };
const fmtDateTime = ts => { const d = new Date(ts); return `${d.getMonth() + 1}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };

function ddayChip(iso, status) {
  if (status === '완료') return `<span class="chip ok">완료</span>`;
  const d = dayDiff(iso);
  if (d === null) return '';
  if (d < 0) return `<span class="chip danger">D+${-d}</span>`;
  if (d === 0) return `<span class="chip danger">D-day</span>`;
  if (d <= 3) return `<span class="chip warn">D-${d}</span>`;
  return `<span class="chip mute">D-${d}</span>`;
}

function toast(msg) {
  const t = $('#toast'); if (!t) return;
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2200);
}

async function copyText(text, okMsg = '복사했습니다') {
  try {
    await navigator.clipboard.writeText(text);
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (_) { }
    ta.remove();
  }
  toast(okMsg);
}

/* ---------- presets ---------- */
const TYPES = {
  branding: {
    label: '브랜딩·디자인', short: '로고, 패키지, CI',
    items: [
      ['기본 정보', '사업자등록증 사본', '사업자번호·상호 확인용', 1],
      ['기본 정보', '회사 소개·연혁', 'A4 1장 분량이면 충분합니다', 1],
      ['기본 정보', '대표자 성함·연락처', '', 1],
      ['브랜드 자산', '기존 로고 원본', 'AI·EPS·PDF 중 하나 (없으면 캡처)', 1],
      ['브랜드 자산', '기존 브랜드 자료', '브로슈어·명함·패키지 사진', 0],
      ['브랜드 자산', '사용 중인 폰트', '상업용 라이선스 확인용', 0],
      ['방향성', '좋아하는 레퍼런스 3개', '링크 또는 이미지', 1],
      ['방향성', '피하고 싶은 스타일', '경쟁사·비선호 사례', 0],
      ['방향성', '브랜드 스토리·슬로건', '있으면 정리해 주세요', 0],
      ['제작 소재', '제품·매장 사진', '원본 해상도', 1],
      ['제작 소재', '인쇄물에 들어갈 정보', '주소·영업시간·SNS 계정', 0]
    ]
  },
  web: {
    label: '웹사이트·쇼핑몰', short: '리뉴얼, 랜딩페이지',
    items: [
      ['계정·도메인', '도메인 관리 계정', '등록 업체와 아이디', 1],
      ['계정·도메인', '호스팅·서버 접속 정보', '없으면 신규 세팅으로 진행', 0],
      ['계정·도메인', '기존 사이트 관리자 계정', '리뉴얼인 경우', 0],
      ['기본 정보', '사업자등록증 사본', '푸터·결제 심사용', 1],
      ['기본 정보', '회사 소개·서비스 설명', '', 1],
      ['콘텐츠', '페이지별 원고', '메뉴 구조에 맞춰 주세요', 1],
      ['콘텐츠', '이미지 원본', '로고·제품·인물 사진', 1],
      ['콘텐츠', '가격표·상품 목록', '쇼핑몰인 경우', 0],
      ['콘텐츠', 'FAQ·자주 묻는 질문', '', 0],
      ['운영', '문의 수신 이메일·전화', '', 1],
      ['운영', '개인정보처리방침', '없으면 초안 제공', 0],
      ['운영', 'SNS·블로그 링크', '', 0]
    ]
  },
  video: {
    label: '영상·촬영', short: '브랜드 필름, 숏폼',
    items: [
      ['기획', '영상 목적·타깃', '누구에게 보여줄 영상인지', 1],
      ['기획', '전달할 핵심 메시지 3개', '', 1],
      ['기획', '레퍼런스 영상 링크', '2~3개', 0],
      ['소재', '로고·브랜드 컬러', 'AI/EPS 또는 HEX 코드', 1],
      ['소재', '제품·공간 사진/영상', '촬영본 또는 보유 소스', 1],
      ['소재', '출연자 명단·동의서', '직원 출연 시', 0],
      ['소재', '배경음악 희망 사항', '분위기·장르', 0],
      ['확인', '자막에 넣을 문구', '상호·연락처·CTA', 1],
      ['확인', '브랜드 금지 표현', '의료·효능 표현 등', 0]
    ]
  },
  marketing: {
    label: '마케팅·광고', short: '퍼포먼스, 콘텐츠',
    items: [
      ['계정', '광고 계정 접근 권한', '네이버·메타·구글', 1],
      ['계정', 'GA·픽셀 설치 여부', '미설치 시 세팅 포함', 0],
      ['기본 정보', '제품·서비스 소개', '', 1],
      ['기본 정보', '가격표·프로모션', '', 1],
      ['기본 정보', '타깃 고객 정의', '연령·지역·관심사', 1],
      ['자료', '지난 캠페인 성과', '엑셀·캡처 모두 가능', 0],
      ['자료', '경쟁사 3곳', '링크 또는 계정', 0],
      ['자료', '사용 가능한 이미지·영상', '광고 소재용', 1],
      ['확인', '광고 심의 필요 여부', '건기식·의료·금융', 0]
    ]
  },
  tax: {
    label: '세무·기장', short: '부가세, 결산 자료',
    items: [
      ['기본 서류', '사업자등록증', '', 1],
      ['기본 서류', '대표자 신분증', '주민번호 뒷자리 가림 가능', 1],
      ['기본 서류', '신고용 간편인증 안내', '본인 인증 필요 시', 0],
      ['거래 자료', '매출 세금계산서', '홈택스 출력 또는 엑셀', 1],
      ['거래 자료', '매입 세금계산서', '', 1],
      ['거래 자료', '카드 사용내역', '사업용 카드', 1],
      ['거래 자료', '통장 거래내역', '기간 전체', 1],
      ['인건비', '급여대장', '직원이 있는 경우', 0],
      ['인건비', '4대보험 납부내역', '', 0],
      ['기타', '임대차계약서', '사업장 임차 시', 0]
    ]
  },
  labor: {
    label: '노무·인사', short: '근로계약, 연차',
    items: [
      ['기본 서류', '사업자등록증', '', 1],
      ['기본 서류', '근로자 명부', '성명·입사일·직무', 1],
      ['계약', '기존 근로계약서', '전 직원', 1],
      ['계약', '취업규칙', '10인 이상 의무', 0],
      ['급여', '임금대장', '최근 3개월', 0],
      ['급여', '연차 사용내역', '', 1],
      ['근태', '근무시간표·교대표', '', 0],
      ['보험', '4대보험 가입자명부', '', 0]
    ]
  }
};

/* ---------- state ---------- */
let state = { org: { name: '스튜디오 모아', owner: '박서연', phone: '010-2841-7720' }, reqs: [], log: [] };
let ui = { filter: '전체', draft: null, clientFiles: {}, clientDone: {}, justCreated: null };
let current = { name: 'home' };

function load() {
  try {
    const raw = localStorage.getItem(LS);
    if (raw) {
      const s = JSON.parse(raw);
      if (s && Array.isArray(s.reqs)) { state = Object.assign(state, s); return; }
    }
  } catch (e) { }
  seed();
}
function save() { try { localStorage.setItem(LS, JSON.stringify(state)); } catch (e) { } }

function makeItems(typeKey) {
  const t = TYPES[typeKey] || TYPES.branding;
  return t.items.map(([cat, label, desc, required]) => ({ id: uid(), cat, label, desc, required: !!required, done: false, files: [], on: true }));
}

function seed() {
  const t = todayISO();
  state.reqs = [
    {
      id: 'r_dalbit', client: '달빛베이커리', contact: '김하늘 실장 · 010-3321-8890',
      type: 'branding', project: '브랜딩 리뉴얼 (로고·패키지)', due: addDays(t, 4),
      memo: '패키지 3종과 리뉴얼 로고를 함께 진행합니다. 촬영 전날까지 자료를 모아주세요.',
      status: '진행', created: Date.now() - 86400000 * 3,
      items: withProgress('branding', 7)
    },
    {
      id: 'r_haneul', client: '하늘정원', contact: '이도윤 대표 · 010-7712-3345',
      type: 'web', project: '홈페이지 리뉴얼', due: addDays(t, 1),
      memo: '예약 페이지 오픈이 다음 주라 이번 주 안으로 원고와 이미지를 마무리해야 합니다.',
      status: '진행', created: Date.now() - 86400000 * 6,
      items: withProgress('web', 10)
    },
    {
      id: 'r_hanbit', client: '한빛세무회계', contact: '정민석 세무사 · 010-5540-1123',
      type: 'tax', project: '2026년 2기 부가세 신고자료', due: addDays(t, -2),
      memo: '신고 마감이 지났습니다. 미제출 항목 위주로 다시 안내드립니다.',
      status: '진행', created: Date.now() - 86400000 * 11,
      items: withProgress('tax', 4)
    },
    {
      id: 'r_moa', client: '모아영상', contact: '최유진 PD · 010-2288-9014',
      type: 'video', project: '브랜드 필름 2편', due: addDays(t, 9),
      memo: '1편은 사내 인터뷰, 2편은 제품 사용 장면입니다.',
      status: '진행', created: Date.now() - 86400000 * 1,
      items: withProgress('video', 2)
    }
  ];
  state.log = [
    { at: Date.now() - 3600_000 * 5, text: '하늘정원 · 홈페이지 리뉴얼 요청을 보냈습니다' },
    { at: Date.now() - 3600_000 * 26, text: '달빛베이커리 · 로고 원본 제출 확인' },
    { at: Date.now() - 3600_000 * 50, text: '한빛세무회계 · 마감 후 독촉 문구를 복사했습니다' }
  ];
  save();
}

function withProgress(typeKey, doneCount) {
  const items = makeItems(typeKey);
  let n = 0;
  for (const it of items) {
    if (n < doneCount) {
      it.done = true;
      it.files = [{ name: `${it.label.replace(/\s/g, '_')}.pdf`, size: 120000 + n * 33000 }];
      n++;
    }
  }
  return items;
}

/* ---------- derived ---------- */
const reqPct = r => r.items.length ? Math.round(r.items.filter(i => i.done).length / r.items.length * 100) : 0;
const missingCount = r => r.items.filter(i => !i.done).length;
const clientUrl = r => `${location.origin}${location.pathname}#/c/${encodePayload(r)}`;

function encodePayload(r) {
  const p = {
    v: 1, o: state.org.name, c: r.client, p: r.project, t: (TYPES[r.type] || {}).label || '자료 요청',
    d: r.due, m: r.memo || '', ph: state.org.phone || '',
    i: r.items.map(i => [i.cat, i.label, i.desc || '', i.required ? 1 : 0])
  };
  return b64encode(JSON.stringify(p));
}
function b64encode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = ''; bytes.forEach(b => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64decode(s) {
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s); const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

function kakaoMessage(r) {
  const missing = r.items.filter(i => !i.done);
  const list = missing.slice(0, 5).map((i, n) => ` ${n + 1}. ${i.label}`).join('\n');
  const more = missing.length > 5 ? `\n 외 ${missing.length - 5}개` : '';
  return `안녕하세요, ${r.client} 담당자님.\n${state.org.name} ${state.org.owner}입니다.\n\n'${r.project}' 진행을 위해 아래 자료를 부탁드립니다.\n\n${list}${more}\n\n아래 링크에서 파일을 올려주시면 바로 전달됩니다. 앱 설치나 로그인은 필요 없습니다.\n${clientUrl(r)}\n\n마감: ${fmtDate(r.due)}${r.due ? ` (${ddayText(r.due)})` : ''}\n감사합니다.`;
}
function ddayText(iso) {
  const d = dayDiff(iso); if (d === null) return '';
  if (d < 0) return `${-d}일 지남`; if (d === 0) return '오늘 마감'; return `${d}일 남음`;
}

/* ---------- routing ---------- */
function parseRoute() {
  const h = (location.hash || '#/').replace(/^#/, '');
  if (h.startsWith('/c/')) return { name: 'client', token: h.slice(3) };
  if (h.startsWith('/r/')) return { name: 'board', id: h.slice(3) };
  if (h === '/new') return { name: 'new' };
  return { name: 'home' };
}

function render() {
  current = parseRoute();
  const app = $('#app');
  document.body.classList.toggle('client-body', current.name === 'client');

  if (current.name === 'client') {
    app.innerHTML = renderClientPage(current.token);
    bindClientFiles();
    return;
  }

  const view = current.name === 'new' ? renderNew() : current.name === 'board' ? renderBoard(current.id) : renderHome();
  app.innerHTML = siteHeader() + `<main class="wrap">${view}</main>` + siteFooter();
  if (current.name === 'board') { /* 이벤트 위임으로 처리 */ }
}

/* ---------- header / footer ---------- */
function siteHeader() {
  const on = current.name;
  return `<header class="site-head">
    <div class="head-inner">
      <a class="brand" href="#/">
        <span class="brand-mark">${iconFolder(18)}</span>
        <span>
          <span class="brand-name">자료함</span>
          <span class="brand-sub">고객 자료 수집 도구</span>
        </span>
      </a>
      <nav class="head-nav">
        <a href="#/" class="${on === 'home' ? 'is-on' : ''}">대시보드</a>
        <a href="#/new" class="${on === 'new' ? 'is-on' : ''}">새 요청</a>
      </nav>
      <div class="head-actions">
        <button class="btn btn-soft" data-act="pricing">요금제</button>
        <button class="btn btn-primary" data-act="new">${iconPlus(15)} 새 요청</button>
      </div>
    </div>
  </header>`;
}
function siteFooter() {
  return `<footer class="site-foot"><div class="foot-inner">
    <span>자료함 v0.1 · 데모 버전</span>
    <span>·</span>
    <span>결제 연동 없음</span>
    <span class="sp">
      <button data-act="pricing">요금제</button>
      <button data-act="reset">샘플 데이터 초기화</button>
    </span>
  </div></footer>`;
}

/* ---------- home ---------- */
function renderHome() {
  const reqs = state.reqs;
  const active = reqs.filter(r => r.status !== '완료');
  const avg = active.length ? Math.round(active.reduce((a, r) => a + reqPct(r), 0) / active.length) : 0;
  const soon = active.filter(r => { const d = dayDiff(r.due); return d !== null && d <= 3; }).length;
  const files = reqs.reduce((a, r) => a + r.items.reduce((b, i) => b + (i.files ? i.files.length : 0), 0), 0);
  const demo = reqs.find(r => r.id === 'r_dalbit') || reqs[0];
  const filtered = reqs.filter(r => ui.filter === '전체' ? true : ui.filter === '진행' ? r.status !== '완료' : r.status === '완료');

  return `
  <section class="hero">
    <div>
      <span class="eyebrow">${iconSpark(14)} 1인 에이전시·프리랜서를 위한 자료 수집</span>
      <h1>고객에게 받을 자료,<br><em>카톡 링크 하나</em>로 끝냅니다.</h1>
      <p>필요한 서류만 골라 요청하고, 안 보낸 항목은 독촉 문구까지 자동으로 만들어 드립니다. 클라이언트는 앱 설치도, 로그인도 없이 링크로 파일을 올립니다.</p>
      <div class="hero-cta">
        <button class="btn btn-primary" data-act="demo">${iconPlay(15)} 샘플 요청 체험하기</button>
        <button class="btn" data-act="new">${iconPlus(15)} 새 요청 만들기</button>
      </div>
      <div class="hero-note">
        <span><i class="dot-ok"></i> 클라이언트 로그인 없음</span>
        <span><i class="dot-ok"></i> 서버에 파일 저장 안 함</span>
        <span><i class="dot-ok"></i> 카톡·문자 문구 자동</span>
      </div>
    </div>
    ${demo ? `<div class="mock" aria-hidden="true">
      <div class="mock-top">
        <div>
          <div class="mock-title">${esc(demo.client)}</div>
          <div class="tiny muted">${esc(demo.project)}</div>
        </div>
        <span class="mock-chip">${missingCount(demo)}개 미제출</span>
      </div>
      <div class="mock-bar"><i style="width:${reqPct(demo)}%"></i></div>
      <div class="mock-meta"><span>자료 제출 ${demo.items.filter(i => i.done).length}/${demo.items.length}</span><span>${reqPct(demo)}%</span></div>
      <div class="mock-link">${iconLink(13)}<span>요청 링크 · ${demo.items.length}개 항목 · 카톡으로 전달</span></div>
      <div class="mock-list">
        ${demo.items.slice(0, 4).map(i => `<div class="mock-item ${i.done ? 'done' : ''}"><i>${i.done ? '✓' : ''}</i>${esc(i.label)}</div>`).join('')}
      </div>
    </div>` : `<div class="mock" aria-hidden="true" style="display:grid;place-items:center;min-height:240px;color:var(--muted);font-size:13px">첫 요청을 만들면 여기에 진행 상황이 표시됩니다.</div>`}
  </section>

  <div class="stats">
    <div class="stat"><div class="k">진행 중 요청</div><div class="v">${reqs.filter(r => r.status !== '완료').length}<small>건</small></div></div>
    <div class="stat"><div class="k">평균 제출률</div><div class="v">${avg}<small>%</small></div></div>
    <div class="stat"><div class="k">마감 임박·지연</div><div class="v">${soon}<small>건</small></div></div>
    <div class="stat"><div class="k">받은 파일</div><div class="v">${num(files)}<small>개</small></div></div>
  </div>

  <section class="section">
    <div class="section-head">
      <h2>요청 목록</h2>
      <span class="muted">${reqs.length}개 · 최근 순</span>
      <div class="filters">
        ${['전체', '진행', '완료'].map(f => `<button data-act="filter" data-f="${f}" class="${ui.filter === f ? 'is-on' : ''}">${f}</button>`).join('')}
      </div>
    </div>
    <div class="cards">
      ${filtered.map(reqCard).join('') || `<div class="empty">아직 요청이 없습니다. ‘새 요청’으로 첫 자료 요청을 만들어 보세요.</div>`}
    </div>
  </section>`;
}

function reqCard(r) {
  const pct = reqPct(r);
  const miss = missingCount(r);
  const initial = (r.client || '?').slice(0, 1);
  const cls = ['c1', 'c2', 'c3', 'c4'][Math.abs(r.client.length + r.items.length) % 4];
  return `<article class="req-card">
    <div class="req-top">
      <span class="avatar ${cls}">${esc(initial)}</span>
      <div>
        <div class="req-client">${esc(r.client)}</div>
        <div class="req-type">${esc((TYPES[r.type] || {}).label || '요청')}</div>
      </div>
      <span class="req-dday">${ddayChip(r.due, r.status)}</span>
    </div>
    <div class="req-title">${esc(r.project)}</div>
    <div class="req-progress">
      <div class="bar ${pct === 100 ? 'done' : ''}"><i style="width:${pct}%"></i></div>
      <div class="row"><span>${r.items.filter(i => i.done).length}/${r.items.length} 완료</span><b>${pct}%</b></div>
    </div>
    <div class="req-foot">
      <span class="meta">${miss ? `미제출 ${miss}개` : '모두 제출됨'} · 마감 ${fmtDate(r.due)}</span>
      <button class="btn btn-sm" data-act="copy-link" data-id="${r.id}">링크 복사</button>
      <button class="btn btn-sm btn-soft" data-act="board" data-id="${r.id}">보드 열기</button>
    </div>
  </article>`;
}

/* ---------- new request ---------- */
function ensureDraft() {
  if (!ui.draft) {
    ui.draft = {
      client: '', contact: '', type: 'branding', project: '', due: addDays(todayISO(), 7),
      memo: '진행을 위해 아래 자료를 부탁드립니다. 링크에서 파일을 올려주시면 바로 확인하겠습니다.',
      items: makeItems('branding')
    };
  }
  return ui.draft;
}

function renderNew() {
  const d = ensureDraft();
  const onCount = d.items.filter(i => i.on).length;
  const reqCount = d.items.filter(i => i.on && i.required).length;
  const cats = [];
  d.items.forEach(i => { if (!cats.includes(i.cat)) cats.push(i.cat); });

  return `
  <div class="section-head" style="margin-top:6px">
    <h2>새 자료 요청</h2>
    <span class="muted">클라이언트에게 보낼 요청서를 만듭니다</span>
  </div>
  <div class="split">
    <div class="panel">
      <div class="field">
        <label for="fClient">클라이언트</label>
        <input id="fClient" type="text" placeholder="예: 달빛베이커리" value="${esc(d.client)}" data-model="client">
      </div>
      <div class="field">
        <label for="fContact">담당자·연락처 <span class="hint">(선택)</span></label>
        <input id="fContact" type="text" placeholder="예: 김하늘 실장 · 010-0000-0000" value="${esc(d.contact)}" data-model="contact">
      </div>
      <div class="field">
        <label>프로젝트 유형 <span class="hint">항목 자동 구성</span></label>
        <div class="type-grid">
          ${Object.entries(TYPES).map(([k, t]) => `<button class="type-btn ${d.type === k ? 'is-on' : ''}" data-act="type" data-type="${k}">
            <strong>${esc(t.label)}</strong><span>${esc(t.short)}</span></button>`).join('')}
        </div>
      </div>
      <div class="field">
        <label for="fProject">프로젝트명</label>
        <input id="fProject" type="text" placeholder="예: 브랜딩 리뉴얼 (로고·패키지)" value="${esc(d.project)}" data-model="project">
      </div>
      <div class="row-2">
        <div class="field">
          <label for="fDue">마감일</label>
          <input id="fDue" type="date" value="${esc(d.due)}" data-model="due">
        </div>
        <div class="field">
          <label>요청 항목</label>
          <div class="summary-strip" style="padding:9px 11px;font-weight:700">필수 ${reqCount} · 전체 ${onCount}</div>
        </div>
      </div>
      <div class="field">
        <label for="fMemo">안내 문구 <span class="hint">클라이언트 화면 상단에 표시</span></label>
        <textarea id="fMemo" data-model="memo">${esc(d.memo)}</textarea>
      </div>
      <button class="btn btn-primary btn-block" data-act="create">${iconSend(15)} 요청 링크 만들기</button>
      <p class="tiny muted" style="margin-top:8px">요청 링크는 서버에 저장되지 않고, 요청 내용이 링크 안에 담깁니다. 클라이언트가 올린 파일도 브라우저에서 바로 묶여 내려받습니다.</p>
    </div>

    <div class="panel" style="padding:0;overflow:hidden">
      <div class="checklist-head">
        <strong>요청할 자료</strong>
        <span class="muted">체크를 풀면 요청에서 빠집니다</span>
      </div>
      <div class="checklist">
        ${cats.map(cat => `<div class="cat">
          <div class="cat-name">${esc(cat)}</div>
          ${d.items.filter(i => i.cat === cat).map(i => `<div class="ci">
            <input type="checkbox" ${i.on ? 'checked' : ''} data-act="toggle-on" data-item="${i.id}" aria-label="${esc(i.label)} 포함">
            <label class="lbl">${esc(i.label)}${i.required ? '<span class="req">필수</span>' : ''}<small>${esc(i.desc || '')}</small></label>
            ${i.custom ? `<button class="del" data-act="del-item" data-item="${i.id}" aria-label="삭제">×</button>` : ''}
          </div>`).join('')}
        </div>`).join('')}
        <div class="add-item">
          <input type="text" placeholder="항목 직접 추가 (예: 통장 사본)" id="fNewItem">
          <button class="btn btn-sm" data-act="add-item">추가</button>
        </div>
      </div>
    </div>
  </div>`;
}

/* ---------- board ---------- */
function renderBoard(id) {
  const r = state.reqs.find(x => x.id === id);
  if (!r) return `<div class="empty">요청을 찾을 수 없습니다. <a href="#/" style="text-decoration:underline">대시보드로</a></div>`;
  const pct = reqPct(r);
  const miss = r.items.filter(i => !i.done);
  const cats = [];
  r.items.forEach(i => { if (!cats.includes(i.cat)) cats.push(i.cat); });
  const created = ui.justCreated === r.id;

  const createdPanel = created ? `
    <div class="panel" style="margin-bottom:18px;border-color:#bfead9;background:#fbfefc">
      <div class="result-hero">
        <div class="result-icon">${iconCheck(20)}</div>
        <div style="flex:1;min-width:0">
          <h2 style="font-size:17px;letter-spacing:-.02em">요청이 만들어졌습니다</h2>
          <p class="tiny muted" style="margin-top:3px">아래 링크를 카톡으로 보내면 클라이언트가 바로 자료를 올릴 수 있습니다.</p>
          <div class="copy-box" style="margin-top:10px">
            <code>${esc(clientUrl(r))}</code>
            <button class="btn btn-sm" data-act="copy-link" data-id="${r.id}">복사</button>
          </div>
          <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap">
            <button class="btn btn-sm btn-primary" data-act="copy-kakao" data-id="${r.id}">${iconCopy(14)} 카톡 문구 복사</button>
            <button class="btn btn-sm" data-act="print-req" data-id="${r.id}">요청서 인쇄 / PDF</button>
            <a class="btn btn-sm btn-soft" href="${esc(clientUrl(r))}" target="_blank" rel="noopener">클라이언트 화면 열기</a>
          </div>
        </div>
      </div>
    </div>` : '';

  return `
  ${createdPanel}
  <div class="board-head">
    <div class="board-title">
      <h2>${esc(r.project)}</h2>
      <p>${esc(r.client)} · ${esc(r.contact || '담당자 미입력')} · 마감 ${fmtDate(r.due)} ${ddayChip(r.due, r.status)}</p>
    </div>
    <div class="ring" style="--p:${pct};margin-left:auto"><span>${pct}%</span></div>
  </div>

  <div class="stats" style="margin-top:14px">
    <div class="stat"><div class="k">제출 완료</div><div class="v">${r.items.filter(i => i.done).length}<small>/${r.items.length}</small></div></div>
    <div class="stat"><div class="k">미제출</div><div class="v">${miss.length}<small>개</small></div></div>
    <div class="stat"><div class="k">받은 파일</div><div class="v">${num(r.items.reduce((a, i) => a + (i.files || []).length, 0))}<small>개</small></div></div>
    <div class="stat"><div class="k">상태</div><div class="v" style="font-size:18px">${esc(r.status)}</div></div>
  </div>

  <div class="split" style="margin-top:16px">
    <div class="panel">
      <div class="section-head" style="margin-bottom:4px">
        <h2 style="font-size:15px">제출 현황</h2>
        <span class="muted">클라이언트가 보낸 파일을 확인하고 직접 체크하세요</span>
      </div>
      ${cats.map(cat => `<div style="margin-top:12px">
        <div class="cat-name">${esc(cat)}</div>
        ${r.items.filter(i => i.cat === cat).map(i => `<div class="item-row">
          <button class="switch ${i.done ? 'on' : ''}" data-act="toggle-item" data-id="${r.id}" data-item="${i.id}" aria-label="${esc(i.label)} 제출 완료 전환"><i></i></button>
          <div>
            <div class="name">${esc(i.label)} ${i.required ? '<span class="chip brand" style="font-size:10px;padding:1px 5px">필수</span>' : ''}</div>
            <div class="desc">${esc(i.desc || '')}${i.files && i.files.length ? ` · 파일 ${i.files.length}개` : ''}</div>
          </div>
        </div>`).join('')}
      </div>`).join('')}
      <div style="display:flex;gap:6px;margin-top:16px;flex-wrap:wrap">
        <button class="btn btn-sm" data-act="print-req" data-id="${r.id}">요청서 인쇄</button>
        <button class="btn btn-sm" data-act="print-ready" data-id="${r.id}">진행 현황 인쇄</button>
        <button class="btn btn-sm" data-act="complete" data-id="${r.id}">${r.status === '완료' ? '진행으로 되돌리기' : '요청 완료 처리'}</button>
      </div>
    </div>

    <div>
      <div class="panel">
        <div class="section-head" style="margin-bottom:8px">
          <h2 style="font-size:15px">독촉 문구</h2>
          <span class="muted">${miss.length}개 미제출</span>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">
          <button class="btn btn-sm" data-act="remind" data-id="${r.id}" data-stage="d7">마감 전</button>
          <button class="btn btn-sm" data-act="remind" data-id="${r.id}" data-stage="dday">마감일</button>
          <button class="btn btn-sm" data-act="remind" data-id="${r.id}" data-stage="after">마감 후</button>
        </div>
        <div class="msg-preview" id="remindBox">${esc(reminderText(r, 'd7'))}</div>
        <div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap">
          <button class="btn btn-sm btn-primary" data-act="copy-remind">문구 복사</button>
          <button class="btn btn-sm" data-act="copy-link" data-id="${r.id}">요청 링크 복사</button>
          <a class="btn btn-sm btn-soft" href="${esc(clientUrl(r))}" target="_blank" rel="noopener">클라이언트 화면</a>
        </div>
      </div>

      <div class="panel" style="margin-top:12px">
        <div class="section-head" style="margin-bottom:8px"><h2 style="font-size:15px">활동 기록</h2></div>
        <div class="log">
          ${state.log.slice(0, 6).map(l => `<div class="log-item"><time>${fmtDateTime(l.at)}</time><span>${esc(l.text)}</span></div>`).join('') || '<div class="tiny muted">기록이 없습니다.</div>'}
        </div>
      </div>
    </div>
  </div>`;
}

function reminderText(r, stage) {
  const miss = r.items.filter(i => !i.done);
  const names = miss.slice(0, 4).map(i => `· ${i.label}`).join('\n');
  const more = miss.length > 4 ? `\n· 외 ${miss.length - 4}개` : '';
  const link = clientUrl(r);
  if (stage === 'd7') {
    return `안녕하세요, ${r.client} 담당자님.\n${state.org.name}입니다.\n\n'${r.project}' 자료 요청드린 항목 중 아직 받지 못한 것이 있어 다시 안내드립니다.\n\n${names}${more}\n\n마감은 ${fmtDate(r.due)}입니다. 아래 링크에서 파일을 올려주세요.\n${link}`;
  }
  if (stage === 'dday') {
    return `안녕하세요, ${r.client} 담당자님.\n오늘(${fmtDate(r.due)})이 '${r.project}' 자료 마감일입니다.\n\n남은 항목은 ${miss.length}개입니다.\n${names}${more}\n\n일정에 영향이 가지 않도록 오늘 안에 부탁드립니다.\n${link}\n\n이미 보내주셨다면 이 메시지는 무시하셔도 됩니다.`;
  }
  return `안녕하세요, ${r.client} 담당자님.\n${state.org.name}입니다.\n\n'${r.project}' 자료 마감일(${fmtDate(r.due)})이 지났습니다.\n아직 받지 못한 항목은 ${miss.length}개입니다.\n${names}${more}\n\n이 항목이 없으면 다음 단계 일정이 밀립니다. 링크에서 바로 올려주시면 오늘 처리하겠습니다.\n${link}`;
}

/* ---------- client page ---------- */
function renderClientPage(token) {
  let p = null;
  try { p = JSON.parse(b64decode(token)); } catch (e) { p = null; }
  if (!p || !Array.isArray(p.i)) {
    return `<div class="client-wrap"><div class="client-card"><div class="done-panel">
      <h2>요청을 열 수 없습니다</h2><p>링크가 잘렸거나 오래된 주소입니다. 담당자에게 새 링크를 요청해 주세요.</p>
    </div></div></div>`;
  }
  ui.clientPayload = p;
  if (!ui.clientFiles || ui.clientToken !== token) { ui.clientFiles = {}; ui.clientDone = {}; ui.clientToken = token; }

  const items = p.i.map((arr, idx) => ({ idx, cat: arr[0], label: arr[1], desc: arr[2], required: !!arr[3] }));
  const cats = []; items.forEach(i => { if (!cats.includes(i.cat)) cats.push(i.cat); });
  const total = items.length;
  const complete = items.filter(i => isComplete(i.idx)).length;
  const pct = total ? Math.round(complete / total * 100) : 0;
  const reqMissing = items.filter(i => i.required && !isComplete(i.idx)).length;

  return `
  <div class="client-wrap">
    <div class="client-card">
      <div class="client-top">
        <div class="client-org">${esc(p.o)}</div>
        <div class="client-h1">${esc(p.c)} · 자료 요청</div>
        <div class="client-sub">${esc(p.p)}</div>
        <div class="client-due">
          <span class="chip brand">${esc(p.t)}</span>
          ${p.d ? `<span class="chip ${dayDiff(p.d) <= 1 ? 'danger' : 'warn'}">마감 ${fmtDate(p.d)} ${ddayText(p.d)}</span>` : ''}
          <span class="chip mute">필수 ${items.filter(i => i.required).length}개</span>
        </div>
        ${p.m ? `<p style="margin-top:12px;font-size:13px;color:var(--ink-2)">${esc(p.m)}</p>` : ''}
        <p style="margin-top:10px;font-size:12px;color:var(--muted)">파일을 올려주시고, 이미 보내드린 항목은 ‘완료’를 체크해 주세요. 앱 설치나 로그인은 필요 없습니다.</p>
      </div>

      ${cats.map(cat => `<div class="client-sec">
        <h3>${esc(cat)}</h3>
        ${items.filter(i => i.cat === cat).map(i => qCard(i)).join('')}
      </div>`).join('')}

      <div class="client-sec" style="background:#fbfcfe">
        <div style="display:flex;gap:10px;align-items:flex-start">
          <div style="flex:1">
            <div style="font-size:12.5px;font-weight:800">파일이 준비됐나요?</div>
            <div class="tiny muted" style="margin-top:2px">‘자료 제출하기’를 누르면 파일 이름이 정리된 ZIP으로 묶여 내려받아집니다. 그 파일을 담당자에게 카톡으로 보내주세요.</div>
          </div>
          <button class="btn btn-sm" data-act="fill-sample">샘플 파일로 채우기</button>
        </div>
      </div>
    </div>
    <p class="tiny muted" style="text-align:center;margin:14px 0 0">${esc(p.o)} · 문의 ${esc(p.ph || '담당자에게 문의')} · powered by 자료함</p>
  </div>
  <div class="sticky-bar">
    <div class="sticky-inner">
      <div style="flex:1;min-width:0">
        <div class="bar ${pct === 100 ? 'done' : ''}"><i style="width:${pct}%"></i></div>
        <div class="txt" style="margin-top:5px">완료 <b>${complete}/${total}</b>${reqMissing ? ` · 필수 ${reqMissing}개 남음` : ' · 필수 모두 완료'}</div>
      </div>
      <button class="btn btn-primary" data-act="client-submit">자료 제출하기</button>
    </div>
  </div>`;
}

function qCard(i) {
  const files = ui.clientFiles[i.idx] || [];
  const done = isComplete(i.idx);
  return `<div class="q ${done ? 'done' : ''}" id="q-${i.idx}">
    <div class="q-head">
      <div style="flex:1;min-width:0">
        <div class="q-title">${esc(i.label)}${i.required ? '<span class="req">필수</span>' : ''}</div>
        ${i.desc ? `<div class="q-desc">${esc(i.desc)}</div>` : ''}
      </div>
      <label class="q-check"><input type="checkbox" data-act="client-done" data-idx="${i.idx}" ${done ? 'checked' : ''}> 완료</label>
    </div>
    <div class="q-body">
      <label class="drop">${iconPaperclip(13)} 파일 선택
        <input type="file" multiple hidden data-file="${i.idx}">
      </label>
      ${files.map((f, n) => `<span class="file-pill"><b>${esc(f.name)}</b><button data-act="client-unfile" data-idx="${i.idx}" data-n="${n}" aria-label="파일 제거">×</button></span>`).join('')}
    </div>
  </div>`;
}

function rerenderClient() {
  const y = window.scrollY;
  render();
  requestAnimationFrame(() => window.scrollTo(0, y));
}

function isComplete(idx) {
  return ((ui.clientFiles[idx] || []).length > 0) || !!ui.clientDone[idx];
}

function bindClientFiles() {
  $$('input[type=file][data-file]').forEach(inp => {
    inp.addEventListener('change', async e => {
      const idx = Number(inp.dataset.file);
      const files = Array.from(inp.files || []);
      if (!files.length) return;
      ui.clientFiles[idx] = ui.clientFiles[idx] || [];
      for (const f of files) {
        if (f.size > 40 * 1024 * 1024) { toast('40MB가 넘는 파일은 올릴 수 없습니다'); continue; }
        const bytes = new Uint8Array(await f.arrayBuffer());
        ui.clientFiles[idx].push({ name: f.name, size: f.size, bytes });
      }
      ui.clientDone[idx] = true;
      rerenderClient();
    });
  });
}

/* ---------- ZIP (store, UTF-8) ---------- */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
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
    const data = e.data;
    const crc = crc32(data);
    const local = new Uint8Array(30 + name.length);
    const dv = new DataView(local.buffer);
    dv.setUint32(0, 0x04034b50, true);
    dv.setUint16(4, 20, true);
    dv.setUint16(6, 0x0800, true);
    dv.setUint16(8, 0, true);
    dv.setUint16(10, 0, true); dv.setUint16(12, 0, true);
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

/* ---------- print ---------- */
function printSheet(html) {
  $('#printArea').innerHTML = html;
  window.print();
}
function requestSheet(r) {
  const cats = []; r.items.forEach(i => { if (!cats.includes(i.cat)) cats.push(i.cat); });
  return `<div class="p-sheet">
    <h1>자료 요청서</h1>
    <div class="p-sub">${esc(state.org.name)} · ${esc(state.org.owner)} · ${esc(state.org.phone || '')}</div>
    <table>
      <tr><th style="width:22%">클라이언트</th><td>${esc(r.client)}</td><th style="width:18%">담당자</th><td>${esc(r.contact || '-')}</td></tr>
      <tr><th>프로젝트</th><td colspan="3">${esc(r.project)}</td></tr>
      <tr><th>요청일</th><td>${fmtDate(todayISO())}</td><th>마감일</th><td>${fmtDate(r.due)}</td></tr>
    </table>
    ${r.memo ? `<p style="margin-top:10pt">${esc(r.memo)}</p>` : ''}
    <h2>요청 항목 (${r.items.length}개)</h2>
    ${cats.map(cat => `<h2>${esc(cat)}</h2>
      ${r.items.filter(i => i.cat === cat).map(i => `<div class="p-item"><span class="box"></span><span>${esc(i.label)}${i.required ? ' <b>[필수]</b>' : ''}${i.desc ? ` — ${esc(i.desc)}` : ''}</span></div>`).join('')}
    `).join('')}
    <h2>제출 방법</h2>
    <p>요청 링크는 담당자가 카톡·문자로 따로 보내드립니다. 링크에서 파일을 올리시면 앱 설치나 로그인 없이 바로 전달됩니다.</p>
    <p style="font-size:9pt;color:#555">이 종이 요청서는 체크리스트로 사용하실 수 있습니다. 항목을 확인하신 뒤 링크에서 제출해 주세요.</p>
  </div>`;
}
function statusSheet(r) {
  return `<div class="p-sheet">
    <h1>자료 제출 현황</h1>
    <div class="p-sub">${esc(state.org.name)} · ${fmtDate(todayISO())} 기준</div>
    <table>
      <tr><th style="width:22%">클라이언트</th><td>${esc(r.client)}</td><th style="width:18%">프로젝트</th><td>${esc(r.project)}</td></tr>
      <tr><th>마감일</th><td>${fmtDate(r.due)}</td><th>제출률</th><td>${reqPct(r)}% (${r.items.filter(i => i.done).length}/${r.items.length})</td></tr>
    </table>
    <h2>항목별 현황</h2>
    <table>
      <tr><th style="width:18%">구분</th><th>항목</th><th style="width:14%">필수</th><th style="width:14%">상태</th></tr>
      ${r.items.map(i => `<tr><td>${esc(i.cat)}</td><td>${esc(i.label)}</td><td>${i.required ? '필수' : '-'}</td><td>${i.done ? '제출' : '미제출'}</td></tr>`).join('')}
    </table>
  </div>`;
}

/* ---------- icons ---------- */
function iconFolder(s = 16) { return `<svg class="icon" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>`; }
function iconPlus(s = 16) { return `<svg class="icon" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`; }
function iconPlay(s = 16) { return `<svg class="icon" width="${s}" height="${s}" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>`; }
function iconLink(s = 14) { return `<svg class="icon" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg>`; }
function iconSpark(s = 14) { return `<svg class="icon" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M18 6l-2.5 2.5M8.5 15.5L6 18"/></svg>`; }
function iconSend(s = 15) { return `<svg class="icon" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/></svg>`; }
function iconCheck(s = 18) { return `<svg class="icon" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>`; }
function iconCopy(s = 14) { return `<svg class="icon" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/></svg>`; }
function iconPaperclip(s = 13) { return `<svg class="icon" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 12.5 12.5 21a5 5 0 0 1-7-7L14 5.5a3.5 3.5 0 0 1 5 5L10 19"/></svg>`; }

/* ---------- pricing modal ---------- */
function openPricing() {
  const root = $('#modalRoot');
  root.innerHTML = `<dialog class="modal" id="priceModal">
    <div class="modal-card">
      <div class="modal-head">
        <div>
          <h2>요금제</h2>
          <p>한 달에 커피 두 잔 값으로, 자료 받느라 밤새는 일을 줄입니다.</p>
        </div>
        <button class="modal-close" data-act="close-pricing" aria-label="닫기">✕</button>
      </div>
      <div class="plans">
        <div class="plan">
          <h3>무료</h3>
          <div class="price">0<small>원</small></div>
          <ul>
            <li>요청 5개까지</li>
            <li>체크리스트 6종 템플릿</li>
            <li>요청 링크·카톡 문구</li>
            <li>ZIP 제출 패키지</li>
          </ul>
        </div>
        <div class="plan is-best">
          <h3>스탠다드 <span class="chip brand" style="font-size:10px">추천</span></h3>
          <div class="price">29,000<small>원 / 월</small></div>
          <ul>
            <li>요청 20개까지</li>
            <li>독촉 문구 3단계</li>
            <li>요청서·현황 PDF 출력</li>
            <li>받은 파일 이력 보관</li>
          </ul>
        </div>
        <div class="plan">
          <h3>프로</h3>
          <div class="price">49,000<small>원 / 월</small></div>
          <ul>
            <li>요청 무제한</li>
            <li>팀 3명</li>
            <li>브랜드 로고·색상 적용</li>
            <li>제출 현황 자동 동기화(v0.2)</li>
          </ul>
        </div>
      </div>
      <p class="pay-note">데모 버전이라 실제 결제는 연결되어 있지 않습니다. 정식 출시 시 카드 등록·자동 결제가 붙습니다. (부가세 별도)</p>
    </div>
  </dialog>`;
  const dlg = $('#priceModal');
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  dlg.showModal();
}

/* ---------- actions ---------- */
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;

  if (act === 'pricing') { openPricing(); return; }
  if (act === 'close-pricing') { $('#priceModal')?.close(); return; }
  if (act === 'new') { location.hash = '#/new'; return; }
  if (act === 'board') { ui.justCreated = null; location.hash = '#/r/' + el.dataset.id; return; }
  if (act === 'filter') { ui.filter = el.dataset.f; render(); return; }

  if (act === 'demo') {
    if (!state.reqs.length) seed();
    const r = state.reqs.find(x => x.id === 'r_dalbit') || state.reqs[0];
    location.hash = '#/c/' + encodePayload(r);
    return;
  }

  if (act === 'copy-link') {
    const r = state.reqs.find(x => x.id === el.dataset.id);
    if (r) { await copyText(clientUrl(r), '요청 링크를 복사했습니다'); logAdd(`${r.client} · 요청 링크를 복사했습니다`); }
    return;
  }
  if (act === 'copy-kakao') {
    const r = state.reqs.find(x => x.id === el.dataset.id);
    if (r) { await copyText(kakaoMessage(r), '카톡 문구를 복사했습니다'); logAdd(`${r.client} · 카톡 요청 문구를 복사했습니다`); }
    return;
  }
  if (act === 'print-req') {
    const r = state.reqs.find(x => x.id === el.dataset.id);
    if (r) printSheet(requestSheet(r));
    return;
  }
  if (act === 'print-ready') {
    const r = state.reqs.find(x => x.id === el.dataset.id);
    if (r) printSheet(statusSheet(r));
    return;
  }

  if (act === 'type') {
    const d = ensureDraft();
    d.type = el.dataset.type;
    d.items = makeItems(d.type);
    render();
    return;
  }
  if (act === 'del-item') {
    const d = ensureDraft();
    d.items = d.items.filter(i => i.id !== el.dataset.item);
    render();
    return;
  }
  if (act === 'add-item') {
    const input = $('#fNewItem');
    const label = (input.value || '').trim();
    if (!label) { input.focus(); return; }
    const d = ensureDraft();
    d.items.push({ id: uid(), cat: '직접 추가', label, desc: '', required: false, done: false, files: [], on: true, custom: true });
    input.value = '';
    render();
    $('#fNewItem')?.focus();
    return;
  }
  if (act === 'create') {
    const d = ensureDraft();
    if (!d.client.trim()) { toast('클라이언트 이름을 입력해 주세요'); $('#fClient')?.focus(); return; }
    if (!d.project.trim()) { toast('프로젝트명을 입력해 주세요'); $('#fProject')?.focus(); return; }
    const items = d.items.filter(i => i.on).map(i => ({ id: i.id, cat: i.cat, label: i.label, desc: i.desc, required: i.required, done: false, files: [] }));
    if (!items.length) { toast('요청할 항목을 하나 이상 선택해 주세요'); return; }
    const r = {
      id: 'r_' + uid(), client: d.client.trim(), contact: d.contact.trim(), type: d.type,
      project: d.project.trim(), due: d.due, memo: d.memo.trim(), status: '진행', created: Date.now(), items
    };
    state.reqs.unshift(r);
    logAdd(`${r.client} · '${r.project}' 요청을 만들었습니다`);
    save();
    ui.draft = null; ui.justCreated = r.id; ui.keepCreated = true;
    location.hash = '#/r/' + r.id;
    return;
  }
  if (act === 'toggle-item') {
    const r = state.reqs.find(x => x.id === el.dataset.id);
    const it = r && r.items.find(i => i.id === el.dataset.item);
    if (it) {
      it.done = !it.done;
      if (it.done && (!it.files || !it.files.length)) it.files = [{ name: '제출 확인', size: 0 }];
      logAdd(`${r.client} · ${it.label} ${it.done ? '제출 완료로 표시' : '미제출로 되돌림'}`);
      save(); render();
    }
    return;
  }
  if (act === 'remind') {
    const r = state.reqs.find(x => x.id === el.dataset.id);
    if (r) {
      const txt = reminderText(r, el.dataset.stage);
      const box = $('#remindBox');
      if (box) box.textContent = txt;
      ui.lastRemind = txt;
      $$('[data-act=remind]').forEach(b => b.classList.toggle('btn-primary', b === el));
    }
    return;
  }
  if (act === 'copy-remind') {
    const box = $('#remindBox');
    if (box) await copyText(box.textContent, '독촉 문구를 복사했습니다');
    return;
  }
  if (act === 'complete') {
    const r = state.reqs.find(x => x.id === el.dataset.id);
    if (r) {
      r.status = r.status === '완료' ? '진행' : '완료';
      logAdd(`${r.client} · 요청을 ${r.status} 상태로 바꿨습니다`);
      save(); render();
    }
    return;
  }
  if (act === 'reset') {
    if (confirm('샘플 데이터로 되돌릴까요? 지금 만든 요청은 사라집니다.')) {
      localStorage.removeItem(LS); state = { org: { name: '스튜디오 모아', owner: '박서연', phone: '010-2841-7720' }, reqs: [], log: [] };
      seed(); ui.justCreated = null; location.hash = '#/'; render(); toast('샘플 데이터로 초기화했습니다');
    }
    return;
  }

  /* ---- client page ---- */
  if (act === 'fill-sample') {
    const p = ui.clientPayload; if (!p) return;
    p.i.forEach((arr, idx) => {
      if (arr[3] && !isComplete(idx)) {
        const label = arr[1];
        const bytes = new TextEncoder().encode(`자료함 샘플 파일\n항목: ${label}\n발급: ${fmtDate(todayISO())}`);
        ui.clientFiles[idx] = [{ name: `샘플_${label.replace(/[\/\\:*?"<>|]/g, '_')}.pdf`, size: bytes.length, bytes }];
        ui.clientDone[idx] = true;
      }
    });
    render(); toast('필수 항목에 샘플 파일을 채웠습니다');
    return;
  }
  if (act === 'client-unfile') {
    const idx = Number(el.dataset.idx), n = Number(el.dataset.n);
    if (ui.clientFiles[idx]) {
      ui.clientFiles[idx].splice(n, 1);
      if (!ui.clientFiles[idx].length) delete ui.clientDone[idx];
      rerenderClient();
    }
    return;
  }
  if (act === 'client-submit') {
    const p = ui.clientPayload;
    if (!p || !p.i) return;
    const items = p.i.map((arr, idx) => ({ idx, cat: arr[0], label: arr[1], required: !!arr[3] }));
    const miss = items.filter(i => i.required && !isComplete(i.idx));
    if (miss.length) {
      toast(`필수 ${miss.length}개가 남았습니다: ${miss.slice(0, 2).map(m => m.label).join(', ')}${miss.length > 2 ? ' 외' : ''}`);
      const first = document.getElementById('q-' + miss[0].idx);
      if (first) { first.scrollIntoView({ behavior: 'smooth', block: 'center' }); first.style.boxShadow = '0 0 0 3px #fbd5d5'; setTimeout(() => first.style.boxShadow = '', 1600); }
      return;
    }
    const entries = [];
    const lines = [];
    items.forEach((i, order) => {
      const files = ui.clientFiles[i.idx] || [];
      if (files.length) {
        lines.push(`${pad(order + 1)} ${i.label}: ${files.length}개`);
        files.forEach((f, n) => {
          const safe = f.name.replace(/[\/\\:*?"<>|]/g, '_');
          const numPrefix = `${pad(order + 1)}-${n + 1}`;
          entries.push({ name: `${numPrefix}_${i.label.replace(/[\/\\:*?"<>|]/g, '_')}_${safe}`, data: f.bytes });
        });
      } else if (ui.clientDone[i.idx]) {
        lines.push(`${pad(order + 1)} ${i.label}: 완료 표시(파일 없음)`);
      }
    });
    const now = new Date();
    const manifest = [
      '[자료함] 제출 요약', '',
      `요청: ${p.p}`, `의뢰: ${p.o}`, `클라이언트: ${p.c}`,
      `제출일시: ${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`,
      `진행: ${items.filter(i => isComplete(i.idx)).length}/${items.length}`, '',
      '[제출 항목]', ...(lines.length ? lines : ['- 파일 없음']), '',
      '[미제출 항목]', ...(items.filter(i => !isComplete(i.idx)).map(i => `- ${i.label}`) || ['- 없음']), '',
      '※ 이 ZIP은 브라우저에서 만들어졌으며 서버에 저장되지 않았습니다.', '담당자에게 이 파일을 카톡으로 보내주세요.'
    ].join('\r\n');
    entries.push({ name: '_제출요약.txt', data: new TextEncoder().encode(manifest) });
    const blob = zipBlob(entries);
    const fname = `${p.c}_${p.p}_제출자료.zip`.replace(/[\/\\:*?"<>|]/g, '_');
    downloadBlob(blob, fname);

    const complete = items.filter(i => isComplete(i.idx)).length;
    $('#app').innerHTML = `<div class="client-wrap"><div class="client-card"><div class="done-panel">
      <div class="big">${iconCheck(24)}</div>
      <h2>제출 패키지가 만들어졌습니다</h2>
      <p>${esc(fname)} 파일이 내려받아졌습니다.<br>이 파일을 ${esc(p.o)} 담당자에게 카톡으로 보내주세요.</p>
      <div class="copy-box" style="margin-top:16px;text-align:left">
        <code>${esc(fname)} · ${entries.length - 1}개 파일 · ${complete}/${items.length} 완료</code>
      </div>
      <div style="display:flex;gap:8px;justify-content:center;margin-top:16px;flex-wrap:wrap">
        <button class="btn btn-primary" data-act="client-redownload">다시 다운로드</button>
        <button class="btn" data-act="client-copy-summary">제출 요약 복사</button>
      </div>
      <p class="tiny muted" style="margin-top:14px">파일이 내려받아지지 않았다면 브라우저의 다운로드 차단을 해제하고 다시 시도해 주세요.</p>
    </div></div></div>`;
    ui.lastZip = { blob, fname };
    ui.lastManifest = manifest;
    return;
  }
  if (act === 'client-redownload') {
    if (ui.lastZip) downloadBlob(ui.lastZip.blob, ui.lastZip.fname);
    return;
  }
  if (act === 'client-copy-summary') {
    if (ui.lastManifest) await copyText(ui.lastManifest, '제출 요약을 복사했습니다');
    return;
  }
});

/* change/input delegation */
document.addEventListener('change', e => {
  const t = e.target;
  if (t.matches('[data-act="toggle-on"]')) {
    const d = ensureDraft();
    const it = d.items.find(i => i.id === t.dataset.item);
    if (it) it.on = t.checked;
    const strip = $('.summary-strip');
    if (strip) {
      const on = d.items.filter(i => i.on);
      strip.textContent = `필수 ${on.filter(i => i.required).length} · 전체 ${on.length}`;
    }
    return;
  }
  if (t.matches('[data-act="client-done"]')) {
    const idx = Number(t.dataset.idx);
    ui.clientDone[idx] = t.checked;
    rerenderClient();
    return;
  }
});

document.addEventListener('input', e => {
  const t = e.target.closest('[data-model]');
  if (!t) return;
  const d = ensureDraft();
  d[t.dataset.model] = t.value;
});

/* ---------- log ---------- */
function logAdd(text) {
  state.log.unshift({ at: Date.now(), text });
  state.log = state.log.slice(0, 40);
  save();
}

/* ---------- boot ---------- */
window.addEventListener('hashchange', () => {
  if (ui.keepCreated) { ui.keepCreated = false; } else { ui.justCreated = null; }
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
});

load();
render();
if (!location.hash) history.replaceState(null, '', '#/');
