'use strict';
/* ============================================================
   자료함 (Jaryoham) v0.2 — i18n (한국어 / English)
   - 모든 UI 문자열, 상태 배지, 업종 템플릿 59개 항목의 한/영 문구
   - 언어 결정 순서: URL ?lang= > localStorage > 브라우저 언어 > ko
   ============================================================ */
(function (g) {
  const LS_LANG = 'jaryoham.lang';
  const SUPPORTED = ['ko', 'en'];

  /* ---------------- 사전 ---------------- */
  const KO = {
    meta: {
      title: '자료함 — 고객 자료, 링크 하나로',
      desc: '1인 에이전시·프리랜서를 위한 고객 자료 수집 도구. 필요한 서류만 골라 링크로 요청하고, 미제출 항목은 이메일·카톡으로 자동 독촉합니다. 클라이언트는 로그인 없이 파일을 올립니다.'
    },
    brand: { name: '자료함', sub: '고객 자료 수집 도구' },
    nav: { dashboard: '대시보드', new: '새 요청', settings: '설정' },
    mode: { demo: '데모 모드', cloud: 'Supabase 연결됨' },

    common: {
      save: '저장', saved: '저장했습니다', cancel: '취소', close: '닫기', delete: '삭제',
      copy: '복사', copyLink: '링크 복사', open: '상세 보기', back: '대시보드',
      add: '추가', remove: '제거', download: '다운로드', downloadZip: 'ZIP 다운로드',
      required: '필수', optional: '선택', all: '전체', yes: '예', no: '아니오',
      none: '없음', today: '오늘', day: '일', count: '개', items: '개 항목',
      loading: '불러오는 중…', retry: '다시 시도', edit: '수정', preview: '미리보기',
      copyDone: '복사했습니다', notFound: '요청을 찾을 수 없습니다',
      goDashboard: '대시보드로', files: '파일', size: '용량', date: '날짜', status: '상태'
    },

    lang: { ko: '한국어', en: 'English', switch: '언어' },

    dash: {
      title: '대시보드',
      sub: '진행 중인 자료 요청 {n}건 · 마감 임박 {soon}건',
      statActive: '진행 중인 요청', statAvg: '평균 제출률', statDue: '마감 임박·지연', statFiles: '받은 파일',
      unitCount: '건', unitPct: '%',
      filterAll: '전체', filterActive: '진행중', filterDue: '마감임박', filterDone: '완료',
      listTitle: '요청 목록',
      listSort: '최근 마감 순',
      emptyTitle: '아직 요청이 없습니다',
      emptyBody: '필요한 서류만 골라 첫 자료 요청을 만들어 보세요. 링크를 보내면 클라이언트는 로그인 없이 파일을 올립니다.',
      emptyCta: '첫 요청 만들기',
      emptyFilter: '조건에 맞는 요청이 없습니다.',
      newCta: '새 요청',
      demoTitle: '데모 모드로 실행 중입니다',
      demoBody: 'Supabase 주소와 anon 키를 넣으면 실제 서버(파일 보관·자동 독촉)로 전환됩니다. 지금은 모든 데이터가 이 브라우저에만 저장됩니다.',
      demoCta: 'Supabase 연결하기',
      filesLine: '파일 {n}개',
      dueLine: '마감 {date}',
      submittedLine: '{done}/{total} 제출',
      progressAria: '제출률 {p}%'
    },

    reminderBadge: {
      both: '이메일·카톡 자동독촉 ON',
      email: '이메일 자동독촉 ON',
      kakao: '카톡 자동독촉 ON',
      off: '자동독촉 OFF',
      titleBoth: '이메일과 카카오톡 알림톡으로 미제출 항목을 자동 독촉합니다',
      titleOne: '설정한 채널로 미제출 항목을 자동 독촉합니다',
      titleOff: '자동 독촉이 꺼져 있어 직접 안내해야 합니다'
    },

    status: {
      active: '진행중', completed: '완료', archived: '보관',
      pending: '미제출', submitted: '제출됨', approved: '확인완료', rejected: '반려(재요청)',
      pendingShort: '미제출', submittedShort: '제출', approvedShort: '확인', rejectedShort: '반려',
      dueSoon: '마감임박', overdue: '지연'
    },

    dday: { today: 'D-day', day: 'D-{n}', after: 'D+{n}', done: '완료' },

    detail: {
      itemsTitle: '제출 현황',
      itemsHint: '클라이언트가 올린 파일을 확인하고 승인하거나 반려하세요.',
      approve: '확인완료', reject: '반려', approvedToast: '확인완료로 표시했습니다',
      revert: '되돌리기', markReceived: '받음',
      approvedLabel: '확인완료',
      rejectTitle: '반려 사유를 적어 주세요',
      rejectHint: '클라이언트 화면에 그대로 표시됩니다. 무엇을 다시 받아야 하는지 구체적으로 적어 주세요.',
      rejectPlaceholder: '예: 2026년 3월분까지 포함된 내역서가 필요합니다.',
      rejectSubmit: '반려하고 재요청',
      rejectedNote: '반려 사유',
      rejectNeedNote: '반려 사유를 입력해 주세요',
      rejectDone: '반려했습니다. 클라이언트가 다시 올릴 수 있습니다.',
      emptyFiles: '아직 받은 파일이 없습니다',
      zip: '제출 파일 ZIP',
      zipHint: '{n}개 파일을 항목별 폴더 이름으로 묶어 내려받습니다',
      zipEmpty: '내려받을 파일이 없습니다',
      reviewAll: '제출된 항목 모두 확인완료',
      copyLink: '클라이언트 링크 복사',
      openClient: '클라이언트 화면 열기',
      printReq: '요청서 인쇄',
      printStatus: '현황 인쇄',
      complete: '요청 완료 처리',
      reopen: '진행중으로 되돌리기',
      completedToast: '완료로 표시했습니다. 30일 뒤 파일이 자동 정리됩니다.',
      reopenedToast: '진행중으로 되돌렸습니다',
      notFoundBody: '주소가 잘못되었거나 삭제된 요청입니다.',
      reminderLog: '독촉 발송 기록',
      reminderLogEmpty: '아직 보낸 독촉이 없습니다',
      activity: '활동 기록',
      activityEmpty: '기록이 없습니다',
      retention: '보관 정책: {days}일 뒤 자동 정리',
      fileFail: '파일을 내려받지 못했습니다',
      reviewNote: '메모'
    },

    reminder: {
      title: '자동 독촉',
      hint: '미제출 항목이 있을 때만 발송됩니다.',
      email: '이메일', kakao: '카카오톡 알림톡',
      emailDesc: 'Resend로 발송 · 하루 1회',
      kakaoDesc: '비즈니스 채널 알림톡 · 승인 템플릿',
      schedule: '발송 일정',
      d3: 'D-3', d3Desc: '마감 3일 전',
      d1: 'D-1', d1Desc: '마감 하루 전',
      d0: 'D-0', d0Desc: '마감일 당일',
      dp1: 'D+1', dp1Desc: '마감 다음 날',
      to: '받는 사람',
      emailTo: '이메일 주소', kakaoTo: '휴대폰 번호',
      emailPh: 'client@company.com', kakaoPh: '010-0000-0000',
      preview: '미리보기', previewEmail: '이메일', previewKakao: '카톡',
      previewNote: '실제 발송 문구는 언어·미제출 항목에 따라 자동으로 채워집니다.',
      save: '독촉 설정 저장', saved: '독촉 설정을 저장했습니다',
      needTarget: '켜 둔 채널의 받는 사람을 입력해 주세요',
      needSchedule: '발송 일정을 하나 이상 선택해 주세요',
      needChannel: '먼저 이메일이나 카톡 중 하나를 켜 주세요',
      testSend: '테스트 발송(시뮬레이션)',
      testSent: '테스트 발송을 기록했습니다. 실제 발송은 서버(Edge Function)에서 이뤄집니다.',
      on: 'ON', off: 'OFF',
      nextRun: '다음 발송: {date}',
      noNextRun: '예정된 발송이 없습니다',
      subject: '[{org}] {client} · {project} 자료 요청',
      kakaoHeader: '자료 요청 안내',
      kakaoBtn: '자료 올리기'
    },

    client: {
      requestFor: '{client} · 자료 요청',
      dueChip: '마감 {date} {dday}',
      requiredChip: '필수 {n}개',
      intro: '파일을 올려주시고, 이미 보내드린 항목은 ‘완료’를 체크해 주세요. 앱 설치나 로그인은 필요 없습니다.',
      upload: '파일 선택', camera: '사진 찍기', drop: '여기로 파일을 끌어다 놓으세요',
      dropShort: '끌어다 놓기', maxSize: '파일당 최대 {size}',
      uploading: '업로드 중 {p}%', uploaded: '저장됨', removeFile: '파일 제거',
      markDone: '완료', markSent: '이미 보냈어요',
      tooBig: '파일당 최대 {size}까지 올릴 수 있습니다',
      uploadFail: '업로드하지 못했습니다. 다시 시도해 주세요.',
      uploadedToast: '{name} 파일을 올렸습니다', savedLocal: '이 브라우저에 저장되어 새로고침해도 유지됩니다',
      savedCloud: '서버에 안전하게 저장되었습니다',
      rejected: '다시 요청드린 항목입니다', rejectedNote: '담당자 메모',
      submit: '자료 제출하기', submitting: '제출 중…',
      missing: '필수 {n}개가 남았습니다: {names}',
      progress: '완료 {done}/{total}',
      progressAllRequired: '필수 항목 모두 완료',
      progressLeft: '필수 {n}개 남음',
      badge: '자료함(Jaryoham)으로 3분 만에 서류 요청하기',
      poweredBy: 'powered by 자료함',
      contact: '문의 {phone}',
      contactFallback: '담당자에게 문의',
      doneTitle: '제출이 완료되었습니다',
      doneBody: '{org} 담당자에게 전달되었습니다. 추가로 보낼 파일이 있으면 아래에서 이어서 올릴 수 있습니다.',
      doneCloud: '파일은 비공개 저장소에 보관되며, 담당자만 열람할 수 있습니다.',
      doneLocal: '데모 모드라 이 브라우저의 자료함에 저장되었습니다.',
      doneAgain: '추가 파일 올리기',
      zipForMe: '내가 올린 파일 ZIP으로 받기',
      invalidTitle: '요청을 열 수 없습니다',
      invalidBody: '링크가 잘렸거나 오래된 주소입니다. 담당자에게 새 링크를 요청해 주세요.',
      localOnly: '데모 링크는 만든 브라우저에서만 담당자와 연결됩니다. 다른 기기에서는 제출 내용이 이 기기에만 저장됩니다.',
      summaryTitle: '제출 요약',
      manualSubmit: '제출 요약 복사'
    },

    create: {
      title: '새 자료 요청',
      sub: '클라이언트에게 보낼 요청서를 만듭니다',
      client: '클라이언트', clientPh: '예: 달빛베이커리',
      contact: '담당자·연락처', contactPh: '예: 김하늘 실장 · 010-0000-0000',
      type: '프로젝트 유형', typeHint: '항목 자동 구성',
      project: '프로젝트명', projectPh: '예: 브랜딩 리뉴얼 (로고·패키지)',
      due: '마감일', itemsCount: '요청 항목',
      memo: '안내 문구', memoHint: '클라이언트 화면 상단에 표시',
      memoDefault: '진행을 위해 아래 자료를 부탁드립니다. 링크에서 파일을 올려주시면 바로 확인하겠습니다.',
      checklist: '요청할 자료', checklistHint: '체크를 풀면 요청에서 빠집니다',
      addItemPh: '항목 직접 추가 (예: 통장 사본)',
      customCat: '직접 추가',
      submit: '요청 링크 만들기',
      needClient: '클라이언트 이름을 입력해 주세요',
      needProject: '프로젝트명을 입력해 주세요',
      needItems: '요청할 항목을 하나 이상 선택해 주세요',
      createdTitle: '요청이 만들어졌습니다',
      createdBody: '아래 링크를 카톡·메일로 보내면 클라이언트가 바로 자료를 올릴 수 있습니다.',
      copyKakao: '요청 문구 복사',
      openClient: '클라이언트 화면 열기',
      reminderTitle: '자동 독촉 (선택)',
      reminderHint: '만들고 나서 상세 화면에서도 바꿀 수 있습니다.',
      summaryRequired: '필수 {r} · 전체 {t}',
      createdToast: '요청을 만들었습니다'
    },

    settings: {
      title: '설정',
      sub: '브랜드 정보와 서버 연결을 관리합니다',
      orgTitle: '보내는 사람 정보',
      orgHint: '클라이언트 화면과 독촉 메일에 표시됩니다.',
      orgName: '회사·스튜디오 이름', owner: '담당자 이름', phone: '연락처', email: '회신 이메일',
      langTitle: '기본 언어',
      langHint: '헤더의 KO/EN 버튼으로 언제든 바꿀 수 있습니다.',
      sbTitle: 'Supabase 연결',
      sbHint: '비워 두면 데모 모드(브라우저 저장)로 동작합니다. Project Settings → API에서 주소와 anon 키를 복사해 넣으세요.',
      sbUrl: 'Project URL', sbKey: 'anon public key',
      sbSave: '연결 저장', sbTest: '연결 테스트', sbClear: '연결 해제',
      sbSaved: '연결 정보를 저장했습니다',
      sbNeedBoth: '주소와 anon 키를 모두 입력해 주세요',
      sbTesting: '확인 중…',
      sbOk: '연결되었습니다. 대시보드가 서버 데이터로 바뀝니다.',
      sbFail: '연결하지 못했습니다: {err}',
      sbCleared: '연결을 해제하고 데모 모드로 돌아왔습니다',
      retentionTitle: '보관 정책',
      retentionBody: '완료·마감 후 {days}일이 지나면 제출 파일이 자동으로 정리됩니다. (무료 30일 · Pro 90일)',
      dataTitle: '데이터',
      reset: '샘플 데이터로 초기화', resetConfirm: '샘플 데이터로 되돌릴까요? 지금 만든 요청은 사라집니다.',
      resetDone: '샘플 데이터로 초기화했습니다',
      accountTitle: '계정',
      signInTitle: '이메일로 로그인',
      signInHint: '비밀번호 없이 메일로 받은 링크나 6자리 코드로 로그인합니다.',
      sendLink: '로그인 링크 받기', linkSent: '메일을 보냈습니다. 받은편지함을 확인해 주세요.',
      codePh: '6자리 코드', verify: '코드로 로그인',
      signOut: '로그아웃', signedInAs: '{email}로 로그인됨',
      demoOnly: '데모 모드에서는 로그인 없이 모든 화면을 쓸 수 있습니다.'
    },

    pricing: {
      title: '요금제',
      sub: '한 달에 커피 두 잔 값으로, 자료 받느라 밤새는 일을 줄입니다.',
      free: '무료', freePrice: '0', freeUnit: '원',
      std: '스탠다드', stdPrice: '29,000', stdUnit: '원 / 월',
      pro: '프로', proPrice: '49,000', proUnit: '원 / 월',
      best: '추천',
      f1: '요청 5개까지', f2: '체크리스트 6종 템플릿', f3: '요청 링크·카톡 문구', f4: 'ZIP 제출 패키지',
      s1: '요청 20개까지', s2: '이메일·카톡 자동 독촉', s3: '요청서·현황 PDF 출력', s4: '제출 이력 30일 보관',
      p1: '요청 무제한', p2: '팀 3명', p3: '브랜드 로고·색상 적용', p4: '제출 이력 90일 보관',
      note: '데모 버전이라 실제 결제는 연결되어 있지 않습니다. 정식 출시 시 카드 등록·자동 결제가 붙습니다. (부가세 별도)'
    },

    footer: {
      ver: '자료함 v0.2 · {mode}',
      noPay: '결제 미연동',
      pricing: '요금제', reset: '샘플 데이터 초기화'
    },

    print: {
      requestTitle: '자료 요청서', statusTitle: '자료 제출 현황',
      client: '클라이언트', contact: '담당자', project: '프로젝트',
      requested: '요청일', due: '마감일', rate: '제출률',
      items: '요청 항목', status: '항목별 현황', category: '구분', item: '항목',
      howTitle: '제출 방법',
      howBody: '담당자가 보낸 요청 링크에서 파일을 올리시면 앱 설치나 로그인 없이 바로 전달됩니다.',
      howFoot: '이 종이 요청서는 체크리스트로 사용하실 수 있습니다.'
    },

    units: { d: '일', h: '시간', min: '분', mb: 'MB' }
  };

  const EN = {
    meta: {
      title: 'Jaryoham — Client documents in one link',
      desc: 'Document collection for solo agencies and freelancers. Pick the items you need, send one link, and let email and KakaoTalk reminders chase what is missing. Clients upload without an account.'
    },
    brand: { name: 'Jaryoham', sub: 'Client document collection' },
    nav: { dashboard: 'Dashboard', new: 'New request', settings: 'Settings' },
    mode: { demo: 'Demo mode', cloud: 'Supabase connected' },

    common: {
      save: 'Save', saved: 'Saved', cancel: 'Cancel', close: 'Close', delete: 'Delete',
      copy: 'Copy', copyLink: 'Copy link', open: 'Open', back: 'Dashboard',
      add: 'Add', remove: 'Remove', download: 'Download', downloadZip: 'Download ZIP',
      required: 'Required', optional: 'Optional', all: 'All', yes: 'Yes', no: 'No',
      none: 'None', today: 'Today', day: 'days', count: '', items: ' items',
      loading: 'Loading…', retry: 'Try again', edit: 'Edit', preview: 'Preview',
      copyDone: 'Copied', notFound: 'Request not found',
      goDashboard: 'Back to dashboard', files: 'Files', size: 'Size', date: 'Date', status: 'Status'
    },

    lang: { ko: '한국어', en: 'English', switch: 'Language' },

    dash: {
      title: 'Dashboard',
      sub: '{n} active requests · {soon} due soon',
      statActive: 'Active requests', statAvg: 'Average completion', statDue: 'Due soon or late', statFiles: 'Files received',
      unitCount: '', unitPct: '%',
      filterAll: 'All', filterActive: 'Active', filterDue: 'Due soon', filterDone: 'Completed',
      listTitle: 'Requests',
      listSort: 'By due date',
      emptyTitle: 'No requests yet',
      emptyBody: 'Pick the documents you need and send your first request. Clients upload without signing in.',
      emptyCta: 'Create your first request',
      emptyFilter: 'Nothing matches this filter.',
      newCta: 'New request',
      demoTitle: 'You are in demo mode',
      demoBody: 'Add your Supabase URL and anon key to switch to a real backend (file storage and automatic reminders). For now everything lives in this browser only.',
      demoCta: 'Connect Supabase',
      filesLine: '{n} files',
      dueLine: 'Due {date}',
      submittedLine: '{done}/{total} submitted',
      progressAria: '{p}% submitted'
    },

    reminderBadge: {
      both: 'Email + Kakao reminders ON',
      email: 'Email reminders ON',
      kakao: 'Kakao reminders ON',
      off: 'Reminders off',
      titleBoth: 'Missing items are chased automatically by email and KakaoTalk.',
      titleOne: 'Missing items are chased on the channel you enabled.',
      titleOff: 'Automatic reminders are off — you will need to follow up yourself.'
    },

    status: {
      active: 'Active', completed: 'Completed', archived: 'Archived',
      pending: 'Not submitted', submitted: 'Submitted', approved: 'Approved', rejected: 'Rejected (redo)',
      pendingShort: 'Missing', submittedShort: 'Sent', approvedShort: 'OK', rejectedShort: 'Redo',
      dueSoon: 'Due soon', overdue: 'Late'
    },

    dday: { today: 'Due today', day: '{n}d left', after: '{n}d late', done: 'Completed' },

    detail: {
      itemsTitle: 'Submission status',
      itemsHint: 'Review what the client uploaded, then approve or send it back.',
      approve: 'Approve', reject: 'Send back', approvedToast: 'Marked as approved',
      revert: 'Undo', markReceived: 'Got it',
      approvedLabel: 'Approved',
      rejectTitle: 'Why are you sending this back?',
      rejectHint: 'The client sees this note exactly as written, so be specific about what you still need.',
      rejectPlaceholder: 'e.g. The statement is missing March 2026.',
      rejectSubmit: 'Send back and request again',
      rejectedNote: 'Reason',
      rejectNeedNote: 'Please enter a reason',
      rejectDone: 'Sent back. The client can upload again.',
      emptyFiles: 'No files yet',
      zip: 'Download ZIP',
      zipHint: 'Bundles {n} files, prefixed with each item name',
      zipEmpty: 'No files to download',
      reviewAll: 'Approve all submitted',
      copyLink: 'Copy client link',
      openClient: 'Open client view',
      printReq: 'Print request sheet',
      printStatus: 'Print status',
      complete: 'Mark as completed',
      reopen: 'Reopen as active',
      completedToast: 'Marked completed. Files are cleaned up automatically after 30 days.',
      reopenedToast: 'Moved back to active',
      notFoundBody: 'This address is wrong or the request was deleted.',
      reminderLog: 'Reminder history',
      reminderLogEmpty: 'No reminders sent yet',
      activity: 'Activity',
      activityEmpty: 'Nothing recorded yet',
      retention: 'Retention: cleaned up after {days} days',
      fileFail: 'Could not download the file',
      reviewNote: 'Note'
    },

    reminder: {
      title: 'Automatic reminders',
      hint: 'Only sent while items are still missing.',
      email: 'Email', kakao: 'KakaoTalk message',
      emailDesc: 'Sent with Resend · once a day',
      kakaoDesc: 'Business channel template · approved by Kakao',
      schedule: 'Schedule',
      d3: 'D-3', d3Desc: '3 days before',
      d1: 'D-1', d1Desc: 'Day before',
      d0: 'D-0', d0Desc: 'On the due date',
      dp1: 'D+1', dp1Desc: 'Day after',
      to: 'Send to',
      emailTo: 'Email address', kakaoTo: 'Mobile number',
      emailPh: 'client@company.com', kakaoPh: '+82 10 0000 0000',
      preview: 'Preview', previewEmail: 'Email', previewKakao: 'KakaoTalk',
      previewNote: 'The live message is filled in automatically with the language and the items still missing.',
      save: 'Save reminder settings', saved: 'Reminder settings saved',
      needTarget: 'Add a recipient for every channel you turned on',
      needSchedule: 'Choose at least one send day',
      needChannel: 'Turn on email or KakaoTalk first',
      testSend: 'Send test (simulated)',
      testSent: 'Test recorded. Real delivery happens in the Edge Function.',
      on: 'ON', off: 'OFF',
      nextRun: 'Next send: {date}',
      noNextRun: 'Nothing scheduled',
      subject: '[{org}] {client} · {project} documents',
      kakaoHeader: 'Document request',
      kakaoBtn: 'Upload files'
    },

    client: {
      requestFor: '{client} · Document request',
      dueChip: 'Due {date} · {dday}',
      requiredChip: '{n} required',
      intro: 'Upload your files, and tick “done” for anything you already sent. No app or account needed.',
      upload: 'Choose file', camera: 'Take a photo', drop: 'Drag files here',
      dropShort: 'Drop here', maxSize: 'Up to {size} per file',
      uploading: 'Uploading {p}%', uploaded: 'Saved', removeFile: 'Remove file',
      markDone: 'Done', markSent: 'Already sent it',
      tooBig: 'Up to {size} per file',
      uploadFail: 'Upload failed. Please try again.',
      uploadedToast: 'Uploaded {name}', savedLocal: 'Saved in this browser — it survives a refresh',
      savedCloud: 'Saved securely on the server',
      rejected: 'This item was sent back for another look', rejectedNote: 'Note from the team',
      submit: 'Submit documents', submitting: 'Submitting…',
      missing: '{n} required items are missing: {names}',
      progress: '{done}/{total} done',
      progressAllRequired: 'All required items done',
      progressLeft: '{n} required left',
      badge: 'Request client documents in 3 minutes with Jaryoham',
      poweredBy: 'powered by Jaryoham',
      contact: 'Questions? {phone}',
      contactFallback: 'Contact the sender',
      doneTitle: 'Your documents are in',
      doneBody: 'They are with the team at {org}. You can still add more files below.',
      doneCloud: 'Files are kept in private storage and only the sender can open them.',
      doneLocal: 'Demo mode: files were saved to this browser’s copy of Jaryoham.',
      doneAgain: 'Add more files',
      zipForMe: 'Download my files as ZIP',
      invalidTitle: 'This request cannot be opened',
      invalidBody: 'The link is truncated or out of date. Ask the sender for a new one.',
      localOnly: 'Demo links only connect to the sender in the browser that created them. On another device, your uploads stay on this device.',
      summaryTitle: 'Submission summary',
      manualSubmit: 'Copy submission summary'
    },

    create: {
      title: 'New document request',
      sub: 'Build the request sheet your client will see',
      client: 'Client', clientPh: 'e.g. Dalbit Bakery',
      contact: 'Contact', contactPh: 'e.g. Haneul Kim · +82 10 0000 0000',
      type: 'Project type', typeHint: 'Checklist is filled in for you',
      project: 'Project name', projectPh: 'e.g. Brand refresh (logo & packaging)',
      due: 'Due date', itemsCount: 'Items requested',
      memo: 'Intro note', memoHint: 'Shown at the top of the client page',
      memoDefault: 'Please send the items below. Upload them from the link and we will confirm right away.',
      checklist: 'Documents to collect', checklistHint: 'Untick anything you already have',
      addItemPh: 'Add your own item (e.g. bank statement)',
      customCat: 'Added by you',
      submit: 'Create request link',
      needClient: 'Please enter the client name',
      needProject: 'Please enter a project name',
      needItems: 'Please select at least one item',
      createdTitle: 'Your request is ready',
      createdBody: 'Send this link by KakaoTalk or email and your client can upload right away.',
      copyKakao: 'Copy message',
      openClient: 'Open client view',
      reminderTitle: 'Automatic reminders (optional)',
      reminderHint: 'You can change this later on the request page.',
      summaryRequired: '{r} required · {t} total',
      createdToast: 'Request created'
    },

    settings: {
      title: 'Settings',
      sub: 'Brand details and backend connection',
      orgTitle: 'Sender details',
      orgHint: 'Shown on the client page and in reminder emails.',
      orgName: 'Studio or company', owner: 'Your name', phone: 'Phone', email: 'Reply-to email',
      langTitle: 'Default language',
      langHint: 'Switch any time with the KO/EN toggle in the header.',
      sbTitle: 'Supabase connection',
      sbHint: 'Leave empty to stay in demo mode (browser storage). Copy the URL and anon key from Project Settings → API.',
      sbUrl: 'Project URL', sbKey: 'anon public key',
      sbSave: 'Save connection', sbTest: 'Test connection', sbClear: 'Disconnect',
      sbSaved: 'Connection saved',
      sbNeedBoth: 'Enter both the URL and the anon key',
      sbTesting: 'Checking…',
      sbOk: 'Connected. The dashboard now reads from your server.',
      sbFail: 'Could not connect: {err}',
      sbCleared: 'Disconnected — back to demo mode',
      retentionTitle: 'Retention',
      retentionBody: 'Submitted files are cleaned up {days} days after completion or the deadline. (Free: 30 days · Pro: 90 days)',
      dataTitle: 'Data',
      reset: 'Reset to sample data', resetConfirm: 'Reset to sample data? Requests you created will be removed.',
      resetDone: 'Reset to sample data',
      accountTitle: 'Account',
      signInTitle: 'Sign in by email',
      signInHint: 'No password: use the link or the 6-digit code we email you.',
      sendLink: 'Email me a sign-in link', linkSent: 'Email sent — check your inbox.',
      codePh: '6-digit code', verify: 'Sign in with code',
      signOut: 'Sign out', signedInAs: 'Signed in as {email}',
      demoOnly: 'In demo mode every screen works without signing in.'
    },

    pricing: {
      title: 'Pricing',
      sub: 'Two coffees a month to stop chasing documents at midnight.',
      free: 'Free', freePrice: '0', freeUnit: 'KRW',
      std: 'Standard', stdPrice: '29,000', stdUnit: 'KRW / mo',
      pro: 'Pro', proPrice: '49,000', proUnit: 'KRW / mo',
      best: 'Best',
      f1: 'Up to 5 requests', f2: '6 industry templates', f3: 'Request link & message', f4: 'ZIP submission package',
      s1: 'Up to 20 requests', s2: 'Email + Kakao auto-reminders', s3: 'Print request & status PDF', s4: '30-day submission history',
      p1: 'Unlimited requests', p2: '3 team seats', p3: 'Your logo and colors', p4: '90-day submission history',
      note: 'This is a demo — no payments are connected. Card checkout comes with the public launch. (VAT excluded)'
    },

    footer: {
      ver: 'Jaryoham v0.2 · {mode}',
      noPay: 'Payments not connected',
      pricing: 'Pricing', reset: 'Reset sample data'
    },

    print: {
      requestTitle: 'Document request', statusTitle: 'Submission status',
      client: 'Client', contact: 'Contact', project: 'Project',
      requested: 'Requested', due: 'Due', rate: 'Complete',
      items: 'Requested items', status: 'Item status', category: 'Group', item: 'Item',
      howTitle: 'How to submit',
      howBody: 'Open the link from the sender and upload your files — no app or account needed.',
      howFoot: 'You can use this printed sheet as a checklist.'
    },

    units: { d: 'd', h: 'h', min: 'min', mb: 'MB' }
  };

  const DICT = { ko: KO, en: EN };

  /* ---------------- 언어 상태 ---------------- */
  function normalize(l) {
    if (!l) return null;
    const s = String(l).toLowerCase().slice(0, 2);
    return SUPPORTED.includes(s) ? s : null;
  }
  function detect() {
    let q = null;
    try { q = new URLSearchParams(location.search).get('lang'); } catch (e) { }
    const fromQuery = normalize(q);
    if (fromQuery) { try { localStorage.setItem(LS_LANG, fromQuery); } catch (e) { } return fromQuery; }
    try {
      const saved = normalize(localStorage.getItem(LS_LANG));
      if (saved) return saved;
    } catch (e) { }
    const nav = normalize((navigator.language || '').split('-')[0]);
    return nav === 'ko' ? 'ko' : (nav === 'en' ? 'en' : 'ko');
  }
  let lang = detect();

  function get(obj, path) {
    return path.split('.').reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), obj);
  }
  function t(key, vars) {
    let s = get(DICT[lang], key);
    if (s === undefined) s = get(DICT.ko, key);
    if (s === undefined) return key;
    if (vars) s = String(s).replace(/\{(\w+)\}/g, (m, k) => (vars[k] === undefined ? m : String(vars[k])));
    return s;
  }
  function setLang(l) {
    const n = normalize(l);
    if (!n) return lang;
    lang = n;
    try { localStorage.setItem(LS_LANG, n); } catch (e) { }
    try {
      const u = new URL(location.href);
      u.searchParams.set('lang', n);
      history.replaceState(null, '', u.pathname + (u.search ? u.search : '') + (u.hash || ''));
    } catch (e) { }
    document.documentElement.lang = n === 'ko' ? 'ko' : 'en';
    return lang;
  }
  function applyStatic() {
    document.documentElement.lang = lang;
    document.title = t('meta.title');
    const d = document.querySelector('meta[name=description]');
    if (d) d.setAttribute('content', t('meta.desc'));
    const ot = document.querySelector('meta[property="og:title"]');
    if (ot) ot.setAttribute('content', t('meta.title'));
    const od = document.querySelector('meta[property="og:description"]');
    if (od) od.setAttribute('content', t('meta.desc'));
  }

  /* ---------------- 업종별 체크리스트 59개 ---------------- */
  const TYPES = {
    branding: {
      label: { ko: '브랜딩·디자인', en: 'Branding & design' },
      short: { ko: '로고, 패키지, CI', en: 'Logo, packaging, identity' },
      cats: {
        basic: { ko: '기본 정보', en: 'Basics' },
        assets: { ko: '브랜드 자산', en: 'Brand assets' },
        direction: { ko: '방향성', en: 'Direction' },
        production: { ko: '제작 소재', en: 'Production assets' }
      },
      items: [
        { id: 'biz_license', cat: 'basic', required: true, label: { ko: '사업자등록증 사본', en: 'Business registration certificate' }, desc: { ko: '사업자번호·상호 확인용', en: 'To verify the business number and name' } },
        { id: 'company_intro', cat: 'basic', required: true, label: { ko: '회사 소개·연혁', en: 'Company profile & history' }, desc: { ko: 'A4 1장 분량이면 충분합니다', en: 'One A4 page is enough' } },
        { id: 'ceo_contact', cat: 'basic', required: true, label: { ko: '대표자 성함·연락처', en: 'Owner name & contact' }, desc: { ko: '', en: '' } },
        { id: 'logo_source', cat: 'assets', required: true, label: { ko: '기존 로고 원본', en: 'Existing logo files' }, desc: { ko: 'AI·EPS·PDF 중 하나 (없으면 캡처도 가능)', en: 'AI, EPS or PDF (a screenshot works too)' } },
        { id: 'brand_material', cat: 'assets', required: false, label: { ko: '기존 브랜드 자료', en: 'Existing brand materials' }, desc: { ko: '브로슈어·명함·패키지 사진', en: 'Brochures, business cards, packaging photos' } },
        { id: 'fonts', cat: 'assets', required: false, label: { ko: '사용 중인 폰트', en: 'Fonts in use' }, desc: { ko: '상업용 라이선스 확인용', en: 'To check commercial licensing' } },
        { id: 'references', cat: 'direction', required: true, label: { ko: '좋아하는 레퍼런스 3개', en: 'Three references you like' }, desc: { ko: '링크 또는 이미지', en: 'Links or images' } },
        { id: 'avoid_style', cat: 'direction', required: false, label: { ko: '피하고 싶은 스타일', en: 'Styles to avoid' }, desc: { ko: '경쟁사·비선호 사례', en: 'Competitors or examples you dislike' } },
        { id: 'brand_story', cat: 'direction', required: false, label: { ko: '브랜드 스토리·슬로건', en: 'Brand story & slogan' }, desc: { ko: '있으면 정리해 주세요', en: 'Share it if you have one' } },
        { id: 'product_photos', cat: 'production', required: true, label: { ko: '제품·매장 사진', en: 'Product & store photos' }, desc: { ko: '원본 해상도', en: 'Original resolution' } },
        { id: 'print_info', cat: 'production', required: false, label: { ko: '인쇄물에 들어갈 정보', en: 'Details for printed items' }, desc: { ko: '주소·영업시간·SNS 계정', en: 'Address, opening hours, social handles' } }
      ]
    },
    web: {
      label: { ko: '웹사이트·쇼핑몰', en: 'Website & online store' },
      short: { ko: '리뉴얼, 랜딩페이지', en: 'Redesign, landing page' },
      cats: {
        account: { ko: '계정·도메인', en: 'Accounts & domain' },
        basic: { ko: '기본 정보', en: 'Basics' },
        content: { ko: '콘텐츠', en: 'Content' },
        ops: { ko: '운영', en: 'Operations' }
      },
      items: [
        { id: 'domain_account', cat: 'account', required: true, label: { ko: '도메인 관리 계정', en: 'Domain registrar account' }, desc: { ko: '등록 업체와 아이디', en: 'Registrar and login ID' } },
        { id: 'hosting', cat: 'account', required: false, label: { ko: '호스팅·서버 접속 정보', en: 'Hosting & server access' }, desc: { ko: '없으면 신규 세팅으로 진행합니다', en: 'If there is none, we set it up fresh' } },
        { id: 'cms_admin', cat: 'account', required: false, label: { ko: '기존 사이트 관리자 계정', en: 'Existing site admin account' }, desc: { ko: '리뉴얼인 경우', en: 'For redesigns' } },
        { id: 'biz_license', cat: 'basic', required: true, label: { ko: '사업자등록증 사본', en: 'Business registration certificate' }, desc: { ko: '푸터·결제 심사용', en: 'For the footer and payment review' } },
        { id: 'company_intro', cat: 'basic', required: true, label: { ko: '회사 소개·서비스 설명', en: 'Company & service description' }, desc: { ko: '', en: '' } },
        { id: 'copy_per_page', cat: 'content', required: true, label: { ko: '페이지별 원고', en: 'Copy for each page' }, desc: { ko: '메뉴 구조에 맞춰 주세요', en: 'Matched to your menu structure' } },
        { id: 'images', cat: 'content', required: true, label: { ko: '이미지 원본', en: 'Original images' }, desc: { ko: '로고·제품·인물 사진', en: 'Logo, product and people photos' } },
        { id: 'price_list', cat: 'content', required: false, label: { ko: '가격표·상품 목록', en: 'Price list & product list' }, desc: { ko: '쇼핑몰인 경우', en: 'For online stores' } },
        { id: 'faq', cat: 'content', required: false, label: { ko: 'FAQ·자주 묻는 질문', en: 'FAQ' }, desc: { ko: '', en: '' } },
        { id: 'contact_channel', cat: 'ops', required: true, label: { ko: '문의 수신 이메일·전화', en: 'Enquiry email & phone' }, desc: { ko: '', en: '' } },
        { id: 'privacy_policy', cat: 'ops', required: false, label: { ko: '개인정보처리방침', en: 'Privacy policy' }, desc: { ko: '없으면 초안을 만들어 드립니다', en: 'We can draft one for you' } },
        { id: 'sns_links', cat: 'ops', required: false, label: { ko: 'SNS·블로그 링크', en: 'Social & blog links' }, desc: { ko: '', en: '' } }
      ]
    },
    video: {
      label: { ko: '영상·촬영', en: 'Video & production' },
      short: { ko: '브랜드 필름, 숏폼', en: 'Brand film, short-form' },
      cats: {
        plan: { ko: '기획', en: 'Planning' },
        assets: { ko: '소재', en: 'Assets' },
        confirm: { ko: '확인', en: 'Confirmation' }
      },
      items: [
        { id: 'goal_audience', cat: 'plan', required: true, label: { ko: '영상 목적·타깃', en: 'Video goal & audience' }, desc: { ko: '누구에게 보여줄 영상인지', en: 'Who will watch it' } },
        { id: 'key_messages', cat: 'plan', required: true, label: { ko: '전달할 핵심 메시지 3개', en: 'Three key messages' }, desc: { ko: '', en: '' } },
        { id: 'references', cat: 'plan', required: false, label: { ko: '레퍼런스 영상 링크', en: 'Reference video links' }, desc: { ko: '2~3개', en: 'Two or three' } },
        { id: 'logo_colors', cat: 'assets', required: true, label: { ko: '로고·브랜드 컬러', en: 'Logo & brand colors' }, desc: { ko: 'AI/EPS 파일 또는 HEX 코드', en: 'AI/EPS file or HEX codes' } },
        { id: 'product_footage', cat: 'assets', required: true, label: { ko: '제품·공간 사진/영상', en: 'Product & space photos or video' }, desc: { ko: '직접 찍은 소스 또는 보유 자료', en: 'Your own footage or existing material' } },
        { id: 'cast_consent', cat: 'assets', required: false, label: { ko: '출연자 명단·동의서', en: 'Cast list & consent forms' }, desc: { ko: '직원이 출연하는 경우', en: 'When staff appear on camera' } },
        { id: 'bgm', cat: 'assets', required: false, label: { ko: '배경음악 희망 사항', en: 'Music preferences' }, desc: { ko: '분위기·장르', en: 'Mood or genre' } },
        { id: 'captions', cat: 'confirm', required: true, label: { ko: '자막에 넣을 문구', en: 'On-screen text' }, desc: { ko: '상호·연락처·CTA', en: 'Name, contact, call to action' } },
        { id: 'banned_terms', cat: 'confirm', required: false, label: { ko: '브랜드 금지 표현', en: 'Banned phrases' }, desc: { ko: '의료·효능 표현 등', en: 'Medical or efficacy claims' } }
      ]
    },
    marketing: {
      label: { ko: '마케팅·광고', en: 'Marketing & ads' },
      short: { ko: '퍼포먼스, 콘텐츠', en: 'Performance, content' },
      cats: {
        account: { ko: '계정', en: 'Accounts' },
        basic: { ko: '기본 정보', en: 'Basics' },
        data: { ko: '자료', en: 'Data' },
        confirm: { ko: '확인', en: 'Compliance' }
      },
      items: [
        { id: 'ad_accounts', cat: 'account', required: true, label: { ko: '광고 계정 접근 권한', en: 'Ad account access' }, desc: { ko: '네이버·메타·구글', en: 'Naver, Meta, Google' } },
        { id: 'analytics', cat: 'account', required: false, label: { ko: 'GA·픽셀 설치 여부', en: 'GA & pixel setup' }, desc: { ko: '미설치 시 세팅 포함', en: 'We can set it up if it is missing' } },
        { id: 'product_intro', cat: 'basic', required: true, label: { ko: '제품·서비스 소개', en: 'Product & service overview' }, desc: { ko: '', en: '' } },
        { id: 'pricing', cat: 'basic', required: true, label: { ko: '가격표·프로모션', en: 'Pricing & promotions' }, desc: { ko: '', en: '' } },
        { id: 'target_audience', cat: 'basic', required: true, label: { ko: '타깃 고객 정의', en: 'Target audience' }, desc: { ko: '연령·지역·관심사', en: 'Age, region, interests' } },
        { id: 'past_campaigns', cat: 'data', required: false, label: { ko: '지난 캠페인 성과', en: 'Past campaign results' }, desc: { ko: '엑셀·캡처 모두 가능', en: 'Spreadsheet or screenshots' } },
        { id: 'competitors', cat: 'data', required: false, label: { ko: '경쟁사 3곳', en: 'Three competitors' }, desc: { ko: '링크 또는 계정', en: 'Links or accounts' } },
        { id: 'creative_assets', cat: 'data', required: true, label: { ko: '사용 가능한 이미지·영상', en: 'Usable images & video' }, desc: { ko: '광고 소재로 쓸 자료', en: 'Material for ad creatives' } },
        { id: 'compliance', cat: 'confirm', required: false, label: { ko: '광고 심의 필요 여부', en: 'Ad review requirements' }, desc: { ko: '건기식·의료·금융', en: 'Supplements, medical, finance' } }
      ]
    },
    tax: {
      label: { ko: '세무·기장', en: 'Tax & bookkeeping' },
      short: { ko: '부가세, 결산 자료', en: 'VAT, year-end books' },
      cats: {
        basic: { ko: '기본 서류', en: 'Basic documents' },
        transactions: { ko: '거래 자료', en: 'Transactions' },
        payroll: { ko: '인건비', en: 'Payroll' },
        etc: { ko: '기타', en: 'Other' }
      },
      items: [
        { id: 'biz_license', cat: 'basic', required: true, label: { ko: '사업자등록증', en: 'Business registration certificate' }, desc: { ko: '', en: '' } },
        { id: 'ceo_id', cat: 'basic', required: true, label: { ko: '대표자 신분증', en: 'Owner ID' }, desc: { ko: '주민번호 뒷자리는 가려도 됩니다', en: 'You may mask the last digits' } },
        { id: 'auth_guide', cat: 'basic', required: false, label: { ko: '신고용 간편인증 안내', en: 'Simple authentication for filing' }, desc: { ko: '본인 인증이 필요할 때', en: 'When identity verification is needed' } },
        { id: 'sales_invoices', cat: 'transactions', required: true, label: { ko: '매출 세금계산서', en: 'Sales tax invoices' }, desc: { ko: '홈택스 출력 또는 엑셀', en: 'Hometax export or Excel' } },
        { id: 'purchase_invoices', cat: 'transactions', required: true, label: { ko: '매입 세금계산서', en: 'Purchase tax invoices' }, desc: { ko: '', en: '' } },
        { id: 'card_statements', cat: 'transactions', required: true, label: { ko: '카드 사용내역', en: 'Card statements' }, desc: { ko: '사업용 카드', en: 'Business cards' } },
        { id: 'bank_statements', cat: 'transactions', required: true, label: { ko: '통장 거래내역', en: 'Bank statements' }, desc: { ko: '해당 기간 전체', en: 'The full period' } },
        { id: 'payroll_ledger', cat: 'payroll', required: false, label: { ko: '급여대장', en: 'Payroll ledger' }, desc: { ko: '직원이 있는 경우', en: 'If you have employees' } },
        { id: 'insurance_paid', cat: 'payroll', required: false, label: { ko: '4대보험 납부내역', en: 'Social insurance payments' }, desc: { ko: '', en: '' } },
        { id: 'lease', cat: 'etc', required: false, label: { ko: '임대차계약서', en: 'Lease contract' }, desc: { ko: '사업장을 임차한 경우', en: 'If you rent your premises' } }
      ]
    },
    labor: {
      label: { ko: '노무·인사', en: 'HR & labour' },
      short: { ko: '근로계약, 연차', en: 'Contracts, leave' },
      cats: {
        basic: { ko: '기본 서류', en: 'Basic documents' },
        contract: { ko: '계약', en: 'Contracts' },
        payroll: { ko: '급여', en: 'Pay' },
        attendance: { ko: '근태', en: 'Attendance' },
        insurance: { ko: '보험', en: 'Insurance' }
      },
      items: [
        { id: 'biz_license', cat: 'basic', required: true, label: { ko: '사업자등록증', en: 'Business registration certificate' }, desc: { ko: '', en: '' } },
        { id: 'employee_roster', cat: 'basic', required: true, label: { ko: '근로자 명부', en: 'Employee roster' }, desc: { ko: '성명·입사일·직무', en: 'Name, hire date, role' } },
        { id: 'contracts', cat: 'contract', required: true, label: { ko: '기존 근로계약서', en: 'Existing employment contracts' }, desc: { ko: '전 직원', en: 'For every employee' } },
        { id: 'work_rules', cat: 'contract', required: false, label: { ko: '취업규칙', en: 'Work rules' }, desc: { ko: '10인 이상 사업장은 의무', en: 'Required for 10+ staff' } },
        { id: 'wage_ledger', cat: 'payroll', required: false, label: { ko: '임금대장', en: 'Wage ledger' }, desc: { ko: '최근 3개월', en: 'Last three months' } },
        { id: 'leave_records', cat: 'payroll', required: true, label: { ko: '연차 사용내역', en: 'Annual leave records' }, desc: { ko: '', en: '' } },
        { id: 'timesheets', cat: 'attendance', required: false, label: { ko: '근무시간표·교대표', en: 'Timesheets & shift tables' }, desc: { ko: '', en: '' } },
        { id: 'insurance_roster', cat: 'insurance', required: false, label: { ko: '4대보험 가입자명부', en: 'Social insurance subscriber list' }, desc: { ko: '', en: '' } }
      ]
    }
  };

  const TYPE_KEYS = Object.keys(TYPES);
  const TOTAL_ITEMS = TYPE_KEYS.reduce((a, k) => a + TYPES[k].items.length, 0);

  /** 언어별 문구 꺼내기: {ko:'',en:''} 또는 문자열 */
  function L(obj) {
    if (obj === null || obj === undefined) return '';
    if (typeof obj === 'string') return obj;
    return obj[lang] !== undefined && obj[lang] !== '' ? obj[lang] : (obj.ko || obj.en || '');
  }
  function typeLabel(key) { return TYPES[key] ? L(TYPES[key].label) : ''; }
  function typeShort(key) { return TYPES[key] ? L(TYPES[key].short) : ''; }
  function catLabel(typeKey, catKey) {
    const ty = TYPES[typeKey];
    if (ty && ty.cats && ty.cats[catKey]) return L(ty.cats[catKey]);
    return catKey === 'custom' ? t('create.customCat') : catKey;
  }

  /* ---------------- 날짜·숫자 ---------------- */
  const EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const EN_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const KO_DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  const pad = n => String(n).padStart(2, '0');

  function parseISO(iso) {
    if (!iso) return null;
    const d = new Date(String(iso).slice(0, 10) + 'T00:00:00');
    return isNaN(d) ? null : d;
  }
  function fmtDate(iso, opts = {}) {
    const d = parseISO(iso);
    if (!d) return '-';
    if (lang === 'ko') {
      const base = `${d.getMonth() + 1}월 ${d.getDate()}일`;
      return opts.weekday ? `${base} (${KO_DAYS[d.getDay()]})` : base;
    }
    const base = `${EN_MONTHS[d.getMonth()]} ${d.getDate()}`;
    return opts.weekday ? `${EN_DAYS[d.getDay()]}, ${base}` : base;
  }
  function fmtDateYear(iso) {
    const d = parseISO(iso);
    if (!d) return '-';
    return lang === 'ko' ? `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일` : `${EN_MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
  }
  function fmtDateTime(ts) {
    const d = new Date(ts);
    if (isNaN(d)) return '-';
    const time = lang === 'ko' ? `${d.getHours() < 12 ? '오전' : '오후'} ${d.getHours() % 12 || 12}:${pad(d.getMinutes())}` : `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    return `${fmtDate(d.toISOString().slice(0, 10))} ${time}`;
  }
  function fmtSize(bytes) {
    if (bytes === null || bytes === undefined) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)} MB`;
  }
  function num(n) {
    return Number(n || 0).toLocaleString(lang === 'ko' ? 'ko-KR' : 'en-US');
  }

  g.JH = {
    t, L, setLang, getLang: () => lang, applyStatic, detect, SUPPORTED,
    TYPES, TYPE_KEYS, TOTAL_ITEMS, typeLabel, typeShort, catLabel,
    fmtDate, fmtDateYear, fmtDateTime, fmtSize, num, pad, parseISO,
    /** 상태 라벨 */
    statusLabel: s => t('status.' + s)
  };
})(window);
