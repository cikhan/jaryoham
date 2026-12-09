# 자료함 v0.2 — 서버 배포 가이드

이 문서는 **데모 모드(브라우저 저장)** 로 만든 자료함을 **실제 서버(Supabase) 모드**로 전환하는 순서입니다.
순서대로 30~40분이면 끝납니다. 키를 넣기 전까지는 지금처럼 데모 모드로 100% 동작합니다.

```
[브라우저]  index.html · app.js · i18n.js · supabase-client.js
      │
      ├─ Supabase Auth        (이메일 매직링크 / 6자리 코드 로그인)
      ├─ Supabase DB          requests · request_items · submissions · reminder_logs
      ├─ Supabase Storage     jaryoham-files (비공개, Signed URL)
      └─ Edge Function        send-reminders (매일 1회, Resend + Solapi 알림톡)
```

---

## 0. 준비물

| 항목 | 필요 시점 | 무료 여부 |
|---|---|---|
| Supabase 계정 | DB·로그인·파일 보관 | 무료 플랜으로 시작 가능 |
| Resend 계정 | 이메일 자동 독촉 | 무료 3,000통/월 (도메인 1개) |
| Solapi(또는 알리고) 계정 | 카카오 알림톡 | 건당 과금 + **카카오 비즈니스 채널 승인 필요** |
| 도메인(선택) | 발신자 주소 | Resend 도메인 인증용 |

> 카카오 알림톡은 **사업자등록증·채널 승인·템플릿 심사**가 필요합니다. 심사에 1~3일 걸리므로, 먼저 이메일 독촉만 켜 두고 알림톡은 승인 후 붙이는 것을 권합니다. (앱에서 카톡 토글은 승인 전까지 꺼 두세요.)

---

## 1. Supabase 프로젝트 만들기

1. <https://supabase.com> → **New project**
2. Name: `jaryoham`, Region: **Northeast Asia (Seoul)** 권장
3. Database password는 따로 보관
4. 프로젝트 생성 후 **Project Settings → API** 에서 두 값을 복사
   - `Project URL` → `https://xxxx.supabase.co`
   - `anon public` key (eyJ... 로 시작하는 긴 문자열)

> `service_role` 키는 절대 브라우저·저장소에 넣지 마세요. Edge Function에서만 쓰입니다.

---

## 2. 스키마 실행

1. Supabase Dashboard → **SQL Editor → New query**
2. `supabase/schema.sql` 전체를 붙여넣고 **Run**
3. 아래가 만들어집니다

| 객체 | 설명 |
|---|---|
| `profiles` | 보내는 사람(회사명·담당자·플랜) |
| `requests` | 요청 1건 (클라이언트, 프로젝트, 마감일, `access_token`, 독촉 설정) |
| `request_items` | 요청 항목 (한/영 라벨, 상태 `pending/submitted/approved/rejected`, 반려 사유) |
| `submissions` | 제출 파일 메타데이터 (실제 파일은 Storage) |
| `reminder_logs` | 독촉 발송 이력 — `(request_id, channel, stage, sent_on)` 유니크로 중복 방지 |
| `client_request(token)` | 클라이언트용 조회 RPC (익명 허용, 토큰 보유자만) |
| `client_submit(...)` | 클라이언트 제출 등록 RPC |
| `client_mark_done(...)` | "이미 보냈어요" 처리 RPC |
| `cleanup_expired_submissions()` | 보관 기간(30/90일) 지난 파일 자동 정리 |

**RLS 요약**
- `authenticated`: 자기 `owner_id`의 요청만 읽고 쓸 수 있음
- `anon`: 테이블 권한 없음 → **RPC 3개로만** 접근 (access_token을 모르면 아무것도 못 봄)
- Storage: 익명은 `요청ID/incoming/...` 경로에만 업로드, 읽기는 소유자만 (Signed URL)

> 실행 중 `pg_cron` 확장 오류가 나면 Database → Extensions에서 `pg_cron`을 먼저 켜고, 11번 섹션의 `cron.unschedule/schedule` 부분만 다시 실행하세요.

---

## 3. Storage 버킷 확인

SQL이 아래를 자동 생성합니다.

- 버킷 이름: **`jaryoham-files`**
- Public: **OFF** (비공개)
- 파일당 최대: **50MB**

Dashboard → Storage에서 버킷이 보이는지 확인하세요. 없다면 SQL 10번 섹션만 다시 실행하면 됩니다.

---

## 4. 앱에 키 넣기 (2가지 방법)

