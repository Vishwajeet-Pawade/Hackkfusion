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
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Server error: ${res.status}`);
  }
  return res.json();
}

export async function submitGrievance(payload) {
  const res = await fetch(`${API_BASE}/grievances`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Server error: ${res.status}`);
  }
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

// ── MCP Cluster APIs ──────────────────────────────────────────────────────────
export async function fetchClusterReport(minCount = 2) {
  const res = await fetch(`${API_BASE}/mcp/cluster-report?min_count=${minCount}`);
  if (!res.ok) throw new Error('Failed to fetch cluster report');
  return res.json();
}

export async function fetchClusterMembers(incidentGroupId) {
  const res = await fetch(`${API_BASE}/mcp/cluster-members/${encodeURIComponent(incidentGroupId)}`);
  if (!res.ok) throw new Error('Failed to fetch cluster members');
  return res.json();
}

export async function fetchAuditLogs(params = {}) {
  const query = new URLSearchParams(params).toString();
  const res = await fetch(`${API_BASE}/audit-logs${query ? `?${query}` : ''}`);
  return res.json();
}

export async function fetchGrievanceEvidence(id) {
  const res = await fetch(`${API_BASE}/grievances/${encodeURIComponent(id)}/evidence`);
  if (!res.ok) throw new Error('Failed to fetch evidence dossier');
  return res.json();
}

export async function expireTicketSla(id) {
  const res = await fetch(`${API_BASE}/grievances/${encodeURIComponent(id)}/expire-sla`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error('Failed to expire SLA');
  return res.json();
}