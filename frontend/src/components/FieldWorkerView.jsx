import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft, Camera, CheckCircle2, ClipboardList, MapPin, MessageSquarePlus,
  RefreshCw, Search, ShieldAlert, Wrench, Clock, X
} from 'lucide-react';
import {
  fetchLiveGrievances,
  updateGrievanceStatus,
  addTimelineMilestone,
} from '../api';
import { readAfterFixPhoto } from '../utils/afterFixPhoto';

// Backend PATCH /api/grievances/{id}/status accepts any non-citizen status string
// and maps "Resolved" / "Proposed Resolved" to "Proposed Resolved" (awaiting citizen confirmation).
// Restrict UI choices strictly to safe on-site field statuses (never dispute/reopen).
const FIELD_STATUS_OPTIONS = [
  {
    value: 'In Progress',
    label: 'In Progress',
    hint: 'On-site work underway',
  },
  {
    value: 'Proposed Resolved',
    label: 'Proposed Resolved',
    hint: 'Awaits citizen confirmation (never final-closed directly)',
  },
];

const STAGE_SUGGESTIONS = [
  'Site Inspection',
  'Work In Progress',
  'Material Requested',
  'Work Completed',
];

function isProtectedTicket(t) {
  return Boolean(t?.sensitive || t?.identity_hiding);
}

function getStatusPillClass(status = '') {
  if (status === 'Resolved') return 'bg-emerald-50 text-emerald-800 border-emerald-200';
  if (status === 'Proposed Resolved' || status.includes('awaiting') || status === 'AUTO_RESOLVED') {
    return 'bg-teal-50 text-teal-800 border-teal-200';
  }
  if (status === 'Reopened - Dispute Under Review') return 'bg-rose-50 text-rose-800 border-rose-200';
  if (status === 'Flagged - Spam Review') return 'bg-amber-50 text-amber-800 border-amber-200';
  return 'bg-blue-50 text-blue-800 border-blue-200';
}

function getPriorityPillClass(priority = '') {
  const p = String(priority || '').toUpperCase();
  if (p === 'CRITICAL') return 'bg-rose-50 text-rose-700 border-rose-200';
  if (p === 'HIGH') return 'bg-orange-50 text-orange-700 border-orange-200';
  if (p === 'MEDIUM') return 'bg-amber-50 text-amber-800 border-amber-200';
  return 'bg-slate-100 text-slate-600 border-slate-200';
}

