export function formatCurrency(amount) {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function getTodayISO() {
  return new Date().toISOString().split('T')[0];
}

export function generateEnrollmentNo() {
  const year = new Date().getFullYear();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `FHI-${year}-${rand}`;
}

export function generateReceiptNo() {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const rand = Math.floor(10000 + Math.random() * 90000);
  return `RCP-${yy}${mm}-${rand}`;
}

export function getInitials(name) {
  if (!name) return 'FH';
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

export function isValidPhone(phone) {
  if (!phone) return false;
  const cleaned = phone.replace(/[\s\-+()]/g, '');
  return /^\d{10,15}$/.test(cleaned);
}

export function isValidEmail(email) {
  if (!email) return true; // optional where allowed
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function getFriendlyErrorMessage(error) {
  if (!error) return 'An unexpected error occurred.';
  const msg = error.message || String(error);
  if (msg.includes('relation') && msg.includes('does not exist')) {
    return 'Database tables are not initialized yet. Please run the SQL schema script in your Supabase SQL Editor.';
  }
  if (msg.includes('duplicate key')) {
    return 'A record with this unique code or number already exists.';
  }
  if (msg.includes('Invalid login credentials')) {
    return 'Invalid email or password. Please try again.';
  }
  if (msg.includes('Email not confirmed')) {
    return 'Please confirm your email address before signing in.';
  }
  if (
    msg.toLowerCase().includes('already registered') ||
    msg.toLowerCase().includes('already exists') ||
    msg.includes('user_already_exists')
  ) {
    return 'An account with this email already exists. Only 1 account per email is allowed.';
  }
  if (
    msg.toLowerCase().includes('rate limit') ||
    msg.toLowerCase().includes('over_email_send_rate_limit')
  ) {
    return 'Too many emails sent recently (Supabase free limit is 2 emails/hour). Please wait a while or configure Custom SMTP in Supabase.';
  }
  return msg;
}
