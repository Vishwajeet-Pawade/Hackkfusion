import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldAlert, AlertTriangle, Users, RefreshCw, CheckCircle, CheckCircle2, Eye,
  X, ChevronRight, ChevronDown, Layers, Lock, UserCheck, Sparkles,
  MessageSquare, MapPin, Calendar, ArrowLeft, User, Phone, FileText, Filter,
  Camera, ExternalLink, Clock, Building2, Search, ShieldCheck, Zap, Trophy,
  Download, Landmark, LayoutDashboard, LogOut, FileBarChart2, Menu, ArrowUpRight, Bell
} from 'lucide-react';
import ActionCenter from './ActionCenter';
import HotspotMap from './HotspotMap';
import PerformanceTracker from './PerformanceTracker';
import LocationDetailsModal from './LocationDetailsModal';
import OfficerAccountModal from './OfficerAccountModal';
import ComplaintTimeline from './ComplaintTimeline';
import ComplaintReceiptModal from './ComplaintReceiptModal';
import { resolveLocationName } from '../utils/locationResolver';
import {
  fetchLiveGrievances, fetchGrievanceById, fetchInfoRequests, createInfoRequest,
  confirmIncidentGroup, assignGrievance, addTimelineMilestone,
  updateGrievanceStatus, fetchAuditLogs, fetchClusterReport, fetchClusterMembers,
  downloadWeeklyReport, releaseFlaggedGrievance, fetchNotifications
} from '../api';
import { useUi } from '../context/UiContext';
import EvidenceCard from './EvidenceCard';
import SLABacktestProof from './SLABacktestProof';

// ── Language Configuration ───────────────────────────────────────────────────
const LANG_CONFIG = {
  mr: { label: 'मराठी', code: 'MR', color: 'bg-amber-50 text-amber-800 border-amber-200' },
  hi: { label: 'हिंदी', code: 'HI', color: 'bg-sky-50 text-sky-800 border-sky-200' },
  en: { label: 'English', code: 'EN', color: 'bg-slate-100 text-slate-700 border-slate-200' },
};

function detectLang(text = '') {
  const hasDevanagari = /[\u0900-\u097F]/.test(text);
  if (!hasDevanagari) return 'en';
  const marathiMarkers = ['आहे', 'आहेत', 'पडला', 'झाला', 'झाली', 'झाले', 'करा', 'होत', 'नाही', 'रस्त्यावर', 'खड्डा', 'खड्डे', 'रुग्णालय', 'दवाखाना', 'ळ', 'पाणी'];
  const hindiMarkers = ['है', 'हैं', 'में', 'का', 'की', 'के', 'पर', 'से', 'नहीं', 'गया', 'गई', 'बड़ा', 'बड़ी', 'गड्ढा', 'गड्ढे', 'सड़क', 'सडक', 'बहुत', 'कृपया', 'अस्पताल', 'पानी'];
  const mrScore = marathiMarkers.filter(w => text.includes(w)).length;
  const hiScore = hindiMarkers.filter(w => text.includes(w)).length;
  return hiScore > mrScore ? 'hi' : 'mr';
}

function LangBadge({ lang }) {
  const cfg = LANG_CONFIG[lang] || LANG_CONFIG.en;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border ${cfg.color}`}>
      <span>{cfg.label}</span>
    </span>
  );
}

function PriorityBadge({ priority }) {
  const p = (priority || 'MEDIUM').toUpperCase();
  const map = {
    CRITICAL: 'bg-rose-50 text-rose-700 border-rose-200 font-bold',
    HIGH:     'bg-orange-50 text-orange-700 border-orange-200 font-semibold',
    MEDIUM:   'bg-amber-50 text-amber-700 border-amber-200 font-medium',
    LOW:      'bg-slate-100 text-slate-600 border-slate-200 font-medium',
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] border ${map[p] || map.MEDIUM}`}>
      {p}
    </span>
  );
}

function StatusBadge({ status }) {
  const map = {
    'In Progress':                              'bg-blue-50 text-blue-700 border-blue-200',
    'Resolved':                                 'bg-emerald-50 text-emerald-700 border-emerald-200',
    'Resolved - awaiting citizen confirmation': 'bg-teal-50 text-teal-700 border-teal-200',
    'Proposed Resolved':                        'bg-teal-50 text-teal-700 border-teal-200',
    'AUTO_RESOLVED':                            'bg-teal-50 text-teal-700 border-teal-200',
    'Reopened - Dispute Under Review':          'bg-rose-50 text-rose-700 border-rose-200 font-semibold',
    'Flagged - Spam Review':                    'bg-amber-50 text-amber-800 border-amber-200 font-semibold',
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border ${map[status] || 'bg-slate-100 text-slate-700 border-slate-200'}`}>
      {status}
    </span>
  );
}

function StarsBadge({ stars = 1 }) {
  const count = Math.max(1, Math.min(5, Number(stars) || 1));
  if (count <= 1) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border bg-slate-50 text-slate-600 border-slate-200 officer-tabular" title="Citizen repeat urgency stars">
        ★ {count}/5
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border bg-amber-50 text-amber-800 border-amber-200 officer-tabular" title="Citizen repeat urgency stars">
      {'★'.repeat(count)} ({count}/5)
    </span>
  );
}

function getUrgencyBorderClass(ticket) {
  if (!ticket) return 'border-l-slate-300';
  if (ticket.is_overdue || ticket.sla_alert_tier === 'RED' || ticket.priority === 'CRITICAL') {
    return 'border-l-rose-500';
  }
  if (ticket.policy_gate_status === 'HUMAN_REVIEW_REQUIRED' || ticket.sla_alert_tier === 'ORANGE' || ticket.priority === 'HIGH') {
    return 'border-l-amber-500';
  }
  if (isTicketResolved(ticket)) {
    return 'border-l-emerald-500';
  }
  return 'border-l-blue-600';
}

function isTicketResolved(ticket) {
  if (!ticket) return false;
  const st = String(ticket.status || '').toLowerCase();
  return st === 'resolved' || st === 'closed' || st.includes('awaiting') || st === 'proposed resolved' || st === 'auto_resolved' || st.startsWith('rejected');
}

function getSlaDaysLeftInfo(ticket) {
  if (!ticket) {
    return { label: 'N/A', daysLeft: 999, severityRank: 4, badgeClass: 'bg-slate-100 text-slate-600 border-slate-200' };
  }
  if (isTicketResolved(ticket)) {
    return { label: 'Closed / Pending confirm', daysLeft: 9999, severityRank: 5, badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
  }
  let daysLeft = null;
  if (ticket.sla_due_date) {
    const dueMs = new Date(String(ticket.sla_due_date).replace(' ', 'T')).getTime();
    if (!Number.isNaN(dueMs)) {
      daysLeft = Math.ceil((dueMs - Date.now()) / (1000 * 60 * 60 * 24));
    }
  } else if (ticket.submission_date && ticket.sla_days) {
    const subMs = new Date(String(ticket.submission_date).replace(' ', 'T')).getTime();
    if (!Number.isNaN(subMs)) {
      const targetMs = subMs + Number(ticket.sla_days) * 24 * 60 * 60 * 1000;
      daysLeft = Math.ceil((targetMs - Date.now()) / (1000 * 60 * 60 * 24));
    }
  }

  const tier = String(ticket.sla_alert_tier || '').toUpperCase();
  if (ticket.is_overdue || (daysLeft !== null && daysLeft < 0)) {
    const overdueDays = daysLeft !== null && daysLeft < 0 ? Math.abs(daysLeft) : null;
    return {
      label: overdueDays ? `Overdue · ${overdueDays}d past` : 'OVERDUE',
      daysLeft: daysLeft ?? -1,
      severityRank: 0,
      badgeClass: 'bg-rose-100 text-rose-900 border-rose-300 font-bold',
    };
  }
  if (tier === 'RED' || (daysLeft !== null && daysLeft <= 1)) {
    return {
      label: daysLeft === 0 ? 'Due today · RED' : (daysLeft !== null ? `${daysLeft}d left · RED` : 'RED SLA'),
      daysLeft: daysLeft ?? 1,
      severityRank: 1,
      badgeClass: 'bg-rose-50 text-rose-800 border-rose-200 font-bold',
    };
  }
  if (tier === 'ORANGE' || (daysLeft !== null && daysLeft <= 3)) {
    return {
      label: daysLeft !== null ? `${daysLeft}d left · ORANGE` : 'ORANGE SLA',
      daysLeft: daysLeft ?? 3,
      severityRank: 2,
      badgeClass: 'bg-amber-50 text-amber-900 border-amber-200 font-semibold',
    };
  }
  return {
    label: daysLeft !== null ? `${daysLeft}d left` : (ticket.sla_days ? `${ticket.sla_days}d SLA` : 'On track'),
    daysLeft: daysLeft ?? Number(ticket.sla_days || 7),
    severityRank: 3,
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200 font-medium',
  };
}

function SlaDaysBadge({ ticket }) {
  const info = getSlaDaysLeftInfo(ticket);
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] border officer-tabular ${info.badgeClass}`}>
      <Clock size={11} />
      <span>{info.label}</span>
    </span>
  );
}

