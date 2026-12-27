import React, { useState } from 'react';
import { RotateCcw, ShieldAlert, X } from 'lucide-react';

export default function Variant6_AuditLedgerDrawer({ role, tickets, onUpdateTicket }) {
  const [selectedId, setSelectedId] = useState(null);
  const selected = tickets.find((t) => t.grievance_id === selectedId) || null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Grievance & Policy Audit Ledger
          </h1>
          <p className="text-sm text-slate-600">
            Viewing as <strong>{role}</strong>. Click any row to inspect RAG precedents, AI_SYSTEM logs, and dispute controls.
          </p>
        </div>
      </div>

      {/* Clean 5-Column Table (Zero Inline Row Forms) */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">ID</th>
                <th className="py-3 px-4">Summary</th>
                <th className="py-3 px-4">Taluka</th>
                <th className="py-3 px-4">Policy Gate</th>
                <th className="py-3 px-4">SLA</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {tickets.map((t) => (
                <tr
                  key={t.grievance_id}
                  onClick={() => setSelectedId(t.grievance_id)}
                  className="hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <td className="py-3.5 px-4 font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                    {t.grievance_id}
                  </td>
                  <td className="py-3.5 px-4 text-slate-800 max-w-md">
                    <div className="font-medium line-clamp-1">{t.title}</div>
                    <div className="text-xs text-slate-500 mt-0.5">{t.status}</div>
                  </td>
                  <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap">
                    {t.broad_location_taluka}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span
                      className={`text-xs font-medium px-2.5 py-0.5 rounded border ${
                        t.sensitive
                          ? 'bg-amber-50 text-amber-900 border-amber-200'
                          : 'bg-slate-100 text-slate-800 border-slate-200'
                      }`}
                    >
                      {t.policy_gate_status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap tabular-nums">
                    <span
                      className={`text-xs font-semibold ${
                        t.sla_alert_tier === 'RED'
                          ? 'text-rose-700'
                          : t.sla_alert_tier === 'ORANGE'
                          ? 'text-amber-700'
                          : 'text-emerald-700'
                      }`}
                    >
                      {t.sla_alert_tier} ({t.sla_risk_pct}%)
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Slide-Over Inspection & Dispute Drawer */}
      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setSelectedId(null)} />
          <aside className="relative w-full max-w-lg bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col z-10">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-slate-500 tabular-nums">
                  {selected.grievance_id} · {selected.department_id}
                </div>
                <h2 className="text-base font-bold text-slate-900 mt-0.5">{selected.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-6 overflow-y-auto flex-1">
              {selected.sensitive && (
                <div className="flex items-start gap-2.5 text-xs bg-amber-50 border border-amber-200 text-amber-950 rounded-lg p-3.5">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{selected.policy_gate_reason}</span>
                </div>
              )}

              {/* RAG Precedents */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-slate-500">RAG Historical Precedents</h3>
                <div className="space-y-2">
                  {selected.rag_precedents.map((p) => (
                    <div key={p.id} className="border border-slate-200 rounded-lg p-3 text-sm">
                      <div className="flex items-center justify-between text-xs text-slate-500 tabular-nums">
                        <span className="font-semibold text-slate-800">{p.id}</span>
                        <span>{Math.round(p.similarity * 100)}% · {p.days_to_resolve}d</span>
                      </div>
                      <p className="text-slate-700 mt-1">{p.summary}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* AI_SYSTEM Log */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-slate-500">AI_SYSTEM Audit Log</h3>
                <div className="space-y-2">
                  {selected.audit_logs.map((log, idx) => (
                    <div key={idx} className="border border-slate-200 rounded-lg p-3 bg-slate-50 text-sm space-y-1">
                      <div className="flex items-center justify-between text-xs text-slate-500 tabular-nums">
                        <span className="font-semibold text-slate-900">{log.actor} · {log.model}</span>
                        <span>conf: {log.confidence ?? 'N/A'}</span>
                      </div>
                      <div className="text-xs text-slate-500 tabular-nums">{log.timestamp}</div>
                      <p className="text-slate-700">{log.reasoning}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Dispute / Reopen Controls */}
            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
              <span className="text-xs text-slate-600">Status: <strong>{selected.status}</strong></span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateTicket(selected.grievance_id, {
                      status: 'Reopened - Dispute Under Review',
                    })
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-md border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Dispute / Reopen</span>
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
