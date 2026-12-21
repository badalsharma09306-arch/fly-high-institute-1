-- ============================================================================
-- Fly High Institute Management System - Complete Database Schema & RLS
-- ============================================================================

-- Enable pgcrypto for gen_random_uuid() if not already enabled
create extension if not exists "pgcrypto";

-- ============================================================================
-- 1. Helper Functions
-- ============================================================================

create or replace function public.handle_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================================
-- 2. Profiles Table (Linked to auth.users)
-- ============================================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default 'Institute Staff',
  email text not null,
  phone text,
  role text not null default 'staff' check (role in ('admin', 'teacher', 'staff')),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Authenticated users can view profiles"
  on public.profiles for select
  to authenticated
  using (true);

create policy "Users can insert their own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create trigger on_profiles_updated
  before update on public.profiles
  for each row execute function public.handle_updated_at();

-- Automatically create a profile when a new user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email, phone)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1)),
    new.email,
    nullif(trim(new.raw_user_meta_data ->> 'phone'), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- 3. Courses Table
-- ============================================================================

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  code text not null unique,
  description text,
  duration_months integer not null default 6 check (duration_months > 0),
  fee_amount numeric(10,2) not null default 0 check (fee_amount >= 0),
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_courses_status on public.courses(status);

alter table public.courses enable row level security;

create policy "Authenticated users can view courses"
  on public.courses for select
  to authenticated
  using (true);

create policy "Authenticated users can insert courses"
  on public.courses for insert
  to authenticated
  with check (true);

create policy "Authenticated users can update courses"
  on public.courses for update
  to authenticated
  using (true)
  with check (true);

create policy "Authenticated users can delete courses"
  on public.courses for delete
  to authenticated
  using (true);

create trigger on_courses_updated
  before update on public.courses
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 4. Batches Table
-- ============================================================================

create table if not exists public.batches (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  name text not null,
  instructor_name text,
  schedule text,
  start_date date,
  end_date date,
  max_students integer not null default 30 check (max_students > 0),
  status text not null default 'active' check (status in ('upcoming', 'active', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_batches_course_id on public.batches(course_id);
create index if not exists idx_batches_status on public.batches(status);

alter table public.batches enable row level security;

create policy "Authenticated users can view batches"
  on public.batches for select
  to authenticated
  using (true);

create policy "Authenticated users can insert batches"
  on public.batches for insert
  to authenticated
  with check (true);

create policy "Authenticated users can update batches"
  on public.batches for update
  to authenticated
  using (true)
  with check (true);

create policy "Authenticated users can delete batches"
  on public.batches for delete
  to authenticated
  using (true);

create trigger on_batches_updated
  before update on public.batches
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 5. Students Table
-- ============================================================================

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  enrollment_no text not null unique,
  full_name text not null,
  email text,
  phone text not null,
  guardian_name text,
  guardian_phone text,
  address text,
  date_of_birth date,
  course_id uuid references public.courses(id) on delete set null,
  batch_id uuid references public.batches(id) on delete set null,
  admission_date date not null default current_date,
  photo_url text,
  status text not null default 'active' check (status in ('active', 'completed', 'dropped')),
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_students_course_id on public.students(course_id);
create index if not exists idx_students_batch_id on public.students(batch_id);
create index if not exists idx_students_status on public.students(status);
create index if not exists idx_students_full_name on public.students(full_name);

alter table public.students enable row level security;

create policy "Authenticated users can view students"
  on public.students for select
  to authenticated
  using (true);

create policy "Authenticated users can insert students"
  on public.students for insert
  to authenticated
  with check (true);

create policy "Authenticated users can update students"
  on public.students for update
  to authenticated
  using (true)
  with check (true);

create policy "Authenticated users can delete students"
  on public.students for delete
  to authenticated
  using (true);

create trigger on_students_updated
  before update on public.students
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 6. Fee Payments Table
-- ============================================================================

create table if not exists public.fee_payments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  course_id uuid references public.courses(id) on delete set null,
  amount numeric(10,2) not null check (amount > 0),
  payment_date date not null default current_date,
  payment_method text not null default 'cash' check (payment_method in ('cash', 'upi', 'card', 'bank_transfer')),
  receipt_no text not null unique,
  status text not null default 'paid' check (status in ('paid', 'pending', 'partial')),
  remarks text,
  recorded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_fee_payments_student_id on public.fee_payments(student_id);
create index if not exists idx_fee_payments_course_id on public.fee_payments(course_id);
create index if not exists idx_fee_payments_payment_date on public.fee_payments(payment_date desc);

alter table public.fee_payments enable row level security;

create policy "Authenticated users can view fee payments"
  on public.fee_payments for select
  to authenticated
  using (true);

create policy "Authenticated users can insert fee payments"
  on public.fee_payments for insert
  to authenticated
  with check (true);

create policy "Authenticated users can update fee payments"
  on public.fee_payments for update
  to authenticated
  using (true)
  with check (true);

create policy "Authenticated users can delete fee payments"
  on public.fee_payments for delete
  to authenticated
  using (true);

-- ============================================================================
-- 7. Attendance Table
-- ============================================================================

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  batch_id uuid not null references public.batches(id) on delete cascade,
  attendance_date date not null default current_date,
  status text not null check (status in ('present', 'absent', 'late')),
  remarks text,
  marked_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (student_id, batch_id, attendance_date)
);

create index if not exists idx_attendance_batch_date on public.attendance(batch_id, attendance_date);
create index if not exists idx_attendance_student_id on public.attendance(student_id);

alter table public.attendance enable row level security;

create policy "Authenticated users can view attendance"
  on public.attendance for select
  to authenticated
  using (true);

create policy "Authenticated users can insert attendance"
  on public.attendance for insert
  to authenticated
  with check (true);

create policy "Authenticated users can update attendance"
  on public.attendance for update
  to authenticated
  using (true)
  with check (true);

create policy "Authenticated users can delete attendance"
  on public.attendance for delete
  to authenticated
  using (true);

-- ============================================================================
-- 8. Inquiries / Leads Table
-- ============================================================================

create table if not exists public.inquiries (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  email text,
  interested_course_id uuid references public.courses(id) on delete set null,
  source text not null default 'walk_in',
  status text not null default 'new' check (status in ('new', 'contacted', 'enrolled', 'closed')),
  follow_up_date date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_inquiries_status on public.inquiries(status);
create index if not exists idx_inquiries_course on public.inquiries(interested_course_id);

alter table public.inquiries enable row level security;

create policy "Authenticated users can view inquiries"
  on public.inquiries for select
  to authenticated
  using (true);

create policy "Authenticated users can insert inquiries"
  on public.inquiries for insert
  to authenticated
  with check (true);

create policy "Authenticated users can update inquiries"
  on public.inquiries for update
  to authenticated
  using (true)
  with check (true);

create policy "Authenticated users can delete inquiries"
  on public.inquiries for delete
  to authenticated
  using (true);

create trigger on_inquiries_updated
  before update on public.inquiries
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 9. Notices / Announcements Table
-- ============================================================================

create table if not exists public.notices (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  content text not null,
  priority text not null default 'normal' check (priority in ('normal', 'important', 'urgent')),
  is_active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_notices_active_created on public.notices(is_active, created_at desc);

alter table public.notices enable row level security;

create policy "Authenticated users can view notices"
  on public.notices for select
  to authenticated
  using (true);

create policy "Authenticated users can insert notices"
  on public.notices for insert
  to authenticated
  with check (true);

create policy "Authenticated users can update notices"
  on public.notices for update
  to authenticated
  using (true)
  with check (true);

create policy "Authenticated users can delete notices"
  on public.notices for delete
  to authenticated
  using (true);

-- ============================================================================
-- 10. Supabase Storage Bucket for Student Photos
-- ============================================================================

insert into storage.buckets (id, name, public)
values ('student-photos', 'student-photos', true)
on conflict (id) do nothing;

create policy "Public read access for student photos"
  on storage.objects for select
  using (bucket_id = 'student-photos');

create policy "Authenticated users can upload student photos"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'student-photos');

create policy "Authenticated users can update student photos"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'student-photos')
  with check (bucket_id = 'student-photos');

create policy "Authenticated users can delete student photos"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'student-photos');
-- ============================================================================
-- Staff / Faculty Directory Table
-- ============================================================================

create table if not exists public.staff (
  id uuid primary key default gen_random_uuid(),
  employee_code text not null unique,
  full_name text not null,
  role text not null default 'instructor' check (role in ('admin', 'instructor', 'counselor', 'accountant', 'support')),
  department text,
  phone text not null,
  email text,
  salary numeric(10,2) default 0 check (salary >= 0),
  joining_date date not null default current_date,
  status text not null default 'active' check (status in ('active', 'on_leave', 'inactive')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_staff_status on public.staff(status);
create index if not exists idx_staff_role on public.staff(role);

alter table public.staff enable row level security;

create policy "Authenticated users can view staff"
  on public.staff for select
  to authenticated
  using (true);

create policy "Authenticated users can insert staff"
  on public.staff for insert
  to authenticated
  with check (true);

create policy "Authenticated users can update staff"
  on public.staff for update
  to authenticated
  using (true)
  with check (true);

create policy "Authenticated users can delete staff"
  on public.staff for delete
  to authenticated
  using (true);

create trigger on_staff_updated
  before update on public.staff
  for each row execute function public.handle_updated_at();
-- ============================================================================
-- 003: Monthly Fee Ledger & Student Fee Configuration (Non-Destructive)
-- ============================================================================

-- 1. Add student fee configuration columns safely
alter table public.students
  add column if not exists monthly_fee numeric(10,2) check (monthly_fee is null or monthly_fee >= 0),
  add column if not exists fee_start_date date,
  add column if not exists fee_end_date date;

-- Backfill fee_start_date from admission_date where null
update public.students
set fee_start_date = admission_date
where fee_start_date is null;

-- 2. Add batch_id and billing_month to fee_payments safely
alter table public.fee_payments
  add column if not exists batch_id uuid references public.batches(id) on delete set null,
  add column if not exists billing_month date;

create index if not exists idx_fee_payments_billing_month on public.fee_payments(billing_month);
create index if not exists idx_fee_payments_batch_id on public.fee_payments(batch_id);

-- 3. Create student_monthly_fees ledger table (prevents duplicate monthly charges)
create table if not exists public.student_monthly_fees (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  batch_id uuid references public.batches(id) on delete set null,
  billing_month date not null, -- Always stored as first day of month (YYYY-MM-01)
  fee_amount numeric(10,2) not null check (fee_amount >= 0),
  paid_amount numeric(10,2) not null default 0 check (paid_amount >= 0),
  due_date date not null,
  status text not null default 'pending' check (status in ('paid', 'partial', 'pending', 'overdue')),
  last_payment_date date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, billing_month)
);

create index if not exists idx_monthly_fees_student_id on public.student_monthly_fees(student_id);
create index if not exists idx_monthly_fees_batch_id on public.student_monthly_fees(batch_id);
create index if not exists idx_monthly_fees_status on public.student_monthly_fees(status);
create index if not exists idx_monthly_fees_billing_month on public.student_monthly_fees(billing_month desc);

alter table public.student_monthly_fees enable row level security;

create policy "Authenticated users can view monthly fees"
  on public.student_monthly_fees for select
  to authenticated
  using (true);

create policy "Authenticated users can insert monthly fees"
  on public.student_monthly_fees for insert
  to authenticated
  with check (true);

create policy "Authenticated users can update monthly fees"
  on public.student_monthly_fees for update
  to authenticated
  using (true)
  with check (true);

create policy "Authenticated users can delete monthly fees"
  on public.student_monthly_fees for delete
  to authenticated
  using (true);

create trigger on_student_monthly_fees_updated
  before update on public.student_monthly_fees
  for each row execute function public.handle_updated_at();
-- ============================================================================
-- 004: Phone + Password Login Support (No SMS OTP Required)
-- ============================================================================

-- Ensure 1 account per phone number (when phone is provided)
create unique index if not exists idx_profiles_phone_unique
  on public.profiles (regexp_replace(phone, '\D', '', 'g'))
  where phone is not null and trim(phone) <> '';

-- Lookup login email by phone number for Phone + Password sign-in
create or replace function public.get_login_email_by_phone(p_phone text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  clean_digits text;
  found_email text;
begin
  clean_digits := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  if length(clean_digits) > 10 and left(clean_digits, 2) = '91' then
    clean_digits := right(clean_digits, 10);
  end if;

  if clean_digits = '' then
    return null;
  end if;

  select p.email into found_email
  from public.profiles p
  where right(regexp_replace(coalesce(p.phone, ''), '\D', '', 'g'), 10) = right(clean_digits, 10)
  limit 1;

  return found_email;
end;
$$;

grant execute on function public.get_login_email_by_phone(text) to anon, authenticated;
