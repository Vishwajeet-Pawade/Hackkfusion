import React, { useState, useEffect } from 'react';
import {
  Sparkles, ShieldCheck, AlertTriangle, Clock,
  History, BarChart3, HelpCircle, ThumbsUp
} from 'lucide-react';
import { fetchGrievanceEvidence } from '../api';

function VerdictBadge({ verdict }) {
  const v = (verdict || 'NO_PRECEDENT').toUpperCase();
  if (v === 'STRONG') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-xs font-bold bg-emerald-50 text-emerald-900 border border-emerald-300">
        <ShieldCheck size={13} className="text-emerald-700" /> STRONG EVIDENCE
      </span>
    );
  }
  if (v === 'WEAK') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-xs font-bold bg-amber-50 text-amber-900 border border-amber-300">
        <AlertTriangle size={13} className="text-amber-700" /> WEAK EVIDENCE
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-xs font-bold bg-slate-100 text-slate-800 border border-slate-300">
      <HelpCircle size={13} className="text-slate-600" /> NO PRECEDENT
    </span>
  );
}

function PriorityPill({ label, score }) {
  const map = {
    CRITICAL: 'bg-rose-50 text-rose-900 border-rose-300',
    HIGH:     'bg-amber-50 text-amber-900 border-amber-300',
    MEDIUM:   'bg-slate-50 text-slate-800 border-slate-300',
    LOW:      'bg-white text-slate-700 border-slate-300',
  };
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-xs font-bold border officer-tabular ${map[label] || map.MEDIUM}`}>
      <span>AI PRIORITY: {label}</span>
      <span className="opacity-85">({score}/100)</span>
    </span>
  );
}

export default function EvidenceCard({ grievanceId }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let isMounted = true;
    if (!grievanceId) return;
    setLoading(true);
    setError(null);

    fetchGrievanceEvidence(grievanceId)
      .then((res) => {
        if (isMounted) setData(res);
      })
      .catch((err) => {
        if (isMounted) setError(err.message || 'Failed to load evidence dossier');
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [grievanceId]);

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-md p-5 text-center text-xs text-slate-700">
        <div className="flex items-center justify-center gap-2 font-semibold">
          <Sparkles className="w-4 h-4 text-blue-700 animate-spin" />
          <span>Retrieving RAG historical evidence, SLA model metrics, and explainable priority...</span>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-md p-4 text-xs font-medium text-amber-950">
        Evidence Retrieval: {error || 'No historical precedent data available for this case.'}
      </div>
    );
  }

  const { evidence, similar_cases = [], predicted_delay_reason, priority_details } = data;
  const parts = priority_details?.parts || {};

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="bg-white rounded-md p-4 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Supporting AI Evidence &amp; Precedent Analysis
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Vector retrieval from resolved historical complaints &amp; multi-factor scoring breakdown (advisory only).
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <VerdictBadge verdict={evidence?.verdict} />
          {priority_details && (
            <PriorityPill label={priority_details.label} score={priority_details.score} />
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Priority Breakdown */}
        <div className="bg-white border border-slate-200 rounded-md p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <BarChart3 size={14} className="text-blue-700" />
              <span>Priority Score Components</span>
            </h4>
            <span className="text-xs font-bold text-slate-900 officer-tabular">
              Score: <span className="text-blue-800">{priority_details?.score || 50}</span> / 100
            </span>
          </div>

          <div className="space-y-2.5 officer-tabular">
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-700 font-medium">Category Severity (40% weight)</span>
                <span className="font-bold text-slate-900">{Math.round((parts.severity || 0.5) * 100)}%</span>
              </div>
              <div className="w-full bg-slate-100 rounded-sm h-1.5 overflow-hidden">
                <div className="bg-blue-700 h-1.5" style={{ width: `${Math.min(100, Math.round((parts.severity || 0.5) * 100))}%` }} />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-700 font-medium">Situational Urgency (35% weight)</span>
                <span className="font-bold text-slate-900">{Math.round((parts.urgency || 0.5) * 100)}%</span>
              </div>
              <div className="w-full bg-slate-100 rounded-sm h-1.5 overflow-hidden">
                <div className="bg-amber-600 h-1.5" style={{ width: `${Math.min(100, Math.round((parts.urgency || 0.5) * 100))}%` }} />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-700 font-medium">Affected Population (25% weight)</span>
                <span className="font-bold text-slate-900">{Math.round((parts.affected || 0.3) * 100)}%</span>
              </div>
              <div className="w-full bg-slate-100 rounded-sm h-1.5 overflow-hidden">
                <div className="bg-emerald-700 h-1.5" style={{ width: `${Math.min(100, Math.round((parts.affected || 0.3) * 100))}%` }} />
              </div>
            </div>
          </div>

          {priority_details?.reasons?.length > 0 && (
            <div className="bg-slate-50 border border-slate-200 rounded-md p-3 text-xs text-slate-800 space-y-1">
              <span className="font-bold text-slate-900 block text-[11px] uppercase tracking-wider">Scoring Rationale</span>
              <ul className="list-disc list-inside space-y-0.5">
                {priority_details.reasons.map((r, idx) => (
                  <li key={idx} className="leading-snug">{r}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Historical SLA Intelligence */}
        <div className="bg-white border border-slate-200 rounded-md p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <Clock size={14} className="text-amber-700" />
              <span>SLA Model Projection</span>
            </h4>
            <span className="text-xs font-bold text-slate-700 officer-tabular">
              Evidence: {evidence?.score || 0} pts
            </span>
          </div>

          <div className="p-3 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-900 space-y-1">
            <span className="font-bold text-slate-900 flex items-center gap-1.5">
              <AlertTriangle size={13} className="text-amber-700" />
              <span>Historical Resolution Forecast</span>
            </span>
            <p className="leading-relaxed text-slate-700">
              {predicted_delay_reason || 'Insufficient resolved cases in historical database to project SLA risk.'}
            </p>
          </div>

          {evidence?.reasons?.length > 0 && (
            <div className="space-y-1 text-xs">
              <span className="text-slate-700 text-[11px] uppercase font-bold tracking-wider">
                Precedent Consistency
              </span>
              <ul className="text-xs text-slate-700 space-y-1">
                {evidence.reasons.map((r, i) => (
                  <li key={i} className="flex items-start gap-1.5 leading-snug">
                    <span className="text-blue-700 font-bold">•</span>
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Top Similar Past Cases */}
      <div className="bg-white border border-slate-200 rounded-md p-4 space-y-3">
        <div className="flex items-center justify-between border-b border-slate-200 pb-2">
          <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
            <History size={14} className="text-blue-700" />
            <span>Comparable Past Cases (Vector Precedents)</span>
          </h4>
          <span className="text-xs font-semibold text-slate-700 officer-tabular">
            {similar_cases.length} Precedent(s)
          </span>
        </div>

        {similar_cases.length === 0 ? (
          <p className="text-xs text-slate-600 italic py-2">
            No comparable historical cases met the vector similarity threshold.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {similar_cases.map((c, idx) => (
              <div
                key={c.id || idx}
                className="bg-slate-50 border border-slate-200 rounded-md p-3 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-slate-900">
                    {c.id || c.grievance_id}
                  </span>
                  <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-blue-50 text-blue-900 border border-blue-200 officer-tabular">
                    {Math.round(c.similarity * 100)}% Match
                  </span>
                </div>

                <div className="text-xs text-slate-700 line-clamp-1 font-medium">
                  <strong className="text-slate-900">{c.category}</strong>{c.subcategory ? ` → ${c.subcategory}` : ''}
                </div>

                <p className="text-slate-800 text-xs bg-white p-2.5 rounded border border-slate-200 leading-snug line-clamp-3">
                  "{c.snippet}"
                </p>

                <div className="pt-1.5 border-t border-slate-200 space-y-1 text-[11px] text-slate-700">
                  <div className="flex justify-between items-center">
                    <span>Resolution Time:</span>
                    <span className="font-bold text-emerald-800 officer-tabular">
                      {c.days_to_resolve != null ? `${c.days_to_resolve} days` : 'Resolved'}
                    </span>
                  </div>
                  {c.citizen_feedback && c.citizen_feedback !== 'Not provided' && (
                    <div className="flex items-start gap-1 text-slate-800 bg-white p-1.5 rounded border border-slate-200">
                      <ThumbsUp size={11} className="text-blue-700 mt-0.5 flex-shrink-0" />
                      <span className="line-clamp-2 italic">"{c.citizen_feedback}"</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
