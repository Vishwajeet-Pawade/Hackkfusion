import React, { useState, useEffect } from 'react';
import {
  Webhook, Mail, MessageCircle, RefreshCw, Zap, AlertTriangle,
  CheckCircle2, Lock, Send
} from 'lucide-react';
import { authHeaders } from '../api';

export default function ActionCenter({ apiBase = '/api/actions' }) {
  const [webhooks, setWebhooks] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [activeView, setActiveView] = useState('whatsapp'); // 'whatsapp' | 'email' | 'webhooks'
  const [loading, setLoading] = useState(false);
  const [grievanceIdInput, setGrievanceIdInput] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const [whRes, notifRes] = await Promise.all([
        fetch(`${apiBase}/webhooks`, { headers: authHeaders() }),
        fetch(`${apiBase}/notifications`, { headers: authHeaders() })
      ]);
      if (whRes.ok) setWebhooks(await whRes.json());
      if (notifRes.ok) setNotifications(await notifRes.json());
    } catch (err) {
      console.error('ActionCenter load error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRunForTicket = async () => {
    if (!grievanceIdInput.trim()) return;
    setLoading(true);
    setActionMsg('');
    try {
      const res = await fetch(`${apiBase}/execute/${grievanceIdInput.trim()}`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ language: 'mr', force_webhook: true })
      });
      const data = await res.json();
      setActionMsg(res.ok ? `Executed actions for ${data.grievance_id} (${data.assignment?.mode})` : data.detail);
      await loadData();
    } catch (err) {
      setActionMsg('Failed to execute actions.');
    } finally {
      setLoading(false);
    }
  };

  const handleEscalateSla = async () => {
    setLoading(true);
    setActionMsg('');
    try {
      const res = await fetch(`${apiBase}/escalate-sla`, { method: 'POST', headers: authHeaders() });
      const data = await res.json();
      setActionMsg(`SLA Escalation sweep complete: ${data.escalated_count} ticket(s) escalated.`);
      await loadData();
    } catch (err) {
      setActionMsg('SLA escalation failed.');
    } finally {
      setLoading(false);
    }
  };

  const whatsappList = notifications.filter((n) => n.channel === 'WHATSAPP');
  const emailList = notifications.filter((n) => n.channel === 'EMAIL');

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
      {/* Header & Controls */}
      <div className="p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Zap className="w-4 h-4 text-emerald-600" />
            <span>Autonomous Action & Notification Center</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Live feed of departmental assignments, simulated WhatsApp/Email dispatches, and webhook payloads.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={grievanceIdInput}
            onChange={(e) => setGrievanceIdInput(e.target.value)}
            placeholder="GRV-LIVE-0001"
            className="px-3 py-1.5 text-xs font-mono border border-slate-200 bg-slate-50 focus:bg-white rounded-lg uppercase outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="button"
            onClick={handleRunForTicket}
            disabled={loading || !grievanceIdInput.trim()}
            className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Execute Actions</span>
          </button>
          <button
            type="button"
            onClick={handleEscalateSla}
            disabled={loading}
            className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Escalate SLA</span>
          </button>
          <button
            type="button"
            onClick={loadData}
            className="p-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600 cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="p-5 space-y-4">
        {actionMsg && (
          <div className="px-3.5 py-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            <span>{actionMsg}</span>
          </div>
        )}

        {/* Channel Switcher */}
        <div className="flex flex-wrap gap-1.5 bg-slate-100 p-1 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setActiveView('whatsapp')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition ${
              activeView === 'whatsapp' ? 'bg-white text-emerald-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>WhatsApp ({whatsappList.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveView('email')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition ${
              activeView === 'email' ? 'bg-white text-blue-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Email Outbox ({emailList.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveView('webhooks')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition ${
              activeView === 'webhooks' ? 'bg-white text-amber-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Webhook className="w-3.5 h-3.5" />
            <span>Webhooks ({webhooks.length})</span>
          </button>
        </div>

        {/* Feed */}
        {activeView === 'whatsapp' && (
          <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
            {whatsappList.length === 0 ? (
              <p className="text-xs text-slate-400 py-10 text-center">No WhatsApp dispatches logged yet.</p>
            ) : (
              whatsappList.map((n) => (
                <div key={n.notification_id} className="p-3.5 rounded-xl bg-emerald-50/40 border border-emerald-200/80 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-bold text-emerald-900 inline-flex items-center gap-1.5">
                      <span>{n.grievance_id}</span>
                      {n.recipient_address?.includes('MASKED') && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-sans text-[10px]">
                          <Lock className="w-3 h-3" /> PII Masked
                        </span>
                      )}
                    </span>
                    <span className="text-slate-500 officer-tabular">{n.recipient_address} · {n.language.toUpperCase()} · {n.created_at}</span>
                  </div>
                  <pre className="whitespace-pre-wrap font-sans text-slate-800 bg-white p-3 rounded-lg border border-emerald-100 leading-relaxed">
                    {n.message_body}
                  </pre>
                </div>
              ))
            )}
          </div>
        )}

        {activeView === 'email' && (
          <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
            {emailList.length === 0 ? (
              <p className="text-xs text-slate-400 py-10 text-center">No emails logged yet.</p>
            ) : (
              emailList.map((n) => (
                <div key={n.notification_id} className="p-3.5 rounded-xl bg-blue-50/30 border border-blue-200/80 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">{n.subject}</span>
                    <span className="text-slate-500 officer-tabular">To: {n.recipient_address} · {n.created_at}</span>
                  </div>
                  <pre className="whitespace-pre-wrap font-sans text-slate-700 bg-white p-3 rounded-lg border border-blue-100 leading-relaxed">
                    {n.message_body}
                  </pre>
                </div>
              ))
            )}
          </div>
        )}

        {activeView === 'webhooks' && (
          <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
            {webhooks.length === 0 ? (
              <p className="text-xs text-slate-400 py-10 text-center">No webhooks dispatched yet.</p>
            ) : (
              webhooks.map((w) => (
                <div key={w.webhook_log_id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold officer-tabular">
                        HTTP {w.http_status}
                      </span>
                      <span className="font-mono font-bold text-slate-800">{w.mock_webhook_id}</span>
                      <span className="text-slate-500">({w.execution_mode})</span>
                    </div>
                    <span className="text-slate-400 officer-tabular">{w.created_at}</span>
                  </div>
                  <pre className="text-[11px] bg-slate-900 text-emerald-300 p-3 rounded-lg overflow-x-auto">
                    {w.payload_json}
                  </pre>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