**방법 A — 설정 화면 (가장 빠름)**
1. 앱 실행 → 오른쪽 위 **설정** → *Supabase 연결*
2. Project URL과 anon key 입력 → **연결 저장**
3. 새로고침하면 헤더 배지가 `Supabase 연결됨`으로 바뀝니다
   *(값은 그 브라우저의 localStorage에만 저장됩니다. 팀원 각자 한 번씩 입력)*

**방법 B — 사이트에 고정 (배포용)**
`index.html`의 아래 부분을 채웁니다.

```html
<script>
  window.JARYOHAM_CONFIG = {
    SUPABASE_URL: 'https://xxxx.supabase.co',
    SUPABASE_ANON_KEY: 'eyJhbGciOi...'
  };
</script>
```

> 둘 다 있으면 **localStorage(설정 화면) 값이 우선**합니다.

---

## 5. 로그인 확인

1. 앱 → 설정 → **이메일로 로그인**
2. 이메일 입력 → *로그인 링크 받기*
3. 메일의 링크를 누르거나 6자리 코드를 입력
4. 로그인되면 대시보드가 **빈 목록**으로 바뀝니다 (데모 데이터와 별개)

> Supabase → Authentication → URL Configuration 에서 **Site URL** 을 실제 배포 주소로 바꿔 주세요. 안 바꾸면 매직링크가 `localhost`로 돌아옵니다.

---

## 6. 이메일 자동 독촉 (Resend)

1. <https://resend.com> 가입 → **API Keys → Create** (`re_...` 복사)
2. **Domains → Add domain** 에서 도메인 인증 (DNS TXT/CNAME). 도메인 없이 테스트할 때는 `onboarding@resend.dev` 발신 주소를 쓰면 **본인 계정 메일로만** 발송됩니다.
3. Edge Function 시크릿 등록

```bash
supabase secrets set RESEND_API_KEY=re_xxxxxxxx
supabase secrets set RESEND_FROM="자료함 <remind@yourdomain.com>"
```

앱의 요청 상세 → 자동 독촉 → **이메일 켜기 + 받는 사람 주소 + D-3/D-1/D-0 선택 → 저장**.
그다음 `send-reminders`를 `dry_run`으로 한 번 돌려 어떤 요청이 대상인지 확인하세요 (7번).

---

## 7. 카카오톡 알림톡 (Solapi 기준)

1. **카카오 비즈니스 채널** 개설 → 채널 ID(`_xxxx`) 확인 → 발신 프로필(`KAKAO_PF_ID`)
2. Solapi 콘솔 → **카카오 알림톡 → 템플릿 등록**
   - 아래 변수를 쓰는 템플릿을 등록하고 심사를 받습니다 (승인까지 1~3일)
   - `#{고객명}`, `#{프로젝트}`, `#{미제출수}`, `#{안내문구}`, `#{링크}`, `#{마감일}`
   - 버튼: **웹링크** `#{링크}` (예: "자료 올리기")
3. 승인된 **템플릿 ID**(`KA01TP...`)와 **발신번호**(사전 등록한 번호) 준비
4. 시크릿 등록

```bash
supabase secrets set SOLAPI_API_KEY=... SOLAPI_API_SECRET=...
supabase secrets set SOLAPI_SENDER=0212345678
supabase secrets set KAKAO_PF_ID=_xxxxxxx
supabase secrets set KAKAO_TEMPLATE_ID=KA01TP...
```

> 템플릿 심사 전에는 앱에서 **카톡 토글을 꺼 두세요**. 켜져 있으면 매일 발송 시도 후 실패로 기록됩니다(문자 대체 발송은 `disableSms` 설정에 따름).

---

## 8. Edge Function 배포

```bash
# Supabase CLI (한 번만)
npm i -g supabase
supabase login
supabase link --project-ref <PROJECT-REF>

# 함수 배포 (cron이 부르므로 JWT 검증 끔)
supabase functions deploy send-reminders --no-verify-jwt

# 공통 시크릿
supabase secrets set APP_URL=https://jaryoham.vercel.app
```

**수동 테스트 (발송 없이 대상만 확인)**

```bash
curl -X POST "https://<PROJECT-REF>.supabase.co/functions/v1/send-reminders" \
  -H "Authorization: Bearer <SERVICE_ROLE_KEY>" \
  -H "Content-Type: application/json" \
  -d '{"dry_run": true}'
```

응답 예시

```json
{ "ok": true, "today": "2026-12-09", "checked": 4, "sent": 3, "skipped": 1, "failed": 0,
  "details": [{ "request": "…", "channel": "email", "stage": "d1", "to": "client@x.kr" }] }
```

