const API_BASE = '/api';
const TOKEN_KEY = 'grievance_auth_token';

export function getAuthToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setAuthToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

export function authHeaders(extra = {}) {
  const token = getAuthToken();
  const headers = { ...extra };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function parseJsonOrThrow(res, fallbackMsg = 'Request failed') {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || `${fallbackMsg} (${res.status})`);
  }
  return data;
}

// ── Auth APIs ─────────────────────────────────────────────────────────────────
export async function signupCitizen(payload) {
  const res = await fetch(`${API_BASE}/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonOrThrow(res, 'Sign-up failed');
  if (data.token) setAuthToken(data.token);
  return data;
}

export async function loginUser(payload) {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonOrThrow(res, 'Login failed');
  if (data.token) setAuthToken(data.token);
  return data;
}

export async function logoutUser() {
  try {
    await fetch(`${API_BASE}/auth/logout`, {
      method: 'POST',
      headers: authHeaders(),
    });
  } finally {
    setAuthToken('');
  }
}

export async function fetchCurrentUser() {
  const token = getAuthToken();
  if (!token) return null;
  const res = await fetch(`${API_BASE}/auth/me`, {
    headers: authHeaders(),
  });
  if (!res.ok) {
    setAuthToken('');
    return null;
  }
  return res.json();
}

// ── Public Master APIs ────────────────────────────────────────────────────────
export async function fetchCategories() {
  const res = await fetch(`${API_BASE}/categories`);
  return res.json();
}

export async function fetchDepartments() {
  const res = await fetch(`${API_BASE}/departments`);
  return res.json();
}

// ── Grievance APIs ────────────────────────────────────────────────────────────
export async function fetchLiveGrievances(params = {}) {
  const query = new URLSearchParams(params).toString();
  const res = await fetch(`${API_BASE}/grievances${query ? `?${query}` : ''}`, {
    headers: authHeaders(),
  });
  return parseJsonOrThrow(res, 'Failed to fetch grievances');
}

export async function fetchGrievanceById(id) {
  const res = await fetch(`${API_BASE}/grievances/${encodeURIComponent(id)}`, {
    headers: authHeaders(),
  });
  return parseJsonOrThrow(res, 'Grievance not found');
}

export async function analyzeIntake(data) {
  const res = await fetch(`${API_BASE}/intake`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(data),
  });
  return parseJsonOrThrow(res, 'Intake analysis failed');
}

export async function submitGrievance(payload) {
  const res = await fetch(`${API_BASE}/grievances`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res, 'Grievance submission failed');
}

export async function assignGrievance(id, payload) {
  const res = await fetch(`${API_BASE}/grievances/${encodeURIComponent(id)}/assign`, {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res, 'Assign failed');
}

export async function updateGrievanceStatus(id, payload) {
  const res = await fetch(`${API_BASE}/grievances/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res, 'Status update failed');
}

export async function confirmIncidentGroup(id, payload = {}) {
  const res = await fetch(`${API_BASE}/grievances/${encodeURIComponent(id)}/confirm-group`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res, 'Confirm group failed');
}

// ── MCP Cluster & Audit APIs ──────────────────────────────────────────────────
export async function fetchClusterReport(minCount = 2) {
  const res = await fetch(`${API_BASE}/mcp/cluster-report?min_count=${minCount}`, {
    headers: authHeaders(),
  });
  return parseJsonOrThrow(res, 'Failed to fetch cluster report');
}

export async function fetchClusterMembers(incidentGroupId) {
  const res = await fetch(`${API_BASE}/mcp/cluster-members/${encodeURIComponent(incidentGroupId)}`, {
    headers: authHeaders(),
  });
  return parseJsonOrThrow(res, 'Failed to fetch cluster members');
}

export async function fetchAuditLogs(params = {}) {
  const query = new URLSearchParams(params).toString();
  const res = await fetch(`${API_BASE}/audit-logs${query ? `?${query}` : ''}`, {
    headers: authHeaders(),
  });
  return parseJsonOrThrow(res, 'Failed to fetch audit logs');
}

export async function fetchGrievanceEvidence(id) {
  const res = await fetch(`${API_BASE}/grievances/${encodeURIComponent(id)}/evidence`, {
    headers: authHeaders(),
  });
  return parseJsonOrThrow(res, 'Failed to fetch evidence dossier');
}

// ── Admin APIs ────────────────────────────────────────────────────────────────
export async function fetchAdminOfficers() {
  const res = await fetch(`${API_BASE}/admin/officers`, {
    headers: authHeaders(),
  });
  return parseJsonOrThrow(res, 'Failed to fetch officer accounts');
}

export async function createOfficerAccount(payload) {
  const res = await fetch(`${API_BASE}/admin/officers`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res, 'Failed to create officer account');
}

export async function toggleOfficerStatus(userId, isActive) {
  const res = await fetch(`${API_BASE}/admin/officers/${encodeURIComponent(userId)}/status`, {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ is_active: isActive }),
  });
  return parseJsonOrThrow(res, 'Failed to update officer status');
}

// ── Developer APIs ────────────────────────────────────────────────────────────
export async function fetchDevSystemHealth() {
  const res = await fetch(`${API_BASE}/dev/system`, {
    headers: authHeaders(),
  });
  return parseJsonOrThrow(res, 'Failed to fetch system health');
}

export async function resetDevDatabase() {
  const res = await fetch(`${API_BASE}/dev/reset-db`, {
    method: 'POST',
    headers: authHeaders(),
  });
  return parseJsonOrThrow(res, 'Failed to reset database');
}

export async function expireTicketSla(id) {
  const res = await fetch(`${API_BASE}/grievances/${encodeURIComponent(id)}/expire-sla`, {
    method: 'POST',
    headers: authHeaders(),
  });
  return parseJsonOrThrow(res, 'Failed to expire SLA');
}
