export function getTodayKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getStartOfTodayIso() {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return now.toISOString();
}

export function getStartOfMonthIso() {
  const now = new Date();
  now.setDate(1);
  now.setHours(0, 0, 0, 0);
  return now.toISOString();
}

export function isDateToday(isoString) {
  if (!isoString) return false;
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return false;
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

export function isDateThisMonth(isoString) {
  if (!isoString) return false;
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return false;
  const now = new Date();
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
}

// Whole calendar days between the given date and today (local time).
// Using calendar days (not elapsed 24h blocks) keeps this consistent with
// isDateToday: something sent late yesterday is 1 day ago, never "0 days ago".
export function daysSinceDate(isoString) {
  if (!isoString) return null;
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return null;
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfThen = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diffDays = Math.round((startOfToday - startOfThen) / (1000 * 60 * 60 * 24));
  return Math.max(0, diffDays);
}

export function formatLastMessaged(isoString) {
  if (!isoString) return 'Never messaged';
  if (isDateToday(isoString)) return 'Messaged today';
  const days = daysSinceDate(isoString);
  if (days === null) return 'Never messaged';
  if (days === 1) return 'Last messaged yesterday';
  return `Last messaged ${days} days ago`;
}

export function needsFollowUp(isoString, thresholdDays = 30) {
  if (!isoString) return true;
  const days = daysSinceDate(isoString);
  return days === null || days >= thresholdDays;
}

function storageKey(userId) {
  return `growthdesk_sent_${userId || 'anon'}_${getTodayKey()}`;
}

export function getSentToday(userId) {
  try {
    const raw = localStorage.getItem(storageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function getSentTodayIds(userId) {
  return new Set(getSentToday(userId).map((item) => item.id));
}

export function markCustomerSentToday(userId, customer, messagePreview = '') {
  if (!customer?.id) return getSentToday(userId);
  const existing = getSentToday(userId);
  const nowIso = new Date().toISOString();
  const entry = {
    id: customer.id,
    name: customer.name || 'Customer',
    phone: customer.phone || '',
    sentAt: nowIso,
    messagePreview: messagePreview.slice(0, 120)
  };
  const filtered = existing.filter((item) => item.id !== customer.id);
  const next = [entry, ...filtered];
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function unmarkCustomerSentToday(userId, customerId) {
  const existing = getSentToday(userId);
  const next = existing.filter((item) => item.id !== customerId);
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function clearSentToday(userId) {
  try {
    localStorage.removeItem(storageKey(userId));
  } catch {
    // ignore
  }
  return [];
}
