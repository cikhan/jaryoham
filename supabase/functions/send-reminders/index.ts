// ============================================================
//  자료함 (Jaryoham) v0.2 — 자동 독촉 Edge Function (Deno)
//  경로: supabase/functions/send-reminders/index.ts
//
//  하는 일 (하루 1회 실행):
//   1. 진행중(active) 요청 중 "미제출 항목이 남은" 것만 추린다.
//   2. 요청별 reminder 설정(email/kakao.on, schedule)과 마감일로
//      오늘이 발송일(D-3 / D-1 / D-0 / D+1)인지 계산한다.
//   3. 이메일은 Resend, 카카오톡은 Solapi 알림톡으로 발송한다.
//   4. 결과를 reminder_logs 에 남겨 같은 날 중복 발송을 막는다.
//
//  필요한 환경변수 (Supabase → Edge Functions → Secrets):
//   RESEND_API_KEY, RESEND_FROM
//   SOLAPI_API_KEY, SOLAPI_API_SECRET, SOLAPI_SENDER
//   KAKAO_PF_ID, KAKAO_TEMPLATE_ID
//   APP_URL  (클라이언트 링크 도메인, 예: https://jaryoham.vercel.app)
//   CRON_SECRET (선택: 외부에서 부를 때 Authorization 검증용)
//  SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 는 Supabase가 자동 주입한다.
// ============================================================

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const STAGE_OFFSET: Record<string, number> = { d3: -3, d1: -1, d0: 0, dp1: 1 };
const STAGE_LABEL: Record<string, { ko: string; en: string }> = {
  d3: { ko: "마감 3일 전", en: "3 days before the deadline" },
  d1: { ko: "마감 하루 전", en: "one day before the deadline" },
  d0: { ko: "마감일", en: "the deadline" },
  dp1: { ko: "마감 다음 날", en: "the day after the deadline" },
};

type Item = {
  id: string;
  label_ko: string;
  label_en: string;
  desc_ko: string | null;
  desc_en: string | null;
  required: boolean;
  position: number;
  status: string;
};

type RequestRow = {
  id: string;
  access_token: string;
  client_name: string;
  client_contact: string | null;
  project_title: string;
  type_key: string;
  lang: "ko" | "en";
  memo: string | null;
  due_date: string | null;
  status: string;
  reminder: {
    email?: { on?: boolean; to?: string; schedule?: string[] };
    kakao?: { on?: boolean; to?: string; schedule?: string[] };
  };
  request_items: Item[];
  reminder_logs: { channel: string; stage: string; sent_on: string }[];
  profiles?: { org_name: string | null; name: string | null; org_phone: string | null; email: string | null };
};

/* ---------------- 날짜 ---------------- */
const pad = (n: number) => String(n).padStart(2, "0");

