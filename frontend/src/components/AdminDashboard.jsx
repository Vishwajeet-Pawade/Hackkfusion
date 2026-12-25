import React, { useState, useEffect } from 'react';
import {
  ShieldCheck, Users, FileText, Eye, RefreshCw, UserPlus,
  CheckCircle2, Ban, AlertTriangle, Building2, Edit3, KeyRound, X,
  ArrowLeft, Download
} from 'lucide-react';
import {
  fetchLiveGrievances, fetchGrievanceById, fetchAuditLogs, fetchAdminOfficers,
  createOfficerAccount, toggleOfficerStatus, updateOfficerAccount, resetOfficerPassword,
  assignGrievance, updateGrievanceStatus, confirmIncidentGroup, releaseFlaggedGrievance,
  downloadAllDepartmentsWeeklyReport
} from '../api';
import { TicketReportCard } from './OfficerDashboard';
import LocationDetailsModal from './LocationDetailsModal';

export default function AdminDashboard({ departments = [] }) {
  const [tab, setTab] = useState('tickets'); // 'tickets' | 'officers' | 'audit'
  const [tickets, setTickets] = useState([]);
  const [officers, setOfficers] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [downloadingReport, setDownloadingReport] = useState(false);

  // Create officer form
  const [offName, setOffName] = useState('');
  const [offDept, setOffDept] = useState('');
  const [offUsername, setOffUsername] = useState('');
  const [offPhone, setOffPhone] = useState('');
  const [offTempPw, setOffTempPw] = useState('');

  // Edit officer & Reset password modals
  const [editingOfficer, setEditingOfficer] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', department_id: '', phone: '', username: '' });
  const [resetPwOfficer, setResetPwOfficer] = useState(null);
  const [newPasswordInput, setNewPasswordInput] = useState('');

  // Admin ticket detail & actions
  const [selectedTicketDetail, setSelectedTicketDetail] = useState(null);
  const [detailTargetId, setDetailTargetId] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState(null);
  const [selectedLocationTicket, setSelectedLocationTicket] = useState(null);
  const [reassignModal, setReassignModal] = useState(null);
  const [targetDept, setTargetDept] = useState('');
  const [officerNotes, setOfficerNotes] = useState('');
  const [resolveModal, setResolveModal] = useState(null);
  const [resolutionText, setResolutionText] = useState('');

  const openTicketDetail = async (ticketOrId) => {
    const gid = typeof ticketOrId === 'string' ? ticketOrId : ticketOrId?.grievance_id;
    if (!gid) {
      setDetailError('Missing grievance ID for detail view.');
      setSelectedTicketDetail(null);
      setDetailTargetId('__error__');
      return;
    }
    setDetailTargetId(gid);
    setDetailError(null);
    setDetailLoading(true);
    setSelectedTicketDetail(typeof ticketOrId === 'object' ? ticketOrId : null);
    try {
      const fresh = await fetchGrievanceById(gid);
      setSelectedTicketDetail(fresh);
    } catch (err) {
      setDetailError(err?.message || `Failed to load details for ${gid}.`);
    } finally {
      setDetailLoading(false);
    }
  };

  const closeTicketDetail = () => {
    setSelectedTicketDetail(null);
    setDetailTargetId(null);
    setDetailError(null);
    setDetailLoading(false);
  };

  const handleAdminAssignSubmit = async () => {
    if (!reassignModal || !targetDept) return;
    try {
      const updated = await assignGrievance(reassignModal.grievance_id, {
        department_id: targetDept,
        officer_notes: officerNotes,
      });
      if (selectedTicketDetail?.grievance_id === reassignModal.grievance_id) {
        setSelectedTicketDetail(updated);
      }
      setReassignModal(null);
      setTargetDept('');
      setOfficerNotes('');
      await loadAll();
    } catch (err) {
      setMsg(err?.message || 'Failed to reassign ticket.');
    }
  };

  const handleAdminResolveSubmit = async () => {
    if (!resolveModal || !resolutionText.trim()) return;
    try {
      const updated = await updateGrievanceStatus(resolveModal.grievance_id, {
        status: 'Resolved',
        actor: 'HUMAN_OFFICER',
        resolution_text: resolutionText,
      });
      if (selectedTicketDetail?.grievance_id === resolveModal.grievance_id) {
        setSelectedTicketDetail(updated);
      }
      setResolveModal(null);
      setResolutionText('');
      await loadAll();
    } catch (err) {
      setMsg(err?.message || 'Failed to update status.');
    }
  };

  const handleAdminStatusChange = async (ticket, newStatus) => {
    try {
      const updated = await updateGrievanceStatus(ticket.grievance_id, {
        status: newStatus,
        actor: 'HUMAN_OFFICER',
      });
      if (selectedTicketDetail?.grievance_id === ticket.grievance_id) {
        setSelectedTicketDetail(updated);
      }
      await loadAll();
    } catch (err) {
      setMsg(err?.message || 'Failed to update status.');
    }
  };

  const handleAdminConfirmGroup = async (ticket) => {
    try {
      const target = ticket.suggested_incident_id || `INC-${ticket.grievance_id}`;
      const updated = await confirmIncidentGroup(ticket.grievance_id, { incident_group_id: target });
      if (selectedTicketDetail?.grievance_id === ticket.grievance_id) {
        setSelectedTicketDetail(updated);
      }
      setMsg(`Incident group ${target} confirmed.`);
      await loadAll();
    } catch (err) {
      setMsg(err?.message || 'Failed to confirm incident group.');
    }
  };

  const handleAdminReleaseSpam = async (ticket) => {
    try {
      const updated = await releaseFlaggedGrievance(ticket.grievance_id);
      if (selectedTicketDetail?.grievance_id === ticket.grievance_id) {
        setSelectedTicketDetail(updated);
      }
      setMsg(`Released ${ticket.grievance_id} from spam review.`);
      await loadAll();
    } catch (err) {
      setMsg(err?.message || 'Failed to release spam ticket.');
    }
  };

  useEffect(() => {
    if (!offDept && departments.length > 0) {
      setOffDept(departments[0].department_id);
    }
  }, [departments, offDept]);

  const handleDownloadAllWeeklyReport = async () => {
    setDownloadingReport(true);
    setMsg('');
    try {
      await downloadAllDepartmentsWeeklyReport('Nanded District');
    } catch (err) {
      setMsg(err?.message || 'Failed to generate all-department weekly report.');
    } finally {
      setDownloadingReport(false);
    }
  };

  const loadAll = async () => {
    setLoading(true);
    try {
      const [tRes, oRes, aRes] = await Promise.all([
        fetchLiveGrievances(),
        fetchAdminOfficers(),
        fetchAuditLogs({ limit: 150 }),
      ]);
      setTickets(tRes || []);
      setOfficers(oRes || []);
      setAuditLogs(aRes || []);
      if (!offDept && departments.length > 0) {
        setOffDept(departments[0].department_id);
      }
    } catch (err) {
      setMsg(err.message || 'Failed to load admin data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreateOfficer = async (e) => {
    e.preventDefault();
    setMsg('');
    if (!offName.trim() || !offDept || !offTempPw) {
      setMsg('Officer name, department, and temporary password are required.');
      return;
    }
    try {
      const created = await createOfficerAccount({
        name: offName.trim(),
        department_id: offDept,
        temporary_password: offTempPw,
        username: offUsername.trim() || undefined,
        phone: offPhone.trim() || undefined,
      });
      setMsg(`Created officer ${created.name} (username: ${created.username}, dept: ${created.department_id})`);
      setOffName('');
      setOffUsername('');
      setOffPhone('');
      setOffTempPw('');
      await loadAll();
    } catch (err) {
      setMsg(err.message || 'Failed to create officer');
    }
  };

  const openEditModal = (officer) => {
    setEditingOfficer(officer);
    setEditForm({
      name: officer.name || '',
      department_id: officer.department_id || (departments[0]?.department_id || ''),
      phone: officer.phone || '',
      username: officer.username || '',
    });
  };

  const handleSaveOfficerEdit = async (e) => {
    e.preventDefault();
    if (!editingOfficer) return;
    setMsg('');
    try {
      const updated = await updateOfficerAccount(editingOfficer.user_id, {
        name: editForm.name.trim(),
        department_id: editForm.department_id,
        phone: editForm.phone.trim(),
        username: editForm.username.trim(),
      });
      setMsg(`Updated officer ${updated.name} (@${updated.username}, Dept: ${updated.department_id}).`);
      setEditingOfficer(null);
      await loadAll();
    } catch (err) {
      setMsg(err.message || 'Failed to update officer');
    }
  };

  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    if (!resetPwOfficer) return;
    setMsg('');
    if (newPasswordInput.length < 6) {
      setMsg('New password must be at least 6 characters.');
      return;
    }
    try {
      await resetOfficerPassword(resetPwOfficer.user_id, newPasswordInput);
      setMsg(`Password reset for officer ${resetPwOfficer.username}. Existing sessions revoked.`);
      setResetPwOfficer(null);
      setNewPasswordInput('');
      await loadAll();
    } catch (err) {
      setMsg(err.message || 'Failed to reset officer password');
    }
  };

  const handleToggleOfficer = async (officer) => {
    setMsg('');
    try {
      await toggleOfficerStatus(officer.user_id, !officer.is_active);
      setMsg(`Officer ${officer.username} is now ${!officer.is_active ? 'ENABLED' : 'DISABLED'}.`);
      await loadAll();
    } catch (err) {
      setMsg(err.message || 'Failed to update officer status');
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-slate-900 rounded-2xl p-6 text-white shadow-md border border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300 mb-1">
            <ShieldCheck size={16} />
            <span>District System Administration</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Admin Control Console</h1>
          <p className="text-xs text-slate-300 mt-1">
            All tickets, repeat urgency stars, full audit trail, and officer account provisioning.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadAllWeeklyReport}
            disabled={downloadingReport}
            className="flex items-center gap-2 px-4 py-2 bg-blue-700 hover:bg-blue-800 disabled:bg-slate-600 rounded-xl text-xs font-bold cursor-pointer"
            title="Download All-Departments Weekly PDF Report"
          >
            {downloadingReport ? <RefreshCw size={14} className="animate-spin" /> : <Download size={14} />}
            <span>{downloadingReport ? 'Generating...' : 'Weekly PDF (All Depts)'}</span>
          </button>
          <button
            type="button"
            onClick={loadAll}
            className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-xs font-bold cursor-pointer"
          >
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-950 text-xs font-semibold">
          {msg}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-300 bg-white px-3 rounded-t-xl">
        <div className="flex flex-wrap gap-2">
          {[
            ['tickets', `All Tickets (${tickets.length})`, FileText],
            ['officers', `Officer Accounts (${officers.length})`, Users],
            ['audit', `Audit Trail (${auditLogs.length})`, Eye],
          ].map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex items-center gap-2 px-4 py-3 text-xs font-bold border-b-2 transition cursor-pointer ${
                tab === id
                  ? 'border-blue-700 text-blue-900 bg-blue-50/50'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon size={15} />
              <span>{label}</span>
            </button>
          ))}
        </div>
        {tab !== 'tickets' && !(selectedTicketDetail || detailTargetId || detailError || detailLoading) && (
          <button
            type="button"
            onClick={() => setTab('tickets')}
            className="my-1.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
          >
            <ArrowLeft size={13} /> Back to All Tickets
          </button>
        )}
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-500">
          Loading admin console...
        </div>
      ) : (selectedTicketDetail || detailTargetId || detailError || detailLoading) ? (
        <TicketReportCard
          ticket={selectedTicketDetail}
          departments={departments}
          detailLoading={detailLoading}
          detailError={detailError}
          onRetry={() => detailTargetId && detailTargetId !== '__error__' && openTicketDetail(selectedTicketDetail || detailTargetId)}
          onBack={() => { closeTicketDetail(); loadAll(); }}
          onViewLocation={setSelectedLocationTicket}
          onResolve={setResolveModal}
          onReassign={setReassignModal}
          onAudit={async (gid) => {
            closeTicketDetail();
            setTab('audit');
            try {
              const logs = await fetchAuditLogs({ grievance_id: gid, limit: 150 });
              setAuditLogs(logs || []);
            } catch {
              // ignore
            }
          }}
          onConfirmGroup={handleAdminConfirmGroup}
          onStatusChange={handleAdminStatusChange}
          onReleaseSpam={handleAdminReleaseSpam}
        />
      ) : tab === 'tickets' ? (
        <div className="bg-white rounded-xl border border-slate-300 overflow-x-auto shadow-xs">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-100 text-slate-700 uppercase text-[11px]">
              <tr>
                <th className="px-4 py-3">Ticket ID</th>
                <th className="px-4 py-3">Citizen / Lang</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Stars</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">SLA Due / Risk</th>
                <th className="px-4 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {tickets.map((t) => (
                <tr key={t.grievance_id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono font-bold text-blue-900">{t.grievance_id}</td>
                  <td className="px-4 py-3">
                    <div className="font-bold text-slate-900">{t.citizen_name || 'Citizen'}</div>
                    <div className="text-[11px] text-slate-500">Lang: {(t.original_language || 'en').toUpperCase()}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-800">{t.category}</div>
                    <div className="text-[11px] text-slate-500">{t.department_id}</div>
                  </td>
                  <td className="px-4 py-3 font-bold">{t.priority}</td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-300 text-amber-900 font-bold">
                      {'★'.repeat(t.stars || 1)}{'☆'.repeat(Math.max(0, 5 - (t.stars || 1)))} ({t.stars || 1}/5)
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{t.status}</div>
                    {t.spam_flagged && t.spam_reason && (
                      <div className="text-[10px] text-amber-800 font-medium max-w-[200px] truncate" title={t.spam_reason}>
                        {t.spam_reason}
                      </div>
                    )}
                    {t.ai_auto_closed && (
                      <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-teal-50 text-teal-900 border border-teal-200">
                        AI-closed
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div>{t.sla_due_date}</div>
                    {t.sla_breach_risk && (
                      <span className="text-rose-700 font-bold flex items-center gap-1 text-[10px]">
                        <AlertTriangle size={10} /> SLA Breach Risk
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openTicketDetail(t)}
                      className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <FileText size={12} /> View in detail
                    </button>
                  </td>
                </tr>
              ))}
              {tickets.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">No live tickets yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : tab === 'officers' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Create Officer Form */}
          <form onSubmit={handleCreateOfficer} className="bg-white rounded-xl border border-slate-300 p-5 space-y-4 shadow-xs">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 border-b border-slate-200 pb-2">
              <UserPlus size={16} className="text-emerald-700" />
              <span>Create Officer Account</span>
            </h3>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Officer Full Name</label>
              <input
                type="text"
                value={offName}
                onChange={(e) => setOffName(e.target.value)}
                placeholder="Inspector Kulkarni"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Department</label>
              <div className="relative flex items-center">
                <Building2 size={14} className="text-slate-400 absolute left-2.5 pointer-events-none" />
                <select
                  value={offDept}
                  onChange={(e) => setOffDept(e.target.value)}
                  required
                  className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-300 text-xs outline-none bg-white"
                >
                  {departments.length === 0 && <option value="">Loading departments...</option>}
                  {departments.map((d) => (
                    <option key={d.department_id} value={d.department_id}>
                      {d.department_id} — {d.department_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Phone (optional)</label>
              <input
                type="text"
                value={offPhone}
                onChange={(e) => setOffPhone(e.target.value)}
                placeholder="e.g. 9823012345"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Username (optional)</label>
              <input
                type="text"
                value={offUsername}
                onChange={(e) => setOffUsername(e.target.value)}
                placeholder="auto-generated if blank"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Temporary Password</label>
              <input
                type="password"
                value={offTempPw}
                onChange={(e) => setOffTempPw(e.target.value)}
                placeholder="min 6 characters"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold cursor-pointer"
            >
              Provision Officer
            </button>
          </form>

          {/* Officer Table */}
          <div className="lg:col-span-2 bg-white rounded-xl border border-slate-300 overflow-x-auto shadow-xs">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-100 text-slate-700 uppercase text-[11px]">
                <tr>
                  <th className="px-4 py-3">Officer</th>
                  <th className="px-4 py-3">Username / Phone</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {officers.map((o) => {
                  const deptObj = departments.find((d) => d.department_id === o.department_id);
                  return (
                    <tr key={o.user_id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-bold text-slate-900">{o.name}</td>
                      <td className="px-4 py-3">
                        <div className="font-mono text-slate-800">{o.username}</div>
                        <div className="text-[11px] text-slate-500">{o.phone || 'No phone'}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-800">{o.department_id || 'Unassigned'}</div>
                        {deptObj && <div className="text-[11px] text-slate-500">{deptObj.department_name}</div>}
                      </td>
                      <td className="px-4 py-3">
                        {o.is_active ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-[11px]">
                            <CheckCircle2 size={11} /> Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 text-rose-800 border border-rose-200 font-bold text-[11px]">
                            <Ban size={11} /> Disabled
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(o)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-bold border bg-blue-50 text-blue-800 border-blue-300 hover:bg-blue-100 cursor-pointer"
                          >
                            <Edit3 size={11} /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => { setResetPwOfficer(o); setNewPasswordInput(''); }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-bold border bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100 cursor-pointer"
                          >
                            <KeyRound size={11} /> Reset Password
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleOfficer(o)}
                            className={`px-2.5 py-1 rounded text-xs font-bold border cursor-pointer ${
                              o.is_active
                                ? 'bg-rose-50 text-rose-800 border-rose-300 hover:bg-rose-100'
                                : 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                            }`}
                          >
                            {o.is_active ? 'Disable' : 'Enable'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {officers.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                      No officer accounts provisioned yet. Create one using the form.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-300 p-4 space-y-2.5 max-h-[540px] overflow-y-auto shadow-xs">
          {auditLogs.map((l) => (
            <div key={l.log_id} className="p-3 rounded-lg border border-slate-200 bg-slate-50 text-xs">
              <div className="flex items-center justify-between gap-2 font-bold text-slate-900">
                <span>[{l.actor}] {l.tool_action} {l.grievance_id ? `· ${l.grievance_id}` : ''}</span>
                <span className="text-[11px] font-normal text-slate-500">{l.timestamp}</span>
              </div>
              <p className="text-slate-700 mt-1">{l.reasoning}</p>
            </div>
          ))}
        </div>
      )}

      {/* Edit Officer Modal */}
      {editingOfficer && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleSaveOfficerEdit} className="bg-white rounded-2xl max-w-md w-full p-5 border border-slate-300 shadow-2xl space-y-3.5 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <Edit3 size={15} className="text-blue-700" /> Edit Officer ({editingOfficer.username})
              </h3>
              <button type="button" onClick={() => setEditingOfficer(null)} className="p-1 rounded hover:bg-slate-100 cursor-pointer">
                <X size={16} />
              </button>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Department</label>
              <select
                required
                value={editForm.department_id}
                onChange={(e) => setEditForm({ ...editForm, department_id: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 outline-none bg-white"
              >
                {departments.map((d) => (
                  <option key={d.department_id} value={d.department_id}>
                    {d.department_id} — {d.department_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Username</label>
              <input
                type="text"
                required
                value={editForm.username}
                onChange={(e) => setEditForm({ ...editForm, username: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Phone</label>
              <input
                type="text"
                value={editForm.phone}
                onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                placeholder="Optional phone number"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingOfficer(null)} className="px-3.5 py-2 border border-slate-300 rounded-lg font-bold text-slate-700 cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 bg-blue-800 hover:bg-blue-900 text-white rounded-lg font-bold cursor-pointer">
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reset Officer Password Modal */}
      {resetPwOfficer && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleResetPasswordSubmit} className="bg-white rounded-2xl max-w-sm w-full p-5 border border-slate-300 shadow-2xl space-y-3.5 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <KeyRound size={15} className="text-amber-700" /> Reset Officer Password
              </h3>
              <button type="button" onClick={() => setResetPwOfficer(null)} className="p-1 rounded hover:bg-slate-100 cursor-pointer">
                <X size={16} />
              </button>
            </div>
            <p className="text-slate-600">
              Set a new password for <strong>{resetPwOfficer.name}</strong> (<code>@{resetPwOfficer.username}</code>). The password is saved hashed and will never be shown back.
            </p>
            <div>
              <label className="block font-bold text-slate-700 mb-1">New Password (min 6 characters)</label>
              <input
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={newPasswordInput}
                onChange={(e) => setNewPasswordInput(e.target.value)}
                placeholder="Enter new password"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 outline-none focus:ring-2 focus:ring-amber-600"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setResetPwOfficer(null)} className="px-3.5 py-2 border border-slate-300 rounded-lg font-bold text-slate-700 cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 bg-amber-700 hover:bg-amber-800 text-white rounded-lg font-bold cursor-pointer">
                Reset Password
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reassign Modal */}
      {reassignModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setReassignModal(null)} />
          <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-sm p-6 border border-slate-300">
            <h2 className="font-bold text-slate-900 text-base mb-1">Assign / Reassign Department</h2>
            <p className="text-xs text-slate-500 mb-4">Case ID: <strong>{reassignModal.grievance_id}</strong></p>
            <select value={targetDept} onChange={e => setTargetDept(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 mb-3 outline-none focus:ring-2 focus:ring-blue-600">
              <option value="">Select Target Department</option>
              {departments.map(d => (
                <option key={d.department_id} value={d.department_id}>{d.department_name}</option>
              ))}
            </select>
            <textarea value={officerNotes} onChange={e => setOfficerNotes(e.target.value)}
              placeholder="Officer instruction / transfer notes..." rows={3}
              className="w-full border border-slate-300 rounded-lg p-2.5 text-xs text-slate-800 mb-4 outline-none focus:ring-2 focus:ring-blue-600 resize-none" />
            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => setReassignModal(null)}
                className="px-4 py-2 text-xs font-bold border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer">Cancel</button>
              <button type="button" onClick={handleAdminAssignSubmit}
                className="px-4 py-2 text-xs bg-blue-800 hover:bg-blue-900 text-white rounded-lg font-bold cursor-pointer shadow-xs">Confirm Transfer</button>
            </div>
          </div>
        </div>
      )}

      {/* Resolve Modal */}
      {resolveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setResolveModal(null)} />
          <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-sm p-6 border border-slate-300">
            <h2 className="font-bold text-slate-900 text-base mb-1">Complete Grievance Resolution</h2>
            <p className="text-xs text-slate-500 mb-4">Case ID: <strong>{resolveModal.grievance_id}</strong></p>
            <textarea value={resolutionText} onChange={e => setResolutionText(e.target.value)}
              placeholder="Record official department action taken for redressal..." rows={4}
              className="w-full border border-slate-300 rounded-lg p-2.5 text-xs text-slate-800 mb-4 outline-none focus:ring-2 focus:ring-emerald-600 resize-none font-medium" />
            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => setResolveModal(null)}
                className="px-4 py-2 text-xs font-bold border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer">Cancel</button>
              <button type="button" onClick={handleAdminResolveSubmit}
                className="px-4 py-2 text-xs bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-bold cursor-pointer shadow-xs">Confirm Resolution</button>
            </div>
          </div>
        </div>
      )}

      {selectedLocationTicket && (
        <LocationDetailsModal
          ticket={selectedLocationTicket}
          onClose={() => setSelectedLocationTicket(null)}
        />
      )}
    </div>
  );
}
