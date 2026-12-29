/**
 * E5: Draft persistence (survives reload) and offline submission queue
 * with idempotency keys so retries create exactly one case.
 */

const DRAFT_PREFIX = 'samadhan_draft_';
const QUEUE_KEY = 'samadhan_offline_queue_v1';

export function makeIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `idem-${crypto.randomUUID()}`;
  }
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function saveDraft(key, draft) {
  try {
    localStorage.setItem(`${DRAFT_PREFIX}${key}`, JSON.stringify(draft));
  } catch {
    // ignore storage quota errors
  }
}

export function loadDraft(key) {
  try {
    const raw = localStorage.getItem(`${DRAFT_PREFIX}${key}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearDraft(key) {
  try {
    localStorage.removeItem(`${DRAFT_PREFIX}${key}`);
  } catch {
    // ignore
  }
}

export function getPendingSubmissions() {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function enqueueOfflineSubmission(payload, idempotencyKey = makeIdempotencyKey()) {
  const queue = getPendingSubmissions();
  const existing = queue.find((item) => item.idempotencyKey === idempotencyKey);
  if (existing) return existing;
  const entry = {
    idempotencyKey,
    payload,
    createdAt: new Date().toISOString(),
  };
  queue.push(entry);
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  } catch {
    // ignore
  }
  return entry;
}

export function removePendingSubmission(idempotencyKey) {
  const next = getPendingSubmissions().filter((item) => item.idempotencyKey !== idempotencyKey);
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export async function flushPendingSubmissions(submitFn) {
  const queue = getPendingSubmissions();
  const succeeded = [];
  const failed = [];
  for (const item of queue) {
    try {
      const res = await submitFn(item.payload, item.idempotencyKey);
      removePendingSubmission(item.idempotencyKey);
      succeeded.push({ idempotencyKey: item.idempotencyKey, response: res });
    } catch (err) {
      failed.push({ idempotencyKey: item.idempotencyKey, error: err });
    }
  }
  return { succeeded, failed };
}
