import React, { useState, useEffect } from 'react';
import {
  Webhook, Mail, MessageCircle, RefreshCw, Zap, AlertTriangle,
  CheckCircle2, Lock, Send
} from 'lucide-react';
import { authHeaders } from '../api';
import { SectionPanel, EmptyState, ErrorState, LoadingState } from './officer/OfficerUi';

export default function ActionCenter({ apiBase = '/api/actions' }) {
  const [webhooks, setWebhooks] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [activeView, setActiveView] = useState('whatsapp'); // 'whatsapp' | 'email' | 'webhooks'
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [grievanceIdInput, setGrievanceIdInput] = useState('');
  const [actionMsg, setActionMsg] = useState('');
  const [actionIsError, setActionIsError] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [whRes, notifRes] = await Promise.all([
        fetch(`${apiBase}/webhooks`, { headers: authHeaders() }),
        fetch(`${apiBase}/notifications`, { headers: authHeaders() })
      ]);
      if (!whRes.ok || !notifRes.ok) {
        throw new Error('Failed to load action logs from server.');
      }
      setWebhooks(await whRes.json());
      setNotifications(await notifRes.json());
    } catch (err) {
      console.error('ActionCenter load error:', err);
      setLoadError(err?.message || 'Unable to connect to Action Center logs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRunForTicket = async (e) => {
    if (e) e.preventDefault();
    if (!grievanceIdInput.trim() || loading) return;
    setLoading(true);
    setActionMsg('');
    setActionIsError(false);
    try {
      const res = await fetch(`${apiBase}/execute/${grievanceIdInput.trim()}`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ language: 'mr', force_webhook: true })
      });
      const data = await res.json();
      if (!res.ok) {
        setActionIsError(true);
        setActionMsg(data?.detail || 'Execution failed for specified complaint ID.');
      } else {
        setActionMsg(`Executed actions for ${data.grievance_id} (${data.assignment?.mode}).`);
      }
      await loadData();
    } catch {
      setActionIsError(true);
      setActionMsg('Failed to execute actions.');
    } finally {
      setLoading(false);
    }
  };

  const handleEscalateSla = async () => {
    if (loading) return;
    setLoading(true);
    setActionMsg('');
    setActionIsError(false);
    try {
      const res = await fetch(`${apiBase}/escalate-sla`, { method: 'POST', headers: authHeaders() });
      const data = await res.json();
      if (!res.ok) {
        setActionIsError(true);
        setActionMsg(data?.detail || 'SLA escalation sweep failed.');
      } else {
        setActionMsg(`SLA Escalation sweep complete: ${data.escalated_count} ticket(s) escalated.`);
      }
      await loadData();
    } catch {
      setActionIsError(true);
      setActionMsg('SLA escalation failed.');
    } finally {
      setLoading(false);
    }
  };

  const whatsappList = notifications.filter((n) => n.channel === 'WHATSAPP');
  const emailList = notifications.filter((n) => n.channel === 'EMAIL');

  return (
    <SectionPanel
      title="Autonomous Action & Notification Center"
      subtitle="Audit of departmental assignments, simulated multilingual alerts, and webhook dispatch payloads"
      icon={Zap}
      headerRight={
        <form onSubmit={handleRunForTicket} className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            aria-label="Complaint ID to dispatch"
            value={grievanceIdInput}
            onChange={(e) => setGrievanceIdInput(e.target.value)}
            placeholder="GRV-LIVE-0001"
            className="min-h-[44px] w-40 px-3 py-2 text-xs font-mono border border-slate-300 bg-slate-50 focus:bg-white rounded-md uppercase outline-none focus:ring-2 focus:ring-blue-700"
          />
          <button
            type="submit"
            disabled={loading || !grievanceIdInput.trim()}
            className="min-h-[44px] px-3.5 py-2 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-semibold rounded-md inline-flex items-center gap-1.5 cursor-pointer transition"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Execute Actions</span>
          </button>
          <button
            type="button"
            onClick={handleEscalateSla}
            disabled={loading}
            className="min-h-[44px] px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-300 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 cursor-pointer transition"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Escalate SLA</span>
          </button>
          <button
            type="button"
            onClick={loadData}
            aria-label="Refresh action logs"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center border border-slate-300 rounded-md hover:bg-slate-50 text-slate-800 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </form>
      }
    >
      <div className="space-y-4">
        {actionMsg && (
          <div
            role="status"
            className={`px-4 py-3 border rounded-md text-xs font-semibold flex items-center gap-2 ${
              actionIsError
                ? 'bg-rose-50 border-rose-300 text-rose-900'
                : 'bg-emerald-50 border-emerald-300 text-emerald-900'
            }`}
          >
            {actionIsError ? <AlertTriangle className="w-4 h-4 flex-shrink-0" /> : <CheckCircle2 className="w-4 h-4 flex-shrink-0" />}
            <span>{actionMsg}</span>
          </div>
        )}

        {/* Channel Switcher */}
        <div className="flex flex-wrap gap-1.5 bg-slate-100 p-1 rounded-md border border-slate-200 w-fit" role="tablist" aria-label="Notification channels">
          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'whatsapp'}
            onClick={() => setActiveView('whatsapp')}
            className={`min-h-[40px] px-3.5 py-1.5 rounded text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition ${
              activeView === 'whatsapp' ? 'bg-white text-slate-950 shadow-2xs border border-slate-200' : 'text-slate-700 hover:text-slate-950'
            }`}
          >
            <MessageCircle className="w-3.5 h-3.5 text-emerald-700" />
            <span className="officer-tabular">WhatsApp ({whatsappList.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'email'}
            onClick={() => setActiveView('email')}
            className={`min-h-[40px] px-3.5 py-1.5 rounded text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition ${
              activeView === 'email' ? 'bg-white text-slate-950 shadow-2xs border border-slate-200' : 'text-slate-700 hover:text-slate-950'
            }`}
          >
            <Mail className="w-3.5 h-3.5 text-blue-700" />
            <span className="officer-tabular">Email Outbox ({emailList.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'webhooks'}
            onClick={() => setActiveView('webhooks')}
            className={`min-h-[40px] px-3.5 py-1.5 rounded text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition ${
              activeView === 'webhooks' ? 'bg-white text-slate-950 shadow-2xs border border-slate-200' : 'text-slate-700 hover:text-slate-950'
            }`}
          >
            <Webhook className="w-3.5 h-3.5 text-amber-700" />
            <span className="officer-tabular">Webhooks ({webhooks.length})</span>
          </button>
        </div>

        {loadError ? (
          <ErrorState title="Action Center Unavailable" message={loadError} onRetry={loadData} />
        ) : loading && notifications.length === 0 && webhooks.length === 0 ? (
          <LoadingState message="Loading action center logs..." />
        ) : activeView === 'whatsapp' ? (
          <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
            {whatsappList.length === 0 ? (
              <EmptyState
                title="No WhatsApp notifications logged"
                description="Simulated WhatsApp alerts appear here when complaints are routed or updated."
              />
            ) : (
              whatsappList.map((n) => (
                <div key={n.notification_id} className="p-4 rounded-md bg-slate-50 border border-slate-200 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-bold text-slate-900 inline-flex items-center gap-2">
                      <span>{n.grievance_id}</span>
                      {n.recipient_address?.includes('MASKED') && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-300 font-sans text-[11px] font-semibold">
                          <Lock className="w-3 h-3" /> Identity Masked
                        </span>
                      )}
                    </span>
                    <span className="text-slate-600 font-medium officer-tabular">
                      {n.recipient_address} · {String(n.language || 'en').toUpperCase()} · {n.created_at}
                    </span>
                  </div>
                  <pre className="whitespace-pre-wrap font-sans text-sm text-slate-900 bg-white p-3 rounded border border-slate-200 leading-relaxed">
                    {n.message_body}
                  </pre>
                </div>
              ))
            )}
          </div>
        ) : activeView === 'email' ? (
          <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
            {emailList.length === 0 ? (
              <EmptyState
                title="No email alerts logged"
                description="Departmental dispatch emails are recorded here when actions run."
              />
            ) : (
              emailList.map((n) => (
                <div key={n.notification_id} className="p-4 rounded-md bg-slate-50 border border-slate-200 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 text-sm">{n.subject}</span>
                    <span className="text-slate-600 font-medium officer-tabular">
                      To: {n.recipient_address} · {n.created_at}
                    </span>
                  </div>
                  <pre className="whitespace-pre-wrap font-sans text-sm text-slate-800 bg-white p-3 rounded border border-slate-200 leading-relaxed">
                    {n.message_body}
                  </pre>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
            {webhooks.length === 0 ? (
              <EmptyState
                title="No webhook dispatches recorded"
                description="Enter a complaint ID above and click Execute Actions to inspect webhook payloads."
              />
            ) : (
              webhooks.map((w) => (
                <div key={w.webhook_log_id} className="p-4 rounded-md bg-slate-50 border border-slate-200 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-900 border border-emerald-300 font-bold officer-tabular">
                        HTTP {w.http_status}
                      </span>
                      <span className="font-mono font-bold text-slate-900">{w.mock_webhook_id}</span>
                      <span className="text-slate-600">({w.execution_mode})</span>
                    </div>
                    <span className="text-slate-600 font-mono officer-tabular">{w.created_at}</span>
                  </div>
                  <pre className="text-xs bg-slate-900 text-emerald-300 p-3 rounded overflow-x-auto">
                    {w.payload_json}
                  </pre>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </SectionPanel>
  );
}
