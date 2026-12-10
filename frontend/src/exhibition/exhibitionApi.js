// Isolated API client and offline queue helper for Swagatham Exhibition Suite

const EX_TOKEN_KEY = 'swagatham_ex_token';
const EX_USER_KEY = 'swagatham_ex_user';
const EX_OFFLINE_SCANS_KEY = 'swagatham_ex_offline_scans';
const EX_SAVED_PASS_KEY = 'swagatham_ex_saved_pass';

export function getExToken() {
  return localStorage.getItem(EX_TOKEN_KEY) || localStorage.getItem('token') || '';
}

export function getExStoredUser() {
  try {
    const raw = localStorage.getItem(EX_USER_KEY);
    if (raw) return JSON.parse(raw);
    const core = JSON.parse(localStorage.getItem('user') || 'null');
    if (core && (core.role === 'ADMIN' || core.role === 'SUPER_ADMIN')) {
      return { ...core, isCoreAdmin: true };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveExSession(token, user) {
  localStorage.setItem(EX_TOKEN_KEY, token);
  localStorage.setItem(EX_USER_KEY, JSON.stringify(user));
}

export function clearExSession() {
  localStorage.removeItem(EX_TOKEN_KEY);
  localStorage.removeItem(EX_USER_KEY);
}

export function saveOfflinePass(passData) {
  try {
    localStorage.setItem(EX_SAVED_PASS_KEY, JSON.stringify(passData));
  } catch {}
}

export function loadOfflinePass() {
  try {
    const raw = localStorage.getItem(EX_SAVED_PASS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function getOfflineScans() {
  try {
    return JSON.parse(localStorage.getItem(EX_OFFLINE_SCANS_KEY) || '[]');
  } catch {
    return [];
  }
}

export function queueOfflineScan(scan) {
  const list = getOfflineScans();
  list.push({ ...scan, queuedAt: new Date().toISOString() });
  localStorage.setItem(EX_OFFLINE_SCANS_KEY, JSON.stringify(list));
  return list;
}

export function clearOfflineScans() {
  localStorage.removeItem(EX_OFFLINE_SCANS_KEY);
}

export async function exApi(path, opts = {}) {
  const token = getExToken();
  const res = await fetch(`/api/exhibition${path}`, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(opts.headers || {})
    }
  });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = { message: text || 'Request failed' };
  }
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth/login') && !path.startsWith('/public/')) {
      clearExSession();
      window.dispatchEvent(new CustomEvent('swagatham-ex-auth-expired', { detail: data.message || 'Session expired. Please sign in again.' }));
    }
    const err = new Error(data.message || `HTTP ${res.status}`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export function formatIstShort(val) {
  if (!val) return '-';
  let s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s)) s = s.replace(' ', 'T') + 'Z';
  const d = new Date(s);
  if (isNaN(d.getTime())) return String(val);
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
}