export default function FieldWorkerView({ currentUser, departments = [] }) {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState('ALL'); // 'ALL' | 'OPEN' | 'PROPOSED'
  const [selectedId, setSelectedId] = useState(null);

  // Status update form
  const [nextStatus, setNextStatus] = useState('In Progress');
  const [resolutionText, setResolutionText] = useState('');
  const [afterFixPhoto, setAfterFixPhoto] = useState('');
  const [afterFixPhotoName, setAfterFixPhotoName] = useState('');
  const [statusSaving, setStatusSaving] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState('');
  const [statusError, setStatusError] = useState('');

  // Timeline note form (POST only — GET timeline is 403 for field_worker)
  const [stageName, setStageName] = useState('Site Inspection');
  const [noteDescription, setNoteDescription] = useState('');
  const [noteRemarks, setNoteRemarks] = useState('');
  const [noteSaving, setNoteSaving] = useState(false);
  const [noteFeedback, setNoteFeedback] = useState('');
  const [noteError, setNoteError] = useState('');
  const [submittedNotesById, setSubmittedNotesById] = useState({});

  const deptName = useMemo(() => {
    if (!currentUser?.department_id) return null;
    return departments.find(d => d.department_id === currentUser.department_id)?.department_name || currentUser.department_id;
  }, [departments, currentUser]);

  const loadTickets = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchLiveGrievances();
      setTickets(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message || 'Failed to load assigned department tickets.');
      setTickets([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTickets();
  }, []);

  const selectedTicket = useMemo(
    () => tickets.find(t => t?.grievance_id === selectedId) || null,
    [tickets, selectedId]
  );

  const clearAfterFixPhoto = () => {
    setAfterFixPhoto('');
    setAfterFixPhotoName('');
  };

  const handleAfterFixPhotoChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setStatusError('');
    try {
      const dataUrl = await readAfterFixPhoto(file);
      setAfterFixPhoto(dataUrl);
      setAfterFixPhotoName(file.name);
    } catch (err) {
      clearAfterFixPhoto();
      setStatusError(err?.message || 'Invalid image file.');
    }
  };

  const openTicket = (ticket) => {
    setSelectedId(ticket.grievance_id);
    setNextStatus(
      ticket.status === 'Proposed Resolved' ? 'Proposed Resolved' : 'In Progress'
    );
    setResolutionText('');
    clearAfterFixPhoto();
    setStatusFeedback('');
    setStatusError('');
    setStageName('Site Inspection');
    setNoteDescription('');
    setNoteRemarks('');
    setNoteFeedback('');
    setNoteError('');
  };

  const closeTicket = () => {
    setSelectedId(null);
    clearAfterFixPhoto();
    setStatusFeedback('');
    setStatusError('');
    setNoteFeedback('');
    setNoteError('');
  };

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tickets.filter(t => {
      if (!t) return false;
      if (filterMode === 'OPEN' && (t.status === 'Resolved' || t.status === 'Proposed Resolved')) return false;
      if (filterMode === 'PROPOSED' && t.status !== 'Proposed Resolved') return false;
      if (!q) return true;
      const hay = [
        t.grievance_id,
        t.category,
        t.subcategory,
        t.broad_location_taluka,
        t.broad_location_locality,
        t.ai_summary,
        t.complaint_text,
      ].filter(Boolean).join(' ').toLowerCase();
      return hay.includes(q);
    });
  }, [tickets, searchQuery, filterMode]);

  const handleStatusSubmit = async (e) => {
    e.preventDefault();
    if (!selectedTicket || statusSaving) return;
    if (nextStatus === 'Proposed Resolved' && !resolutionText.trim()) {
      setStatusError('Please add a brief note describing the on-site work completed.');
      return;
    }
    setStatusSaving(true);
    setStatusError('');
    setStatusFeedback('');
    try {
      const noteText = resolutionText.trim();
      const updated = await updateGrievanceStatus(selectedTicket.grievance_id, {
        status: nextStatus,
        actor: 'HUMAN_OFFICER',
        resolution_text: noteText || undefined,
      });
      let photoLogged = false;
      let photoError = '';
      if (nextStatus === 'Proposed Resolved' && afterFixPhoto) {
        try {
          const ev = await addTimelineMilestone(selectedTicket.grievance_id, {
            new_status: 'Proposed Resolved',
            stage_name: 'After-Fix Photo (Proposed Resolved)',
            description: noteText || 'After-fix photo attached for proposed resolution.',
            supporting_photo_url: afterFixPhoto,
            updated_by: currentUser?.name || 'Field Worker',
            updated_by_role: 'FIELD_WORKER',
            is_public: true,
          });
          const gid = selectedTicket.grievance_id;
          setSubmittedNotesById(prev => ({
            ...prev,
            [gid]: [ev, ...(prev[gid] || [])],
          }));
          photoLogged = true;
        } catch (err) {
          photoError = err?.message || 'Status updated, but failed to attach after-fix photo.';
        }
      }
      setTickets(prev => prev.map(t => (t.grievance_id === updated.grievance_id ? updated : t)));
      setResolutionText('');
      clearAfterFixPhoto();
      if (photoError) {
        setStatusError(photoError);
      } else {
        setStatusFeedback(
          photoLogged
            ? `Status updated to "${updated.status}" and after-fix photo saved.`
            : `Status updated to "${updated.status}".`
        );
      }
    } catch (err) {
      setStatusError(err?.message || 'Could not update status.');
    } finally {
      setStatusSaving(false);
    }
  };

  const handleNoteSubmit = async (e) => {
    e.preventDefault();
    if (!selectedTicket) return;
    if (!stageName.trim() || !noteDescription.trim()) {
      setNoteError('Stage name and note description are required.');
      return;
    }
    setNoteSaving(true);
    setNoteError('');
    setNoteFeedback('');
    try {
      const created = await addTimelineMilestone(selectedTicket.grievance_id, {
        stage_name: stageName.trim(),
        description: noteDescription.trim(),
        remarks: noteRemarks.trim() || undefined,
        updated_by: currentUser?.name || 'Field Worker',
        updated_by_role: 'FIELD_WORKER',
        is_public: true,
      });
      const gid = selectedTicket.grievance_id;
      setSubmittedNotesById(prev => ({
        ...prev,
        [gid]: [created, ...(prev[gid] || [])],
      }));
      setNoteDescription('');
      setNoteRemarks('');
      setNoteFeedback(`Note logged at ${created.timestamp || 'just now'}.`);
    } catch (err) {
      setNoteError(err?.message || 'Could not add timeline note.');
    } finally {
      setNoteSaving(false);
    }
  };

  const openCount = tickets.filter(t => t?.status !== 'Resolved' && t?.status !== 'Proposed Resolved').length;
  const proposedCount = tickets.filter(t => t?.status === 'Proposed Resolved').length;

  // ── Selected Ticket Detail View ────────────────────────────────────────────
  if (selectedTicket) {
    const isProtected = isProtectedTicket(selectedTicket);
    const locationText = isProtected
      ? [selectedTicket.district, selectedTicket.broad_location_taluka, '[REDACTED_LOCALITY]'].filter(Boolean).join(' · ')
      : [selectedTicket.district, selectedTicket.broad_location_taluka, selectedTicket.broad_location_locality].filter(Boolean).join(' · ') || 'District Area';
    const sessionNotes = submittedNotesById[selectedTicket.grievance_id] || [];

    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <button
          type="button"
          onClick={closeTicket}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-800 text-xs font-bold hover:bg-slate-50 active:bg-slate-100 cursor-pointer"
        >
          <ArrowLeft size={15} />
          <span>Back to Assigned Tickets</span>
        </button>

        {/* Ticket Summary Card */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm font-extrabold text-blue-900">{selectedTicket.grievance_id}</span>
                {isProtected && (
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-900 border border-amber-200">
                    PROTECTED
                  </span>
                )}
              </div>
              <p className="text-xs font-semibold text-slate-700 mt-1">
                {selectedTicket.category || 'General'}{selectedTicket.subcategory ? ` → ${selectedTicket.subcategory}` : ''}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${getStatusPillClass(selectedTicket.status)}`}>
                {selectedTicket.status}
              </span>
              <span className={`px-2 py-0.5 rounded-md border text-[11px] font-bold uppercase ${getPriorityPillClass(selectedTicket.priority)}`}>
                {selectedTicket.priority || 'MEDIUM'}
              </span>
            </div>
          </div>

          <div className="flex items-start gap-2 text-xs text-slate-700 bg-slate-50 rounded-xl p-3 border border-slate-200">
            <MapPin size={15} className="text-rose-600 flex-shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="font-semibold text-slate-900">{locationText}</div>
              <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                <Clock size={12} />
                <span>SLA Due: {selectedTicket.sla_due_date || 'Standard SLA'}</span>
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Issue Summary</div>
            <p className="text-sm text-slate-900 leading-relaxed whitespace-pre-wrap">
              {selectedTicket.ai_summary || selectedTicket.complaint_text || 'No description provided.'}
            </p>
          </div>

          {selectedTicket.original_text && selectedTicket.original_text !== selectedTicket.complaint_text && (
            <div className="space-y-1 pt-2 border-t border-slate-100">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Original Complaint Text</div>
              <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">{selectedTicket.original_text}</p>
            </div>
          )}

          {!isProtected && selectedTicket.photo_url && (
            <div className="pt-2 border-t border-slate-100">
              <img
                src={selectedTicket.photo_url}
                alt="Attached issue evidence"
                className="w-full max-h-64 object-cover rounded-xl border border-slate-200"
              />
            </div>
          )}
        </section>

        {/* Update On-Site Status */}
        <form onSubmit={handleStatusSubmit} className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Wrench size={16} className="text-teal-700" />
            <span>Update On-Site Status</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {FIELD_STATUS_OPTIONS.map(opt => {
              const active = nextStatus === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setNextStatus(opt.value)}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                    active
                      ? 'bg-teal-50 border-teal-600 text-teal-950'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <div className="text-xs font-bold">{opt.label}</div>
                  <div className="text-[11px] opacity-80 mt-0.5">{opt.hint}</div>
                </button>
              );
            })}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {nextStatus === 'Proposed Resolved' ? 'Work Completed Note (required)' : 'Status Note (optional)'}
            </label>
            <textarea
              value={resolutionText}
              onChange={(e) => setResolutionText(e.target.value)}
              rows={2}
              placeholder={
                nextStatus === 'Proposed Resolved'
                  ? 'Describe the repair or action completed on site...'
                  : 'Optional note about current field progress...'
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-teal-600 resize-none"
            />
          </div>

          {nextStatus === 'Proposed Resolved' && (
            <div className="space-y-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Camera size={14} className="text-teal-700" />
                  <span>After-Fix Photo (optional · image only, max 6 MB)</span>
                </label>
                {afterFixPhoto && (
                  <button
                    type="button"
                    onClick={clearAfterFixPhoto}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 hover:text-rose-900 cursor-pointer"
                  >
                    <X size={12} /> Remove
                  </button>
                )}
              </div>
              <input
                type="file"
                accept="image/*"
                onChange={handleAfterFixPhotoChange}
                className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-slate-300 file:text-xs file:font-semibold file:bg-white file:text-slate-800 hover:file:bg-slate-100 cursor-pointer"
              />
              {afterFixPhoto && (
                <div className="space-y-1">
                  <img
                    src={afterFixPhoto}
                    alt="After-fix preview"
                    className="w-full max-h-56 object-contain rounded-lg border border-slate-200 bg-white"
                  />
                  {afterFixPhotoName && (
                    <div className="text-[11px] text-slate-500 truncate">Selected: {afterFixPhotoName}</div>
                  )}
                </div>
              )}
              <p className="text-[11px] text-slate-500">
                Stored separately on the complaint timeline; never overwrites the citizen&apos;s original photo.
              </p>
            </div>
          )}

          {statusError && (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
              {statusError}
            </div>
          )}
          {statusFeedback && (
            <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-1.5">
              <CheckCircle2 size={14} /> {statusFeedback}
            </div>
          )}

          <button
            type="submit"
            disabled={statusSaving}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-accent-700 hover:bg-accent-800 disabled:bg-slate-300 text-white text-sm font-bold cursor-pointer"
          >
            {statusSaving ? 'Saving...' : `Save Status: ${nextStatus}`}
          </button>
        </form>

        {/* Add Timeline Note (POST only; GET timeline returns 403 for field_worker) */}
        <form onSubmit={handleNoteSubmit} className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 space-y-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <MessageSquarePlus size={16} className="text-blue-700" />
              <span>Add Field Timeline Note</span>
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Existing timeline history is restricted for field workers; notes you post here are saved to the ticket record.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Stage</label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {STAGE_SUGGESTIONS.map(s => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStageName(s)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer ${
                    stageName === s
                      ? 'bg-blue-700 text-white border-blue-700'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={stageName}
              onChange={(e) => setStageName(e.target.value)}
              placeholder="e.g. Site Inspection"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Note Description (required)</label>
            <textarea
              value={noteDescription}
              onChange={(e) => setNoteDescription(e.target.value)}
              rows={3}
              placeholder="What did you inspect, repair, or verify on site?"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-600 resize-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Remarks (optional)</label>
            <input
              type="text"
              value={noteRemarks}
              onChange={(e) => setNoteRemarks(e.target.value)}
              placeholder="Additional remark or follow-up needed"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          {noteError && (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
              {noteError}
            </div>
          )}
          {noteFeedback && (
            <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-1.5">
              <CheckCircle2 size={14} /> {noteFeedback}
            </div>
          )}

          <button
            type="submit"
            disabled={noteSaving}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-sm font-bold cursor-pointer"
          >
            {noteSaving ? 'Saving Note...' : 'Post Timeline Note'}
          </button>

          {sessionNotes.length > 0 && (
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Posted This Session
              </div>
              {sessionNotes.map((ev, idx) => (
                <div key={ev.event_id || idx} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">{ev.stage_name}</span>
                    <span className="text-[10px] font-mono text-slate-500">{ev.timestamp}</span>
                  </div>
                  <p className="text-slate-700">{ev.description}</p>
                  {ev.remarks && <p className="text-[11px] text-slate-500">Remarks: {ev.remarks}</p>}
                  {ev.supporting_photo_url && (
                    <img
                      src={ev.supporting_photo_url}
                      alt="Posted after-fix photo"
                      className="mt-1.5 max-h-48 rounded-lg border border-slate-200 object-contain bg-white"
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </form>
      </div>
    );
  }

  // ── Assigned Tickets List View ─────────────────────────────────────────────
  return (
    <div className="max-w-2xl mx-auto space-y-4">
      {/* Header Banner */}
      <div className="bg-slate-900 rounded-2xl p-4 sm:p-5 text-white shadow-xs flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-teal-300">
            <ClipboardList size={14} />
            <span>Field Worker Console</span>
          </div>
          <h1 className="text-lg sm:text-xl font-extrabold tracking-tight truncate">
            {deptName ? deptName : 'Assigned Department Queue'}
          </h1>
          <p className="text-xs text-slate-300">
            {currentUser?.department_id
              ? `Department ${currentUser.department_id} · Tap a ticket to update status or log a field note`
              : 'No department assigned to this account'}
          </p>
        </div>
        <button
          type="button"
          onClick={loadTickets}
          className="flex-shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold cursor-pointer"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          <span>Refresh</span>
        </button>
      </div>

      {!currentUser?.department_id && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-start gap-2">
          <ShieldAlert size={16} className="text-amber-700 flex-shrink-0 mt-0.5" />
          <span>
            This account has no assigned department. For security, the backend returns zero tickets until a department is assigned.
          </span>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-semibold">
          {error}
        </div>
      )}

      {/* Search & Quick Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3 space-y-2.5 shadow-xs">
        <div className="relative">
          <Search size={15} className="absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search ID, category, or taluka..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm outline-none focus:bg-white focus:ring-2 focus:ring-teal-600"
          />
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {[
            ['ALL', `All (${tickets.length})`],
            ['OPEN', `Open (${openCount})`],
            ['PROPOSED', `Proposed (${proposedCount})`],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilterMode(id)}
              className={`py-2 px-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                filterMode === id
                  ? 'bg-teal-700 text-white border-teal-700'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Ticket List */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
          <RefreshCw size={18} className="animate-spin mx-auto mb-2 text-teal-700" />
          Loading assigned tickets...
        </div>
      ) : filteredTickets.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
          No department tickets match the current view.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredTickets.map(t => {
            const isProtected = isProtectedTicket(t);
            const loc = isProtected
              ? [t.broad_location_taluka, '[REDACTED_LOCALITY]'].filter(Boolean).join(' · ')
              : [t.broad_location_taluka, t.broad_location_locality].filter(Boolean).join(' · ') || 'District Area';
            return (
              <button
                key={t.grievance_id}
                type="button"
                onClick={() => openTicket(t)}
                className="w-full text-left bg-white rounded-2xl border border-slate-200 hover:border-teal-500 active:bg-slate-50 p-4 shadow-xs transition cursor-pointer space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-extrabold text-blue-900">{t.grievance_id}</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold ${getStatusPillClass(t.status)}`}>
                      {t.status}
                    </span>
                    <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase ${getPriorityPillClass(t.priority)}`}>
                      {t.priority || 'MEDIUM'}
                    </span>
                  </div>
                </div>

                <div className="text-sm font-bold text-slate-900">
                  {t.category || 'General'}{t.subcategory ? ` · ${t.subcategory}` : ''}
                </div>

                <p className="text-xs text-slate-600 line-clamp-2">
                  {t.ai_summary || t.complaint_text}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <MapPin size={12} className="text-rose-500" /> {loc}
                  </span>
                  <span className="font-mono">Due: {t.sla_due_date || 'Standard'}</span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
