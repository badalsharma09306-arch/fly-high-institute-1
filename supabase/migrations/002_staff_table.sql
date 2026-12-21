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
