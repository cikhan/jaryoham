-- ============================================================
--  자료함 (Jaryoham) v0.2 — Supabase 스키마
--  Supabase Dashboard → SQL Editor 에서 이 파일을 통째로 실행하세요.
--  순서: 확장 → 테이블 → 인덱스 → 트리거 → RLS → RPC → Storage → 정리(cron)
-- ============================================================

-- 0) 확장 ------------------------------------------------------
create extension if not exists "pgcrypto";      -- gen_random_uuid()

-- pg_cron: 매일 밤 파일 정리를 예약합니다. 권한/플랜 문제로 설치할 수 없어도
-- 나머지 스키마는 그대로 적용되도록 감싸 둡니다. (Dashboard → Database → Extensions 에서 직접 켜도 됩니다)
do $$
begin
  create extension if not exists "pg_cron" with schema extensions;
exception when others then
  raise notice 'pg_cron 을 만들지 못했습니다(무시하고 계속): %', sqlerrm;
end $$;

-- 1) 프로필 ----------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users on delete cascade,
  email       text,
  name        text,               -- 담당자 이름
  org_name    text,               -- 스튜디오/회사 이름
  org_phone   text,
  plan        text not null default 'free' check (plan in ('free','standard','pro')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- 2) 요청 ------------------------------------------------------
create table if not exists public.requests (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null references auth.users on delete cascade,
  access_token   text not null unique
                 default translate(encode(gen_random_bytes(24), 'base64'), '+/=', '-_'),
  client_name    text not null,
  client_contact text,
  project_title  text not null,
  type_key       text not null default 'branding'
                 check (type_key in ('branding','web','video','marketing','tax','labor')),
  lang           text not null default 'ko' check (lang in ('ko','en')),
  memo           text,
  due_date       date,
  status         text not null default 'active' check (status in ('active','completed','archived')),
  reminder       jsonb not null default jsonb_build_object(
                   'email', jsonb_build_object('on', true,  'to', '', 'schedule', jsonb_build_array('d3','d1','d0')),
                   'kakao', jsonb_build_object('on', false, 'to', '', 'schedule', jsonb_build_array('d1','d0'))
                 ),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  completed_at   timestamptz
);
create index if not exists requests_owner_idx on public.requests(owner_id, status);
create index if not exists requests_due_idx   on public.requests(due_date);

-- 3) 요청 항목 --------------------------------------------------
create table if not exists public.request_items (
  id           uuid primary key default gen_random_uuid(),
  request_id   uuid not null references public.requests on delete cascade,
  category     text,
  label_ko     text not null,
  label_en     text not null,
  desc_ko      text default '',
  desc_en      text default '',
  required     boolean not null default false,
  position     int not null default 0,
  status       text not null default 'pending'
               check (status in ('pending','submitted','approved','rejected')),
  review_note  text,
  reviewed_at  timestamptz,
  created_at   timestamptz not null default now()
);
create index if not exists request_items_request_idx on public.request_items(request_id, position);
create index if not exists request_items_status_idx  on public.request_items(request_id, status);

-- 4) 제출 파일 --------------------------------------------------
create table if not exists public.submissions (
  id           uuid primary key default gen_random_uuid(),
  request_id   uuid not null references public.requests on delete cascade,
  item_id      uuid not null references public.request_items on delete cascade,
  file_name    text not null,
  file_size    bigint not null default 0,
  mime_type    text,
  storage_path text not null,
  uploaded_at  timestamptz not null default now()
);
create index if not exists submissions_request_idx on public.submissions(request_id);
create index if not exists submissions_item_idx    on public.submissions(item_id);

-- 5) 독촉 발송 기록 ---------------------------------------------
create table if not exists public.reminder_logs (
  id           uuid primary key default gen_random_uuid(),
  request_id   uuid not null references public.requests on delete cascade,
  channel      text not null check (channel in ('email','kakao')),
  stage        text not null check (stage in ('d3','d1','d0','dp1')),
  sent_on      date not null default current_date,
  status       text not null default 'sent' check (status in ('sent','failed','test','simulated')),
  provider_id  text,
  error        text,
  created_at   timestamptz not null default now(),
  -- 같은 요청·채널·단계는 하루에 한 번만 (중복 발송 방지)
  unique (request_id, channel, stage, sent_on)
);

-- 6) updated_at 트리거 ------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists requests_touch on public.requests;
create trigger requests_touch before update on public.requests
  for each row execute function public.touch_updated_at();

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- 7) 새 사용자 프로필 자동 생성 --------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, org_name)
  values (new.id, new.email, split_part(coalesce(new.email,''), '@', 1))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================
--  8) RLS — 보내는 사람은 자기 요청만, 클라이언트는 토큰 RPC로만
-- ============================================================
alter table public.profiles      enable row level security;
alter table public.requests      enable row level security;
alter table public.request_items enable row level security;
alter table public.submissions   enable row level security;
alter table public.reminder_logs enable row level security;

