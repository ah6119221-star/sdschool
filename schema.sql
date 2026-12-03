-- =====================================================================
-- <cipher school/> — منظومة الدروس الخصوصية
-- schema.sql — جاهز للتنفيذ في Supabase SQL Editor (شغّله كاملاً مرة واحدة)
-- الجداول + RLS + Triggers + Views + دوال RPC
-- =====================================================================

create extension if not exists pgcrypto;

-- =====================================================================
-- 0) دوال مساعدة
-- =====================================================================

-- هل المستخدم الحالي أدمن؟ (security definer لتجنب تكرار RLS)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- =====================================================================
-- 1) الجداول
-- =====================================================================

-- 1.1 profiles
create table if not exists public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  role          text not null default 'student'
                  check (role in ('student','teacher','admin')),
  full_name     text not null default '',
  gender        text check (gender in ('أستاذ','أستاذة','طالب','طالبة')),
  headline      text default '',
  city          text default '',
  neighborhood  text default '',
  stage         text default '',
  phone         text default '',          -- خاص ومحمي (لا يظهر للعامة أبداً)
  created_at    timestamptz not null default now()
);

-- 1.2 teacher_profiles
-- شكل pricing المقترح:
-- {
--   "online":    { "apps": { "telegram": {"individual":0,"group":0},
--                            "meet":     {"individual":0,"group":0} } },
--   "atTeacher": { "individual":0, "group":0 },
--   "atStudent": { "individual":0, "group":0 }
-- }
create table if not exists public.teacher_profiles (
  user_id             uuid primary key references public.profiles(id) on delete cascade,
  workplace           text default '',
  experience          text default '',
  qualification       text default '',
  cv                  text default '',
  stages              text[] not null default '{}',
  subjects            text[] not null default '{}',
  availability_text   text default '',
  availability_status text not null default 'available'
                        check (availability_status in ('available','busy','unavailable')),
  verified            boolean not null default false,
  visible             boolean not null default false,
  rating              numeric(2,1) not null default 5.0
                        check (rating >= 0 and rating <= 5),
  completed_sessions  integer not null default 0 check (completed_sessions >= 0),
  pricing             jsonb not null default '{
    "online":    {"apps":{"telegram":{"individual":0,"group":0},"meet":{"individual":0,"group":0}}},
    "atTeacher": {"individual":0,"group":0},
    "atStudent": {"individual":0,"group":0}
  }'::jsonb
);

-- 1.3 group_sessions
create table if not exists public.group_sessions (
  id              uuid primary key default gen_random_uuid(),
  teacher_id      uuid references public.profiles(id) on delete set null,
  teacher_name    text not null default '',
  subject         text not null default '',
  stage           text not null default '',
  title           text not null default '',
  mode            text not null default 'online',     -- online | at_teacher | ...
  location_or_app text default '',
  date_time       timestamptz,
  price_per_seat  numeric(12,2) not null default 0 check (price_per_seat >= 0),
  total_seats     integer not null default 10 check (total_seats >= 0),
  booked_seats    integer not null default 0 check (booked_seats >= 0),
  status          text not null default 'open'
                    check (status in ('open','full','closed')),
  created_at      timestamptz not null default now()
);

-- 1.4 bookings
create table if not exists public.bookings (
  id                uuid primary key default gen_random_uuid(),
  code              text unique,                       -- مثل CS-4821 (يُولَّد تلقائياً)
  student_id        uuid not null references public.profiles(id) on delete cascade,
  teacher_id        uuid references public.profiles(id) on delete set null,
  student_name      text not null default '',
  teacher_name      text not null default '',
  subject           text not null default '',
  lesson_type       text not null default '',          -- وصف: أونلاين/تليجرام/فردي...
  sessions_count    integer not null default 1 check (sessions_count > 0),
  teacher_amount    numeric(12,2) not null default 0,
  commission_amount numeric(12,2) not null default 0,
  total_price       numeric(12,2) not null default 0 check (total_price >= 0),
  status            text not null default 'pending'
                      check (status in ('pending','in_progress','approved','completed','cancelled')),
  admin_note        text,
  details           jsonb not null default '{}'::jsonb, -- تفاصيل إضافية (الوضع، التطبيق، الموقع، مقعد جماعي...)
  created_at        timestamptz not null default now()
);

-- 1.5 favorites
create table if not exists public.favorites (
  student_id  uuid not null references public.profiles(id) on delete cascade,
  teacher_id  uuid not null references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (student_id, teacher_id)
);

