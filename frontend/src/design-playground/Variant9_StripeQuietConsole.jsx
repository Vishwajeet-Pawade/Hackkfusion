import React, { useState } from 'react';
import { CheckCircle2, Eye, Search, ShieldAlert, X } from 'lucide-react';
import { LANG_COPY } from './mockData';

export default function Variant9_StripeQuietConsole({ role, tickets, onUpdateTicket, onAddTicket }) {
  const [filterPill, setFilterPill] = useState('ALL');
  const [drawerTicketId, setDrawerTicketId] = useState(null);
  const [guestId, setGuestId] = useState('GRV-DEMO-1002');
  const [guestLast4, setGuestLast4] = useState('9988');
  const [guestResult, setGuestResult] = useState(null);
  const [guestError, setGuestError] = useState('');
  const [newComplaint, setNewComplaint] = useState('');

  const drawerTicket = tickets.find((t) => t.grievance_id === drawerTicketId) || null;

  const filtered = tickets.filter((t) => {
    if (filterPill === 'SENSITIVE') return t.sensitive;
    if (filterPill === 'SLA_RED') return t.sla_alert_tier === 'RED' || t.sla_alert_tier === 'ORANGE';
    if (filterPill === 'CLUSTERED') return Boolean(t.incident_group_id);
    return true;
  });

  const handleGuestTrack = (e) => {
    e.preventDefault();
    const match = tickets.find(
      (t) =>
        t.grievance_id.toLowerCase() === guestId.trim().toLowerCase() &&
        t.phone_last4 === guestLast4.trim()
    );
    if (!match) {
      setGuestResult(null);
      setGuestError('No match for that Ticket ID + last 4 phone digits.');
    } else {
      setGuestError('');
      setGuestResult(match);
    }
  };

  return (
    <div className="bg-[#f6f9fc] min-h-[calc(100vh-3.5rem)] text-slate-900">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-[#635bff]">
              Stripe-Style Quiet Console · {role.toUpperCase()}
            </div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-0.5">
              {role === 'citizen'
                ? 'Citizen Filing & Guest Verification'
                : 'Grievance Operations Ledger'}
            </h1>
          </div>
        </div>

        {/* CITIZEN SCREEN: Guest Track (Ticket + Last 4) + Filing */}
        {role === 'citizen' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h2 className="text-base font-bold text-slate-900">Quick Citizen Filing</h2>
              <textarea
                rows={3}
                value={newComplaint}
                onChange={(e) => setNewComplaint(e.target.value)}
                placeholder={LANG_COPY.mr.placeholder}
                className="w-full text-sm p-3 rounded-lg border border-slate-200 focus:outline-none focus:border-[#635bff]"
              />
              <button
                type="button"
                onClick={() => {
                  const val = newComplaint.trim() || LANG_COPY.mr.sample;
                  onAddTicket({
                    ...tickets[2],
                    grievance_id: `GRV-DEMO-${1004 + tickets.length}`,
                    title: val.slice(0, 56),
                    original_text: val,
                    complaint_text: val,
                    status: 'In Progress',
                  });
                  setNewComplaint('');
                }}
                className="bg-[#635bff] hover:bg-[#5249f5] text-white text-sm font-semibold px-4 py-2 rounded-lg cursor-pointer"
              >
                File Grievance
              </button>
              <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3">
                Cluster notice demo: <strong>2 other citizens</strong> reported the same Station Road issue; you are linked in <strong>INC-GRV-1003</strong>.
              </div>
            </div>

            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h2 className="text-base font-bold text-slate-900">Guest Tracking (Ticket ID + Last 4 Digits)</h2>
              <form onSubmit={handleGuestTrack} className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={guestId}
                  onChange={(e) => setGuestId(e.target.value)}
                  placeholder="Ticket ID"
                  className="flex-1 text-sm px-3 py-2 rounded-lg border border-slate-200 tabular-nums"
                />
                <input
                  type="text"
                  maxLength={4}
                  value={guestLast4}
                  onChange={(e) => setGuestLast4(e.target.value)}
                  placeholder="Last 4"
                  className="w-24 text-sm px-3 py-2 rounded-lg border border-slate-200 tabular-nums"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 bg-slate-900 text-white text-sm font-semibold px-4 py-2 rounded-lg cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                  <span>Track</span>
                </button>
              </form>
              {guestError && <p className="text-xs text-rose-700">{guestError}</p>}
              {guestResult && (
                <div className="border border-slate-200 rounded-lg p-4 bg-slate-50 space-y-2 text-sm">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-semibold text-slate-900 tabular-nums">{guestResult.grievance_id}</span>
                    <span>{guestResult.status}</span>
                  </div>
                  <div className="text-xs text-slate-600">
                    Department: {guestResult.department_id} · Taluka: {guestResult.broad_location_taluka} (PII hidden)
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* OFFICER / ADMIN SCREEN: Faceted Pill Filters + Hover-Action Table */}
        {(role === 'officer' || role === 'admin') && (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'ALL', label: 'All Tickets' },
                  { id: 'SENSITIVE', label: 'Sensitive Holds' },
                  { id: 'SLA_RED', label: 'SLA At Risk' },
                  { id: 'CLUSTERED', label: 'Clustered' },
                ].map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setFilterPill(p.id)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                      filterPill === p.id
                        ? 'bg-[#635bff] text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <span className="text-xs text-slate-500 tabular-nums">{filtered.length} records</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 bg-slate-50/70">
                    <th className="py-3 px-5">Ticket</th>
                    <th className="py-3 px-5">Summary</th>
                    <th className="py-3 px-5">Dept</th>
                    <th className="py-3 px-5">SLA Risk</th>
                    <th className="py-3 px-5 text-right">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map((t) => (
                    <tr key={t.grievance_id} className="group hover:bg-slate-50">
                      <td className="py-3.5 px-5 font-semibold tabular-nums text-slate-900">
                        {t.grievance_id}
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="font-medium text-slate-900">{t.title}</div>
                        <div className="text-xs text-slate-500">{t.status}</div>
                      </td>
                      <td className="py-3.5 px-5 text-xs font-medium text-slate-700">{t.department_id}</td>
                      <td className="py-3.5 px-5 text-xs font-semibold tabular-nums">
                        {t.sla_alert_tier} · {t.sla_risk_pct}%
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => setDrawerTicketId(t.grievance_id)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#635bff] hover:underline cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Open</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Right Slide-Over Drawer */}
      {drawerTicket && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setDrawerTicketId(null)} />
          <aside className="relative w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 p-6 flex flex-col justify-between z-10 overflow-y-auto">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <span className="text-xs font-semibold text-[#635bff] tabular-nums">
                  {drawerTicket.grievance_id}
                </span>
                <button
                  type="button"
                  onClick={() => setDrawerTicketId(null)}
                  className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <h3 className="text-base font-bold text-slate-900">{drawerTicket.title}</h3>
              {drawerTicket.sensitive && (
                <div className="flex items-start gap-2 text-xs bg-amber-50 border border-amber-200 text-amber-900 rounded-lg p-3">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{drawerTicket.policy_gate_reason}</span>
                </div>
              )}
              <p className="text-sm text-slate-700">{drawerTicket.complaint_text}</p>
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-500">AI_SYSTEM Log</div>
                {drawerTicket.audit_logs.map((l, i) => (
                  <div key={i} className="text-xs bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1">
                    <div className="font-semibold text-slate-900">{l.actor} · {l.model}</div>
                    <div className="text-slate-600">{l.reasoning}</div>
                  </div>
                ))}
              </div>
            </div>

            {!drawerTicket.sensitive && (
              <button
                type="button"
                onClick={() =>
                  onUpdateTicket(drawerTicket.grievance_id, {
                    status: 'Resolved - awaiting citizen confirmation',
                  })
                }
                className="mt-4 w-full inline-flex items-center justify-center gap-1.5 bg-[#635bff] text-white text-sm font-semibold py-2.5 rounded-lg cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Mark Proposed Resolved</span>
              </button>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