/** 오늘 날짜를 Asia/Seoul 기준 YYYY-MM-DD 로 */
function todayKST(): string {
  const now = new Date();
  const kst = new Date(now.getTime() + 9 * 3600 * 1000);
  return `${kst.getUTCFullYear()}-${pad(kst.getUTCMonth() + 1)}-${pad(kst.getUTCDate())}`;
}
function addDays(iso: string, n: number): string {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}
function dayDiff(fromISO: string, toISO: string): number {
  const a = new Date(fromISO + "T00:00:00Z").getTime();
  const b = new Date(toISO + "T00:00:00Z").getTime();
  return Math.round((a - b) / 86400000);
}
function fmtDate(iso: string | null, lang: "ko" | "en"): string {
  if (!iso) return "-";
  const [y, m, d] = iso.split("-").map(Number);
  if (lang === "ko") return `${m}월 ${d}일`;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${months[m - 1]} ${d}`;
}
function ddayText(iso: string | null, lang: "ko" | "en"): string {
  if (!iso) return "";
  const d = dayDiff(iso, todayKST());
  if (d < 0) return lang === "ko" ? `${-d}일 지남` : `${-d}d late`;
  if (d === 0) return lang === "ko" ? "오늘 마감" : "due today";
  return lang === "ko" ? `${d}일 남음` : `${d}d left`;
}

/* ---------------- 문구 만들기 ---------------- */
function missingList(items: Item[], lang: "ko" | "en", max = 6): string {
  const miss = items.filter((i) => i.status === "pending" || i.status === "rejected");
  const lines = miss.slice(0, max).map((i) => `· ${lang === "ko" ? i.label_ko : i.label_en}`);
  if (miss.length > max) lines.push(lang === "ko" ? `· 외 ${miss.length - max}개` : `· ${miss.length - max} more`);
  return lines.join("\n");
}
function stageLead(stage: string, lang: "ko" | "en"): string {
  const ko: Record<string, string> = {
    d3: "아직 받지 못한 자료가 있어 미리 안내드립니다.",
    d1: "마감이 하루 앞으로 다가왔습니다.",
    d0: "오늘이 자료 마감일입니다.",
    dp1: "자료 마감일이 지났습니다. 일정에 영향이 가지 않도록 확인 부탁드립니다.",
  };
  const en: Record<string, string> = {
    d3: "A few items are still outstanding, so here is an early reminder.",
    d1: "The deadline is tomorrow.",
    d0: "Today is the deadline for these documents.",
    dp1: "The deadline has passed. Please help us keep the schedule on track.",
  };
  return (lang === "ko" ? ko : en)[stage] ?? ko.d1;
}

function buildEmail(row: RequestRow, stage: string, url: string) {
  const lang = row.lang === "en" ? "en" : "ko";
  const org = row.profiles?.org_name || (lang === "ko" ? "자료함" : "Jaryoham");
  const owner = row.profiles?.name || "";
  const miss = row.request_items.filter((i) => i.status === "pending" || i.status === "rejected");
  const n = miss.length;
  const subject =
    lang === "ko"
      ? `[${org}] ${row.client_name} · ${row.project_title} 자료 요청`
      : `[${org}] ${row.client_name} · ${row.project_title} documents`;
  const text =
    lang === "ko"
      ? `안녕하세요, ${row.client_name} 담당자님.
${org} ${owner}입니다.

'${row.project_title}' 진행을 위해 아래 자료를 아직 기다리고 있습니다. (${n}개)
${stageLead(stage, lang)}

${missingList(row.request_items, lang)}

아래 링크에서 파일을 올려주시면 바로 확인하겠습니다. 앱 설치나 로그인은 필요 없습니다.
${url}

마감: ${fmtDate(row.due_date, lang)} (${ddayText(row.due_date, lang)})

감사합니다.
${org}${owner ? " · " + owner : ""}${row.profiles?.org_phone ? " · " + row.profiles.org_phone : ""}`
      : `Hi ${row.client_name} team,

This is ${owner ? owner + " from " : ""}${org}.

We are still waiting on ${n} item(s) for "${row.project_title}". ${stageLead(stage, lang)}

${missingList(row.request_items, lang)}

Upload them here — no account or app needed:
${url}

Due: ${fmtDate(row.due_date, lang)} (${ddayText(row.due_date, lang)})

Thanks,
${org}${owner ? " · " + owner : ""}${row.profiles?.org_phone ? " · " + row.profiles.org_phone : ""}`;
  const button = lang === "ko" ? "자료 올리기" : "Upload files";
  const html = `<div style="font-family:system-ui,-apple-system,'Apple SD Gothic Neo',sans-serif;font-size:15px;line-height:1.65;color:#0d1526;max-width:560px">
    <div style="font-size:12px;font-weight:800;color:#1d43c9;letter-spacing:.02em">${org}</div>
    <div style="white-space:pre-wrap;margin-top:10px">${escapeHtml(text.split("\n\n").slice(0, -2).join("\n\n"))}</div>
    <a href="${url}" style="display:inline-block;margin-top:18px;background:#2f5bea;color:#fff;text-decoration:none;font-weight:800;font-size:14px;padding:11px 20px;border-radius:10px">${button}</a>
    <div style="margin-top:16px;font-size:12px;color:#68738a">${
      lang === "ko" ? `마감 ${fmtDate(row.due_date, lang)} (${ddayText(row.due_date, lang)})` : `Due ${fmtDate(row.due_date, lang)} (${ddayText(row.due_date, lang)})`
    }</div>
    <div style="margin-top:16px;font-size:12px;color:#68738a">${escapeHtml(`${org}${owner ? " · " + owner : ""}${row.profiles?.org_phone ? " · " + row.profiles.org_phone : ""}`)}</div>
    <div style="margin-top:22px;font-size:11px;color:#9aa3b6">${lang === "ko" ? "이 메일은 자료함에서 자동으로 발송되었습니다." : "Sent automatically by Jaryoham."}</div>
  </div>`;
  return { subject, text, html };
}

function buildKakao(row: RequestRow, stage: string, url: string) {
  const lang = row.lang === "en" ? "en" : "ko";
  const org = row.profiles?.org_name || (lang === "ko" ? "자료함" : "Jaryoham");
  const miss = row.request_items.filter((i) => i.status === "pending" || i.status === "rejected");
  const body =
    lang === "ko"
      ? `${row.client_name} 담당자님, ${org}입니다.\n\n'${row.project_title}' 자료 중 ${miss.length}개가 아직 도착하지 않았습니다.\n${stageLead(stage, lang)}\n\n${missingList(row.request_items, lang, 4)}\n\n마감 ${fmtDate(row.due_date, lang)} (${ddayText(row.due_date, lang)})`
      : `${row.client_name} team, this is ${org}.\n\n${miss.length} item(s) for "${row.project_title}" have not arrived yet.\n${stageLead(stage, lang)}\n\n${missingList(row.request_items, lang, 4)}\n\nDue ${fmtDate(row.due_date, lang)} (${ddayText(row.due_date, lang)})`;
  // 알림톡 템플릿 변수 (#{...}) — 카카오 채널에 등록한 템플릿과 이름을 맞춰야 합니다.
  return {
    variables: {
      "#{고객명}": row.client_name,
      "#{프로젝트}": row.project_title,
      "#{미제출수}": String(miss.length),
      "#{안내문구}": body,
      "#{링크}": url,
      "#{마감일}": fmtDate(row.due_date, lang),
    },
    fallbackText: `${body}\n${url}`,
  };
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
}

/* ---------------- 발송 어댑터 ---------------- */
async function sendEmail(to: string, subject: string, html: string, text: string) {
  const key = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("RESEND_FROM") || "Jaryoham <onboarding@resend.dev>";
  if (!key) throw new Error("RESEND_API_KEY missing");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [to], subject, html, text }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`resend ${res.status}: ${JSON.stringify(data)}`);
  return String(data.id ?? "");
}

/** Solapi HMAC 서명 헤더 */
async function solapiAuthHeader(): Promise<string> {
  const apiKey = Deno.env.get("SOLAPI_API_KEY")!;
  const apiSecret = Deno.env.get("SOLAPI_API_SECRET")!;
  const date = new Date().toISOString();
  const salt = crypto.randomUUID().replace(/-/g, "");
  const enc = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw", enc.encode(apiSecret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", cryptoKey, enc.encode(date + salt));
  const signature = Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
  return `HMAC-SHA256 apiKey=${apiKey}, date=${date}, salt=${salt}, signature=${signature}`;
}

async function sendKakao(to: string, variables: Record<string, string>, fallbackText: string) {
  const pfId = Deno.env.get("KAKAO_PF_ID");
  const templateId = Deno.env.get("KAKAO_TEMPLATE_ID");
  const sender = Deno.env.get("SOLAPI_SENDER");
  if (!pfId || !templateId || !sender) throw new Error("kakao env missing (KAKAO_PF_ID/KAKAO_TEMPLATE_ID/SOLAPI_SENDER)");
  if (!Deno.env.get("SOLAPI_API_KEY")) throw new Error("SOLAPI_API_KEY missing");

  const auth = await solapiAuthHeader();
  const res = await fetch("https://api.solapi.com/messages/v4/send", {
    method: "POST",
    headers: { Authorization: auth, "Content-Type": "application/json" },
    body: JSON.stringify({
      message: {
        to: to.replace(/[^0-9]/g, ""),
        from: sender.replace(/[^0-9]/g, ""),
        text: fallbackText,
        kakaoOptions: {
          pfId,
          templateId,
          variables,
          disableSms: false, // 알림톡 실패 시 문자 대체 발송
        },
      },
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`solapi ${res.status}: ${JSON.stringify(data)}`);
  return String((data as any)?.groupId ?? (data as any)?.messageId ?? "");
}

/* ---------------- 메인 ---------------- */
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*" } });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const appUrl = (Deno.env.get("APP_URL") || "https://jaryoham.app").replace(/\/+$/, "");
  const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

  let body: { today?: string; request_id?: string; dry_run?: boolean } = {};
  try { body = await req.json(); } catch { /* cron 은 바디 없이 호출 */ }

  const today = body.today || todayKST();
  const dryRun = !!body.dry_run;

  const summary = { today, checked: 0, sent: 0, skipped: 0, failed: 0, details: [] as any[] };

  try {
    let q = db
      .from("requests")
      .select("*, request_items(*), reminder_logs(channel, stage, sent_on), profiles(org_name, name, org_phone, email)")
      .eq("status", "active")
      .not("due_date", "is", null);
    if (body.request_id) q = q.eq("id", body.request_id);

    const { data: rows, error } = await q;
    if (error) throw error;

    for (const row of (rows || []) as RequestRow[]) {
      summary.checked++;
      const missing = (row.request_items || []).filter((i) => i.status === "pending" || i.status === "rejected");
      if (!missing.length) { summary.skipped++; continue; }          // 다 받았으면 독촉하지 않음
      if (!row.due_date) { summary.skipped++; continue; }

      const url = `${appUrl}/#/c/${row.access_token}`;

      for (const channel of ["email", "kakao"] as const) {
        const cfg = row.reminder?.[channel];
        if (!cfg?.on || !cfg.to) continue;
        const schedule = cfg.schedule || [];
        for (const stage of schedule) {
          if (STAGE_OFFSET[stage] === undefined) continue;
          const sendDate = addDays(row.due_date, STAGE_OFFSET[stage]);
          if (sendDate !== today) continue;                          // 오늘이 이 단계의 발송일이 아님

          const already = (row.reminder_logs || []).some(
            (l) => l.channel === channel && l.stage === stage && l.sent_on === today,
          );
          if (already) { summary.skipped++; continue; }              // 같은 날 중복 방지

          try {
            let providerId = "";
            if (!dryRun) {
              if (channel === "email") {
                const m = buildEmail(row, stage, url);
                providerId = await sendEmail(cfg.to, m.subject, m.html, m.text);
              } else {
                const k = buildKakao(row, stage, url);
                providerId = await sendKakao(cfg.to, k.variables, k.fallbackText);
              }
            }
            summary.sent++;
            summary.details.push({ request: row.id, channel, stage, to: cfg.to, providerId });
            if (!dryRun) {
              await db.from("reminder_logs").insert({
                request_id: row.id, channel, stage, sent_on: today,
                status: "sent", provider_id: providerId || null,
              });
            }
          } catch (e) {
            summary.failed++;
            const msg = e instanceof Error ? e.message : String(e);
            summary.details.push({ request: row.id, channel, stage, error: msg });
            if (!dryRun) {
              await db.from("reminder_logs").insert({
                request_id: row.id, channel, stage, sent_on: today,
                status: "failed", error: msg.slice(0, 500),
              }).then(() => { /* unique 충돌은 무시 */ }, () => { /* noop */ });
            }
          }
        }
      }
    }

    return new Response(JSON.stringify({ ok: true, ...summary }), {
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return new Response(JSON.stringify({ ok: false, error: msg, ...summary }), {
      status: 500,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
    });
  }
});

/* ============================================================
   배포 예시
   ------------------------------------------------------------
   supabase functions deploy send-reminders --no-verify-jwt
   supabase secrets set RESEND_API_KEY=re_xxx RESEND_FROM="자료함 <remind@mydomain.com>"
   supabase secrets set APP_URL=https://jaryoham.vercel.app

   수동 테스트:
   curl -X POST "$SUPABASE_URL/functions/v1/send-reminders" \
     -H "Authorization: Bearer $SERVICE_ROLE_KEY" \
     -H "Content-Type: application/json" \
     -d '{"dry_run": true}'
   ============================================================ */
