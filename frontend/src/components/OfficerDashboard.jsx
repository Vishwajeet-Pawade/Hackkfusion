import React, { useState, useEffect } from 'react';
import { 
  ShieldAlert, ShieldCheck, AlertTriangle, Users, Clock, Filter,
  RefreshCw, CheckCircle, Eye, ArrowRight, Activity, X, ChevronRight,
  Sparkles, Layers, Lock, AlertOctagon, UserCheck
} from 'lucide-react';
import { 
  fetchLiveGrievances, confirmIncidentGroup, assignGrievance,
  updateGrievanceStatus, fetchAuditLogs, fetchDepartments
} from '../api';
import SLABacktestProof from './SLABacktestProof';

export default function OfficerDashboard({ departments = [] }) {
  const [dashboardView, setDashboardView] = useState('tickets'); // 'tickets' | 'proof'
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [policyFilter, setPolicyFilter] = useState('');
  const [selectedTicket, setSelectedTicket] = useState(null);

  // Audit Log Drawer
  const [showAuditDrawer, setShowAuditDrawer] = useState(false);
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditGrievanceId, setAuditGrievanceId] = useState('');

  // Reassign Modal
  const [reassignModal, setReassignModal] = useState(null);
  const [targetDept, setTargetDept] = useState('');
  const [officerNotes, setOfficerNotes] = useState('');

  // Resolution Modal
  const [resolveModal, setResolveModal] = useState(null);
  const [resolutionText, setResolutionText] = useState('');

  const loadTickets = async () => {
    setLoading(true);
    try {
      const params = {};
      if (statusFilter) params.status = statusFilter;
      if (policyFilter) params.policy_status = policyFilter;
      const data = await fetchLiveGrievances(params);
      setTickets(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const loadAuditLogs = async (gid = '') => {
    setAuditLoading(true);
    try {
      const data = await fetchAuditLogs(gid ? { grievance_id: gid } : {});
      setAuditLogs(data);
    } catch (err) {
      console.error(err);
    } finally {
      setAuditLoading(false);
    }
  };

  useEffect(() => {
    loadTickets();
  }, [statusFilter, policyFilter]);

  const handleOpenAudit = (gid = '') => {
    setAuditGrievanceId(gid);
    loadAuditLogs(gid);
    setShowAuditDrawer(true);
  };

  const handleConfirmGroup = async (ticket) => {
    try {
      const targetGroup = ticket.suggested_incident_id || `INC-${ticket.grievance_id}`;
      await confirmIncidentGroup(ticket.grievance_id, {
        incident_group_id: targetGroup
      });
      alert(`Cluster ${targetGroup} confirmed without deleting or merging records!`);
      loadTickets();
    } catch (err) {
      console.error(err);
      alert('Failed to confirm group.');
    }
  };

  const handleAssignSubmit = async () => {
    if (!reassignModal || !targetDept) return;
    try {
      await assignGrievance(reassignModal.grievance_id, {
        department_id: targetDept,
        officer_notes: officerNotes
      });
      setReassignModal(null);
      setTargetDept('');
      setOfficerNotes('');
      loadTickets();
    } catch (err) {
      console.error(err);
      alert('Failed to assign grievance.');
    }
  };

  const handleResolveSubmit = async () => {
    if (!resolveModal || !resolutionText.trim()) return;
    try {
      await updateGrievanceStatus(resolveModal.grievance_id, {
        status: 'Resolved',
        actor: 'HUMAN_OFFICER',
        resolution_text: resolutionText
      });
      setResolveModal(null);
      setResolutionText('');
      loadTickets();
    } catch (err) {
      console.error(err);
      alert('Failed to resolve grievance.');
    }
  };

  // Metrics
  const totalCount = tickets.length;
  const autoRoutedCount = tickets.filter(t => t.policy_gate_status === 'AUTO_ROUTED').length;
  const humanReviewCount = tickets.filter(t => t.policy_gate_status === 'HUMAN_REVIEW_REQUIRED').length;
  // SLA Timeliness & Risk Metrics (mutually exclusive)
  const overdueCount = tickets.filter(t => Boolean(t.is_overdue)).length;
  const predictedRiskCount = tickets.filter(t => !t.is_overdue && (t.sla_alert_tier === 'RED' || t.sla_alert_tier === 'ORANGE')).length;
  const greenYellowCount = tickets.filter(t => !t.is_overdue && (t.sla_alert_tier === 'GREEN' || t.sla_alert_tier === 'YELLOW' || !t.sla_alert_tier)).length;
  const duplicateAlertCount = tickets.filter(t => t.suggested_incident_id).length;

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center space-x-2">
            <span>District Grievance Officer Dashboard</span>
            <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-slate-200 text-slate-700">
              Live Evaluation
            </span>
          </h1>
          <p className="text-sm text-slate-500">
            Real-time multi-agent triage, policy gate validation, duplicate cluster review, and SLA tracking.
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={() => handleOpenAudit('')}
            className="px-4 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl text-sm font-semibold transition flex items-center space-x-2 shadow-sm"
          >
            <Activity className="w-4 h-4" />
            <span>Audit Trail Drawer</span>
          </button>

          <button
            onClick={loadTickets}
            className="p-2.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl transition shadow-sm"
            title="Refresh Tickets"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Sub-tab Navigation */}
      <div className="flex items-center space-x-2 border-b border-slate-200 pb-3">
        <button
          onClick={() => setDashboardView('tickets')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center space-x-2 ${
            dashboardView === 'tickets'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Live Grievances & Triage ({tickets.length})</span>
        </button>

        <button
          onClick={() => setDashboardView('proof')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center space-x-2 ${
            dashboardView === 'proof'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Sparkles className="w-4 h-4 text-amber-300" />
          <span>Proof: SLA Weather Backtest</span>
          <span className="px-2 py-0.5 text-[10px] font-extrabold bg-amber-400 text-slate-900 rounded-full">
            75/25 Split
          </span>
        </button>
      </div>

      {dashboardView === 'proof' ? (
        <SLABacktestProof />
      ) : (
        <>
          {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-xs font-semibold text-slate-500 block truncate">Total Live Tickets</span>
          <span className="text-2xl font-bold text-slate-900 mt-1 block">{totalCount}</span>
          <span className="text-[10px] text-slate-400 mt-0.5 block">Active queue</span>
        </div>
        <div className="bg-emerald-50/70 p-3.5 rounded-xl border border-emerald-200 shadow-sm">
          <span className="text-xs font-semibold text-emerald-800 block truncate">Auto-Routed</span>
          <span className="text-2xl font-bold text-emerald-700 mt-1 block">{autoRoutedCount}</span>
          <span className="text-[10px] text-emerald-600 mt-0.5 block">Gate passed</span>
        </div>
        <div className="bg-amber-50/70 p-3.5 rounded-xl border border-amber-200 shadow-sm">
          <span className="text-xs font-semibold text-amber-800 block truncate">Human Review</span>
          <span className="text-2xl font-bold text-amber-700 mt-1 block">{humanReviewCount}</span>
          <span className="text-[10px] text-amber-600 mt-0.5 block">Policy exception</span>
        </div>
        <div className="bg-rose-50/70 p-3.5 rounded-xl border border-rose-300 shadow-sm">
          <span className="text-xs font-semibold text-rose-900 block truncate">Overdue (Breached)</span>
          <span className="text-2xl font-bold text-rose-700 mt-1 block">{overdueCount}</span>
          <span className="text-[10px] text-rose-600 mt-0.5 block">Past SLA deadline</span>
        </div>
        <div className="bg-orange-50/70 p-3.5 rounded-xl border border-orange-300 shadow-sm">
          <span className="text-xs font-semibold text-orange-900 block truncate">Predicted Risk</span>
          <span className="text-2xl font-bold text-orange-700 mt-1 block">{predictedRiskCount}</span>
          <span className="text-[10px] text-orange-700 mt-0.5 block">Orange + Red tier</span>
        </div>
        <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-xs font-semibold text-slate-700 block truncate">Green / Yellow</span>
          <span className="text-2xl font-bold text-slate-800 mt-1 block">{greenYellowCount}</span>
          <span className="text-[10px] text-slate-500 mt-0.5 block">No elevated risk / low</span>
        </div>
        <div className="bg-teal-50/70 p-3.5 rounded-xl border border-teal-200 shadow-sm col-span-2 sm:col-span-1">
          <span className="text-xs font-semibold text-teal-800 block truncate">Duplicate Clusters</span>
          <span className="text-2xl font-bold text-teal-700 mt-1 block">{duplicateAlertCount}</span>
          <span className="text-[10px] text-teal-600 mt-0.5 block">RAG linked cases</span>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-4 text-xs font-medium">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-slate-500 font-semibold flex items-center space-x-1">
            <Filter className="w-3.5 h-3.5" />
            <span>Filter By:</span>
          </span>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 border border-slate-300 rounded-lg text-slate-700 outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="">All Statuses</option>
            <option value="In Progress">In Progress</option>
            <option value="Pending Review">Pending Review</option>
            <option value="Assigned">Assigned</option>
            <option value="Resolved">Resolved</option>
            <option value="Dispute">Disputed</option>
          </select>

          <select
            value={policyFilter}
            onChange={(e) => setPolicyFilter(e.target.value)}
            className="px-3 py-1.5 border border-slate-300 rounded-lg text-slate-700 outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="">All Policy Decisions</option>
            <option value="AUTO_ROUTED">AUTO_ROUTED</option>
            <option value="HUMAN_REVIEW_REQUIRED">HUMAN_REVIEW_REQUIRED</option>
            <option value="AUTO_RESOLVED">AUTO_RESOLVED</option>
          </select>
        </div>

        <span className="text-slate-400">
          Showing {tickets.length} tickets
        </span>
      </div>

      {/* Tickets List */}
      <div className="space-y-4">
        {tickets.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-500">
            No live grievances matching current filters.
          </div>
        ) : (
          tickets.map((t) => {
            const isSensitive = t.sensitive;
            const isIdentityHiding = t.identity_hiding;
            const hasDuplicateSuggestion = Boolean(t.suggested_incident_id);
            const isOverdue = Boolean(t.is_overdue);
            const isElapsedHigh = (t.elapsed_ratio !== null && t.elapsed_ratio !== undefined) ? (t.elapsed_ratio >= 0.75) : Boolean(t.sla_breach_risk);

            return (
              <div 
                key={t.grievance_id}
                className={`bg-white rounded-2xl border transition-all shadow-sm p-6 space-y-4 ${
                  isOverdue ? 'border-l-4 border-l-rose-600' :
                  t.sla_alert_tier === 'RED' ? 'border-l-4 border-l-red-500' :
                  t.sla_alert_tier === 'ORANGE' ? 'border-l-4 border-l-amber-500' :
                  t.sla_alert_tier === 'YELLOW' ? 'border-l-4 border-l-yellow-400' :
                  isSensitive ? 'border-l-4 border-l-purple-500' : 'border-slate-200'
                }`}
              >
                {/* Header row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div className="flex items-center space-x-3">
                    <span className="font-bold text-base text-slate-900 tracking-tight">{t.grievance_id}</span>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                      t.priority === 'CRITICAL' ? 'bg-rose-100 text-rose-800' :
                      t.priority === 'HIGH' ? 'bg-amber-100 text-amber-800' :
                      'bg-slate-100 text-slate-700'
                    }`}>
                      {t.priority}
                    </span>
                    <span className="text-xs text-slate-500">{t.submission_date}</span>
                  </div>

                  <div className="flex items-center space-x-2">
                    {/* Policy Gate Badge */}
                    <span className={`px-3 py-1 rounded-full text-xs font-bold flex items-center space-x-1.5 ${
                      t.policy_gate_status === 'AUTO_ROUTED' ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' :
                      t.policy_gate_status === 'HUMAN_REVIEW_REQUIRED' ? 'bg-amber-100 text-amber-800 border border-amber-300' :
                      'bg-blue-100 text-blue-800 border border-blue-300'
                    }`}>
                      {t.policy_gate_status === 'AUTO_ROUTED' ? <ShieldCheck className="w-3.5 h-3.5" /> : <ShieldAlert className="w-3.5 h-3.5" />}
                      <span>Policy: {t.policy_gate_status}</span>
                    </span>

                    {/* Confidence Badge */}
                    <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold border border-slate-200">
                      AI Conf: {Math.round((t.ai_confidence || 0.9) * 100)}%
                    </span>
                  </div>
                </div>

                {/* Main Content Details */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {/* Left 2 cols: Complaint text & AI Summary */}
                  <div className="md:col-span-2 space-y-3">
                    <div>
                      <span className="text-xs font-semibold text-slate-400 uppercase tracking-wide block mb-1">
                        Citizen Complaint (PII-Masked where configured)
                      </span>
                      <p className="text-sm font-medium text-slate-800 bg-slate-50 p-3 rounded-xl border border-slate-100">
                        {t.complaint_text}
                      </p>
                    </div>

                    {/* AI Policy Reasoning */}
                    <div className="bg-amber-50/50 p-3 rounded-xl border border-amber-200/70 text-xs text-slate-700">
                      <span className="font-bold text-amber-900 block mb-0.5">Policy Gate Evaluation Reasoning:</span>
                      <p>{t.policy_gate_reason}</p>
                    </div>

                    {/* Duplicate Suggestion Alert */}
                    {hasDuplicateSuggestion && (
                      <div className="bg-teal-50 border border-teal-200 p-3.5 rounded-xl flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center space-x-2 text-teal-900">
                          <Layers className="w-4 h-4 text-teal-700 flex-shrink-0" />
                          <div>
                            <span className="font-bold">Duplicate Cluster Detected: </span>
                            <span>Open ticket in {t.broad_location_taluka} matches suggested incident group </span>
                            <span className="font-mono font-bold bg-teal-200 px-1.5 py-0.5 rounded">{t.suggested_incident_id}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleConfirmGroup(t)}
                          className="px-3 py-1.5 bg-teal-700 hover:bg-teal-800 text-white font-bold rounded-lg transition shadow-sm flex items-center space-x-1 whitespace-nowrap"
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                          <span>Confirm Group</span>
                        </button>
                      </div>
                    )}

                    {/* Dispute Banner if reopened */}
                    {t.dispute_count > 0 && (
                      <div className="bg-rose-50 border border-rose-300 p-3 rounded-xl text-xs text-rose-900">
                        <span className="font-bold flex items-center space-x-1 mb-1">
                          <AlertTriangle className="w-4 h-4 text-rose-600" />
                          <span>Citizen Dispute Active (Count: {t.dispute_count})</span>
                        </span>
                        <p className="text-rose-800">Reason: {t.dispute_reason}</p>
                      </div>
                    )}

                    {/* Phase 4: SLA Pre-Mortem Breach Analysis Box */}
                    {(t.sla_alert_tier === 'ORANGE' || t.sla_alert_tier === 'RED' || t.sla_alert_tier === 'OVERDUE' || t.sla_premortem_explanation) && (
                      <div className={`p-4 rounded-xl border text-xs shadow-sm transition-all ${
                        t.sla_alert_tier === 'RED' || t.sla_alert_tier === 'OVERDUE'
                          ? 'bg-rose-50/70 border-rose-300 text-rose-950'
                          : 'bg-amber-50/70 border-amber-300 text-amber-950'
                      }`}>
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2 pb-2 border-b border-black/5">
                          <div className="flex items-center space-x-2 font-bold">
                            <AlertTriangle className={`w-4 h-4 ${t.sla_alert_tier === 'RED' || t.sla_alert_tier === 'OVERDUE' ? 'text-rose-600' : 'text-amber-600'}`} />
                            <span className="font-extrabold uppercase tracking-wide text-xs">
                              [ESTIMATE] Pre-Mortem Breach Analysis
                            </span>
                          </div>
                          <div className="flex items-center space-x-2">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              t.sla_alert_tier === 'RED' ? 'bg-rose-200 text-rose-900' :
                              t.sla_alert_tier === 'OVERDUE' ? 'bg-red-800 text-white' :
                              'bg-amber-200 text-amber-900'
                            }`}>
                              Tier: {t.sla_alert_tier || 'ORANGE'}
                            </span>
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white border border-slate-200 font-semibold text-slate-600">
                              Model: {t.sla_premortem_actor || t.premortem_actor || 'Pending'}
                            </span>
                          </div>
                        </div>
                        
                        <p className="leading-relaxed font-medium text-slate-800 mb-2.5">
                          {t.sla_premortem_explanation || (
                            t.sla_sample_size
                              ? `[ESTIMATE] Based on ${t.sla_sample_size} resolved cases showing historical delay patterns, this grievance has elevated risk of delay. Recommended Action: Review with the responsible department (${t.department_id || 'responsible department'}), confirm an assigned owner, and set an agreed completion date.`
                              : `[ESTIMATE] Based on historical empirical delay patterns and elapsed SLA time, this grievance has elevated risk of delay. Recommended Action: Review with the responsible department (${t.department_id || 'responsible department'}), confirm an assigned owner, and set an agreed completion date.`
                          )}
                        </p>

                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 pt-2 border-t border-black/5">
                          <span><strong>Delay Risk:</strong> {t.sla_risk_score !== null && t.sla_risk_score !== undefined ? `${(t.sla_risk_score * 100).toFixed(1)}%` : 'Elevated'}</span>
                          <span><strong>Sample Size:</strong> {t.sla_sample_size !== null && t.sla_sample_size !== undefined ? `${t.sla_sample_size} cases` : 'N/A'}</span>
                          <span><strong>Evidence Level:</strong> {t.sla_fallback_level || 'L3_category'}</span>
                          <span className="text-[10px] text-slate-400 italic">Predictive advisory only</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Right col: Governance & SLA Status */}
                  <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
                    <div>
                      <span className="text-slate-400 font-semibold block">Citizen Identity:</span>
                      <p className="font-bold text-slate-800 mt-0.5 flex items-center space-x-1">
                        {isIdentityHiding ? (
                          <span className="text-purple-700 font-bold flex items-center space-x-1">
                            <Lock className="w-3.5 h-3.5" />
                            <span>[ANONYMOUS_CITIZEN] (Protected)</span>
                          </span>
                        ) : (
                          <span>{t.citizen_name || 'Standard Citizen'}</span>
                        )}
                      </p>
                    </div>

                    <div>
                      <span className="text-slate-400 font-semibold block">Taluka & Locality:</span>
                      <p className="font-semibold text-slate-800 mt-0.5">{t.broad_location_taluka}, {t.broad_location_locality}</p>
                    </div>

                    <div>
                      <span className="text-slate-400 font-semibold block">Assigned Department:</span>
                      <p className="font-bold text-emerald-800 mt-0.5">{t.department_id || 'D001'}</p>
                    </div>

                    {/* SLA Monitor */}
                    <div className="pt-2 border-t border-slate-200 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-600">SLA Due Date:</span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          t.sla_alert_tier === 'RED' ? 'bg-rose-600 text-white animate-pulse' :
                          t.sla_alert_tier === 'ORANGE' ? 'bg-amber-500 text-white' :
                          t.sla_alert_tier === 'YELLOW' ? 'bg-yellow-400 text-slate-900' :
                          'bg-emerald-100 text-emerald-800'
                        }`}>
                          {t.sla_alert_tier || 'GREEN'}
                        </span>
                      </div>
                      <p className="font-mono font-semibold text-slate-800">{t.sla_due_date || 'Within SLA'}</p>
                      {t.sla_risk_score !== null && t.sla_risk_score !== undefined && (
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span>Delay Risk (ESTIMATE):</span>
                          <span className="font-bold font-mono text-slate-800">{(t.sla_risk_score * 100).toFixed(1)}%</span>
                        </div>
                      )}
                      {isOverdue ? (
                        <p className="text-rose-600 font-bold text-[11px]">SLA Breached - Action Overdue</p>
                      ) : isElapsedHigh ? (
                        <p className="text-amber-600 font-bold text-[11px]">Elapsed time &gt;= 75% of {t.sla_days} days SLA</p>
                      ) : null}
                    </div>

                    {/* Action Buttons */}
                    <div className="pt-2 border-t border-slate-200 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setReassignModal(t);
                          setTargetDept(t.department_id || 'D001');
                        }}
                        className="flex-1 py-1.5 px-2 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-semibold rounded-lg text-center"
                      >
                        Reassign
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setResolveModal(t);
                          setResolutionText('');
                        }}
                        className="flex-1 py-1.5 px-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg text-center shadow-sm"
                      >
                        Resolve
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOpenAudit(t.grievance_id)}
                        className="w-full py-1.5 px-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold rounded-lg text-center"
                      >
                        View Audit Trace
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
      </>
      )}

      {/* Audit Log Sliding Drawer */}
      {showAuditDrawer && (
        <div className="fixed inset-0 z-50 bg-black/40 flex justify-end">
          <div className="bg-white w-full max-w-2xl h-full shadow-2xl p-6 overflow-y-auto space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center space-x-2">
                <Activity className="w-5 h-5 text-indigo-600" />
                <h2 className="font-bold text-slate-900 text-lg">System Audit Log Trail</h2>
                {auditGrievanceId && (
                  <span className="font-mono text-xs bg-slate-100 px-2 py-0.5 rounded text-slate-700">
                    {auditGrievanceId}
                  </span>
                )}
              </div>
              <button
                onClick={() => setShowAuditDrawer(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-500">
              Chronological agent trace record compatible with LangSmith and Langfuse public evaluation.
            </p>

            {auditLoading ? (
              <div className="py-12 text-center text-slate-400">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2" />
                <span>Loading audit trail...</span>
              </div>
            ) : auditLogs.length === 0 ? (
              <div className="py-12 text-center text-slate-400">No logs found.</div>
            ) : (
              <div className="space-y-3">
                {auditLogs.map((log) => (
                  <div key={log.log_id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <span className={`px-2 py-0.5 rounded font-bold uppercase text-[10px] ${
                          log.actor === 'AI_SYSTEM' ? 'bg-emerald-100 text-emerald-800' :
                          log.actor === 'HUMAN_OFFICER' ? 'bg-blue-100 text-blue-800' : 'bg-purple-100 text-purple-800'
                        }`}>
                          {log.actor}
                        </span>
                        <span className="font-mono font-semibold text-slate-800">{log.tool_action}</span>
                      </div>
                      <span className="text-slate-400 text-[11px]">{log.timestamp}</span>
                    </div>

                    <p className="text-slate-700">{log.reasoning}</p>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-200/60">
                      <span>Policy Rule: <strong className="text-slate-700">{log.policy_rule}</strong></span>
                      {log.confidence && <span>Conf: {Math.round(log.confidence * 100)}%</span>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Reassign Modal */}
      {reassignModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="font-bold text-slate-900 text-base">Reassign Grievance: {reassignModal.grievance_id}</h3>
            
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Target Department:</label>
              <select
                value={targetDept}
                onChange={(e) => setTargetDept(e.target.value)}
                className="w-full p-2.5 border border-slate-300 rounded-lg text-xs outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {departments.map((d) => (
                  <option key={d.department_id} value={d.department_id}>
                    {d.department_id} - {d.department_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Officer Notes:</label>
              <textarea
                rows={3}
                value={officerNotes}
                onChange={(e) => setOfficerNotes(e.target.value)}
                placeholder="Reason for reassignment..."
                className="w-full p-2.5 border border-slate-300 rounded-lg text-xs outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="flex justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setReassignModal(null)}
                className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs font-medium hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAssignSubmit}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition shadow"
              >
                Confirm Reassignment
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Resolve Modal */}
      {resolveModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="font-bold text-slate-900 text-base">Mark Grievance Resolved: {resolveModal.grievance_id}</h3>
            <p className="text-xs text-slate-500">Provide official field inspection and action notes for citizen records.</p>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Official Resolution Text:</label>
              <textarea
                rows={3}
                value={resolutionText}
                onChange={(e) => setResolutionText(e.target.value)}
                placeholder="Details of repair or action taken..."
                className="w-full p-2.5 border border-slate-300 rounded-lg text-xs outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="flex justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setResolveModal(null)}
                className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs font-medium hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleResolveSubmit}
                disabled={!resolutionText.trim()}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition shadow disabled:bg-slate-300"
              >
                Confirm Resolution
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
