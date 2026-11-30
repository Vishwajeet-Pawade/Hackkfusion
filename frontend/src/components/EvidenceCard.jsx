import React, { useState, useEffect } from 'react';
import {
  Sparkles, ShieldCheck, AlertTriangle, Clock, CheckCircle2,
  FileText, History, BarChart3, HelpCircle, ThumbsUp
} from 'lucide-react';
import { fetchGrievanceEvidence } from '../api';

function VerdictBadge({ verdict }) {
  const v = (verdict || 'NO_PRECEDENT').toUpperCase();
  if (v === 'STRONG') {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-900 border border-emerald-300 shadow-xs">
        <ShieldCheck size={14} className="text-emerald-700" /> STRONG EVIDENCE
      </span>
    );
  }
  if (v === 'WEAK') {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300 shadow-xs">
        <AlertTriangle size={14} className="text-amber-700" /> WEAK EVIDENCE
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-800 border border-slate-300 shadow-xs">
      <HelpCircle size={14} className="text-slate-600" /> NO PRECEDENT
    </span>
  );
}

function PriorityPill({ label, score }) {
  const map = {
    CRITICAL: 'bg-red-100 text-red-900 border-red-300',
    HIGH:     'bg-orange-100 text-orange-900 border-orange-300',
    MEDIUM:   'bg-amber-100 text-amber-900 border-amber-300',
    LOW:      'bg-slate-100 text-slate-800 border-slate-300',
  };
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-bold border ${map[label] || map.MEDIUM}`}>
      <span>{label}</span>
      <span className="text-[10px] opacity-75">({score}/100)</span>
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
      <div className="md:col-span-2 bg-slate-50 border border-slate-200 rounded-xl p-5 text-center text-xs text-slate-500 animate-pulse">
        <div className="flex items-center justify-center gap-2 font-medium">
          <Sparkles className="w-4 h-4 text-blue-600 animate-spin" />
          Analyzing RAG historical evidence, SLA risk, and explainable priority...
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="md:col-span-2 bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-800 flex items-center justify-between">
        <span>Evidence Retrieval: {error || 'No historical data available for this case.'}</span>
      </div>
    );
  }

  const { evidence, similar_cases = [], predicted_delay_reason, priority_details } = data;
  const parts = priority_details?.parts || {};

  return (
    <div className="md:col-span-2 space-y-4 pt-2">
      <div className="bg-gradient-to-r from-slate-900 to-blue-950 text-white rounded-xl p-4 shadow-sm border border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-blue-600/30 rounded-lg border border-blue-400/30">
              <Sparkles size={18} className="text-blue-300" />
            </div>
            <div>
              <h3 className="text-sm font-bold tracking-wide flex items-center gap-2">
                Historical Precedent & Explainable Intelligence Dossier
              </h3>
              <p className="text-xs text-slate-300">
                Ground-truth retrieval from 800+ district historical resolutions (RAG & Multi-Factor Scoring)
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <VerdictBadge verdict={evidence?.verdict} />
            {priority_details && (
              <PriorityPill
                label={priority_details.label}
                score={priority_details.score}
              />
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Priority Breakdown Card */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
              <BarChart3 size={14} className="text-blue-600" />
              Explainable Priority Breakdown
            </h4>
            <span className="text-xs font-bold text-slate-700">
              Score: <span className="text-blue-700">{priority_details?.score || 50}</span> / 100
            </span>
          </div>

          <div className="space-y-2">
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-600 font-medium">Category Severity (40% weight):</span>
                <span className="font-bold text-slate-900">{Math.round((parts.severity || 0.5) * 100)}%</span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-blue-600 h-1.5 rounded-full"
                  style={{ width: `${Math.min(100, Math.round((parts.severity || 0.5) * 100))}%` }}
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-600 font-medium">Situational Urgency (35% weight):</span>
                <span className="font-bold text-slate-900">{Math.round((parts.urgency || 0.5) * 100)}%</span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-amber-500 h-1.5 rounded-full"
                  style={{ width: `${Math.min(100, Math.round((parts.urgency || 0.5) * 100))}%` }}
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-600 font-medium">Affected Population (25% weight):</span>
                <span className="font-bold text-slate-900">{Math.round((parts.affected || 0.3) * 100)}%</span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-emerald-500 h-1.5 rounded-full"
                  style={{ width: `${Math.min(100, Math.round((parts.affected || 0.3) * 100))}%` }}
                />
              </div>
            </div>
          </div>

          {priority_details?.reasons?.length > 0 && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-[11px] text-slate-700 space-y-1">
              <span className="font-bold text-slate-900 block text-[10px] uppercase tracking-wider">Scoring Rationale:</span>
              <ul className="list-disc list-inside space-y-0.5">
                {priority_details.reasons.map((r, idx) => (
                  <li key={idx} className="leading-tight">{r}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Proactive SLA Delay & Historical Precedent */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
              <Clock size={14} className="text-amber-600" />
              Proactive Historical SLA Intelligence
            </h4>
            <span className="text-xs font-semibold text-slate-500">
              Evidence: {evidence?.score || 0} pts
            </span>
          </div>

          <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-lg text-xs text-amber-950 space-y-1">
            <span className="font-bold text-amber-900 flex items-center gap-1">
              <AlertTriangle size={13} className="text-amber-700" />
              Historical Resolution Forecast:
            </span>
            <p className="leading-relaxed text-[11px]">
              {predicted_delay_reason || 'Insufficient resolved cases in master database to project breach.'}
            </p>
          </div>

          {evidence?.reasons?.length > 0 && (
            <div className="space-y-1 text-xs">
              <span className="text-slate-500 text-[10px] uppercase font-bold tracking-wider">
                Precedent Consistency:
              </span>
              <ul className="text-[11px] text-slate-700 space-y-1">
                {evidence.reasons.map((r, i) => (
                  <li key={i} className="flex items-start gap-1.5 leading-tight">
                    <span className="text-blue-600 font-bold">•</span>
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Top 3 Similar Past Cases */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
            <History size={14} className="text-indigo-600" />
            Top Similar Past Cases (ChromaDB Multilingual Vector Match)
          </h4>
          <span className="text-xs text-slate-500">
            {similar_cases.length} Precedent(s) Found
          </span>
        </div>

        {similar_cases.length === 0 ? (
          <p className="text-xs text-slate-500 italic py-2">
            No relevant past cases found with sufficient vector similarity.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {similar_cases.map((c, idx) => (
              <div
                key={c.id || idx}
                className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2 text-xs hover:border-slate-300 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-slate-900 text-[11px]">
                    {c.id || c.grievance_id}
                  </span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-900 border border-blue-200">
                    {Math.round(c.similarity * 100)}% Match
                  </span>
                </div>

                <div className="text-[11px] text-slate-600 line-clamp-1">
                  <strong>{c.category}</strong> {c.subcategory && `→ ${c.subcategory}`}
                </div>

                <p className="text-slate-800 text-[11px] italic bg-white p-2 rounded border border-slate-200 leading-snug line-clamp-3">
                  "{c.snippet}"
                </p>

                <div className="pt-1 border-t border-slate-200 space-y-1 text-[10px] text-slate-600">
                  <div className="flex justify-between items-center">
                    <span>Resolution:</span>
                    <span className="font-semibold text-emerald-800">
                      {c.days_to_resolve != null ? `${c.days_to_resolve} days` : 'Resolved'}
                    </span>
                  </div>
                  {c.citizen_feedback && c.citizen_feedback !== 'Not provided' && (
                    <div className="flex items-start gap-1 text-slate-700 bg-slate-100 p-1.5 rounded">
                      <ThumbsUp size={10} className="text-blue-600 mt-0.5 flex-shrink-0" />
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
