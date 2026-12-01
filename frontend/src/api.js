const API_BASE = '/api';

export async function fetchCategories() {
  try {
    const res = await fetch(`${API_BASE}/categories`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch (e) {
    console.warn('fetchCategories failed:', e);
    return [];
  }
}

export async function fetchDepartments() {
  try {
    const res = await fetch(`${API_BASE}/departments`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch (e) {
    console.warn('fetchDepartments failed:', e);
    return [];
  }
}

export async function fetchLiveGrievances(params = {}) {
  try {
    const query = new URLSearchParams(params).toString();
    const res = await fetch(`${API_BASE}/grievances${query ? `?${query}` : ''}`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch (e) {
    console.warn('fetchLiveGrievances failed:', e);
    return [];
  }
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
  try {
    const res = await fetch(`${API_BASE}/mcp/cluster-report?min_count=${minCount}`);
    if (!res.ok) return { clusters: [] };
    const data = await res.json();
    return data || { clusters: [] };
  } catch (e) {
    console.warn('fetchClusterReport failed:', e);
    return { clusters: [] };
  }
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

// ── Feature 06 Autonomous Action APIs ───────────────────────────────────────
export async function executeActions(grievanceId, payload = { language: 'mr', force_webhook: true }) {
  const res = await fetch(`${API_BASE}/actions/execute/${encodeURIComponent(grievanceId)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  return res.json();
}

export async function escalateSLA() {
  const res = await fetch(`${API_BASE}/actions/escalate-sla`, {
    method: 'POST'
  });
  return res.json();
}

export async function fetchWebhookLogs(grievanceId = null) {
  const url = grievanceId
    ? `${API_BASE}/actions/webhooks?grievance_id=${encodeURIComponent(grievanceId)}`
    : `${API_BASE}/actions/webhooks`;
  const res = await fetch(url);
  return res.json();
}

export async function fetchNotificationLogs(grievanceId = null, channel = null) {
  const params = new URLSearchParams();
  if (grievanceId) params.append('grievance_id', grievanceId);
  if (channel) params.append('channel', channel);
  const q = params.toString();
  const res = await fetch(`${API_BASE}/actions/notifications${q ? `?${q}` : ''}`);
  return res.json();
}

// ── Feature B Officer Performance APIs ──────────────────────────────────────
export async function fetchOfficerPerformance() {
  const res = await fetch(`${API_BASE}/performance/officers`);
  if (!res.ok) throw new Error('Failed to fetch officer performance');
  return res.json();
}

export async function fetchPerformanceLeaderboard() {
  const res = await fetch(`${API_BASE}/performance/leaderboard`);
  if (!res.ok) throw new Error('Failed to fetch performance leaderboard');
  return res.json();
}

// ── Feature D Community Voting APIs ─────────────────────────────────────────
export async function fetchCommunityFeed(taluka = null) {
  const url = taluka && taluka !== 'ALL'
    ? `${API_BASE}/grievances/community-feed?taluka=${encodeURIComponent(taluka)}`
    : `${API_BASE}/grievances/community-feed`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to fetch community feed');
  return res.json();
}

export async function upvoteGrievance(id) {
  const res = await fetch(`${API_BASE}/grievances/${encodeURIComponent(id)}/vote`, {
    method: 'POST'
  });
  if (!res.ok) throw new Error('Failed to record vote');
  return res.json();
}

// ── Multilingual AI Chatbot & Timeline APIs ─────────────────────────────────
export async function sendChatMessage(payload) {
  const res = await fetch(`${API_BASE}/chatbot/message`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Chatbot error: ${res.status}`);
  }
  return res.json();
}

export async function fetchChatSession(sessionId) {
  const res = await fetch(`${API_BASE}/chatbot/session/${encodeURIComponent(sessionId)}`);
  if (!res.ok) throw new Error('Failed to retrieve chat session');
  return res.json();
}

export async function confirmChatbotComplaint(payload) {
  const res = await fetch(`${API_BASE}/chatbot/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Confirmation error: ${res.status}`);
  }
  return res.json();
}

export async function fetchComplaintTimeline(grievanceId, role = 'citizen') {
  const res = await fetch(`${API_BASE}/complaints/${encodeURIComponent(grievanceId)}/timeline?role=${encodeURIComponent(role)}`);
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

export async function addTimelineMilestone(grievanceId, payload) {
  const res = await fetch(`${API_BASE}/complaints/${encodeURIComponent(grievanceId)}/timeline`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Failed to append timeline event`);
  }
  return res.json();
}

export async function fetchComplaintReceipt(grievanceId) {
  const res = await fetch(`${API_BASE}/complaints/${encodeURIComponent(grievanceId)}/receipt`);
  if (!res.ok) throw new Error('Failed to generate receipt');
  return res.json();
}

export async function downloadComplaintReceiptPdf(grievanceId) {
  const url = `${API_BASE}/complaints/${encodeURIComponent(grievanceId)}/receipt/pdf`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to download receipt PDF');
  const blob = await res.blob();
  const downloadUrl = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = downloadUrl;
  a.download = `RTS_Receipt_${grievanceId}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(downloadUrl);
  return true;
}

// ── Feature E Weekly Report Download API ────────────────────────────────────
export async function downloadWeeklyReport(district = 'Nanded District') {
  const url = `${API_BASE}/reports/weekly?district=${encodeURIComponent(district)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to generate weekly report');
  const blob = await res.blob();
  const downloadUrl = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = downloadUrl;
  a.download = `weekly_grievance_report_${new Date().toISOString().slice(0, 10)}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(downloadUrl);
  return true;
}
