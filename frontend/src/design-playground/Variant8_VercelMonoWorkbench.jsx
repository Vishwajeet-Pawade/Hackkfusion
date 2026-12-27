import React, { useState } from 'react';
import { ArrowUpRight, Check, FileText, Lock, Shield } from 'lucide-react';
import { LANG_COPY } from './mockData';

export default function Variant8_VercelMonoWorkbench({ role, tickets, onUpdateTicket, onAddTicket }) {
  const [selectedId, setSelectedId] = useState(tickets[0]?.grievance_id);
  const [draftText, setDraftText] = useState('');
  const [filterDept, setFilterDept] = useState('ALL');

  const selected = tickets.find((t) => t.grievance_id === selectedId) || tickets[0];
  const visibleTickets =
    role === 'officer' && filterDept !== 'ALL'
      ? tickets.filter((t) => t.department_id === filterDept)
      : tickets;

  const statusDot = (tier) => {
    if (tier === 'RED' || tier === 'OVERDUE') return 'bg-rose-500';
    if (tier === 'ORANGE') return 'bg-amber-500';
    return 'bg-emerald-500';
  };

  return (
    <div className="bg-[#fafafa] min-h-[calc(100vh-3.5rem)] text-neutral-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Monochrome Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-neutral-200 pb-5">
          <div>
            <div className="text-xs font-medium text-neutral-500">
              SamadhanAI · {role.charAt(0).toUpperCase() + role.slice(1)} Workspace
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-black mt-1">
              {role === 'citizen'
                ? 'Submit & Track Grievances'
                : role === 'officer'
                ? 'Department Triage Queue'
                : 'District Governance & Audit'}
            </h1>
          </div>

          {role === 'officer' && (
            <div className="inline-flex border border-neutral-200 bg-white rounded-md p-0.5 text-xs">
              {['ALL', 'D001', 'D005', 'D016'].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setFilterDept(d)}
                  className={`px-3 py-1 rounded font-medium cursor-pointer ${
                    filterDept === d ? 'bg-black text-white' : 'text-neutral-600 hover:text-black'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* CITIZEN VIEW (Vercel Clean) */}
        {role === 'citizen' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white border border-neutral-200 rounded-lg p-6 space-y-4">
              <h2 className="text-sm font-semibold text-black">New Grievance</h2>
              <textarea
                rows={4}
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                placeholder={LANG_COPY.mr.placeholder}
                className="w-full text-sm p-3 rounded-md border border-neutral-200 focus:outline-none focus:border-black"
              />
              <button
                type="button"
                onClick={() => {
                  const val = draftText.trim() || LANG_COPY.mr.sample;
                  onAddTicket({
                    ...tickets[2],
                    grievance_id: `GRV-DEMO-${1004 + tickets.length}`,
                    title: val.slice(0, 56),
                    original_text: val,
                    complaint_text: val,
                    status: 'In Progress',
                  });
                  setDraftText('');
                }}
                className="w-full bg-black hover:bg-neutral-800 text-white text-sm font-medium py-2.5 rounded-md cursor-pointer"
              >
                File with AI Draft Check
              </button>
            </div>

            <div className="lg:col-span-7 space-y-3">
              {tickets.map((t) => (
                <div
                  key={t.grievance_id}
                  className="bg-white border border-neutral-200 rounded-lg p-4 flex items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs text-neutral-500 tabular-nums">
                      <span className={`w-2 h-2 rounded-full ${statusDot(t.sla_alert_tier)}`} />
                      <span className="font-medium text-neutral-900">{t.grievance_id}</span>
                      <span>·</span>
                      <span>{t.broad_location_taluka}</span>
                    </div>
                    <div className="text-sm font-medium text-black">{t.title}</div>
                    <div className="text-xs text-neutral-500">{t.status}</div>
                  </div>
                  {t.status === 'Resolved - awaiting citizen confirmation' && (
                    <button
                      type="button"
                      onClick={() => onUpdateTicket(t.grievance_id, { status: 'Resolved' })}
                      className="inline-flex items-center gap-1 bg-black text-white text-xs font-medium px-3 py-1.5 rounded-md shrink-0 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Confirm</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* OFFICER / ADMIN VIEW (Vercel Monochrome Split) */}
        {(role === 'officer' || role === 'admin') && (
          <div className="space-y-6">
            {/* 3 North-Star Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white border border-neutral-200 rounded-lg p-4">
                <div className="text-xs text-neutral-500">Active Tickets</div>
                <div className="text-2xl font-semibold text-black mt-1 tabular-nums">{visibleTickets.length}</div>
              </div>
              <div className="bg-white border border-neutral-200 rounded-lg p-4">
                <div className="text-xs text-neutral-500">Auto-Close Blocked (Sensitive)</div>
                <div className="text-2xl font-semibold text-black mt-1 tabular-nums">
                  {visibleTickets.filter((t) => t.sensitive).length}
                </div>
              </div>
              <div className="bg-white border border-neutral-200 rounded-lg p-4">
                <div className="text-xs text-neutral-500">AI_SYSTEM Logged Events</div>
                <div className="text-2xl font-semibold text-black mt-1 tabular-nums">
                  {visibleTickets.reduce((acc, t) => acc + t.audit_logs.length, 0)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 bg-white border border-neutral-200 rounded-lg divide-y divide-neutral-200">
                {visibleTickets.map((t) => (
                  <button
                    key={t.grievance_id}
                    type="button"
                    onClick={() => setSelectedId(t.grievance_id)}
                    className={`w-full text-left p-4 transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                      selected?.grievance_id === t.grievance_id ? 'bg-neutral-100' : 'hover:bg-neutral-50'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 text-xs text-neutral-500 tabular-nums">
                        <span className={`w-2 h-2 rounded-full ${statusDot(t.sla_alert_tier)}`} />
                        <span className="font-medium text-black">{t.grievance_id}</span>
                        <span>{t.department_id}</span>
                      </div>
                      <div className="text-sm font-medium text-black truncate">{t.title}</div>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-neutral-400 shrink-0" />
                  </button>
                ))}
              </div>

              {selected && (
                <div className="lg:col-span-7 bg-white border border-neutral-200 rounded-lg p-6 space-y-5">
                  <div className="flex items-start justify-between gap-3 border-b border-neutral-200 pb-4">
                    <div>
                      <div className="text-xs text-neutral-500 tabular-nums">
                        {selected.grievance_id} · {selected.department_name}
                      </div>
                      <h2 className="text-base font-semibold text-black mt-1">{selected.title}</h2>
                    </div>
                    {selected.sensitive ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded border border-neutral-300 bg-neutral-100">
                        <Lock className="w-3.5 h-3.5" /> Protected Hold
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded border border-neutral-200">
                        <Shield className="w-3.5 h-3.5" /> {selected.policy_gate_status}
                      </span>
                    )}
                  </div>

                  <p className="text-sm text-neutral-700 leading-relaxed">{selected.complaint_text}</p>

                  <div className="space-y-2">
                    <div className="text-xs font-medium text-neutral-500 flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5" />
                      <span>AI_SYSTEM Trace & RAG Evidence</span>
                    </div>
                    {selected.audit_logs.map((log, i) => (
                      <div key={i} className="border border-neutral-200 rounded-md p-3 bg-[#fafafa] text-sm">
                        <div className="flex items-center justify-between text-xs text-neutral-500 tabular-nums">
                          <span className="font-medium text-black">{log.actor} · {log.action}</span>
                          <span>{log.model}</span>
                        </div>
                        <p className="text-neutral-700 mt-1">{log.reasoning}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
