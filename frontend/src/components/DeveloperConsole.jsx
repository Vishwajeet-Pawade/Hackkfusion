import React, { useState, useEffect } from 'react';
import {
  Terminal, Activity, RefreshCw, Clock, Trash2,
  Shield, Database, FileText, Lock
} from 'lucide-react';
import {
  fetchDevSystemHealth, fetchAuditLogs, fetchLiveGrievances,
  expireTicketSla, resetDevDatabase
} from '../api';
import { useUi } from '../context/UiContext';
import StatusBadge from './StatusBadge';

export default function DeveloperConsole() {
  const { notify, confirmAction, t } = useUi();
  const [health, setHealth] = useState(null);
  const [logs, setLogs] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [expireId, setExpireId] = useState('');
  const [msg, setMsg] = useState('');
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    setLoadError('');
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
      const m = err.message || 'Failed to load developer telemetry.';
      setLoadError(m);
      setMsg(m);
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
      const m = `SLA moved into the past for ${updated.grievance_id} (due: ${updated.sla_due_date}).`;
      setMsg(m);
      notify({ type: 'success', message: m });
      await loadData();
    } catch (err) {
      notify({ type: 'error', message: err.message || 'Failed to expire SLA.' });
    }
  };

  const handleResetDb = async () => {
    const res = await confirmAction({
      title: 'Reset Live Database',
      message: 'Reset live grievances, reminders, notifications, webhooks, and audit logs? User accounts stay intact.',
      confirmLabel: 'Reset Live Database',
      tone: 'danger',
    });
    if (!res?.confirmed) return;
    setMsg('');
    try {
      const resData = await resetDevDatabase();
      const m = `Database reset complete: cleared ${resData.deleted?.live_grievances || 0} live ticket(s).`;
      setMsg(m);
      notify({ type: 'success', message: m });
      await loadData();
    } catch (err) {
      notify({ type: 'error', message: err.message || 'Failed to reset database.' });
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-slate-900 rounded-2xl p-5 sm:p-6 text-white shadow-md border border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400 mb-1">
            <Terminal size={16} />
            <span>Developer Diagnostics & Demo Controls</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">{t('devConsoleTitle')}</h1>
          <p className="text-xs text-slate-300 mt-1">
            Protected citizen grievances remain strictly masked in developer views.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          className="min-h-[44px] flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-xs font-bold cursor-pointer"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> {t('refresh')}
        </button>
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs font-semibold">
          {msg}
        </div>
      )}

      {loadError ? (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-6 text-center space-y-3 text-xs text-rose-900">
          <p className="font-bold text-sm">{loadError}</p>
          <button
            type="button"
            onClick={loadData}
            className="min-h-[44px] px-4 py-2 bg-rose-700 hover:bg-rose-800 text-white font-bold rounded-lg cursor-pointer"
          >
            Retry Telemetry
          </button>
        </div>
      ) : loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-500">
          <RefreshCw size={16} className="animate-spin inline mr-2 text-blue-700" /> Loading telemetry...
        </div>
      ) : health && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="bg-white rounded-xl border border-slate-300 p-4 space-y-2 text-xs shadow-xs min-w-0">
            <div className="font-bold text-slate-900 flex items-center gap-2 border-b border-slate-200 pb-2">
              <Activity size={15} className="text-emerald-600" /> {t('runtimeStatus')}
            </div>
            <div>Status: <strong className="text-emerald-700 uppercase">{health.status}</strong></div>
            <div>Gemini Key Configured: <strong>{String(health.flags?.gemini_api_configured)}</strong></div>
            <div>DEMO_ALLOW_PAST_SLA: <strong>{String(health.flags?.demo_allow_past_sla)}</strong></div>
            <div>Embedder Mode: <strong>{health.rag?.embedder_mode} ({health.flags?.incident_embedder})</strong></div>
          </div>

          <div className="bg-white rounded-xl border border-slate-300 p-4 space-y-2 text-xs shadow-xs min-w-0">
            <div className="font-bold text-slate-900 flex items-center gap-2 border-b border-slate-200 pb-2">
              <Database size={15} className="text-blue-600" /> {t('sqliteVectorCounts')}
            </div>
            <div>Categories / Depts: <strong>{health.counts?.categories} / {health.counts?.departments}</strong></div>
            <div>History Rows / Chroma Vectors: <strong>{health.counts?.grievance_history} / {health.rag?.indexed_vectors}</strong></div>
            <div>Live Tickets / Reminders: <strong>{health.counts?.live_grievances} / {health.counts?.reminders}</strong></div>
            <div>Users / Active Sessions: <strong>{health.counts?.users} / {health.counts?.active_sessions}</strong></div>
          </div>

          <div className="bg-white rounded-xl border border-slate-300 p-4 space-y-3 text-xs shadow-xs min-w-0">
            <div className="font-bold text-slate-900 flex items-center gap-2 border-b border-slate-200 pb-2">
              <Shield size={15} className="text-amber-600" /> {t('demoTools')}
            </div>
            <div className="flex flex-col sm:flex-row gap-2 min-w-0">
              <input
                type="text"
                aria-label="Ticket ID for SLA expiration"
                value={expireId}
                onChange={(e) => setExpireId(e.target.value)}
                placeholder="GRV-LIVE-0001"
                className="min-w-0 flex-1 min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-xs uppercase"
              />
              <button
                type="button"
                onClick={handleExpireSla}
                className="min-h-[44px] px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg flex items-center justify-center gap-1 cursor-pointer flex-shrink-0"
              >
                <Clock size={12} /> {t('expireSla')}
              </button>
            </div>
            <button
              type="button"
              onClick={handleResetDb}
              className="w-full min-h-[44px] py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Trash2 size={13} /> {t('resetLiveDb')}
            </button>
          </div>
        </div>
      )}

      {/* Protected-Masked Live Tickets View */}
      <div className="bg-white rounded-xl border border-slate-300 p-4 space-y-3 shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-200 pb-2">
          <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
            <Lock size={14} className="text-amber-700" /> {t('liveTicketsMasked')}
          </h3>
          <span className="text-xs text-slate-500">{tickets.length} ticket(s)</span>
        </div>

        {tickets.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">No live tickets in database.</div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto max-h-64 overflow-y-auto">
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
                      <td className="px-3 py-2">
                        <StatusBadge ticket={t} />
                        {t.sla_breach_risk && <StatusBadge variant="sla_breach_risk" className="ml-1" />}
                      </td>
                      <td className="px-3 py-2">{t.stars || 1}/5</td>
                      <td className="px-3 py-2">{t.sla_due_date}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden divide-y divide-slate-200 max-h-72 overflow-y-auto">
              {tickets.map((t) => (
                <div key={t.grievance_id} className="py-3 space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-slate-900">{t.grievance_id}</span>
                    {t.sensitive && <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">PROTECTED</span>}
                  </div>
                  <div className="font-semibold text-slate-800">{t.citizen_name}</div>
                  <div className="text-slate-600 flex flex-wrap items-center gap-2 text-[11px]">
                    <StatusBadge ticket={t} />
                    <span>Stars: {t.stars || 1}/5</span>
                    <span>Due: {t.sla_due_date || 'N/A'}</span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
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
