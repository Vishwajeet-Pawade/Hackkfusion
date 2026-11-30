const API_BASE = '/api';

export async function fetchCategories() {
  const res = await fetch(`${API_BASE}/categories`);
  return res.json();
}

export async function fetchDepartments() {
  const res = await fetch(`${API_BASE}/departments`);
  return res.json();
}

export async function fetchLiveGrievances(params = {}) {
  const query = new URLSearchParams(params).toString();
  const res = await fetch(`${API_BASE}/grievances${query ? `?${query}` : ''}`);
  return res.json();
}

export async function fetchGrievanceById(id) {
  const res = await fetch(`${API_BASE}/grievances/${id}`);
  return res.json();
}

export async function analyzeIntake(data) {
  const res = await fetch(`${API_BASE}/intake`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  return res.json();
}

export async function submitGrievance(payload) {
  const res = await fetch(`${API_BASE}/grievances`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  return res.json();
}

export async function assignGrievance(id, payload) {
  const res = await fetch(`${API_BASE}/grievances/${id}/assign`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  return res.json();
}

export async function updateGrievanceStatus(id, payload) {
  const res = await fetch(`${API_BASE}/grievances/${id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  return res.json();
}

export async function confirmIncidentGroup(id, payload = {}) {
  const res = await fetch(`${API_BASE}/grievances/${id}/confirm-group`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  return res.json();
}

export async function fetchAuditLogs(params = {}) {
  const query = new URLSearchParams(params).toString();
  const res = await fetch(`${API_BASE}/audit-logs${query ? `?${query}` : ''}`);
  return res.json();
}

export async function fetchSLABacktest(params = {}) {
  const query = new URLSearchParams(params).toString();
  const res = await fetch(`${API_BASE}/sla/backtest${query ? `?${query}` : ''}`);
  return res.json();
}

export async function fetchSLARisk(id) {
  const res = await fetch(`${API_BASE}/sla/risk/${id}`);
  return res.json();
}

export async function fetchSLAPreMortem(id) {
  const res = await fetch(`${API_BASE}/sla/premortem/${id}`, {
    method: 'POST'
  });
  return res.json();
}
