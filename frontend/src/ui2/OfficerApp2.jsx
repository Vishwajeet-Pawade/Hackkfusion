import React, { useState, useEffect, useMemo } from 'react';
import GovShell from './GovShell';
import HotspotMap from '../components/HotspotMap';
import PerformanceTracker from '../components/PerformanceTracker';
import ActionCenter from '../components/ActionCenter';
import SLABacktestProof from '../components/SLABacktestProof';
import EvidenceCard from '../components/EvidenceCard';
import ComplaintReceiptModal from '../components/ComplaintReceiptModal';
import OfficerAccountModal from '../components/OfficerAccountModal';
import LocationDetailsModal from '../components/LocationDetailsModal';
import {
  fetchLiveGrievances, fetchComplaintTimeline, updateGrievanceStatus,
  assignGrievance, addTimelineMilestone, createInfoRequest, fetchClusterReport,
  downloadWeeklyReport, confirmIncidentGroup, releaseFlaggedGrievance,
  executeActions, fetchAuditLogs, fetchNotifications
} from '../api';
import {
  getDeadlinePhrase, getDeadlineColorClass, getPlainStatusLabel,
  getStatusColorClass, isTicketResolved, isAwaitingConfirmation
} from './ui2Helpers';

const OFFICER_NAV = [
  { id: 'home', label: 'Home' },
  { id: 'complaints', label: 'Complaints' },
  { id: 'groups', label: 'Duplicate Groups' },
  { id: 'map', label: 'Map' },
  {
    id: 'reports-menu',
    label: 'Reports',
    children: [
      { id: 'reports', label: 'Weekly report' },
      { id: 'actions', label: 'Action Center' },
      { id: 'backtest', label: 'Prediction Accuracy Report' },
      { id: 'audit', label: 'Audit entries' },
    ],
  },
  { id: 'performance', label: 'Performance' },
  { id: 'alerts', label: 'Alerts' },
];

