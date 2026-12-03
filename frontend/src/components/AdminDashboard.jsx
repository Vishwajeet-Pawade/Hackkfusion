import React, { useState, useEffect } from 'react';
import {
  ShieldCheck, Users, FileText, Eye, RefreshCw, UserPlus,
  CheckCircle2, Ban, AlertTriangle, Building2
} from 'lucide-react';
import {
  fetchLiveGrievances, fetchAuditLogs, fetchAdminOfficers,
  createOfficerAccount, toggleOfficerStatus
} from '../api';

export default function AdminDashboard({ departments = [] }) {
  const [tab, setTab] = useState('tickets'); // 'tickets' | 'officers' | 'audit'
  const [tickets, setTickets] = useState([]);
  const [officers, setOfficers] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');

  // Create officer form
  const [offName, setOffName] = useState('');
  const [offDept, setOffDept] = useState('');
  const [offUsername, setOffUsername] = useState('');
  const [offTempPw, setOffTempPw] = useState('');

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
      });
      setMsg(`Created officer ${created.name} (username: ${created.username})`);
      setOffName('');
      setOffUsername('');
      setOffTempPw('');
      await loadAll();
    } catch (err) {
      setMsg(err.message || 'Failed to create officer');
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
        <button
          type="button"
          onClick={loadAll}
          className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-xs font-bold cursor-pointer"
        >
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-950 text-xs font-semibold">
          {msg}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-300 bg-white px-3 rounded-t-xl">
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

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-500">
          Loading admin console...
        </div>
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
                </tr>
              ))}
              {tickets.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">No live tickets yet.</td>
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
                  className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-300 text-xs outline-none bg-white"
                >
                  {departments.map((d) => (
                    <option key={d.department_id} value={d.department_id}>
                      {d.department_id} — {d.department_name}
                    </option>
                  ))}
                </select>
              </div>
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
                  <th className="px-4 py-3">Username</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {officers.map((o) => (
                  <tr key={o.user_id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-bold text-slate-900">{o.name}</td>
                    <td className="px-4 py-3 font-mono text-slate-700">{o.username}</td>
                    <td className="px-4 py-3">{o.department_id || 'All'}</td>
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
                      <button
                        type="button"
                        onClick={() => handleToggleOfficer(o)}
                        className={`px-3 py-1 rounded text-xs font-bold border cursor-pointer ${
                          o.is_active
                            ? 'bg-rose-50 text-rose-800 border-rose-300 hover:bg-rose-100'
                            : 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                        }`}
                      >
                        {o.is_active ? 'Disable' : 'Enable'}
                      </button>
                    </td>
                  </tr>
                ))}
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
    </div>
  );
}
