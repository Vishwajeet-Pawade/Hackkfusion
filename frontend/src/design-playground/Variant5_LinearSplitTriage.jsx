import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Lock, ShieldCheck } from 'lucide-react';

export default function Variant5_LinearSplitTriage({ role, tickets, onUpdateTicket }) {
  const [selectedId, setSelectedId] = useState(tickets[0]?.grievance_id);
  const [detailTab, setDetailTab] = useState('overview'); // 'overview' | 'evidence' | 'audit'

  const selected = tickets.find((t) => t.grievance_id === selectedId) || tickets[0];

  const slaBadgeStyle = (tier) => {
    if (tier === 'RED' || tier === 'OVERDUE') return 'bg-rose-50 text-rose-800 border-rose-200';
    if (tier === 'ORANGE') return 'bg-amber-50 text-amber-800 border-amber-200';
    return 'bg-emerald-50 text-emerald-800 border-emerald-200';
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[540px]">
        {/* Left 35% (4 cols): Compact 3-line Ticket Queue (Max 3 badges) */}
        <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 divide-y divide-slate-100">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">
              Queue ({role === 'officer' ? 'Dept Scoped' : 'All Tickets'})
            </span>
            <span className="text-xs text-slate-500 tabular-nums">{tickets.length}</span>
          </div>

          {tickets.map((t) => {
            const active = t.grievance_id === selected?.grievance_id;
            return (
              <button
                key={t.grievance_id}
                type="button"
                onClick={() => setSelectedId(t.grievance_id)}
                className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer space-y-1.5 ${
                  active ? 'bg-slate-100/90' : 'hover:bg-slate-50'
                }`}
              >
                {/* Line 1: ID + Max 2 Badges */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-500 tabular-nums">
                    {t.grievance_id}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-medium px-2 py-0.5 rounded bg-slate-200/80 text-slate-800">
                      {t.department_id}
                    </span>
                    <span className={`text-xs font-medium px-2 py-0.5 rounded border ${slaBadgeStyle(t.sla_alert_tier)}`}>
                      {t.sla_alert_tier}
                    </span>
                  </div>
                </div>
                {/* Line 2: Title */}
                <div className="text-sm font-semibold text-slate-900 line-clamp-1">{t.title}</div>
                {/* Line 3: Taluka + Status */}
                <div className="text-xs text-slate-500 flex items-center justify-between">
                  <span>{t.broad_location_taluka}</span>
                  <span>{t.status}</span>
                </div>
              </button>
            );
          })}
        </aside>

        {/* Right 65% (8 cols): Tabbed Detail Pane */}
        {selected && (
          <section className="lg:col-span-8 flex flex-col">
            {/* Dossier Header */}
            <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="font-semibold text-slate-900 tabular-nums">{selected.grievance_id}</span>
                  <span>·</span>
                  <span>{selected.department_name}</span>
                  {selected.sensitive && (
                    <span className="inline-flex items-center gap-1 text-amber-800 font-medium">
                      <Lock className="w-3.5 h-3.5" />
                      Sensitive Hold
                    </span>
                  )}
                </div>
                <h2 className="text-base font-bold text-slate-900 mt-1">{selected.title}</h2>
              </div>

              {!selected.sensitive && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateTicket(selected.grievance_id, {
                      status: 'Resolved - awaiting citizen confirmation',
                    })
                  }
                  className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-3.5 py-2 rounded-md cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Mark Proposed Resolved</span>
                </button>
              )}
            </div>

            {/* Detail Sub-Tabs */}
            <div className="px-6 border-b border-slate-200 flex gap-6 bg-slate-50/50">
              {[
                { id: 'overview', label: 'Overview' },
                { id: 'evidence', label: 'AI Evidence & Policy Gate' },
                { id: 'audit', label: 'Timeline & Langfuse Audit' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDetailTab(tab.id)}
                  className={`py-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                    detailTab === tab.id
                      ? 'border-slate-900 text-slate-900'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Tab Body */}
            <div className="p-6 space-y-5 flex-1">
              {detailTab === 'overview' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm border border-slate-200 rounded-lg p-4 bg-slate-50">
                    <div>
                      <div className="text-xs text-slate-500">Citizen</div>
                      <div className="font-medium text-slate-900 mt-0.5">{selected.citizen_name}</div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">Contact</div>
                      <div className="font-medium text-slate-900 mt-0.5 tabular-nums">{selected.citizen_contact}</div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">Location</div>
                      <div className="font-medium text-slate-900 mt-0.5">
                        {selected.broad_location_taluka} · {selected.broad_location_locality}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">Priority</div>
                      <div className="font-medium text-slate-900 mt-0.5">{selected.priority}</div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-500">Original & Normalized Complaint</div>
                    <p className="text-sm text-slate-800 leading-relaxed border border-slate-200 rounded-lg p-4">
                      {selected.original_text}
                    </p>
                    <p className="text-sm text-slate-600 leading-relaxed border border-slate-200 rounded-lg p-4 bg-slate-50">
                      {selected.complaint_text}
                    </p>
                  </div>
                </div>
              )}

              {detailTab === 'evidence' && (
                <div className="space-y-5">
                  <div className="border border-slate-200 rounded-lg p-4 bg-slate-50 space-y-1.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                      <ShieldCheck className="w-4 h-4 text-slate-700" />
                      <span>Policy Gate: {selected.policy_gate_status}</span>
                    </div>
                    <p className="text-sm text-slate-700">{selected.policy_gate_reason}</p>
                  </div>

                  {selected.sla_premortem && (
                    <div className="border border-amber-200 bg-amber-50 rounded-lg p-4 space-y-1">
                      <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
                        <AlertCircle className="w-4 h-4" />
                        <span>SLA Pre-Mortem Advisory</span>
                      </div>
                      <p className="text-sm text-amber-950">{selected.sla_premortem}</p>
                    </div>
                  )}

                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-slate-500">Top RAG Historical Precedents (Evidence Only)</h3>
                    <div className="space-y-2">
                      {selected.rag_precedents.map((p) => (
                        <div
                          key={p.id}
                          className="border border-slate-200 rounded-lg p-3 flex items-center justify-between gap-4 text-sm"
                        >
                          <div>
                            <span className="text-xs font-semibold text-slate-500 tabular-nums">{p.id}</span>
                            <p className="text-slate-800">{p.summary}</p>
                          </div>
                          <div className="text-right shrink-0 text-xs text-slate-600 tabular-nums">
                            <div className="font-semibold text-slate-900">{Math.round(p.similarity * 100)}% match</div>
                            <div>{p.days_to_resolve}d · {p.outcome}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {detailTab === 'audit' && (
                <div className="space-y-5">
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-slate-500">AI_SYSTEM Audit Trail</h3>
                    {selected.audit_logs.map((log, i) => (
                      <div key={i} className="border border-slate-200 rounded-lg p-3.5 space-y-1.5 text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                          <span className="font-semibold text-slate-900">
                            {log.actor} · {log.action}
                          </span>
                          <span className="tabular-nums">
                            {log.model} · conf: {log.confidence ?? 'N/A'} · {log.timestamp}
                          </span>
                        </div>
                        <p className="text-slate-700">{log.reasoning}</p>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-slate-500">Lifecycle Timeline</h3>
                    {selected.timeline.map((ev, i) => (
                      <div key={i} className="flex items-start justify-between gap-4 text-sm border-l-2 border-slate-300 pl-3 py-1">
                        <div>
                          <div className="font-semibold text-slate-900">{ev.stage} · {ev.status}</div>
                          <div className="text-slate-600">{ev.note}</div>
                        </div>
                        <span className="text-xs text-slate-500 shrink-0 tabular-nums">{ev.timestamp}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
