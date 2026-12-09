'use strict';
/* ============================================================
   자료함 (Jaryoham) v0.2 — 데이터 계층
   · DemoStore  : localStorage + IndexedDB (서버 없이 100% 동작)
   · CloudStore : Supabase REST/Auth/Storage (키를 넣으면 자동 전환)
   두 구현은 같은 인터페이스를 가지므로 app.js는 모드를 구분하지 않습니다.
   ============================================================ */
(function (g) {
  const CFG_KEY = 'jaryoham.supabase';
  const SESSION_KEY = 'jaryoham.session';
  const BUCKET = 'jaryoham-files';
  const LS_STATE = 'jaryoham.v02';
  const MAX_FILE = 50 * 1024 * 1024; // 50MB

  /* ---------------- 설정 ---------------- */
  function readConfig() {
    let ls = {};
    try { ls = JSON.parse(localStorage.getItem(CFG_KEY) || '{}'); } catch (e) { ls = {}; }
    const w = (g.JARYOHAM_CONFIG || {});
    const url = (ls.url || w.SUPABASE_URL || '').trim().replace(/\/+$/, '');
    const key = (ls.key || w.SUPABASE_ANON_KEY || '').trim();
    return { url, key, source: ls.url ? 'local' : (w.SUPABASE_URL ? 'config' : 'none'), ok: !!(url && key) };
  }
  function saveConfig(url, key) {
    const clean = { url: (url || '').trim().replace(/\/+$/, ''), key: (key || '').trim() };
    try { localStorage.setItem(CFG_KEY, JSON.stringify(clean)); } catch (e) { }
    return readConfig();
  }
  function clearConfig() { try { localStorage.removeItem(CFG_KEY); } catch (e) { } }

  /* ---------------- 공용 유틸 ---------------- */
  const uid = (n = 10) => {
    const a = new Uint8Array(n);
    (g.crypto || {}).getRandomValues ? g.crypto.getRandomValues(a) : a.forEach((_, i) => a[i] = Math.floor(Math.random() * 256));
    return Array.from(a, b => b.toString(36).padStart(2, '0')).join('').slice(0, n + 6);
  };
  const pad = n => String(n).padStart(2, '0');
  const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const addDays = (iso, n) => { const d = new Date((iso || todayISO()) + 'T00:00:00'); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  function b64u(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = ''; bytes.forEach(b => { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unb64u(s) {
    s = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    const bin = atob(s); const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  const clone = o => (typeof structuredClone === 'function' ? structuredClone(o) : JSON.parse(JSON.stringify(o)));
  /** {ko,en} 또는 문자열 → 현재 언어 문자열 (로그 문구용) */
  const say = v => (g.JH && g.JH.L ? g.JH.L(v) : (typeof v === 'string' ? v : ''));
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  /* ---------------- IndexedDB (데모 파일 보관) ---------------- */
  const IDB_NAME = 'jaryoham.files';
  const IDB_STORE = 'files';
  let idbPromise = null;
  function idb() {
    if (idbPromise) return idbPromise;
    idbPromise = new Promise((resolve, reject) => {
      if (!g.indexedDB) return reject(new Error('no-idb'));
      const req = g.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return idbPromise;
  }
  async function idbPut(key, blob) {
    const db = await idb();
    return new Promise((res, rej) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(blob, key);
      tx.oncomplete = () => res(true); tx.onerror = () => rej(tx.error);
    });
  }
  async function idbGet(key) {
    const db = await idb();
    return new Promise((res, rej) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const r = tx.objectStore(IDB_STORE).get(key);
      r.onsuccess = () => res(r.result || null); r.onerror = () => rej(r.error);
    });
  }
  async function idbDel(key) {
    try {
      const db = await idb();
      return new Promise((res) => { const tx = db.transaction(IDB_STORE, 'readwrite'); tx.objectStore(IDB_STORE).delete(key); tx.oncomplete = () => res(true); tx.onerror = () => res(false); });
    } catch (e) { return false; }
  }
  async function idbClear() {
    try {
      const db = await idb();
      return new Promise((res) => { const tx = db.transaction(IDB_STORE, 'readwrite'); tx.objectStore(IDB_STORE).clear(); tx.oncomplete = () => res(true); tx.onerror = () => res(false); });
    } catch (e) { return false; }
  }

  /* ---------------- 샘플 데이터 ---------------- */
  const ORG = { name: { ko: '스튜디오 모아', en: 'Studio Moa' }, owner: { ko: '박서연', en: 'Seoyeon Park' }, phone: '010-2841-7720', email: 'hello@studiomoa.kr', plan: 'free' };

  const SEED = [
    {
      id: 'r_dalbit', clientName: { ko: '달빛베이커리', en: 'Dalbit Bakery' },
      contact: '김하늘 실장 · 010-3321-8890', typeKey: 'branding',
      project: { ko: '브랜딩 리뉴얼 (로고·패키지)', en: 'Brand refresh (logo & packaging)' },
      memo: { ko: '패키지 3종과 리뉴얼 로고를 함께 진행합니다. 촬영 전날까지 자료를 모아주세요.', en: 'We are doing the new logo together with three packaging items. Please gather the material by the day before the shoot.' },
      due: 4, status: 'active', createdDaysAgo: 3,
      done: { 0: 'approved', 1: 'approved', 2: 'approved', 3: 'submitted', 4: 'submitted', 5: 'pending', 6: 'approved', 7: 'pending', 8: 'pending', 9: 'pending', 10: 'pending' }
    },
    {
      id: 'r_haneul', clientName: { ko: '하늘정원', en: 'Haneul Garden' },
      contact: '이도윤 대표 · 010-7712-3345', typeKey: 'web',
      project: { ko: '홈페이지 리뉴얼', en: 'Website redesign' },
      memo: { ko: '예약 페이지 오픈이 다음 주라 이번 주 안으로 원고와 이미지를 마무리해야 합니다.', en: 'The booking page opens next week, so the copy and images need to be finished this week.' },
      due: 1, status: 'active', createdDaysAgo: 6,
      done: { 0: 'approved', 1: 'approved', 2: 'pending', 3: 'approved', 4: 'approved', 5: 'submitted', 6: 'pending', 7: 'pending', 8: 'pending', 9: 'approved', 10: 'rejected', 11: 'pending' }
    },
    {
      id: 'r_hanbit', clientName: { ko: '한빛세무회계', en: 'Hanbit Tax' },
      contact: '정민석 세무사 · 010-5540-1123', typeKey: 'tax',
      project: { ko: '2026년 2기 부가세 신고자료', en: 'Q3 2026 VAT filing documents' },
      memo: { ko: '신고 마감이 지났습니다. 미제출 항목 위주로 다시 안내드립니다.', en: 'The filing deadline has passed. Here is a reminder focused on what is still missing.' },
      due: -2, status: 'active', createdDaysAgo: 11,
      done: { 0: 'approved', 1: 'approved', 2: 'pending', 3: 'submitted', 4: 'pending', 5: 'pending', 6: 'submitted', 7: 'pending', 8: 'pending', 9: 'pending' }
    },
    {
      id: 'r_moa', clientName: { ko: '모아영상', en: 'Moa Studio' },
      contact: '최유진 PD · 010-2288-9014', typeKey: 'video',
      project: { ko: '브랜드 필름 2편', en: 'Two brand films' },
      memo: { ko: '1편은 사내 인터뷰, 2편은 제품 사용 장면입니다.', en: 'The first film is an internal interview, the second shows the product in use.' },
      due: 9, status: 'active', createdDaysAgo: 1,
      done: { 0: 'submitted', 1: 'approved', 2: 'pending', 3: 'pending', 4: 'pending', 5: 'pending', 6: 'pending', 7: 'pending', 8: 'pending' }
    },
    {
      id: 'r_seoro', clientName: { ko: '서로플라워', en: 'Seoro Flower' },
      contact: '박다인 대표 · 010-6633-1207', typeKey: 'labor',
      project: { ko: '근로계약서 정비', en: 'Employment contract cleanup' },
      memo: { ko: '전 직원 계약서와 연차 사용내역을 정리했습니다.', en: 'Contracts and leave records for every employee were collected and checked.' },
      due: -8, status: 'completed', createdDaysAgo: 24, completedDaysAgo: 6,
      allApproved: true
    }
  ];

  function buildItems(typeKey, doneMap, allApproved) {
    const T = (g.JH && g.JH.TYPES) || {};
    const items = (T[typeKey] || { items: [] }).items || [];
    return items.map((it, idx) => {
      const st = allApproved ? 'approved' : (doneMap && doneMap[idx]) || 'pending';
      const files = (st === 'submitted' || st === 'approved')
        ? [{ id: 'f_' + it.id + '_seed', name: `${it.label.ko.replace(/\s/g, '_')}_${String(idx + 1).padStart(2, '0')}.pdf`, size: 120000 + idx * 41000, type: 'application/pdf', demo: true }]
        : [];
      return {
        id: 'i_' + it.id, cat: it.cat, label: it.label, desc: it.desc,
        required: !!it.required, position: idx,
        status: st, files,
        note: st === 'rejected' ? '주민번호 뒷자리가 가려져 있어 확인이 어렵습니다. 가림 처리 전 원본으로 다시 올려주세요.' : '',
        reviewedAt: st === 'approved' || st === 'rejected' ? Date.now() - 7200000 : null
      };
    });
  }

  const SEED_EMAIL = {
    r_dalbit: 'haneul@dalbitbakery.kr', r_haneul: 'doyun@haneulgarden.kr', r_hanbit: 'minseok@hanbittax.kr',
    r_moa: 'yujin@moastudio.kr', r_seoro: 'dain@seoro.kr'
  };
  const SEED_PHONE = {
    r_dalbit: '010-3321-8890', r_haneul: '010-7712-3345', r_hanbit: '010-5540-1123',
    r_moa: '010-2288-9014', r_seoro: '010-6633-1207'
  };

  function seedState() {
    const t = todayISO();
    const reqs = SEED.map((s, si) => {
      const items = buildItems(s.typeKey, s.done, s.allApproved);
      const req = {
        id: s.id, clientName: s.clientName, contact: s.contact, typeKey: s.typeKey,
        project: s.project, memo: s.memo, due: addDays(t, s.due),
        status: s.status, lang: 'ko',
        createdAt: Date.now() - s.createdDaysAgo * 86400000,
        completedAt: s.completedDaysAgo ? Date.now() - s.completedDaysAgo * 86400000 : null,
        items,
        reminder: {
          email: { on: true, to: SEED_EMAIL[s.id] || '', schedule: ['d3', 'd1', 'd0'] },
          kakao: { on: si !== 3, to: SEED_PHONE[s.id] || '', schedule: ['d1', 'd0'] },
          updatedAt: Date.now() - 86400000
        },
        reminderLogs: si === 2 ? [
          { at: Date.now() - 86400000 * 2, channel: 'email', stage: 'd0', status: 'sent' },
          { at: Date.now() - 86400000 * 2, channel: 'kakao', stage: 'd0', status: 'sent' }
        ] : []
      };
      req.token = demoToken(req);
      return req;
    });
    return {
      org: clone(ORG),
      reqs,
      logs: [
        { at: Date.now() - 3600000 * 5, reqId: 'r_haneul', text: { ko: '하늘정원 · 홈페이지 리뉴얼 요청 링크를 복사했습니다', en: 'Haneul Garden · copied the request link' } },
        { at: Date.now() - 3600000 * 26, reqId: 'r_dalbit', text: { ko: '달빛베이커리 · 로고 원본 제출 확인', en: 'Dalbit Bakery · approved the logo files' } },
        { at: Date.now() - 3600000 * 50, reqId: 'r_hanbit', text: { ko: '한빛세무회계 · 마감 후 자동 독촉(이메일·카톡) 발송', en: 'Hanbit Tax · sent automatic reminders (email + Kakao)' } }
      ],
      seededAt: Date.now()
    };
  }

  /* 데모 링크: 요청 내용을 링크 안에 담아 서버 없이도 열리게 */
  function demoToken(req) {
    const p = {
      v: 2, id: req.id, o: req.orgSnapshot || null,
      c: req.clientName, p: req.project, t: req.typeKey, d: req.due, l: req.lang || 'ko', m: req.memo,
      i: req.items.map(i => [i.cat, i.label.ko, i.label.en, i.desc.ko || '', i.desc.en || '', i.required ? 1 : 0, i.id])
    };
    return b64u(JSON.stringify(p));
  }
  function decodeToken(token) {
    try {
      const p = JSON.parse(unb64u(token));
      if (!p || !Array.isArray(p.i)) return null;
      return p;
    } catch (e) { return null; }
  }

  /* ============================================================
     DemoStore
     ============================================================ */
  class DemoStore {
    constructor() {
      this.mode = 'demo';
      this.state = null;
    }
    async init() {
      if (this.state) return;
      let raw = null;
      try { raw = localStorage.getItem(LS_STATE); } catch (e) { }
      if (raw) {
        try {
          const s = JSON.parse(raw);
          if (s && Array.isArray(s.reqs) && s.reqs.length) { this.state = s; this.migrate(); return; }
        } catch (e) { }
      }
      this.state = seedState();
      this.save();
    }
    migrate() {
      // v0.1 저장본이 있으면 그대로 쓰지 않고, v0.2 형태로 보정
      const s = this.state;
      if (!s.org) s.org = clone(ORG);
      if (!Array.isArray(s.logs)) s.logs = [];
      s.reqs.forEach(r => {
        if (!r.reminder) r.reminder = { email: { on: true, to: '', schedule: ['d3', 'd1', 'd0'] }, kakao: { on: false, to: '', schedule: ['d1', 'd0'] } };
        if (!r.reminderLogs) r.reminderLogs = [];
        (r.items || []).forEach(i => { if (!i.status) i.status = (i.done ? 'approved' : 'pending'); if (!i.files) i.files = []; });
        if (!r.token) r.token = demoToken(r);
      });
      this.save();
    }
    save() { try { localStorage.setItem(LS_STATE, JSON.stringify(this.state)); } catch (e) { console.warn('storage full', e); } }

    /* --- org / 설정 --- */
    async getOrg() { return this.state.org; }
    async saveOrg(patch) { Object.assign(this.state.org, patch); this.save(); return this.state.org; }
    async isAuthed() { return true; }
    async user() { return { email: this.state.org.email, demo: true }; }

    /* --- 요청 --- */
    async listRequests() {
      return this.state.reqs.map(r => this.decorate(r)).sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
    }
    decorate(r) {
      const c = clone(r);
      c.token = r.token || demoToken(r);
      c.orgSnapshot = this.state.org;
      return c;
    }
    async getRequest(id) {
      const r = this.state.reqs.find(x => x.id === id);
      return r ? this.decorate(r) : null;
    }
    async getByToken(token) {
      const p = decodeToken(token);
      if (!p) return null;
      const live = this.state.reqs.find(r => r.id === p.id);
      if (live) return { request: this.decorate(live), live: true };
      // 다른 기기에서 연 데모 링크 → 링크에 담긴 내용만으로 화면 구성
      return {
        live: false,
        request: {
          id: p.id, clientName: p.c, project: p.p, typeKey: p.t, due: p.d, memo: p.m,
          status: 'active', lang: p.l || 'ko', token,
          orgSnapshot: { name: { ko: '자료함', en: 'Jaryoham' }, owner: '', phone: '', ...(this.state.org || {}) },
          reminder: { email: { on: false, to: '', schedule: [] }, kakao: { on: false, to: '', schedule: [] } },
          items: p.i.map(arr => ({
            id: arr[6] || ('i_' + Math.random().toString(36).slice(2, 8)),
            cat: arr[0], label: { ko: arr[1], en: arr[2] }, desc: { ko: arr[3] || '', en: arr[4] || '' },
            required: !!arr[5], status: 'pending', files: [], note: ''
          }))
        }
      };
    }
    async createRequest(draft) {
      const items = draft.items.map((i, idx) => ({
        id: i.id || 'i_' + uid(6), cat: i.cat, label: i.label, desc: i.desc || { ko: '', en: '' },
        required: !!i.required, position: idx, status: 'pending', files: [], note: ''
      }));
      const r = {
        id: 'r_' + uid(7), clientName: draft.clientName.trim(), contact: (draft.contact || '').trim(),
        typeKey: draft.typeKey, project: draft.project.trim(), memo: (draft.memo || '').trim(),
        due: draft.due, status: 'active', lang: draft.lang || 'ko', createdAt: Date.now(), completedAt: null,
        items,
        reminder: draft.reminder || { email: { on: true, to: '', schedule: ['d3', 'd1', 'd0'] }, kakao: { on: false, to: '', schedule: [] } },
        reminderLogs: []
      };
      r.token = demoToken(r);
      this.state.reqs.unshift(r);
      this.log({ reqId: r.id, text: { ko: `${say(r.clientName)} · '${say(r.project)}' 요청을 만들었습니다`, en: `${say(r.clientName)} · created the request` } });
      this.save();
      return this.decorate(r);
    }
    async updateRequest(id, patch) {
      const r = this.state.reqs.find(x => x.id === id);
      if (!r) return null;
      Object.assign(r, patch);
      this.save();
      return this.decorate(r);
    }
    async setStatus(id, status) {
      const r = this.state.reqs.find(x => x.id === id);
      if (!r) return null;
      r.status = status;
      r.completedAt = status === 'completed' ? Date.now() : null;
      this.save();
      this.log({ reqId: id, text: status === 'completed'
        ? { ko: `${say(r.clientName)} · 요청을 완료 처리했습니다`, en: `${say(r.clientName)} · marked the request completed` }
        : { ko: `${say(r.clientName)} · 요청을 진행중으로 되돌렸습니다`, en: `${say(r.clientName)} · reopened the request` } });
      return this.decorate(r);
    }
    async deleteRequest(id) {
      this.state.reqs = this.state.reqs.filter(r => r.id !== id);
      this.save();
      return true;
    }
    async setItemStatus(reqId, itemId, status, note) {
      const r = this.state.reqs.find(x => x.id === reqId);
      const it = r && r.items.find(i => i.id === itemId);
      if (!it) return null;
      it.status = status;
      it.note = status === 'rejected' ? (note || '') : '';
      it.reviewedAt = (status === 'approved' || status === 'rejected') ? Date.now() : null;
      if (status === 'approved') this.log({ reqId, text: { ko: `${say(r.clientName)} · ${it.label.ko} 확인완료`, en: `${say(r.clientName)} · approved ${it.label.en}` } });
      if (status === 'rejected') this.log({ reqId, text: { ko: `${say(r.clientName)} · ${it.label.ko} 반려 (재요청)`, en: `${say(r.clientName)} · rejected ${it.label.en}` } });
      this.save();
      return this.decorate(r);
    }
    async saveReminder(reqId, reminder) {
      const r = this.state.reqs.find(x => x.id === reqId);
      if (!r) return null;
      r.reminder = JSON.parse(JSON.stringify(reminder));
      r.reminder.updatedAt = Date.now();
      this.save();
      return this.decorate(r);
    }
    async addReminderLog(reqId, entry) {
      const r = this.state.reqs.find(x => x.id === reqId);
      if (!r) return null;
      r.reminderLogs = r.reminderLogs || [];
      r.reminderLogs.unshift({ at: Date.now(), ...entry });
      this.save();
      return this.decorate(r);
    }

    /* --- 파일 --- */
    async addSubmission(reqId, itemId, file, onProgress) {
      const r = this.state.reqs.find(x => x.id === reqId);
      const it = r && r.items.find(i => i.id === itemId);
      if (!it) throw new Error('item-not-found');
      const fileId = 'f_' + uid(8);
      const key = `demo:${fileId}`;
      await chunkedRead(file.blob, onProgress);
      await idbPut(key, file.blob);
      const rec = { id: fileId, name: file.name, size: file.size, type: file.type || 'application/octet-stream', key };
      it.files = it.files || [];
      it.files.push(rec);
      if (it.status !== 'approved') it.status = 'submitted';
      it.note = '';
      r.status = 'active';
      this.log({ reqId, text: { ko: `${say(r.clientName)} · ${it.label.ko} 파일 ${file.name} 제출`, en: `${say(r.clientName)} · file uploaded for ${it.label.en}` } });
      this.save();
      return this.decorate(r);
    }
    async removeSubmission(reqId, itemId, fileId) {
      const r = this.state.reqs.find(x => x.id === reqId);
      const it = r && r.items.find(i => i.id === itemId);
      if (!it) return null;
      it.files = (it.files || []).filter(f => f.id !== fileId);
      if (!it.files.length && it.status === 'submitted') it.status = 'pending';
      this.save();
      return this.decorate(r);
    }
    async getFileBytes(rec) {
      if (rec.key) {
        const blob = await idbGet(rec.key);
        if (blob) return new Uint8Array(await blob.arrayBuffer());
      }
      const txt = [
        '[자료함 데모 파일]', '',
        `파일명: ${rec.name}`, `크기: ${rec.size} bytes`, '',
        '이 파일은 데모 데이터입니다. 실제 업로드된 파일은 이 자리에 원본이 들어갑니다.', ''
      ].join('\r\n');
      return new TextEncoder().encode(txt);
    }
    async collectFiles(reqId) {
      const r = this.state.reqs.find(x => x.id === reqId);
      if (!r) return [];
      const out = [];
      r.items.forEach((it, idx) => {
        (it.files || []).forEach((f, n) => {
          out.push({
            name: `${String(idx + 1).padStart(2, '0')}-${n + 1}_${safe(it.label.ko)}_${safe(f.name)}`,
            bytes: null, rec: f
          });
        });
      });
      for (const o of out) o.bytes = await this.getFileBytes(o.rec);
      return out;
    }

    /* --- 로그 --- */
    log(entry) {
      this.state.logs.unshift({ at: Date.now(), ...entry });
      this.state.logs = this.state.logs.slice(0, 60);
      this.save();
    }
    async activity(reqId, limit = 8) {
      return this.state.logs.filter(l => !reqId || l.reqId === reqId).slice(0, limit);
    }

    async reset() {
      try { localStorage.removeItem(LS_STATE); } catch (e) { }
      await idbClear();
      this.state = seedState();
      this.save();
      return true;
    }

    /* --- 클라이언트(제출자) 화면 --- */
    async clientLoad(token) {
      return this.getByToken(token);
    }
    async clientUpload(token, itemId, file, onProgress) {
      const p = decodeToken(token); if (!p) throw new Error('bad-token');
      const live = this.state.reqs.find(r => r.id === p.id);
      if (live) {
        const req = await this.addSubmission(p.id, itemId, file, onProgress);
        return { request: req, live: true };
      }
      // 다른 기기에서 연 데모 링크: 로컬 보관
      const local = this.clientLocal(token);
      const fileId = 'f_' + uid(8);
      await chunkedRead(file.blob, onProgress);
      await idbPut(`local:${token.slice(-16)}:${fileId}`, file.blob);
      local.items[itemId] = local.items[itemId] || { files: [], status: 'pending' };
      local.items[itemId].files.push({ id: fileId, name: file.name, size: file.size, type: file.type, key: `local:${token.slice(-16)}:${fileId}` });
      local.items[itemId].status = 'submitted';
      this.saveClientLocal(token, local);
      return { request: null, live: false, local };
    }
    async clientMarkDone(token, itemId, done) {
      const p = decodeToken(token); if (!p) return { request: null, live: false };
      const live = this.state.reqs.find(r => r.id === p.id);
      if (live) {
        const it = live.items.find(i => i.id === itemId);
        if (it) {
          it.status = done ? 'submitted' : ((it.files || []).length ? 'submitted' : 'pending');
          it.markedOnly = !!done && !(it.files || []).length;
          this.save();
        }
        return { request: this.decorate(live), live: true };
      }
      const local = this.clientLocal(token);
      local.items[itemId] = local.items[itemId] || { files: [], status: 'pending' };
      local.items[itemId].done = !!done;
      if (!(local.items[itemId].files || []).length) local.items[itemId].status = done ? 'submitted' : 'pending';
      this.saveClientLocal(token, local);
      return { request: null, live: false, local };
    }
    async clientRemove(token, itemId, fileId) {
      const p = decodeToken(token); if (!p) return;
      const live = this.state.reqs.find(r => r.id === p.id);
      if (live) return { request: await this.removeSubmission(p.id, itemId, fileId), live: true };
      const local = this.clientLocal(token);
      const it = local.items[itemId];
      if (it) {
        it.files = it.files.filter(f => f.id !== fileId);
        if (!it.files.length) it.status = 'pending';
        this.saveClientLocal(token, local);
      }
      return { request: null, live: false, local };
    }
    async clientFinish(token) {
      const p = decodeToken(token); if (!p) return { request: null, live: false };
      const live = this.state.reqs.find(r => r.id === p.id);
      if (live) {
        live.status = 'active';
        this.log({ reqId: p.id, text: { ko: `${say(live.clientName)} · 클라이언트가 자료를 제출했습니다`, en: `${say(live.clientName)} · the client submitted documents` } });
        this.save();
        return { request: this.decorate(live), live: true };
      }
      const local = this.clientLocal(token);
      local.submittedAt = Date.now();
      this.saveClientLocal(token, local);
      return { request: null, live: false, local };
    }
    clientKey(token) { return 'jaryoham.client.' + token.slice(-24); }
    clientLocal(token) {
      try { return JSON.parse(localStorage.getItem(this.clientKey(token)) || '{"items":{}}'); }
      catch (e) { return { items: {} }; }
    }
    saveClientLocal(token, v) {
      try { localStorage.setItem(this.clientKey(token), JSON.stringify(v)); } catch (e) { }
    }
    async clientFiles(token) {
      // 제출자가 올린 파일을 ZIP으로 묶기 위한 수집
      const p = decodeToken(token); if (!p) return [];
      const live = this.state.reqs.find(r => r.id === p.id);
      if (live) return this.collectFiles(p.id);
      const local = this.clientLocal(token);
      const out = [];
      for (const [itemId, v] of Object.entries(local.items || {})) {
        for (const f of v.files || []) {
          const blob = f.key ? await idbGet(f.key) : null;
          out.push({ name: safe(f.name), bytes: blob ? new Uint8Array(await blob.arrayBuffer()) : new TextEncoder().encode('(데모) ' + f.name) });
        }
      }
      return out;
    }
  }

  /* ============================================================
     CloudStore (Supabase)
     ============================================================ */
  class CloudStore {
    constructor(cfg) {
      this.mode = 'cloud';
      this.cfg = cfg;
      this.session = null;
      this.org = null;
    }
    /* --- HTTP --- */
    headers(extra) {
      const h = Object.assign({
        'apikey': this.cfg.key,
        'Content-Type': 'application/json'
      }, extra || {});
      if (this.session && this.session.access_token) h['Authorization'] = 'Bearer ' + this.session.access_token;
      else h['Authorization'] = 'Bearer ' + this.cfg.key;
      return h;
    }
    async rest(path, opts = {}) {
      const res = await fetch(this.cfg.url + path, {
        method: opts.method || 'GET',
        headers: this.headers(opts.headers),
        body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined
      });
      const text = await res.text();
      let data = null;
      try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
      if (!res.ok) {
        const msg = (data && (data.message || data.error_description || data.msg)) || res.statusText || ('HTTP ' + res.status);
        const err = new Error(msg); err.status = res.status; err.data = data; throw err;
      }
      return data;
    }
    async init() {
      this.restoreSession();
      if (this.session) {
        try { await this.refreshIfNeeded(); } catch (e) { this.session = null; }
      }
    }
    async isAuthed() { return !!(this.session && this.session.access_token); }
    async user() {
      if (!this.session) return null;
      if (!this.session.email) {
        try { const u = await this.rest('/auth/v1/user'); this.session.email = u.email; this.session.id = u.id; this.persist(); } catch (e) { }
      }
      return { email: this.session.email, id: this.session.id };
    }
    restoreSession() {
      try {
        const s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
        if (s && s.access_token) this.session = s;
      } catch (e) { }
      // 매직링크 해시 토큰 처리
      const h = location.hash || '';
      if (h.includes('access_token=')) {
        const q = new URLSearchParams(h.replace(/^#/, ''));
        const at = q.get('access_token'), rt = q.get('refresh_token');
        if (at) {
          this.session = { access_token: at, refresh_token: rt, expiresAt: Date.now() + Number(q.get('expires_in') || 3600) * 1000 };
          this.persist();
          history.replaceState(null, '', location.pathname + location.search);
        }
      }
    }
    persist() { try { localStorage.setItem(SESSION_KEY, JSON.stringify(this.session)); } catch (e) { } }
    clearSession() { this.session = null; try { localStorage.removeItem(SESSION_KEY); } catch (e) { } }
    async refreshIfNeeded() {
      if (!this.session) return;
      if (this.session.expiresAt && this.session.expiresAt - 60000 > Date.now()) return;
      if (!this.session.refresh_token) return;
      const res = await fetch(this.cfg.url + '/auth/v1/token?grant_type=refresh_token', {
        method: 'POST', headers: { apikey: this.cfg.key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: this.session.refresh_token })
      });
      if (!res.ok) { this.clearSession(); return; }
      const d = await res.json();
      this.session = { access_token: d.access_token, refresh_token: d.refresh_token, expiresAt: Date.now() + (d.expires_in || 3600) * 1000, email: this.session.email, id: this.session.id };
      this.persist();
    }
    async signInWithOtp(email) {
      await this.rest('/auth/v1/otp', { method: 'POST', body: { email, create_user: true } });
      return true;
    }
    async verifyOtp(email, token) {
      const d = await this.rest('/auth/v1/verify', { method: 'POST', body: { type: 'email', email, token } });
      if (!d || !d.access_token) throw new Error('no-session');
      this.session = { access_token: d.access_token, refresh_token: d.refresh_token, expiresAt: Date.now() + (d.expires_in || 3600) * 1000, email: (d.user || {}).email || email, id: (d.user || {}).id };
      this.persist();
      return true;
    }
    async signOut() {
      try { await this.rest('/auth/v1/logout', { method: 'POST' }); } catch (e) { }
      this.clearSession();
    }
    async testConnection() {
      const res = await fetch(this.cfg.url + '/auth/v1/health', { headers: { apikey: this.cfg.key } });
      if (!res.ok && res.status !== 401) throw new Error('HTTP ' + res.status);
      // 테이블 접근도 확인
      await this.rest('/rest/v1/requests?select=id&limit=1');
      return true;
    }

    /* --- org --- */
    async getOrg() {
      if (this.org) return this.org;
      try {
        const rows = await this.rest('/rest/v1/profiles?select=*&limit=1');
        this.org = rows && rows[0] ? {
          name: rows[0].org_name || rows[0].email || '', owner: rows[0].name || '',
          phone: rows[0].org_phone || '', email: rows[0].email || '', plan: rows[0].plan || 'free'
        } : { name: '', owner: '', phone: '', email: '', plan: 'free' };
      } catch (e) {
        this.org = { name: '', owner: '', phone: '', email: '', plan: 'free' };
      }
      return this.org;
    }
    async saveOrg(patch) {
      const u = await this.user();
      await this.rest('/rest/v1/profiles?on_conflict=id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
        body: [{ id: (u && u.id) || undefined, email: (u && u.email) || patch.email || '', name: patch.owner || '', org_name: patch.name || '', org_phone: patch.phone || '', plan: patch.plan || 'free' }]
      });
      this.org = Object.assign(await this.getOrg(), patch);
      return this.org;
    }

    /* --- 매핑 --- */
    mapRequest(row) {
      const items = (row.request_items || []).slice().sort((a, b) => (a.position || 0) - (b.position || 0)).map(it => ({
        id: it.id, cat: it.category,
        label: { ko: it.label_ko || '', en: it.label_en || '' },
        desc: { ko: it.desc_ko || '', en: it.desc_en || '' },
        required: !!it.required, status: it.status || 'pending', note: it.review_note || '',
        reviewedAt: it.reviewed_at ? new Date(it.reviewed_at).getTime() : null,
        files: (row.submissions || []).filter(s => s.item_id === it.id).map(s => ({
          id: s.id, name: s.file_name, size: Number(s.file_size || 0), type: s.mime_type, path: s.storage_path
        }))
      }));
      return {
        id: row.id, token: row.access_token, clientName: row.client_name, contact: row.client_contact || '',
        typeKey: row.type_key, project: row.project_title, memo: row.memo || '',
        due: row.due_date, status: row.status === 'completed' ? 'completed' : 'active',
        lang: row.lang || 'ko', createdAt: new Date(row.created_at).getTime(),
        completedAt: row.completed_at ? new Date(row.completed_at).getTime() : null,
        reminder: row.reminder || { email: { on: false, to: '', schedule: [] }, kakao: { on: false, to: '', schedule: [] } },
        reminderLogs: (row.reminder_logs || []).map(l => ({ at: new Date(l.created_at).getTime(), channel: l.channel, stage: l.stage, status: l.status })),
        items
      };
    }
    async listRequests() {
      const rows = await this.rest('/rest/v1/requests?select=*,request_items(*),submissions(*),reminder_logs(*)&order=due_date.asc');
      return (rows || []).map(r => this.mapRequest(r));
    }
    async getRequest(id) {
      const rows = await this.rest(`/rest/v1/requests?select=*,request_items(*),submissions(*),reminder_logs(*)&id=eq.${encodeURIComponent(id)}`);
      return rows && rows[0] ? this.mapRequest(rows[0]) : null;
    }
    async getByToken(token) {
      const data = await this.rest('/rest/v1/rpc/client_request', { method: 'POST', body: { p_token: token } });
      if (!data || !data.request) return null;
      const row = data.request;
      return { request: this.mapRequest({ ...row, submissions: data.submissions || [] }), live: true };
    }
    async createRequest(draft) {
      const u = await this.user();
      if (!u) throw new Error('auth-required');
      const rows = await this.rest('/rest/v1/requests', {
        method: 'POST', headers: { Prefer: 'return=representation' },
        body: [{
          owner_id: u.id, client_name: draft.clientName.trim(), client_contact: (draft.contact || '').trim(),
          project_title: draft.project.trim(), type_key: draft.typeKey, memo: (draft.memo || '').trim(),
          due_date: draft.due, lang: draft.lang || 'ko', status: 'active',
          reminder: draft.reminder || { email: { on: true, to: '', schedule: ['d3', 'd1', 'd0'] }, kakao: { on: false, to: '', schedule: [] } }
        }]
      });
      const req = rows[0];
      const items = draft.items.map((i, idx) => ({
        request_id: req.id, category: i.cat, label_ko: i.label.ko, label_en: i.label.en,
        desc_ko: (i.desc || {}).ko || '', desc_en: (i.desc || {}).en || '',
        required: !!i.required, position: idx, status: 'pending'
      }));
      await this.rest('/rest/v1/request_items', { method: 'POST', body: items });
      return this.getRequest(req.id);
    }
    async updateRequest(id, patch) {
      const body = {};
      if (patch.status) body.status = patch.status;
      if (patch.status === 'completed') body.completed_at = new Date().toISOString();
      if (patch.status === 'active') body.completed_at = null;
      if (patch.reminder) body.reminder = patch.reminder;
      await this.rest(`/rest/v1/requests?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body });
      return this.getRequest(id);
    }
    async setStatus(id, status) { return this.updateRequest(id, { status }); }
    async deleteRequest(id) {
      await this.rest(`/rest/v1/requests?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
      return true;
    }
    async setItemStatus(reqId, itemId, status, note) {
      await this.rest(`/rest/v1/request_items?id=eq.${encodeURIComponent(itemId)}`, {
        method: 'PATCH', headers: { Prefer: 'return=minimal' },
        body: { status, review_note: status === 'rejected' ? (note || '') : null, reviewed_at: new Date().toISOString() }
      });
      return this.getRequest(reqId);
    }
    async saveReminder(reqId, reminder) {
      await this.rest(`/rest/v1/requests?id=eq.${encodeURIComponent(reqId)}`, {
        method: 'PATCH', headers: { Prefer: 'return=minimal' },
        body: { reminder: { ...reminder, updatedAt: new Date().toISOString() } }
      });
      return this.getRequest(reqId);
    }
    async addReminderLog(reqId, entry) {
      await this.rest('/rest/v1/reminder_logs', {
        method: 'POST', headers: { Prefer: 'return=minimal' },
        body: [{ request_id: reqId, channel: entry.channel, stage: entry.stage, status: entry.status || 'simulated', sent_on: todayISO() }]
      });
      return this.getRequest(reqId);
    }
    async activity(reqId, limit = 8) {
      // 서버 모드에서는 reminder_logs + 제출 시각으로 활동을 구성
      const r = await this.getRequest(reqId);
      if (!r) return [];
      const out = [];
      (r.reminderLogs || []).forEach(l => out.push({ at: l.at, text: { ko: `${l.channel === 'email' ? '이메일' : '카톡'} 독촉 ${l.stage} 발송`, en: `${l.channel === 'email' ? 'Email' : 'Kakao'} reminder ${l.stage} sent` } }));
      (r.items || []).forEach(i => (i.files || []).forEach(f => out.push({ at: r.createdAt, text: { ko: `${i.label.ko} 제출`, en: `${i.label.en} submitted` } })));
      return out.sort((a, b) => b.at - a.at).slice(0, limit);
    }

    /* --- 파일 --- */
    async upload(reqId, itemId, file, onProgress) {
      const safeName = safe(file.name);
      const path = `${reqId}/submissions/${itemId}/${Date.now()}-${safeName}`;
      await xhrUpload(`${this.cfg.url}/storage/v1/object/${BUCKET}/${encodePath(path)}`, this.headers({ 'Content-Type': file.type || 'application/octet-stream', 'x-upsert': 'false' }), file.blob, onProgress);
      await this.rest('/rest/v1/submissions', {
        method: 'POST', headers: { Prefer: 'return=minimal' },
        body: [{ request_id: reqId, item_id: itemId, file_name: file.name, file_size: file.size, mime_type: file.type || null, storage_path: path }]
      });
      await this.rest(`/rest/v1/request_items?id=eq.${encodeURIComponent(itemId)}`, {
        method: 'PATCH', headers: { Prefer: 'return=minimal' },
        body: { status: 'submitted', review_note: null }
      });
      return true;
    }
    async addSubmission(reqId, itemId, file, onProgress) {
      await this.upload(reqId, itemId, file, onProgress);
      return this.getRequest(reqId);
    }
    async removeSubmission(reqId, itemId, fileId) {
      const rows = await this.rest(`/rest/v1/submissions?select=*&id=eq.${encodeURIComponent(fileId)}`);
      const s = rows && rows[0];
      if (s) {
        try { await this.rest(`/storage/v1/object/${BUCKET}/${encodePath(s.storage_path)}`, { method: 'DELETE' }); } catch (e) { }
        await this.rest(`/rest/v1/submissions?id=eq.${encodeURIComponent(fileId)}`, { method: 'DELETE' });
      }
      return this.getRequest(reqId);
    }
    async signedUrl(path) {
      const d = await this.rest(`/storage/v1/object/sign/${BUCKET}/${encodePath(path)}`, { method: 'POST', body: { expiresIn: 600 } });
      if (!d || !d.signedURL) throw new Error('sign-failed');
      return this.cfg.url + '/storage/v1' + d.signedURL;
    }
    async getFileBytes(rec) {
      const url = await this.signedUrl(rec.path);
      const res = await fetch(url);
      if (!res.ok) throw new Error('download-failed');
      return new Uint8Array(await res.arrayBuffer());
    }
    async collectFiles(reqId) {
      const r = await this.getRequest(reqId);
      if (!r) return [];
      const out = [];
      for (let idx = 0; idx < r.items.length; idx++) {
        const it = r.items[idx];
        for (let n = 0; n < (it.files || []).length; n++) {
          const f = it.files[n];
          let bytes = null;
          try { bytes = await this.getFileBytes(f); } catch (e) { bytes = new TextEncoder().encode(`(다운로드 실패) ${f.name}`); }
          out.push({ name: `${String(idx + 1).padStart(2, '0')}-${n + 1}_${safe(it.label.ko)}_${safe(f.name)}`, bytes });
        }
      }
      return out;
    }

    /* --- 클라이언트 --- */
    async clientLoad(token) { return this.getByToken(token); }
    async clientUpload(token, itemId, file, onProgress) {
      const d = await this.rest('/rest/v1/rpc/client_request', { method: 'POST', body: { p_token: token } });
      if (!d || !d.request) throw new Error('bad-token');
      const reqId = d.request.id;
      const path = `${reqId}/incoming/${itemId}/${Date.now()}-${safe(file.name)}`;
      await xhrUpload(`${this.cfg.url}/storage/v1/object/${BUCKET}/${encodePath(path)}`, {
        apikey: this.cfg.key, Authorization: 'Bearer ' + this.cfg.key,
        'Content-Type': file.type || 'application/octet-stream', 'x-upsert': 'false'
      }, file.blob, onProgress);
      await this.rest('/rest/v1/rpc/client_submit', {
        method: 'POST', body: { p_token: token, p_item_id: itemId, p_file_name: file.name, p_file_size: file.size, p_mime: file.type || null, p_storage_path: path }
      });
      return { request: null, live: true };
    }
    async clientMarkDone(token, itemId, done) {
      await this.rest('/rest/v1/rpc/client_mark_done', { method: 'POST', body: { p_token: token, p_item_id: itemId, p_done: !!done } });
      return { request: null, live: true };
    }
    async clientRemove() { return { request: null, live: true }; }
    async clientFinish() { return { request: null, live: true }; }
    async clientFiles() { return []; }
  }

  /* ---------------- 파일 업로드 (진행률) ---------------- */
  function chunkedRead(blob, onProgress) {
    return new Promise(async (resolve) => {
      if (!onProgress) return resolve();
      const total = blob.size || 1;
      let sent = 0;
      const step = Math.max(64 * 1024, Math.round(total / 12));
      while (sent < total) {
        sent = Math.min(total, sent + step);
        onProgress(Math.min(99, Math.round(sent / total * 100)));
        await sleep(60);
      }
      onProgress(100);
      resolve();
    });
  }
  function xhrUpload(url, headers, blob, onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', url, true);
      Object.entries(headers || {}).forEach(([k, v]) => { try { xhr.setRequestHeader(k, v); } catch (e) { } });
      xhr.upload.onprogress = e => { if (e.lengthComputable && onProgress) onProgress(Math.round(e.loaded / e.total * 100)); };
      xhr.onload = () => (xhr.status >= 200 && xhr.status < 300) ? resolve(true) : reject(new Error('upload-failed ' + xhr.status));
      xhr.onerror = () => reject(new Error('upload-network'));
      xhr.send(blob);
    });
  }
  const safe = s => String(s || '').replace(/[\\/:*?"<>|]/g, '_').slice(0, 120);
  const encodePath = p => String(p).split('/').map(encodeURIComponent).join('/');

  /* ---------------- 파사드 ---------------- */
  const JL = {
    BUCKET, MAX_FILE, readConfig, saveConfig, clearConfig, decodeToken, demoToken, ORG,
    DemoStore, CloudStore,
    mode: 'demo',
    api: null,
    async boot() {
      const cfg = readConfig();
      if (cfg.ok) {
        this.mode = 'cloud';
        this.api = new CloudStore(cfg);
        try { await this.api.init(); }
        catch (e) { this.mode = 'demo'; this.api = new DemoStore(); await this.api.init(); }
      } else {
        this.mode = 'demo';
        this.api = new DemoStore();
      }
      if (this.mode === 'demo') await this.api.init();
      return this;
    },
    async switchTo(cfg) {
      if (cfg && cfg.ok) {
        this.mode = 'cloud';
        this.api = new CloudStore(cfg);
        await this.api.init();
      } else {
        this.mode = 'demo';
        this.api = new DemoStore();
        await this.api.init();
      }
      return this;
    }
  };

  g.JHStore = JL;
})(window);