**실제 1건만 테스트**

```bash
curl ... -d '{"request_id":"<uuid>","dry_run": false}'
```
(같은 날 같은 단계는 `reminder_logs` 유니크 제약으로 한 번만 나갑니다.)

---

## 9. 매일 자동 실행 (pg_cron)

`schema.sql` 12번 섹션의 주석을 풀고 `<PROJECT-REF>`, `<SERVICE_ROLE_KEY>`를 채운 뒤 실행하세요.
Database → Extensions 에서 **pg_net** 을 먼저 켜야 합니다.

```sql
select cron.schedule(
  'jaryoham-reminders',
  '0 0 * * *',                -- 00:00 UTC = 09:00 KST
  $$
  select net.http_post(
    url     := 'https://<PROJECT-REF>.supabase.co/functions/v1/send-reminders',
    headers := jsonb_build_object(
                 'Content-Type','application/json',
                 'Authorization','Bearer <SERVICE_ROLE_KEY>'
               ),
    body    := '{}'::jsonb
  );
  $$
);
```

발송 시각을 바꾸려면 cron 식만 고치면 됩니다. (예: `30 23 * * *` = 08:30 KST)

---

## 10. 정리(cron) 확인

`schema.sql`이 `jaryoham-cleanup` 작업을 매일 04:10(KST)에 등록합니다.

- 완료(`completed`) 또는 마감일이 지난 요청이 **30일(무료) / 90일(Pro)** 지나면
  Storage 파일 → `submissions` 행 → 항목 상태(`pending` 복귀) 순서로 정리됩니다.
- 수동 확인: `select public.cleanup_expired_submissions();`
- 등록된 작업 보기: `select jobname, schedule from cron.job;`

---

## 11. 사이트 배포

```bash
cd jaryoham
# 정적 호스팅이면 그대로 올리면 됩니다 (빌드 없음)
```

- **Vercel**: 프로젝트 루트를 `jaryoham`으로 지정 → Framework: Other → Deploy
- **GitHub Pages**: 저장소 루트에 파일을 올리고 Pages 활성화
- 배포 후 Supabase → Authentication → URL Configuration 의 **Site URL / Redirect URLs** 에 배포 주소를 추가하세요.

---

## 12. 점검 체크리스트

| 확인 | 방법 |
|---|---|
| 로그인 | 설정 → 매직링크 or 6자리 코드 |
| 요청 생성 | 새 요청 → 링크 만들기 → 목록에 보임 |
| 클라이언트 업로드 | 시크릿 창에서 링크 열기 → 파일 업로드 → 대시보드에 `제출됨` |
| 승인/반려 | 상세에서 반려 사유 입력 → 클라이언트 화면에 사유 표시 |
| ZIP | 상세 → 제출 파일 ZIP → 파일명 규칙 확인 |
| 이메일 독촉 | `dry_run` → 실제 1건 발송 → 메일 수신 |
| 카톡 독촉 | 템플릿 승인 후 토글 ON → 발송 로그 확인 |
| 정리 | 완료 처리 후 30일 뒤 `submissions` 비었는지 확인 |

### 자주 막히는 곳

| 증상 | 원인 / 해결 |
|---|---|
| `new row violates row-level security policy` | 로그인 세션이 없거나 매직링크가 `localhost`로 돌아옴 → Site URL 확인 |
| 업로드는 되는데 목록에 안 보임 | Storage 경로가 `요청ID/incoming/...` 형식인지 확인 |
| 서명 URL 400 | 소유자 세션 만료 → 새로고침(자동 갱신) |
| 이메일이 안 옴 | Resend 도메인 미인증(테스트 주소면 본인 메일만), 스팸함 확인 |
| 알림톡 실패 `invalid template` | 템플릿 변수 이름이 `#{...}`와 정확히 일치해야 함 |
| cron이 안 돎 | `select * from cron.job_run_details order by start_time desc limit 5;` |

---

## 13. 비용 가늠

| 항목 | 무료 한도 | 넘어가면 |
|---|---|---|
| Supabase | DB 500MB, Storage 1GB, MAU 50k | Pro $25/월 |
| Resend | 3,000통/월 | $20/월~ |
| Solapi 알림톡 | — | 건당 약 8~15원 + 문자 대체 발송 시 별도 |

> 파일 50MB × 요청 20건이면 Storage 1GB에 근접합니다. 보관 정책(30일)이 자동으로 비워 주지만, 영상 원본은 링크로 받는 편이 안전합니다.