-- 1.6 app_settings (صف واحد فقط)
create table if not exists public.app_settings (
  id                   integer primary key default 1 check (id = 1),
  currency             text not null default 'ج.س',
  commission_type      text not null default 'percentage'
                         check (commission_type in ('percentage','fixed')),
  commission_value     numeric(12,4) not null default 0.05 check (commission_value >= 0),
  commission_label     text not null default 'عمولة الوسيط',
  announcement_enabled boolean not null default false,
  announcement_text    text not null default ''
);

insert into public.app_settings (id) values (1) on conflict (id) do nothing;

-- فهارس
create index if not exists idx_teacher_visible   on public.teacher_profiles (visible, verified);
create index if not exists idx_bookings_student  on public.bookings (student_id, created_at desc);
create index if not exists idx_bookings_teacher  on public.bookings (teacher_id);
create index if not exists idx_groups_status     on public.group_sessions (status, date_time);
create index if not exists idx_fav_student       on public.favorites (student_id);

-- =====================================================================
-- 2) Triggers
-- =====================================================================

-- 2.1 إنشاء الملف الشخصي تلقائياً عند التسجيل
-- (يقرأ role / full_name / gender / phone / city / stage من raw_user_meta_data)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role   text;
  v_gender text;
begin
  v_role := coalesce(new.raw_user_meta_data->>'role', 'student');
  if v_role not in ('student','teacher') then
    v_role := 'student';                 -- لا أحد يصبح admin من التسجيل
  end if;

  v_gender := new.raw_user_meta_data->>'gender';
  if v_gender is null or v_gender not in ('أستاذ','أستاذة','طالب','طالبة') then
    v_gender := case when v_role = 'teacher' then 'أستاذ' else 'طالب' end;
  end if;

  insert into public.profiles (id, role, full_name, gender, phone, city, stage)
  values (
    new.id,
    v_role,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    v_gender,
    coalesce(new.raw_user_meta_data->>'phone', ''),
    coalesce(new.raw_user_meta_data->>'city', ''),
    coalesce(new.raw_user_meta_data->>'stage', '')
  )
  on conflict (id) do nothing;

  if v_role = 'teacher' then
    insert into public.teacher_profiles (user_id) values (new.id)
    on conflict (user_id) do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2.2 منع تصعيد الصلاحيات في profiles
create or replace function public.guard_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- SQL Editor / service role (auth.uid() = null) والأدمن مسموح لهم
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.role not in ('student','teacher') then
      new.role := 'student';
    end if;
  else
    new.role := old.role;     -- ممنوع تغيير الدور
    new.id   := old.id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_profile on public.profiles;
create trigger trg_guard_profile
  before insert or update on public.profiles
  for each row execute function public.guard_profile();

-- 2.3 منع الأستاذ من تعديل verified / visible / rating / completed_sessions
create or replace function public.guard_teacher_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.verified := false;
    new.visible := false;
    new.rating := 5.0;
    new.completed_sessions := 0;
  else
    new.verified := old.verified;
    new.visible := old.visible;
    new.rating := old.rating;
    new.completed_sessions := old.completed_sessions;
    new.user_id := old.user_id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_teacher_profile on public.teacher_profiles;
create trigger trg_guard_teacher_profile
  before insert or update on public.teacher_profiles
  for each row execute function public.guard_teacher_profile();

-- 2.4 الحصص الجماعية: ضبط المقاعد وإغلاق تلقائي عند الامتلاء
create or replace function public.normalize_group_session()
returns trigger
language plpgsql
as $$
begin
  if new.booked_seats < 0 then new.booked_seats := 0; end if;
  if new.booked_seats > new.total_seats then new.booked_seats := new.total_seats; end if;

  if new.status <> 'closed' then
    if new.booked_seats >= new.total_seats then
      new.status := 'full';
    else
      new.status := 'open';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_normalize_group_session on public.group_sessions;
create trigger trg_normalize_group_session
  before insert or update on public.group_sessions
  for each row execute function public.normalize_group_session();

-- 2.5 الحجوزات: كود تتبع + أسماء + عمولة + منع التلاعب بالحالة
create or replace function public.prepare_booking()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  s        public.app_settings%rowtype;
  v_try    integer := 0;
  v_code   text;
  v_admin  boolean;
