import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, Landmark, Lock, ShieldCheck, Users } from 'lucide-react';
import { LANG_COPY } from './mockData';

const STAGES = ['Filed', 'Triaged', 'Assigned', 'Work Done', 'Confirmed'];

function stageIndex(status) {
  if (status === 'Resolved') return 4;
  if (status === 'Resolved - awaiting citizen confirmation') return 3;
  if (status === 'In Progress') return 2;
  return 1;
}

export default function Variant7_USWDSPortal({ role, tickets, onUpdateTicket, onAddTicket }) {
  const [bannerOpen, setBannerOpen] = useState(false);
  const [citizenTab, setCitizenTab] = useState('file'); // 'file' | 'mine'
  const [lang, setLang] = useState('mr');
  const [text, setText] = useState('');
  const [selectedId, setSelectedId] = useState(tickets[0]?.grievance_id);
  const [newOfficer, setNewOfficer] = useState('');
  const [officers, setOfficers] = useState([
    { name: 'Demo Officer (Roads)', username: 'demo_officer_d001', dept: 'D001', active: true },
    { name: 'Demo Officer (Vigilance)', username: 'demo_officer_d016', dept: 'D016', active: true },
    { name: 'Demo Officer (Electrical)', username: 'demo_officer_d005', dept: 'D005', active: true },
  ]);

  const activeStage = (t) => stageIndex(t.status);

  const handleFile = (e) => {
    e.preventDefault();
    const val = text.trim() || LANG_COPY[lang].sample;
    const newId = `GRV-DEMO-${1004 + tickets.length}`;
    onAddTicket({
      ...tickets[2],
      grievance_id: newId,
      title: val.slice(0, 58),
      original_text: val,
      complaint_text: val,
      detected_language: lang,
      status: 'In Progress',
      submission_date: '2026-12-27 07:40:00',
    });
    setText('');
    setCitizenTab('mine');
  };

  return (
    <div className="bg-white min-h-[calc(100vh-3.5rem)]">
      {/* USWDS Official Banner */}
      <div className="bg-slate-100 border-b border-slate-200 text-xs text-slate-700">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Landmark className="w-3.5 h-3.5 text-blue-900" />
            <span>Nanded District Grievance Portal (USWDS Pattern · DEMO)</span>
            <button
              type="button"
              onClick={() => setBannerOpen((o) => !o)}
              className="inline-flex items-center gap-0.5 text-blue-800 underline font-medium cursor-pointer"
            >
              <span>How to verify</span>
              <ChevronDown className="w-3 h-3" />
            </button>
          </div>
          <span className="text-slate-500 hidden sm:inline">Role Screen: {role.toUpperCase()}</span>
        </div>
        {bannerOpen && (
          <div className="max-w-6xl mx-auto px-4 sm:px-6 pb-3 text-xs text-slate-600 border-t border-slate-200 pt-2">
            Sensitive complaints (bribery/harassment) are never auto-closed and strip PII before tracing.
          </div>
        )}
      </div>

      {/* ROLE SCREEN 1: CITIZEN */}
      {role === 'citizen' && (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <aside className="lg:col-span-3 space-y-1">
            {[
              { id: 'file', label: 'File New Grievance' },
              { id: 'mine', label: `My Complaints (${tickets.length})` },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setCitizenTab(item.id)}
                className={`w-full text-left px-3.5 py-2.5 text-sm font-semibold border-l-4 transition-colors cursor-pointer ${
                  citizenTab === item.id
                    ? 'border-blue-800 bg-blue-50/70 text-blue-950'
                    : 'border-transparent text-slate-600 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </button>
            ))}
          </aside>

          <section className="lg:col-span-9">
            {citizenTab === 'file' ? (
              <form onSubmit={handleFile} className="space-y-4 max-w-2xl border border-slate-200 rounded-lg p-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-slate-900">Report an Issue</h2>
                  <div className="inline-flex border border-slate-300 rounded overflow-hidden">
                    {(['en', 'hi', 'mr']).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setLang(c)}
                        className={`px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                          lang === c ? 'bg-blue-800 text-white' : 'bg-white text-slate-700'
                        }`}
                      >
                        {LANG_COPY[c].label}
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  rows={4}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={LANG_COPY[lang].placeholder}
                  className="w-full text-sm p-3 border border-slate-300 rounded focus:outline-none focus:border-blue-800"
                />
                <button
                  type="submit"
                  className="bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold px-5 py-2.5 rounded cursor-pointer"
                >
                  Submit Grievance
                </button>
              </form>
            ) : (
              <div className="space-y-4">
                <h2 className="text-lg font-bold text-slate-900">My Filed Complaints</h2>
                {tickets.map((t) => {
                  const idx = activeStage(t);
                  return (
                    <div key={t.grievance_id} className="border border-slate-200 rounded-lg p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-xs font-semibold text-slate-500 tabular-nums">{t.grievance_id}</span>
                          <h3 className="text-sm font-bold text-slate-900 mt-0.5">{t.title}</h3>
                        </div>
                        <span className="text-xs font-medium px-2.5 py-1 rounded bg-slate-100 text-slate-800">
                          {t.status}
                        </span>
                      </div>

                      {/* 5-Stage Horizontal Progress Stepper */}
                      <div className="grid grid-cols-5 gap-2 pt-1">
                        {STAGES.map((st, sIdx) => (
                          <div key={st} className="space-y-1">
                            <div className={`h-1.5 rounded-full ${sIdx <= idx ? 'bg-blue-800' : 'bg-slate-200'}`} />
                            <div className={`text-xs ${sIdx <= idx ? 'font-semibold text-slate-900' : 'text-slate-400'}`}>
                              {st}
                            </div>
                          </div>
                        ))}
                      </div>

                      {t.status === 'Resolved - awaiting citizen confirmation' && (
                        <div className="flex gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => onUpdateTicket(t.grievance_id, { status: 'Resolved' })}
                            className="inline-flex items-center gap-1.5 bg-emerald-700 text-white text-xs font-semibold px-3 py-1.5 rounded cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Confirm Fixed</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ROLE SCREEN 2: OFFICER */}
      {role === 'officer' && (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
          <div className="border-l-4 border-amber-500 bg-amber-50 p-4 rounded-r-lg flex items-center gap-3 text-sm text-amber-950">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0" />
            <span>
              <strong>SLA Alert:</strong> GRV-DEMO-1003 (Nanded Station Road) is at 86% breach risk [ESTIMATE].
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="border border-slate-200 rounded-lg p-4 bg-slate-50">
              <div className="text-xs font-semibold text-slate-500">Department Queue</div>
              <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{tickets.length}</div>
            </div>
            <div className="border border-slate-200 rounded-lg p-4 bg-slate-50">
              <div className="text-xs font-semibold text-slate-500">Sensitive Holds</div>
              <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                {tickets.filter((t) => t.sensitive).length}
              </div>
            </div>
            <div className="border border-slate-200 rounded-lg p-4 bg-slate-50">
              <div className="text-xs font-semibold text-slate-500">High SLA Risk</div>
              <div className="text-2xl font-bold text-rose-700 mt-1 tabular-nums">
                {tickets.filter((t) => t.sla_risk_pct >= 75).length}
              </div>
            </div>
          </div>

          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Ticket</th>
                  <th className="py-3 px-4">Issue</th>
                  <th className="py-3 px-4">Gate</th>
                  <th className="py-3 px-4">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {tickets.map((t) => (
                  <tr key={t.grievance_id} className={selectedId === t.grievance_id ? 'bg-blue-50/40' : ''}>
                    <td className="py-3 px-4 font-semibold tabular-nums">{t.grievance_id}</td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{t.title}</div>
                      <div className="text-xs text-slate-500">{t.broad_location_taluka} · {t.status}</div>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      {t.sensitive ? (
                        <span className="inline-flex items-center gap-1 text-amber-800 font-semibold">
                          <Lock className="w-3.5 h-3.5" /> HUMAN_REVIEW
                        </span>
                      ) : (
                        t.policy_gate_status
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedId(t.grievance_id);
                          if (!t.sensitive) {
                            onUpdateTicket(t.grievance_id, {
                              status: 'Resolved - awaiting citizen confirmation',
                            });
                          }
                        }}
                        className="text-xs font-semibold text-blue-800 hover:underline cursor-pointer"
                      >
                        {t.sensitive ? 'Inspect Protected' : 'Propose Resolved'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ROLE SCREEN 3: ADMIN */}
      {role === 'admin' && (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-4">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-blue-800" />
              <span>All-Department Oversight</span>
            </h2>
            <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
              {tickets.map((t) => (
                <div key={t.grievance_id} className="p-4 flex items-center justify-between gap-4 text-sm">
                  <div>
                    <div className="text-xs font-semibold text-slate-500 tabular-nums">
                      {t.grievance_id} · {t.department_name}
                    </div>
                    <div className="font-medium text-slate-900 mt-0.5">{t.title}</div>
                  </div>
                  <span className="text-xs font-medium px-2.5 py-1 rounded bg-slate-100 text-slate-800 shrink-0">
                    {t.status}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Users className="w-5 h-5 text-blue-800" />
              <span>Officer Accounts</span>
            </h2>
            <div className="border border-slate-200 rounded-lg p-4 space-y-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newOfficer}
                  onChange={(e) => setNewOfficer(e.target.value)}
                  placeholder="New officer name..."
                  className="flex-1 text-sm px-3 py-1.5 border border-slate-300 rounded"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newOfficer.trim()) return;
                    setOfficers((prev) => [
                      ...prev,
                      { name: newOfficer.trim(), username: 'officer_new', dept: 'D002', active: true },
                    ]);
                    setNewOfficer('');
                  }}
                  className="bg-blue-800 text-white text-xs font-semibold px-3 py-1.5 rounded cursor-pointer"
                >
                  Add
                </button>
              </div>
              <div className="divide-y divide-slate-100 text-sm">
                {officers.map((o, i) => (
                  <div key={i} className="py-2.5 flex items-center justify-between">
                    <div>
                      <div className="font-medium text-slate-900">{o.name}</div>
                      <div className="text-xs text-slate-500">{o.username} · {o.dept}</div>
                    </div>
                    <span className="text-xs font-medium text-emerald-700">Active</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