export default function OfficerApp2({ currentUser, departments = [], onLogout }) {
  const [nav, setNav] = useState('home');
  const [tickets, setTickets] = useState([]);
  const [clusters, setClusters] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [showProfile, setShowProfile] = useState(false);
  const [showReceiptFor, setShowReceiptFor] = useState(null);
  const [showLocationFor, setShowLocationFor] = useState(null);

  // Complaints filter
  const [search, setSearch] = useState('');
  const [filterKind, setFilterKind] = useState('all'); // all | open | due_soon | overdue | review | resolved

  // Detail & single Take action form
  const [selected, setSelected] = useState(null);
  const [timeline, setTimeline] = useState([]);
  const [actionType, setActionType] = useState('resolve'); // resolve | progress | reassign | note | info | reopen
  const [actionNote, setActionNote] = useState('');
  const [reassignDept, setReassignDept] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [list, cl, al, notif] = await Promise.all([
        fetchLiveGrievances(),
        fetchClusterReport(2).catch(() => ({ clusters: [] })),
        fetchAuditLogs({ limit: 80 }).catch(() => []),
        fetchNotifications().catch(() => ({ notifications: [] })),
      ]);
      const safe = Array.isArray(list) ? list : [];
      const deptFiltered = currentUser?.role === 'officer' && currentUser?.department_id
        ? safe.filter((t) => t.department_id === currentUser.department_id)
        : safe;
      setTickets(deptFiltered);
      setClusters(Array.isArray(cl?.clusters) ? cl.clusters : []);
      setAuditLogs(Array.isArray(al) ? al : []);
      setAlerts(Array.isArray(notif?.notifications) ? notif.notifications : []);
    } catch (err) {
      setError(err?.message || 'Unable to load complaints.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [currentUser?.department_id]);

  const counts = useMemo(() => {
    const open = tickets.filter((t) => !isTicketResolved(t) && !isAwaitingConfirmation(t)).length;
    const due_soon = tickets.filter((t) => !isTicketResolved(t) && (t.sla_alert_tier === 'ORANGE' || getDeadlinePhrase(t) === 'Due today')).length;
    const overdue = tickets.filter((t) => !isTicketResolved(t) && getDeadlinePhrase(t).startsWith('Overdue')).length;
    const review = tickets.filter((t) => t.policy_gate_status === 'HUMAN_REVIEW_REQUIRED' || t.status === 'Flagged - Spam Review').length;
    const resolved = tickets.filter((t) => isTicketResolved(t)).length;
    return { all: tickets.length, open, due_soon, overdue, review, resolved };
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      if (filterKind === 'open' && (isTicketResolved(t) || isAwaitingConfirmation(t))) return false;
      if (filterKind === 'due_soon' && (isTicketResolved(t) || !(t.sla_alert_tier === 'ORANGE' || getDeadlinePhrase(t) === 'Due today'))) return false;
      if (filterKind === 'overdue' && (isTicketResolved(t) || !getDeadlinePhrase(t).startsWith('Overdue'))) return false;
      if (filterKind === 'review' && !(t.policy_gate_status === 'HUMAN_REVIEW_REQUIRED' || t.status === 'Flagged - Spam Review')) return false;
      if (filterKind === 'resolved' && !isTicketResolved(t)) return false;
      if (q) {
        const hay = [t.grievance_id, t.complaint_text, t.original_text, t.broad_location_taluka, t.category].filter(Boolean).join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tickets, search, filterKind]);

  const openDetail = async (ticket) => {
    setSelected(ticket);
    setNotice('');
    setActionNote('');
    setNav('detail');
    try {
      const tl = await fetchComplaintTimeline(ticket.grievance_id, 'officer');
      setTimeline(Array.isArray(tl) ? tl : []);
    } catch {
      setTimeline([]);
    }
  };

  const handleTakeAction = async (e) => {
    e.preventDefault();
    if (!selected || submitting) return;
    if (actionType !== 'progress' && !actionNote.trim()) {
      setError('Please enter a note or reason before submitting.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const gid = selected.grievance_id;
      if (actionType === 'resolve') {
        await updateGrievanceStatus(gid, { status: 'Resolved', actor: 'HUMAN_OFFICER', resolution_text: actionNote.trim() });
        setNotice(`Action saved: ${gid} marked as fixed (awaiting citizen confirmation).`);
      } else if (actionType === 'progress') {
        await updateGrievanceStatus(gid, { status: 'In Progress', actor: 'HUMAN_OFFICER', resolution_text: actionNote.trim() || undefined });
        setNotice(`Action saved: ${gid} marked In progress.`);
      } else if (actionType === 'reassign') {
        if (!reassignDept) {
          setError('Please choose a department to reassign.');
          setSubmitting(false);
          return;
        }
        await assignGrievance(gid, { department_id: reassignDept, officer_notes: actionNote.trim() });
        setNotice(`Action saved: ${gid} reassigned.`);
      } else if (actionType === 'note') {
        await addTimelineMilestone(gid, {
          stage_name: 'Officer update',
          new_status: selected.status || 'In Progress',
          description: actionNote.trim(),
          remarks: actionNote.trim(),
          is_public: true,
        });
        setNotice(`Action saved: update added to ${gid}.`);
      } else if (actionType === 'info') {
        await createInfoRequest(gid, { type: 'DETAILS', note: actionNote.trim() });
        setNotice(`Action saved: reply requested from citizen on ${gid}.`);
      } else if (actionType === 'reopen') {
        await updateGrievanceStatus(gid, { status: 'Reopened', actor: 'HUMAN_OFFICER', dispute_reason: actionNote.trim() });
        setNotice(`Action saved: ${gid} reopened.`);
      } else if (actionType === 'confirm_group') {
        const target = selected.suggested_incident_id || `INC-${gid}`;
        await confirmIncidentGroup(gid, { incident_group_id: target });
        setNotice(`Action saved: duplicate group ${target} confirmed for ${gid}.`);
      } else if (actionType === 'release_spam') {
        await releaseFlaggedGrievance(gid);
        setNotice(`Action saved: ${gid} released from spam hold.`);
      } else if (actionType === 'execute_actions') {
        await executeActions(gid, { language: selected.detected_language || 'mr', force_webhook: true });
        setNotice(`Action saved: autonomous actions executed for ${gid}.`);
      }
      setActionNote('');
      await loadData();
      const tl = await fetchComplaintTimeline(gid, 'officer').catch(() => []);
      setTimeline(Array.isArray(tl) ? tl : []);
    } catch (err) {
      setError(err?.message || 'Unable to save action.');
    } finally {
      setSubmitting(false);
    }
  };

  const renderContent = () => {
    if (nav === 'home') {
      const rows = [
        ['Total complaints', counts.all, 'all'],
        ['Open', counts.open, 'open'],
        ['Due soon', counts.due_soon, 'due_soon'],
        ['Overdue', counts.overdue, 'overdue'],
        ['Needs review', counts.review, 'review'],
        ['Resolved', counts.resolved, 'resolved'],
      ];
      return (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-6">
          <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)]">Complaints at a glance</h1>
          {error && <p role="alert" className="text-sm text-[var(--ux4g-text-error-default, #991b1b)] font-semibold">{error}</p>}
          {loading ? (
            <div className="h-40 bg-[var(--ux4g-color-primary-50)] rounded-[4px] animate-pulse" />
          ) : (
            <div className="max-w-xl border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] overflow-hidden">
              <table className="w-full text-sm text-left">
                <thead className="bg-[var(--ux4g-color-primary-50)] border-b border-[var(--ux4g-border-color-neutral-subtle)] text-[var(--ux4g-color-primary-800)]">
                  <tr>
                    <th className="py-3 px-4 font-bold">Category</th>
                    <th className="py-3 px-4 font-bold text-right">Count</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ux4g-border-color-neutral-subtle)]">
                  {rows.map(([label, val, kind]) => (
                    <tr key={kind} className="hover:bg-[var(--ux4g-color-primary-50)]/50">
                      <td className="py-3 px-4 font-medium">{label}</td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        <button
                          type="button"
                          onClick={() => { setFilterKind(kind); setNav('complaints'); }}
                          className="text-[var(--ux4g-color-primary-600)] font-bold underline cursor-pointer"
                        >
                          {val}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      );
    }

    if (nav === 'complaints') {
      return (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-5">
          <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)]">Complaints</h1>

          <div className="p-4 bg-[var(--ux4g-color-primary-50)] border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div className="sm:col-span-2">
              <label htmlFor="off2-search" className="block text-sm font-bold text-[var(--ux4g-text-neutral-primary)] mb-1">Search complaints</label>
              <input
                id="off2-search"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Complaint number, subject, taluka, or category"
                className="w-full min-h-[44px] px-3 py-2 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] bg-white text-sm"
              />
            </div>
            <div>
              <label htmlFor="off2-filter" className="block text-sm font-bold text-[var(--ux4g-text-neutral-primary)] mb-1">Show</label>
              <select
                id="off2-filter"
                value={filterKind}
                onChange={(e) => setFilterKind(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] bg-white text-sm"
              >
                <option value="all">All ({counts.all})</option>
                <option value="open">Open ({counts.open})</option>
                <option value="due_soon">Due soon ({counts.due_soon})</option>
                <option value="overdue">Overdue ({counts.overdue})</option>
                <option value="review">Needs review ({counts.review})</option>
                <option value="resolved">Resolved ({counts.resolved})</option>
              </select>
            </div>
          </div>

          {filteredTickets.length === 0 ? (
            <p className="text-sm text-[var(--ux4g-text-neutral-secondary)]">No complaints match this filter.</p>
          ) : (
            <div className="overflow-x-auto border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px]">
              <table className="w-full text-left border-collapse text-sm">
                <thead className="bg-[var(--ux4g-color-primary-50)] border-b border-[var(--ux4g-border-color-neutral-subtle)] text-[var(--ux4g-color-primary-800)]">
                  <tr>
                    <th className="py-3 px-4 font-bold">Number</th>
                    <th className="py-3 px-4 font-bold">Summary</th>
                    <th className="py-3 px-4 font-bold">Category</th>
                    <th className="py-3 px-4 font-bold">Location</th>
                    <th className="py-3 px-4 font-bold">Deadline</th>
                    <th className="py-3 px-4 font-bold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ux4g-border-color-neutral-subtle)]">
                  {filteredTickets.map((t) => (
                    <tr key={t.grievance_id} className="hover:bg-[var(--ux4g-color-primary-50)]/40">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openDetail(t)}
                          className="font-mono font-bold text-[var(--ux4g-color-primary-600)] underline cursor-pointer"
                        >
                          {t.grievance_id}
                        </button>
                      </td>
                      <td className="py-3 px-4 max-w-sm truncate">{t.ai_summary || t.complaint_text}</td>
                      <td className="py-3 px-4">{t.category || '—'}</td>
                      <td className="py-3 px-4">{t.sensitive || t.identity_hiding ? '[Hidden]' : (t.broad_location_taluka || '—')}</td>
                      <td className={`py-3 px-4 whitespace-nowrap ${getDeadlineColorClass(t)}`}>{getDeadlinePhrase(t)}</td>
                      <td className={`py-3 px-4 whitespace-nowrap ${getStatusColorClass(t.status)}`}>{getPlainStatusLabel(t.status)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      );
    }

    if (nav === 'detail' && selected) {
      const isProtected = Boolean(selected.sensitive || selected.identity_hiding);
      return (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <button
                type="button"
                onClick={() => setNav('complaints')}
                className="text-sm font-semibold text-[var(--ux4g-color-primary-600)] hover:underline cursor-pointer mb-1 block"
              >
                &larr; Back to Complaints
              </button>
              <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)] font-mono">{selected.grievance_id}</h1>
            </div>
            <span className={`text-sm font-bold ${getStatusColorClass(selected.status)}`}>{getPlainStatusLabel(selected.status)}</span>
          </div>

          {notice && (
            <div role="status" className="p-3 bg-[var(--ux4g-color-primary-50)] border border-[var(--ux4g-text-success-default, #166534)] text-sm font-semibold rounded-[4px]">
              {notice}
            </div>
          )}
          {error && (
            <div role="alert" className="p-3 bg-[var(--ux4g-bg-warning-soft, #fffbeb)] border border-[var(--ux4g-text-error-default, #991b1b)] text-[var(--ux4g-text-error-default, #991b1b)] text-sm font-semibold rounded-[4px]">
              {error}
            </div>
          )}
          {isProtected && (
            <div className="p-3.5 bg-[var(--ux4g-bg-warning-soft, #fffbeb)] border border-[var(--ux4g-text-warning-default, #92400e)] text-sm font-bold text-[var(--ux4g-text-neutral-primary)] rounded-[4px]">
              Identity hidden - human decision required.
            </div>
          )}

          {/* Label-value details table */}
          <div className="overflow-x-auto border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px]">
            <table className="w-full text-sm text-left">
              <tbody className="divide-y divide-[var(--ux4g-border-color-neutral-subtle)]">
                <tr><th className="py-2.5 px-4 bg-[var(--ux4g-color-primary-50)] w-52 font-bold">Citizen</th><td className="py-2.5 px-4">{isProtected ? '[Hidden]' : (selected.citizen_name || 'Citizen')}</td></tr>
                <tr><th className="py-2.5 px-4 bg-[var(--ux4g-color-primary-50)] font-bold">Contact</th><td className="py-2.5 px-4 font-mono">{isProtected ? '[Hidden]' : (selected.citizen_contact || 'Not provided')}</td></tr>
                <tr><th className="py-2.5 px-4 bg-[var(--ux4g-color-primary-50)] font-bold">Category</th><td className="py-2.5 px-4">{selected.category || '—'}</td></tr>
                <tr><th className="py-2.5 px-4 bg-[var(--ux4g-color-primary-50)] font-bold">Location</th><td className="py-2.5 px-4">{isProtected ? '[Hidden]' : [selected.broad_location_locality, selected.broad_location_taluka].filter(Boolean).join(', ') || '—'}</td></tr>
                <tr><th className="py-2.5 px-4 bg-[var(--ux4g-color-primary-50)] font-bold">Deadline</th><td className={`py-2.5 px-4 ${getDeadlineColorClass(selected)}`}>{getDeadlinePhrase(selected)}</td></tr>
                <tr><th className="py-2.5 px-4 bg-[var(--ux4g-color-primary-50)] font-bold">Original complaint</th><td className="py-2.5 px-4 whitespace-pre-wrap">{selected.original_text || selected.complaint_text}</td></tr>
                {selected.original_text && selected.original_text !== selected.complaint_text && (
                  <tr><th className="py-2.5 px-4 bg-[var(--ux4g-color-primary-50)] font-bold">English translation</th><td className="py-2.5 px-4 whitespace-pre-wrap">{selected.complaint_text}</td></tr>
                )}
              </tbody>
            </table>
          </div>

          {/* ONE Take action form */}
          <form onSubmit={handleTakeAction} className="p-5 bg-[var(--ux4g-color-primary-50)] border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] space-y-4">
            <h2 className="text-lg font-bold text-[var(--ux4g-color-primary-800)]">Take action</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="off2-action" className="block text-sm font-bold mb-1">Action</label>
                <select
                  id="off2-action"
                  value={actionType}
                  onChange={(e) => setActionType(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] bg-white text-sm"
                >
                  <option value="resolve">Mark as fixed</option>
                  <option value="progress">Mark In progress</option>
                  <option value="note">Add update note</option>
                  <option value="info">Ask citizen for reply</option>
                  <option value="reassign">Reassign department</option>
                  <option value="confirm_group">Confirm duplicate group</option>
                  <option value="release_spam">Release flagged complaint</option>
                  <option value="execute_actions">Execute actions</option>
                  <option value="reopen">Reopen complaint</option>
                </select>
              </div>
              {actionType === 'reassign' && (
                <div>
                  <label htmlFor="off2-dept" className="block text-sm font-bold mb-1">New department</label>
                  <select
                    id="off2-dept"
                    value={reassignDept}
                    onChange={(e) => setReassignDept(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] bg-white text-sm"
                  >
                    <option value="">Select department</option>
                    {departments.map((d) => <option key={d.department_id} value={d.department_id}>{d.department_name}</option>)}
                  </select>
                </div>
              )}
            </div>
            <div>
              <label htmlFor="off2-note" className="block text-sm font-bold mb-1">Note / Reason</label>
              <textarea
                id="off2-note"
                rows={3}
                value={actionNote}
                onChange={(e) => setActionNote(e.target.value)}
                className="w-full p-3 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] bg-white text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] px-6 py-2 bg-[var(--ux4g-color-primary-600)] hover:bg-[var(--ux4g-color-primary-800)] disabled:opacity-60 text-white font-semibold text-sm rounded-[4px] cursor-pointer"
            >
              {submitting ? 'Saving...' : 'Submit action'}
            </button>
          </form>

          {/* Parity Evidence, Receipt, Map & Audit Controls */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowReceiptFor(selected.grievance_id)}
              className="min-h-[44px] px-4 py-2 border border-[var(--ux4g-color-primary-600)] text-[var(--ux4g-color-primary-600)] rounded-[4px] text-sm font-semibold cursor-pointer"
            >
              Receipt (QR &amp; PDF)
            </button>
            {!isProtected && (
              <button
                type="button"
                onClick={() => setShowLocationFor(selected)}
                className="min-h-[44px] px-4 py-2 border border-[var(--ux4g-color-primary-600)] text-[var(--ux4g-color-primary-600)] rounded-[4px] text-sm font-semibold cursor-pointer"
              >
                Map &amp; GPS
              </button>
            )}
          </div>

          <EvidenceCard grievanceId={selected.grievance_id} />

          {/* Timeline table */}
          <div>
            <h2 className="text-lg font-bold text-[var(--ux4g-color-primary-800)] mb-2">Timeline</h2>
            {timeline.length === 0 ? (
              <p className="text-sm text-[var(--ux4g-text-neutral-secondary)]">No updates recorded yet.</p>
            ) : (
              <div className="overflow-x-auto border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px]">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[var(--ux4g-color-primary-50)] border-b border-[var(--ux4g-border-color-neutral-subtle)]">
                    <tr>
                      <th className="py-2.5 px-4 font-bold">Date</th>
                      <th className="py-2.5 px-4 font-bold">Event</th>
                      <th className="py-2.5 px-4 font-bold">By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--ux4g-border-color-neutral-subtle)]">
                    {timeline.map((ev, i) => (
                      <tr key={ev.id || i}>
                        <td className="py-2.5 px-4 font-mono text-xs whitespace-nowrap">{ev.timestamp}</td>
                        <td className="py-2.5 px-4">{ev.stage_name}{ev.description ? ` — ${ev.description}` : ''}</td>
                        <td className="py-2.5 px-4">{ev.updated_by || 'System'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      );
    }

    if (nav === 'groups') {
      return (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-4">
          <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)]">Duplicate Groups</h1>
          {clusters.length === 0 ? (
            <p className="text-sm text-[var(--ux4g-text-neutral-secondary)]">No duplicate groups found.</p>
          ) : (
            <div className="overflow-x-auto border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px]">
              <table className="w-full text-sm text-left">
                <thead className="bg-[var(--ux4g-color-primary-50)] border-b border-[var(--ux4g-border-color-neutral-subtle)]">
                  <tr>
                    <th className="py-3 px-4 font-bold">Group ID</th>
                    <th className="py-3 px-4 font-bold">Category</th>
                    <th className="py-3 px-4 font-bold">Location</th>
                    <th className="py-3 px-4 font-bold text-right">Reports</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ux4g-border-color-neutral-subtle)]">
                  {clusters.map((c) => (
                    <tr key={c.incident_group_id}>
                      <td className="py-3 px-4 font-mono font-bold text-[var(--ux4g-color-primary-600)]">{c.incident_group_id}</td>
                      <td className="py-3 px-4">{c.category}</td>
                      <td className="py-3 px-4">{c.locality || c.taluka}</td>
                      <td className="py-3 px-4 text-right tabular-nums font-bold">{c.complaint_count || c.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      );
    }

    if (nav === 'map') {
      return (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-4">
          <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)]">Map</h1>
          <HotspotMap onViewDetails={openDetail} />
        </div>
      );
    }

    if (nav === 'actions') {
      return (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-4">
          <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)]">Action Center</h1>
          <ActionCenter />
        </div>
      );
    }

    if (nav === 'backtest') {
      return (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-4">
          <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)]">Prediction Accuracy Report</h1>
          <SLABacktestProof />
        </div>
      );
    }

    if (nav === 'audit') {
      return (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-4">
          <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)]">Audit entries</h1>
          <div className="overflow-x-auto border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px]">
            <table className="w-full text-sm text-left">
              <thead className="bg-[var(--ux4g-color-primary-50)] border-b border-[var(--ux4g-border-color-neutral-subtle)]">
                <tr>
                  <th className="py-2.5 px-4 font-bold">Date</th>
                  <th className="py-2.5 px-4 font-bold">Actor</th>
                  <th className="py-2.5 px-4 font-bold">Action</th>
                  <th className="py-2.5 px-4 font-bold">Ticket</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ux4g-border-color-neutral-subtle)]">
                {auditLogs.map((l) => (
                  <tr key={l.log_id}>
                    <td className="py-2.5 px-4 font-mono text-xs">{l.timestamp}</td>
                    <td className="py-2.5 px-4">{l.actor}</td>
                    <td className="py-2.5 px-4">{l.tool_action}</td>
                    <td className="py-2.5 px-4 font-mono">{l.grievance_id || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    if (nav === 'alerts') {
      return (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-4">
          <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)]">Alerts &amp; Messages</h1>
          {alerts.length === 0 ? (
            <p className="text-sm text-[var(--ux4g-text-neutral-secondary)]">No new alerts right now.</p>
          ) : (
            <div className="divide-y divide-[var(--ux4g-border-color-neutral-subtle)] border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px]">
              {alerts.map((n) => (
                <div key={n.id} className="p-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-sm">{n.title}</div>
                    <p className="text-xs text-[var(--ux4g-text-neutral-secondary)]">{n.message}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const found = tickets.find((t) => t.grievance_id === n.grievance_id);
                      if (found) openDetail(found);
                    }}
                    className="text-sm font-semibold text-[var(--ux4g-color-primary-600)] underline cursor-pointer"
                  >
                    {n.grievance_id}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    if (nav === 'reports') {
      return (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-4">
          <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)]">Reports</h1>
          <p className="text-sm text-[var(--ux4g-text-neutral-secondary)]">Download the weekly district grievance summary PDF.</p>
          <button
            type="button"
            onClick={() => downloadWeeklyReport('Nanded District')}
            className="min-h-[44px] px-5 py-2.5 bg-[var(--ux4g-color-primary-600)] text-white text-sm font-semibold rounded-[4px] cursor-pointer"
          >
            Download weekly PDF report
          </button>
        </div>
      );
    }

    return (
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-4">
        <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)]">Performance</h1>
        <PerformanceTracker />
      </div>
    );
  };

  return (
    <GovShell
      currentUser={currentUser}
      navItems={OFFICER_NAV}
      activeNav={nav === 'detail' ? 'complaints' : nav}
      onSelectNav={(id) => { setNotice(''); setError(''); setNav(id); }}
      onOpenProfile={() => setShowProfile(true)}
      onLogout={onLogout}
    >
      {renderContent()}
      <OfficerAccountModal isOpen={showProfile} onClose={() => setShowProfile(false)} currentUser={currentUser} />
      <ComplaintReceiptModal grievanceId={showReceiptFor} isOpen={Boolean(showReceiptFor)} onClose={() => setShowReceiptFor(null)} />
      {showLocationFor && (
        <LocationDetailsModal ticket={showLocationFor} onClose={() => setShowLocationFor(null)} />
      )}
    </GovShell>
  );
}