begin
  v_admin := (auth.uid() is null) or public.is_admin();

  if not v_admin then
    new.student_id  := auth.uid();
    new.status      := 'pending';
    new.admin_note  := null;
    -- يجب أن يكون الأستاذ ظاهراً فعلاً في المنصة
    if not exists (
      select 1 from public.teacher_profiles
      where user_id = new.teacher_id and visible = true
    ) then
      raise exception 'الأستاذ غير متاح للحجز';
    end if;
  end if;

  -- الأسماء من الملفات الشخصية
  if coalesce(new.student_name,'') = '' or not v_admin then
    select full_name into new.student_name from public.profiles where id = new.student_id;
  end if;
  if coalesce(new.teacher_name,'') = '' or not v_admin then
    select full_name into new.teacher_name from public.profiles where id = new.teacher_id;
  end if;

  -- العمولة من app_settings
  if not v_admin or (new.commission_amount = 0 and new.teacher_amount = 0) then
    select * into s from public.app_settings where id = 1;
    if s.commission_type = 'percentage' then
      new.commission_amount := round(new.total_price * s.commission_value, 2);
    else
      new.commission_amount := least(s.commission_value, new.total_price);
    end if;
    new.teacher_amount := new.total_price - new.commission_amount;
  end if;

  -- كود التتبع CS-XXXX
  if new.code is null or new.code = '' then
    loop
      v_try := v_try + 1;
      if v_try <= 30 then
        v_code := 'CS-' || lpad((floor(random() * 9000) + 1000)::int::text, 4, '0');
      else
        v_code := 'CS-' || lpad((floor(random() * 90000) + 10000)::int::text, 5, '0');
      end if;
      exit when not exists (select 1 from public.bookings where code = v_code);
    end loop;
    new.code := v_code;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_prepare_booking on public.bookings;
create trigger trg_prepare_booking
  before insert on public.bookings
  for each row execute function public.prepare_booking();

-- 2.6 الحجوزات: الطالب لا يستطيع إلا إلغاء حجز قيد المراجعة
create or replace function public.guard_booking_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  if old.status = 'pending' and new.status = 'cancelled' then
    -- نسمح بتغيير الحالة فقط
    new.id := old.id;
    new.code := old.code;
    new.student_id := old.student_id;
    new.teacher_id := old.teacher_id;
    new.student_name := old.student_name;
    new.teacher_name := old.teacher_name;
    new.subject := old.subject;
    new.lesson_type := old.lesson_type;
    new.sessions_count := old.sessions_count;
    new.teacher_amount := old.teacher_amount;
    new.commission_amount := old.commission_amount;
    new.total_price := old.total_price;
    new.admin_note := old.admin_note;
    new.details := old.details;
    new.created_at := old.created_at;
    return new;
  end if;

  return old;   -- أي تعديل آخر يُتجاهل
end;
$$;

drop trigger if exists trg_guard_booking_update on public.bookings;
create trigger trg_guard_booking_update
  before update on public.bookings
  for each row execute function public.guard_booking_update();

-- 2.7 عند اكتمال الحجز: زيادة عدد الحصص المكتملة للأستاذ تلقائياً
create or replace function public.on_booking_completed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'completed' and old.status is distinct from 'completed'
     and new.teacher_id is not null then
    update public.teacher_profiles
       set completed_sessions = completed_sessions + new.sessions_count
     where user_id = new.teacher_id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_booking_completed on public.bookings;
create trigger trg_booking_completed
  after update on public.bookings
  for each row execute function public.on_booking_completed();

-- =====================================================================
-- 3) دالة حجز مقعد في حصة جماعية (ذرّية وآمنة)
-- =====================================================================
create or replace function public.book_group_seat(p_session_id uuid)
returns public.group_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  g public.group_sessions%rowtype;
begin
  if auth.uid() is null then
    raise exception 'يجب تسجيل الدخول أولاً';
  end if;

  select * into g from public.group_sessions where id = p_session_id for update;
  if not found then
    raise exception 'الحصة غير موجودة';
  end if;
  if g.status <> 'open' or g.booked_seats >= g.total_seats then
    raise exception 'اكتملت المقاعد';
  end if;

  update public.group_sessions
     set booked_seats = booked_seats + 1
   where id = p_session_id
   returning * into g;

  return g;
end;
$$;

grant execute on function public.book_group_seat(uuid) to authenticated;

-- =====================================================================
-- 4) عرض عام للأساتذة (بدون عمود phone إطلاقاً)
-- =====================================================================
drop view if exists public.public_teachers;
create view public.public_teachers as
select
  t.user_id,
  p.full_name,
  p.gender,
  p.headline,
  p.city,
  p.neighborhood,
  t.workplace,
  t.experience,
  t.qualification,
  t.cv,
  t.stages,
  t.subjects,
  t.availability_text,
  t.availability_status,
  t.verified,
  t.rating,
  t.completed_sessions,
  t.pricing
from public.teacher_profiles t
join public.profiles p on p.id = t.user_id
where t.visible = true;

-- =====================================================================
-- 5) Row Level Security
-- =====================================================================
alter table public.profiles          enable row level security;
alter table public.teacher_profiles  enable row level security;
alter table public.group_sessions    enable row level security;
alter table public.bookings          enable row level security;
alter table public.favorites         enable row level security;
alter table public.app_settings      enable row level security;

