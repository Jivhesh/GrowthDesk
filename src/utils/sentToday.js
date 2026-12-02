export function getTodayKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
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
