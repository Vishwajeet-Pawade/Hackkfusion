import React, { useState, useEffect, useMemo, useRef } from 'react';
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
import {
  isTicketResolved,
  isAwaitingConfirmation,
  getDeadlineMetrics,
} from '../ui2/ui2Helpers';

const SUMMARY_COPY = {
  en: {
    atAGlance: 'Tickets at a glance',
    categoryCol: 'Category',
    countCol: 'Count',
    all: 'Total complaints',
    open: 'Open',
    due_soon: 'Due soon',
    overdue: 'Overdue',
    review: 'Needs review',
    resolved: 'Resolved',
    showing: 'Filter:',
    showAll: 'Show all',
    noMatch: 'No masked tickets match this filter.',
    ticketCount: (n) => `${n} ticket(s)`,
    diagBadge: 'Developer · System Diagnostics',
    diagHeading: 'System Diagnostics (Live Backend Telemetry)',
    diagSub: 'Real-time runtime flags, database counts, and vector index stats from /api/dev/system. No citizen PII is exposed here.',
    lastChecked: 'Last checked',
    apiStatus: 'API status',
    geminiFlag: 'Gemini API key configured',
    pastSlaFlag: 'DEMO_ALLOW_PAST_SLA',
    embedderMode: 'Embedder mode',
    embedderFlag: 'INCIDENT_EMBEDDER',
    ragCollection: 'Vector collection',
    ragVectors: 'Indexed Chroma vectors',
    auditLogsCount: 'Audit log rows',
    enabled: 'Enabled',
    disabled: 'Disabled',
    yes: 'Yes',
    no: 'No',
    unavailable: '—',
  },
  mr: {
    atAGlance: 'तक्रारींचा गोषवारा',
    categoryCol: 'प्रवर्ग',
    countCol: 'संख्या',
    all: 'एकूण तक्रारी',
    open: 'प्रलंबित / सुरू',
    due_soon: 'लवकरच मुदत संपणाऱ्या',
    overdue: 'मुदतबाह्य',
    review: 'मानवी तपासणी आवश्यक',
    resolved: 'निराकरण पूर्ण',
    showing: 'फिल्टर:',
    showAll: 'सर्व दाखवा',
    noMatch: 'या फिल्टरनुसार कोणतीही गोपनीय तक्रार नाही.',
    ticketCount: (n) => `${n} तक्रार(री)`,
    diagBadge: 'डेव्हलपर · सिस्टम निदान',
    diagHeading: 'सिस्टम निदान (थेट बॅकएंड माहिती)',
    diagSub: '/api/dev/system वरून मिळणारी प्रत्यक्ष स्थिती, डेटाबेस संख्या आणि वेक्टर इंडेक्स तपशील. येथे नागरिकांची वैयक्तिक माहिती उघड केली जात नाही.',
    lastChecked: 'शेवटची तपासणी',
    apiStatus: 'API स्थिती',
    geminiFlag: 'Gemini API की सेट आहे का',
    pastSlaFlag: 'DEMO_ALLOW_PAST_SLA',
    embedderMode: 'एम्बेडेर मोड',
    embedderFlag: 'INCIDENT_EMBEDDER',
    ragCollection: 'वेक्टर कलेक्शन',
    ragVectors: 'इंडेक्स केलेले Chroma वेक्टर',
    auditLogsCount: 'ऑडिट लॉग नोंदी',
    enabled: 'सुरू',
    disabled: 'बंद',
    yes: 'होय',
    no: 'नाही',
    unavailable: '—',
  },
  hi: {
    atAGlance: 'शिकायतों का संक्षिप्त विवरण',
    categoryCol: 'श्रेणी',
    countCol: 'संख्या',
    all: 'कुल शिकायतें',
    open: 'सक्रिय / खुली',
    due_soon: 'जल्द समय-सीमा समाप्त',
    overdue: 'अतिदेय (विलंबित)',
    review: 'समीक्षा आवश्यक',
    resolved: 'निस्तारित',
    showing: 'फ़िल्टर:',
    showAll: 'सभी दिखाएँ',
    noMatch: 'इस फ़िल्टर से कोई गोपनीय शिकायत नहीं मिली।',
    ticketCount: (n) => `${n} शिकायत(तें)`,
    diagBadge: 'डेवलपर · सिस्टम निदान',
    diagHeading: 'सिस्टम निदान (लाइव बैकएंड टेलीमेट्री)',
    diagSub: '/api/dev/system से प्राप्त वास्तविक रनटाइम फ़्लैग, डेटाबेस गणना और वेक्टर इंडेक्स आँकड़े। यहाँ नागरिक की व्यक्तिगत जानकारी नहीं दिखती।',
    lastChecked: 'अंतिम जाँच',
    apiStatus: 'API स्थिति',
    geminiFlag: 'Gemini API कुंजी सेट है',
    pastSlaFlag: 'DEMO_ALLOW_PAST_SLA',
    embedderMode: 'एम्बेडेर मोड',
    embedderFlag: 'INCIDENT_EMBEDDER',
    ragCollection: 'वेक्टर कलेक्शन',
    ragVectors: 'इंडेक्स किए गए Chroma वेक्टर',
    auditLogsCount: 'ऑडिट लॉग प्रविष्टियाँ',
    enabled: 'सक्षम',
    disabled: 'अक्षम',
    yes: 'हाँ',
    no: 'नहीं',
    unavailable: '—',
  },
};