-- صلاحيات الجداول: منع الزائر (anon) من الجداول الحساسة
revoke all on public.profiles, public.teacher_profiles,
              public.bookings, public.favorites from anon;
revoke all on public.public_teachers from public;
grant select on public.public_teachers to anon, authenticated;
grant select on public.app_settings, public.group_sessions to anon, authenticated;

-- ---------- profiles ----------
drop policy if exists "profiles_select_own"   on public.profiles;
drop policy if exists "profiles_insert_own"   on public.profiles;
drop policy if exists "profiles_update_own"   on public.profiles;
drop policy if exists "profiles_admin_all"    on public.profiles;

create policy "profiles_select_own" on public.profiles
  for select to authenticated using (id = auth.uid());
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check (id = auth.uid());
create policy "profiles_update_own" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "profiles_admin_all"  on public.profiles
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- teacher_profiles ----------
-- لا توجد قراءة عامة مباشرة: العامة تستخدم public_teachers
drop policy if exists "tp_select_own"  on public.teacher_profiles;
drop policy if exists "tp_insert_own"  on public.teacher_profiles;
drop policy if exists "tp_update_own"  on public.teacher_profiles;
drop policy if exists "tp_admin_all"   on public.teacher_profiles;

create policy "tp_select_own" on public.teacher_profiles
  for select to authenticated using (user_id = auth.uid());
create policy "tp_insert_own" on public.teacher_profiles
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.profiles where id = auth.uid() and role = 'teacher')
  );
create policy "tp_update_own" on public.teacher_profiles
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "tp_admin_all"  on public.teacher_profiles
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- group_sessions ----------
drop policy if exists "gs_public_read" on public.group_sessions;
drop policy if exists "gs_admin_all"   on public.group_sessions;

create policy "gs_public_read" on public.group_sessions
  for select to anon, authenticated
  using (status in ('open','full') or public.is_admin() or teacher_id = auth.uid());
create policy "gs_admin_all" on public.group_sessions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- bookings ----------
drop policy if exists "bk_student_select" on public.bookings;
drop policy if exists "bk_student_insert" on public.bookings;
drop policy if exists "bk_student_update" on public.bookings;
drop policy if exists "bk_teacher_select" on public.bookings;
drop policy if exists "bk_admin_all"      on public.bookings;

create policy "bk_student_select" on public.bookings
  for select to authenticated using (auth.uid() = student_id);
create policy "bk_student_insert" on public.bookings
  for insert to authenticated with check (auth.uid() = student_id);
create policy "bk_student_update" on public.bookings
  for update to authenticated using (auth.uid() = student_id) with check (auth.uid() = student_id);
create policy "bk_teacher_select" on public.bookings
  for select to authenticated using (auth.uid() = teacher_id);   -- قراءة فقط لحجوزات الأستاذ نفسه
create policy "bk_admin_all" on public.bookings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- favorites ----------
drop policy if exists "fav_student_select" on public.favorites;
drop policy if exists "fav_student_insert" on public.favorites;
drop policy if exists "fav_student_delete" on public.favorites;
drop policy if exists "fav_admin_all"      on public.favorites;

create policy "fav_student_select" on public.favorites
  for select to authenticated using (auth.uid() = student_id);
create policy "fav_student_insert" on public.favorites
  for insert to authenticated with check (auth.uid() = student_id);
create policy "fav_student_delete" on public.favorites
  for delete to authenticated using (auth.uid() = student_id);
create policy "fav_admin_all" on public.favorites
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- app_settings ----------
drop policy if exists "as_public_read" on public.app_settings;
drop policy if exists "as_admin_all"   on public.app_settings;

create policy "as_public_read" on public.app_settings
  for select to anon, authenticated using (true);
create policy "as_admin_all" on public.app_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- =====================================================================
-- 6) التحديث اللحظي (Realtime) لحالة الحجوزات والإعلانات والمقاعد
-- =====================================================================
do $$
begin
  begin alter publication supabase_realtime add table public.bookings;       exception when others then null; end;
  begin alter publication supabase_realtime add table public.group_sessions; exception when others then null; end;
  begin alter publication supabase_realtime add table public.app_settings;   exception when others then null; end;
end $$;

-- =====================================================================
-- 7) ترقية حسابك الشخصي إلى admin
--    (1) سجّل حساباً عادياً من الموقع أولاً بنفس الإيميل
--    (2) بدّل الإيميل أدناه ثم نفّذ هذا السطر وحده
-- =====================================================================
update public.profiles
   set role = 'admin'
 where id = (select id from auth.users where email = 'YOUR_EMAIL@example.com');
