import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldAlert, AlertTriangle, Users, RefreshCw, CheckCircle, CheckCircle2, Eye,
  X, ChevronRight, ChevronDown, Layers, Lock, UserCheck, Sparkles,
  MessageSquare, MapPin, Calendar, ArrowLeft, User, Phone, FileText, Filter,
  Camera, ExternalLink, Clock, Building2, Search, ShieldCheck, Zap, Trophy, Download, Landmark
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
  confirmIncidentGroup, assignGrievance,
  updateGrievanceStatus, fetchAuditLogs, fetchClusterReport, fetchClusterMembers,
  downloadWeeklyReport
} from '../api';
import EvidenceCard from './EvidenceCard';
import SLABacktestProof from './SLABacktestProof';

// ── Language Configuration ───────────────────────────────────────────────────
const LANG_CONFIG = {
  mr: { label: 'मराठी', flag: '🟠', color: 'bg-amber-50 text-amber-900 border-amber-200' },
  hi: { label: 'हिंदी', flag: '🔵', color: 'bg-blue-50 text-blue-900 border-blue-200' },
  en: { label: 'English', flag: '🟢', color: 'bg-emerald-50 text-emerald-900 border-emerald-200' },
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
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cfg.color}`}>
      {cfg.flag} {cfg.label}
    </span>
  );
}

function PriorityBadge({ priority }) {
  const map = {
    CRITICAL: 'bg-red-50 text-red-800 border-red-300 font-bold',
    HIGH:     'bg-orange-50 text-orange-800 border-orange-300 font-semibold',
    MEDIUM:   'bg-amber-50 text-amber-800 border-amber-300 font-medium',
    LOW:      'bg-slate-50 text-slate-700 border-slate-300 font-medium',
  };
  return (
    <span className={`px-2.5 py-0.5 rounded text-xs border ${map[priority] || map.MEDIUM}`}>
      {priority}
    </span>
  );
}

function StatusBadge({ status }) {
  const map = {
    'In Progress':                              'bg-blue-50 text-blue-800 border-blue-200',
    'Resolved':                                 'bg-emerald-50 text-emerald-800 border-emerald-200',
    'Resolved - awaiting citizen confirmation': 'bg-teal-50 text-teal-800 border-teal-200',
    'Proposed Resolved':                        'bg-teal-50 text-teal-800 border-teal-200',
    'AUTO_RESOLVED':                            'bg-teal-50 text-teal-800 border-teal-200',
    'Reopened - Dispute Under Review':          'bg-amber-50 text-amber-900 border-amber-300 font-semibold',
  };
  return (
    <span className={`px-2.5 py-0.5 rounded text-xs font-medium border ${map[status] || 'bg-slate-100 text-slate-700 border-slate-200'}`}>
      {status}
    </span>
  );
}

function StarsBadge({ stars = 1 }) {
  const count = Math.max(1, Math.min(5, Number(stars) || 1));
  return (
    <span className="px-2 py-0.5 rounded text-xs font-bold border bg-amber-50 text-amber-900 border-amber-300" title="Citizen repeat urgency stars">
      {'★'.repeat(count)}{'☆'.repeat(5 - count)} ({count}/5)
    </span>
  );
}

// ── Full Report Card (Level 3: Individual Grievance View) ─────────────────────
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
}) {
  const [showReceiptModal, setShowReceiptModal] = useState(false);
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
      <div className="bg-white rounded-xl border border-rose-300 shadow-sm p-6 space-y-4">
        <div className="flex items-center gap-3 text-rose-900">
          <AlertTriangle size={20} className="text-rose-600 flex-shrink-0" />
          <div>
            <h2 className="text-base font-bold">Unable to Open Grievance Details</h2>
            <p className="text-xs text-rose-800 mt-0.5">{detailError}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="px-4 py-2 text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white rounded-lg cursor-pointer inline-flex items-center gap-1.5"
          >
            <ArrowLeft size={14} /> Back to Queue
          </button>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="px-4 py-2 text-xs font-bold bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-lg cursor-pointer inline-flex items-center gap-1.5"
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
      <div className="bg-white rounded-xl border border-slate-300 shadow-sm p-10 flex items-center justify-center text-xs text-slate-600">
        <RefreshCw size={18} className="animate-spin mr-2 text-blue-700" /> Loading full complaint dossier...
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
  const confidencePct = ticket.ai_confidence !== null && ticket.ai_confidence !== undefined
    ? `${Math.round(Number(ticket.ai_confidence) * 100)}%`
    : 'N/A';

  const locationDisplay = isProtected
    ? [ticket.district ? `${ticket.district} District` : '', ticket.broad_location_taluka ? `${ticket.broad_location_taluka} Taluka` : '', '[REDACTED_LOCALITY]'].filter(Boolean).join(' · ')
    : ([
        ticket.district ? `${ticket.district} District` : '',
        ticket.broad_location_taluka ? `${ticket.broad_location_taluka} Taluka` : '',
        ticket.broad_location_locality
      ].filter(Boolean).join(' · ') || ticket.broad_location_taluka || 'District Area');

  return (
    <div className="bg-white rounded-xl border border-slate-300 shadow-sm overflow-hidden">
      {detailError && (
        <div className="px-6 py-2.5 bg-rose-50 border-b border-rose-200 text-rose-900 text-xs flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 font-semibold">
            <AlertTriangle size={14} className="text-rose-600 flex-shrink-0" />
            Live detail refresh warning: {detailError}
          </span>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="px-2.5 py-1 bg-white border border-rose-300 rounded font-bold text-[11px] hover:bg-rose-100 cursor-pointer"
            >
              Retry
            </button>
          )}
        </div>
      )}
      {detailLoading && (
        <div className="px-6 py-1.5 bg-blue-50 border-b border-blue-200 text-blue-900 text-[11px] flex items-center gap-1.5 font-semibold">
          <RefreshCw size={12} className="animate-spin" /> Syncing latest ticket record from backend...
        </div>
      )}
      {/* Header */}
      <div className="flex flex-wrap items-center gap-3 px-6 py-4 bg-slate-900 text-white">
        <button
          onClick={onBack}
          className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer"
          title="Back to queue"
        >
          <ArrowLeft size={18} />
        </button>
        <div>
          <div className="font-bold text-white text-base flex items-center gap-2">
            <span>{ticket.grievance_id}</span>
            <span className="text-xs font-normal text-slate-300">· Case Dossier</span>
            {isProtected && (
              <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-extrabold uppercase">
                Protected / Masked
              </span>
            )}
          </div>
          <div className="text-xs text-slate-300 flex items-center gap-2 mt-0.5">
            <Calendar size={12} />
            <span>Submission Date: <strong>{ticket.submission_date}</strong></span>
          </div>
        </div>
        <div className="ml-auto flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowReceiptModal(true)}
            className="flex items-center gap-1.5 px-3 py-1 bg-blue-800 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer"
          >
            <FileText size={13} />
            <span>View Receipt & QR (Demo)</span>
          </button>
          <LangBadge lang={lang} />
          <StarsBadge stars={ticket.stars} />
          {(ticket.open_info_requests_count || 0) > 0 && (
            <span className="px-2 py-0.5 rounded text-xs font-bold bg-amber-100 text-amber-950 border border-amber-300">
              Awaiting citizen
            </span>
          )}
          {ticket.ai_auto_closed && (
            <span className="px-2.5 py-0.5 rounded text-xs font-bold bg-teal-50 text-teal-900 border border-teal-300">
              AI-closed
            </span>
          )}
          <StatusBadge status={ticket.status} />
          <PriorityBadge priority={ticket.priority} />
        </div>
      </div>

      {/* Officer Status & Routing Action Bar */}
      {(onResolve || onReassign || onAudit || onStatusChange) && (
        <div className="px-6 py-3 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-700 uppercase tracking-wide">
            Status Actions {isSensitive ? '· Human Review Queue' : ''}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {onStatusChange && ticket.status !== 'In Progress' && ticket.status !== 'Resolved' && (
              <button
                type="button"
                onClick={() => onStatusChange(ticket, 'In Progress')}
                className="px-3 py-1.5 text-xs bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-300 rounded-lg font-bold cursor-pointer"
              >
                Mark In Progress
              </button>
            )}
            {onResolve && ticket.status !== 'Resolved' && (
              <button
                type="button"
                onClick={() => onResolve(ticket)}
                className="px-3 py-1.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold flex items-center gap-1 cursor-pointer"
              >
                <CheckCircle size={13} /> Resolve / Propose Resolution
              </button>
            )}
            {onReassign && (
              <button
                type="button"
                onClick={() => onReassign(ticket)}
                className="px-3 py-1.5 text-xs bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-lg font-bold flex items-center gap-1 cursor-pointer"
              >
                <UserCheck size={13} /> Assign / Reassign Department
              </button>
            )}
            {onConfirmGroup && ticket.suggested_incident_id && !ticket.incident_group_id && (
              <button
                type="button"
                onClick={() => onConfirmGroup(ticket)}
                className="px-3 py-1.5 text-xs bg-indigo-700 hover:bg-indigo-800 text-white rounded-lg font-bold cursor-pointer"
              >
                Confirm Group ({ticket.suggested_incident_id})
              </button>
            )}
            {onAudit && (
              <button
                type="button"
                onClick={() => onAudit(ticket.grievance_id)}
                className="px-3 py-1.5 text-xs bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-lg font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Eye size={13} /> Audit Trail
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
              className="px-3 py-1.5 text-xs bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-lg font-bold flex items-center gap-1 cursor-pointer"
            >
              <MessageSquare size={13} /> Request more information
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

      <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Citizen Information */}
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide flex items-center gap-2 border-b border-slate-200 pb-2">
            <User size={15} className="text-blue-700" /> Citizen Details
          </h3>
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2.5 text-sm">
            <div className="flex items-center gap-2">
              <span className="text-slate-500 w-24">Full Name:</span>
              <span className="font-bold text-slate-900">
                {isProtected ? '[ANONYMOUS_CITIZEN]' : (ticket.citizen_name || `Citizen (${ticket.grievance_id?.slice(-4) || 'DEMO'})`)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-slate-500 w-24">Contact:</span>
              <span className="font-semibold text-slate-800">
                {isProtected ? '[CONFIDENTIAL_PROTECTED]' : (ticket.citizen_contact || 'Not provided')}
              </span>
            </div>
            <div className="flex items-start gap-2">
              <span className="text-slate-500 w-24">Location:</span>
              <span className="font-semibold text-slate-800 flex-1">{locationDisplay}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-slate-500 w-24">SLA Deadline:</span>
              <span className="font-semibold text-slate-800">{ticket.sla_due_date || 'Standard Target SLA'}</span>
            </div>
            {!isProtected && ticket.gps_latitude && ticket.gps_longitude && (
              <div className="flex items-center gap-2 pt-1 border-t border-slate-200">
                <MapPin size={14} className="text-rose-600 flex-shrink-0" />
                <button
                  type="button"
                  onClick={() => onViewLocation && onViewLocation(ticket)}
                  className="text-blue-800 hover:text-blue-950 font-bold underline text-xs inline-flex items-center gap-1.5 cursor-pointer text-left"
                  title="Click to view detailed location name & interactive map"
                >
                  <span>📍 {resolveLocationName(ticket)} ({Number(ticket.gps_latitude).toFixed(4)}, {Number(ticket.gps_longitude).toFixed(4)})</span>
                  <ExternalLink size={12} className="text-blue-600 flex-shrink-0" />
                </button>
              </div>
            )}
            {(ticket.sla_breach_risk || ticket.is_overdue || ticket.sla_alert_tier || ticket.sla_premortem_explanation) && (
              <div className={`p-2.5 rounded border text-xs space-y-1 ${
                ticket.sla_breach_risk || ticket.is_overdue || ticket.sla_alert_tier === 'RED'
                  ? 'bg-rose-50 border-rose-200 text-rose-900'
                  : ticket.sla_alert_tier === 'ORANGE'
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-slate-100 border-slate-200 text-slate-800'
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
                    <span className="font-mono text-[11px] opacity-80">
                      Sample: {ticket.sla_sample_size} · {ticket.sla_fallback_level || 'L3_category'}
                    </span>
                  )}
                </div>
                {ticket.sla_premortem_explanation && (
                  <p className="text-[11px] leading-relaxed font-medium">
                    {ticket.sla_premortem_explanation}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Department Classification */}
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide flex items-center gap-2 border-b border-slate-200 pb-2">
            <Building2 size={15} className="text-blue-700" /> Department & Routing
          </h3>
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2.5 text-sm">
            <div>
              <span className="text-slate-500 block text-xs">Assigned Category:</span>
              <span className="font-bold text-slate-900">
                {ticket.category} → {ticket.subcategory}
                {ticket.category_id ? ` (${ticket.category_id})` : ''}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block text-xs">Department:</span>
              <span className="font-semibold text-slate-800">{deptDisplay}</span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <span className="text-slate-500 block text-xs">Governance Gate:</span>
                <span className={`inline-block mt-0.5 px-2 py-0.5 rounded text-xs font-bold border ${
                  ticket.policy_gate_status === 'HUMAN_REVIEW_REQUIRED'
                    ? 'bg-amber-50 text-amber-900 border-amber-300'
                    : 'bg-slate-100 text-slate-800 border-slate-300'
                }`}>
                  {ticket.policy_gate_status === 'HUMAN_REVIEW_REQUIRED' ? 'Officer Review Mandated' : (ticket.policy_gate_status || 'Automated Route')}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-xs">AI Confidence:</span>
                <span className="inline-block mt-0.5 px-2 py-0.5 rounded text-xs font-bold bg-blue-50 text-blue-900 border border-blue-200">
                  {confidencePct}
                </span>
              </div>
            </div>
            {ticket.policy_gate_reason && (
              <div>
                <span className="text-slate-500 block text-xs">Policy Gate Reason:</span>
                <p className="text-xs text-slate-800 font-medium mt-0.5 leading-relaxed bg-white border border-slate-200 rounded p-2">
                  {ticket.policy_gate_reason}
                </p>
              </div>
            )}
            {(ticket.incident_group_id || ticket.suggested_incident_id) && (
              <div>
                <span className="text-slate-500 block text-xs">Duplicate / Incident Group:</span>
                <span className="inline-block mt-0.5 font-mono font-bold text-blue-900 text-xs bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                  {ticket.incident_group_id || `Suggested: ${ticket.suggested_incident_id}`}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Verbatim Citizen Complaint & English Translation */}
        <div className="md:col-span-2 space-y-2">
          <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide flex items-center gap-2">
            <MessageSquare size={14} className="text-blue-700" />
            <span>Citizen Original Text ({cfg.label} · {String(lang).toUpperCase()})</span>
          </h3>
          <div className="bg-slate-50 border border-slate-300 rounded-lg p-4 text-sm text-slate-900 leading-relaxed font-medium">
            "{origText || ticket.complaint_text || 'No text provided'}"
          </div>
          <div className="bg-blue-50/40 border border-blue-200 rounded-lg p-3 text-xs text-slate-900 leading-relaxed">
            <div className="flex items-center gap-2 mb-1">
              <span className="font-bold text-slate-700 uppercase">English Text:</span>
              {isTranslated && (
                <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 text-[10px] font-bold">
                  AI-translated
                </span>
              )}
            </div>
            <p className="font-medium">"{ticket.complaint_text || 'No text provided'}"</p>
          </div>
          {ticket.resolution_text && (
            <div className="bg-teal-50/60 border border-teal-200 rounded-lg p-3.5 text-xs text-slate-800 leading-relaxed">
              <span className="font-bold text-teal-900 block mb-1">Resolution Note ({ticket.resolution_actor || 'SYSTEM'}):</span>
              {ticket.resolution_text}
            </div>
          )}
        </div>

        {/* Verified Department Summary */}
        {ticket.ai_summary && (
          <div className="md:col-span-2 space-y-2">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide flex items-center gap-2">
              <FileText size={14} className="text-blue-700" /> Standardized Case Summary
            </h3>
            <div className="bg-blue-50/50 border border-blue-200 rounded-lg p-4 text-sm text-slate-800 leading-relaxed">
              {ticket.ai_summary}
            </div>
          </div>
        )}

        {/* Attached Photo Evidence (never shown on protected tickets) */}
        {!isProtected && ticket.photo_url && (
          <div className="md:col-span-2 space-y-2">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide flex items-center gap-2">
              <Camera size={15} className="text-emerald-700" /> Attached Photo Evidence
            </h3>
            <div className="bg-slate-50 border border-slate-300 rounded-lg p-3 inline-block">
              <img
                src={ticket.photo_url}
                alt="Citizen Evidence"
                className="max-h-80 rounded-lg object-contain border border-slate-300"
              />
            </div>
          </div>
        )}

        {/* Dispute Details */}
        {ticket.dispute_count > 0 && (
          <div className="md:col-span-2 bg-amber-50 border border-amber-300 rounded-lg p-4 text-sm text-amber-950">
            <span className="font-bold flex items-center gap-1.5 text-amber-900">
              <AlertTriangle size={15} /> Reopen Notice (Disputed {ticket.dispute_count} time(s))
            </span>
            {ticket.dispute_reason && (
              <p className="mt-1.5 text-xs text-amber-900 leading-relaxed">
                <strong>Citizen Reason:</strong> "{ticket.dispute_reason}"
              </p>
            )}
          </div>
        )}

        {/* Citizen Information Requests Status */}
        {(infoLoading || infoRequests.length > 0 || openInfoCount > 0) && (
          <div className="md:col-span-2 bg-amber-50/50 border border-amber-200 rounded-lg p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-amber-950 uppercase tracking-wide flex items-center gap-1.5">
                <Clock size={14} className="text-amber-700" />
                Information Requests ({infoRequests.filter(r => r.status === 'OPEN').length} Open)
              </span>
              {openInfoCount > 0 && (
                <span className="px-2 py-0.5 rounded bg-amber-200 text-amber-950 font-bold text-[11px]">
                  Awaiting citizen
                </span>
              )}
            </div>
            {infoLoading ? (
              <span className="text-slate-500">Loading information requests...</span>
            ) : (
              <div className="space-y-1.5">
                {infoRequests.map(req => (
                  <div key={req.id} className="bg-white border border-slate-200 rounded p-2.5 flex flex-wrap items-center justify-between gap-2">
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

        {/* Evidence Card & Explainable Priority Dossier */}
        <EvidenceCard grievanceId={ticket.grievance_id} />

        {/* Complaint lifecycle timeline (Officer View with Milestone Logging) */}
        <div className="md:col-span-2 pt-4 border-t border-slate-200">
          <ComplaintTimeline grievanceId={ticket.grievance_id} role="officer" />
        </div>
      </div>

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
function ClusterMembersPanel({ cluster, onBack, onViewPhoto, onViewLocation, onSelectTicket }) {
  const [members, setMembers]               = useState([]);
  const [clusterInfo, setClusterInfo]       = useState(null);
  const [loading, setLoading]               = useState(true);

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

  const memberCount = members.length || cluster.complaint_count || cluster.count || cluster.member_count || 0;
  const sharedCategory = clusterInfo?.category || cluster.category;
  const sharedTaluka = clusterInfo?.taluka || cluster.taluka;
  const sharedLocality = cluster.locality || 'District Area';
  const sharedSummary = clusterInfo?.summary || cluster.issue_summary || cluster.summary || "Multiple citizens reported this same underlying issue.";

  return (
    <div className="bg-white rounded-xl border border-slate-300 shadow-sm overflow-hidden mb-6">
      {/* Header */}
      <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer"
            title="Back to All Groups"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <div className="font-bold text-white text-base flex items-center gap-2">
              <span>Incident Group: {cluster.incident_group_id}</span>
              <span className="text-xs bg-blue-800 text-white px-2 py-0.5 rounded font-semibold">
                {memberCount} Citizen Complaints
              </span>
            </div>
            <div className="text-xs text-slate-300 flex items-center gap-3 mt-0.5">
              <span>Category: <strong>{sharedCategory}</strong></span>
              <span>·</span>
              <span>Location: <strong>{sharedLocality}, {sharedTaluka}</strong></span>
              {cluster.latest_submission_date && (
                <>
                  <span>·</span>
                  <span className="flex items-center gap-1">
                    <Calendar size={12} /> Latest: <strong>{cluster.latest_submission_date}</strong>
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="p-4 bg-slate-50 border-b border-slate-200">
        <p className="text-xs font-semibold text-slate-700">Consolidated Incident Statement:</p>
        <p className="text-sm text-slate-900 font-medium mt-1 bg-white p-3 rounded-lg border border-slate-200">
          "{sharedSummary}"
        </p>
      </div>

      {/* Complainants List */}
      <div className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
            <Users size={15} className="text-blue-700" />
            Individual Citizen Submissions in this Group ({memberCount})
          </h4>
          <span className="text-xs text-slate-500">Click any complaint to inspect complete case details</span>
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-28 text-slate-500">
            <RefreshCw size={18} className="animate-spin mr-2" /> Loading group complainants...
          </div>
        ) : members.length === 0 ? (
          <div className="text-center text-slate-500 py-8">No registered members found in this group.</div>
        ) : (
          <div className="space-y-3">
            {members.map((m, idx) => {
              const lang = m.language || detectLang(m.complaint_text || '');
              return (
                <div
                  key={m.grievance_id}
                  className="bg-white hover:bg-slate-50 border border-slate-200 hover:border-blue-400 rounded-xl p-4 transition-all shadow-xs"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-900 text-sm font-bold flex items-center justify-center flex-shrink-0 mt-0.5">
                      {idx + 1}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                          <div className="w-5 h-5 rounded-full bg-blue-100 text-blue-800 flex items-center justify-center font-bold text-[10px] flex-shrink-0">
                            {(m.citizen_name || 'C')[0]}
                          </div>
                          <span>{m.citizen_name || `Citizen (${m.grievance_id?.slice(-4) || 'DEMO'})`}</span>
                          <span className="px-1.5 py-0.2 bg-emerald-50 text-emerald-800 text-[10px] font-bold rounded border border-emerald-200">
                            Cluster Member
                          </span>
                        </span>
                        <span className="font-mono text-xs font-bold text-blue-900 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                          {m.grievance_id}
                        </span>
                        <LangBadge lang={lang} />
                        <StatusBadge status={m.status} />
                        <PriorityBadge priority={m.priority} />
                      </div>

                      {/* Date & Location */}
                      <div className="text-xs text-slate-600 mt-1 flex items-center gap-3 flex-wrap">
                        {m.submission_date && (
                          <span className="flex items-center gap-1 font-semibold text-slate-800">
                            <Calendar size={12} className="text-slate-500" /> {m.submission_date}
                          </span>
                        )}
                        {m.broad_location_locality && (
                          <span className="flex items-center gap-1">
                            <MapPin size={12} className="text-rose-600" /> {m.broad_location_locality}, {m.broad_location_taluka}
                          </span>
                        )}
                        {m.citizen_contact && (
                          <span className="flex items-center gap-1 text-slate-500">
                            <Phone size={11} /> {m.citizen_contact}
                          </span>
                        )}
                      </div>

                      {/* Complaint Quote */}
                      <div className="mt-2 text-xs text-slate-900 bg-slate-50 p-2.5 rounded-lg border border-slate-200 leading-relaxed font-medium">
                        "{m.complaint_text}"
                      </div>

                      {/* Photo Thumbnail & GPS if available */}
                      {(m.photo_url || (m.gps_latitude && m.gps_longitude)) && (
                        <div className="mt-2 flex items-center gap-3 flex-wrap">
                          {m.photo_url && (
                            <button
                              type="button"
                              onClick={() => onViewPhoto && onViewPhoto(m.photo_url)}
                              className="inline-flex items-center gap-1 px-2 py-1 bg-white border border-slate-300 rounded text-xs font-medium text-blue-800 hover:bg-blue-50 cursor-pointer"
                            >
                              <Camera size={12} className="text-emerald-700" />
                              <span>View Evidence Photo</span>
                            </button>
                          )}
                          {m.gps_latitude && m.gps_longitude && (
                            <button
                              type="button"
                              onClick={() => onViewLocation && onViewLocation(m)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-50 border border-blue-200 rounded text-xs font-semibold text-blue-900 hover:bg-blue-100 cursor-pointer shadow-2xs text-left"
                              title="Click to inspect location name & GPS evidence"
                            >
                              <MapPin size={12} className="text-rose-600 flex-shrink-0" />
                              <span className="font-bold">📍 {resolveLocationName(m)}</span>
                              <span className="text-[10px] text-slate-500 font-mono">({Number(m.gps_latitude).toFixed(4)}, {Number(m.gps_longitude).toFixed(4)})</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex-shrink-0 self-center">
                      <button
                        type="button"
                        onClick={() => onSelectTicket && onSelectTicket(m)}
                        className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                      >
                        <span>View in detail</span>
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Cluster Panel (Level 1: List of Consolidated Groups) ─────────────────────
function ClusterPanel({ onConfirmGroup, onViewPhoto, onViewLocation, onSelectTicket }) {
  const [clusters, setClusters]               = useState([]);
  const [loading, setLoading]                 = useState(true);
  const [selectedCluster, setSelectedCluster] = useState(null);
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

  const safeClusters = Array.isArray(clusters) ? clusters : [];

  // Unique Area list
  const uniqueAreas = useMemo(() => {
    const list = Array.from(new Set(
      safeClusters.map(c => c.locality || c.taluka).filter(Boolean)
    ));
    return ['ALL', ...list];
  }, [safeClusters]);

  // Unique Category/Subject list
  const uniqueCategories = useMemo(() => {
    const list = Array.from(new Set(
      safeClusters.map(c => c.category).filter(Boolean)
    ));
    return ['ALL', ...list];
  }, [safeClusters]);

  // Filtered clusters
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
      <div id="duplicate-clusters-section" className="mb-6">
        <ClusterMembersPanel
          cluster={selectedCluster}
          onBack={() => { setSelectedCluster(null); load(); }}
          onViewPhoto={onViewPhoto}
          onViewLocation={onViewLocation}
          onSelectTicket={onSelectTicket}
        />
      </div>
    );
  }

  return (
    <div id="duplicate-clusters-section" className="mb-6 bg-white rounded-xl border border-slate-300 shadow-sm overflow-hidden">
      {/* Header Bar */}
      <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
        <div>
          <div className="font-bold text-white text-base flex items-center gap-2">
            <Layers size={18} className="text-blue-400" />
            <span>Consolidated Incident Groups (Similar Complaints)</span>
            {clusters.length > 0 && (
              <span className="bg-blue-700 text-white text-xs px-2.5 py-0.5 rounded-full font-bold">
                {clusters.length} {clusters.length === 1 ? 'Group' : 'Groups'} Active
              </span>
            )}
          </div>
          <p className="text-xs text-slate-300 mt-1">
            Automated grouping of identical civic issues reported across Marathi, Hindi, and English for coordinated departmental resolution.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white transition-colors cursor-pointer"
          title="Refresh Groups"
        >
          <RefreshCw size={15} />
        </button>
      </div>

      <div className="p-5 space-y-4">
        {/* ── LOCATION & SUBJECT DROPDOWN FILTERS ── */}
        <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <span className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5 flex-shrink-0">
              <Filter size={14} className="text-blue-700" /> Filter Groups:
            </span>

            {/* Location Dropdown */}
            <div className="flex-1 min-w-[200px]">
              <div className="relative flex items-center">
                <MapPin size={14} className="absolute left-3 text-rose-600 pointer-events-none" />
                <select
                  value={areaFilter}
                  onChange={e => setAreaFilter(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer shadow-xs"
                >
                  <option value="ALL">📍 All Locations / Areas ({clusters.length} Groups)</option>
                  {uniqueAreas.filter(a => a !== 'ALL').map(area => {
                    const count = clusters.filter(c => (c.locality || c.taluka || '').toLowerCase().includes(area.toLowerCase())).length;
                    return (
                      <option key={area} value={area}>
                        📍 {area} ({count} {count === 1 ? 'group' : 'groups'})
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            {/* Subject / Category Dropdown */}
            <div className="flex-1 min-w-[200px]">
              <div className="relative flex items-center">
                <Building2 size={14} className="absolute left-3 text-blue-700 pointer-events-none" />
                <select
                  value={categoryFilter}
                  onChange={e => setCategoryFilter(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer shadow-xs"
                >
                  <option value="ALL">📂 All Subjects / Categories ({clusters.length} Groups)</option>
                  {uniqueCategories.filter(c => c !== 'ALL').map(cat => {
                    const count = clusters.filter(c => c.category === cat).length;
                    return (
                      <option key={cat} value={cat}>
                        📂 {cat} ({count} {count === 1 ? 'group' : 'groups'})
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            {/* Reset Filter Button */}
            {(areaFilter !== 'ALL' || categoryFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => { setAreaFilter('ALL'); setCategoryFilter('ALL'); }}
                className="px-3 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-lg text-xs font-bold transition cursor-pointer flex-shrink-0"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-24 text-slate-500">
            <RefreshCw size={18} className="animate-spin mr-2" /> Loading incident groups...
          </div>
        ) : filteredClusters.length === 0 ? (
          <div className="text-center text-slate-600 py-10 bg-slate-50 rounded-xl border border-slate-200">
            <p className="font-semibold text-sm">No incident groups match the selected filters.</p>
            <button
              type="button"
              onClick={() => { setAreaFilter('ALL'); setCategoryFilter('ALL'); }}
              className="mt-2 text-xs font-bold text-blue-700 underline cursor-pointer"
            >
              Show all {clusters.length} groups
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredClusters.map(cluster => {
              const count = cluster.complaint_count || cluster.count || cluster.member_count || 0;
              const langs = cluster.languages_detected || cluster.languages || [];
              const hasBreach = cluster.has_breach_risk || cluster.any_breach_risk;

              return (
                <div
                  key={cluster.incident_group_id}
                  className="bg-white hover:bg-slate-50/70 border border-slate-200 hover:border-blue-500 rounded-xl transition-all shadow-xs overflow-hidden"
                >
                  <button
                    onClick={() => setSelectedCluster(cluster)}
                    className="w-full text-left p-4.5 group cursor-pointer"
                  >
                    <div className="flex items-start sm:items-center gap-4">
                      {/* Count Bubble */}
                      <div className="w-13 h-13 rounded-xl bg-blue-50 text-blue-900 border-2 border-blue-200 flex flex-col items-center justify-center flex-shrink-0">
                        <span className="text-lg font-extrabold leading-none">{count}</span>
                        <span className="text-[10px] uppercase font-bold text-blue-700 tracking-wider">Reports</span>
                      </div>

                      {/* Info Body */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-slate-900 text-base">
                            {cluster.category}
                          </span>
                          <span className="text-slate-300">·</span>
                          <span className="text-xs font-bold text-slate-800 flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                            <MapPin size={12} className="text-rose-600" />
                            {cluster.locality || cluster.taluka}
                          </span>
                          {hasBreach && (
                            <span className="text-xs text-rose-800 bg-rose-50 border border-rose-300 px-2 py-0.5 rounded font-bold flex items-center gap-1">
                              <AlertTriangle size={11} /> SLA Breach Risk
                            </span>
                          )}
                        </div>

                        {/* Date & Group Details */}
                        <div className="flex items-center gap-3 text-xs text-slate-600 mt-1.5 flex-wrap">
                          <span className="font-mono font-bold text-blue-900 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                            {cluster.incident_group_id}
                          </span>
                          <span className="text-slate-300">·</span>
                          {cluster.latest_submission_date && (
                            <span className="font-semibold text-slate-800 flex items-center gap-1">
                              <Calendar size={12} className="text-slate-500" />
                              Latest Report: <strong>{cluster.latest_submission_date}</strong>
                            </span>
                          )}
                          <span className="text-slate-300">·</span>
                          <span className="text-slate-700 font-medium">
                            {count} citizen{count === 1 ? '' : 's'} reported this same issue
                          </span>
                        </div>

                        {cluster.issue_summary && (
                          <p className="text-xs text-slate-700 mt-2 font-medium bg-slate-50 p-2 rounded border border-slate-200 line-clamp-2">
                            "{cluster.issue_summary}"
                          </p>
                        )}

                        {/* Language pills */}
                        <div className="flex gap-1.5 mt-2.5 flex-wrap items-center">
                          <span className="text-[11px] text-slate-500 font-semibold mr-1">Reported in:</span>
                          {langs.map(l => (
                            <LangBadge key={l} lang={l} />
                          ))}
                        </div>
                      </div>

                      {/* Action Chevron */}
                      <div className="flex items-center gap-1 flex-shrink-0 self-center">
                        <span className="text-xs text-blue-800 font-bold bg-blue-50 group-hover:bg-blue-100 px-3 py-1.5 rounded-lg border border-blue-200 transition-colors hidden sm:block">
                          View All Complainants ({count}) →
                        </span>
                        <ChevronRight size={18} className="text-slate-400 group-hover:text-blue-700 transition-colors" />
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

// ── Ticket Card (Default Queue Screen) ─────────────────────────────────────────
function TicketCard({ ticket, departments, onConfirmGroup, onAudit, onReassign, onResolve, onViewPhoto, onSelectTicket, onViewLocation }) {
  const isSensitive  = ticket.policy_gate_status === 'HUMAN_REVIEW_REQUIRED';
  const isProtected  = Boolean(ticket.sensitive || ticket.identity_hiding);
  const isDuplicate  = !!ticket.suggested_incident_id;
  const isInGroup    = !!ticket.incident_group_id;
  const lang         = ticket.detected_language || ticket.original_language || detectLang(ticket.original_text || ticket.original_complaint_text || ticket.complaint_text || '');
  const origText     = ticket.original_text || ticket.original_complaint_text;
  const isTranslated = String(lang).toLowerCase() !== 'en';

  const locationDisplay = isProtected
    ? [ticket.district ? `${ticket.district} District` : '', ticket.broad_location_taluka ? `${ticket.broad_location_taluka} Taluka` : '', '[REDACTED_LOCALITY]'].filter(Boolean).join(' · ')
    : ([
        ticket.district ? `${ticket.district} District` : '',
        ticket.broad_location_taluka ? `${ticket.broad_location_taluka} Taluka` : '',
        ticket.broad_location_locality
      ].filter(Boolean).join(' · ') || ticket.broad_location_taluka || 'District Area');

  return (
    <div
      onClick={() => onSelectTicket && onSelectTicket(ticket)}
      className={`bg-white rounded-xl border shadow-xs overflow-hidden transition-all cursor-pointer hover:shadow-md ${
        isSensitive ? 'border-amber-300 hover:border-amber-500' : isInGroup ? 'border-blue-300 hover:border-blue-500' : 'border-slate-300 hover:border-blue-500'
      }`}
    >
      {/* Top Bar */}
      <div className={`px-4 py-2.5 flex items-center gap-2 text-xs border-b ${
        isSensitive ? 'bg-amber-50/80 border-amber-200' : isInGroup ? 'bg-blue-50/60 border-blue-100' : 'bg-slate-50 border-slate-200'
      }`}>
        {isSensitive ? (
          <>
            <Lock size={13} className="text-amber-800" />
            <span className="text-amber-950 font-bold uppercase tracking-wide">Officer Review Required · Confidential</span>
          </>
        ) : ticket.policy_gate_status === 'AUTO_RESOLVED' ? (
          <>
            <CheckCircle size={13} className="text-teal-700" />
            <span className="text-teal-900 font-semibold">AI Auto-Resolution Recorded (Demo)</span>
          </>
        ) : (
          <>
            <ShieldCheck size={13} className="text-blue-700" />
            <span className="text-slate-800 font-semibold">{ticket.policy_gate_status || 'Department Auto-Routed'}</span>
          </>
        )}
        <div className="ml-auto flex items-center gap-1.5 flex-wrap">
          <LangBadge lang={lang} />
          <StarsBadge stars={ticket.stars} />
          {(ticket.open_info_requests_count || 0) > 0 && (
            <span className="px-2 py-0.5 rounded text-xs font-bold bg-amber-100 text-amber-950 border border-amber-300">
              Awaiting citizen
            </span>
          )}
          {ticket.ai_auto_closed && (
            <span className="px-2 py-0.5 rounded text-xs font-bold bg-teal-50 text-teal-900 border border-teal-300">
              AI-closed
            </span>
          )}
          <StatusBadge status={ticket.status} />
          <PriorityBadge priority={ticket.priority} />
          {ticket.sla_alert_tier && (
            <span className={`px-2 py-0.5 rounded text-xs font-bold uppercase ${
              ticket.sla_alert_tier === 'RED' || ticket.is_overdue ? 'bg-rose-600 text-white' :
              ticket.sla_alert_tier === 'ORANGE' ? 'bg-amber-500 text-white' :
              ticket.sla_alert_tier === 'YELLOW' ? 'bg-yellow-300 text-slate-900' :
              'bg-emerald-100 text-emerald-800'
            }`}>
              SLA {ticket.is_overdue ? 'OVERDUE' : ticket.sla_alert_tier}
              {ticket.sla_risk_score !== null && ticket.sla_risk_score !== undefined
                ? ` · ${(ticket.sla_risk_score * 100).toFixed(0)}%`
                : ''}
            </span>
          )}
          {ticket.sla_breach_risk && (
            <span className="text-rose-800 bg-rose-50 border border-rose-300 px-2 py-0.5 rounded text-xs font-bold flex items-center gap-1">
              <AlertTriangle size={11} /> SLA Breach Risk
            </span>
          )}
        </div>
      </div>

      <div className="p-4.5">
        {/* Header: Citizen Name & ID */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 font-bold text-slate-950 text-base">
                <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-900 flex items-center justify-center text-xs font-bold">
                  <User size={13} />
                </div>
                <span>{ticket.citizen_name || `Citizen (${ticket.grievance_id?.slice(-4) || 'DEMO'})`}</span>
              </div>
              <span className="font-mono text-xs font-bold text-blue-950 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                {ticket.grievance_id}
              </span>
              {ticket.citizen_contact && (
                <span className="text-xs text-slate-500 font-medium flex items-center gap-1">
                  <Phone size={11} className="text-slate-400" />
                  {ticket.citizen_contact}
                </span>
              )}
            </div>

            {/* Location & Date Line */}
            <div className="text-xs text-slate-700 mt-1.5 flex items-center gap-2 flex-wrap">
              <span className="font-bold text-slate-900 flex items-center gap-1">
                <MapPin size={13} className="text-rose-600 flex-shrink-0" />
                {locationDisplay}
              </span>
              <span className="text-slate-300">·</span>
              <span className="font-semibold text-slate-800 flex items-center gap-1">
                <Calendar size={13} className="text-slate-500" />
                {ticket.submission_date}
              </span>
            </div>
          </div>

          <div className="text-xs text-slate-600 text-right flex-shrink-0 bg-slate-50 border border-slate-200 rounded px-2.5 py-1">
            <span className="font-bold text-slate-800 block">SLA Due Date</span>
            <span>{ticket.sla_due_date || 'Standard SLA'}</span>
          </div>
        </div>

        {/* English & Original Citizen Complaint */}
        <div className="mt-3 bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-900 leading-relaxed font-medium space-y-2">
          <div>
            <div className="font-bold text-slate-600 text-[11px] uppercase tracking-wider mb-1 flex items-center gap-1.5 flex-wrap">
              <MessageSquare size={12} className="text-slate-400" />
              <span>Submitted Grievance ({lang.toUpperCase()}):</span>
              {isTranslated && (
                <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 text-[10px] font-bold normal-case">
                  AI-translated
                </span>
              )}
            </div>
            <p className="italic font-semibold text-slate-950">"{ticket.complaint_text}"</p>
          </div>
          {origText && (isTranslated || origText !== ticket.complaint_text) && (
            <div className="pt-2 border-t border-slate-200 text-slate-700 text-xs">
              <span className="font-bold text-slate-600 block mb-0.5">Original Text ({lang.toUpperCase()}):</span>
              <p className="italic">"{origText}"</p>
            </div>
          )}
          {ticket.ai_summary && ticket.ai_summary !== ticket.complaint_text && (
            <div className="mt-2 pt-2 border-t border-slate-200 text-slate-700 text-xs flex items-start gap-1">
              <FileText size={12} className="text-blue-700 flex-shrink-0 mt-0.5" />
              <span><strong>Summary:</strong> {ticket.ai_summary}</span>
            </div>
          )}
        </div>

        {/* Predictive Pre-Mortem Breach Box ([ESTIMATE]) */}
        {(ticket.sla_alert_tier === 'ORANGE' || ticket.sla_alert_tier === 'RED' || ticket.is_overdue || ticket.sla_premortem_explanation) && (
          <div className={`mt-3 p-3 rounded-lg border text-xs ${
            ticket.sla_alert_tier === 'RED' || ticket.is_overdue
              ? 'bg-rose-50/70 border-rose-300 text-rose-950'
              : 'bg-amber-50/70 border-amber-300 text-amber-950'
          }`}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <span className="font-extrabold uppercase tracking-wide flex items-center gap-1.5">
                <AlertTriangle size={12} /> [ESTIMATE] Pre-Mortem SLA Advisory
              </span>
              <div className="flex items-center gap-1.5 font-mono text-[11px]">
                <span>
                  Risk: {ticket.sla_risk_score !== null && ticket.sla_risk_score !== undefined
                    ? `${(ticket.sla_risk_score * 100).toFixed(1)}%`
                    : 'Elevated'}
                </span>
                {ticket.sla_sample_size !== null && ticket.sla_sample_size !== undefined && (
                  <span>· Sample: {ticket.sla_sample_size}</span>
                )}
              </div>
            </div>
            <p className="leading-relaxed font-medium">
              {ticket.sla_premortem_explanation ||
                `[ESTIMATE] Elevated empirical delay risk detected (${ticket.sla_fallback_level || 'L3_category'}). Recommended Action: Review with assigned department (${ticket.department_id || 'D001'}), confirm owner, and set a target completion date.`}
            </p>
          </div>
        )}

        {/* Photo Evidence & GPS Coordinates (hidden for protected tickets) */}
        {!isProtected && (ticket.photo_url || (ticket.gps_latitude && ticket.gps_longitude)) && (
          <div className="mt-3 flex items-center gap-3 flex-wrap">
            {ticket.photo_url && (
              <button
                type="button"
                onClick={() => onViewPhoto && onViewPhoto(ticket.photo_url)}
                className="flex items-center gap-1.5 p-1 rounded-lg border border-slate-300 bg-white hover:border-blue-600 transition cursor-pointer shadow-xs"
              >
                <img
                  src={ticket.photo_url}
                  alt="Complaint Evidence"
                  className="w-10 h-10 object-cover rounded"
                />
                <span className="text-xs text-blue-800 font-bold pr-1.5 flex items-center gap-1">
                  <Camera size={12} className="text-emerald-700" /> View Photo Evidence
                </span>
              </button>
            )}
            {ticket.gps_latitude && ticket.gps_longitude && (
              <button
                type="button"
                onClick={() => onViewLocation && onViewLocation(ticket)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-50 border border-blue-200 text-blue-900 text-xs font-bold hover:bg-blue-100 transition cursor-pointer shadow-xs text-left"
                title="Click to inspect location name, landmark & GPS evidence"
              >
                <MapPin size={13} className="text-rose-600 flex-shrink-0" />
                <span className="text-slate-900 font-extrabold">📍 {resolveLocationName(ticket)}</span>
                <span className="text-slate-500 font-mono text-[11px]">({Number(ticket.gps_latitude).toFixed(4)}, {Number(ticket.gps_longitude).toFixed(4)})</span>
                <span className="text-blue-700 underline text-[10px] ml-1">View Details ↗</span>
              </button>
            )}
          </div>
        )}

        {/* Cluster / Incident Group Line */}
        {isDuplicate && !isInGroup && (
          <div className="mt-3 flex items-center gap-2">
            <div className="flex-1 bg-amber-50 border border-amber-300 rounded-lg px-3 py-1.5 text-xs text-amber-950 font-medium">
              Potential duplicate of incident: <strong>{ticket.suggested_incident_id}</strong>
            </div>
            <button
              onClick={() => onConfirmGroup(ticket)}
              className="px-3 py-1.5 bg-blue-800 text-white text-xs rounded-lg hover:bg-blue-900 font-bold cursor-pointer"
            >
              Confirm Incident Group
            </button>
          </div>
        )}
        {isInGroup && (
          <div className="mt-3 text-xs text-blue-900 font-semibold flex items-center gap-1.5 bg-blue-50 border border-blue-200 px-3 py-1.5 rounded-lg">
            <Layers size={13} className="text-blue-700" /> Part of Consolidated Incident Group: <strong>{ticket.incident_group_id}</strong>
          </div>
        )}

        {/* Actions Toolbar */}
        <div className="mt-3.5 flex flex-wrap gap-2 pt-2.5 border-t border-slate-200" onClick={(e) => e.stopPropagation()}>
          {onSelectTicket && (
            <button type="button" onClick={() => onSelectTicket(ticket)}
              className="px-3 py-1.5 text-xs bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-bold flex items-center gap-1 transition-colors cursor-pointer">
              <FileText size={12} /> View in detail
            </button>
          )}
          <button onClick={() => onAudit(ticket.grievance_id)}
            className="px-3 py-1.5 text-xs bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 rounded-lg font-semibold flex items-center gap-1 transition-colors cursor-pointer">
            <Eye size={12} /> Audit Trail
          </button>
          <button onClick={() => onResolve(ticket)}
            className="px-3 py-1.5 text-xs bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-lg font-bold flex items-center gap-1 transition-colors cursor-pointer">
            <CheckCircle size={12} /> Resolve
          </button>
          <button onClick={() => onReassign(ticket)}
            className="px-3 py-1.5 text-xs bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-300 rounded-lg font-bold flex items-center gap-1 transition-colors cursor-pointer">
            <UserCheck size={12} /> Reassign Department
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main Officer Dashboard ───────────────────────────────────────────────────
export default function OfficerDashboard({ departments = [], currentUser }) {
  const [tickets, setTickets]                 = useState([]);
  const [loading, setLoading]                 = useState(true);
  const [statusFilter, setStatusFilter]       = useState('');
  const [policyFilter, setPolicyFilter]       = useState('');
  const [locationFilter, setLocationFilter]   = useState('');
  const [timeFilter, setTimeFilter]           = useState('ALL'); // 'ALL', 'TODAY', 'WEEK', 'MONTH'
  const [viewTab, setViewTab]                 = useState('all'); // 'all' (All Complaints) or 'similar' (Similar Complaints)
  const [photoModalUrl, setPhotoModalUrl]     = useState(null);
  const [selectedTicketDetail, setSelectedTicketDetail] = useState(null);
  const [detailTargetId, setDetailTargetId] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState(null);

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

  // Audit Drawer
  const [showAuditDrawer, setShowAuditDrawer] = useState(false);
  const [auditLogs, setAuditLogs]             = useState([]);
  const [auditLoading, setAuditLoading]       = useState(false);
  const [auditGrievanceId, setAuditGrievanceId] = useState('');

  // Modals
  const [reassignModal, setReassignModal]     = useState(null);
  const [targetDept, setTargetDept]           = useState('');
  const [officerNotes, setOfficerNotes]       = useState('');
  const [resolveModal, setResolveModal]       = useState(null);
  const [resolutionText, setResolutionText]   = useState('');
  const [downloadingReport, setDownloadingReport] = useState(false);
  const [selectedLocationTicket, setSelectedLocationTicket] = useState(null);
  const [showOfficerDossier, setShowOfficerDossier]         = useState(false);

  const handleDownloadReport = async () => {
    setDownloadingReport(true);
    try {
      await downloadWeeklyReport('Nanded District');
    } catch (err) {
      alert('Failed to generate PDF report: ' + (err.message || 'Please check backend is running.'));
    } finally {
      setDownloadingReport(false);
    }
  };

  const loadTickets = async () => {
    setLoading(true);
    try {
      const params = {};
      if (statusFilter) params.status = statusFilter;
      if (policyFilter) params.policy_status = policyFilter;
      if (locationFilter) params.location = locationFilter;
      const data = await fetchLiveGrievances(params);
      const list = Array.isArray(data) ? data : [];
      setTickets(list);
      if (selectedTicketDetail) {
        const refreshed = list.find(t => t.grievance_id === selectedTicketDetail.grievance_id);
        if (refreshed) setSelectedTicketDetail(refreshed);
      }
    } catch (err) {
      console.warn('loadTickets error:', err);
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

  const handleConfirmGroup = async (ticket) => {
    try {
      const target = ticket.suggested_incident_id || `INC-${ticket.grievance_id}`;
      await confirmIncidentGroup(ticket.grievance_id, { incident_group_id: target });
      alert(`Incident group ${target} confirmed.`);
      loadTickets();
    } catch {
      alert('Failed to confirm group.');
    }
  };

  const handleAssignSubmit = async () => {
    if (!reassignModal || !targetDept) return;
    try {
      await assignGrievance(reassignModal.grievance_id, { department_id: targetDept, officer_notes: officerNotes });
      if (selectedTicketDetail && selectedTicketDetail.grievance_id === reassignModal.grievance_id) {
        if (currentUser?.role === 'officer' && currentUser?.department_id && targetDept !== currentUser.department_id) {
          setSelectedTicketDetail(null);
        }
      }
      setReassignModal(null); setTargetDept(''); setOfficerNotes('');
      loadTickets();
    } catch (err) {
      alert(err.message || 'Failed to reassign.');
    }
  };

  const handleResolveSubmit = async () => {
    if (!resolveModal || !resolutionText.trim()) return;
    try {
      const updated = await updateGrievanceStatus(resolveModal.grievance_id, {
        status: 'Resolved', actor: 'HUMAN_OFFICER', resolution_text: resolutionText
      });
      if (selectedTicketDetail && selectedTicketDetail.grievance_id === resolveModal.grievance_id) {
        setSelectedTicketDetail(updated);
      }
      setResolveModal(null); setResolutionText('');
      loadTickets();
    } catch (err) {
      alert(err.message || 'Failed to resolve.');
    }
  };

  const handleQuickStatusChange = async (ticket, newStatus) => {
    try {
      const updated = await updateGrievanceStatus(ticket.grievance_id, {
        status: newStatus,
        actor: 'HUMAN_OFFICER',
      });
      if (selectedTicketDetail && selectedTicketDetail.grievance_id === ticket.grievance_id) {
        setSelectedTicketDetail(updated);
      }
      loadTickets();
    } catch (err) {
      alert(err.message || 'Failed to update status.');
    }
  };

  const rawTickets = Array.isArray(tickets) ? tickets : [];
  const safeTickets = useMemo(() => {
    if (currentUser?.role === 'officer' && currentUser?.department_id) {
      return rawTickets.filter(t => t?.department_id === currentUser.department_id);
    }
    return rawTickets;
  }, [rawTickets, currentUser]);

  // ── Time Filter Helper ─────────────────────────────────────────────────────
  const filteredTicketsByTime = useMemo(() => {
    if (timeFilter === 'ALL') return safeTickets;
    const now = new Date().getTime();

    return safeTickets.filter(t => {
      if (!t || !t.submission_date) return true;
      const parsed = new Date(String(t.submission_date).replace(' ', 'T')).getTime();
      if (isNaN(parsed)) return true;
      const diffHours = (now - parsed) / (1000 * 60 * 60);

      if (timeFilter === 'TODAY') {
        return diffHours <= 24;
      }
      if (timeFilter === 'WEEK') {
        return diffHours <= 24 * 7;
      }
      if (timeFilter === 'MONTH') {
        return diffHours <= 24 * 30;
      }
      return true;
    });
  }, [safeTickets, timeFilter]);

  // Unique locations for filter dropdown
  const availableLocations = useMemo(() => {
    const fromTickets = safeTickets.flatMap(t => [t?.district, t?.broad_location_taluka]).filter(Boolean);
    const defaults = ['Nashik', 'Nanded', 'Pune', 'Thane', 'Mumbai', 'Nagpur', 'Mukhed', 'Bhokar'];
    return Array.from(new Set([...defaults, ...fromTickets]));
  }, [safeTickets]);

  // Metrics
  const total              = safeTickets.length;
  const humanReview        = safeTickets.filter(t => t?.policy_gate_status === 'HUMAN_REVIEW_REQUIRED').length;
  const breachRisk         = safeTickets.filter(t => t?.sla_breach_risk || t?.is_overdue || t?.sla_alert_tier === 'RED' || t?.sla_alert_tier === 'ORANGE').length;
  const pendingGroupsCount = new Set(safeTickets.map(t => t?.incident_group_id).filter(Boolean)).size;

  const officerDeptName = useMemo(() => {
    if (!currentUser?.department_id) return null;
    return departments.find(d => d.department_id === currentUser.department_id)?.department_name || currentUser.department_id;
  }, [departments, currentUser]);

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-6xl mx-auto px-4 py-6">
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
          />
        ) : (
        <>

        {/* Official Government Page Title Banner */}
        <div className="bg-slate-900 rounded-2xl p-6 text-white shadow-md mb-6 border border-slate-800">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-300 mb-1">
                <ShieldCheck size={16} className="text-emerald-400" />
                <span>Demo - not an official government service · Nanded District</span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-white">Public Grievance Officer Dashboard</h1>
              <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
                Centralized monitoring, automated incident clustering, departmental routing, and SLA resolution governance.
              </p>
            </div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={handleDownloadReport}
                disabled={downloadingReport}
                className="flex items-center gap-2 px-4 py-2.5 bg-blue-700 hover:bg-blue-600 disabled:bg-slate-700 border border-blue-600 rounded-xl text-xs font-bold transition-colors cursor-pointer text-white shadow-xs"
                title="Download weekly administrative audit report in PDF"
              >
                {downloadingReport ? (
                  <RefreshCw size={14} className="animate-spin text-white" />
                ) : (
                  <Download size={14} />
                )}
                <span>{downloadingReport ? 'Generating PDF...' : 'Download Weekly Report'}</span>
              </button>

              <button
                onClick={loadTickets}
                className="flex items-center gap-2 px-4 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer text-white shadow-xs"
              >
                <RefreshCw size={14} /> Refresh Data
              </button>
            </div>
          </div>
        </div>

        {/* Officer Administrative Identity & Clearance Card */}
        <div className="bg-white rounded-xl p-4 border border-slate-300 shadow-2xs mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-3.5">
            <div className="w-11 h-11 rounded-xl bg-slate-900 border-2 border-slate-800 text-amber-400 flex items-center justify-center font-bold text-sm flex-shrink-0 shadow-xs">
              <Landmark size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Authenticated Officer Session
                </span>
                <span className="px-2 py-0.2 text-[10px] font-bold bg-amber-100 text-amber-900 rounded-full border border-amber-300">
                  {currentUser?.role?.toUpperCase() || 'OFFICER'}
                </span>
              </div>
              <h2 className="text-base font-extrabold text-slate-900 leading-tight mt-0.5">
                {currentUser?.name || 'Duty Officer'} · {officerDeptName ? `${officerDeptName} (${currentUser.department_id})` : 'All Departments'}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Username: <strong className="font-mono text-slate-800">@{currentUser?.username || 'officer'}</strong> · Jurisdiction: <strong className="text-slate-800">Nanded District Division</strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowOfficerDossier(true)}
            className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 flex-shrink-0 shadow-xs"
          >
            <ShieldCheck size={14} className="text-amber-400" />
            <span>Officer Account Dossier</span>
          </button>
        </div>

        {/* KPI Metrics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 mb-6">
          {[
            { id: 'all', label: 'Total Complaints', value: total, icon: FileText, color: 'text-blue-800 bg-blue-50 border-blue-200' },
            { id: 'review', label: 'Officer Review Required', value: humanReview, icon: ShieldAlert, color: 'text-amber-800 bg-amber-50 border-amber-200' },
            { id: 'breach', label: 'SLA Breach Risk', value: breachRisk, icon: AlertTriangle, color: 'text-rose-800 bg-rose-50 border-rose-200' },
            { id: 'similar', label: 'Similar Incident Groups', value: pendingGroupsCount, icon: Layers, color: 'text-slate-900 bg-slate-100 border-slate-300', isGroup: true },
          ].map(m => (
            <div
              key={m.label}
              onClick={() => {
                if (m.isGroup) {
                  setViewTab('similar');
                } else if (m.id === 'review') {
                  setViewTab('all');
                  setPolicyFilter('HUMAN_REVIEW_REQUIRED');
                } else if (m.id === 'breach') {
                  setViewTab('all');
                  setPolicyFilter('');
                } else {
                  setViewTab('all');
                  setPolicyFilter('');
                  setStatusFilter('');
                  setLocationFilter('');
                  setTimeFilter('ALL');
                }
              }}
              className={`bg-white rounded-xl border p-4 flex items-center gap-3.5 cursor-pointer transition-all ${
                (m.isGroup && viewTab === 'similar') || (!m.isGroup && viewTab === 'all' && m.id === 'all' && !policyFilter && !locationFilter && timeFilter === 'ALL')
                  ? 'border-blue-600 ring-2 ring-blue-100 shadow-xs'
                  : 'border-slate-300 hover:border-slate-400 hover:shadow-xs'
              }`}
            >
              <div className={`p-2.5 rounded-lg border ${m.color}`}>
                <m.icon size={18} />
              </div>
              <div>
                <div className="text-2xl font-bold text-slate-900">{m.value}</div>
                <div className="text-xs text-slate-600 font-bold">{m.label} {m.isGroup && '→'}</div>
              </div>
            </div>
          ))}
        </div>

        {/* View Switcher Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-300 mb-6 bg-white px-2 rounded-t-xl shadow-xs">
          <button
            type="button"
            onClick={() => setViewTab('all')}
            className={`flex items-center gap-2 px-5 py-3.5 text-sm font-bold border-b-2 transition-all cursor-pointer ${
              viewTab === 'all'
                ? 'border-blue-700 text-blue-900 bg-blue-50/60 rounded-t-lg'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText size={16} />
            <span>All Complaints Queue</span>
            <span className="bg-slate-200 text-slate-800 text-xs px-2 py-0.5 rounded-full font-bold">
              {total}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setViewTab('similar')}
            className={`flex items-center gap-2 px-5 py-3.5 text-sm font-bold border-b-2 transition-all cursor-pointer ${
              viewTab === 'similar'
                ? 'border-blue-700 text-blue-900 bg-blue-50/60 rounded-t-lg'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers size={16} />
            <span>Similar Complaints (Consolidated Groups)</span>
            <span className="bg-blue-100 text-blue-900 text-xs px-2 py-0.5 rounded-full font-bold">
              {pendingGroupsCount} {pendingGroupsCount === 1 ? 'Group' : 'Groups'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setViewTab('map')}
            className={`flex items-center gap-2 px-5 py-3.5 text-sm font-bold border-b-2 transition-all cursor-pointer ${
              viewTab === 'map'
                ? 'border-blue-700 text-blue-900 bg-blue-50/60 rounded-t-lg'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <MapPin size={16} className="text-rose-600" />
            <span>GIS Hotspot Map</span>
          </button>

          <button
            type="button"
            onClick={() => setViewTab('actions')}
            className={`flex items-center gap-2 px-5 py-3.5 text-sm font-bold border-b-2 transition-all cursor-pointer ${
              viewTab === 'actions'
                ? 'border-emerald-700 text-emerald-900 bg-emerald-50/60 rounded-t-lg'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Zap size={16} className="text-emerald-600" />
            <span>Autonomous Action Center</span>
          </button>

          <button
            type="button"
            onClick={() => setViewTab('performance')}
            className={`flex items-center gap-2 px-5 py-3.5 text-sm font-bold border-b-2 transition-all cursor-pointer ${
              viewTab === 'performance'
                ? 'border-blue-700 text-blue-900 bg-blue-50/60 rounded-t-lg'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Trophy size={16} className="text-amber-500" />
            <span>Performance</span>
          </button>

          <button
            type="button"
            onClick={() => setViewTab('backtest')}
            className={`flex items-center gap-2 px-5 py-3.5 text-sm font-bold border-b-2 transition-all cursor-pointer ${
              viewTab === 'backtest'
                ? 'border-indigo-700 text-indigo-900 bg-indigo-50/60 rounded-t-lg'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sparkles size={16} className="text-indigo-600" />
            <span>SLA Backtest Proof</span>
          </button>
        </div>

        {/* ── Tab Content ── */}
        {viewTab === 'backtest' ? (
          <SLABacktestProof />
        ) : viewTab === 'performance' ? (
          <PerformanceTracker />
        ) : viewTab === 'map' ? (
          <HotspotMap onViewDetails={openTicketDetail} />
        ) : viewTab === 'actions' ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-1">
              <span className="text-xs text-slate-600 font-medium">
                Live autonomous execution of department assignments, webhooks, and simulated citizen notifications.
              </span>
              <button
                type="button"
                onClick={() => setViewTab('all')}
                className="text-xs font-bold text-blue-800 hover:text-blue-950 flex items-center gap-1 cursor-pointer"
              >
                ← Back to All Complaints Queue
              </button>
            </div>
            <ActionCenter />
          </div>
        ) : viewTab === 'similar' ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-1">
              <span className="text-xs text-slate-600 font-medium">
                Multiple grievances reporting the same issue in the same area are grouped into unified clusters.
              </span>
              <button
                type="button"
                onClick={() => setViewTab('all')}
                className="text-xs font-bold text-blue-800 hover:text-blue-950 flex items-center gap-1 cursor-pointer"
              >
                ← Back to All Complaints Queue
              </button>
            </div>
            {/* Cluster Panel with Location and Subject Dropdowns */}
            <ClusterPanel
              onConfirmGroup={handleConfirmGroup}
              onViewPhoto={setPhotoModalUrl}
              onViewLocation={setSelectedLocationTicket}
              onSelectTicket={openTicketDetail}
            />
          </div>
        ) : (
          <div>
            {/* ── DEFAULT SCREEN FILTER BAR WITH TIME, LOCATION, STATUS, POLICY ── */}
            <div className="bg-white p-4 rounded-xl border border-slate-300 shadow-xs mb-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                <span className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <Filter size={14} className="text-blue-700" /> Filter & Sort Complaints
                </span>
                <span className="text-xs text-slate-500 font-medium">
                  Showing <strong>{filteredTicketsByTime.length}</strong> of <strong>{total}</strong> complaints
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {/* 1. TIME FILTER DROPDOWN */}
                <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5">
                  <Clock size={14} className="text-blue-700 flex-shrink-0" />
                  <select
                    value={timeFilter}
                    onChange={e => setTimeFilter(e.target.value)}
                    className="text-xs font-bold bg-transparent outline-none pr-1 text-slate-800 cursor-pointer"
                  >
                    <option value="ALL">📅 All Time</option>
                    <option value="TODAY">⏱️ Today / Latest (24h)</option>
                    <option value="WEEK">📆 Past 7 Days (Week)</option>
                    <option value="MONTH">🗓️ Past 30 Days (Month)</option>
                  </select>
                </div>

                {/* 2. LOCATION FILTER DROPDOWN */}
                <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5">
                  <MapPin size={14} className="text-rose-600 flex-shrink-0" />
                  <select
                    value={locationFilter}
                    onChange={e => setLocationFilter(e.target.value)}
                    className="text-xs font-bold bg-transparent outline-none pr-1 text-slate-800 cursor-pointer"
                  >
                    <option value="">📍 All Locations</option>
                    {availableLocations.map(loc => (
                      <option key={loc} value={loc}>📍 {loc}</option>
                    ))}
                  </select>
                  {locationFilter && (
                    <button
                      type="button"
                      onClick={() => setLocationFilter('')}
                      className="text-slate-400 hover:text-slate-600 text-xs px-1 cursor-pointer"
                      title="Clear location filter"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>

                {/* 3. STATUS FILTER DROPDOWN */}
                <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5">
                  <CheckCircle2 size={14} className="text-emerald-700 flex-shrink-0" />
                  <select
                    value={statusFilter}
                    onChange={e => setStatusFilter(e.target.value)}
                    className="text-xs font-bold bg-transparent outline-none pr-1 text-slate-800 cursor-pointer"
                  >
                    <option value="">All Statuses</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Resolved">Resolved</option>
                    <option value="Reopened - Dispute Under Review">Reopened Under Dispute</option>
                  </select>
                </div>

                {/* 4. GOVERNANCE / POLICY GATE FILTER */}
                <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5">
                  <ShieldAlert size={14} className="text-amber-700 flex-shrink-0" />
                  <select
                    value={policyFilter}
                    onChange={e => setPolicyFilter(e.target.value)}
                    className="text-xs font-bold bg-transparent outline-none pr-1 text-slate-800 cursor-pointer"
                  >
                    <option value="">All Routing Gates</option>
                    <option value="HUMAN_REVIEW_REQUIRED">Officer Review Required</option>
                    <option value="AUTO_ROUTED">Auto Routed</option>
                    <option value="AUTO_RESOLVED">Auto Resolved</option>
                  </select>
                </div>

                {/* RESET FILTERS */}
                {(locationFilter || statusFilter || policyFilter || timeFilter !== 'ALL') && (
                  <button
                    type="button"
                    onClick={() => {
                      setLocationFilter('');
                      setStatusFilter('');
                      setPolicyFilter('');
                      setTimeFilter('ALL');
                    }}
                    className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-lg text-xs font-bold transition cursor-pointer"
                  >
                    Reset Filters
                  </button>
                )}
              </div>
            </div>

            {/* Ticket Queue */}
            {loading ? (
              <div className="flex items-center justify-center h-32 text-slate-500">
                <RefreshCw size={20} className="animate-spin mr-2" /> Loading complaints queue...
              </div>
            ) : filteredTicketsByTime.length === 0 ? (
              <div className="text-center text-slate-600 py-16 bg-white rounded-xl border border-slate-300">
                <p className="font-bold text-base text-slate-800">No complaints found matching the selected filters.</p>
                <p className="text-xs text-slate-500 mt-1">Try clearing location, status, or time filters to view all records.</p>
                <button
                  type="button"
                  onClick={() => {
                    setLocationFilter('');
                    setStatusFilter('');
                    setPolicyFilter('');
                    setTimeFilter('ALL');
                  }}
                  className="mt-3 px-4 py-2 bg-blue-800 text-white rounded-lg text-xs font-bold hover:bg-blue-900 cursor-pointer"
                >
                  Reset All Filters
                </button>
              </div>
            ) : (
              <div className="grid gap-3.5">
                {filteredTicketsByTime.map(t => (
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
            )}
          </div>
        )}
        </>
        )}
      </div>

      {/* ── Audit Drawer ── */}
      {showAuditDrawer && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/40" onClick={() => setShowAuditDrawer(false)} />
          <div className="relative w-full max-w-md bg-white h-full shadow-2xl flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 bg-slate-900 text-white">
              <h2 className="font-bold text-sm">Official Audit Log {auditGrievanceId && `· ${auditGrievanceId}`}</h2>
              <button onClick={() => setShowAuditDrawer(false)} className="p-1 hover:bg-slate-800 rounded text-slate-300 hover:text-white cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {auditLoading ? (
                <div className="text-center text-slate-500 py-8"><RefreshCw size={16} className="animate-spin inline mr-1" /> Loading audit trail...</div>
              ) : auditLogs.length === 0 ? (
                <div className="text-center text-slate-500 py-8">No audit events recorded for this case.</div>
              ) : auditLogs.map(log => (
                <div key={log.log_id} className="bg-slate-50 rounded-lg p-3 text-sm border border-slate-200">
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`px-2 py-0.5 rounded text-xs font-bold ${
                      log.actor === 'AI_SYSTEM' || log.actor === 'SYSTEM' ? 'bg-blue-100 text-blue-900 border border-blue-200' :
                      log.actor === 'HUMAN_OFFICER' ? 'bg-slate-800 text-white' :
                      'bg-emerald-100 text-emerald-900 border border-emerald-200'
                    }`}>{log.actor === 'AI_SYSTEM' ? 'AUTOMATED_SYSTEM' : log.actor}</span>
                    <span className="text-slate-500 text-xs">{log.timestamp}</span>
                  </div>
                  <div className="font-bold text-slate-900 text-xs">{log.tool_action}</div>
                  {log.reasoning && <p className="text-slate-700 text-xs mt-1 leading-relaxed">{log.reasoning}</p>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Reassign Modal ── */}
      {reassignModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setReassignModal(null)} />
          <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-sm p-6 border border-slate-300">
            <h2 className="font-bold text-slate-900 text-base mb-1">Reassign Department</h2>
            <p className="text-xs text-slate-500 mb-4">Case ID: <strong>{reassignModal.grievance_id}</strong></p>
            <select value={targetDept} onChange={e => setTargetDept(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 mb-3 outline-none focus:ring-2 focus:ring-blue-600">
              <option value="">Select Target Department</option>
              {departments.map(d => (
                <option key={d.department_id} value={d.department_id}>{d.department_name}</option>
              ))}
            </select>
            <textarea value={officerNotes} onChange={e => setOfficerNotes(e.target.value)}
              placeholder="Officer instruction / transfer notes..." rows={3}
              className="w-full border border-slate-300 rounded-lg p-2.5 text-xs text-slate-800 mb-4 outline-none focus:ring-2 focus:ring-blue-600 resize-none" />
            <div className="flex gap-2 justify-end">
              <button onClick={() => setReassignModal(null)}
                className="px-4 py-2 text-xs font-bold border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer">Cancel</button>
              <button onClick={handleAssignSubmit}
                className="px-4 py-2 text-xs bg-blue-800 hover:bg-blue-900 text-white rounded-lg font-bold cursor-pointer shadow-xs">
                Confirm Transfer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Resolve Modal ── */}
      {resolveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setResolveModal(null)} />
          <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-sm p-6 border border-slate-300">
            <h2 className="font-bold text-slate-900 text-base mb-1">Complete Grievance Resolution</h2>
            <p className="text-xs text-slate-500 mb-4">Case ID: <strong>{resolveModal.grievance_id}</strong></p>
            <textarea value={resolutionText} onChange={e => setResolutionText(e.target.value)}
              placeholder="Record official department action taken for redressal..." rows={4}
              className="w-full border border-slate-300 rounded-lg p-2.5 text-xs text-slate-800 mb-4 outline-none focus:ring-2 focus:ring-emerald-600 resize-none font-medium" />
            <div className="flex gap-2 justify-end">
              <button onClick={() => setResolveModal(null)}
                className="px-4 py-2 text-xs font-bold border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer">Cancel</button>
              <button onClick={handleResolveSubmit}
                className="px-4 py-2 text-xs bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-bold cursor-pointer shadow-xs">
                Confirm Resolution
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Photo Zoom Modal ── */}
      {photoModalUrl && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-4 shadow-2xl relative border border-slate-300">
            <div className="flex items-center justify-between pb-3 border-b mb-3">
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
                className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-bold hover:bg-slate-800 cursor-pointer"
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
