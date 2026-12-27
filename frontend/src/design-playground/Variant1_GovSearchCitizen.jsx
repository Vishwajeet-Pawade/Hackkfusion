import React, { useState } from 'react';
import { CheckCircle2, FileText, Mic, Search, ShieldAlert, X } from 'lucide-react';
import { LANG_COPY } from './mockData';

export default function Variant1_GovSearchCitizen({ tickets, onUpdateTicket, onAddTicket }) {
  const [lang, setLang] = useState('mr');
  const [lookupId, setLookupId] = useState('GRV-DEMO-1001');
  const [tracked, setTracked] = useState(tickets[0]);
  const [complaintInput, setComplaintInput] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [draft, setDraft] = useState(null);
  const [recording, setRecording] = useState(false);

  const copy = LANG_COPY[lang];

  const handleLookup = (e) => {
    e.preventDefault();
    const found = tickets.find(
      (t) => t.grievance_id.toLowerCase() === lookupId.trim().toLowerCase()
    );
    setTracked(found || null);
  };

  const handlePrepareDraft = (e) => {
    e.preventDefault();
    const text = complaintInput.trim() || copy.sample;
    setDraft({
      original_text: text,
      category: 'Roads & Infrastructure (C001)',
      department: 'D001 · Roads & PWD',
      taluka: 'Nanded',
      locality: 'Station Road',
      priority: 'HIGH',
      language: lang,
    });
    setDrawerOpen(true);
  };

  const handleConfirmFile = () => {
    if (!draft) return;
    const newId = `GRV-DEMO-${1004 + tickets.length}`;
    const created = {
      ...tickets[2],
      grievance_id: newId,
      title: draft.original_text.slice(0, 60),
      original_text: draft.original_text,
      complaint_text: draft.original_text,
      detected_language: draft.language,
      status: 'In Progress',
      submission_date: '2026-12-27 07:30:00',
      repeat_count: 0,
    };
    onAddTicket(created);
    setTracked(created);
    setLookupId(newId);
    setComplaintInput('');
    setDrawerOpen(false);
  };

  return (
    <div className="bg-white min-h-[calc(100vh-3.5rem)]">
      {/* Bold Civic Blue GOV.UK-Inspired Top Band */}
      <section className="bg-[#1d4ed8] text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <p className="text-xs font-medium text-blue-100">Nanded District Grievance Service (DEMO)</p>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">
                Report a civic problem or check ticket status
              </h1>
            </div>
            {/* Single-line Language Switch */}
            <div className="inline-flex rounded border border-blue-400/60 bg-blue-800/50 p-0.5">
              {(['en', 'hi', 'mr']).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`px-3 py-1 text-xs font-semibold rounded transition-colors cursor-pointer ${
                    lang === code ? 'bg-white text-blue-900' : 'text-blue-100 hover:text-white'
                  }`}
                >
                  {LANG_COPY[code].label}
                </button>
              ))}
            </div>
          </div>

          {/* Prominent Ticket ID Lookup */}
          <form onSubmit={handleLookup} className="max-w-2xl">
            <label htmlFor="gov-track" className="block text-xs font-medium text-blue-100 mb-1.5">
              Track an existing complaint by Ticket ID (try GRV-DEMO-1001, 1002, or 1003)
            </label>
            <div className="flex gap-2">
              <input
                id="gov-track"
                type="text"
                value={lookupId}
                onChange={(e) => setLookupId(e.target.value)}
                placeholder="e.g. GRV-DEMO-1001"
                className="flex-1 bg-white text-slate-900 text-sm px-3.5 py-2.5 rounded border border-blue-300 focus:outline-none focus:ring-2 focus:ring-white tabular-nums"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold px-5 py-2.5 rounded cursor-pointer"
              >
                <Search className="w-4 h-4" />
                <span>Find</span>
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Main Two-Column Clean Content */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left: Conversational Voice / Text Intake */}
        <div className="lg:col-span-7 space-y-5">
          <div className="border-b border-slate-200 pb-3">
            <h2 className="text-lg font-bold text-slate-900">Start a new grievance</h2>
            <p className="text-sm text-slate-600 mt-1">{copy.greeting}</p>
          </div>

          <form onSubmit={handlePrepareDraft} className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="gov-intake" className="text-xs font-semibold text-slate-700">
                  Describe the issue ({LANG_COPY[lang].label})
                </label>
                <button
                  type="button"
                  onClick={() => setComplaintInput(copy.sample)}
                  className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                >
                  Insert sample
                </button>
              </div>
              <textarea
                id="gov-intake"
                rows={4}
                value={complaintInput}
                onChange={(e) => setComplaintInput(e.target.value)}
                placeholder={copy.placeholder}
                className="w-full text-sm text-slate-900 p-3.5 rounded border border-slate-300 focus:outline-none focus:border-blue-700"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                className="inline-flex items-center gap-2 bg-[#00703c] hover:bg-[#005a30] text-white text-sm font-semibold px-5 py-2.5 rounded cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                <span>Review AI Draft</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setRecording((r) => !r);
                  if (!recording && !complaintInput) setComplaintInput(copy.sample);
                }}
                className={`inline-flex items-center gap-2 text-sm font-medium px-4 py-2.5 rounded border cursor-pointer ${
                  recording
                    ? 'bg-rose-50 border-rose-300 text-rose-800'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Mic className="w-4 h-4" />
                <span>{recording ? 'Stop Voice' : 'Speak Complaint'}</span>
              </button>
            </div>
          </form>
        </div>

        {/* Right: Tracked Ticket Summary */}
        <aside className="lg:col-span-5">
          <div className="border border-slate-200 rounded p-5 bg-slate-50/70 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <span className="text-xs font-semibold text-slate-500">Tracked Ticket</span>
              {tracked && (
                <span className="text-xs font-semibold text-slate-900 tabular-nums">
                  {tracked.grievance_id}
                </span>
              )}
            </div>

            {!tracked ? (
              <p className="text-sm text-slate-600">No ticket matched that ID. Try GRV-DEMO-1001.</p>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <span className="text-xs font-medium px-2.5 py-0.5 rounded bg-slate-200 text-slate-800">
                    {tracked.status}
                  </span>
                  <span className="text-xs font-medium px-2.5 py-0.5 rounded bg-blue-100 text-blue-900">
                    {tracked.department_id}
                  </span>
                  {tracked.sensitive && (
                    <span className="text-xs font-medium px-2.5 py-0.5 rounded bg-amber-100 text-amber-900">
                      Protected Hold
                    </span>
                  )}
                </div>

                <h3 className="text-sm font-bold text-slate-900">{tracked.title}</h3>
                <p className="text-sm text-slate-700 leading-relaxed">{tracked.original_text}</p>

                {tracked.sensitive && (
                  <div className="flex items-start gap-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded p-3">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{tracked.policy_gate_reason}</span>
                  </div>
                )}

                {tracked.status === 'Resolved - awaiting citizen confirmation' && (
                  <div className="pt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateTicket(tracked.grievance_id, { status: 'Resolved' })
                      }
                      className="inline-flex items-center gap-1.5 bg-[#00703c] text-white text-xs font-semibold px-3.5 py-2 rounded cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Confirm Fixed</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateTicket(tracked.grievance_id, {
                          status: 'Reopened - Dispute Under Review',
                        })
                      }
                      className="text-xs font-semibold px-3.5 py-2 rounded border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 cursor-pointer"
                    >
                      Dispute & Reopen
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Right-Side Confirmation Drawer */}
      {drawerOpen && draft && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setDrawerOpen(false)} />
          <div className="relative w-full max-w-md bg-white h-full shadow-xl border-l border-slate-200 p-6 flex flex-col justify-between z-10">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h3 className="text-base font-bold text-slate-900">Confirm Grievance Draft</h3>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-sm text-slate-600">
                Review the structured fields extracted by SamadhanAI before filing.
              </p>
              <dl className="space-y-3 text-sm border border-slate-200 rounded p-4 bg-slate-50">
                <div>
                  <dt className="text-xs font-semibold text-slate-500">Category & Department</dt>
                  <dd className="text-slate-900 font-medium mt-0.5">{draft.category} · {draft.department}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-slate-500">Location</dt>
                  <dd className="text-slate-900 font-medium mt-0.5">{draft.taluka} · {draft.locality}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-slate-500">Complaint Text</dt>
                  <dd className="text-slate-800 mt-0.5">{draft.original_text}</dd>
                </div>
              </dl>
            </div>
            <div className="flex gap-3 pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={handleConfirmFile}
                className="flex-1 bg-[#00703c] hover:bg-[#005a30] text-white text-sm font-semibold py-2.5 rounded cursor-pointer"
              >
                Confirm & Submit
              </button>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="px-4 py-2.5 text-sm font-medium border border-slate-300 rounded text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Edit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
