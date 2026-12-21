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