function matchesFilterKind(ticket, kind) {
  if (kind === 'open') return !isTicketResolved(ticket) && !isAwaitingConfirmation(ticket);
  if (kind === 'due_soon') {
    if (isTicketResolved(ticket)) return false;
    const m = getDeadlineMetrics(ticket);
    return ticket.sla_alert_tier === 'ORANGE' || m.kind === 'due_today';
  }
  if (kind === 'overdue') return !isTicketResolved(ticket) && getDeadlineMetrics(ticket).kind === 'overdue';
  if (kind === 'review') {
    return ticket.policy_gate_status === 'HUMAN_REVIEW_REQUIRED' || ticket.status === 'Flagged - Spam Review';
  }
  if (kind === 'resolved') return isTicketResolved(ticket);
  return true;
}

export default function DeveloperConsole() {
  const { notify, confirmAction, t, lang } = useUi();
  const c = SUMMARY_COPY[lang] || SUMMARY_COPY.en;
  const ticketsSectionRef = useRef(null);
  const [health, setHealth] = useState(null);
  const [logs, setLogs] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [filterKind, setFilterKind] = useState('all');
  const [expireId, setExpireId] = useState('');
  const [msg, setMsg] = useState('');
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);

  const counts = useMemo(() => ({
    all: tickets.length,
    open: tickets.filter((tk) => matchesFilterKind(tk, 'open')).length,
    due_soon: tickets.filter((tk) => matchesFilterKind(tk, 'due_soon')).length,
    overdue: tickets.filter((tk) => matchesFilterKind(tk, 'overdue')).length,
    review: tickets.filter((tk) => matchesFilterKind(tk, 'review')).length,
    resolved: tickets.filter((tk) => matchesFilterKind(tk, 'resolved')).length,
  }), [tickets]);

  const filteredTickets = useMemo(
    () => tickets.filter((tk) => matchesFilterKind(tk, filterKind)),
    [tickets, filterKind]
  );

  const openFilteredTickets = (kind) => {
    setFilterKind(kind);
    if (ticketsSectionRef.current) {
      ticketsSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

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
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-300 mb-1">
            <Terminal size={16} />
            <span>{c.diagBadge}</span>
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
        <section className="space-y-4">
          <div className="bg-slate-50 border border-slate-300 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Activity size={16} className="text-emerald-700 shrink-0" />
                <span>{c.diagHeading}</span>
              </h2>
              <p className="text-xs text-slate-700 mt-0.5">{c.diagSub}</p>
            </div>
            <div className="text-xs text-slate-700 font-mono shrink-0">
              {c.lastChecked}: <strong>{health.timestamp ? String(health.timestamp).replace('T', ' ').slice(0, 19) : c.unavailable}</strong>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="bg-white rounded-xl border border-slate-300 p-4 space-y-2 text-xs shadow-xs min-w-0">
              <div className="font-bold text-slate-900 flex items-center gap-2 border-b border-slate-200 pb-2">
                <Activity size={15} className="text-emerald-700" /> {t('runtimeStatus')}
              </div>
              <div className="flex justify-between gap-2"><span>{c.apiStatus}:</span><strong className="text-emerald-800 uppercase">{health.status || c.unavailable}</strong></div>
              <div className="flex justify-between gap-2"><span>{c.geminiFlag}:</span><strong>{health.flags?.gemini_api_configured ? c.yes : c.no}</strong></div>
              <div className="flex justify-between gap-2"><span>{c.pastSlaFlag}:</span><strong>{health.flags?.demo_allow_past_sla ? c.enabled : c.disabled}</strong></div>
              <div className="flex justify-between gap-2"><span>{c.embedderMode}:</span><strong className="font-mono text-right break-all">{health.rag?.embedder_mode || c.unavailable}</strong></div>
              <div className="flex justify-between gap-2"><span>{c.embedderFlag}:</span><strong className="font-mono text-right break-all">{health.flags?.incident_embedder || c.unavailable}</strong></div>
              <div className="flex justify-between gap-2"><span>{c.ragCollection}:</span><strong className="font-mono text-right break-all">{health.rag?.collection_name || c.unavailable}</strong></div>
            </div>

            <div className="bg-white rounded-xl border border-slate-300 p-4 space-y-2 text-xs shadow-xs min-w-0">
              <div className="font-bold text-slate-900 flex items-center gap-2 border-b border-slate-200 pb-2">
                <Database size={15} className="text-blue-700" /> {t('sqliteVectorCounts')}
              </div>
              <div className="flex justify-between gap-2"><span>Categories / Depts:</span><strong className="tabular-nums">{health.counts?.categories ?? c.unavailable} / {health.counts?.departments ?? c.unavailable}</strong></div>
              <div className="flex justify-between gap-2"><span>History Rows:</span><strong className="tabular-nums">{health.counts?.grievance_history ?? c.unavailable}</strong></div>
              <div className="flex justify-between gap-2"><span>{c.ragVectors}:</span><strong className="tabular-nums">{health.rag?.indexed_vectors ?? c.unavailable}</strong></div>
              <div className="flex justify-between gap-2"><span>Live Tickets / Reminders:</span><strong className="tabular-nums">{health.counts?.live_grievances ?? c.unavailable} / {health.counts?.reminders ?? c.unavailable}</strong></div>
              <div className="flex justify-between gap-2"><span>{c.auditLogsCount}:</span><strong className="tabular-nums">{health.counts?.audit_logs ?? c.unavailable}</strong></div>
              <div className="flex justify-between gap-2"><span>Users / Active Sessions:</span><strong className="tabular-nums">{health.counts?.users ?? c.unavailable} / {health.counts?.active_sessions ?? c.unavailable}</strong></div>
            </div>

            <div className="bg-white rounded-xl border border-slate-300 p-4 space-y-3 text-xs shadow-xs min-w-0">
              <div className="font-bold text-slate-900 flex items-center gap-2 border-b border-slate-200 pb-2">
                <Shield size={15} className="text-amber-700" /> {t('demoTools')}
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
                  className="min-h-[44px] px-3.5 py-2 bg-amber-700 hover:bg-amber-800 text-white font-bold rounded-lg flex items-center justify-center gap-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-900 cursor-pointer flex-shrink-0"
                >
                  <Clock size={12} /> {t('expireSla')}
                </button>
              </div>
              <button
                type="button"
                onClick={handleResetDb}
                className="w-full min-h-[44px] py-2 bg-rose-700 hover:bg-rose-800 text-white font-bold rounded-lg flex items-center justify-center gap-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-900 cursor-pointer"
              >
                <Trash2 size={13} /> {t('resetLiveDb')}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Clickable Summary Counts (uses already-masked developer ticket list) */}
      {!loading && !loadError && (
      <section className="bg-white rounded-xl border border-slate-300 p-4 space-y-3 shadow-xs">
        <h2 className="text-sm font-bold text-slate-900">{c.atAGlance}</h2>
        <div className="max-w-xl border border-slate-200 rounded-[4px] overflow-hidden">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-100 border-b border-slate-200 text-slate-900">
              <tr>
                <th className="py-2.5 px-4 font-bold">{c.categoryCol}</th>
                <th className="py-2.5 px-4 font-bold text-right">{c.countCol}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {[
                ['all', c.all, counts.all],
                ['open', c.open, counts.open],
                ['due_soon', c.due_soon, counts.due_soon],
                ['overdue', c.overdue, counts.overdue],
                ['review', c.review, counts.review],
                ['resolved', c.resolved, counts.resolved],
              ].map(([kind, label, val]) => {
                const isActive = filterKind === kind;
                return (
                  <tr key={kind} className={isActive ? 'bg-slate-100' : 'bg-white'}>
                    <td colSpan={2} className="p-0">
                      <button
                        type="button"
                        aria-pressed={isActive}
                        aria-label={`${label}: ${val}`}
                        onClick={() => openFilteredTickets(kind)}
                        className="group w-full min-h-[44px] flex items-center justify-between gap-4 py-2.5 px-4 text-left text-slate-900 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-slate-900 focus-visible:bg-slate-100 transition-colors cursor-pointer"
                      >
                        <span className={`${isActive ? 'font-bold underline' : 'font-medium'} break-words group-hover:underline group-focus-visible:underline`}>
                          {label}
                        </span>
                        <span className="shrink-0 text-right tabular-nums text-blue-800 font-bold underline">
                          {val}
                        </span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      )}

      {/* Protected-Masked Live Tickets View */}
      <div ref={ticketsSectionRef} className="bg-white rounded-xl border border-slate-300 p-4 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
          <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
            <Lock size={14} className="text-amber-700" /> {t('liveTicketsMasked')}
          </h3>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {filterKind !== 'all' && (
              <>
                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-semibold border border-slate-300">
                  {c.showing} {c[filterKind]}
                </span>
                <button
                  type="button"
                  onClick={() => setFilterKind('all')}
                  className="min-h-[32px] px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-900 font-semibold hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 cursor-pointer"
                >
                  {c.showAll}
                </button>
              </>
            )}
            <span className="text-slate-600 tabular-nums">{c.ticketCount(filteredTickets.length)}</span>
          </div>
        </div>

        {tickets.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">No live tickets in database.</div>
        ) : filteredTickets.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-600">{c.noMatch}</div>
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
                  {filteredTickets.map((t) => (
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
              {filteredTickets.map((t) => (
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