// ── Full Report Card (Level 3: Individual Grievance View) ─────────────────────
// Exported so AdminDashboard.jsx can continue reusing it seamlessly.
export function TicketReportCard({
  ticket,
  departments = [],
  detailLoading = false,
  detailError = null,
  onRetry,
  onBack,
  onViewLocation,
  onResolve,
  onReassign,
  onAudit,
  onConfirmGroup,
  onStatusChange,
  onReleaseSpam,
  onRejectSpam,
  onAddNote,
}) {
  const { notify, confirmAction } = useUi();
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [showAiEvidence, setShowAiEvidence] = useState(false);
  const [addingNote, setAddingNote] = useState(false);
  const [infoRequests, setInfoRequests] = useState([]);
  const [infoLoading, setInfoLoading] = useState(false);
  const [showInfoReqForm, setShowInfoReqForm] = useState(false);
  const [infoReqType, setInfoReqType] = useState('LOCATION_TEXT');
  const [infoReqNote, setInfoReqNote] = useState('');
  const [infoReqError, setInfoReqError] = useState('');
  const [infoReqSubmitting, setInfoReqSubmitting] = useState(false);

  const loadInfoRequests = async (gid) => {
    if (!gid) return;
    setInfoLoading(true);
    try {
      const list = await fetchInfoRequests(gid);
      setInfoRequests(Array.isArray(list) ? list : []);
    } catch {
      setInfoRequests([]);
    } finally {
      setInfoLoading(false);
    }
  };

  useEffect(() => {
    if (ticket?.grievance_id) {
      loadInfoRequests(ticket.grievance_id);
    } else {
      setInfoRequests([]);
    }
  }, [ticket?.grievance_id]);

  if (detailError && !ticket) {
    return (
      <div className="bg-white rounded-xl border border-rose-200 shadow-xs p-6 space-y-4">
        <div className="flex items-center gap-3 text-rose-900">
          <div className="w-10 h-10 rounded-lg bg-rose-50 border border-rose-200 flex items-center justify-center flex-shrink-0">
            <AlertTriangle size={18} className="text-rose-600" />
          </div>
          <div>
            <h2 className="text-base font-bold">Unable to Open Grievance Details</h2>
            <p className="text-xs text-rose-700 mt-0.5">{detailError}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="px-4 py-2 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-lg cursor-pointer inline-flex items-center gap-1.5"
          >
            <ArrowLeft size={14} /> Back to Queue
          </button>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="px-4 py-2 text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-lg cursor-pointer inline-flex items-center gap-1.5"
            >
              <RefreshCw size={14} /> Retry
            </button>
          )}
        </div>
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-12 flex items-center justify-center text-xs text-slate-500 font-medium">
        <RefreshCw size={16} className="animate-spin mr-2 text-blue-700" /> Loading full complaint dossier...
      </div>
    );
  }

  const isSensitive  = Boolean(ticket.sensitive || ticket.identity_hiding || ticket.policy_gate_status === 'HUMAN_REVIEW_REQUIRED');
  const isProtected  = Boolean(ticket.sensitive || ticket.identity_hiding);
  const openInfoCount = infoRequests.filter(r => r.status === 'OPEN').length || (ticket.open_info_requests_count || 0);

  const handleSubmitInfoRequest = async (e) => {
    e.preventDefault();
    setInfoReqError('');
    setInfoReqSubmitting(true);
    try {
      await createInfoRequest(ticket.grievance_id, {
        type: infoReqType,
        note: infoReqNote.trim() || undefined,
      });
      setInfoReqNote('');
      setShowInfoReqForm(false);
      await loadInfoRequests(ticket.grievance_id);
      if (onRetry) onRetry();
    } catch (err) {
      setInfoReqError(err?.message || 'Failed to send information request.');
    } finally {
      setInfoReqSubmitting(false);
    }
  };
  const lang         = ticket.detected_language || ticket.original_language || ticket.language || detectLang(ticket.original_text || ticket.original_complaint_text || ticket.complaint_text || '');
  const cfg          = LANG_CONFIG[lang] || LANG_CONFIG.en;
  const origText     = ticket.original_text || ticket.original_complaint_text;
  const isTranslated = String(lang).toLowerCase() !== 'en' || Boolean(origText && origText !== ticket.complaint_text);
  const deptObj      = departments.find(d => d.department_id === ticket.department_id);
  const deptDisplay  = deptObj
    ? `${deptObj.department_name} (${ticket.department_id})`
    : (ticket.department_id || 'Public Works / Municipal Service');
  const confidenceNum = ticket.ai_confidence !== null && ticket.ai_confidence !== undefined
    ? Math.round(Number(ticket.ai_confidence) * 100)
    : null;
  const confidencePct = confidenceNum !== null ? `${confidenceNum}%` : 'N/A';

  const locationDisplay = isProtected
    ? [ticket.district ? `${ticket.district} District` : '', ticket.broad_location_taluka ? `${ticket.broad_location_taluka} Taluka` : '', '[REDACTED_LOCALITY]'].filter(Boolean).join(' · ')
    : ([
        ticket.district ? `${ticket.district} District` : '',
        ticket.broad_location_taluka ? `${ticket.broad_location_taluka} Taluka` : '',
        ticket.broad_location_locality
      ].filter(Boolean).join(' · ') || ticket.broad_location_taluka || 'District Area');

  const handleInternalAddNote = async () => {
    const res = await confirmAction({
      title: `Add Progress Note · ${ticket.grievance_id}`,
      message: 'This update note will be recorded in the complaint timeline visible to the citizen.',
      confirmLabel: 'Save Update Note',
      tone: 'primary',
      requireReason: true,
      reasonLabel: 'Progress / Field Inspection Note',
      reasonPlaceholder: 'Enter inspection finding, crew dispatched, or work status update...',
    });
    if (!res?.confirmed) return;
    setAddingNote(true);
    try {
      await addTimelineMilestone(ticket.grievance_id, {
        stage_name: 'Officer Progress Update',
        new_status: ticket.status || 'In Progress',
        description: res.reason,
        remarks: res.reason,
        is_public: true,
      });
      notify({ type: 'success', message: `Update note added to ${ticket.grievance_id}.` });
      if (onAddNote) onAddNote(ticket);
      if (onRetry) onRetry();
    } catch (err) {
      notify({ type: 'error', message: err?.message || 'Failed to add update note.' });
    } finally {
      setAddingNote(false);
    }
  };

  return (
    <div className="space-y-4 pb-24 lg:pb-6">
      {/* Top Breadcrumb & Dossier Header */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        {isSensitive && (
          <div className="px-5 py-3 bg-amber-50 border-b border-amber-200 text-amber-950 text-xs flex items-start gap-2.5">
            <ShieldAlert size={16} className="text-amber-700 flex-shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Sensitive Case — Human decision required.</span>{' '}
              <span className="text-amber-900">
                Protected handling active. Citizen identity, contact details, exact locality, GPS, and site photos remain masked.
              </span>
            </div>
          </div>
        )}
        {detailError && (
          <div className="px-5 py-2.5 bg-rose-50 border-b border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-medium">
              <AlertTriangle size={14} className="text-rose-600 flex-shrink-0" />
              Live detail refresh warning: {detailError}
            </span>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="px-2.5 py-1 bg-white border border-rose-200 rounded font-semibold text-[11px] hover:bg-rose-100 cursor-pointer"
              >
                Retry
              </button>
            )}
          </div>
        )}
        {detailLoading && (
          <div className="px-5 py-1.5 bg-blue-50 border-b border-blue-100 text-blue-800 text-[11px] flex items-center gap-1.5 font-medium">
            <RefreshCw size={12} className="animate-spin" /> Syncing latest ticket record...
          </div>
        )}

        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={onBack}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer"
              title="Back to queue"
              aria-label="Back to queue"
            >
              <ArrowLeft size={16} />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono font-bold text-slate-900 text-base tracking-tight">{ticket.grievance_id}</span>
                <span className="text-xs text-slate-400">·</span>
                <span className="text-xs font-medium text-slate-500">Case Dossier</span>
                {isProtected && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold">
                    <Lock size={11} /> Protected / Masked
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5 officer-tabular">
                <Calendar size={12} />
                <span>Submitted {ticket.submission_date}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <LangBadge lang={lang} />
            <StarsBadge stars={ticket.stars} />
            <SlaDaysBadge ticket={ticket} />
            {openInfoCount > 0 && (
              <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                Awaiting citizen
              </span>
            )}
            {ticket.ai_auto_closed && (
              <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-teal-50 text-teal-700 border border-teal-200">
                AI-closed
              </span>
            )}
            <StatusBadge status={ticket.status} />
            <PriorityBadge priority={ticket.priority} />
            <button
              type="button"
              onClick={() => setShowReceiptModal(true)}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold transition cursor-pointer"
            >
              <FileText size={13} />
              <span>Receipt & QR</span>
            </button>
          </div>
        </div>
        {/* Administrative Action Bar */}
        {(onResolve || onReassign || onAudit || onStatusChange || onReleaseSpam || onRejectSpam) && (
          <div className="px-4 sm:px-6 py-3 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              Officer Actions {isSensitive ? '· Human decision required' : ''}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {onStatusChange && ticket.status !== 'In Progress' && !isTicketResolved(ticket) && (
                <button
                  type="button"
                  onClick={() => onStatusChange(ticket, 'In Progress')}
                  className="min-h-[44px] px-3.5 py-2 text-xs bg-white hover:bg-blue-50 text-blue-800 border border-blue-200 rounded-lg font-semibold cursor-pointer transition"
                >
                  Accept / In Progress
                </button>
              )}
              {onResolve && !isTicketResolved(ticket) && (
                <button
                  type="button"
                  onClick={() => onResolve(ticket)}
                  className="min-h-[44px] px-3.5 py-2 text-xs bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-semibold flex items-center gap-1.5 cursor-pointer transition shadow-2xs"
                >
                  <CheckCircle size={14} /> Mark as Fixed
                </button>
              )}
              {onReassign && (
                <button
                  type="button"
                  onClick={() => onReassign(ticket)}
                  className="min-h-[44px] px-3.5 py-2 text-xs bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg font-semibold flex items-center gap-1.5 cursor-pointer transition"
                >
                  <UserCheck size={14} /> Reassign
                </button>
              )}
              <button
                type="button"
                disabled={addingNote}
                onClick={handleInternalAddNote}
                className="min-h-[44px] px-3.5 py-2 text-xs bg-white hover:bg-slate-100 disabled:opacity-60 text-slate-700 border border-slate-300 rounded-lg font-semibold flex items-center gap-1.5 cursor-pointer transition"
              >
                <MessageSquare size={14} /> {addingNote ? 'Saving...' : 'Add Update Note'}
              </button>
              {onConfirmGroup && ticket.suggested_incident_id && !ticket.incident_group_id && (
                <button
                  type="button"
                  onClick={() => onConfirmGroup(ticket)}
                  className="min-h-[44px] px-3.5 py-2 text-xs bg-indigo-700 hover:bg-indigo-800 text-white rounded-lg font-semibold cursor-pointer transition"
                >
                  Confirm Duplicate Group
                </button>
              )}
              {onReleaseSpam && (ticket.status === 'Flagged - Spam Review' || ticket.spam_flagged) && (
                <button
                  type="button"
                  onClick={() => onReleaseSpam(ticket)}
                  className="min-h-[44px] px-3.5 py-2 text-xs bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-semibold cursor-pointer transition"
                >
                  Release Spam Flag
                </button>
              )}
              {onRejectSpam && (ticket.status === 'Flagged - Spam Review' || ticket.spam_flagged) && (
                <button
                  type="button"
                  onClick={() => onRejectSpam(ticket)}
                  className="min-h-[44px] px-3.5 py-2 text-xs bg-rose-700 hover:bg-rose-800 text-white rounded-lg font-semibold cursor-pointer transition"
                >
                  Reject Spam
                </button>
              )}
              {onAudit && (
                <button
                  type="button"
                  onClick={() => onAudit(ticket.grievance_id)}
                  className="min-h-[44px] px-3.5 py-2 text-xs bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg font-semibold flex items-center gap-1.5 cursor-pointer transition"
                >
                  <Eye size={14} /> Audit Trail
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setInfoReqError('');
                  if (isProtected && (infoReqType === 'GPS' || infoReqType === 'PHOTO')) {
                    setInfoReqType('DETAILS');
                  }
                  setShowInfoReqForm(v => !v);
                }}
                className="min-h-[44px] px-3.5 py-2 text-xs bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-lg font-semibold flex items-center gap-1.5 cursor-pointer transition"
              >
                <MessageSquare size={14} /> Request Info
              </button>
            </div>
          </div>
        )}

        {showInfoReqForm && (
          <form onSubmit={handleSubmitInfoRequest} className="px-6 py-4 bg-amber-50/70 border-b border-amber-200 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-amber-950">
                Request Additional Information from Citizen {isProtected ? '(Protected ticket: Location text / Details only)' : ''}
              </span>
              <button type="button" onClick={() => setShowInfoReqForm(false)} className="text-slate-500 hover:text-slate-800 font-bold cursor-pointer">
                Close
              </button>
            </div>
            {infoReqError && (
              <div className="p-2 bg-rose-50 border border-rose-300 rounded text-rose-800 font-semibold">{infoReqError}</div>
            )}
            <div className="flex flex-col sm:flex-row gap-2">
              <select
                value={infoReqType}
                onChange={(e) => setInfoReqType(e.target.value)}
                className="px-3 py-2 bg-white border border-slate-300 rounded-lg font-bold text-slate-800 outline-none focus:ring-2 focus:ring-amber-500"
              >
                <option value="LOCATION_TEXT">{isProtected ? 'LOCATION_TEXT (Broad Taluka/Area)' : 'LOCATION_TEXT (Street / Landmark)'}</option>
                <option value="DETAILS">DETAILS (More Information)</option>
                {!isProtected && <option value="GPS">GPS (Location Coordinates)</option>}
                {!isProtected && <option value="PHOTO">PHOTO (Site Image, max 6 MB)</option>}
              </select>
              <input
                type="text"
                value={infoReqNote}
                onChange={(e) => setInfoReqNote(e.target.value)}
                placeholder="Short reason shown to citizen (will be localized)..."
                className="flex-1 px-3 py-2 bg-white border border-slate-300 rounded-lg font-medium text-slate-800 outline-none focus:ring-2 focus:ring-amber-500"
              />
              <button
                type="submit"
                disabled={infoReqSubmitting}
                className="px-4 py-2 bg-amber-700 hover:bg-amber-800 disabled:bg-slate-400 text-white rounded-lg font-bold cursor-pointer"
              >
                {infoReqSubmitting ? 'Sending...' : 'Send Request'}
              </button>
            </div>
          </form>
        )}

        {/* Two-Column Core Dossier */}
        <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Citizen & Deadline Metadata */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <User size={14} className="text-blue-700" /> Citizen & Deadline Summary
            </h3>
            <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
              <div className="grid grid-cols-3 gap-2">
                <span className="text-slate-500 font-medium">Citizen Name</span>
                <span className="col-span-2 font-bold text-slate-900 text-sm">
                  {isProtected ? '[ANONYMOUS_CITIZEN]' : (ticket.citizen_name || `Citizen (${ticket.grievance_id?.slice(-4) || 'DEMO'})`)}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <span className="text-slate-500 font-medium">Contact</span>
                <span className="col-span-2 font-semibold text-slate-800 officer-tabular">
                  {isProtected ? '[CONFIDENTIAL_PROTECTED]' : (ticket.citizen_contact || 'Not provided')}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <span className="text-slate-500 font-medium">Jurisdiction</span>
                <span className="col-span-2 font-medium text-slate-800">{locationDisplay}</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <span className="text-slate-500 font-medium">SLA Deadline</span>
                <span className="col-span-2 font-semibold text-slate-900 officer-tabular flex flex-wrap items-center gap-2">
                  <span>{ticket.sla_due_date || 'Standard Target SLA'}</span>
                  <SlaDaysBadge ticket={ticket} />
                </span>
              </div>

              {!isProtected && ticket.gps_latitude && ticket.gps_longitude && (
                <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onViewLocation && onViewLocation(ticket)}
                    className="min-h-[44px] text-blue-700 hover:text-blue-900 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer text-left"
                    title="Click to view detailed location name & interactive map"
                  >
                    <MapPin size={13} className="text-rose-600 flex-shrink-0" />
                    <span className="underline">{resolveLocationName(ticket)}</span>
                    <span className="text-slate-500 font-mono text-[11px] no-underline">
                      ({Number(ticket.gps_latitude).toFixed(4)}, {Number(ticket.gps_longitude).toFixed(4)})
                    </span>
                    <ExternalLink size={11} />
                  </button>
                </div>
              )}

              {(ticket.sla_breach_risk || ticket.is_overdue || ticket.sla_alert_tier || ticket.sla_premortem_explanation) && (
                <div className={`p-3 rounded-lg border text-xs space-y-1 ${
                  ticket.sla_breach_risk || ticket.is_overdue || ticket.sla_alert_tier === 'RED'
                    ? 'bg-rose-50 border-rose-200 text-rose-900'
                    : ticket.sla_alert_tier === 'ORANGE'
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-white border-slate-200 text-slate-700'
                }`}>
                  <div className="font-bold flex flex-wrap items-center justify-between gap-1.5">
                    <span className="flex items-center gap-1.5">
                      <AlertTriangle size={13} />
                      <span>
                        SLA Risk: {ticket.is_overdue ? 'OVERDUE' : (ticket.sla_alert_tier || (ticket.sla_breach_risk ? 'ELEVATED' : 'NORMAL'))}
                        {ticket.sla_risk_score !== null && ticket.sla_risk_score !== undefined
                          ? ` (${(Number(ticket.sla_risk_score) * 100).toFixed(1)}%)`
                          : ''}
                      </span>
                    </span>
                    {ticket.sla_sample_size !== null && ticket.sla_sample_size !== undefined && (
                      <span className="font-mono text-[11px] opacity-75">
                        n={ticket.sla_sample_size} · {ticket.sla_fallback_level || 'L3_category'}
                      </span>
                    )}
                  </div>
                  {ticket.sla_premortem_explanation && (
                    <p className="text-[11px] leading-relaxed">{ticket.sla_premortem_explanation}</p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Case Classification & Department Summary */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <FileText size={14} className="text-blue-700" /> Summary & Assignment
            </h3>
            <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
              <div>
                <span className="text-slate-500 block text-[11px]">Category & Subcategory</span>
                <span className="font-bold text-slate-900 text-sm">
                  {ticket.category} → {ticket.subcategory}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[11px]">Assigned Department</span>
                <span className="font-semibold text-slate-800">{deptDisplay}</span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div>
                  <span className="text-slate-500 block text-[11px]">Current Status</span>
                  <div className="mt-1"><StatusBadge status={ticket.status} /></div>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">Priority</span>
                  <div className="mt-1"><PriorityBadge priority={ticket.priority} /></div>
                </div>
              </div>
              {ticket.incident_group_id && (
                <div>
                  <span className="text-slate-500 block text-[11px]">Incident Cluster</span>
                  <span className="inline-flex items-center gap-1.5 mt-1 font-mono font-semibold text-blue-800 text-xs bg-blue-50 px-2.5 py-1 rounded-md border border-blue-200">
                    <Layers size={12} /> {ticket.incident_group_id}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Collapsed-by-Default AI Evidence & Routing Rationale Section */}
          <div className="lg:col-span-2 bg-slate-50/70 border border-slate-200 rounded-xl overflow-hidden">
            <button
              type="button"
              aria-expanded={showAiEvidence}
              onClick={() => setShowAiEvidence(v => !v)}
              className="w-full min-h-[48px] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-left hover:bg-slate-100/70 transition cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Building2 size={15} className="text-blue-700 flex-shrink-0" />
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    AI Evidence & Routing Rationale
                  </div>
                  <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-2">
                    <span>Category: {ticket.category} → {ticket.subcategory}</span>
                    <span>·</span>
                    <span>Confidence: {confidencePct}</span>
                    <span>·</span>
                    <span>Gate: {ticket.policy_gate_status === 'HUMAN_REVIEW_REQUIRED' ? 'Officer Review' : (ticket.policy_gate_status || 'Automated')}</span>
                  </div>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700">
                {showAiEvidence ? 'Hide AI Evidence' : 'Inspect AI Evidence'}
                <ChevronDown size={14} className={`transition-transform ${showAiEvidence ? 'rotate-180' : ''}`} />
              </span>
            </button>

            {showAiEvidence && (
              <div className="p-4 border-t border-slate-200 bg-white space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs bg-slate-50 border border-slate-200 rounded-xl p-4">
                  <div>
                    <span className="text-slate-500 block text-[11px]">Category & Subcategory</span>
                    <span className="font-bold text-slate-900 text-sm">
                      {ticket.category} → {ticket.subcategory}
                      {ticket.category_id ? ` (${ticket.category_id})` : ''}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[11px]">Assigned Department</span>
                    <span className="font-semibold text-slate-800">{deptDisplay}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[11px]">Policy Gate</span>
                    <span className={`inline-block mt-0.5 px-2.5 py-0.5 rounded-md text-[11px] font-semibold border ${
                      ticket.policy_gate_status === 'HUMAN_REVIEW_REQUIRED'
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}>
                      {ticket.policy_gate_status === 'HUMAN_REVIEW_REQUIRED' ? 'Officer Review Mandated' : (ticket.policy_gate_status || 'Automated Route')}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[11px]">AI Confidence</span>
                    <span className="inline-block mt-0.5 px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-blue-50 text-blue-800 border border-blue-200 officer-tabular">
                      {confidencePct}
                    </span>
                  </div>
                  {ticket.policy_gate_reason && (
                    <div className="md:col-span-2">
                      <span className="text-slate-500 block text-[11px] mb-1">Reason for Routing Decision</span>
                      <p className="text-xs text-slate-700 leading-relaxed bg-white border border-slate-200 rounded-lg p-2.5">
                        {ticket.policy_gate_reason}
                      </p>
                    </div>
                  )}
                  {(ticket.incident_group_id || ticket.suggested_incident_id) && (
                    <div className="md:col-span-2">
                      <span className="text-slate-500 block text-[11px]">Incident Cluster</span>
                      <span className="inline-flex items-center gap-1.5 mt-0.5 font-mono font-semibold text-blue-800 text-xs bg-blue-50 px-2.5 py-1 rounded-md border border-blue-200">
                        <Layers size={12} />
                        {ticket.incident_group_id || `Suggested: ${ticket.suggested_incident_id}`}
                      </span>
                    </div>
                  )}
                </div>

                {/* Evidence Card & Explainable Priority Dossier */}
                <EvidenceCard grievanceId={ticket.grievance_id} />
              </div>
            )}
          </div>

          {/* Citizen Submission & Translation */}
          <div className="lg:col-span-2 space-y-2.5">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <MessageSquare size={14} className="text-blue-700" />
              <span>Citizen Submission ({cfg.label} · {String(lang).toUpperCase()})</span>
            </h3>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm text-slate-900 leading-relaxed">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                  Original Verbatim Text
                </span>
                <p className="font-medium">"{origText || ticket.complaint_text || 'No text provided'}"</p>
              </div>
              <div className="bg-blue-50/40 border border-blue-200/80 rounded-xl p-4 text-sm text-slate-900 leading-relaxed">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider">English Normalization</span>
                  {isTranslated && (
                    <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-semibold">
                      AI-translated
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-sm font-medium">"{ticket.complaint_text || 'No text provided'}"</p>
              </div>
            </div>

            {ticket.ai_summary && (
              <div className="bg-white border border-slate-200 rounded-xl p-3.5 text-xs text-slate-700 leading-relaxed flex items-start gap-2">
                <FileText size={14} className="text-blue-700 flex-shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-slate-900">Standardized Summary: </span>
                  {ticket.ai_summary}
                </div>
              </div>
            )}

            {ticket.resolution_text && (
              <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-3.5 text-xs text-emerald-950 leading-relaxed">
                <span className="font-bold text-emerald-900 block mb-0.5">
                  Resolution Note ({ticket.resolution_actor || 'SYSTEM'}):
                </span>
                {ticket.resolution_text}
              </div>
            )}

            {ticket.latest_citizen_update_summary && (
              <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3.5 text-xs text-blue-950 leading-relaxed flex items-start gap-2">
                <Bell size={14} className="text-blue-700 flex-shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-blue-900 block mb-0.5">
                    Latest Citizen Activity {ticket.latest_citizen_update_at ? `(${ticket.latest_citizen_update_at})` : ''}
                  </span>
                  <span>{ticket.latest_citizen_update_summary}</span>
                </div>
              </div>
            )}
          </div>

          {/* Attached Photo Evidence (never shown on protected tickets) */}
          {!isProtected && ticket.photo_url && (
            <div className="lg:col-span-2 space-y-2">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <Camera size={14} className="text-emerald-700" /> Attached Photo Evidence
              </h3>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 inline-block">
                <img
                  src={ticket.photo_url}
                  alt="Citizen Evidence"
                  className="max-h-80 rounded-lg object-contain border border-slate-200"
                />
              </div>
            </div>
          )}

          {/* Dispute Details */}
          {ticket.dispute_count > 0 && (
            <div className="lg:col-span-2 bg-rose-50 border border-rose-200 rounded-xl p-4 text-sm text-rose-950">
              <span className="font-bold flex items-center gap-1.5 text-rose-900 text-xs uppercase tracking-wide">
                <AlertTriangle size={14} /> Reopened Under Citizen Dispute ({ticket.dispute_count} time(s))
              </span>
              {ticket.dispute_reason && (
                <p className="mt-1.5 text-xs text-rose-900 leading-relaxed">
                  <strong>Citizen Reason:</strong> "{ticket.dispute_reason}"
                </p>
              )}
            </div>
          )}

          {/* Citizen Information Requests Status */}
          {(infoLoading || infoRequests.length > 0 || openInfoCount > 0) && (
            <div className="lg:col-span-2 bg-amber-50/50 border border-amber-200 rounded-xl p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-amber-950 uppercase tracking-wide flex items-center gap-1.5">
                  <Clock size={14} className="text-amber-700" />
                  Information Requests ({infoRequests.filter(r => r.status === 'OPEN').length} Open)
                </span>
                {openInfoCount > 0 && (
                  <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-semibold text-[11px] border border-amber-200">
                    Awaiting citizen
                  </span>
                )}
              </div>
              {infoLoading ? (
                <span className="text-slate-500">Loading information requests...</span>
              ) : (
                <div className="space-y-1.5">
                  {infoRequests.map(req => (
                    <div key={req.id} className="bg-white border border-slate-200 rounded-lg p-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold text-slate-900 mr-2">{req.type}</span>
                        <span className="text-slate-700">{req.note}</span>
                        <div className="text-[10px] text-slate-500 mt-0.5">
                          Requested by {req.requested_by} · {req.created_at}
                          {req.answered_at ? ` · Updated: ${req.answered_at}` : ''}
                        </div>
                      </div>
                      <span className={`px-2 py-0.5 rounded font-bold text-[10px] border ${
                        req.status === 'OPEN' ? 'bg-amber-100 text-amber-900 border-amber-300' :
                        req.status === 'ANSWERED' ? 'bg-emerald-100 text-emerald-900 border-emerald-300' :
                        'bg-slate-100 text-slate-700 border-slate-300'
                      }`}>
                        {req.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Complaint lifecycle timeline (Officer View with Milestone Logging) */}
          <div className="lg:col-span-2 pt-4 border-t border-slate-200">
            <ComplaintTimeline
              grievanceId={ticket.grievance_id}
              role="officer"
              currentStatus={ticket.status || ''}
            />
          </div>
        </div>
      </div>

      {/* Mobile Sticky Bottom Action Bar */}
      {(onResolve || onReassign || onStatusChange || onAddNote) && (
        <div className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur border-t border-slate-200 px-3 py-2 flex items-center gap-2 shadow-lg">
          {onResolve && !isTicketResolved(ticket) && (
            <button
              type="button"
              onClick={() => onResolve(ticket)}
              className="flex-1 min-h-[44px] px-3 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <CheckCircle size={14} /> Mark Fixed
            </button>
          )}
          {onReassign && (
            <button
              type="button"
              onClick={() => onReassign(ticket)}
              className="flex-1 min-h-[44px] px-3 py-2 bg-white border border-slate-300 text-slate-800 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <UserCheck size={14} /> Reassign
            </button>
          )}
          <button
            type="button"
            disabled={addingNote}
            onClick={handleInternalAddNote}
            className="min-h-[44px] px-3 py-2 bg-slate-900 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
          >
            <MessageSquare size={14} /> Note
          </button>
        </div>
      )}

      {/* Official Receipt Modal */}
      <ComplaintReceiptModal
        grievanceId={ticket.grievance_id}
        isOpen={showReceiptModal}
        onClose={() => setShowReceiptModal(false)}
      />
    </div>
  );
}

// ── Cluster Members Panel (Level 2: Group of Complainants) ────────────────────
function ClusterMembersPanel({
  cluster,
  departments = [],
  onBack,
  onConfirmGroup,
  onAudit,
  onReassign,
  onResolve,
  onViewPhoto,
  onViewLocation,
  onSelectTicket,
}) {
  const [members, setMembers]         = useState([]);
  const [clusterInfo, setClusterInfo] = useState(null);
  const [loading, setLoading]         = useState(true);

  useEffect(() => {
    setLoading(true);
    fetchClusterMembers(cluster.incident_group_id)
      .then(data => {
        setMembers(data.members || []);
        setClusterInfo(data);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [cluster.incident_group_id]);

  const memberCount    = members.length || cluster.complaint_count || cluster.count || cluster.member_count || 0;
  const sharedCategory = clusterInfo?.category || cluster.category;
  const sharedTaluka   = clusterInfo?.taluka || cluster.taluka;
  const sharedLocality = cluster.locality || 'District Area';
  const sharedSummary  = clusterInfo?.summary || cluster.issue_summary || cluster.summary || 'Multiple citizens reported this same underlying issue.';

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-white">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="p-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer"
            title="Back to All Groups"
          >
            <ArrowLeft size={16} />
          </button>
          <div>
            <div className="font-bold text-slate-900 text-base flex items-center gap-2 flex-wrap">
              <span className="font-mono">{cluster.incident_group_id}</span>
              <span className="text-xs bg-blue-50 text-blue-800 border border-blue-200 px-2.5 py-0.5 rounded-full font-semibold officer-tabular">
                {memberCount} Citizen Reports
              </span>
            </div>
            <div className="text-xs text-slate-500 flex items-center gap-2.5 mt-0.5 flex-wrap">
              <span><strong className="text-slate-700">{sharedCategory}</strong></span>
              <span>·</span>
              <span>{sharedLocality}, {sharedTaluka}</span>
              {cluster.latest_submission_date && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 officer-tabular">
                    <Calendar size={12} /> Latest: {cluster.latest_submission_date}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Consolidated Statement */}
      <div className="px-6 py-4 bg-slate-50/70 border-b border-slate-200">
        <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Consolidated Incident Summary</p>
        <p className="text-sm text-slate-800 font-medium mt-1.5 bg-white p-3.5 rounded-lg border border-slate-200">
          "{sharedSummary}"
        </p>
      </div>

      {/* Complainants List */}
      <div className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-2">
            <Users size={15} className="text-blue-700" />
            Individual Citizen Submissions ({memberCount})
          </h4>
          <span className="text-xs text-slate-500">Click View in detail to inspect full dossier</span>
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-28 text-slate-500 text-xs">
            <RefreshCw size={16} className="animate-spin mr-2 text-blue-700" /> Loading group complainants...
          </div>
        ) : members.length === 0 ? (
          <div className="text-center text-slate-500 py-8 text-xs">No registered members found in this group.</div>
        ) : (
          <div className="space-y-4">
            {members.map((m) => (
              <TicketCard
                key={m.grievance_id}
                ticket={m}
                departments={departments}
                onConfirmGroup={onConfirmGroup}
                onAudit={onAudit}
                onReassign={onReassign}
                onResolve={onResolve}
                onViewPhoto={onViewPhoto}
                onSelectTicket={onSelectTicket}
                onViewLocation={onViewLocation}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Cluster Panel (Level 1: List of Consolidated Groups) ─────────────────────
function ClusterPanel({
  departments = [],
  onConfirmGroup,
  onAudit,
  onReassign,
  onResolve,
  onViewPhoto,
  onViewLocation,
  onSelectTicket,
  initialCluster = null,
}) {
  const [clusters, setClusters]               = useState([]);
  const [loading, setLoading]                 = useState(true);
  const [selectedCluster, setSelectedCluster] = useState(initialCluster);
  const [areaFilter, setAreaFilter]           = useState('ALL');
  const [categoryFilter, setCategoryFilter]   = useState('ALL');

  const load = () => {
    setLoading(true);
    fetchClusterReport(2)
      .then(data => {
        const list = Array.isArray(data?.clusters) ? data.clusters : (Array.isArray(data) ? data : []);
        setClusters(list);
      })
      .catch(err => {
        console.warn('Cluster fetch error:', err);
        setClusters([]);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);
  useEffect(() => {
    if (initialCluster) setSelectedCluster(initialCluster);
  }, [initialCluster]);

  const safeClusters = Array.isArray(clusters) ? clusters : [];

  const uniqueAreas = useMemo(() => {
    const list = Array.from(new Set(safeClusters.map(c => c.locality || c.taluka).filter(Boolean)));
    return ['ALL', ...list];
  }, [safeClusters]);

  const uniqueCategories = useMemo(() => {
    const list = Array.from(new Set(safeClusters.map(c => c.category).filter(Boolean)));
    return ['ALL', ...list];
  }, [safeClusters]);

  const filteredClusters = useMemo(() => {
    return safeClusters.filter(c => {
      const area = (c.locality || c.taluka || '').toLowerCase();
      const matchArea = areaFilter === 'ALL' || area.includes(areaFilter.toLowerCase());
      const matchCat  = categoryFilter === 'ALL' || c.category === categoryFilter;
      return matchArea && matchCat;
    });
  }, [safeClusters, areaFilter, categoryFilter]);

  if (selectedCluster) {
    return (
      <div id="duplicate-clusters-section">
        <ClusterMembersPanel
          cluster={selectedCluster}
          departments={departments}
          onBack={() => { setSelectedCluster(null); load(); }}
          onConfirmGroup={onConfirmGroup}
          onAudit={onAudit}
          onReassign={onReassign}
          onResolve={onResolve}
          onViewPhoto={onViewPhoto}
          onViewLocation={onViewLocation}
          onSelectTicket={onSelectTicket}
        />
      </div>
    );
  }

  return (
    <div id="duplicate-clusters-section" className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
      {/* Header Bar */}
      <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
        <div>
          <div className="font-bold text-slate-900 text-base flex items-center gap-2">
            <Layers size={18} className="text-blue-700" />
            <span>Consolidated Incident Groups</span>
            {clusters.length > 0 && (
              <span className="bg-blue-50 text-blue-800 border border-blue-200 text-xs px-2.5 py-0.5 rounded-full font-semibold officer-tabular">
                {clusters.length} {clusters.length === 1 ? 'Group' : 'Groups'}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Same civic issues reported across Marathi, Hindi, and English grouped without deleting individual records.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          title="Refresh Groups"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      <div className="p-5 space-y-4">
        {/* Filters */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
          <span className="text-xs font-semibold text-slate-600 flex items-center gap-1.5 flex-shrink-0">
            <Filter size={13} className="text-blue-700" /> Filter:
          </span>

          <div className="flex-1 min-w-[190px] relative flex items-center">
            <MapPin size={14} className="absolute left-3 text-rose-500 pointer-events-none" />
            <select
              value={areaFilter}
              onChange={e => setAreaFilter(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-800 outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
            >
              <option value="ALL">All Locations ({clusters.length} Groups)</option>
              {uniqueAreas.filter(a => a !== 'ALL').map(area => {
                const count = clusters.filter(c => (c.locality || c.taluka || '').toLowerCase().includes(area.toLowerCase())).length;
                return (
                  <option key={area} value={area}>
                    {area} ({count})
                  </option>
                );
              })}
            </select>
          </div>

          <div className="flex-1 min-w-[190px] relative flex items-center">
            <Building2 size={14} className="absolute left-3 text-blue-700 pointer-events-none" />
            <select
              value={categoryFilter}
              onChange={e => setCategoryFilter(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-800 outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
            >
              <option value="ALL">All Categories ({clusters.length} Groups)</option>
              {uniqueCategories.filter(c => c !== 'ALL').map(cat => {
                const count = clusters.filter(c => c.category === cat).length;
                return (
                  <option key={cat} value={cat}>
                    {cat} ({count})
                  </option>
                );
              })}
            </select>
          </div>

          {(areaFilter !== 'ALL' || categoryFilter !== 'ALL') && (
            <button
              type="button"
              onClick={() => { setAreaFilter('ALL'); setCategoryFilter('ALL'); }}
              className="px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold cursor-pointer flex-shrink-0"
            >
              Reset
            </button>
          )}
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-28 text-slate-500 text-xs">
            <RefreshCw size={16} className="animate-spin mr-2 text-blue-700" /> Loading incident groups...
          </div>
        ) : filteredClusters.length === 0 ? (
          <div className="text-center text-slate-500 py-10 bg-slate-50 rounded-xl border border-slate-200 text-xs">
            <p className="font-semibold text-slate-700">No incident groups match the selected filters.</p>
            {clusters.length > 0 && (
              <button
                type="button"
                onClick={() => { setAreaFilter('ALL'); setCategoryFilter('ALL'); }}
                className="mt-2 font-semibold text-blue-700 underline cursor-pointer"
              >
                Show all {clusters.length} groups
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredClusters.map(cluster => {
              const count     = cluster.complaint_count || cluster.count || cluster.member_count || 0;
              const langs     = cluster.languages_detected || cluster.languages || [];
              const hasBreach = cluster.has_breach_risk || cluster.any_breach_risk;

              return (
                <div
                  key={cluster.incident_group_id}
                  className="bg-white hover:bg-slate-50/60 border border-slate-200 hover:border-blue-400 rounded-xl transition-all"
                >
                  <button
                    onClick={() => setSelectedCluster(cluster)}
                    className="w-full text-left p-4 group cursor-pointer"
                  >
                    <div className="flex items-start sm:items-center gap-4">
                      <div className="w-14 h-14 rounded-xl bg-blue-50 text-blue-900 border border-blue-200 flex flex-col items-center justify-center flex-shrink-0 officer-tabular">
                        <span className="text-lg font-extrabold leading-none">{count}</span>
                        <span className="text-[10px] uppercase font-bold text-blue-700 tracking-wider mt-0.5">Reports</span>
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-slate-900 text-sm">{cluster.category}</span>
                          <span className="text-slate-300">·</span>
                          <span className="text-xs font-medium text-slate-700 inline-flex items-center gap-1">
                            <MapPin size={12} className="text-rose-500" />
                            {cluster.locality || cluster.taluka}
                          </span>
                          {hasBreach && (
                            <span className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md font-semibold inline-flex items-center gap-1">
                              <AlertTriangle size={11} /> SLA Breach Risk
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2.5 text-xs text-slate-500 mt-1 flex-wrap officer-tabular">
                          <span className="font-mono font-semibold text-blue-800 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                            {cluster.incident_group_id}
                          </span>
                          {cluster.latest_submission_date && (
                            <span className="flex items-center gap-1">
                              <Calendar size={12} /> Latest: {cluster.latest_submission_date}
                            </span>
                          )}
                          <span>· {count} citizen{count === 1 ? '' : 's'}</span>
                        </div>

                        {cluster.issue_summary && (
                          <p className="text-xs text-slate-700 mt-2 bg-slate-50 px-3 py-2 rounded-lg border border-slate-200 line-clamp-2">
                            "{cluster.issue_summary}"
                          </p>
                        )}

                        <div className="flex gap-1.5 mt-2 flex-wrap items-center">
                          <span className="text-[11px] text-slate-400 font-medium mr-1">Languages:</span>
                          {langs.map(l => (
                            <LangBadge key={l} lang={l} />
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 flex-shrink-0 self-center">
                        <span className="text-xs text-blue-800 font-semibold bg-blue-50 group-hover:bg-blue-100 px-3 py-1.5 rounded-lg border border-blue-200 transition-colors hidden sm:inline-flex items-center gap-1">
                          Inspect {count} Complainants <ChevronRight size={14} />
                        </span>
                        <ChevronRight size={18} className="text-slate-400 group-hover:text-blue-700 sm:hidden" />
                      </div>
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Ticket Card (Clean Administrative Case-Management Record) ────────────────
function TicketCard({
  ticket,
  departments = [],
  onConfirmGroup,
  onAudit,
  onReassign,
  onResolve,
  onViewPhoto,
  onSelectTicket,
  onViewLocation,
}) {
  const [showAdditional, setShowAdditional] = useState(false);

  const isSensitive  = ticket.policy_gate_status === 'HUMAN_REVIEW_REQUIRED';
  const isProtected  = Boolean(ticket.sensitive || ticket.identity_hiding);
  const isDuplicate  = Boolean(ticket.suggested_incident_id);
  const isInGroup    = Boolean(ticket.incident_group_id);

  // Preserve exact verbatim citizen submission (never transliterate or overwrite Devanagari)
  const origText = (ticket.original_text || ticket.original_complaint_text || '').trim();
  const engText  = (ticket.complaint_text || '').trim();

  const rawLang = (ticket.language || ticket.detected_language || ticket.original_language || '').toLowerCase();
  const lang    = ['mr', 'hi', 'en'].includes(rawLang) ? rawLang : detectLang(origText || engText);

  const LANG_FULL = { mr: 'Marathi', hi: 'Hindi', en: 'English' };
  const langLabel = LANG_FULL[lang] || 'English';

  const hasDevanagariOrig = /[\u0900-\u097F]/.test(origText);
  const hasDevanagariEng  = /[\u0900-\u097F]/.test(engText);
  const isEnglishOriginal = lang === 'en' && !hasDevanagariOrig;

  const originalSubmission = origText || engText || 'Complaint text unavailable.';
  const hasValidTranslation = Boolean(engText && !hasDevanagariEng && engText !== origText);

  const deptName = departments.find(d => d.department_id === ticket.department_id)?.department_name
    || ticket.department_id
    || 'Unassigned';

  const citizenDisplayName = isProtected
    ? '[ANONYMOUS_CITIZEN]'
    : (ticket.citizen_name || `Citizen (${ticket.grievance_id?.slice(-4) || 'DEMO'})`);

  const locationDisplay = isProtected
    ? [ticket.district, ticket.broad_location_taluka, '[REDACTED_LOCALITY]'].filter(Boolean).join(', ')
    : ([ticket.broad_location_locality, ticket.broad_location_taluka, ticket.district].filter(Boolean).join(', ') || 'District Area');

  const priorityUpper = (ticket.priority || 'MEDIUM').toUpperCase();
  const priorityStyle = {
    CRITICAL: { text: 'text-rose-800', chip: 'bg-rose-50 text-rose-800 border-rose-200' },
    HIGH:     { text: 'text-amber-800', chip: 'bg-amber-50 text-amber-800 border-amber-200' },
    MEDIUM:   { text: 'text-slate-700', chip: 'bg-slate-50 text-slate-700 border-slate-200' },
    LOW:      { text: 'text-slate-500', chip: 'bg-white text-slate-500 border-slate-200' },
  }[priorityUpper] || { text: 'text-slate-700', chip: 'bg-slate-50 text-slate-700 border-slate-200' };

  const currentStatus = ticket.status || 'In Progress';
  const statusStyle = currentStatus === 'Resolved'
    ? { dot: 'bg-emerald-600', text: 'text-emerald-800', chip: 'bg-emerald-50/70 text-emerald-800 border-emerald-200' }
    : (currentStatus === 'Reopened - Dispute Under Review'
      ? { dot: 'bg-rose-600', text: 'text-rose-800', chip: 'bg-rose-50/70 text-rose-800 border-rose-200' }
      : (currentStatus.includes('awaiting') || currentStatus === 'Proposed Resolved' || currentStatus === 'AUTO_RESOLVED'
        ? { dot: 'bg-teal-600', text: 'text-teal-800', chip: 'bg-teal-50/70 text-teal-800 border-teal-200' }
        : (currentStatus === 'Flagged - Spam Review'
          ? { dot: 'bg-amber-600', text: 'text-amber-800', chip: 'bg-amber-50/70 text-amber-800 border-amber-200' }
          : { dot: 'bg-blue-600', text: 'text-slate-800', chip: 'bg-slate-50 text-slate-800 border-slate-200' })));

  const slaDeadlineText = ticket.sla_due_date || (ticket.sla_days ? `${ticket.sla_days} days from submission` : 'Standard SLA');
  const slaRiskText = ticket.is_overdue
    ? `Overdue${ticket.sla_risk_score !== null && ticket.sla_risk_score !== undefined ? ` · ${Math.round(ticket.sla_risk_score * 100)}%` : ''}`
    : ticket.sla_alert_tier
      ? `${ticket.sla_alert_tier}${ticket.sla_risk_score !== null && ticket.sla_risk_score !== undefined ? ` · ${Math.round(ticket.sla_risk_score * 100)}%` : ''}`
      : 'Not scored';

  const slaRiskTone = (ticket.is_overdue || ticket.sla_alert_tier === 'RED')
    ? 'text-rose-800'
    : (ticket.sla_alert_tier === 'ORANGE' ? 'text-amber-800' : 'text-slate-900');

  const retrievedCases = useMemo(() => {
    if (!ticket.retrieved_case_ids) return [];
    if (Array.isArray(ticket.retrieved_case_ids)) return ticket.retrieved_case_ids;
    try {
      const parsed = JSON.parse(ticket.retrieved_case_ids);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }, [ticket.retrieved_case_ids]);

  const repeatStars = Math.max(1, Math.min(5, Number(ticket.stars) || 1));

  const metaParts = [
    !isProtected && ticket.citizen_contact ? ticket.citizen_contact : null,
    ticket.submission_date || null,
    locationDisplay || null,
    deptName || null,
  ].filter(Boolean);

  const handleCardClick = () => {
    if (typeof window !== 'undefined' && window.getSelection && window.getSelection().toString()) {
      return;
    }
    if (onSelectTicket) onSelectTicket(ticket);
  };

  return (
    <article
      onClick={handleCardClick}
      className={`bg-white border border-slate-200 rounded-lg overflow-hidden transition-colors ${onSelectTicket ? 'cursor-pointer hover:border-slate-300' : ''}`}
    >
      {/* SECTION 1: CITIZEN INFORMATION */}
      <header className="px-5 pt-3.5 pb-2.5 flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[16px] font-semibold tracking-[-0.01em] text-slate-900 leading-tight">
              {citizenDisplayName}
            </h3>
            <span className="font-mono text-[11px] font-semibold text-slate-700 bg-slate-100 border border-slate-200/80 px-2 py-0.5 rounded">
              {ticket.grievance_id}
            </span>
            {(ticket.open_info_requests_count || 0) > 0 && (
              <span className="px-2 py-0.5 rounded border border-amber-200 bg-amber-50 text-amber-800 text-[11px] font-medium">
                Awaiting citizen
              </span>
            )}
            {ticket.latest_citizen_update_summary && (
              <span
                title={ticket.latest_citizen_update_summary}
                className="px-2 py-0.5 rounded border border-blue-200 bg-blue-50 text-blue-800 text-[11px] font-medium"
              >
                Citizen updated
              </span>
            )}
            {ticket.ai_auto_closed && (
              <span className="px-2 py-0.5 rounded border border-teal-200 bg-teal-50 text-teal-800 text-[11px] font-medium">
                AI-closed
              </span>
            )}
          </div>
          {metaParts.length > 0 && (
            <p className="mt-1 text-[12px] text-slate-600 leading-snug officer-tabular">
              {metaParts.map((part, idx) => (
                <React.Fragment key={`${part}-${idx}`}>
                  {idx > 0 && <span className="text-slate-300 mx-1.5">•</span>}
                  <span>{part}</span>
                </React.Fragment>
              ))}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 flex-shrink-0 pt-0.5">
          <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded border text-[11.5px] font-medium ${statusStyle.chip}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${statusStyle.dot}`} aria-hidden="true" />
            <span>{currentStatus}</span>
          </span>
          <span className={`px-2 py-0.5 rounded border text-[11px] font-semibold uppercase tracking-wide ${priorityStyle.chip}`}>
            {priorityUpper}
          </span>
        </div>
      </header>

      {/* SECTIONS 2 & 3: ORIGINAL COMPLAINT + ENGLISH TRANSLATION */}
      <div className="px-5 space-y-2">
        {/* SECTION 2: ORIGINAL COMPLAINT (Primary Visual Focus) */}
        <section className="bg-slate-50/90 border border-slate-200/80 border-l-[3px] border-l-blue-700 rounded-md px-4 py-3">
          <div className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-slate-500 flex items-center gap-1.5">
            <span>ORIGINAL COMPLAINT</span>
            <span className="text-slate-300">|</span>
            <span className="text-blue-800">{langLabel.toUpperCase()}</span>
          </div>
          <p
            className="mt-1.5 text-[15px] leading-[1.65] text-slate-950 font-normal whitespace-pre-wrap"
            style={{ fontFamily: "'Noto Sans Devanagari', 'Nirmala UI', 'Mangal', system-ui, -apple-system, sans-serif" }}
          >
            {originalSubmission}
          </p>
        </section>

        {/* SECTION 3: ENGLISH TRANSLATION */}
        {isEnglishOriginal ? (
          <section className="px-1 py-0.5 text-[11px] text-slate-500 flex items-center gap-1.5">
            <span className="font-semibold uppercase tracking-[0.06em] text-slate-500">ENGLISH TRANSLATION</span>
            <span className="text-slate-300">|</span>
            <span>Submitted in English — no translation needed</span>
          </section>
        ) : (
          <section className="bg-[#fafbfd] border border-slate-200/75 rounded-md px-4 py-2.5">
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-slate-500 flex items-center gap-1.5">
              <span>ENGLISH TRANSLATION</span>
              {hasValidTranslation && (
                <>
                  <span className="text-slate-300">|</span>
                  <span className="text-slate-500">AI-GENERATED</span>
                </>
              )}
            </div>
            {hasValidTranslation ? (
              <p className="mt-1 text-[13.5px] leading-[1.55] text-slate-800 whitespace-pre-wrap">
                {engText}
              </p>
            ) : (
              <p className="mt-1 text-xs italic text-slate-500">
                English translation unavailable.
              </p>
            )}
          </section>
        )}
      </div>

      {/* SECTION 4: ADMINISTRATIVE DETAILS (Balanced Two-Column Information Grid) */}
      <section className="px-5 pt-3 pb-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2">
          <div>
            <div className="text-[10.5px] font-medium uppercase tracking-[0.05em] text-slate-400">
              Complaint Category
            </div>
            <div className="mt-0.5 text-[13px] font-medium text-slate-900">
              {ticket.category || 'General'}{ticket.subcategory ? ` (${ticket.subcategory})` : ''}
            </div>
          </div>

          <div>
            <div className="text-[10.5px] font-medium uppercase tracking-[0.05em] text-slate-400">
              Responsible Department
            </div>
            <div className="mt-0.5 text-[13px] font-medium text-slate-900">
              {deptName}
            </div>
          </div>

          <div className="sm:col-span-2">
            <div className="text-[10.5px] font-medium uppercase tracking-[0.05em] text-slate-400">
              Incident Location
            </div>
            <div className="mt-0.5 text-[13px] font-medium text-slate-900">
              {locationDisplay}
            </div>
          </div>

          <div>
            <div className="text-[10.5px] font-medium uppercase tracking-[0.05em] text-slate-400">
              Current Status
            </div>
            <div className={`mt-0.5 text-[13px] font-medium ${statusStyle.text}`}>
              {currentStatus}
            </div>
          </div>

          <div>
            <div className="text-[10.5px] font-medium uppercase tracking-[0.05em] text-slate-400">
              Priority
            </div>
            <div className={`mt-0.5 text-[13px] font-semibold ${priorityStyle.text}`}>
              {priorityUpper}
            </div>
          </div>

          <div>
            <div className="text-[10.5px] font-medium uppercase tracking-[0.05em] text-slate-400">
              SLA Deadline
            </div>
            <div className="mt-0.5 text-[13px] font-medium text-slate-900 officer-tabular">
              {slaDeadlineText}
            </div>
          </div>

          <div>
            <div className="text-[10.5px] font-medium uppercase tracking-[0.05em] text-slate-400">
              SLA Risk
            </div>
            <div className={`mt-0.5 text-[13px] font-semibold officer-tabular ${slaRiskTone}`}>
              {slaRiskText}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 5: ADDITIONAL INFORMATION */}
      <section className="px-5 py-2 border-t border-slate-100" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={() => setShowAdditional(prev => !prev)}
          aria-expanded={showAdditional}
          className="w-full flex items-center justify-between py-0.5 text-left text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
        >
          <span>Additional Information</span>
          <ChevronDown
            size={14}
            className={`text-slate-400 transition-transform duration-150 ${showAdditional ? 'rotate-180' : ''}`}
          />
        </button>

        {showAdditional && (
          <div className="mt-2.5 pt-2.5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2.5 text-xs">
            <div>
              <div className="text-[10.5px] font-medium uppercase tracking-[0.05em] text-slate-400">
                AI Classification
              </div>
              <div className="mt-0.5 text-slate-800">
                {ticket.category || 'Unclassified'}
                {ticket.subcategory ? ` / ${ticket.subcategory}` : ''}
                {ticket.policy_gate_status ? ` · ${ticket.policy_gate_status}` : ''}
                {isSensitive ? ' (Human Review Required)' : ''}
                {ticket.policy_gate_reason ? ` — ${ticket.policy_gate_reason}` : ''}
              </div>
            </div>

            <div>
              <div className="text-[10.5px] font-medium uppercase tracking-[0.05em] text-slate-400">
                AI Confidence
              </div>
              <div className="mt-0.5 text-slate-800 officer-tabular">
                {ticket.ai_confidence !== null && ticket.ai_confidence !== undefined
                  ? `${Math.round(Number(ticket.ai_confidence) * 100)}%`
                  : 'Not recorded'}
                {` · Repeat Urgency ${repeatStars}/5`}
              </div>
            </div>

            <div className="sm:col-span-2">
              <div className="text-[10.5px] font-medium uppercase tracking-[0.05em] text-slate-400">
                SLA Pre-Mortem Advisory
              </div>
              <div className="mt-0.5 text-slate-800 leading-relaxed">
                {ticket.sla_premortem_explanation
                  || (ticket.sla_alert_tier
                    ? `[ESTIMATE] Risk tier ${ticket.sla_alert_tier} (${ticket.sla_fallback_level || 'L3_category'}). Review with ${deptName}.`
                    : 'No elevated SLA pre-mortem advisory.')}
              </div>
            </div>

            <div>
              <div className="text-[10.5px] font-medium uppercase tracking-[0.05em] text-slate-400">
                Historical Breach Information
              </div>
              <div className="mt-0.5 text-slate-800 officer-tabular">
                {ticket.sla_sample_size !== null && ticket.sla_sample_size !== undefined
                  ? `${ticket.sla_breach_count ?? 0} breaches across ${ticket.sla_sample_size} comparable cases (${ticket.sla_fallback_level || 'cohort model'})`
                  : 'No historical breach sample recorded.'}
              </div>
            </div>

            <div>
              <div className="text-[10.5px] font-medium uppercase tracking-[0.05em] text-slate-400">
                Incident Group ID
              </div>
              <div className="mt-0.5 font-mono text-slate-800">
                {ticket.incident_group_id || 'Not assigned'}
              </div>
            </div>

            <div className="sm:col-span-2">
              <div className="text-[10.5px] font-medium uppercase tracking-[0.05em] text-slate-400">
                Similar Complaint Information
              </div>
              <div className="mt-0.5 text-slate-800">
                {isDuplicate && !isInGroup ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span>Suggested match: <span className="font-mono font-medium">{ticket.suggested_incident_id}</span></span>
                    {onConfirmGroup && (
                      <button
                        type="button"
                        onClick={() => onConfirmGroup(ticket)}
                        className="text-blue-700 hover:underline font-semibold cursor-pointer"
                      >
                        Confirm Group
                      </button>
                    )}
                  </div>
                ) : isInGroup ? (
                  <span>Linked to consolidated incident group <span className="font-mono">{ticket.incident_group_id}</span>.</span>
                ) : retrievedCases.length > 0 ? (
                  <span>Referenced precedent cases: <span className="font-mono">{retrievedCases.join(', ')}</span></span>
                ) : (
                  <span className="text-slate-500">No similar complaint link detected.</span>
                )}
              </div>
            </div>

            <div className="sm:col-span-2">
              <div className="text-[10.5px] font-medium uppercase tracking-[0.05em] text-slate-400">
                AI Recommendations
              </div>
              <div className="mt-0.5 text-slate-800 leading-relaxed">
                {ticket.ai_summary || 'No separate AI recommendation summary recorded.'}
              </div>
            </div>

            {ticket.dispute_count > 0 && (
              <div className="sm:col-span-2">
                <div className="text-[10.5px] font-medium uppercase tracking-[0.05em] text-rose-700">
                  Dispute Notice
                </div>
                <div className="mt-0.5 text-rose-800">
                  Reopened {ticket.dispute_count} time(s){ticket.dispute_reason ? `: "${ticket.dispute_reason}"` : ''}
                </div>
              </div>
            )}

            {ticket.latest_citizen_update_summary && (
              <div className="sm:col-span-2">
                <div className="text-[10.5px] font-medium uppercase tracking-[0.05em] text-blue-700">
                  Latest Citizen Activity {ticket.latest_citizen_update_at ? `· ${ticket.latest_citizen_update_at}` : ''}
                </div>
                <div className="mt-0.5 text-slate-800 leading-relaxed">
                  {ticket.latest_citizen_update_summary}
                </div>
              </div>
            )}

            {(ticket.spam_flagged || ticket.status === 'Flagged - Spam Review') && ticket.spam_reason && (
              <div className="sm:col-span-2">
                <div className="text-[10.5px] font-medium uppercase tracking-[0.05em] text-amber-700">
                  Spam Review Reason
                </div>
                <div className="mt-0.5 text-amber-900">{ticket.spam_reason}</div>
              </div>
            )}

            {!isProtected && (ticket.photo_url || (ticket.gps_latitude && ticket.gps_longitude)) && (
              <div className="sm:col-span-2">
                <div className="text-[10.5px] font-medium uppercase tracking-[0.05em] text-slate-400">
                  Submitted Evidence
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-4">
                  {ticket.photo_url && onViewPhoto && (
                    <button
                      type="button"
                      onClick={() => onViewPhoto(ticket.photo_url)}
                      className="text-blue-700 hover:underline font-medium cursor-pointer"
                    >
                      View Evidence Photo
                    </button>
                  )}
                  {ticket.gps_latitude && ticket.gps_longitude && onViewLocation && (
                    <button
                      type="button"
                      onClick={() => onViewLocation(ticket)}
                      className="text-blue-700 hover:underline font-medium cursor-pointer"
                    >
                      View Map Coordinates ({Number(ticket.gps_latitude).toFixed(4)}, {Number(ticket.gps_longitude).toFixed(4)})
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* SECTION 6: OFFICER ACTIONS */}
      <footer
        className="px-4 sm:px-5 py-2.5 bg-slate-50/75 border-t border-slate-200/80 flex flex-wrap items-center gap-2"
        onClick={(e) => e.stopPropagation()}
      >
        <SlaDaysBadge ticket={ticket} />
        <div className="flex flex-wrap items-center gap-2 ml-auto">
          {onSelectTicket && (
            <button
              type="button"
              onClick={() => onSelectTicket(ticket)}
              className="min-h-[44px] px-3.5 py-2 text-xs font-semibold bg-blue-700 hover:bg-blue-800 text-white rounded-lg transition-colors cursor-pointer"
            >
              View Details
            </button>
          )}
          {onResolve && !isTicketResolved(ticket) && (
            <button
              type="button"
              onClick={() => onResolve(ticket)}
              className="min-h-[44px] px-3.5 py-2 text-xs font-medium bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded-lg transition-colors cursor-pointer"
            >
              Resolve
            </button>
          )}
          {onReassign && (
            <button
              type="button"
              onClick={() => onReassign(ticket)}
              className="min-h-[44px] px-3.5 py-2 text-xs font-medium bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded-lg transition-colors cursor-pointer"
            >
              Reassign
            </button>
          )}
          {onAudit && (
            <button
              type="button"
              onClick={() => onAudit(ticket.grievance_id)}
              className="min-h-[44px] px-3.5 py-2 text-xs font-medium bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg transition-colors cursor-pointer"
            >
              Audit Trail
            </button>
          )}
          {isDuplicate && !isInGroup && onConfirmGroup && (
            <button
              type="button"
              onClick={() => onConfirmGroup(ticket)}
              className="min-h-[44px] px-3.5 py-2 text-xs font-medium bg-white hover:bg-blue-50 text-blue-700 border border-blue-300 rounded-lg transition-colors cursor-pointer"
            >
              Confirm Group
            </button>
          )}
        </div>
      </footer>
    </article>
  );
}

// ── Main Officer Portal Workbench ────────────────────────────────────────────
export default function OfficerDashboard({ departments = [], currentUser, liveCount = 0, onLogout }) {
  const { lang, setLang, t, notify, confirmAction } = useUi();
  const [tickets, setTickets]                 = useState([]);
  const [clustersPreview, setClustersPreview] = useState([]);
  const [loading, setLoading]                 = useState(true);
  const [loadError, setLoadError]             = useState(null);
  const [searchQuery, setSearchQuery]         = useState('');
  const [queueTab, setQueueTab]               = useState('all'); // all | needs_action | due_soon | in_progress | resolved
  const [statusFilter, setStatusFilter]       = useState('');
  const [policyFilter, setPolicyFilter]       = useState('');
  const [priorityFilter, setPriorityFilter]   = useState('');
  const [categoryFilter, setCategoryFilter]   = useState('');
  const [locationFilter, setLocationFilter]   = useState('');
  const [timeFilter, setTimeFilter]           = useState('ALL');
  const [sortBy, setSortBy]                   = useState('sla_first');
  const [desktopViewMode, setDesktopViewMode] = useState('table'); // table | cards
  const [viewTab, setViewTab]                 = useState('overview'); // overview | all | similar | map | actions | performance | backtest | reports
  const [selectedClusterInit, setSelectedClusterInit] = useState(null);
  const [mobileNavOpen, setMobileNavOpen]     = useState(false);

  const [photoModalUrl, setPhotoModalUrl]               = useState(null);
  const [selectedTicketDetail, setSelectedTicketDetail] = useState(null);
  const [detailTargetId, setDetailTargetId]             = useState(null);
  const [detailLoading, setDetailLoading]               = useState(false);
  const [detailError, setDetailError]                   = useState(null);

  // Audit Drawer
  const [showAuditDrawer, setShowAuditDrawer]   = useState(false);
  const [auditLogs, setAuditLogs]               = useState([]);
  const [auditLoading, setAuditLoading]         = useState(false);
  const [auditGrievanceId, setAuditGrievanceId]   = useState('');

  // Modals
  const [reassignModal, setReassignModal]       = useState(null);
  const [targetDept, setTargetDept]             = useState('');
  const [officerNotes, setOfficerNotes]         = useState('');
  const [reassignSubmitting, setReassignSubmitting] = useState(false);
  const [resolveModal, setResolveModal]         = useState(null);
  const [resolutionText, setResolutionText]     = useState('');
  const [resolvePhotoName, setResolvePhotoName] = useState('');
  const [resolveSubmitting, setResolveSubmitting] = useState(false);
  const [downloadingReport, setDownloadingReport] = useState(false);
  const [selectedLocationTicket, setSelectedLocationTicket] = useState(null);
  const [showOfficerDossier, setShowOfficerDossier]         = useState(false);
  const [officerNotifs, setOfficerNotifs]                   = useState([]);
  const [showNotifPopover, setShowNotifPopover]             = useState(false);

  const loadOfficerNotifications = async () => {
    try {
      const res = await fetchNotifications();
      setOfficerNotifs(Array.isArray(res?.notifications) ? res.notifications : []);
    } catch {
      // Non-fatal notification poll failure
    }
  };

  useEffect(() => {
    loadOfficerNotifications();
    const timer = setInterval(loadOfficerNotifications, 15000);
    return () => clearInterval(timer);
  }, [currentUser?.user_id, currentUser?.department_id]);

  const openTicketDetail = async (ticketOrId) => {
    const gid = typeof ticketOrId === 'string' ? ticketOrId : ticketOrId?.grievance_id;
    if (!gid) {
      setDetailError('Missing grievance ID for detail view.');
      setSelectedTicketDetail(null);
      setDetailTargetId('__error__');
      return;
    }
    setDetailTargetId(gid);
    setDetailError(null);
    setDetailLoading(true);
    if (typeof ticketOrId === 'object' && ticketOrId !== null) {
      setSelectedTicketDetail(ticketOrId);
    } else {
      setSelectedTicketDetail(null);
    }
    try {
      const fresh = await fetchGrievanceById(gid);
      setSelectedTicketDetail(fresh);
    } catch (err) {
      setDetailError(err?.message || `Failed to load details for ${gid}.`);
    } finally {
      setDetailLoading(false);
    }
  };

  const closeTicketDetail = () => {
    setSelectedTicketDetail(null);
    setDetailTargetId(null);
    setDetailError(null);
    setDetailLoading(false);
  };

  const handleDownloadReport = async () => {
    setDownloadingReport(true);
    try {
      await downloadWeeklyReport('Nanded District');
      notify({ type: 'success', message: 'Weekly PDF report generated and downloaded.' });
    } catch (err) {
      notify({ type: 'error', message: 'Failed to generate PDF report: ' + (err.message || 'Please check backend is running.') });
    } finally {
      setDownloadingReport(false);
    }
  };

  const loadTickets = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const params = {};
      if (statusFilter) params.status = statusFilter;
      if (policyFilter) params.policy_status = policyFilter;
      if (locationFilter) params.location = locationFilter;
      const [data, clusterRes] = await Promise.all([
        fetchLiveGrievances(params),
        fetchClusterReport(2).catch(() => ({ clusters: [] })),
      ]);
      loadOfficerNotifications();
      const list = Array.isArray(data) ? data : [];
      setTickets(list);
      setClustersPreview(Array.isArray(clusterRes?.clusters) ? clusterRes.clusters : []);
      if (selectedTicketDetail) {
        const refreshed = list.find(t => t.grievance_id === selectedTicketDetail.grievance_id);
        if (refreshed) setSelectedTicketDetail(refreshed);
      }
    } catch (err) {
      console.warn('loadTickets error:', err);
      setLoadError(err?.message || 'Unable to load complaints queue.');
      setTickets([]);
    } finally {
      setLoading(false);
    }
  };

  const loadAuditLogs = async (gid = '') => {
    setAuditLoading(true);
    try {
      const logs = await fetchAuditLogs(gid ? { grievance_id: gid } : {});
      setAuditLogs(Array.isArray(logs) ? logs : []);
    } catch (err) {
      console.warn('loadAuditLogs error:', err);
      setAuditLogs([]);
    } finally {
      setAuditLoading(false);
    }
  };

  useEffect(() => {
    loadTickets();
  }, [statusFilter, policyFilter, locationFilter]);

  useEffect(() => {
    if (viewTab === 'reports' && auditLogs.length === 0) {
      loadAuditLogs('');
    }
  }, [viewTab]);

  const handleConfirmGroup = async (ticket) => {
    const target = ticket.suggested_incident_id || `INC-${ticket.grievance_id}`;
    const res = await confirmAction({
      title: `Confirm Duplicate Group · ${target}`,
      message: `Link complaint ${ticket.grievance_id} into incident cluster ${target} without merging citizen ownership?`,
      confirmLabel: 'Confirm Group',
      tone: 'primary',
    });
    if (!res?.confirmed) return;
    try {
      await confirmIncidentGroup(ticket.grievance_id, { incident_group_id: target });
      notify({ type: 'success', message: `Incident group ${target} confirmed.` });
      if (selectedTicketDetail?.grievance_id === ticket.grievance_id) {
        openTicketDetail(ticket.grievance_id);
      }
      loadTickets();
    } catch (err) {
      notify({ type: 'error', message: err?.message || 'Failed to confirm group.' });
    }
  };

  const handleAssignSubmit = async () => {
    if (!reassignModal || !targetDept || reassignSubmitting) return;
    if (!officerNotes.trim()) {
      notify({ type: 'warning', message: 'Please enter a reassignment reason / transfer note.' });
      return;
    }
    setReassignSubmitting(true);
    try {
      await assignGrievance(reassignModal.grievance_id, { department_id: targetDept, officer_notes: officerNotes.trim() });
      const gid = reassignModal.grievance_id;
      if (selectedTicketDetail && selectedTicketDetail.grievance_id === gid) {
        if (currentUser?.role === 'officer' && currentUser?.department_id && targetDept !== currentUser.department_id) {
          setSelectedTicketDetail(null);
          setDetailTargetId(null);
        } else {
          openTicketDetail(gid);
        }
      }
      notify({ type: 'success', message: `Ticket ${gid} reassigned successfully.` });
      setReassignModal(null); setTargetDept(''); setOfficerNotes('');
      loadTickets();
    } catch (err) {
      notify({ type: 'error', message: err.message || 'Failed to reassign.' });
    } finally {
      setReassignSubmitting(false);
    }
  };

  const handleResolveSubmit = async () => {
    if (!resolveModal || !resolutionText.trim() || resolveSubmitting) return;
    setResolveSubmitting(true);
    try {
      const finalResolutionText = resolvePhotoName
        ? `${resolutionText.trim()} [Verification photo attached: ${resolvePhotoName}]`
        : resolutionText.trim();
      const updated = await updateGrievanceStatus(resolveModal.grievance_id, {
        status: 'Resolved', actor: 'HUMAN_OFFICER', resolution_text: finalResolutionText
      });
      if (selectedTicketDetail && selectedTicketDetail.grievance_id === resolveModal.grievance_id) {
        setSelectedTicketDetail(updated);
      }
      notify({ type: 'success', message: `Resolution proposed for ${resolveModal.grievance_id}. Citizen notified to confirm.` });
      setResolveModal(null); setResolutionText(''); setResolvePhotoName('');
      loadTickets();
    } catch (err) {
      notify({ type: 'error', message: err.message || 'Failed to resolve.' });
    } finally {
      setResolveSubmitting(false);
    }
  };

  const handleQuickStatusChange = async (ticket, newStatus) => {
    const res = await confirmAction({
      title: `Update Status · ${ticket.grievance_id}`,
      message: `Change ticket status to "${newStatus}" and notify the citizen?`,
      confirmLabel: `Mark ${newStatus}`,
      tone: 'primary',
    });
    if (!res?.confirmed) return;
    try {
      const updated = await updateGrievanceStatus(ticket.grievance_id, {
        status: newStatus,
        actor: 'HUMAN_OFFICER',
      });
      if (selectedTicketDetail && selectedTicketDetail.grievance_id === ticket.grievance_id) {
        setSelectedTicketDetail(updated);
      }
      notify({ type: 'success', message: `${ticket.grievance_id} marked ${newStatus}.` });
      loadTickets();
    } catch (err) {
      notify({ type: 'error', message: err.message || 'Failed to update status.' });
    }
  };

  const handleReleaseSpam = async (ticket) => {
    const res = await confirmAction({
      title: `Release Spam Flag · ${ticket.grievance_id}`,
      message: 'Approve this ticket as a valid civic grievance and move it into the active department queue?',
      confirmLabel: 'Release Spam Flag',
      tone: 'success',
    });
    if (!res?.confirmed) return;
    try {
      const updated = await releaseFlaggedGrievance(ticket.grievance_id);
      if (selectedTicketDetail && selectedTicketDetail.grievance_id === ticket.grievance_id) {
        setSelectedTicketDetail(updated);
      }
      notify({ type: 'success', message: `${ticket.grievance_id} released from spam hold.` });
      loadTickets();
    } catch (err) {
      notify({ type: 'error', message: err.message || 'Failed to release ticket from spam review.' });
    }
  };

  const handleRejectSpam = async (ticket) => {
    const res = await confirmAction({
      title: `Reject as Spam · ${ticket.grievance_id}`,
      message: 'Confirm human review rejection for this flagged submission. The rejection reason will be recorded in the audit log.',
      confirmLabel: 'Reject Spam',
      tone: 'danger',
      requireReason: true,
      reasonLabel: 'Reason for spam rejection',
      reasonPlaceholder: 'e.g., Repeated gibberish/test entry with no civic issue...',
    });
    if (!res?.confirmed) return;
    try {
      const updated = await updateGrievanceStatus(ticket.grievance_id, {
        status: 'Rejected - Spam',
        actor: 'HUMAN_OFFICER',
        resolution_text: res.reason,
      });
      if (selectedTicketDetail && selectedTicketDetail.grievance_id === ticket.grievance_id) {
        setSelectedTicketDetail(updated);
      }
      notify({ type: 'success', message: `${ticket.grievance_id} rejected after human spam review.` });
      loadTickets();
    } catch (err) {
      notify({ type: 'error', message: err.message || 'Failed to reject spam ticket.' });
    }
  };

  const rawTickets = Array.isArray(tickets) ? tickets : [];
  const safeTickets = useMemo(() => {
    if (currentUser?.role === 'officer' && currentUser?.department_id) {
      return rawTickets.filter(t => t?.department_id === currentUser.department_id);
    }
    return rawTickets;
  }, [rawTickets, currentUser]);

  const queueCounts = useMemo(() => {
    let needs_action = 0;
    let due_soon = 0;
    let in_progress = 0;
    let resolved = 0;
    for (const t of safeTickets) {
      if (!t) continue;
      if (isTicketResolved(t)) {
        resolved += 1;
        continue;
      }
      if (
        t.policy_gate_status === 'HUMAN_REVIEW_REQUIRED' ||
        t.status === 'Flagged - Spam Review' ||
        t.spam_flagged ||
        t.status === 'Reopened - Dispute Under Review' ||
        (t.dispute_count || 0) > 0 ||
        t.sensitive ||
        t.identity_hiding
      ) {
        needs_action += 1;
      }
      const sla = getSlaDaysLeftInfo(t);
      if (t.is_overdue || t.sla_alert_tier === 'RED' || t.sla_alert_tier === 'ORANGE' || t.sla_breach_risk || sla.daysLeft <= 3) {
        due_soon += 1;
      }
      if (t.status !== 'Flagged - Spam Review') {
        in_progress += 1;
      }
    }
    return {
      all: safeTickets.length,
      needs_action,
      due_soon,
      in_progress,
      resolved,
    };
  }, [safeTickets]);

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const now = new Date().getTime();
    const PRIORITY_RANK = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };

    const matches = safeTickets.filter(t => {
      if (!t) return false;
      if (priorityFilter && (t.priority || '').toUpperCase() !== priorityFilter) return false;
      if (categoryFilter && t.category !== categoryFilter) return false;

      if (queueTab === 'needs_action') {
        const isActionNeeded = !isTicketResolved(t) && (
          t.policy_gate_status === 'HUMAN_REVIEW_REQUIRED' ||
          t.status === 'Flagged - Spam Review' ||
          t.spam_flagged ||
          t.status === 'Reopened - Dispute Under Review' ||
          (t.dispute_count || 0) > 0 ||
          t.sensitive ||
          t.identity_hiding
        );
        if (!isActionNeeded) return false;
      } else if (queueTab === 'due_soon') {
        const sla = getSlaDaysLeftInfo(t);
        const isDueSoon = !isTicketResolved(t) && (
          t.is_overdue || t.sla_alert_tier === 'RED' || t.sla_alert_tier === 'ORANGE' || t.sla_breach_risk || sla.daysLeft <= 3
        );
        if (!isDueSoon) return false;
      } else if (queueTab === 'in_progress') {
        if (isTicketResolved(t) || t.status === 'Flagged - Spam Review') return false;
      } else if (queueTab === 'resolved') {
        if (!isTicketResolved(t)) return false;
      }

      if (timeFilter !== 'ALL' && t.submission_date) {
        const parsed = new Date(String(t.submission_date).replace(' ', 'T')).getTime();
        if (!isNaN(parsed)) {
          const diffHours = (now - parsed) / (1000 * 60 * 60);
          if (timeFilter === 'TODAY' && diffHours > 24) return false;
          if (timeFilter === 'WEEK' && diffHours > 24 * 7) return false;
          if (timeFilter === 'MONTH' && diffHours > 24 * 30) return false;
        }
      }

      if (q) {
        const hay = [
          t.grievance_id,
          t.citizen_name,
          t.complaint_text,
          t.original_text,
          t.category,
          t.broad_location_taluka,
          t.broad_location_locality,
          t.incident_group_id,
        ].filter(Boolean).join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });

    return [...matches].sort((a, b) => {
      if (sortBy === 'priority_desc') {
        const pa = PRIORITY_RANK[(a.priority || 'MEDIUM').toUpperCase()] ?? 2;
        const pb = PRIORITY_RANK[(b.priority || 'MEDIUM').toUpperCase()] ?? 2;
        if (pa !== pb) return pa - pb;
      } else if (sortBy === 'newest') {
        return String(b.submission_date || '').localeCompare(String(a.submission_date || ''));
      } else if (sortBy === 'oldest') {
        return String(a.submission_date || '').localeCompare(String(b.submission_date || ''));
      }
      // Default: SLA first (overdue -> RED -> ORANGE -> fewest days left -> priority -> newest)
      const sa = getSlaDaysLeftInfo(a);
      const sb = getSlaDaysLeftInfo(b);
      if (sa.severityRank !== sb.severityRank) return sa.severityRank - sb.severityRank;
      if (sa.daysLeft !== sb.daysLeft) return sa.daysLeft - sb.daysLeft;
      const pa = PRIORITY_RANK[(a.priority || 'MEDIUM').toUpperCase()] ?? 2;
      const pb = PRIORITY_RANK[(b.priority || 'MEDIUM').toUpperCase()] ?? 2;
      if (pa !== pb) return pa - pb;
      return String(b.submission_date || '').localeCompare(String(a.submission_date || ''));
    });
  }, [safeTickets, searchQuery, priorityFilter, categoryFilter, queueTab, timeFilter, sortBy]);

  const availableLocations = useMemo(() => {
    const fromTickets = safeTickets.flatMap(t => [t?.district, t?.broad_location_taluka]).filter(Boolean);
    const defaults = ['Nanded', 'Mukhed', 'Degloor', 'Kandhar', 'Biloli', 'Bhokar', 'Loha', 'Kinwat', 'Mudkhed', 'Hadgaon', 'Ardhapur'];
    return Array.from(new Set([...defaults, ...fromTickets]));
  }, [safeTickets]);

  const availableCategories = useMemo(() => {
    return Array.from(new Set(safeTickets.map(t => t?.category).filter(Boolean))).sort();
  }, [safeTickets]);

  const slaAlertNotifs = useMemo(() => {
    return safeTickets
      .filter(t => t && !isTicketResolved(t) && (t.is_overdue || t.sla_alert_tier === 'RED' || t.sla_alert_tier === 'ORANGE'))
      .slice(0, 8)
      .map(t => {
        const sla = getSlaDaysLeftInfo(t);
        return {
          id: `sla-${t.grievance_id}`,
          grievance_id: t.grievance_id,
          title: `SLA Warning (${sla.label}) · ${t.category || 'Grievance'}`,
          message: t.ai_summary || t.complaint_text || 'Approaching deadline — immediate officer attention needed.',
          timestamp: t.sla_due_date || t.submission_date,
          kind: 'sla',
        };
      });
  }, [safeTickets]);

  const combinedAlerts = useMemo(() => {
    return [
      ...officerNotifs.map(n => ({ ...n, kind: 'update' })),
      ...slaAlertNotifs,
    ];
  }, [officerNotifs, slaAlertNotifs]);

  // Metrics
  const total              = safeTickets.length;
  const humanReview        = safeTickets.filter(t => t?.policy_gate_status === 'HUMAN_REVIEW_REQUIRED').length;
  const breachRisk         = safeTickets.filter(t => t?.sla_breach_risk || t?.is_overdue || t?.sla_alert_tier === 'RED' || t?.sla_alert_tier === 'ORANGE').length;
  const resolvedCount      = safeTickets.filter(t => String(t?.status || '').toLowerCase().includes('resolved')).length;
  const pendingGroupsCount = new Set(safeTickets.map(t => t?.incident_group_id).filter(Boolean)).size;

  // Urgent queue for Overview triage
  const urgentTickets = useMemo(() => {
    return safeTickets
      .filter(t =>
        t &&
        t.status !== 'Resolved' &&
        (
          t.is_overdue ||
          t.sla_alert_tier === 'RED' ||
          t.sla_alert_tier === 'ORANGE' ||
          t.sla_breach_risk ||
          t.policy_gate_status === 'HUMAN_REVIEW_REQUIRED' ||
          t.priority === 'CRITICAL' ||
          t.dispute_count > 0
        )
      )
      .slice(0, 6);
  }, [safeTickets]);

  const officerDeptName = useMemo(() => {
    if (!currentUser?.department_id) return null;
    return departments.find(d => d.department_id === currentUser.department_id)?.department_name || currentUser.department_id;
  }, [departments, currentUser]);

  const navItems = [
    { id: 'overview',    label: 'Dashboard',           icon: LayoutDashboard },
    { id: 'all',         label: 'All Complaints',      icon: FileText,        badge: total },
    { id: 'similar',     label: 'Incident Clusters',   icon: Layers,          badge: pendingGroupsCount },
    { id: 'map',         label: 'GIS Hotspot Map',     icon: MapPin },
    { id: 'actions',     label: 'Action Center',       icon: Zap },
    { id: 'performance', label: 'Performance',         icon: Trophy },
    { id: 'backtest',    label: 'SLA Backtest Proof',  icon: Sparkles },
    { id: 'reports',     label: 'Reports & Audit',     icon: FileBarChart2 },
  ];

  const pageMeta = {
    overview:    { title: 'Officer Dashboard', sub: 'Situational awareness, urgent triage, and active incident monitoring' },
    all:         { title: 'All Complaints Queue', sub: 'Filter, inspect, assign, and resolve department grievances' },
    similar:     { title: 'Consolidated Incident Groups', sub: 'Multilingual duplicate clusters linked without erasing citizen records' },
    map:         { title: 'GIS Hotspot Map', sub: 'Geospatial distribution and high-density complaint zones across Nanded District' },
    actions:     { title: 'Autonomous Action Center', sub: 'Departmental webhook dispatches, notifications, and SLA escalation' },
    performance: { title: 'Performance Dashboard', sub: 'Departmental SLA rankings and Taluka × Category bottleneck matrix' },
    backtest:    { title: 'SLA Backtest Proof', sub: 'Zero-leakage Day-0 historical validation and risk-tier discrimination' },
    reports:     { title: 'Reports & Audit Log', sub: 'Weekly AI PDF reports and verifiable governance audit trail' },
  };

  const activeMeta = (selectedTicketDetail || detailTargetId || detailError || detailLoading)
    ? { title: `Case Dossier · ${selectedTicketDetail?.grievance_id || detailTargetId || ''}`, sub: 'Full complaint record, AI recommendation, RAG precedent & lifecycle timeline' }
    : (pageMeta[viewTab] || pageMeta.overview);

  const switchTab = (tabId) => {
    closeTicketDetail();
    if (tabId !== 'similar') setSelectedClusterInit(null);
    setViewTab(tabId);
    setMobileNavOpen(false);
  };

  return (
    <div className="officer-workbench min-h-screen bg-[#F4F6F9] text-slate-900 flex flex-col lg:flex-row">
      {/* ── Left Navigation Sidebar (Desktop) ── */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30">
        {/* Brand */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-slate-900 text-amber-400 flex items-center justify-center flex-shrink-0">
            <Landmark size={18} />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-sm text-slate-900 truncate">Civic Operations</div>
            <div className="text-[11px] text-slate-500 truncate">Nanded Officer Console</div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          <div className="px-2.5 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Operations Workspace
          </div>
          {navItems.map(item => {
            const active = viewTab === item.id && !(selectedTicketDetail || detailTargetId);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchTab(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-blue-50 text-blue-900 border border-blue-200/80'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <item.icon size={15} className={active ? 'text-blue-700' : 'text-slate-400'} />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.badge === 'number' && (
                  <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold officer-tabular ${
                    active ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-600'
                  }`}>
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer: Officer Session */}
        <div className="p-3 border-t border-slate-200 space-y-2 bg-slate-50/70">
          <button
            type="button"
            onClick={() => setShowOfficerDossier(true)}
            className="w-full text-left p-2.5 rounded-xl bg-white border border-slate-200 hover:border-blue-300 transition cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-900 truncate">{currentUser?.name || 'Duty Officer'}</span>
              <span className="px-1.5 py-0.2 text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded">
                {currentUser?.department_id || 'ALL'}
              </span>
            </div>
            <div className="text-[11px] text-slate-500 truncate mt-0.5">
              {officerDeptName || 'All Departments'}
            </div>
            <div className="text-[10px] font-semibold text-blue-700 mt-1 flex items-center gap-1">
              <ShieldCheck size={11} /> View Account Dossier
            </div>
          </button>

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 transition cursor-pointer"
            >
              <LogOut size={13} /> Sign Out
            </button>
          )}
        </div>
      </aside>

      {/* ── Mobile Sidebar Drawer ── */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setMobileNavOpen(false)} />
          <div className="relative w-72 max-w-[85vw] bg-white h-full shadow-xl flex flex-col z-10">
            <div className="px-4 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Landmark size={18} className="text-slate-900" />
                <span className="font-bold text-sm text-slate-900">Officer Console</span>
              </div>
              <button type="button" onClick={() => setMobileNavOpen(false)} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100">
                <X size={18} />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {navItems.map(item => {
                const active = viewTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => switchTab(item.id)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      active ? 'bg-blue-50 text-blue-900 border border-blue-200' : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <item.icon size={15} />
                      <span>{item.label}</span>
                    </span>
                    {typeof item.badge === 'number' && (
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold">{item.badge}</span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-slate-200 space-y-2">
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
                {[
                  { id: 'mr', label: 'मराठी' },
                  { id: 'hi', label: 'हिंदी' },
                  { id: 'en', label: 'EN' },
                ].map(item => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLang(item.id)}
                    className={`flex-1 min-h-[44px] rounded-md text-xs font-semibold transition cursor-pointer ${
                      lang === item.id ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:bg-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => { setMobileNavOpen(false); setShowOfficerDossier(true); }}
                className="w-full min-h-[44px] px-3 py-2 text-xs font-semibold bg-slate-100 rounded-lg text-slate-800 text-left cursor-pointer"
              >
                Officer Account Dossier
              </button>
              {onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  className="w-full min-h-[44px] px-3 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg cursor-pointer"
                >
                  {t('sign_out') || 'Sign Out'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Main Content Area ── */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Command Bar */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-xs border-b border-slate-200">
          <div className="px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="lg:hidden min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                aria-label="Open navigation"
              >
                <Menu size={18} />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">{activeMeta.title}</h1>
                  <span className="hidden md:inline-flex px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold">
                    Demo · Nanded District
                  </span>
                </div>
                <p className="text-xs text-slate-500 truncate hidden sm:block">{activeMeta.sub}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-shrink-0">
              <div className="hidden sm:inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5" role="group" aria-label="Language switcher">
                {[
                  { id: 'mr', label: 'MR' },
                  { id: 'hi', label: 'HI' },
                  { id: 'en', label: 'EN' },
                ].map(item => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLang(item.id)}
                    aria-pressed={lang === item.id}
                    className={`min-h-[40px] px-2.5 rounded-md text-xs font-bold transition cursor-pointer ${
                      lang === item.id ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setShowNotifPopover((v) => !v);
                    loadOfficerNotifications();
                  }}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg text-xs font-semibold transition cursor-pointer"
                  title="Alerts, SLA Warnings & Citizen Updates"
                  aria-label="Open alerts and notifications"
                >
                  <Bell size={14} className={combinedAlerts.length > 0 ? 'text-blue-700' : 'text-slate-500'} />
                  <span className="hidden md:inline">Alerts</span>
                  {combinedAlerts.length > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-blue-700 text-white text-[10px] font-bold leading-none officer-tabular">
                      {combinedAlerts.length}
                    </span>
                  )}
                </button>

                {showNotifPopover && (
                  <div className="absolute right-0 mt-2 w-80 max-w-[92vw] sm:w-96 bg-white border border-slate-200 rounded-xl shadow-lg z-40 overflow-hidden">
                    <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">SLA Warnings & Citizen Updates</span>
                      <button
                        type="button"
                        onClick={() => setShowNotifPopover(false)}
                        aria-label="Close notifications"
                        className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        <X size={14} />
                      </button>
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                      {combinedAlerts.length === 0 ? (
                        <div className="p-4 text-center text-xs text-slate-500">
                          No urgent SLA warnings or citizen updates right now.
                        </div>
                      ) : (
                        combinedAlerts.slice(0, 14).map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              setShowNotifPopover(false);
                              openTicketDetail(n.grievance_id);
                            }}
                            className={`w-full text-left px-3.5 py-2.5 hover:bg-blue-50/50 transition cursor-pointer block ${
                              n.kind === 'sla' ? 'bg-rose-50/30' : ''
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[11px] font-bold text-blue-800">{n.grievance_id}</span>
                              <span className="text-[10px] text-slate-400 officer-tabular">{n.timestamp}</span>
                            </div>
                            <p className="text-xs font-semibold text-slate-900 mt-0.5">{n.title}</p>
                            <p className="text-[11px] text-slate-600 mt-0.5 line-clamp-2">{n.message}</p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleDownloadReport}
                disabled={downloadingReport}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 text-white rounded-lg text-xs font-semibold transition cursor-pointer"
                title="Download Weekly PDF Report"
              >
                {downloadingReport ? <RefreshCw size={13} className="animate-spin" /> : <Download size={13} />}
                <span className="hidden sm:inline">{downloadingReport ? 'Generating...' : 'Weekly PDF'}</span>
              </button>

              <button
                type="button"
                onClick={loadTickets}
                aria-label="Refresh tickets"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg text-xs font-semibold transition cursor-pointer"
                title="Refresh Data"
              >
                <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
                <span className="hidden md:inline">Refresh</span>
              </button>

              <button
                type="button"
                aria-label="Officer Account Dossier"
                onClick={() => setShowOfficerDossier(true)}
                className="lg:hidden min-h-[44px] min-w-[44px] inline-flex items-center justify-center bg-slate-100 text-slate-800 rounded-lg text-xs font-semibold cursor-pointer"
              >
                <User size={14} />
              </button>

              {onLogout && (
                <button
                  type="button"
                  aria-label="Sign out"
                  onClick={onLogout}
                  className="hidden sm:inline-flex lg:hidden min-h-[44px] min-w-[44px] items-center justify-center px-3 py-2 bg-slate-900 text-white rounded-lg text-xs font-semibold cursor-pointer"
                >
                  <LogOut size={14} />
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace Body */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1380px] w-full mx-auto">
          {(selectedTicketDetail || detailTargetId || detailError || detailLoading) ? (
            <TicketReportCard
              ticket={selectedTicketDetail}
              departments={departments}
              detailLoading={detailLoading}
              detailError={detailError}
              onRetry={() => detailTargetId && detailTargetId !== '__error__' && openTicketDetail(selectedTicketDetail || detailTargetId)}
              onBack={() => { closeTicketDetail(); loadTickets(); }}
              onViewLocation={setSelectedLocationTicket}
              onResolve={setResolveModal}
              onReassign={setReassignModal}
              onAudit={(gid) => { setAuditGrievanceId(gid); loadAuditLogs(gid); setShowAuditDrawer(true); }}
              onConfirmGroup={handleConfirmGroup}
              onStatusChange={handleQuickStatusChange}
              onReleaseSpam={handleReleaseSpam}
              onRejectSpam={handleRejectSpam}
              onAddNote={() => loadTickets()}
            />
          ) : viewTab === 'overview' ? (
            <div className="space-y-6">
              {/* Officer Jurisdiction Strip */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 flex items-center justify-center flex-shrink-0">
                    <ShieldCheck size={20} />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-slate-500">
                      Active Officer · <span className="font-mono text-slate-700">@{currentUser?.username || 'officer'}</span>
                    </div>
                    <div className="text-sm font-bold text-slate-900">
                      {currentUser?.name || 'Duty Officer'} — {officerDeptName ? `${officerDeptName} (${currentUser.department_id})` : 'All Departments'}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setShowOfficerDossier(true)}
                    className="px-3 py-1.5 text-xs font-semibold bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-lg cursor-pointer"
                  >
                    Account Dossier
                  </button>
                  <button
                    type="button"
                    onClick={() => switchTab('all')}
                    className="px-3 py-1.5 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-lg cursor-pointer inline-flex items-center gap-1"
                  >
                    Open Full Queue <ArrowUpRight size={13} />
                  </button>
                </div>
              </div>

              {/* 4 KPI Summary Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <button
                  type="button"
                  onClick={() => { setQueueTab('all'); setPolicyFilter(''); setStatusFilter(''); setPriorityFilter(''); switchTab('all'); }}
                  className="min-h-[44px] bg-white rounded-xl border border-slate-200 hover:border-blue-300 p-4 text-left transition cursor-pointer shadow-2xs"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                    <span>Total Complaints</span>
                    <FileText size={15} className="text-blue-700" />
                  </div>
                  <div className="text-2xl font-extrabold text-slate-900 mt-2 officer-tabular">{total}</div>
                  <div className="text-[11px] text-slate-500 mt-1">{resolvedCount} resolved / awaiting confirmation</div>
                </button>

                <button
                  type="button"
                  onClick={() => { setQueueTab('needs_action'); setPolicyFilter(''); switchTab('all'); }}
                  className="min-h-[44px] bg-white rounded-xl border border-slate-200 hover:border-amber-300 p-4 text-left transition cursor-pointer shadow-2xs"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                    <span>Needs Action Queue</span>
                    <ShieldAlert size={15} className="text-amber-600" />
                  </div>
                  <div className="text-2xl font-extrabold text-amber-700 mt-2 officer-tabular">{queueCounts.needs_action}</div>
                  <div className="text-[11px] text-slate-500 mt-1">{humanReview} policy-gated, spam, or reopened</div>
                </button>

                <button
                  type="button"
                  onClick={() => { setQueueTab('due_soon'); setPolicyFilter(''); switchTab('all'); }}
                  className="min-h-[44px] bg-white rounded-xl border border-slate-200 hover:border-rose-300 p-4 text-left transition cursor-pointer shadow-2xs"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                    <span>Due Soon / Overdue</span>
                    <AlertTriangle size={15} className="text-rose-600" />
                  </div>
                  <div className="text-2xl font-extrabold text-rose-700 mt-2 officer-tabular">{queueCounts.due_soon}</div>
                  <div className="text-[11px] text-slate-500 mt-1">{breachRisk} overdue, RED, or ORANGE alerts</div>
                </button>

                <button
                  type="button"
                  onClick={() => switchTab('similar')}
                  className="min-h-[44px] bg-white rounded-xl border border-slate-200 hover:border-blue-300 p-4 text-left transition cursor-pointer shadow-2xs"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                    <span>Incident Clusters</span>
                    <Layers size={15} className="text-blue-700" />
                  </div>
                  <div className="text-2xl font-extrabold text-slate-900 mt-2 officer-tabular">{pendingGroupsCount}</div>
                  <div className="text-[11px] text-slate-500 mt-1">Grouped duplicate civic reports</div>
                </button>
              </div>

              {/* Overview Split: Urgent Triage + Incident Clusters */}
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                {/* Left 2 cols: Immediate Attention Queue */}
                <div className="xl:col-span-2 bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <AlertTriangle size={15} className="text-rose-600" />
                        <span>Priority & Deadline Attention</span>
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Open grievances flagged for SLA risk, mandatory officer review, critical severity, or dispute.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => switchTab('all')}
                      className="text-xs font-semibold text-blue-700 hover:text-blue-900 cursor-pointer flex-shrink-0"
                    >
                      View all ({total}) →
                    </button>
                  </div>

                  {loading ? (
                    <div className="p-10 text-center text-xs text-slate-500">
                      <RefreshCw size={16} className="animate-spin inline mr-2 text-blue-700" /> Loading priority queue...
                    </div>
                  ) : urgentTickets.length === 0 ? (
                    <div className="p-10 text-center text-xs text-slate-500">
                      <CheckCircle2 size={24} className="text-emerald-600 mx-auto mb-2" />
                      <p className="font-semibold text-slate-700">No urgent SLA or human-review items pending.</p>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {urgentTickets.map(t => {
                        const isProt = Boolean(t.sensitive || t.identity_hiding);
                        return (
                          <div
                            key={t.grievance_id}
                            onClick={() => openTicketDetail(t)}
                            className="px-5 py-3.5 hover:bg-slate-50 transition cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-mono text-xs font-bold text-blue-800">{t.grievance_id}</span>
                                <span className="text-xs font-bold text-slate-900">
                                  {isProt ? '[ANONYMOUS_CITIZEN]' : (t.citizen_name || 'Citizen')}
                                </span>
                                <PriorityBadge priority={t.priority} />
                                <StatusBadge status={t.status} />
                              </div>
                              <p className="text-xs text-slate-600 truncate max-w-2xl">
                                {t.ai_summary || t.complaint_text}
                              </p>
                              <div className="text-[11px] text-slate-400 flex items-center gap-2 officer-tabular">
                                <span>{t.broad_location_taluka || 'Nanded'}</span>
                                <span>·</span>
                                <span>Due: {t.sla_due_date || 'Standard SLA'}</span>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                              <button
                                type="button"
                                onClick={() => openTicketDetail(t)}
                                className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold cursor-pointer"
                              >
                                Inspect
                              </button>
                              <button
                                type="button"
                                onClick={() => setResolveModal(t)}
                                className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-semibold cursor-pointer"
                              >
                                Resolve
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Right col: Similar Incident Clusters + Quick Links */}
                <div className="space-y-4">
                  <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                      <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <Layers size={15} className="text-blue-700" />
                        <span>Active Incident Clusters</span>
                      </h2>
                      <button
                        type="button"
                        onClick={() => switchTab('similar')}
                        className="text-xs font-semibold text-blue-700 hover:text-blue-900 cursor-pointer"
                      >
                        See all →
                      </button>
                    </div>
                    <div className="p-4 space-y-2.5">
                      {clustersPreview.length === 0 ? (
                        <p className="text-xs text-slate-500 py-4 text-center">No multi-report clusters active right now.</p>
                      ) : (
                        clustersPreview.slice(0, 4).map(c => (
                          <button
                            key={c.incident_group_id}
                            type="button"
                            onClick={() => {
                              setSelectedClusterInit(c);
                              setViewTab('similar');
                            }}
                            className="w-full text-left p-3 rounded-lg border border-slate-200 hover:border-blue-300 hover:bg-slate-50 transition cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-xs font-bold text-blue-800">{c.incident_group_id}</span>
                              <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200 text-[10px] font-bold officer-tabular">
                                {c.complaint_count || c.count} reports
                              </span>
                            </div>
                            <div className="text-xs font-semibold text-slate-800 mt-1 truncate">{c.category}</div>
                            <div className="text-[11px] text-slate-500 truncate">{c.locality || c.taluka}</div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-4 space-y-2.5">
                    <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Quick Modules</h3>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => switchTab('map')}
                        className="p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-left text-xs font-semibold text-slate-800 cursor-pointer flex items-center gap-2"
                      >
                        <MapPin size={14} className="text-rose-500" /> Hotspot Map
                      </button>
                      <button
                        type="button"
                        onClick={() => switchTab('actions')}
                        className="p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-left text-xs font-semibold text-slate-800 cursor-pointer flex items-center gap-2"
                      >
                        <Zap size={14} className="text-emerald-600" /> Action Center
                      </button>
                      <button
                        type="button"
                        onClick={() => switchTab('performance')}
                        className="p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-left text-xs font-semibold text-slate-800 cursor-pointer flex items-center gap-2"
                      >
                        <Trophy size={14} className="text-amber-500" /> Performance
                      </button>
                      <button
                        type="button"
                        onClick={() => switchTab('reports')}
                        className="p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-left text-xs font-semibold text-slate-800 cursor-pointer flex items-center gap-2"
                      >
                        <FileBarChart2 size={14} className="text-blue-700" /> Reports & Audit
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : viewTab === 'backtest' ? (
            <SLABacktestProof />
          ) : viewTab === 'performance' ? (
            <PerformanceTracker />
          ) : viewTab === 'map' ? (
            <HotspotMap onViewDetails={openTicketDetail} />
          ) : viewTab === 'actions' ? (
            <ActionCenter />
          ) : viewTab === 'similar' ? (
            <ClusterPanel
              departments={departments}
              initialCluster={selectedClusterInit}
              onConfirmGroup={handleConfirmGroup}
              onAudit={(gid) => { setAuditGrievanceId(gid); loadAuditLogs(gid); setShowAuditDrawer(true); }}
              onReassign={setReassignModal}
              onResolve={setResolveModal}
              onViewPhoto={setPhotoModalUrl}
              onViewLocation={setSelectedLocationTicket}
              onSelectTicket={openTicketDetail}
            />
          ) : viewTab === 'reports' ? (
            <div className="space-y-6">
              {/* Weekly AI PDF Report Card */}
              <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <FileBarChart2 size={18} className="text-blue-700" />
                    <span>Weekly Administrative PDF Report</span>
                  </h2>
                  <p className="text-xs text-slate-500 max-w-2xl leading-relaxed">
                    Generates a consolidated district PDF brief summarizing grievance inflow, SLA compliance, departmental resolution rates, and flagged incidents for Nanded District.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadReport}
                  disabled={downloadingReport}
                  className="px-4 py-2.5 bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-2 cursor-pointer flex-shrink-0"
                >
                  {downloadingReport ? <RefreshCw size={14} className="animate-spin" /> : <Download size={14} />}
                  <span>{downloadingReport ? 'Generating PDF...' : 'Download Weekly PDF Report'}</span>
                </button>
              </div>

              {/* Global Audit Trail */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">System & Officer Audit Log</h3>
                    <p className="text-xs text-slate-500 mt-0.5">Immutable record of AI triage, policy gates, and officer actions.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => loadAuditLogs('')}
                    className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw size={13} className={auditLoading ? 'animate-spin' : ''} /> Refresh Logs
                  </button>
                </div>
                <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
                  {auditLoading ? (
                    <div className="p-10 text-center text-xs text-slate-500">
                      <RefreshCw size={16} className="animate-spin inline mr-2 text-blue-700" /> Loading audit records...
                    </div>
                  ) : auditLogs.length === 0 ? (
                    <div className="p-10 text-center text-xs text-slate-500">No audit events recorded yet.</div>
                  ) : (
                    auditLogs.slice(0, 60).map(log => (
                      <div key={log.log_id} className="px-6 py-3.5 hover:bg-slate-50/70 text-xs flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              log.actor === 'AI_SYSTEM' || log.actor === 'SYSTEM'
                                ? 'bg-blue-50 text-blue-800 border border-blue-200'
                                : log.actor === 'HUMAN_OFFICER'
                                  ? 'bg-slate-900 text-white'
                                  : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            }`}>
                              {log.actor === 'AI_SYSTEM' ? 'AUTOMATED_SYSTEM' : log.actor}
                            </span>
                            {log.grievance_id && (
                              <button
                                type="button"
                                onClick={() => openTicketDetail(log.grievance_id)}
                                className="font-mono font-bold text-blue-800 hover:underline cursor-pointer"
                              >
                                {log.grievance_id}
                              </button>
                            )}
                            <span className="font-semibold text-slate-900">{log.tool_action}</span>
                          </div>
                          {log.reasoning && <p className="text-slate-600 leading-relaxed">{log.reasoning}</p>}
                        </div>
                        <span className="text-[11px] text-slate-400 font-mono flex-shrink-0 officer-tabular">{log.timestamp}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* ── All Complaints Queue ── */
            <div className="space-y-4">
              {/* Workflow Queue Tabs */}
              <div className="bg-white p-2 rounded-xl border border-slate-200 shadow-2xs flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Queue categories">
                {[
                  { id: 'all',          label: 'All',          count: queueCounts.all,          tone: 'slate' },
                  { id: 'needs_action', label: 'Needs Action', count: queueCounts.needs_action, tone: 'amber' },
                  { id: 'due_soon',     label: 'Due Soon',     count: queueCounts.due_soon,     tone: 'rose' },
                  { id: 'in_progress',  label: 'In Progress',  count: queueCounts.in_progress,  tone: 'blue' },
                  { id: 'resolved',     label: 'Resolved',     count: queueCounts.resolved,     tone: 'emerald' },
                ].map(tab => {
                  const active = queueTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setQueueTab(tab.id)}
                      className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200/70'
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold officer-tabular ${
                        active
                          ? 'bg-white/20 text-white'
                          : tab.tone === 'rose' && tab.count > 0
                            ? 'bg-rose-100 text-rose-800'
                            : tab.tone === 'amber' && tab.count > 0
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-white text-slate-700 border border-slate-200'
                      }`}>
                        {tab.count}
                      </span>
                    </button>
                  );
                })}

                <div className="hidden lg:flex items-center gap-1 ml-auto bg-slate-100 p-1 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setDesktopViewMode('table')}
                    className={`min-h-[38px] px-3 rounded-md text-xs font-semibold cursor-pointer transition ${
                      desktopViewMode === 'table' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Table View
                  </button>
                  <button
                    type="button"
                    onClick={() => setDesktopViewMode('cards')}
                    className={`min-h-[38px] px-3 rounded-md text-xs font-semibold cursor-pointer transition ${
                      desktopViewMode === 'cards' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Detailed Cards
                  </button>
                </div>
              </div>

              {/* Search & Filter Toolbar */}
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="relative flex-1 max-w-md">
                    <Search size={14} className="absolute left-3 top-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      placeholder="Search by Case ID, citizen name, complaint, taluka..."
                      className="w-full min-h-[44px] pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg outline-none focus:bg-white focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <span className="text-xs text-slate-500 font-medium officer-tabular">
                    Showing <strong className="text-slate-800">{filteredTickets.length}</strong> of <strong className="text-slate-800">{total}</strong> complaints
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Sort By (SLA First by default) */}
                  <div className="min-h-[44px] flex items-center gap-1.5 bg-blue-50/70 border border-blue-200 rounded-lg px-2.5 py-1.5">
                    <span className="text-[11px] font-bold text-blue-800">Sort:</span>
                    <select
                      aria-label="Sort complaints"
                      value={sortBy}
                      onChange={e => setSortBy(e.target.value)}
                      className="text-xs font-semibold bg-transparent outline-none pr-1 text-blue-950 cursor-pointer"
                    >
                      <option value="sla_first">SLA Urgency First (Default)</option>
                      <option value="priority_desc">Priority (High to Low)</option>
                      <option value="newest">Newest First</option>
                      <option value="oldest">Oldest First</option>
                    </select>
                  </div>

                  {/* Time Filter */}
                  <div className="min-h-[44px] flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
                    <Clock size={13} className="text-blue-700 flex-shrink-0" />
                    <select
                      aria-label="Filter by timeframe"
                      value={timeFilter}
                      onChange={e => setTimeFilter(e.target.value)}
                      className="text-xs font-semibold bg-transparent outline-none pr-1 text-slate-700 cursor-pointer"
                    >
                      <option value="ALL">All Time</option>
                      <option value="TODAY">Last 24 Hours</option>
                      <option value="WEEK">Past 7 Days</option>
                      <option value="MONTH">Past 30 Days</option>
                    </select>
                  </div>

                  {/* Location / Taluka Filter */}
                  <div className="min-h-[44px] flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
                    <MapPin size={13} className="text-rose-500 flex-shrink-0" />
                    <select
                      aria-label="Filter by taluka or location"
                      value={locationFilter}
                      onChange={e => setLocationFilter(e.target.value)}
                      className="text-xs font-semibold bg-transparent outline-none pr-1 text-slate-700 cursor-pointer"
                    >
                      <option value="">All Talukas / Locations</option>
                      {availableLocations.map(loc => (
                        <option key={loc} value={loc}>{loc}</option>
                      ))}
                    </select>
                  </div>

                  {/* Category Filter */}
                  <div className="min-h-[44px] flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
                    <Filter size={13} className="text-slate-600 flex-shrink-0" />
                    <select
                      aria-label="Filter by category"
                      value={categoryFilter}
                      onChange={e => setCategoryFilter(e.target.value)}
                      className="text-xs font-semibold bg-transparent outline-none pr-1 text-slate-700 cursor-pointer max-w-[160px]"
                    >
                      <option value="">All Categories</option>
                      {availableCategories.map(cat => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>

                  {/* Priority Filter */}
                  <div className="min-h-[44px] flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
                    <AlertTriangle size={13} className="text-rose-600 flex-shrink-0" />
                    <select
                      aria-label="Filter by priority"
                      value={priorityFilter}
                      onChange={e => setPriorityFilter(e.target.value)}
                      className="text-xs font-semibold bg-transparent outline-none pr-1 text-slate-700 cursor-pointer"
                    >
                      <option value="">All Priorities</option>
                      <option value="CRITICAL">CRITICAL</option>
                      <option value="HIGH">HIGH</option>
                      <option value="MEDIUM">MEDIUM</option>
                      <option value="LOW">LOW</option>
                    </select>
                  </div>

                  {(searchQuery || locationFilter || statusFilter || policyFilter || priorityFilter || categoryFilter || timeFilter !== 'ALL' || queueTab !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setQueueTab('all');
                        setSearchQuery('');
                        setLocationFilter('');
                        setStatusFilter('');
                        setPolicyFilter('');
                        setPriorityFilter('');
                        setCategoryFilter('');
                        setTimeFilter('ALL');
                      }}
                      className="min-h-[44px] px-3.5 py-1.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>

              {/* Ticket Queue */}
              {loadError ? (
                <div className="text-center text-rose-800 py-12 px-4 bg-rose-50 rounded-xl border border-rose-200 space-y-3">
                  <p className="font-bold text-sm">{loadError}</p>
                  <button
                    type="button"
                    onClick={loadTickets}
                    className="min-h-[44px] px-4 py-2 bg-rose-700 hover:bg-rose-800 text-white rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    Retry Loading Queue
                  </button>
                </div>
              ) : loading ? (
                <div className="flex items-center justify-center h-36 text-slate-500 text-xs">
                  <RefreshCw size={18} className="animate-spin mr-2 text-blue-700" /> Loading complaints queue...
                </div>
              ) : filteredTickets.length === 0 ? (
                <div className="text-center text-slate-600 py-14 bg-white rounded-xl border border-slate-200">
                  <p className="font-bold text-sm text-slate-800">No complaints match your current filters.</p>
                  <p className="text-xs text-slate-500 mt-1">Clear search or switch queue tabs to see assigned records.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setQueueTab('all');
                      setSearchQuery('');
                      setLocationFilter('');
                      setStatusFilter('');
                      setPolicyFilter('');
                      setPriorityFilter('');
                      setCategoryFilter('');
                      setTimeFilter('ALL');
                    }}
                    className="mt-3 min-h-[44px] px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-semibold hover:bg-slate-800 cursor-pointer"
                  >
                    Reset All Filters
                  </button>
                </div>
              ) : (
                <>
                  {/* Desktop Dense Readable Table */}
                  {desktopViewMode === 'table' && (
                    <div className="hidden lg:block bg-white rounded-xl border border-slate-200 shadow-2xs overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            <th className="py-3 px-4">ID & Lang</th>
                            <th className="py-3 px-4">One-Line Summary & Citizen</th>
                            <th className="py-3 px-4">Category</th>
                            <th className="py-3 px-4">Location</th>
                            <th className="py-3 px-4">Priority & Status</th>
                            <th className="py-3 px-4">SLA</th>
                            <th className="py-3 px-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs">
                          {filteredTickets.map(t => {
                            const isProt = Boolean(t.sensitive || t.identity_hiding);
                            const locLabel = isProt
                              ? [t.broad_location_taluka, '[REDACTED]'].filter(Boolean).join(', ')
                              : ([t.broad_location_locality, t.broad_location_taluka].filter(Boolean).join(', ') || t.district || 'Nanded');
                            const summaryLine = t.ai_summary || t.complaint_text || t.original_text || 'Complaint recorded';
                            return (
                              <tr
                                key={t.grievance_id}
                                onClick={() => openTicketDetail(t)}
                                className={`hover:bg-slate-50/90 transition-colors cursor-pointer border-l-4 ${getUrgencyBorderClass(t)}`}
                              >
                                <td className="py-3 px-4 align-top whitespace-nowrap">
                                  <div className="font-mono font-bold text-blue-800">{t.grievance_id}</div>
                                  <div className="flex items-center gap-1 mt-1">
                                    <LangBadge lang={t.detected_language || t.original_language || t.language || 'en'} />
                                    {isProt && <Lock size={12} className="text-amber-700" title="Sensitive / Masked" />}
                                  </div>
                                </td>
                                <td className="py-3 px-4 align-top max-w-md">
                                  <p className="font-semibold text-slate-900 line-clamp-2">{summaryLine}</p>
                                  <p className="text-[11px] text-slate-500 mt-1">
                                    {isProt ? '[ANONYMOUS_CITIZEN]' : (t.citizen_name || `Citizen (${t.grievance_id?.slice(-4)})`)}
                                  </p>
                                </td>
                                <td className="py-3 px-4 align-top text-slate-700 font-medium">
                                  {t.category || 'Civic Issue'}
                                </td>
                                <td className="py-3 px-4 align-top text-slate-600">
                                  {locLabel}
                                </td>
                                <td className="py-3 px-4 align-top">
                                  <div className="flex flex-col items-start gap-1">
                                    <PriorityBadge priority={t.priority} />
                                    <StatusBadge status={t.status} />
                                  </div>
                                </td>
                                <td className="py-3 px-4 align-top whitespace-nowrap">
                                  <SlaDaysBadge ticket={t} />
                                </td>
                                <td className="py-3 px-4 align-top text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => openTicketDetail(t)}
                                      className="min-h-[40px] px-3 py-1.5 bg-blue-700 hover:bg-blue-800 text-white rounded-lg text-xs font-semibold cursor-pointer"
                                    >
                                      View
                                    </button>
                                    {!isTicketResolved(t) && (
                                      <button
                                        type="button"
                                        onClick={() => setResolveModal(t)}
                                        className="min-h-[40px] px-2.5 py-1.5 bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-semibold cursor-pointer"
                                      >
                                        Fix
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Mobile / Tablet Stacked Cards (and optional Desktop Cards mode) */}
                  <div className={`grid gap-3 ${desktopViewMode === 'table' ? 'lg:hidden' : ''}`}>
                    {filteredTickets.map(t => (
                      <TicketCard
                        key={t.grievance_id}
                        ticket={t}
                        departments={departments}
                        onConfirmGroup={handleConfirmGroup}
                        onAudit={(gid) => { setAuditGrievanceId(gid); loadAuditLogs(gid); setShowAuditDrawer(true); }}
                        onReassign={setReassignModal}
                        onResolve={setResolveModal}
                        onViewPhoto={setPhotoModalUrl}
                        onSelectTicket={openTicketDetail}
                        onViewLocation={setSelectedLocationTicket}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </main>
      </div>

      {/* ── Audit Drawer ── */}
      {showAuditDrawer && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => setShowAuditDrawer(false)} />
          <div className="relative w-full max-w-md bg-white h-full shadow-2xl flex flex-col border-l border-slate-200">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-white">
              <div>
                <h2 className="font-bold text-sm text-slate-900">Official Audit Log</h2>
                {auditGrievanceId && <p className="text-xs font-mono text-slate-500">{auditGrievanceId}</p>}
              </div>
              <button onClick={() => setShowAuditDrawer(false)} className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-500 hover:text-slate-900 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/50">
              {auditLoading ? (
                <div className="text-center text-slate-500 py-8 text-xs">
                  <RefreshCw size={16} className="animate-spin inline mr-1" /> Loading audit trail...
                </div>
              ) : auditLogs.length === 0 ? (
                <div className="text-center text-slate-500 py-8 text-xs">No audit events recorded for this case.</div>
              ) : auditLogs.map(log => (
                <div key={log.log_id} className="bg-white rounded-xl p-3.5 text-sm border border-slate-200 shadow-2xs">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      log.actor === 'AI_SYSTEM' || log.actor === 'SYSTEM' ? 'bg-blue-50 text-blue-800 border border-blue-200' :
                      log.actor === 'HUMAN_OFFICER' ? 'bg-slate-900 text-white' :
                      'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    }`}>{log.actor === 'AI_SYSTEM' ? 'AUTOMATED_SYSTEM' : log.actor}</span>
                    <span className="text-slate-400 text-[11px] font-mono officer-tabular">{log.timestamp}</span>
                  </div>
                  <div className="font-bold text-slate-900 text-xs">{log.tool_action}</div>
                  {log.reasoning && <p className="text-slate-600 text-xs mt-1 leading-relaxed">{log.reasoning}</p>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Reassign Modal ── */}
      {reassignModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-xs" onClick={() => setReassignModal(null)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 border border-slate-200">
            <h2 className="font-bold text-slate-900 text-base">Reassign Department</h2>
            <p className="text-xs text-slate-500 mt-0.5 mb-4">
              Case ID: <strong className="font-mono text-slate-800">{reassignModal.grievance_id}</strong>
            </p>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Target Department</label>
            <select
              value={targetDept}
              onChange={e => setTargetDept(e.target.value)}
              className="w-full min-h-[44px] border border-slate-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold text-slate-800 mb-3 outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Select Target Department</option>
              {departments.map(d => (
                <option key={d.department_id} value={d.department_id}>{d.department_name}</option>
              ))}
            </select>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Reassignment Reason / Instructions *</label>
            <textarea
              value={officerNotes}
              onChange={e => setOfficerNotes(e.target.value)}
              placeholder="Explain why this complaint is being transferred..."
              rows={3}
              className="w-full border border-slate-200 rounded-lg p-2.5 text-xs sm:text-sm text-slate-800 mb-4 outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setReassignModal(null)}
                className="min-h-[44px] px-4 py-2 text-xs font-semibold border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={reassignSubmitting || !targetDept || !officerNotes.trim()}
                onClick={handleAssignSubmit}
                className="min-h-[44px] px-4 py-2 text-xs bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 text-white rounded-lg font-semibold cursor-pointer"
              >
                {reassignSubmitting ? 'Transferring...' : 'Confirm Transfer'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Resolve Modal ── */}
      {resolveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-xs" onClick={() => setResolveModal(null)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 border border-slate-200">
            <h2 className="font-bold text-slate-900 text-base">Mark as Fixed / Propose Resolution</h2>
            <p className="text-xs text-slate-500 mt-0.5 mb-4">
              Case ID: <strong className="font-mono text-slate-800">{resolveModal.grievance_id}</strong>
            </p>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Resolution Note *</label>
            <textarea
              value={resolutionText}
              onChange={e => setResolutionText(e.target.value)}
              placeholder="Record official department action taken for redressal..."
              rows={4}
              className="w-full border border-slate-200 rounded-lg p-2.5 text-xs sm:text-sm text-slate-800 mb-3 outline-none focus:ring-2 focus:ring-emerald-600 resize-none font-medium"
            />
            <div className="mb-4">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Optional Work-Done Photo Proof (&lt; 6 MB)
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) {
                    setResolvePhotoName('');
                    return;
                  }
                  if (file.size > 6 * 1024 * 1024) {
                    notify({ type: 'error', message: 'Verification photo must be smaller than 6 MB.' });
                    e.target.value = '';
                    return;
                  }
                  setResolvePhotoName(file.name);
                }}
                className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200 cursor-pointer"
              />
              {resolvePhotoName && (
                <p className="text-[11px] text-emerald-700 font-medium mt-1">Attached: {resolvePhotoName}</p>
              )}
            </div>
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => { setResolveModal(null); setResolvePhotoName(''); }}
                className="min-h-[44px] px-4 py-2 text-xs font-semibold border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={resolveSubmitting || !resolutionText.trim()}
                onClick={handleResolveSubmit}
                className="min-h-[44px] px-4 py-2 text-xs bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 text-white rounded-lg font-semibold cursor-pointer"
              >
                {resolveSubmitting ? 'Saving...' : 'Confirm Resolution'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Photo Zoom Modal ── */}
      {photoModalUrl && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-4 shadow-2xl relative border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 mb-3">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <Camera size={16} className="text-emerald-700" />
                Citizen Attached Evidence Inspection
              </h3>
              <button
                type="button"
                onClick={() => setPhotoModalUrl(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex justify-center bg-slate-950 rounded-xl overflow-hidden p-2">
              <img
                src={photoModalUrl}
                alt="Citizen Evidence Inspection"
                className="max-h-[70vh] object-contain rounded"
              />
            </div>
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={() => setPhotoModalUrl(null)}
                className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-semibold hover:bg-slate-800 cursor-pointer"
              >
                Close Inspection
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Location Details & Geotag Modal ── */}
      {selectedLocationTicket && (
        <LocationDetailsModal
          ticket={selectedLocationTicket}
          onClose={() => setSelectedLocationTicket(null)}
          onNavigateToHotspot={() => {
            setSelectedLocationTicket(null);
            setViewTab('map');
          }}
        />
      )}

      {/* ── Officer Administrative Account Dossier Modal ── */}
      <OfficerAccountModal
        isOpen={showOfficerDossier}
        onClose={() => setShowOfficerDossier(false)}
        currentUser={currentUser}
      />
    </div>
  );
}
