import { formatCurrency } from './utils.js';

/**
 * Format a phone number for WhatsApp click-to-chat (wa.me).
 * Automatically prepends India country code (91) for 10-digit local numbers.
 */
export function formatWhatsAppPhone(phone) {
  if (!phone) return '';
  let digits = String(phone).replace(/\D/g, '');
  if (!digits) return '';

  // Remove leading 0 if 11 digits (e.g. 09876543210 -> 9876543210)
  if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }

  // Prepend 91 for standard 10-digit Indian mobile numbers
  if (digits.length === 10) {
    digits = `91${digits}`;
  }

  return digits;
}

/**
 * Format a list of month names naturally:
 * ["January"] -> "January"
 * ["January", "February"] -> "January and February"
 * ["January", "February", "March"] -> "January, February and March"
 */
export function formatMonthList(monthNames) {
  if (!monthNames || monthNames.length === 0) return 'the current period';
  if (monthNames.length === 1) return monthNames[0];
  if (monthNames.length === 2) return `${monthNames[0]} and ${monthNames[1]}`;
  return `${monthNames.slice(0, -1).join(', ')} and ${monthNames[monthNames.length - 1]}`;
}

/**
 * Build the personalized Fly High Institute WhatsApp fee reminder URL.
 * Returns null if pendingAmount <= 0 or phone is invalid.
 */
export function buildWhatsAppFeeReminderUrl({
  studentName,
  phone,
  pendingAmount,
  pendingMonthNames,
}) {
  const formattedPhone = formatWhatsAppPhone(phone);
  if (!formattedPhone || Number(pendingAmount || 0) <= 0) {
    return null;
  }

  const firstName = (studentName || 'Student').trim();
  const amountText = formatCurrency(pendingAmount);
  const monthsText = formatMonthList(pendingMonthNames);

  const message = [
    `Hello ${firstName},`,
    '',
    'This is a reminder from Fly High Institute.',
    '',
    `Your monthly fees of ${amountText} are currently pending for ${monthsText}.`,
    '',
    'Kindly clear the outstanding fees at the earliest.',
    '',
    'Thank you,',
    'Fly High Institute',
  ].join('\n');

  return `https://wa.me/${formattedPhone}?text=${encodeURIComponent(message)}`;
}
