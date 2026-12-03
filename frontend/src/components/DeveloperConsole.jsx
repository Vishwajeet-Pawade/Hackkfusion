import React, { useState, useEffect } from 'react';
import {
  Terminal, Activity, RefreshCw, Clock, Trash2,
  Shield, Database, FileText, Lock
} from 'lucide-react';
import {
  fetchDevSystemHealth, fetchAuditLogs, fetchLiveGrievances,
  expireTicketSla, resetDevDatabase
} from '../api';

export default function DeveloperConsole() {
  const [health, setHealth] = useState(null);
  const [logs, setLogs] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [expireId, setExpireId] = useState('');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const [h, l, t] = await Promise.all([
        fetchDevSystemHealth(),
        fetchAuditLogs({ limit: 100 }),
        fetchLiveGrievances(),
      ]);
      setHealth(h);
      setLogs(l || []);
      setTickets(t || []);
    } catch (err) {
      setMsg(err.message || 'Failed to load developer telemetry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleExpireSla = async () => {
    if (!expireId.trim()) return;
    setMsg('');
    try {
      const updated = await expireTicketSla(expireId.trim());
      setMsg(`SLA moved into the past for ${updated.grievance_id} (due: ${updated.sla_due_date}).`);
      await loadData();
    } catch (err) {
      setMsg(err.message || 'Failed to expire SLA.');
    }
  };

  const handleResetDb = async () => {
    if (!window.confirm('Reset live grievances, reminders, notifications, webhooks, and audit logs? User accounts stay intact.')) {
      return;
    }
    setMsg('');
    try {
      const res = await resetDevDatabase();
      setMsg(`Database reset complete: cleared ${res.deleted?.live_grievances || 0} live ticket(s).`);
      await loadData();
    } catch (err) {
      setMsg(err.message || 'Failed to reset database.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-slate-900 rounded-2xl p-6 text-white shadow-md border border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400 mb-1">
            <Terminal size={16} />
            <span>Developer Diagnostics & Demo Controls</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight">System Health, Logs & Demo Tools</h1>
          <p className="text-xs text-slate-300 mt-1">
            Protected citizen grievances remain strictly masked in developer views.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-xs font-bold cursor-pointer"
        >
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs font-semibold">
          {msg}
        </div>
      )}

      {/* Health Cards */}
      {!loading && health && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white rounded-xl border border-slate-300 p-4 space-y-2 text-xs shadow-xs">
            <div className="font-bold text-slate-900 flex items-center gap-2 border-b border-slate-200 pb-2">
              <Activity size={15} className="text-emerald-600" /> Runtime Status
            </div>
            <div>Status: <strong className="text-emerald-700 uppercase">{health.status}</strong></div>
            <div>Gemini Key Configured: <strong>{String(health.flags?.gemini_api_configured)}</strong></div>
            <div>DEMO_ALLOW_PAST_SLA: <strong>{String(health.flags?.demo_allow_past_sla)}</strong></div>
            <div>Embedder Mode: <strong>{health.rag?.embedder_mode} ({health.flags?.incident_embedder})</strong></div>
          </div>

          <div className="bg-white rounded-xl border border-slate-300 p-4 space-y-2 text-xs shadow-xs">
            <div className="font-bold text-slate-900 flex items-center gap-2 border-b border-slate-200 pb-2">
              <Database size={15} className="text-blue-600" /> SQLite & Vector Counts
            </div>
            <div>Categories / Depts: <strong>{health.counts?.categories} / {health.counts?.departments}</strong></div>
            <div>History Rows / Chroma Vectors: <strong>{health.counts?.grievance_history} / {health.rag?.indexed_vectors}</strong></div>
            <div>Live Tickets / Reminders: <strong>{health.counts?.live_grievances} / {health.counts?.reminders}</strong></div>
            <div>Users / Active Sessions: <strong>{health.counts?.users} / {health.counts?.active_sessions}</strong></div>
          </div>

          <div className="bg-white rounded-xl border border-slate-300 p-4 space-y-3 text-xs shadow-xs">
            <div className="font-bold text-slate-900 flex items-center gap-2 border-b border-slate-200 pb-2">
              <Shield size={15} className="text-amber-600" /> Demo Tools
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={expireId}
                onChange={(e) => setExpireId(e.target.value)}
                placeholder="GRV-LIVE-0001"
                className="flex-1 px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs uppercase"
              />
              <button
                type="button"
                onClick={handleExpireSla}
                className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg flex items-center gap-1 cursor-pointer"
              >
                <Clock size={12} /> Expire SLA
              </button>
            </div>
            <button
              type="button"
              onClick={handleResetDb}
              className="w-full py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Trash2 size={13} /> Reset Live Database
            </button>
          </div>
        </div>
      )}

      {/* Protected-Masked Live Tickets View */}
      <div className="bg-white rounded-xl border border-slate-300 p-4 space-y-3 shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-200 pb-2">
          <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
            <Lock size={14} className="text-amber-700" /> Live Tickets (Protected Citizens Masked)
          </h3>
          <span className="text-xs text-slate-500">{tickets.length} ticket(s)</span>
        </div>
        <div className="overflow-x-auto max-h-64 overflow-y-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-100 text-slate-700 uppercase text-[10px]">
              <tr>
                <th className="px-3 py-2">ID</th>
                <th className="px-3 py-2">Citizen (Masked if Sensitive)</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Stars</th>
                <th className="px-3 py-2">SLA Due</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {tickets.map((t) => (
                <tr key={t.grievance_id}>
                  <td className="px-3 py-2 font-mono font-bold">{t.grievance_id}</td>
                  <td className="px-3 py-2">
                    <span className="font-semibold">{t.citizen_name}</span>
                    {t.sensitive && <span className="ml-2 px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">PROTECTED</span>}
                  </td>
                  <td className="px-3 py-2">{t.status}</td>
                  <td className="px-3 py-2">{t.stars || 1}/5</td>
                  <td className="px-3 py-2">{t.sla_due_date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* System Audit Logs */}
      <div className="bg-white rounded-xl border border-slate-300 p-4 space-y-3 shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-200 pb-2">
          <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
            <FileText size={14} className="text-blue-700" /> System & Agent Audit Logs
          </h3>
          <span className="text-xs text-slate-500">{logs.length} entries</span>
        </div>
        <div className="space-y-2 max-h-80 overflow-y-auto">
          {logs.map((l) => (
            <div key={l.log_id} className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs">
              <div className="flex justify-between font-bold text-slate-900">
                <span>[{l.actor}] {l.tool_action} {l.grievance_id ? `· ${l.grievance_id}` : ''}</span>
                <span className="text-[11px] font-normal text-slate-500">{l.timestamp}</span>
              </div>
              <p className="text-slate-700 mt-0.5">{l.reasoning}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
