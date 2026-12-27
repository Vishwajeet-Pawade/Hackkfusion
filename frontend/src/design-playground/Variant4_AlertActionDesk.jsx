import React, { useState } from 'react';
import { AlertTriangle, FilePlus2, Search, Clock } from 'lucide-react';
import { LANG_COPY } from './mockData';

export default function Variant4_AlertActionDesk({ tickets, onAddTicket }) {
  const [mode, setMode] = useState('file'); // 'file' | 'track'
  const [text, setText] = useState('');
  const [trackId, setTrackId] = useState('GRV-DEMO-1003');
  const [message, setMessage] = useState('');

  const alertTicket = tickets.find((t) => t.sla_alert_tier === 'RED') || tickets[0];
  const tracked = tickets.find(
    (t) => t.grievance_id.toLowerCase() === trackId.trim().toLowerCase()
  );

  const handleFile = (e) => {
    e.preventDefault();
    const val = text.trim() || LANG_COPY.mr.sample;
    const newId = `GRV-DEMO-${1004 + tickets.length}`;
    onAddTicket({
      ...tickets[2],
      grievance_id: newId,
      title: val.slice(0, 55),
      original_text: val,
      complaint_text: val,
      status: 'In Progress',
      submission_date: '2026-12-27 07:35:00',
    });
    setText('');
    setMessage(`Submitted ${newId} and routed to department queue.`);
  };

  return (
    <div className="bg-white min-h-[calc(100vh-3.5rem)]">
      {/* Thin Amber SLA-Risk Alert Strip (Boston Logan Style) */}
      {alertTicket && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-950">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-medium">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                Proactive SLA Advisory: <strong>{alertTicket.grievance_id}</strong> ({alertTicket.broad_location_taluka}) at{' '}
                <strong className="tabular-nums">{alertTicket.sla_risk_pct}%</strong> breach risk [ESTIMATE]
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setMode('track');
                setTrackId(alertTicket.grievance_id);
              }}
              className="font-semibold underline hover:text-amber-800 cursor-pointer"
            >
              Inspect Ticket
            </button>
          </div>
        </div>
      )}

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        {/* Two Big Action Triggers */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => setMode('file')}
            className={`p-6 rounded-xl border text-left transition-colors cursor-pointer ${
              mode === 'file'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-900 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <FilePlus2 className="w-6 h-6 mb-3" />
            <div className="text-lg font-bold">File Grievance</div>
            <p className={`text-sm mt-1 ${mode === 'file' ? 'text-slate-300' : 'text-slate-600'}`}>
              Submit in Marathi, Hindi, or English with AI draft confirmation.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setMode('track')}
            className={`p-6 rounded-xl border text-left transition-colors cursor-pointer ${
              mode === 'track'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-900 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Search className="w-6 h-6 mb-3" />
            <div className="text-lg font-bold">Track Status</div>
            <p className={`text-sm mt-1 ${mode === 'track' ? 'text-slate-300' : 'text-slate-600'}`}>
              Look up live ticket progress, department routing, and SLA status.
            </p>
          </button>
        </div>

        {/* Focused Workspace Panel */}
        <div className="border border-slate-200 rounded-xl p-6 bg-slate-50/50">
          {mode === 'file' ? (
            <form onSubmit={handleFile} className="space-y-4">
              <label htmlFor="alert-file" className="block text-sm font-semibold text-slate-900">
                Describe your complaint
              </label>
              <textarea
                id="alert-file"
                rows={3}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={LANG_COPY.mr.placeholder}
                className="w-full bg-white text-sm p-3 rounded-lg border border-slate-300 focus:outline-none focus:border-slate-900"
              />
              <div className="flex items-center justify-between gap-3">
                <button
                  type="submit"
                  className="bg-slate-900 text-white text-sm font-semibold px-5 py-2.5 rounded-lg cursor-pointer"
                >
                  Submit Grievance
                </button>
                {message && <span className="text-xs font-medium text-emerald-700">{message}</span>}
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="flex gap-2 max-w-md">
                <input
                  type="text"
                  value={trackId}
                  onChange={(e) => setTrackId(e.target.value)}
                  className="flex-1 bg-white text-sm px-3 py-2 rounded-lg border border-slate-300 tabular-nums"
                />
              </div>
              {tracked ? (
                <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-semibold text-slate-900 tabular-nums">{tracked.grievance_id}</span>
                    <span>{tracked.status}</span>
                  </div>
                  <p className="text-sm font-medium text-slate-900">{tracked.title}</p>
                  <p className="text-xs text-slate-600">{tracked.department_name} · {tracked.broad_location_taluka}</p>
                </div>
              ) : (
                <p className="text-sm text-slate-600">Enter a valid demo ID (GRV-DEMO-1001, 1002, or 1003).</p>
              )}
            </div>
          )}
        </div>

        {/* Compact Recent-Updates Strip */}
        <section className="space-y-3">
          <h2 className="text-xs font-semibold text-slate-500">Recent District Updates</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {tickets.slice(0, 3).map((t) => (
              <div
                key={t.grievance_id}
                className="border border-slate-200 rounded-lg p-3.5 bg-white space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-semibold text-slate-800 tabular-nums">{t.grievance_id}</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {t.sla_alert_tier}
                  </span>
                </div>
                <p className="text-sm font-medium text-slate-900 line-clamp-1">{t.title}</p>
                <p className="text-xs text-slate-600">{t.status}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
