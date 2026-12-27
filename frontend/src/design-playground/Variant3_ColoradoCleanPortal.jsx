import React, { useState } from 'react';
import { Search, ThumbsUp } from 'lucide-react';
import { COMMUNITY_FEED_MOCK } from './mockData';

export default function Variant3_ColoradoCleanPortal({ tickets }) {
  const [query, setQuery] = useState('');
  const [upvotes, setUpvotes] = useState(() =>
    Object.fromEntries(COMMUNITY_FEED_MOCK.map((item) => [item.id, item.upvotes]))
  );

  const q = query.trim().toLowerCase();
  const filteredTickets = tickets.filter(
    (t) =>
      !q ||
      t.grievance_id.toLowerCase().includes(q) ||
      t.broad_location_taluka.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q)
  );

  return (
    <div className="bg-slate-50 min-h-[calc(100vh-3.5rem)]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        {/* Light Surface Header + Rounded Search/Track Bar */}
        <div className="space-y-4">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              District Grievance & Community Status
            </h1>
            <p className="text-sm text-slate-600">
              Search by Ticket ID, taluka, or category. Protected citizen details are never shown publicly.
            </p>
          </div>

          <div className="relative max-w-xl">
            <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search GRV-DEMO-1001, Nanded, or Roads..."
              className="w-full bg-white text-sm text-slate-900 pl-10 pr-4 py-3 rounded-full border border-slate-200 focus:outline-none focus:border-slate-400"
            />
          </div>
        </div>

        {/* Calm 2-Column Status Cards */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-slate-700">Live Ticket Status</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredTickets.map((t) => (
              <div
                key={t.grievance_id}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-500 tabular-nums">
                    {t.grievance_id}
                  </span>
                  <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                    {t.status}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-900">{t.title}</h3>
                <p className="text-sm text-slate-600 line-clamp-2">{t.complaint_text}</p>
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span>{t.broad_location_taluka} · {t.department_id}</span>
                  {t.incident_group_id && (
                    <span>{t.cluster_count} citizens in group</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Calm 2-Column Community Upvote Cards */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-slate-700">Community Feed (PII-Free)</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {COMMUNITY_FEED_MOCK.map((item) => (
              <div
                key={item.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>{item.category}</span>
                    <span>{item.taluka} · {item.locality}</span>
                  </div>
                  <p className="text-sm text-slate-800">{item.summary}</p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <span className="text-xs text-slate-500">{item.status}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setUpvotes((prev) => ({ ...prev, [item.id]: prev[item.id] + 1 }))
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer tabular-nums"
                  >
                    <ThumbsUp className="w-3.5 h-3.5" />
                    <span>{upvotes[item.id]}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