-- profiles
drop policy if exists profiles_self on public.profiles;
create policy profiles_self on public.profiles
  for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- requests
drop policy if exists requests_owner on public.requests;
create policy requests_owner on public.requests
  for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- request_items (요청 소유자만)
drop policy if exists items_owner on public.request_items;
create policy items_owner on public.request_items
  for all to authenticated
  using (exists (select 1 from public.requests r where r.id = request_id and r.owner_id = auth.uid()))
  with check (exists (select 1 from public.requests r where r.id = request_id and r.owner_id = auth.uid()));

-- submissions
drop policy if exists submissions_owner on public.submissions;
create policy submissions_owner on public.submissions
  for all to authenticated
  using (exists (select 1 from public.requests r where r.id = request_id and r.owner_id = auth.uid()))
  with check (exists (select 1 from public.requests r where r.id = request_id and r.owner_id = auth.uid()));

-- reminder_logs
drop policy if exists reminder_logs_owner on public.reminder_logs;
create policy reminder_logs_owner on public.reminder_logs
  for all to authenticated
  using (exists (select 1 from public.requests r where r.id = request_id and r.owner_id = auth.uid()))
  with check (exists (select 1 from public.requests r where r.id = request_id and r.owner_id = auth.uid()));

-- 익명(anon)에게는 테이블 권한 자체를 주지 않습니다.
-- 클라이언트는 아래 SECURITY DEFINER 함수로만 접근합니다.
revoke all on public.requests, public.request_items, public.submissions, public.reminder_logs from anon;

-- ============================================================
--  9) 클라이언트용 RPC (토큰 보유자만)
-- ============================================================
-- 9-1) 토큰으로 요청 + 제출 파일 목록 조회
create or replace function public.client_request(p_token text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_req  public.requests;
  v_items jsonb;
  v_subs  jsonb;
begin
  select * into v_req from public.requests
   where access_token = p_token and status <> 'archived';
  if not found then
    return null;
  end if;

  select coalesce(jsonb_agg(to_jsonb(i) order by i.position), '[]'::jsonb) into v_items
    from public.request_items i where i.request_id = v_req.id;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', s.id, 'item_id', s.item_id, 'file_name', s.file_name,
           'file_size', s.file_size, 'mime_type', s.mime_type,
           'storage_path', s.storage_path, 'uploaded_at', s.uploaded_at) order by s.uploaded_at), '[]'::jsonb) into v_subs
    from public.submissions s where s.request_id = v_req.id;

  return jsonb_build_object(
    'request', to_jsonb(v_req) || jsonb_build_object('request_items', v_items),
    'submissions', v_subs
  );
end $$;

-- 9-2) 클라이언트가 파일 업로드 후 제출 등록
create or replace function public.client_submit(
  p_token       text,
  p_item_id     uuid,
  p_file_name   text,
  p_file_size   bigint,
  p_mime        text,
  p_storage_path text
) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_req public.requests;
  v_item public.request_items;
begin
  select * into v_req from public.requests
   where access_token = p_token and status <> 'archived';
  if not found then raise exception 'invalid token'; end if;

  select * into v_item from public.request_items
   where id = p_item_id and request_id = v_req.id;
  if not found then raise exception 'invalid item'; end if;
  if p_storage_path not like v_req.id::text || '/%' then raise exception 'invalid path'; end if;

  insert into public.submissions (request_id, item_id, file_name, file_size, mime_type, storage_path)
  values (v_req.id, p_item_id, p_file_name, coalesce(p_file_size,0), p_mime, p_storage_path);

  update public.request_items
     set status = 'submitted', review_note = null, reviewed_at = null
   where id = p_item_id;

  update public.requests set status = 'active' where id = v_req.id and status = 'completed';
end $$;

-- 9-3) 파일 없이 "이미 보냈어요" 처리
create or replace function public.client_mark_done(p_token text, p_item_id uuid, p_done boolean)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_req public.requests;
  v_files int;
begin
  select * into v_req from public.requests
   where access_token = p_token and status <> 'archived';
  if not found then raise exception 'invalid token'; end if;
  if not exists (select 1 from public.request_items where id = p_item_id and request_id = v_req.id) then
    raise exception 'invalid item';
  end if;

  select count(*) into v_files from public.submissions where item_id = p_item_id;

  update public.request_items
     set status = case when p_done or v_files > 0 then 'submitted' else 'pending' end
   where id = p_item_id and status <> 'approved';
end $$;

-- 9-4) 클라이언트용 짧은 서명 URL (선택: 읽기는 소유자만 허용하므로 보통 사용 안 함)
revoke all on function public.client_request(text) from public;
revoke all on function public.client_submit(text, uuid, text, bigint, text, text) from public;
grant execute on function public.client_request(text) to anon, authenticated;
grant execute on function public.client_submit(text, uuid, text, bigint, text, text) to anon, authenticated;
grant execute on function public.client_mark_done(text, uuid, boolean) to anon, authenticated;

