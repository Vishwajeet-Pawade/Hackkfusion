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
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center space-x-2">
            <Zap className="w-5 h-5 text-emerald-600" />
            <span>Autonomous Action & Notification Center (Feature 06)</span>
          </h2>
          <p className="text-xs text-slate-500">
            Live feed of autonomous DB assignments, webhook dispatches, and simulated WhatsApp/Email status updates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={grievanceIdInput}
            onChange={(e) => setGrievanceIdInput(e.target.value)}
            placeholder="GRV-LIVE-0001"
            className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg uppercase outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <button
            type="button"
            onClick={handleRunForTicket}
            disabled={loading || !grievanceIdInput.trim()}
            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-xs font-semibold rounded-lg flex items-center space-x-1"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Execute Actions</span>
          </button>
          <button
            type="button"
            onClick={handleEscalateSla}
            disabled={loading}
            className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold rounded-lg flex items-center space-x-1"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Escalate SLA</span>
          </button>
          <button
            type="button"
            onClick={loadData}
            className="p-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {actionMsg && (
        <div className="px-3 py-2 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 font-medium flex items-center space-x-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{actionMsg}</span>
        </div>
      )}

      {/* Channel Tabs */}
      <div className="flex space-x-2 bg-slate-100 p-1 rounded-xl w-fit">
        <button
          type="button"
          onClick={() => setActiveView('whatsapp')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center space-x-1.5 ${
            activeView === 'whatsapp' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600'
          }`}
        >
          <MessageCircle className="w-3.5 h-3.5" />
          <span>WhatsApp ({whatsappList.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveView('email')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center space-x-1.5 ${
            activeView === 'email' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'
          }`}
        >
          <Mail className="w-3.5 h-3.5" />
          <span>Email Outbox ({emailList.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveView('webhooks')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center space-x-1.5 ${
            activeView === 'webhooks' ? 'bg-white text-amber-700 shadow-sm' : 'text-slate-600'
          }`}
        >
          <Webhook className="w-3.5 h-3.5" />
          <span>Webhooks ({webhooks.length})</span>
        </button>
      </div>

      {/* Content */}
      {activeView === 'whatsapp' && (
        <div className="space-y-3 max-h-96 overflow-y-auto">
          {whatsappList.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No WhatsApp dispatches logged yet.</p>
          ) : (
            whatsappList.map((n) => (
              <div key={n.notification_id} className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-emerald-900 flex items-center space-x-1.5">
                    <span>{n.grievance_id}</span>
                    {n.recipient_address?.includes('MASKED') && (
                      <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded bg-purple-100 text-purple-800 text-[10px]">
                        <Lock className="w-3 h-3" />
                        <span>PII Masked</span>
                      </span>
                    )}
                  </span>
                  <span className="text-slate-500">{n.recipient_address} · {n.language.toUpperCase()} · {n.created_at}</span>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-slate-800 bg-white p-2.5 rounded-lg border border-emerald-100">
                  {n.message_body}
                </pre>
              </div>
            ))
          )}
        </div>
      )}

      {activeView === 'email' && (
        <div className="space-y-3 max-h-96 overflow-y-auto">
          {emailList.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No Emails logged yet.</p>
          ) : (
            emailList.map((n) => (
              <div key={n.notification_id} className="p-3.5 rounded-xl bg-indigo-50/50 border border-indigo-200 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-indigo-950">{n.subject}</span>
                  <span className="text-slate-500">To: {n.recipient_address} · {n.created_at}</span>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-slate-700 bg-white p-2.5 rounded-lg border border-indigo-100">
                  {n.message_body}
                </pre>
              </div>
            ))
          )}
        </div>
      )}

      {activeView === 'webhooks' && (
        <div className="space-y-3 max-h-96 overflow-y-auto">
          {webhooks.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No Webhooks dispatched yet.</p>
          ) : (
            webhooks.map((w) => (
              <div key={w.webhook_log_id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">HTTP {w.http_status}</span>
                    <span className="font-mono font-bold text-slate-800">{w.mock_webhook_id}</span>
                    <span className="text-slate-500">({w.execution_mode})</span>
                  </div>
                  <span className="text-slate-400">{w.created_at}</span>
                </div>
                <pre className="text-[11px] bg-slate-900 text-emerald-300 p-2.5 rounded-lg overflow-x-auto">
                  {w.payload_json}
                </pre>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
