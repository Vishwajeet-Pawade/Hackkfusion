import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Inbox, Copy, MapPin, FileBarChart2, Bell, Download, RefreshCw,
  ArrowLeft, Search, AlertTriangle, CheckCircle2, Clock, ShieldAlert,
  Menu, X, ChevronLeft, ChevronRight, Star, Calendar, Eye, Filter,
  LayoutGrid, Table2, User, LogOut, Sun, ChevronDown, Settings,
  FileText, MoreVertical, AlertCircle
} from 'lucide-react';
import { useUi } from '../context/UiContext';
import ProgressSteps from './ProgressSteps';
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
  assignGrievance, fetchClusterReport, fetchClusterMembers, downloadWeeklyReport,
  fetchAuditLogs
} from '../api';
import {
  getDeadlinePhrase, getPlainStatusLabel, getTicketState,
  compareTickets, canOfficerAct, getProgressStepIndex
} from './ui2Helpers';

const SIDEBAR_KEY = 'samadhan_officer_sidebar_collapsed';
const PAGE_SIZE = 10;

function parseComplaintHash() {
  const h = window.location.hash || '';
  const m = h.match(/^#\/(?:officer|admin)\/complaints\/([^/?]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}

function formatHeaderDate() {
  try {
    return new Date().toLocaleDateString('en-IN', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return new Date().toDateString();
  }
}

export default function OfficerApp2({ currentUser, departments = [], onLogout }) {
  const { lang, setLang, fontScale, setFontScale, highContrast, toggleHighContrast } = useUi();
  const isAdmin = currentUser?.role === 'admin';
  const rolePrefix = isAdmin ? 'admin' : 'officer';
  const seenKey = `samadhan_seen_reopens_${currentUser?.user_id || 'anon'}`;

  // Navigation: queue | groups | map | reports | alerts
  const [section, setSection] = useState('queue');
  const [reportTab, setReportTab] = useState('weekly');
  const [viewMode, setViewMode] = useState('table'); // table | cards
  const [detailTab, setDetailTab] = useState('overview'); // overview | evidence | timeline
  const [routeTicketId, setRouteTicketId] = useState(() => parseComplaintHash());

  // Collapsible sidebar state
  const [collapsed, setCollapsed] = useState(() => {
    try { return window.localStorage.getItem(SIDEBAR_KEY) === '1'; } catch { return false; }
  });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerBtnRef = useRef(null);

  // Dropdowns & UI state
  const [showFilters, setShowFilters] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [page, setPage] = useState(1);
  const notifRef = useRef(null);
  const profileRef = useRef(null);

  // Data state
  const [tickets, setTickets] = useState([]);
  const [clusters, setClusters] = useState([]);
  const [expandedGroupId, setExpandedGroupId] = useState(null);
  const [groupMembersMap, setGroupMembersMap] = useState({});
  const [groupMembersLoading, setGroupMembersLoading] = useState(false);
  const [auditSearch, setAuditSearch] = useState('');
  const [auditActorFilter, setAuditActorFilter] = useState('ALL');
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [liveAlertMsg, setLiveAlertMsg] = useState('');
  const [error, setError] = useState('');

  // Seen reopen tracker (per officer user_id)
  const [seenMap, setSeenMap] = useState(() => {
    try { return JSON.parse(window.localStorage.getItem(seenKey) || '{}') || {}; } catch { return {}; }
  });

  // Modals
  const [showProfile, setShowProfile] = useState(false);
  const [showReceiptFor, setShowReceiptFor] = useState(null);
  const [showLocationFor, setShowLocationFor] = useState(null);
  const [showReassign, setShowReassign] = useState(false);
  const [reassignDept, setReassignDept] = useState('');
  const [actionNote, setActionNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Filters
  const [statusTab, setStatusTab] = useState('all'); // all | needs_action | reopened | due_soon | in_progress | resolved
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('priority');
  const [timeFilter, setTimeFilter] = useState('all');
  const [talukaFilter, setTalukaFilter] = useState('ALL');
  const [catFilter, setCatFilter] = useState('ALL');
  const [prioFilter, setPrioFilter] = useState('ALL');
  const [gateFilter, setGateFilter] = useState('ALL');
  const [atRiskOnly, setAtRiskOnly] = useState(false);
  const [timeline, setTimeline] = useState([]);

  // Close dropdowns on outside click / Escape
  useEffect(() => {
    const onDocClick = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileMenuOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setProfileMenuOpen(false);
        if (drawerOpen) {
          setDrawerOpen(false);
          drawerBtnRef.current?.focus();
        }
      }
      if (e.key === '[' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        toggleSidebar();
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [drawerOpen]);

  // Reset pagination when filters change
  useEffect(() => {
    setPage(1);
  }, [statusTab, search, sortBy, timeFilter, talukaFilter, catFilter, prioFilter, gateFilter, atRiskOnly]);

  // Auto-dismiss notice toast after 4s
  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(''), 4000);
    return () => window.clearTimeout(t);
  }, [notice]);

  const saveSeen = (next) => {
    setSeenMap(next);
    try { window.localStorage.setItem(seenKey, JSON.stringify(next)); } catch {}
  };

  const openComplaint = (id) => {
    if (!id) return;
    const t = tickets.find((x) => x.grievance_id === id);
    if (t && getTicketState(t) === 'reopened') {
      saveSeen({ ...seenMap, [id]: t.dispute_count || 1 });
    }
    setDetailTab('overview');
    setActionNote('');
    window.location.hash = `#/${rolePrefix}/complaints/${encodeURIComponent(id)}`;
    setRouteTicketId(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const backToQueue = () => {
    window.location.hash = `#/${rolePrefix}/queue`;
    setRouteTicketId(null);
    setSection('queue');
  };

  useEffect(() => {
    const onHash = () => setRouteTicketId(parseComplaintHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const toggleSidebar = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try { window.localStorage.setItem(SIDEBAR_KEY, next ? '1' : '0'); } catch {}
      return next;
    });
  };

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const [list, cl, al] = await Promise.all([
        fetchLiveGrievances(),
        fetchClusterReport(2).catch(() => ({ clusters: [] })),
        fetchAuditLogs({ limit: 80 }).catch(() => []),
      ]);
      const safe = Array.isArray(list) ? list : [];
      const deptFiltered = !isAdmin && currentUser?.department_id
        ? safe.filter((t) => t.department_id === currentUser.department_id)
        : safe;
      setTickets(deptFiltered);
      setClusters(Array.isArray(cl?.clusters) ? cl.clusters : []);
      setAuditLogs(Array.isArray(al) ? al : []);
    } catch (err) {
      if (!silent) setError(err?.message || 'Unable to load complaints.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [isAdmin, currentUser?.department_id]);

  useEffect(() => { loadData(); }, [loadData]);

  // 30-second polling while tab is visible + refresh on focus
  useEffect(() => {
    const onFocus = () => loadData(true);
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') loadData(true);
    }, 30000);
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', onFocus);
    };
  }, [loadData]);

  const activeTicket = useMemo(() => {
    if (!routeTicketId) return null;
    return tickets.find((t) => t.grievance_id === routeTicketId) || null;
  }, [routeTicketId, tickets]);

  useEffect(() => {
    if (!activeTicket?.grievance_id) { setTimeline([]); return; }
    fetchComplaintTimeline(activeTicket.grievance_id)
      .then((res) => setTimeline(Array.isArray(res?.events || res) ? (res.events || res) : []))
      .catch(() => setTimeline([]));
  }, [activeTicket?.grievance_id]);

  const deptObj = departments.find((d) => d.department_id === currentUser?.department_id);
  const deptName = isAdmin ? 'Nanded District' : (deptObj?.department_name || currentUser?.department_id || 'All Departments');

  // Reopened alerts derived from ticket list
  const reopenAlerts = useMemo(() => {
    return tickets.filter((t) => {
      if (getTicketState(t) !== 'reopened') return false;
      const last = Number(seenMap[t.grievance_id] || 0);
      const curr = Number(t.dispute_count || 1);
      return curr > last;
    });
  }, [tickets, seenMap]);

  useEffect(() => {
    if (reopenAlerts.length > 0) {
      setLiveAlertMsg(`${reopenAlerts.length} complaint${reopenAlerts.length === 1 ? ' was' : 's were'} reopened by a citizen.`);
    }
  }, [reopenAlerts.length]);

  const counts = useMemo(() => {
    const reopened = tickets.filter((t) => getTicketState(t) === 'reopened').length;
    const resolved = tickets.filter((t) => getTicketState(t) === 'resolved').length;
    const dueSoon = tickets.filter((t) => {
      const s = getTicketState(t);
      return s === 'due_soon' || s === 'overdue';
    }).length;
    const needsAction = tickets.filter((t) => {
      const s = getTicketState(t);
      return s === 'needs_review' || s === 'reopened' || s === 'overdue';
    }).length;
    const inProgress = tickets.filter((t) => getTicketState(t) === 'in_progress').length;
    return { all: tickets.length, needs_action: needsAction, reopened, due_soon: dueSoon, in_progress: inProgress, resolved };
  }, [tickets]);

  const talukas = useMemo(() => ['ALL', ...Array.from(new Set(tickets.map((t) => t.broad_location_taluka).filter(Boolean))).sort()], [tickets]);
  const categoriesList = useMemo(() => ['ALL', ...Array.from(new Set(tickets.map((t) => t.category).filter(Boolean))).sort()], [tickets]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      const s = getTicketState(t);
      if (statusTab === 'reopened' && s !== 'reopened') return false;
      if (statusTab === 'resolved' && s !== 'resolved') return false;
      if (statusTab === 'needs_action' && !(s === 'needs_review' || s === 'reopened' || s === 'overdue')) return false;
      if (statusTab === 'due_soon' && !(s === 'due_soon' || s === 'overdue')) return false;
      if (statusTab === 'in_progress' && s !== 'in_progress') return false;
      if (atRiskOnly && !(s === 'overdue' || s === 'reopened' || t.priority === 'HIGH' || t.priority === 'CRITICAL')) return false;
      if (talukaFilter !== 'ALL' && t.broad_location_taluka !== talukaFilter) return false;
      if (catFilter !== 'ALL' && t.category !== catFilter) return false;
      if (prioFilter !== 'ALL' && String(t.priority || '').toUpperCase() !== prioFilter) return false;
      if (gateFilter !== 'ALL' && String(t.policy_status || '').toUpperCase() !== gateFilter) return false;
      if (q) {
        const hay = [t.grievance_id, t.complaint_text, t.english_translation, t.broad_location_taluka, t.citizen_name, t.category].filter(Boolean).join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => {
      if (sortBy === 'newest') return (b.id || 0) - (a.id || 0);
      return compareTickets(a, b);
    });
  }, [tickets, statusTab, atRiskOnly, talukaFilter, catFilter, prioFilter, gateFilter, search, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const paginated = filtered.slice(startIdx, startIdx + PAGE_SIZE);
  const activeIdx = activeTicket ? filtered.findIndex((t) => t.grievance_id === activeTicket.grievance_id) : -1;

  const clearAllFilters = () => {
    setStatusTab('all');
    setSearch('');
    setSortBy('priority');
    setTimeFilter('all');
    setTalukaFilter('ALL');
    setCatFilter('ALL');
    setPrioFilter('ALL');
    setGateFilter('ALL');
    setAtRiskOnly(false);
    setPage(1);
  };

  const activeFilterCount = [
    statusTab !== 'all',
    search.trim() !== '',
    timeFilter !== 'all',
    talukaFilter !== 'ALL',
    catFilter !== 'ALL',
    prioFilter !== 'ALL',
    gateFilter !== 'ALL',
    atRiskOnly,
  ].filter(Boolean).length;

  const handleMarkResolved = async () => {
    if (!activeTicket || submitting) return;
    if (getTicketState(activeTicket) === 'reopened' && !actionNote.trim()) {
      setError('Please enter a new resolution note before marking a reopened complaint resolved.');
      return;
    }
    setSubmitting(true);
    setNotice('');
    try {
      await updateGrievanceStatus(activeTicket.grievance_id, {
        status: 'Resolved',
        actor: 'HUMAN_OFFICER',
        resolution_text: actionNote.trim() || 'Resolved by department officer.',
      });
      setNotice(`Complaint ${activeTicket.grievance_id} marked Resolved.`);
      setActionNote('');
      await loadData();
    } catch (err) {
      setError(err?.message || 'Unable to update status.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReassign = async () => {
    if (!activeTicket || !reassignDept || submitting) return;
    setSubmitting(true);
    try {
      await assignGrievance(activeTicket.grievance_id, { department_id: reassignDept, actor: 'HUMAN_OFFICER' });
      setNotice(`Complaint ${activeTicket.grievance_id} reassigned to ${reassignDept}.`);
      setShowReassign(false);
      await loadData();
    } catch (err) {
      setError(err?.message || 'Unable to reassign complaint.');
    } finally {
      setSubmitting(false);
    }
  };

  const renderStatusBadge = (ticket) => {
    const s = getTicketState(ticket);
    const label = getPlainStatusLabel(ticket);
    const base = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap leading-none';
    if (s === 'resolved') {
      return <span className={`${base} bg-[#E6F4EF] text-[#13805C]`}>{label}</span>;
    }
    if (s === 'reopened') {
      return <span className={`${base} bg-[#FDECEC] text-[#D32F2F]`}>Reopened{ticket.dispute_count ? ` (${ticket.dispute_count})` : ''}</span>;
    }
    if (s === 'overdue') {
      return <span className={`${base} bg-[#FDECEC] text-[#D32F2F]`}>Overdue</span>;
    }
    if (s === 'needs_review') {
      return <span className={`${base} bg-[#FDECEC] text-[#D32F2F]`}>Needs Action</span>;
    }
    if (s === 'due_soon' || s === 'awaiting_citizen_confirmation') {
      return <span className={`${base} bg-[#FFF5D6] text-[#9A6B00]`}>{label}</span>;
    }
    return <span className={`${base} bg-[#E6F4EF] text-[#13805C]`}>{label}</span>;
  };

  const renderPriorityBadge = (prio) => {
    const p = String(prio || 'MEDIUM').toUpperCase();
    if (p === 'CRITICAL' || p === 'HIGH') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FDECEC] text-[#D32F2F] whitespace-nowrap leading-none">
          <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
          <span>{p === 'CRITICAL' ? 'Critical' : 'High'}</span>
        </span>
      );
    }
    if (p === 'MEDIUM') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FFF5D6] text-[#9A6B00] whitespace-nowrap leading-none">
          <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
          <span>Medium</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#EEF2F2] text-[#475569] whitespace-nowrap leading-none">
        <span>Low</span>
      </span>
    );
  };

  const getRowAccentClass = (ticket) => {
    const s = getTicketState(ticket);
    const p = String(ticket.priority || '').toUpperCase();
    if (s === 'overdue' || s === 'reopened' || s === 'needs_review' || p === 'CRITICAL' || p === 'HIGH') {
      return 'border-l-4 border-l-[#D32F2F]';
    }
    if (s === 'due_soon' || p === 'MEDIUM') {
      return 'border-l-4 border-l-[#F4C542]';
    }
    return 'border-l-4 border-l-[#13805C]';
  };

  const getCaseIdBadgeClass = (ticket) => {
    const s = getTicketState(ticket);
    const p = String(ticket.priority || '').toUpperCase();
    if (s === 'overdue' || s === 'reopened' || s === 'needs_review' || p === 'CRITICAL' || p === 'HIGH') {
      return 'bg-[#FDECEC] text-[#B71C1C] border-[#F5C2C2]';
    }
    if (s === 'due_soon' || p === 'MEDIUM') {
      return 'bg-[#FFF5D6] text-[#8A5A00] border-[#F4DC94]';
    }
    return 'bg-[#E6F4EF] text-[#13805C] border-[#B7DEC9]';
  };

  const navItems = [
    { id: 'queue', label: 'Queue', icon: Inbox, count: tickets.length },
    { id: 'groups', label: 'Duplicate Groups', icon: Copy, count: clusters.length },
    { id: 'map', label: 'Map', icon: MapPin },
    { id: 'reports', label: 'Reports', icon: FileBarChart2 },
  ];

  const statIconSvg = {
    all: (
      <svg viewBox="0 0 24 24" className="w-6 h-6 fill-current" aria-hidden="true">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z"/>
      </svg>
    ),
    needs_action: (
      <svg viewBox="0 0 24 24" className="w-6 h-6 fill-current" aria-hidden="true">
        <path d="M12 22a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2zm6-6v-5c0-3.07-1.63-5.64-4.5-6.32V4a1.5 1.5 0 0 0-3 0v.68C7.64 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z"/>
      </svg>
    ),
    reopened: (
      <svg viewBox="0 0 24 24" className="w-6 h-6 fill-current" aria-hidden="true">
        <path d="M17.65 6.35A7.958 7.958 0 0 0 12 4a8 8 0 0 0-8 8H1l3.89 3.89.07.14L9 12H6a6 6 0 1 1 6 6 5.95 5.95 0 0 1-4.24-1.76l-1.42 1.42A7.963 7.963 0 0 0 12 20a8 8 0 0 0 5.65-13.65z"/>
      </svg>
    ),
    due_soon: (
      <svg viewBox="0 0 24 24" className="w-6 h-6 fill-current" aria-hidden="true">
        <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm.5 5H11v6l5.25 3.15.75-1.23-4.5-2.67V7z"/>
      </svg>
    ),
    in_progress: (
      <svg viewBox="0 0 24 24" className="w-6 h-6 fill-current" aria-hidden="true">
        <path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96a7.02 7.02 0 0 0-1.62-.94l-.36-2.54a.484.484 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.49.49 0 0 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2z"/>
      </svg>
    ),
    resolved: (
      <svg viewBox="0 0 24 24" className="w-6 h-6 fill-current" aria-hidden="true">
        <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-2 15-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
      </svg>
    ),
  };

  const statCards = [
    { id: 'all', label: 'Total Complaints', count: counts.all, iconBg: 'bg-[#073B3E]/12', iconColor: 'text-[#073B3E]', ring: 'border-[#073B3E]' },
    { id: 'needs_action', label: 'Needs Action', count: counts.needs_action, iconBg: 'bg-[#D32F2F]/12', iconColor: 'text-[#D32F2F]', ring: 'border-[#D32F2F]' },
    { id: 'reopened', label: 'Reopened', count: counts.reopened, iconBg: 'bg-[#5B41B8]/12', iconColor: 'text-[#5B41B8]', ring: 'border-[#5B41B8]' },
    { id: 'due_soon', label: 'Due Soon', count: counts.due_soon, iconBg: 'bg-[#C28A00]/15', iconColor: 'text-[#B57B00]', ring: 'border-[#F4C542]' },
    { id: 'in_progress', label: 'In Progress', count: counts.in_progress, iconBg: 'bg-[#2563EB]/12', iconColor: 'text-[#2563EB]', ring: 'border-[#2563EB]' },
    { id: 'resolved', label: 'Resolved', count: counts.resolved, iconBg: 'bg-[#13805C]/12', iconColor: 'text-[#13805C]', ring: 'border-[#13805C]' },
  ];

  const renderSidebarContent = (isMobile = false) => {
    const showLabels = !collapsed || isMobile;
    return (
      <div className="flex flex-col h-full bg-[#073B3E] text-white">
        {/* Sidebar Brand */}
        <div className={`px-4 pt-5 pb-4 border-b border-white/15 flex flex-col ${showLabels ? 'items-center text-center' : 'items-center'}`}>
          {isMobile && (
            <button
              type="button"
              onClick={() => { setDrawerOpen(false); drawerBtnRef.current?.focus(); }}
              aria-label="Close menu"
              className="self-end mb-2 h-8 w-8 flex items-center justify-center rounded text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
          <button
            type="button"
            onClick={backToQueue}
            className="flex flex-col items-center gap-2 cursor-pointer"
          >
            <img src="/brand/emblem-mh.jpg" alt="SAMADHANAI" width={64} height={64} className="w-16 h-16 rounded-sm object-cover flex-shrink-0" />
            {showLabels && (
              <div>
                <div
                  className="text-lg font-bold tracking-[0.06em] uppercase text-white leading-tight"
                  style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
                >
                  SamadhanAI
                </div>
                <div className="text-[11px] text-white/75 leading-tight mt-0.5">
                  Grievance Management System
                </div>
              </div>
            )}
          </button>
        </div>

        {/* Navigation Items */}
        <nav id="officer-sidebar-nav" aria-label="Officer navigation" className="flex-1 overflow-y-auto px-2.5 py-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = !routeTicketId && section === item.id;
            return (
              <div key={item.id} className="border-b border-white/15 py-1.5">
                <button
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  title={!showLabels ? item.label : undefined}
                  onClick={() => {
                    setRouteTicketId(null);
                    window.location.hash = `#/${rolePrefix}/${item.id}`;
                    setSection(item.id);
                    if (isMobile) setDrawerOpen(false);
                  }}
                  className={`w-full min-h-[2.75rem] flex items-center ${showLabels ? 'justify-between px-3' : 'justify-center px-0'} gap-2.5 py-2 rounded text-sm cursor-pointer transition-colors duration-150 ${
                    active
                      ? 'bg-[#E8C15A] text-[#073B3E] font-bold'
                      : 'text-white/90 font-medium hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className={`flex items-center ${showLabels ? 'gap-2.5 min-w-0' : 'justify-center'}`}>
                    <Icon className="w-[18px] h-[18px] flex-shrink-0" strokeWidth={active ? 2.2 : 1.8} aria-hidden="true" />
                    {showLabels && <span className="truncate">{item.label}</span>}
                  </span>
                  {showLabels && typeof item.count === 'number' && (
                    <span
                      className={`min-w-[1.5rem] text-center px-1.5 py-0.5 text-[11px] font-bold font-mono rounded leading-none flex-shrink-0 ${
                        active ? 'bg-[#073B3E] text-[#F4C542]' : 'bg-white/15 text-white'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              </div>
            );
          })}
        </nav>

        {/* Bottom Officer Profile with Blurred Building Background */}
        <div className="relative overflow-hidden border-t border-white/15 p-3">
          <img
            src="/brand/sidebar-building.jpg"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover object-center blur-[2px] opacity-35 scale-105 pointer-events-none select-none"
          />
          <div className="relative z-10">
            {showLabels ? (
              <button
                type="button"
                onClick={() => setShowProfile(true)}
                className="w-full flex items-center gap-2.5 p-2 rounded hover:bg-white/10 text-left cursor-pointer transition-colors"
              >
                <div className="w-9 h-9 rounded-full bg-white text-[#073B3E] flex items-center justify-center flex-shrink-0">
                  <User className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-white truncate flex items-center justify-between gap-1">
                    <span className="truncate">{currentUser?.name || 'Officer'}</span>
                    <ChevronDown className="w-3.5 h-3.5 text-white/70 flex-shrink-0" />
                  </div>
                  <div className="text-[11px] text-white/85 truncate">{deptName}</div>
                  <div className="text-[10px] text-[#E8C15A] font-mono">{currentUser?.department_id || 'ALL'}</div>
                </div>
              </button>
            ) : (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowProfile(true)}
                  title={`${currentUser?.name || 'Officer'} — ${deptName}`}
                  className="w-9 h-9 rounded-full bg-white text-[#073B3E] flex items-center justify-center cursor-pointer"
                >
                  <User className="w-5 h-5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="h-screen overflow-hidden flex bg-[#F4F6F6] text-[#202B2C] font-sans">
      <div className="sr-only" aria-live="polite">{liveAlertMsg}</div>

      {/* Desktop Left Dark Teal Sidebar */}
      <aside
        className="hidden md:block flex-shrink-0 overflow-hidden transition-[width] duration-200 ease-in-out motion-reduce:transition-none sticky top-0 h-screen z-30"
        style={{ width: collapsed ? '3.5rem' : '11.75rem' }}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setDrawerOpen(false)} />
          <aside className="relative z-10 w-[14rem] max-w-[85vw] h-full">{renderSidebarContent(true)}</aside>
        </div>
      )}

      {/* Right Content Column */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden bg-[#F4F7F7]">
        {/* Utility Bar (Matches Public Portal GovShell.jsx) */}
        <div className="bg-[#05333A] text-white text-xs no-print">
          <div className="px-4 sm:px-8 py-1.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <a href="#officer-main" className="sr-only focus:not-sr-only underline font-semibold text-white">Skip to main content</a>
              <button
                ref={drawerBtnRef}
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open menu"
                className="md:hidden h-7 w-7 flex items-center justify-center rounded-sm hover:bg-white/10 text-white cursor-pointer"
              >
                <Menu className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={toggleSidebar}
                aria-label={collapsed ? 'Expand menu' : 'Collapse menu'}
                aria-expanded={!collapsed}
                aria-controls="officer-sidebar-nav"
                title={`${collapsed ? 'Expand menu' : 'Collapse menu'} ([)`}
                className="hidden md:flex h-7 w-7 items-center justify-center rounded-sm hover:bg-white/10 text-white cursor-pointer transition-colors"
              >
                <Menu className="w-4 h-4" />
              </button>
              <span className="truncate opacity-95 font-medium">Nanded District Grievance Portal</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex border border-white/25 rounded-sm overflow-hidden" role="group" aria-label="Language">
                {[['mr', 'MR'], ['hi', 'HI'], ['en', 'EN']].map(([code, label]) => (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={lang === code}
                    onClick={() => setLang(code)}
                    className={`min-h-[26px] px-2.5 text-[11px] font-bold cursor-pointer border-r border-white/20 last:border-r-0 ${
                      lang === code ? 'bg-white text-[#05333A]' : 'text-white hover:bg-white/10'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="hidden sm:inline-flex border border-white/25 rounded-sm overflow-hidden" role="group" aria-label="Text size">
                {[['sm', 'A-'], ['md', 'A'], ['lg', 'A+']].map(([scale, label]) => (
                  <button
                    key={scale}
                    type="button"
                    aria-pressed={fontScale === scale}
                    onClick={() => setFontScale(scale)}
                    className={`min-h-[26px] px-2 text-[11px] font-bold cursor-pointer border-r border-white/20 last:border-r-0 ${
                      fontScale === scale ? 'bg-white text-[#05333A]' : 'text-white hover:bg-white/10'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                aria-pressed={highContrast}
                onClick={toggleHighContrast}
                className={`hidden md:inline-flex min-h-[26px] px-2.5 items-center gap-1 rounded-sm border text-[11px] font-bold cursor-pointer ${
                  highContrast ? 'bg-white text-[#05333A] border-white' : 'border-white/25 text-white hover:bg-white/10'
                }`}
              >
                <Sun className="w-3 h-3" />
                <span>Contrast</span>
              </button>
            </div>
          </div>
        </div>

        {/* Institutional White Header (Matches Public Portal GovShell.jsx) */}
        <header className="sticky top-0 z-30 bg-white border-b border-[#D6DFDF] no-print">
          <div className="px-4 sm:px-6 py-1.5 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0">
                <span
                  className="text-lg font-bold text-[#05333A] tracking-[0.07em] uppercase leading-tight"
                  style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
                >
                  SamadhanAI
                </span>
                <span className="text-xs font-medium text-[#4A5B5E]">
                  Officer Portal — {deptName}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="hidden sm:block text-right pr-1">
                <div className="text-xs font-semibold text-[#1A1A1A] leading-tight">{currentUser?.name || 'Officer'}</div>
                <div className="text-[10px] uppercase tracking-wider text-[#556466] leading-tight">{isAdmin ? 'Admin' : 'Officer'}</div>
              </div>

              {/* Profile Dropdown */}
              <div className="relative" ref={profileRef}>
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((v) => !v)}
                  className="h-8 px-2.5 rounded-sm border border-[#CBD5D7] text-[#05333A] hover:bg-[#F4F7F7] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <User className="w-3.5 h-3.5" />
                  <span>My Profile</span>
                </button>
                {profileMenuOpen && (
                  <div className="absolute right-0 mt-1.5 w-48 bg-white text-[#202B2C] border border-[#D6DFDF] rounded-sm shadow-sm py-1 z-50">
                    <div className="px-3 py-2 border-b border-[#E6ECEC]">
                      <div className="text-xs font-bold truncate">{currentUser?.name}</div>
                      <div className="text-[11px] text-[#556466] truncate">{deptName}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => { setProfileMenuOpen(false); setShowProfile(true); }}
                      className="w-full text-left px-3 py-2 text-xs hover:bg-[#F4F7F7] cursor-pointer"
                    >
                      Account Settings
                    </button>
                    <button
                      type="button"
                      onClick={() => { setProfileMenuOpen(false); onLogout?.(); }}
                      className="w-full text-left px-3 py-2 text-xs text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                    >
                      Sign out
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={onLogout}
                className="h-8 px-3 rounded-sm border border-[#05333A] text-[#05333A] hover:bg-[#05333A] hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors duration-150"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Content Area (only this scrolls; header & sidebar stay fixed) */}
        <main id="officer-main" className="flex-1 min-w-0 overflow-y-auto px-4 sm:px-6 pt-2.5 pb-6 space-y-3">
          {notice && (
            <div role="status" className="px-4 py-3 bg-[#E6F4EF] border border-[#13805C] text-[#13805C] text-sm font-semibold rounded flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2"><CheckCircle2 className="w-4 h-4" /> {notice}</span>
              <button type="button" onClick={() => setNotice('')} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
          )}
          {error && (
            <div role="alert" className="px-4 py-3 bg-[#FDECEC] border border-[#D32F2F] text-[#D32F2F] text-sm font-semibold rounded flex items-center justify-between gap-2">
              <span>{error}</span>
              <button type="button" onClick={() => loadData()} className="underline text-xs font-bold cursor-pointer">Retry</button>
            </div>
          )}

          {/* INDIVIDUAL COMPLAINT DETAILS PAGE */}
          {routeTicketId ? (
            !activeTicket ? (
              <div className="bg-white border border-[#D6DFDF] rounded p-6 space-y-3">
                <h1 className="text-xl font-bold text-[#073B3E]">Complaint not found</h1>
                <p className="text-sm text-[#556466]">
                  Ticket {routeTicketId} does not exist or you do not have access to this complaint.
                </p>
                <button type="button" onClick={backToQueue} className="h-10 px-4 rounded bg-[#073B3E] text-white text-xs font-semibold cursor-pointer">
                  Back to queue
                </button>
              </div>
            ) : (
              <div className="space-y-4 pb-20 md:pb-0">
                <nav aria-label="Breadcrumb" className="text-xs text-[#556466] flex items-center gap-1.5">
                  <button type="button" onClick={backToQueue} className="underline hover:text-[#073B3E] cursor-pointer">Home</button>
                  <span>&gt;</span>
                  <button type="button" onClick={backToQueue} className="underline hover:text-[#073B3E] cursor-pointer">Queue</button>
                  <span>&gt;</span>
                  <span className="font-mono font-bold text-[#202B2C]">{activeTicket.grievance_id}</span>
                </nav>

                {getTicketState(activeTicket) === 'reopened' && (
                  <div role="alert" className="p-4 bg-[#FDECEC] border border-[#D32F2F] border-l-4 rounded space-y-1">
                    <div className="text-sm font-bold text-[#D32F2F] flex items-center gap-2">
                      <RefreshCw className="w-4 h-4" aria-hidden="true" />
                      <span>Reopened by citizen — reopen number {activeTicket.dispute_count || 1}.</span>
                    </div>
                    <p className="text-xs text-[#202B2C]">
                      Please enter a new resolution note before marking this complaint resolved again.
                    </p>
                  </div>
                )}

                <div className="bg-white border border-[#D6DFDF] rounded p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-2">
                      <h1 className="text-2xl font-bold font-mono text-[#073B3E]">{activeTicket.grievance_id}</h1>
                      <div className="flex flex-wrap items-center gap-2">
                        {renderStatusBadge(activeTicket)}
                        {renderPriorityBadge(activeTicket.priority)}
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[#D6DFDF] text-xs font-medium text-[#202B2C]">
                          <Clock className="w-3.5 h-3.5 text-[#556466]" />
                          Deadline: {getDeadlinePhrase(activeTicket)}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button type="button" onClick={backToQueue} className="h-9 px-3 border border-[#D6DFDF] rounded text-xs font-semibold bg-white hover:bg-[#F4F6F6] inline-flex items-center gap-1.5 cursor-pointer">
                        <ArrowLeft className="w-4 h-4" /> Back to queue
                      </button>
                      <button type="button" onClick={() => setShowLocationFor(activeTicket)} className="h-9 px-3 border border-[#D6DFDF] rounded text-xs font-semibold bg-white hover:bg-[#F4F6F6] inline-flex items-center gap-1.5 cursor-pointer">
                        <MapPin className="w-4 h-4 text-[#D32F2F]" aria-hidden="true" />
                        <span>Location details</span>
                      </button>
                      {canOfficerAct(activeTicket).canReassign && (
                        <button type="button" onClick={() => { setReassignDept(activeTicket.department_id || ''); setShowReassign(true); }} className="h-9 px-3 rounded bg-[#F4C542] text-[#073B3E] text-xs font-bold hover:bg-[#e6b735] cursor-pointer">
                          Reassign
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="pt-2">
                    <ProgressSteps activeIndex={getProgressStepIndex(activeTicket)} />
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-[#E6ECEC] text-xs">
                    <button type="button" disabled={activeIdx <= 0} onClick={() => openComplaint(filtered[activeIdx - 1]?.grievance_id)} className="inline-flex items-center gap-1 font-semibold text-[#073B3E] underline disabled:opacity-40 cursor-pointer">
                      <ChevronLeft className="w-4 h-4" /> Previous
                    </button>
                    <button type="button" disabled={activeIdx < 0 || activeIdx >= filtered.length - 1} onClick={() => openComplaint(filtered[activeIdx + 1]?.grievance_id)} className="inline-flex items-center gap-1 font-semibold text-[#073B3E] underline disabled:opacity-40 cursor-pointer">
                      Next <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="bg-white border border-[#D6DFDF] rounded overflow-hidden">
                  <div className="flex flex-wrap border-b border-[#D6DFDF] bg-[#F8FAFA] px-4" role="tablist">
                    {[['overview', 'Overview'], ['evidence', 'Similar cases and routing decision'], ['timeline', 'Timeline and audit']].map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        role="tab"
                        aria-selected={detailTab === id}
                        onClick={() => setDetailTab(id)}
                        className={`h-11 px-4 text-xs font-semibold border-b-2 cursor-pointer transition-colors ${
                          detailTab === id ? 'border-[#073B3E] text-[#073B3E] font-bold bg-white' : 'border-transparent text-[#556466] hover:text-[#073B3E]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="p-5 grid grid-cols-1 xl:grid-cols-12 gap-5">
                    <div className="xl:col-span-8 space-y-4">
                      {detailTab === 'overview' && (
                        <>
                          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-[#F4F6F6] border border-[#D6DFDF] rounded text-xs">
                            <div><dt className="text-[#556466]">Department</dt><dd className="font-bold text-[#202B2C] mt-0.5">{activeTicket.department_id}</dd></div>
                            <div><dt className="text-[#556466]">Category</dt><dd className="font-bold text-[#202B2C] mt-0.5">{activeTicket.category}</dd></div>
                            <div><dt className="text-[#556466]">Location</dt><dd className="font-bold text-[#202B2C] mt-0.5 inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-[#D32F2F]" /> {activeTicket.broad_location_taluka || 'Nanded'} {activeTicket.broad_location_locality ? `- ${activeTicket.broad_location_locality}` : ''}</dd></div>
                            <div><dt className="text-[#556466]">Contact</dt><dd className="font-bold text-[#202B2C] mt-0.5">{activeTicket.sensitive || activeTicket.identity_hiding ? 'Protected' : (activeTicket.citizen_phone || 'Not provided')}</dd></div>
                          </dl>
                          <div className="space-y-1.5">
                            <div className="text-xs font-bold uppercase tracking-wide text-[#556466]">Complaint Text (English)</div>
                            <p className="p-3.5 border border-[#D6DFDF] rounded text-sm text-[#202B2C] leading-relaxed">{activeTicket.english_translation || activeTicket.complaint_text}</p>
                          </div>
                          <div className="space-y-1.5">
                            <div className="text-xs font-bold uppercase tracking-wide text-[#556466]">Original Text</div>
                            <p className="p-3.5 border border-[#D6DFDF] rounded text-sm bg-[#F8FAFA] text-[#202B2C] leading-relaxed">{activeTicket.complaint_text}</p>
                          </div>
                          <div className="pt-3 border-t border-[#E6ECEC] space-y-2.5">
                            {canOfficerAct(activeTicket).canResolve ? (
                              <>
                                <label htmlFor="page-res-note" className="block text-xs font-bold text-[#202B2C]">Resolution / update note</label>
                                <textarea id="page-res-note" rows={3} value={actionNote} onChange={(e) => setActionNote(e.target.value)} className="w-full p-3 border border-[#CBD5D7] rounded text-sm bg-white focus:outline-none focus:border-[#073B3E] focus:ring-1 focus:ring-[#073B3E]" placeholder="Enter resolution details..." />
                                <div className="flex flex-wrap gap-2">
                                  <button type="button" disabled={submitting} onClick={handleMarkResolved} className="h-10 px-4 rounded bg-[#073B3E] text-white text-xs font-bold hover:bg-[#052a2c] disabled:opacity-50 cursor-pointer">
                                    {submitting ? 'Saving...' : 'Mark as resolved'}
                                  </button>
                                  <button type="button" onClick={() => setShowReceiptFor(activeTicket)} className="h-10 px-4 rounded border border-[#D6DFDF] text-xs font-semibold bg-white hover:bg-[#F4F6F6] cursor-pointer">
                                    Receipt & QR
                                  </button>
                                </div>
                              </>
                            ) : (
                              <div className="p-4 rounded border border-[#F4DC94] bg-[#FFF5D6] text-[#8A5A00] text-xs space-y-2">
                                <p className="font-bold">
                                  {getTicketState(activeTicket) === 'awaiting_citizen_confirmation'
                                    ? 'Waiting for the citizen to confirm the fix.'
                                    : `This complaint was resolved${activeTicket.resolution_date ? ` on ${activeTicket.resolution_date}` : ''}. It can only be changed if the citizen reopens it.`}
                                </p>
                                <button type="button" onClick={() => setShowReceiptFor(activeTicket)} className="h-9 px-3 rounded border border-[#D6DFDF] text-xs font-semibold bg-white text-[#202B2C] cursor-pointer">
                                  Receipt & QR
                                </button>
                              </div>
                            )}
                          </div>
                        </>
                      )}
                      {detailTab === 'evidence' && <EvidenceCard grievance={activeTicket} />}
                      {detailTab === 'timeline' && (
                        <div className="space-y-2.5">
                          {timeline.length === 0 ? <p className="text-xs text-[#556466]">No timeline entries recorded yet.</p> : timeline.map((ev, i) => (
                            <div key={i} className="p-3.5 border border-[#D6DFDF] rounded text-xs space-y-1 bg-[#FAFBFB]">
                              <div className="font-bold text-[#073B3E]">{ev.stage_name || ev.new_status || 'Update'}</div>
                              <div className="text-[#202B2C]">{ev.description || ev.note}</div>
                              <div className="text-[#556466] font-mono">{ev.timestamp || ev.created_at}</div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <aside className="xl:col-span-4 space-y-3">
                      <div className="p-4 border border-[#D6DFDF] rounded bg-[#F8FAFA] space-y-2.5 text-xs">
                        <h2 className="font-bold text-sm text-[#073B3E]">Citizen feedback and disputes</h2>
                        <div className="flex justify-between"><span>Disputes / reopens:</span><strong className="font-mono">{activeTicket.dispute_count || 0}</strong></div>
                        <div className="flex justify-between"><span>Repeat reminders:</span><strong className="font-mono">{activeTicket.repeat_count || 0}</strong></div>
                        <div>
                          <div className="mb-1">Rating:</div>
                          <div className="inline-flex items-center gap-1" aria-label={`${activeTicket.stars || 0} out of 5 stars`}>
                            {[1, 2, 3, 4, 5].map((n) => (
                              <Star key={n} className={`w-4 h-4 ${n <= (activeTicket.stars || 0) ? 'fill-[#F4C542] text-[#C28A00]' : 'text-slate-300'}`} aria-hidden="true" />
                            ))}
                            <span className="ml-1 font-mono font-bold">{activeTicket.stars || 0}/5</span>
                          </div>
                        </div>
                        {activeTicket.resolution_date && <div className="flex justify-between"><span>Resolved on:</span><strong className="font-mono">{activeTicket.resolution_date}</strong></div>}
                      </div>
                    </aside>
                  </div>
                </div>

                {/* Sticky bottom action bar on phones */}
                <div className="fixed bottom-0 inset-x-0 md:hidden bg-white border-t border-[#D6DFDF] p-3 flex gap-2 z-30">
                  <button type="button" onClick={() => { setReassignDept(activeTicket.department_id || ''); setShowReassign(true); }} className="flex-1 h-11 rounded bg-[#F4C542] text-xs font-bold text-[#073B3E] cursor-pointer">Reassign</button>
                  <button type="button" disabled={submitting} onClick={handleMarkResolved} className="flex-1 h-11 rounded bg-[#073B3E] text-white text-xs font-bold cursor-pointer">Mark resolved</button>
                </div>
              </div>
            )
          ) : (
            <>
              {/* Dashboard Header (Option 4) */}
              <div className="relative z-20 flex flex-wrap items-center justify-between gap-3 py-0.5 px-1">
                <div className="hidden sm:block pointer-events-none select-none absolute inset-0 overflow-hidden" aria-hidden="true">
                  <img
                    src="/brand/building-watermark.svg"
                    alt=""
                    className="absolute right-24 -bottom-4 h-28 w-auto opacity-[0.07]"
                  />
                </div>
                <div className="relative z-10 flex items-center gap-3 min-w-0">
                  <span className="w-1.5 h-11 rounded-sm bg-[#F4C542] flex-shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#556466]">
                      Welcome, {currentUser?.name || 'Officer'}
                    </div>
                    <h1
                      className="text-2xl font-bold text-[#073B3E] leading-tight tracking-tight"
                      style={{ fontFamily: 'var(--ux4g-font-family-display)' }}
                    >
                      {section === 'queue' ? 'Complaints Management' : section === 'groups' ? 'Duplicate Groups' : section === 'map' ? 'District Map' : section === 'alerts' ? 'Alerts' : 'Reports'}
                    </h1>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="h-9 px-3 rounded border border-[#D6DFDF] bg-white text-xs font-semibold text-[#202B2C] inline-flex items-center gap-1.5 whitespace-nowrap">
                    <Calendar className="w-3.5 h-3.5 text-[#556466]" />
                    <span>{formatHeaderDate()}</span>
                  </div>

                  {/* Notification Bell Dropdown */}
                  <div className="relative" ref={notifRef}>
                    <button
                      type="button"
                      onClick={() => setNotifOpen((v) => !v)}
                      aria-label={`Notifications (${reopenAlerts.length})`}
                      className="relative h-9 w-9 rounded border border-[#D6DFDF] bg-white flex items-center justify-center text-[#202B2C] hover:bg-[#F4F6F6] cursor-pointer transition-colors"
                    >
                      <Bell className="w-4 h-4" />
                      {reopenAlerts.length > 0 && (
                        <span className="absolute -top-1.5 -right-1.5 min-w-[1.125rem] h-[1.125rem] px-1 rounded-full bg-[#D32F2F] text-white text-[10px] font-bold flex items-center justify-center leading-none">
                          {reopenAlerts.length}
                        </span>
                      )}
                    </button>
                    {notifOpen && (
                      <div className="absolute right-0 mt-1.5 w-72 bg-white border border-[#D6DFDF] rounded shadow-md z-50 overflow-hidden">
                        <div className="px-3 py-2 border-b border-[#E6ECEC] flex items-center justify-between bg-[#F8FAFA]">
                          <span className="text-xs font-bold text-[#073B3E]">Notifications</span>
                          <button type="button" onClick={() => { setNotifOpen(false); setSection('alerts'); }} className="text-[11px] font-semibold text-[#073B3E] underline cursor-pointer">
                            View all
                          </button>
                        </div>
                        <div className="max-h-60 overflow-y-auto divide-y divide-[#EDF1F1]">
                          {reopenAlerts.length === 0 ? (
                            <div className="px-3 py-4 text-xs text-[#556466] text-center">No new notifications.</div>
                          ) : reopenAlerts.slice(0, 5).map((t) => (
                            <button
                              key={t.grievance_id}
                              type="button"
                              onClick={() => { setNotifOpen(false); openComplaint(t.grievance_id); }}
                              className="w-full text-left px-3 py-2.5 hover:bg-[#F4F6F6] cursor-pointer"
                            >
                              <div className="text-xs font-bold text-[#D32F2F] font-mono">{t.grievance_id}</div>
                              <div className="text-[11px] text-[#556466] truncate">Reopened by citizen (#{t.dispute_count || 1})</div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {section === 'reports' && (
                    <button
                      type="button"
                      onClick={() => downloadWeeklyReport().catch(() => setError('Unable to download weekly report.'))}
                      className="h-9 px-3 rounded border border-[#073B3E] bg-white text-[#073B3E] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#F0F5F5] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Weekly PDF</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => loadData()}
                    className="h-9 px-3.5 rounded bg-[#E8C15A] hover:bg-[#DCB246] text-[#073B3E] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Refresh</span>
                  </button>
                </div>
              </div>

              {section === 'queue' && (
                <div className="space-y-4">
                  {/* 6 Clean Status Filter Pills (Option 4 Minimal) */}
                  <div className="flex flex-wrap items-center gap-2">
                    {statCards.map((card) => {
                      const active = statusTab === card.id;
                      const badgeClass = active
                        ? 'bg-[#E8C15A] text-[#073B3E]'
                        : card.id === 'needs_action' || card.id === 'due_soon'
                        ? 'bg-[#FFF3CD] text-[#8A5A00]'
                        : card.id === 'reopened'
                        ? 'bg-[#FDECEC] text-[#B71C1C]'
                        : card.id === 'in_progress'
                        ? 'bg-[#E6F0FA] text-[#1D4ED8]'
                        : card.id === 'resolved'
                        ? 'bg-[#E6F4EF] text-[#13805C]'
                        : 'bg-[#EEF2F2] text-[#334144]';
                      return (
                        <button
                          key={card.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setStatusTab(card.id)}
                          className={`h-9 px-3.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-[#073B3E] border-[#073B3E] text-white'
                              : 'bg-white border-[#DCE3E3] text-[#202B2C] hover:bg-[#F4F7F7]'
                          }`}
                        >
                          <span>{card.id === 'all' ? 'All' : card.label}</span>
                          <span className={`min-w-[1.25rem] text-center px-1.5 py-0.5 rounded font-mono text-[11px] font-bold leading-none ${badgeClass}`}>
                            {card.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Minimal Search Bar + Filter Toggle */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1 flex items-center">
                        <Search className="w-4 h-4 absolute left-3.5 text-[#64748B] pointer-events-none" />
                        <input
                          type="search"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          placeholder="Search..."
                          className="w-full h-10 pl-10 pr-3 border border-[#DCE3E3] rounded-lg text-sm bg-white text-[#202B2C] placeholder:text-[#64748B] focus:outline-none focus:border-[#073B3E] focus:ring-1 focus:ring-[#073B3E]"
                        />
                      </div>
                      <button
                        type="button"
                        aria-expanded={showFilters}
                        aria-label="Toggle filters"
                        onClick={() => setShowFilters((v) => !v)}
                        className={`h-10 w-10 rounded-lg border flex items-center justify-center cursor-pointer transition-colors flex-shrink-0 ${
                          showFilters
                            ? 'bg-[#073B3E] border-[#073B3E] text-white'
                            : 'bg-white border-[#DCE3E3] text-[#202B2C] hover:bg-[#F4F7F7]'
                        }`}
                      >
                        <Filter className="w-4 h-4" />
                      </button>
                    </div>

                    {showFilters && (
                      <div className="bg-white border border-[#DCE3E3] rounded-lg px-3 py-2 flex flex-wrap items-center gap-1.5">
                        <select aria-label="Sort" value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="h-8 px-2 border border-[#CBD5D7] rounded-sm text-[13px] text-[#202B2C] bg-white focus:outline-none focus:border-[#073B3E]">
                          <option value="priority">Sort: Priority</option>
                          <option value="newest">Sort: Newest</option>
                        </select>
                        <select aria-label="Time" value={timeFilter} onChange={(e) => setTimeFilter(e.target.value)} className="h-8 px-2 border border-[#CBD5D7] rounded-sm text-[13px] text-[#202B2C] bg-white focus:outline-none focus:border-[#073B3E]">
                          <option value="all">All Time</option>
                          <option value="today">Today</option>
                          <option value="week">Last 7 days</option>
                        </select>
                        <select aria-label="Taluka" value={talukaFilter} onChange={(e) => setTalukaFilter(e.target.value)} className="h-8 px-2 border border-[#CBD5D7] rounded-sm text-[13px] text-[#202B2C] bg-white focus:outline-none focus:border-[#073B3E]">
                          {talukas.map((tk) => <option key={tk} value={tk}>{tk === 'ALL' ? 'All Talukas' : tk}</option>)}
                        </select>
                        <select aria-label="Category" value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="h-8 px-2 border border-[#CBD5D7] rounded-sm text-[13px] text-[#202B2C] bg-white focus:outline-none focus:border-[#073B3E]">
                          {categoriesList.map((c) => <option key={c} value={c}>{c === 'ALL' ? 'All Categories' : c}</option>)}
                        </select>
                        <select aria-label="Priority" value={prioFilter} onChange={(e) => setPrioFilter(e.target.value)} className="h-8 px-2 border border-[#CBD5D7] rounded-sm text-[13px] text-[#202B2C] bg-white focus:outline-none focus:border-[#073B3E]">
                          <option value="ALL">All Priorities</option>
                          <option value="CRITICAL">Critical</option>
                          <option value="HIGH">High</option>
                          <option value="MEDIUM">Medium</option>
                          <option value="LOW">Low</option>
                        </select>
                        <select aria-label="Routing Decisions" value={gateFilter} onChange={(e) => setGateFilter(e.target.value)} className="h-8 px-2 border border-[#CBD5D7] rounded-sm text-[13px] text-[#202B2C] bg-white focus:outline-none focus:border-[#073B3E]">
                          <option value="ALL">All Routing</option>
                          <option value="AUTO_ROUTED">Auto Routed</option>
                          <option value="HUMAN_REVIEW_REQUIRED">Needs Review</option>
                        </select>
                        <span className="hidden lg:block h-4 w-px bg-[#D6DFDF] mx-0.5" aria-hidden="true" />
                        <button
                          type="button"
                          aria-pressed={atRiskOnly}
                          onClick={() => setAtRiskOnly((v) => !v)}
                          className={`h-8 px-2.5 rounded-sm border text-[13px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                            atRiskOnly
                              ? 'bg-[#FDECEC] border-[#D32F2F] text-[#D32F2F]'
                              : 'bg-white border-transparent text-[#202B2C] hover:bg-[#F4F6F6]'
                          }`}
                        >
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>At-risk</span>
                        </button>
                        <button
                          type="button"
                          onClick={clearAllFilters}
                          className="ml-auto h-8 px-2.5 rounded-sm border border-[#CBD5D7] bg-white text-[11px] font-semibold text-[#202B2C] hover:bg-[#F4F6F6] inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Clear Filters</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Complaints Table / Card View */}
                  {loading ? (
                    <div className="h-48 bg-white border border-[#DCE3E3] rounded animate-pulse" />
                  ) : filtered.length === 0 ? (
                    <div className="p-6 bg-white border border-[#DCE3E3] rounded text-sm text-[#556466] flex flex-wrap items-center justify-between gap-2">
                      <span>{activeFilterCount > 0 ? `No complaints match your filters (${activeFilterCount} active).` : 'No complaints assigned yet.'}</span>
                      {activeFilterCount > 0 && (
                        <button type="button" onClick={clearAllFilters} className="h-9 px-3 rounded bg-[#F4C542] text-[#073B3E] text-xs font-bold cursor-pointer">
                          Clear Filters
                        </button>
                      )}
                    </div>
                  ) : viewMode === 'table' ? (
                    <div className="bg-white border border-[#DCE3E3] rounded overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-sm">
                          <thead className="bg-[#F2F6F6] text-[#073B3E] border-b border-[#DCE3E3]">
                            <tr className="text-xs font-bold tracking-wide">
                              <th className="py-3 px-4 whitespace-nowrap">Case ID</th>
                              <th className="py-3 px-4">Summary</th>
                              <th className="py-3 px-4 whitespace-nowrap">Location</th>
                              <th className="py-3 px-4 whitespace-nowrap">Priority</th>
                              <th className="py-3 px-4 whitespace-nowrap">Deadline</th>
                              <th className="py-3 px-4 whitespace-nowrap">Status</th>
                              <th className="py-3 px-4 text-right whitespace-nowrap">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E6ECEC]">
                            {paginated.map((item) => {
                              const deadline = getDeadlinePhrase(item);
                              const isUrgentDeadline = /today|overdue|hour/i.test(deadline);
                              return (
                                <tr
                                  key={item.grievance_id}
                                  onClick={() => openComplaint(item.grievance_id)}
                                  className={`hover:bg-[#F8FAFA] cursor-pointer transition-colors align-middle ${getRowAccentClass(item)}`}
                                >
                                  <td className="py-3.5 px-4 whitespace-nowrap">
                                    <a
                                      href={`#/${rolePrefix}/complaints/${encodeURIComponent(item.grievance_id)}`}
                                      onClick={(e) => { e.stopPropagation(); openComplaint(item.grievance_id); }}
                                      className={`inline-block px-2.5 py-1 rounded-full border font-mono text-xs font-bold no-underline ${getCaseIdBadgeClass(item)}`}
                                    >
                                      {item.grievance_id}
                                    </a>
                                  </td>
                                  <td className="py-3.5 px-4 max-w-sm">
                                    <p className="text-[13px] text-[#202B2C] font-medium line-clamp-1">
                                      {item.english_translation || item.complaint_text}
                                    </p>
                                  </td>
                                  <td className="py-3.5 px-4 whitespace-nowrap text-xs text-[#202B2C]">
                                    <span className="inline-flex items-center gap-1.5">
                                      <MapPin className="w-3.5 h-3.5 text-[#D32F2F] flex-shrink-0" aria-hidden="true" />
                                      <span>{item.broad_location_taluka || 'Nanded'}</span>
                                    </span>
                                  </td>
                                  <td className="py-3.5 px-4 whitespace-nowrap">{renderPriorityBadge(item.priority)}</td>
                                  <td className="py-3.5 px-4 whitespace-nowrap text-xs">
                                    <span className={`inline-flex items-center gap-1.5 font-medium ${isUrgentDeadline ? 'text-[#D32F2F]' : 'text-[#202B2C]'}`}>
                                      <Clock className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
                                      <span>{deadline}</span>
                                    </span>
                                  </td>
                                  <td className="py-3.5 px-4 whitespace-nowrap">{renderStatusBadge(item)}</td>
                                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                    <div className="inline-flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={(e) => { e.stopPropagation(); openComplaint(item.grievance_id); }}
                                        className="h-8 w-8 rounded-md bg-[#E8C15A] hover:bg-[#DCB246] text-[#073B3E] inline-flex items-center justify-center cursor-pointer transition-colors"
                                        aria-label={`View ${item.grievance_id}`}
                                      >
                                        <Eye className="w-4 h-4" />
                                      </button>
                                      <button
                                        type="button"
                                        aria-label={`More options for ${item.grievance_id}`}
                                        onClick={(e) => { e.stopPropagation(); setShowLocationFor(item); }}
                                        className="h-8 w-8 rounded hover:bg-[#EEF2F2] text-[#556466] inline-flex items-center justify-center cursor-pointer"
                                      >
                                        <MoreVertical className="w-4 h-4" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      {/* Table Footer & Pagination */}
                      <div className="px-4 py-3 border-t border-[#E6ECEC] bg-[#FAFBFB] flex flex-wrap items-center justify-between gap-2 text-xs text-[#556466]">
                        <span>
                          Showing <strong className="text-[#202B2C]">{filtered.length === 0 ? 0 : startIdx + 1}–{Math.min(startIdx + PAGE_SIZE, filtered.length)}</strong> of <strong className="text-[#202B2C]">{filtered.length}</strong> complaints
                        </span>
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={safePage <= 1}
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                            aria-label="Previous page"
                            className="h-8 w-8 rounded border border-[#D6DFDF] bg-white flex items-center justify-center text-[#202B2C] hover:bg-[#F4F6F6] disabled:opacity-40 cursor-pointer"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          {Array.from({ length: totalPages }, (_, i) => i + 1).slice(0, 5).map((n) => (
                            <button
                              key={n}
                              type="button"
                              onClick={() => setPage(n)}
                              aria-current={safePage === n ? 'page' : undefined}
                              className={`h-8 min-w-[2rem] px-2 rounded text-xs font-bold cursor-pointer ${
                                safePage === n
                                  ? 'bg-[#E8C15A] text-[#073B3E]'
                                  : 'border border-[#D6DFDF] bg-white text-[#202B2C] hover:bg-[#F4F6F6]'
                              }`}
                            >
                              {n}
                            </button>
                          ))}
                          <button
                            type="button"
                            disabled={safePage >= totalPages}
                            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                            aria-label="Next page"
                            className="h-8 w-8 rounded border border-[#D6DFDF] bg-white flex items-center justify-center text-[#202B2C] hover:bg-[#F4F6F6] disabled:opacity-40 cursor-pointer"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {paginated.map((item) => (
                          <article
                            key={item.grievance_id}
                            onClick={() => openComplaint(item.grievance_id)}
                            className={`p-4 bg-white border border-[#DCE3E3] rounded space-y-2.5 cursor-pointer hover:shadow-sm transition-shadow ${getRowAccentClass(item)}`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <a href={`#/${rolePrefix}/complaints/${encodeURIComponent(item.grievance_id)}`} onClick={(e) => { e.stopPropagation(); openComplaint(item.grievance_id); }} className={`inline-block px-2.5 py-0.5 rounded-full border font-mono text-xs font-bold no-underline ${getCaseIdBadgeClass(item)}`}>
                                {item.grievance_id}
                              </a>
                              <div className="flex items-center gap-2">{renderPriorityBadge(item.priority)}{renderStatusBadge(item)}</div>
                            </div>
                            <p className="text-[13px] font-medium text-[#202B2C] leading-snug line-clamp-2">{item.english_translation || item.complaint_text}</p>
                            <div className="flex items-center justify-between text-xs text-[#556466] pt-2 border-t border-[#EDF1F1]">
                              <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-[#D32F2F]" /> {item.broad_location_taluka || 'Nanded'}</span>
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); openComplaint(item.grievance_id); }}
                                className="h-7 px-3 rounded-full bg-[#F4C542] text-[#073B3E] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Eye className="w-3 h-3" /> View
                              </button>
                            </div>
                          </article>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {section === 'groups' && (
                <div className="space-y-3">
                  {clusters.length === 0 ? (
                    <div className="p-6 bg-white border border-[#DCE3E3] rounded-sm text-sm text-[#556466]">
                      No duplicate groups detected right now.
                    </div>
                  ) : clusters.map((cl, groupIdx) => {
                    const groupId = cl.incident_group_id || cl.cluster_id;
                    const problemTitle = cl.summary || cl.title || cl.category || cl.taluka || groupId;
                    const embeddedMembers = Array.isArray(cl.members) ? cl.members : [];
                    const localMembers = tickets.filter(
                      (t) => t.incident_group_id === groupId || t.cluster_id === groupId
                    );
                    const members = groupMembersMap[groupId] || (embeddedMembers.length > 0 ? embeddedMembers : localMembers);
                    const memberCount = cl.count || cl.member_count || members.length || 0;
                    const isOpen = expandedGroupId === groupId;

                    const toggleGroup = async () => {
                      if (isOpen) {
                        setExpandedGroupId(null);
                        return;
                      }
                      setExpandedGroupId(groupId);
                      if (!groupMembersMap[groupId] && embeddedMembers.length === 0) {
                        setGroupMembersLoading(true);
                        try {
                          const res = await fetchClusterMembers(groupId);
                          const list = Array.isArray(res?.members) ? res.members : (Array.isArray(res) ? res : []);
                          setGroupMembersMap((prev) => ({ ...prev, [groupId]: list }));
                        } catch {
                          setGroupMembersMap((prev) => ({ ...prev, [groupId]: localMembers }));
                        } finally {
                          setGroupMembersLoading(false);
                        }
                      }
                    };

                    return (
                      <div key={groupId} className="bg-white border border-[#DCE3E3] rounded-sm overflow-hidden">
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={toggleGroup}
                          className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#F4F7F7] cursor-pointer transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-6 h-6 rounded-sm bg-[#073B3E] text-white text-xs font-bold font-mono flex items-center justify-center flex-shrink-0">
                              {groupIdx + 1}
                            </span>
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-[#073B3E] truncate">{problemTitle}</div>
                              <div className="text-[11px] font-mono text-[#556466] mt-0.5">{groupId}</div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2.5 flex-shrink-0">
                            <span className="px-2.5 py-0.5 rounded-full bg-[#E8C15A] text-[#073B3E] text-xs font-bold whitespace-nowrap">
                              {memberCount} {memberCount === 1 ? 'complaint' : 'complaints'}
                            </span>
                            <ChevronDown className={`w-4 h-4 text-[#073B3E] transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                          </div>
                        </button>

                        {isOpen && (
                          <div className="border-t border-[#E6ECEC] bg-[#FAFBFB]">
                            {groupMembersLoading && members.length === 0 ? (
                              <div className="px-4 py-3 text-xs text-[#556466]">Loading complaints...</div>
                            ) : members.length === 0 ? (
                              <div className="px-4 py-3 text-xs text-[#556466]">No complaints found in this group.</div>
                            ) : (
                              <ul className="divide-y divide-[#E6ECEC]">
                                {members.map((m, idx) => {
                                  const cid = m.grievance_id || m.id;
                                  const citizen = m.citizen_name || (m.sensitive || m.identity_hiding ? 'Protected Citizen' : 'Citizen');
                                  return (
                                    <li key={cid}>
                                      <button
                                        type="button"
                                        onClick={() => openComplaint(cid)}
                                        className="w-full px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-[#F0F5F5] cursor-pointer transition-colors"
                                      >
                                        <div className="flex items-center gap-3 min-w-0">
                                          <span className="w-5 text-xs font-bold font-mono text-[#556466] flex-shrink-0">
                                            {idx + 1}.
                                          </span>
                                          <span className="px-2 py-0.5 rounded-sm bg-[#F2F6F6] border border-[#CBD7D7] text-[#073B3E] font-mono text-xs font-bold flex-shrink-0">
                                            {cid}
                                          </span>
                                          <span className="text-xs font-semibold text-[#202B2C] truncate">
                                            {citizen}
                                          </span>
                                        </div>
                                        <span className="text-[11px] font-semibold text-[#073B3E] underline flex-shrink-0">
                                          Open complaint →
                                        </span>
                                      </button>
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {section === 'map' && <div className="bg-white border border-[#DCE3E3] rounded p-2"><HotspotMap grievances={tickets} /></div>}

              {section === 'reports' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-1.5 border-b border-[#DCE3E3] pb-2" role="tablist">
                    {[['weekly', 'Weekly report'], ['actions', 'Action Center'], ['performance', 'Performance'], ['backtest', 'Prediction Accuracy Report'], ['audit', 'Audit entries']].map(([id, label]) => (
                      <button key={id} type="button" role="tab" aria-selected={reportTab === id} onClick={() => setReportTab(id)} className={`h-9 px-3.5 rounded border text-xs font-semibold cursor-pointer ${reportTab === id ? 'bg-[#073B3E] text-white border-[#073B3E]' : 'bg-white text-[#202B2C] border-[#D6DFDF]'}`}>
                        {label}
                      </button>
                    ))}
                  </div>
                  {reportTab === 'weekly' && (() => {
                    const total = tickets.length;
                    const resolvedCount = tickets.filter((t) => getTicketState(t) === 'resolved').length;
                    const overdueCount = tickets.filter((t) => getTicketState(t) === 'overdue').length;
                    const reopenedCount = tickets.filter((t) => getTicketState(t) === 'reopened').length;
                    const openCount = total - resolvedCount;
                    const rate = total > 0 ? ((resolvedCount / total) * 100).toFixed(1) : '0.0';

                    const byPriority = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map((p) => ({
                      label: p.charAt(0) + p.slice(1).toLowerCase(),
                      count: tickets.filter((t) => String(t.priority || 'MEDIUM').toUpperCase() === p).length,
                    }));
                    const talukaCounts = Object.entries(
                      tickets.reduce((acc, t) => {
                        const tk = t.broad_location_taluka || 'Unspecified';
                        acc[tk] = (acc[tk] || 0) + 1;
                        return acc;
                      }, {})
                    ).sort((a, b) => b[1] - a[1]);

                    return (
                      <div className="space-y-4">
                        <div className="px-4 py-3 bg-white border border-[#DCE3E3] rounded-sm flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <div className="text-sm font-bold text-[#073B3E]">Weekly Report — {deptName}</div>
                            <div className="text-xs text-[#556466]">Real live analytics for {currentUser?.name || 'Officer'} ({currentUser?.department_id || 'ALL'}).</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => downloadWeeklyReport().catch(() => setError('Unable to download weekly report.'))}
                            className="h-9 px-3.5 rounded-sm bg-[#E8C15A] hover:bg-[#DCB246] text-[#073B3E] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Download Weekly PDF</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5">
                          <div className="px-3 py-2 bg-white border border-[#DCE3E3] rounded-sm">
                            <div className="text-xs font-semibold text-[#4A5B5E]">Total Assigned</div>
                            <div className="text-2xl font-bold font-mono text-[#073B3E]">{total}</div>
                          </div>
                          <div className="px-3 py-2 bg-white border border-[#DCE3E3] rounded-sm">
                            <div className="text-xs font-semibold text-[#4A5B5E]">Open / Active</div>
                            <div className="text-2xl font-bold font-mono text-[#2563EB]">{openCount}</div>
                          </div>
                          <div className="px-3 py-2 bg-white border border-[#DCE3E3] rounded-sm">
                            <div className="text-xs font-semibold text-[#4A5B5E]">Resolved</div>
                            <div className="text-2xl font-bold font-mono text-[#13805C]">{resolvedCount}</div>
                          </div>
                          <div className="px-3 py-2 bg-white border border-[#DCE3E3] rounded-sm">
                            <div className="text-xs font-semibold text-[#4A5B5E]">Overdue / Reopened</div>
                            <div className="text-2xl font-bold font-mono text-[#D32F2F]">{overdueCount + reopenedCount}</div>
                          </div>
                          <div className="px-3 py-2 bg-white border border-[#DCE3E3] rounded-sm">
                            <div className="text-xs font-semibold text-[#4A5B5E]">Resolution Rate</div>
                            <div className="text-2xl font-bold font-mono text-[#073B3E]">{rate}%</div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div className="bg-white border border-[#DCE3E3] rounded-sm p-4 space-y-2.5">
                            <div className="text-sm font-bold text-[#073B3E]">By Priority</div>
                            {byPriority.map((row) => (
                              <div key={row.label} className="space-y-1">
                                <div className="flex justify-between text-xs font-medium text-[#202B2C]">
                                  <span>{row.label}</span>
                                  <span className="font-mono font-bold">{row.count}</span>
                                </div>
                                <div className="h-2 bg-[#EEF3F3] rounded-full overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${
                                      row.label === 'Critical' || row.label === 'High' ? 'bg-[#D32F2F]' :
                                      row.label === 'Medium' ? 'bg-[#E8C15A]' : 'bg-[#64748B]'
                                    }`}
                                    style={{ width: `${total > 0 ? Math.round((row.count / total) * 100) : 0}%` }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>

                          <div className="bg-white border border-[#DCE3E3] rounded-sm p-4 space-y-2.5">
                            <div className="text-sm font-bold text-[#073B3E]">By Taluka</div>
                            {talukaCounts.length === 0 ? (
                              <div className="text-xs text-[#556466]">No live complaints yet.</div>
                            ) : talukaCounts.map(([tk, cnt]) => (
                              <div key={tk} className="space-y-1">
                                <div className="flex justify-between text-xs font-medium text-[#202B2C]">
                                  <span>{tk}</span>
                                  <span className="font-mono font-bold">{cnt}</span>
                                </div>
                                <div className="h-2 bg-[#EEF3F3] rounded-full overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-[#073B3E]"
                                    style={{ width: `${total > 0 ? Math.round((cnt / total) * 100) : 0}%` }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                  {reportTab === 'actions' && <ActionCenter />}
                  {reportTab === 'performance' && (
                    <div className="space-y-4">
                      {(() => {
                        const deptGroups = tickets.reduce((acc, t) => {
                          const did = t.department_id || 'UNASSIGNED';
                          if (!acc[did]) {
                            const dObj = departments.find((d) => d.department_id === did);
                            acc[did] = {
                              department_id: did,
                              department_name: dObj?.department_name || did,
                              total_assigned: 0,
                              resolved: 0,
                              sla_breached: 0,
                            };
                          }
                          acc[did].total_assigned += 1;
                          const st = getTicketState(t);
                          if (st === 'resolved') acc[did].resolved += 1;
                          if (st === 'overdue') acc[did].sla_breached += 1;
                          return acc;
                        }, {});
                        const rows = Object.values(deptGroups)
                          .map((r) => ({
                            ...r,
                            rate: r.total_assigned > 0 ? Math.round((r.resolved / r.total_assigned) * 100) : 0,
                          }))
                          .sort((a, b) => b.rate - a.rate || b.resolved - a.resolved);
                        const totalAssigned = rows.reduce((s, r) => s + r.total_assigned, 0);
                        const totalResolved = rows.reduce((s, r) => s + r.resolved, 0);
                        const totalBreached = rows.reduce((s, r) => s + r.sla_breached, 0);
                        const overallRate = totalAssigned > 0 ? ((totalResolved / totalAssigned) * 100).toFixed(1) : '0.0';
                        const topDept = rows[0] || null;

                        if (rows.length === 0) {
                          return (
                            <div className="p-8 bg-white border border-[#DCE3E3] rounded-sm text-center text-sm text-[#556466]">
                              No live complaints assigned yet. Performance metrics will appear here once complaints are received.
                            </div>
                          );
                        }

                        return (
                          <>
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                              <div className="px-3 py-2 bg-white border border-[#DCE3E3] rounded-sm">
                                <div className="text-sm text-[#4A5B5E] font-semibold">Total Assigned</div>
                                <div className="text-[1.75rem] font-bold font-mono text-[#073B3E] leading-tight">{totalAssigned}</div>
                                <div className="text-xs text-[#556466] truncate">{isAdmin ? 'All live complaints' : deptName}</div>
                              </div>
                              <div className="px-3 py-2 bg-white border border-[#DCE3E3] rounded-sm">
                                <div className="text-sm text-[#4A5B5E] font-semibold">Total Resolved</div>
                                <div className="text-[1.75rem] font-bold font-mono text-[#13805C] leading-tight">{totalResolved}</div>
                                <div className="text-xs text-[#556466]">Resolution rate: {overallRate}%</div>
                              </div>
                              <div className="px-3 py-2 bg-white border border-[#DCE3E3] rounded-sm">
                                <div className="text-sm text-[#4A5B5E] font-semibold">Overdue / SLA Breached</div>
                                <div className="text-[1.75rem] font-bold font-mono text-[#D32F2F] leading-tight">{totalBreached}</div>
                                <div className="text-xs text-[#556466]">Live overdue tickets</div>
                              </div>
                              <div className="px-3 py-2 bg-white border border-[#DCE3E3] rounded-sm">
                                <div className="text-sm text-[#4A5B5E] font-semibold">Top Performing</div>
                                <div className="text-base font-bold text-[#073B3E] leading-tight truncate">{topDept?.department_name || '—'}</div>
                                <div className="text-xs text-[#556466]">{topDept ? `${topDept.rate}% resolved` : 'No data'}</div>
                              </div>
                            </div>

                            <div className="bg-white border border-[#DCE3E3] rounded-sm overflow-hidden">
                              <div className="px-4 py-3 border-b border-[#E6ECEC] flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <div className="text-sm font-bold text-[#073B3E]">Live Department Performance</div>
                                  <div className="text-[11px] text-[#556466]">Calculated strictly from real assigned live complaints (no seed/demo numbers).</div>
                                </div>
                              </div>
                              <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs border-collapse">
                                  <thead className="bg-[#F2F6F6] text-[#073B3E] border-b border-[#DCE3E3]">
                                    <tr>
                                      <th className="py-2.5 px-4 font-bold">Rank</th>
                                      <th className="py-2.5 px-4 font-bold">Department</th>
                                      <th className="py-2.5 px-4 font-bold">Assigned</th>
                                      <th className="py-2.5 px-4 font-bold">Resolved</th>
                                      <th className="py-2.5 px-4 font-bold">Overdue</th>
                                      <th className="py-2.5 px-4 font-bold">Rate %</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-[#E6ECEC]">
                                    {rows.map((r, i) => (
                                      <tr key={r.department_id} className="hover:bg-[#F8FAFA]">
                                        <td className="py-3 px-4 font-mono font-bold text-[#073B3E]">#{i + 1}</td>
                                        <td className="py-3 px-4">
                                          <div className="font-bold text-[#202B2C]">{r.department_name}</div>
                                          <div className="text-[10px] font-mono text-[#556466]">{r.department_id}</div>
                                        </td>
                                        <td className="py-3 px-4 font-mono font-semibold">{r.total_assigned}</td>
                                        <td className="py-3 px-4 font-mono font-semibold text-[#13805C]">{r.resolved}</td>
                                        <td className="py-3 px-4 font-mono font-semibold text-[#D32F2F]">{r.sla_breached}</td>
                                        <td className="py-3 px-4">
                                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                            r.rate >= 80 ? 'bg-[#E6F4EF] text-[#13805C]' :
                                            r.rate >= 50 ? 'bg-[#FFF5D6] text-[#8A5A00]' :
                                            'bg-[#FDECEC] text-[#D32F2F]'
                                          }`}>
                                            {r.rate}%
                                          </span>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  )}
                  {reportTab === 'backtest' && <SLABacktestProof />}
                  {reportTab === 'audit' && (() => {
                    const actorOptions = ['ALL', ...Array.from(new Set(auditLogs.map((l) => l.actor).filter(Boolean))).sort()];
                    const aq = auditSearch.trim().toLowerCase();
                    const filteredAudit = auditLogs.filter((log) => {
                      if (auditActorFilter !== 'ALL' && log.actor !== auditActorFilter) return false;
                      if (aq) {
                        const hay = [log.actor, log.grievance_id, log.policy_rule, log.reasoning].filter(Boolean).join(' ').toLowerCase();
                        if (!hay.includes(aq)) return false;
                      }
                      return true;
                    });
                    return (
                    <div className="bg-white border border-[#DCE3E3] rounded-sm overflow-hidden">
                      <div className="px-4 py-2.5 border-b border-[#E6ECEC] flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#073B3E]">Audit Log</div>
                          <div className="text-xs text-[#556466]">System routing, policy gate, and officer action history.</div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="relative flex items-center">
                            <Search className="w-3.5 h-3.5 absolute left-2.5 text-[#64748B] pointer-events-none" />
                            <input
                              type="search"
                              value={auditSearch}
                              onChange={(e) => setAuditSearch(e.target.value)}
                              placeholder="Search Case ID, rule..."
                              className="h-8 w-44 sm:w-52 pl-8 pr-2.5 border border-[#CBD5D7] rounded-sm text-xs bg-white text-[#202B2C] placeholder:text-[#64748B] focus:outline-none focus:border-[#073B3E]"
                            />
                          </div>
                          <select
                            aria-label="Filter by actor"
                            value={auditActorFilter}
                            onChange={(e) => setAuditActorFilter(e.target.value)}
                            className="h-8 px-2 border border-[#CBD5D7] rounded-sm text-xs text-[#202B2C] bg-white focus:outline-none focus:border-[#073B3E]"
                          >
                            {actorOptions.map((act) => (
                              <option key={act} value={act}>{act === 'ALL' ? 'All Actors' : act}</option>
                            ))}
                          </select>
                          {(auditSearch || auditActorFilter !== 'ALL') && (
                            <button
                              type="button"
                              onClick={() => { setAuditSearch(''); setAuditActorFilter('ALL'); }}
                              className="h-8 px-2.5 rounded-sm border border-[#CBD5D7] bg-white hover:bg-[#F4F7F7] text-xs font-semibold text-[#073B3E] cursor-pointer"
                            >
                              Clear
                            </button>
                          )}
                          <span className="px-2.5 py-0.5 rounded-full bg-[#F4F7F7] border border-[#D6DFDF] text-xs font-semibold text-[#073B3E] whitespace-nowrap">
                            {filteredAudit.length} / {auditLogs.length}
                          </span>
                        </div>
                      </div>
                      {filteredAudit.length === 0 ? (
                        <div className="p-6 text-sm text-[#556466] text-center">No matching audit entries found.</div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs border-collapse">
                            <thead className="bg-[#F2F6F6] text-[#073B3E] border-b border-[#DCE3E3]">
                              <tr>
                                <th className="py-2.5 px-4 font-bold whitespace-nowrap">Actor</th>
                                <th className="py-2.5 px-4 font-bold whitespace-nowrap">Case ID</th>
                                <th className="py-2.5 px-4 font-bold whitespace-nowrap">Policy Rule</th>
                                <th className="py-2.5 px-4 font-bold">Reasoning</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E6ECEC]">
                              {filteredAudit.map((log, i) => (
                                <tr key={i} className="hover:bg-[#F8FAFA] align-top transition-colors">
                                  <td className="py-3 px-4 whitespace-nowrap">
                                    <span className="inline-block px-2 py-0.5 rounded-sm bg-[#EEF3F3] border border-[#D0DBDB] text-[#073B3E] font-mono text-[11px] font-bold">
                                      {log.actor}
                                    </span>
                                  </td>
                                  <td className="py-3 px-4 whitespace-nowrap">
                                    {log.grievance_id ? (
                                      <button
                                        type="button"
                                        onClick={() => openComplaint(log.grievance_id)}
                                        className="px-2 py-0.5 rounded-sm bg-[#FFF5D6] border border-[#F4DC94] text-[#8A5A00] font-mono text-[11px] font-bold hover:bg-[#E8C15A] hover:text-[#073B3E] cursor-pointer transition-colors"
                                      >
                                        {log.grievance_id}
                                      </button>
                                    ) : '—'}
                                  </td>
                                  <td className="py-3 px-4 whitespace-nowrap font-medium text-[#202B2C]">{log.policy_rule || '—'}</td>
                                  <td className="py-3 px-4 text-[#4A5B5E] leading-relaxed">{log.reasoning || '—'}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                    );
                  })()}
                </div>
              )}

              {section === 'alerts' && (
                <div className="space-y-3">
                  {reopenAlerts.length === 0 ? <p className="p-4 bg-white border border-[#DCE3E3] rounded text-sm text-[#556466]">No unseen reopened alerts.</p> : reopenAlerts.map((t) => (
                    <div key={t.grievance_id} className="p-4 bg-white border border-[#DCE3E3] border-l-4 border-l-[#D32F2F] rounded flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="font-mono font-bold text-sm text-[#073B3E]">{t.grievance_id} — Reopened by citizen</div>
                        <div className="text-xs text-[#556466]">Reopen number {t.dispute_count || 1} · Priority {t.priority || 'MEDIUM'}</div>
                      </div>
                      <div className="flex gap-2">
                        <button type="button" onClick={() => openComplaint(t.grievance_id)} className="h-9 px-3 rounded bg-[#F4C542] text-[#073B3E] text-xs font-bold cursor-pointer">Open complaint</button>
                        <button type="button" onClick={() => saveSeen({ ...seenMap, [t.grievance_id]: t.dispute_count || 1 })} className="h-9 px-3 rounded border border-[#D6DFDF] bg-white text-xs font-semibold cursor-pointer">Mark as seen</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {showReassign && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Reassign complaint">
          <div className="bg-white border border-[#D6DFDF] rounded p-5 max-w-sm w-full space-y-4">
            <h3 className="text-base font-bold text-[#073B3E]">Reassign {activeTicket?.grievance_id}</h3>
            <select value={reassignDept} onChange={(e) => setReassignDept(e.target.value)} className="w-full h-10 px-3 border border-[#CBD5D7] rounded text-sm bg-white">
              {departments.map((d) => <option key={d.department_id} value={d.department_id}>{d.department_id} — {d.department_name}</option>)}
            </select>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowReassign(false)} className="h-9 px-4 border border-[#D6DFDF] rounded text-xs font-semibold cursor-pointer">Cancel</button>
              <button type="button" disabled={submitting} onClick={handleReassign} className="h-9 px-4 bg-[#073B3E] text-white rounded text-xs font-bold cursor-pointer">Confirm</button>
            </div>
          </div>
        </div>
      )}

      <OfficerAccountModal isOpen={showProfile} onClose={() => setShowProfile(false)} currentUser={currentUser} />
      {showReceiptFor && <ComplaintReceiptModal isOpen={Boolean(showReceiptFor)} onClose={() => setShowReceiptFor(null)} ticket={showReceiptFor} />}
      {showLocationFor && <LocationDetailsModal isOpen={Boolean(showLocationFor)} onClose={() => setShowLocationFor(null)} ticket={showLocationFor} />}
    </div>
  );
}