-- ============================================================
-- 10) Storage — 비공개 버킷 + 정책
-- ============================================================
insert into storage.buckets (id, name, public, file_size_limit)
values ('jaryoham-files', 'jaryoham-files', false, 52428800)   -- 50MB
on conflict (id) do update set public = false, file_size_limit = 52428800;

-- 10-1) 클라이언트(anon) 업로드: <request_id>/incoming/... 경로만
drop policy if exists "jaryoham client upload" on storage.objects;
create policy "jaryoham client upload" on storage.objects
  for insert to anon, authenticated
  with check (
    bucket_id = 'jaryoham-files'
    and split_part(name, '/', 2) = 'incoming'
    and exists (
      select 1 from public.requests r
       where r.id::text = split_part(name, '/', 1)
         and r.status <> 'archived'
    )
  );

-- 10-2) 소유자 읽기/서명 URL/삭제: 자기 요청 폴더만
drop policy if exists "jaryoham owner read" on storage.objects;
create policy "jaryoham owner read" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'jaryoham-files'
    and exists (
      select 1 from public.requests r
       where r.id::text = split_part(name, '/', 1)
         and r.owner_id = auth.uid()
    )
  );

drop policy if exists "jaryoham owner delete" on storage.objects;
create policy "jaryoham owner delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'jaryoham-files'
    and exists (
      select 1 from public.requests r
       where r.id::text = split_part(name, '/', 1)
         and r.owner_id = auth.uid()
    )
  );

-- ============================================================
-- 11) 보관 정책 — 완료/마감 후 30일(무료) · 90일(Pro) 자동 정리
-- ============================================================
create or replace function public.retention_days(p_owner uuid)
returns int language sql stable as $$
  select case when coalesce((select plan from public.profiles where id = p_owner), 'free') = 'pro'
              then 90 else 30 end;
$$;

create or replace function public.cleanup_expired_submissions()
returns int
language plpgsql security definer set search_path = public as $$
declare
  v_deleted int := 0;
begin
  -- 1) 보관 기간이 지난 요청의 Storage 객체 삭제
  delete from storage.objects o
   using public.requests r
   where o.bucket_id = 'jaryoham-files'
     and o.name like r.id::text || '/%'
     and public.retention_days(r.owner_id) <= (
           current_date - coalesce(r.completed_at::date, r.due_date, r.created_at::date))
     and (r.status = 'completed' or (r.due_date is not null and r.due_date < current_date - public.retention_days(r.owner_id)));
  get diagnostics v_deleted = row_count;

  -- 2) 제출 기록 삭제
  delete from public.submissions s
   using public.requests r
   where s.request_id = r.id
     and public.retention_days(r.owner_id) <= (
           current_date - coalesce(r.completed_at::date, r.due_date, r.created_at::date))
     and (r.status = 'completed' or (r.due_date is not null and r.due_date < current_date - public.retention_days(r.owner_id)));

  -- 3) 항목 상태를 미제출로 되돌려 화면이 비지 않게
  update public.request_items i
     set status = 'pending', review_note = null
    from public.requests r
   where i.request_id = r.id
     and i.status in ('submitted','approved')
     and not exists (select 1 from public.submissions s where s.item_id = i.id)
     and public.retention_days(r.owner_id) <= (
           current_date - coalesce(r.completed_at::date, r.due_date, r.created_at::date));

  return v_deleted;
end $$;

-- 매일 04:10 (KST 기준 13:10 UTC) 정리 실행  ※ 04:10 KST = 19:10 UTC 전날 → 아래 식은 UTC 19:10
do $$
begin
  perform cron.unschedule('jaryoham-cleanup')
   where exists (select 1 from cron.job where jobname = 'jaryoham-cleanup');
  perform cron.schedule('jaryoham-cleanup', '10 19 * * *',
                        $cron$select public.cleanup_expired_submissions();$cron$);
exception when others then
  raise notice 'pg_cron 예약을 건너뜁니다: %', sqlerrm;
end $$;

-- ============================================================
-- 12) 자동 독촉 — 매일 09:00 KST (00:00 UTC) Edge Function 호출
--     아래 URL·anon key 를 본인 프로젝트 값으로 바꾼 뒤 실행하세요.
-- ============================================================
-- select cron.schedule(
--   'jaryoham-reminders',
--   '0 0 * * *',
--   $$
--   select net.http_post(
--     url     := 'https://<PROJECT-REF>.supabase.co/functions/v1/send-reminders',
--     headers := jsonb_build_object(
--                  'Content-Type','application/json',
--                  'Authorization','Bearer <SERVICE_ROLE_KEY>'
--                ),
--     body    := '{}'::jsonb
--   );
--   $$
-- );
-- ※ net.http_post 를 쓰려면 Database → Extensions 에서 pg_net 을 켜야 합니다.

-- ============================================================
-- 13) 확인용 쿼리
-- ============================================================
-- select * from public.requests order by created_at desc limit 5;
-- select * from public.request_items where request_id = '<uuid>' order by position;
-- select public.client_request('<access_token>');
-- select public.cleanup_expired_submissions();
