import React, { useState, useEffect, useMemo } from 'react';
import {
  Route, Droplets, Zap, Lightbulb, Trash2, HeartPulse, GraduationCap, MoreHorizontal, Mic, Copy, Check, Download
} from 'lucide-react';
import { useUi } from '../context/UiContext';
import GovShell from './GovShell';
import TownIllustration from './TownIllustration';
import ProgressSteps from './ProgressSteps';
import CommunityFeed from '../components/CommunityFeed';
import CitizenChatbot from '../components/CitizenChatbot';
import CitizenAccountModal from '../components/CitizenAccountModal';
import ComplaintReceiptModal from '../components/ComplaintReceiptModal';
import {
  fetchLiveGrievances, fetchComplaintTimeline, fetchInfoRequests,
  analyzeIntake, submitGrievance, updateGrievanceStatus, downloadComplaintReceiptPdf,
  trackGuestGrievance
} from '../api';
import {
  getDeadlinePhrase, getDeadlineColorClass, getPlainStatusLabel,
  getStatusColorClass, getProgressStepIndex, isAwaitingConfirmation
} from './ui2Helpers';

const CATEGORY_TILES = [
  { id: 'Roads', label: 'Roads', desc: 'Potholes, broken roads, footpaths', icon: Route },
  { id: 'Water Supply', label: 'Water supply', desc: 'Pipeline leaks, low pressure, irregular supply', icon: Droplets },
  { id: 'Electricity', label: 'Electricity', desc: 'Power cuts, exposed wires, poles', icon: Zap },
  { id: 'Street Lighting', label: 'Street lights', desc: 'Dark streets, non-working lamps', icon: Lightbulb },
  { id: 'Sanitation', label: 'Sanitation', desc: 'Garbage collection, clogged drains', icon: Trash2 },
  { id: 'Public Health', label: 'Health', desc: 'Clinic facilities, vector control', icon: HeartPulse },
  { id: 'Education', label: 'Education', desc: 'School buildings, drinking water', icon: GraduationCap },
  { id: 'Other', label: 'Other', desc: 'Any other civic service issue', icon: MoreHorizontal },
];

const CITIZEN_NAV = [
  { id: 'home', label: 'Home' },
  { id: 'lodge', label: 'Lodge Complaint' },
  { id: 'track', label: 'Track Complaint' },
  { id: 'mine', label: 'My Complaints' },
  { id: 'community', label: 'Community Issues' },
  { id: 'help', label: 'Help' },
];

const HOME_COPY = {
  en: {
    greeting: 'Namaste',
    subtitle: 'Report a civic issue or follow your complaint.',
    lodgeBtn: 'Lodge a complaint',
    trackBtn: 'Track a complaint',
    whatReport: 'What do you want to report?',
    recentTitle: 'My recent complaints',
    viewAll: 'View all',
    noTickets: 'You have not lodged any complaints yet.',
    colNum: 'Number',
    colSubj: 'Subject',
    colDept: 'Department',
    colExp: 'Expected by',
    colStatus: 'Status',
    confirmPrompt: 'Please confirm the fix for',
    replyPrompt: 'An officer has asked for your reply on',
    yesFixed: 'Yes, it is fixed',
    noNotFixed: 'No, not fixed',
    reply: 'Reply',
  },
  mr: {
    greeting: 'नमस्ते',
    subtitle: 'नागरी समस्या नोंदवा किंवा तुमच्या तक्रारीचा पाठपुरावा करा.',
    lodgeBtn: 'तक्रार नोंदवा',
    trackBtn: 'तक्रार ट्रॅक करा',
    whatReport: 'तुम्हाला कोणती समस्या नोंदवायची आहे?',
    recentTitle: 'माझ्या अलीकडील तक्रारी',
    viewAll: 'सर्व पहा',
    noTickets: 'तुम्ही अद्याप कोणतीही तक्रार नोंदवलेली नाही.',
    colNum: 'क्रमांक',
    colSubj: 'विषय',
    colDept: 'विभाग',
    colExp: 'अपेक्षित तारीख',
    colStatus: 'स्थिती',
    confirmPrompt: 'कृपया या तक्रारीच्या निराकरणाची पुष्टी करा:',
    replyPrompt: 'अधिकाऱ्याने या तक्रारीवर तुमचे उत्तर मागितले आहे:',
    yesFixed: 'होय, दुरुस्त झाले आहे',
    noNotFixed: 'नाही, दुरुस्त झालेले नाही',
    reply: 'उत्तर द्या',
  },
  hi: {
    greeting: 'नमस्ते',
    subtitle: 'नागरिक समस्या दर्ज करें या अपनी शिकायत की स्थिति देखें।',
    lodgeBtn: 'शिकायत दर्ज करें',
    trackBtn: 'शिकायत ट्रैक करें',
    whatReport: 'आप किस समस्या की रिपोर्ट करना चाहते हैं?',
    recentTitle: 'मेरी हाल की शिकायतें',
    viewAll: 'सभी देखें',
    noTickets: 'आपने अभी तक कोई शिकायत दर्ज नहीं की है।',
    colNum: 'संख्या',
    colSubj: 'विषय',
    colDept: 'विभाग',
    colExp: 'अपेक्षित तिथि',
    colStatus: 'स्थिति',
    confirmPrompt: 'कृपया इस शिकायत के समाधान की पुष्टि करें:',
    replyPrompt: 'अधिकारी ने इस शिकायत पर आपका जवाब मांगा है:',
    yesFixed: 'हाँ, ठीक हो गया है',
    noNotFixed: 'नहीं, ठीक नहीं हुआ',
    reply: 'जवाब दें',
  },
};

export default function CitizenApp2({
  currentUser,
  categories = [],
  liveTickets = [],
  onTicketSubmitted,
  onLogout,
}) {
  const { lang } = useUi();
  const h = HOME_COPY[lang] || HOME_COPY.en;
  const isGuest = currentUser?.role === 'guest';
  const [nav, setNav] = useState('home');
  const [tickets, setTickets] = useState(Array.isArray(liveTickets) ? liveTickets : []);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState('');
  const [infoMap, setInfoMap] = useState({});
  const [showProfile, setShowProfile] = useState(false);
  const [showReceiptFor, setShowReceiptFor] = useState(null);

  // Lodge complaint state
  const [lodgeMode, setLodgeMode] = useState('form'); // 'chat' | 'form'
  const [step, setStep] = useState(1); // 1 | 2 | 3
  const [selectedCategory, setSelectedCategory] = useState('');
  const [complaintText, setComplaintText] = useState('');
  const [taluka, setTaluka] = useState('Nanded');
  const [locality, setLocality] = useState('');
  const [draft, setDraft] = useState(null);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedTicket, setSubmittedTicket] = useState(null);
  const [copiedId, setCopiedId] = useState(false);
  const [listening, setListening] = useState(false);
  const [micNote, setMicNote] = useState('');

  // Track complaint state
  const [trackQuery, setTrackQuery] = useState('');
  const [trackPhoneLast4, setTrackPhoneLast4] = useState('');
  const [trackedTicket, setTrackedTicket] = useState(null);
  const [trackedTimeline, setTrackedTimeline] = useState([]);
  const [trackError, setTrackError] = useState('');
  const [trackLoading, setTrackLoading] = useState(false);
  const [disputeReason, setDisputeReason] = useState('');
  const [showDisputeBox, setShowDisputeBox] = useState(false);

  const firstName = (currentUser?.name || 'Citizen').split(' ')[0];

  const refreshTickets = async () => {
    if (isGuest) return;
    setLoading(true);
    try {
      const data = await fetchLiveGrievances();
      const list = Array.isArray(data) ? data : [];
      setTickets(list);
      const pendingInfo = {};
      await Promise.all(
        list.slice(0, 6).map(async (item) => {
          try {
            const reqs = await fetchInfoRequests(item.grievance_id);
            const open = (Array.isArray(reqs) ? reqs : []).filter((r) => r.status === 'OPEN');
            if (open.length > 0) pendingInfo[item.grievance_id] = open;
          } catch {}
        })
      );
      setInfoMap(pendingInfo);
    } catch {
      // keep existing state
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isGuest) refreshTickets();
  }, [isGuest]);

  const actionNeededItem = useMemo(() => {
    const confirmTicket = tickets.find((t) => isAwaitingConfirmation(t));
    if (confirmTicket) return { type: 'confirm', ticket: confirmTicket };
    const infoTicket = tickets.find((t) => infoMap[t.grievance_id]?.length > 0);
    if (infoTicket) return { type: 'reply', ticket: infoTicket };
    return null;
  }, [tickets, infoMap]);

  const openTrackFor = async (ticketOrId) => {
    const gid = typeof ticketOrId === 'string' ? ticketOrId : ticketOrId?.grievance_id;
    if (!gid) return;
    setTrackQuery(gid);
    setNav('track');
    setTrackError('');
    setShowDisputeBox(false);
    setTrackLoading(true);
    try {
      if (isGuest) {
        if (!/^\d{4}$/.test(trackPhoneLast4.trim())) {
          setTrackError('Please enter the last 4 digits of the registered phone number.');
          setTrackedTicket(null);
          return;
        }
        const res = await trackGuestGrievance(gid.trim(), trackPhoneLast4.trim());
        setTrackedTicket(res?.ticket || res);
        setTrackedTimeline(Array.isArray(res?.timeline) ? res.timeline : []);
      } else {
        const local = tickets.find((t) => t.grievance_id === gid);
        setTrackedTicket(local || { grievance_id: gid });
        const tl = await fetchComplaintTimeline(gid, 'citizen');
        setTrackedTimeline(Array.isArray(tl) ? tl : []);
      }
    } catch (err) {
      setTrackError(err?.message || 'Complaint not found.');
      setTrackedTicket(null);
      setTrackedTimeline([]);
    } finally {
      setTrackLoading(false);
    }
  };

  const handleConfirmFix = async (ticket, fixed) => {
    if (!ticket) return;
    if (!fixed && !disputeReason.trim()) {
      setShowDisputeBox(true);
      return;
    }
    try {
      await updateGrievanceStatus(ticket.grievance_id, fixed
        ? { status: 'Resolved', actor: 'CITIZEN', citizen_feedback: 'Confirmed fixed by citizen' }
        : { status: 'Reopened', actor: 'CITIZEN', dispute_reason: disputeReason.trim() });
      setNotice(fixed
        ? `Thank you. Complaint ${ticket.grievance_id} is now confirmed resolved.`
        : `Complaint ${ticket.grievance_id} has been reopened for officer review.`);
      setShowDisputeBox(false);
      setDisputeReason('');
      await refreshTickets();
      if (trackedTicket?.grievance_id === ticket.grievance_id) {
        await openTrackFor(ticket.grievance_id);
      }
    } catch (err) {
      setTrackError(err?.message || 'Unable to update complaint status.');
    }
  };

  const startVoice = () => {
    setMicNote('');
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setMicNote('Microphone speech recognition is not supported in this browser. Please type your complaint.');
      return;
    }
    try {
      const rec = new SR();
      rec.lang = 'mr-IN';
      rec.interimResults = false;
      rec.onstart = () => setListening(true);
      rec.onend = () => setListening(false);
      rec.onerror = () => {
        setListening(false);
        setMicNote('Microphone access was blocked or unavailable. Please type your complaint.');
      };
      rec.onresult = (e) => {
        const text = e.results?.[0]?.[0]?.transcript || '';
        if (text) setComplaintText((prev) => (prev ? `${prev} ${text}` : text));
      };
      rec.start();
    } catch {
      setListening(false);
      setMicNote('Unable to start microphone. Please type your complaint.');
    }
  };

  const handlePrepareDraft = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!complaintText.trim() || complaintText.trim().length < 10) {
      setFormError('Please describe your complaint in at least 10 characters.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await analyzeIntake({ text: complaintText.trim(), language: 'mr' });
      setDraft({
        complaint_text: res?.description || complaintText.trim(),
        category: selectedCategory || res?.category_name_suggestion || 'Civic Issue',
        taluka: res?.broad_location_taluka || taluka || 'Nanded',
        locality: res?.broad_location_locality || locality || '',
      });
      setStep(2);
    } catch {
      setDraft({
        complaint_text: complaintText.trim(),
        category: selectedCategory || 'Other',
        taluka: taluka || 'Nanded',
        locality: locality || '',
      });
      setStep(2);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitFinal = async () => {
    if (submitting || !draft) return;
    setFormError('');
    if (!draft.taluka?.trim()) {
      setFormError('Please enter your taluka.');
      return;
    }
    setSubmitting(true);
    try {
      const created = await submitGrievance({
        complaint_text: draft.complaint_text,
        original_text: complaintText.trim(),
        broad_location_taluka: draft.taluka.trim(),
        broad_location_locality: draft.locality?.trim() || 'District Area',
        citizen_name: currentUser?.name || 'Citizen',
        citizen_contact: currentUser?.phone || '',
      });
      setSubmittedTicket(created);
      setStep(3);
      setNotice(`Complaint ${created.grievance_id} submitted successfully.`);
      if (onTicketSubmitted) onTicketSubmitted(created);
      await refreshTickets();
    } catch (err) {
      setFormError(err?.message || 'Unable to submit complaint.');
    } finally {
      setSubmitting(false);
    }
  };

  const openLodgeWithCategory = (catName) => {
    setSelectedCategory(catName);
    setSubmittedTicket(null);
    setStep(1);
    setLodgeMode('form');
    setNotice('');
    setNav('lodge');
  };

  const renderContent = () => {
    if (nav === 'home') {
      const recent = tickets.slice(0, 5);
      const latest = recent[0];
      return (
        <div>
          {/* 1. Hero band (var(--ux4g-color-primary-50)) */}
          <section className="bg-[var(--ux4g-color-primary-50)] border-b border-[var(--ux4g-border-color-neutral-subtle)]">
            <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-10 flex flex-col md:flex-row items-center justify-between gap-8">
              <div className="max-w-xl space-y-3">
                <h1 className="text-2xl sm:text-3xl font-bold text-[var(--ux4g-color-primary-800)]" style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}>
                  {h.greeting}, {firstName}
                </h1>
                <p className="text-base text-[var(--ux4g-text-neutral-primary)]">
                  {h.subtitle}
                </p>
                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => openLodgeWithCategory('')}
                    className="min-h-[44px] px-5 py-2.5 rounded-sm bg-[#05333A] hover:bg-[#0A3A40] text-white font-bold text-sm cursor-pointer transition-colors duration-150"
                  >
                    {h.lodgeBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => setNav('track')}
                    className="min-h-[44px] px-5 py-2.5 rounded-sm bg-white border border-[#05333A] text-[#05333A] hover:bg-[#F4F7F7] font-semibold text-sm cursor-pointer transition-colors duration-150"
                  >
                    {h.trackBtn}
                  </button>
                </div>
              </div>
              <div className="hidden md:block flex-shrink-0">
                <TownIllustration />
              </div>
            </div>
          </section>

          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-10">
            {notice && (
              <div role="status" className="p-3.5 bg-[var(--ux4g-color-primary-50)] border border-[var(--ux4g-color-primary-600)] text-[var(--ux4g-text-neutral-primary)] text-sm font-semibold rounded-[4px]">
                {notice}
              </div>
            )}

            {/* 2. Conditional "Action needed" band */}
            {actionNeededItem && (
              <section className="bg-[var(--ux4g-bg-warning-soft, #fffbeb)] border border-[var(--ux4g-border-color-neutral-subtle)] border-l-4 border-l-[var(--ux4g-text-warning-default, #92400e)] rounded-[4px] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-sm font-semibold text-[var(--ux4g-text-neutral-primary)]">
                  {actionNeededItem.type === 'confirm'
                    ? `${h.confirmPrompt} ${actionNeededItem.ticket.grievance_id}`
                    : `${h.replyPrompt} ${actionNeededItem.ticket.grievance_id}`}
                </p>
                <div className="flex flex-wrap gap-2">
                  {actionNeededItem.type === 'confirm' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleConfirmFix(actionNeededItem.ticket, true)}
                        className="min-h-[44px] px-4 py-2 rounded-[4px] bg-[var(--ux4g-text-success-default, #166534)] text-white text-sm font-semibold cursor-pointer"
                      >
                        {h.yesFixed}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowDisputeBox(true);
                          openTrackFor(actionNeededItem.ticket.grievance_id);
                        }}
                        className="min-h-[44px] px-4 py-2 rounded-[4px] bg-white border border-[var(--ux4g-text-error-default, #991b1b)] text-[var(--ux4g-text-error-default, #991b1b)] text-sm font-semibold cursor-pointer"
                      >
                        {h.noNotFixed}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openTrackFor(actionNeededItem.ticket.grievance_id)}
                      className="min-h-[44px] px-4 py-2 rounded-sm bg-[#05333A] text-white text-sm font-bold cursor-pointer"
                    >
                      {h.reply}
                    </button>
                  )}
                </div>
              </section>
            )}

            {/* 3. Category Tiles (4 desktop, 2 phones) */}
            <section>
              <h2 className="text-xl font-bold text-[var(--ux4g-color-primary-800)] mb-4" style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}>{h.whatReport}</h2>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {CATEGORY_TILES.map((tile) => {
                  const Icon = tile.icon;
                  return (
                    <button
                      key={tile.id}
                      type="button"
                      onClick={() => openLodgeWithCategory(tile.label)}
                      className="min-h-[120px] p-4 bg-white border border-[var(--ux4g-border-color-neutral-subtle)] hover:border-[var(--ux4g-color-primary-600)] focus-visible:border-[var(--ux4g-color-primary-600)] rounded-[6px] text-left flex flex-col gap-2 cursor-pointer transition-colors duration-150"
                    >
                      <span className="w-10 h-10 rounded-full bg-[var(--ux4g-color-primary-50)] border border-[var(--ux4g-border-color-neutral-subtle)] flex items-center justify-center text-[var(--ux4g-color-primary-600)]">
                        <Icon className="w-5 h-5" aria-hidden="true" />
                      </span>
                      <span className="text-base font-bold text-[var(--ux4g-text-neutral-primary)]">{tile.label}</span>
                      <span className="text-xs text-[var(--ux4g-text-neutral-secondary)] leading-snug">{tile.desc}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 4. My recent complaints */}
            {!isGuest && (
              <section>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h2 className="text-xl font-bold text-[var(--ux4g-color-primary-800)]" style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}>{h.recentTitle}</h2>
                  {tickets.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setNav('mine')}
                      className="text-sm font-semibold text-[var(--ux4g-color-primary-600)] hover:underline cursor-pointer"
                    >
                      {h.viewAll} ({tickets.length})
                    </button>
                  )}
                </div>

                {loading ? (
                  <div className="h-24 bg-[var(--ux4g-color-primary-50)] rounded-[4px] animate-pulse" />
                ) : recent.length === 0 ? (
                  <p className="text-sm text-[var(--ux4g-text-neutral-secondary)] border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] p-4">
                    {h.noTickets}
                  </p>
                ) : (
                  <>
                    {/* Desktop table */}
                    <div className="hidden md:block overflow-x-auto border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px]">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead className="bg-[var(--ux4g-color-primary-50)] border-b border-[var(--ux4g-border-color-neutral-subtle)] text-[var(--ux4g-color-primary-800)]">
                          <tr>
                            <th className="py-3 px-4 font-bold">{h.colNum}</th>
                            <th className="py-3 px-4 font-bold">{h.colSubj}</th>
                            <th className="py-3 px-4 font-bold">{h.colDept}</th>
                            <th className="py-3 px-4 font-bold">{h.colExp}</th>
                            <th className="py-3 px-4 font-bold">{h.colStatus}</th>
                            <th className="py-3 px-4 font-bold text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--ux4g-border-color-neutral-subtle)]">
                          {recent.map((item) => (
                            <tr key={item.grievance_id} className="hover:bg-[var(--ux4g-color-primary-50)]/50">
                              <td className="py-3 px-4 font-mono font-bold text-[var(--ux4g-color-primary-600)]">{item.grievance_id}</td>
                              <td className="py-3 px-4 max-w-xs truncate">{item.ai_summary || item.complaint_text}</td>
                              <td className="py-3 px-4">{item.department_id || 'Pending'}</td>
                              <td className={`py-3 px-4 tabular-nums ${getDeadlineColorClass(item)}`}>{getDeadlinePhrase(item)}</td>
                              <td className={`py-3 px-4 ${getStatusColorClass(item.status)}`}>{getPlainStatusLabel(item.status)}</td>
                              <td className="py-3 px-4 text-right">
                                <button
                                  type="button"
                                  onClick={() => openTrackFor(item.grievance_id)}
                                  className="text-[var(--ux4g-color-primary-600)] font-semibold hover:underline cursor-pointer"
                                >
                                  View
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Latest complaint 5-step progress bar */}
                    {latest && (
                      <div className="mt-4 p-4 bg-[var(--ux4g-color-primary-50)] border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] space-y-3">
                        <div className="text-sm font-semibold text-[var(--ux4g-color-primary-800)]">
                          Latest complaint progress: <span className="font-mono">{latest.grievance_id}</span>
                        </div>
                        <ProgressSteps activeIndex={getProgressStepIndex(latest)} />
                      </div>
                    )}

                    {/* Mobile stacked blocks */}
                    <div className="md:hidden space-y-3">
                      {recent.map((item) => (
                        <div key={item.grievance_id} className="p-4 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-sm font-bold text-[var(--ux4g-color-primary-600)]">{item.grievance_id}</span>
                            <span className={`text-xs ${getStatusColorClass(item.status)}`}>{getPlainStatusLabel(item.status)}</span>
                          </div>
                          <p className="text-sm text-[var(--ux4g-text-neutral-primary)] line-clamp-2">{item.ai_summary || item.complaint_text}</p>
                          <div className="text-xs text-[var(--ux4g-text-neutral-secondary)]">
                            Expected by: <span className={getDeadlineColorClass(item)}>{getDeadlinePhrase(item)}</span>
                          </div>
                          <ProgressSteps activeIndex={getProgressStepIndex(item)} />
                          <button
                            type="button"
                            onClick={() => openTrackFor(item.grievance_id)}
                            className="min-h-[44px] text-sm font-semibold text-[var(--ux4g-color-primary-600)] underline cursor-pointer"
                          >
                            View
                          </button>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </section>
            )}

            {/* 5. How it works + Help/Helpline strip */}
            <section className="border-t border-[var(--ux4g-border-color-neutral-subtle)] pt-8 space-y-6">
              <h2 className="text-xl font-bold text-[var(--ux4g-color-primary-800)]">How it works</h2>
              <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
                {[
                  ['1', 'Describe the problem', 'Write or speak in Marathi, Hindi, or English.'],
                  ['2', 'Review and add location', 'Check the summary and enter your area.'],
                  ['3', 'Sent to department', 'Receive a complaint number and expected date.'],
                  ['4', 'Track and confirm', 'Follow updates and confirm when fixed.'],
                ].map(([n, title, desc]) => (
                  <li key={n} className="border-l-2 border-[var(--ux4g-color-primary-600)] pl-3 space-y-1">
                    <div className="text-xs font-bold text-[var(--ux4g-text-warning-default, #92400e)]">Step {n}</div>
                    <div className="font-bold text-[var(--ux4g-text-neutral-primary)]">{title}</div>
                    <p className="text-[var(--ux4g-text-neutral-secondary)]">{desc}</p>
                  </li>
                ))}
              </ol>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-[var(--ux4g-border-color-neutral-subtle)]">
                <div className="p-4 bg-[var(--ux4g-color-primary-50)] border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] flex items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-[var(--ux4g-color-primary-800)]">Need help?</div>
                    <p className="text-xs text-[var(--ux4g-text-neutral-secondary)]">Read common questions on filing and tracking.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setNav('help')}
                    className="min-h-[44px] px-4 py-2 bg-white border border-[var(--ux4g-color-primary-600)] text-[var(--ux4g-color-primary-600)] rounded-[4px] text-sm font-semibold cursor-pointer"
                  >
                    Help / FAQ
                  </button>
                </div>
                <div className="p-4 bg-[var(--ux4g-bg-warning-soft, #fffbeb)] border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px]">
                  <div className="font-bold text-[var(--ux4g-text-neutral-primary)]">Citizen Helpline (Placeholder)</div>
                  <p className="text-xs text-[var(--ux4g-text-neutral-secondary)] mt-0.5">
                    Demo support desk: Mon–Fri, 09:45 AM – 06:15 PM · Not an official helpline number.
                  </p>
                </div>
              </div>
            </section>
          </div>
        </div>
      );
    }

    if (nav === 'lodge') {
      return (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ux4g-border-color-neutral-subtle)] pb-4">
            <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)]">Lodge a complaint</h1>
            <div className="inline-flex border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] overflow-hidden" role="group" aria-label="Filing mode">
              <button
                type="button"
                onClick={() => setLodgeMode('chat')}
                className={`min-h-[44px] px-4 py-2 text-sm font-semibold cursor-pointer ${
                  lodgeMode === 'chat' ? 'bg-[var(--ux4g-color-primary-800)] text-white' : 'bg-white text-[var(--ux4g-text-neutral-primary)] hover:bg-[var(--ux4g-color-primary-50)]'
                }`}
              >
                Speak or chat
              </button>
              <button
                type="button"
                onClick={() => setLodgeMode('form')}
                className={`min-h-[44px] px-4 py-2 text-sm font-semibold cursor-pointer border-l border-[var(--ux4g-border-color-neutral-subtle)] ${
                  lodgeMode === 'form' ? 'bg-[var(--ux4g-color-primary-800)] text-white' : 'bg-white text-[var(--ux4g-text-neutral-primary)] hover:bg-[var(--ux4g-color-primary-50)]'
                }`}
              >
                Fill a form
              </button>
            </div>
          </div>

          {lodgeMode === 'chat' ? (
            <CitizenChatbot
              currentUser={currentUser}
              onTicketCreated={(t) => {
                setSubmittedTicket(t);
                if (onTicketSubmitted) onTicketSubmitted(t);
                refreshTickets();
              }}
            />
          ) : (
            <div className="max-w-3xl space-y-6">
              {/* 3-step progress bar */}
              <ol className="flex items-center gap-3 text-sm border-b border-[var(--ux4g-border-color-neutral-subtle)] pb-3">
                {[[1, '1 Describe'], [2, '2 Review and location'], [3, '3 Confirm']].map(([n, label]) => (
                  <li
                    key={n}
                    className={`px-3 py-1 rounded-[4px] font-semibold ${
                      step === n ? 'bg-[var(--ux4g-color-primary-600)] text-[var(--ux4g-text-neutral-primary)]' : step > n ? 'text-[var(--ux4g-text-success-default, #166534)]' : 'text-[var(--ux4g-text-neutral-secondary)]'
                    }`}
                  >
                    {label}
                  </li>
                ))}
              </ol>

              {formError && (
                <div role="alert" className="p-3 bg-[var(--ux4g-bg-warning-soft, #fffbeb)] border border-[var(--ux4g-text-error-default, #991b1b)] text-[var(--ux4g-text-error-default, #991b1b)] text-sm font-semibold rounded-[4px]">
                  {formError}
                </div>
              )}

              {step === 1 && (
                <form onSubmit={handlePrepareDraft} className="space-y-4">
                  <div>
                    <label htmlFor="u2-cat" className="block text-sm font-bold text-[var(--ux4g-text-neutral-primary)] mb-1">Category</label>
                    <select
                      id="u2-cat"
                      value={selectedCategory}
                      onChange={(e) => setSelectedCategory(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] bg-white text-sm"
                    >
                      <option value="">Select a category (optional)</option>
                      {CATEGORY_TILES.map((c) => <option key={c.id} value={c.label}>{c.label}</option>)}
                    </select>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label htmlFor="u2-desc" className="block text-sm font-bold text-[var(--ux4g-text-neutral-primary)]">Describe your complaint *</label>
                      <button
                        type="button"
                        onClick={startVoice}
                        className="min-h-[44px] px-3 py-1.5 border border-[var(--ux4g-color-primary-600)] text-[var(--ux4g-color-primary-600)] rounded-[4px] text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Mic className="w-4 h-4" aria-hidden="true" />
                        <span>{listening ? 'Listening...' : 'Speak'}</span>
                      </button>
                    </div>
                    <textarea
                      id="u2-desc"
                      rows={5}
                      value={complaintText}
                      onChange={(e) => setComplaintText(e.target.value)}
                      placeholder="Write in Marathi, Hindi, or English..."
                      className="w-full p-3 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] text-base"
                    />
                    <p className="text-xs text-[var(--ux4g-text-neutral-secondary)] mt-1">Include what the problem is, where it is located, and how long it has lasted.</p>
                    {micNote && <p className="text-xs text-[var(--ux4g-text-warning-default, #92400e)] font-semibold mt-1">{micNote}</p>}
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="min-h-[44px] px-6 py-2.5 bg-[var(--ux4g-color-primary-600)] hover:bg-[var(--ux4g-color-primary-700)] disabled:opacity-60 text-[var(--ux4g-text-neutral-primary)] font-bold text-sm rounded-[4px] cursor-pointer"
                  >
                    {submitting ? 'Preparing summary...' : 'Continue to review'}
                  </button>
                </form>
              )}

              {step === 2 && draft && (
                <div className="space-y-4">
                  <div>
                    <label htmlFor="u2-summary" className="block text-sm font-bold text-[var(--ux4g-text-neutral-primary)] mb-1">Summary</label>
                    <textarea
                      id="u2-summary"
                      rows={4}
                      value={draft.complaint_text}
                      onChange={(e) => setDraft({ ...draft, complaint_text: e.target.value })}
                      className="w-full p-3 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] text-base"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="u2-taluka" className="block text-sm font-bold text-[var(--ux4g-text-neutral-primary)] mb-1">Taluka *</label>
                      <input
                        id="u2-taluka"
                        type="text"
                        value={draft.taluka}
                        onChange={(e) => setDraft({ ...draft, taluka: e.target.value })}
                        className="w-full min-h-[44px] px-3 py-2 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px]"
                      />
                    </div>
                    <div>
                      <label htmlFor="u2-loc" className="block text-sm font-bold text-[var(--ux4g-text-neutral-primary)] mb-1">Area / Landmark</label>
                      <input
                        id="u2-loc"
                        type="text"
                        value={draft.locality}
                        onChange={(e) => setDraft({ ...draft, locality: e.target.value })}
                        className="w-full min-h-[44px] px-3 py-2 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px]"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="min-h-[44px] px-5 py-2 border border-[var(--ux4g-color-primary-600)] text-[var(--ux4g-color-primary-600)] rounded-[4px] text-sm font-semibold cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleSubmitFinal}
                      className="min-h-[44px] px-6 py-2 bg-[var(--ux4g-color-primary-600)] hover:bg-[var(--ux4g-color-primary-700)] disabled:opacity-60 text-[var(--ux4g-text-neutral-primary)] font-bold text-sm rounded-[4px] cursor-pointer"
                    >
                      {submitting ? 'Submitting...' : 'Submit complaint'}
                    </button>
                  </div>
                </div>
              )}

              {step === 3 && submittedTicket && (
                <div className="p-6 bg-[var(--ux4g-color-primary-50)] border border-[var(--ux4g-text-success-default, #166534)] rounded-[4px] space-y-4">
                  <h2 className="text-xl font-bold text-[var(--ux4g-text-success-default, #166534)]">Complaint submitted</h2>
                  <p className="text-sm text-[var(--ux4g-text-neutral-primary)]">
                    Your complaint number is <strong className="font-mono">{submittedTicket.grievance_id}</strong>.
                    Expected resolution date: <strong>{submittedTicket.sla_due_date || 'Standard timeline'}</strong>.
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(submittedTicket.grievance_id);
                        setCopiedId(true);
                        setTimeout(() => setCopiedId(false), 2000);
                      }}
                      className="min-h-[44px] px-4 py-2 bg-white border border-[var(--ux4g-color-primary-600)] text-[var(--ux4g-color-primary-600)] rounded-[4px] text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedId ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      <span>{copiedId ? 'Copied' : 'Copy number'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadComplaintReceiptPdf(submittedTicket.grievance_id)}
                      className="min-h-[44px] px-4 py-2 bg-white border border-[var(--ux4g-color-primary-600)] text-[var(--ux4g-color-primary-600)] rounded-[4px] text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>Download receipt</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openTrackFor(submittedTicket.grievance_id)}
                      className="min-h-[44px] px-4 py-2 bg-[var(--ux4g-color-primary-600)] text-white rounded-[4px] text-sm font-semibold cursor-pointer"
                    >
                      Track this complaint
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      );
    }

    if (nav === 'track') {
      return (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-6">
          <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)]">Track a complaint</h1>
          {notice && (
            <div role="status" className="p-3 bg-[var(--ux4g-color-primary-50)] border border-[var(--ux4g-text-success-default, #166534)] text-sm font-semibold rounded-[4px]">{notice}</div>
          )}
          <form
            onSubmit={(e) => { e.preventDefault(); openTrackFor(trackQuery.trim()); }}
            className="flex flex-col sm:flex-row gap-3 items-end p-4 bg-[var(--ux4g-color-primary-50)] border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px]"
          >
            <div className="flex-1 w-full">
              <label htmlFor="u2-track-id" className="block text-sm font-bold text-[var(--ux4g-text-neutral-primary)] mb-1">Complaint number</label>
              <input
                id="u2-track-id"
                type="text"
                value={trackQuery}
                onChange={(e) => setTrackQuery(e.target.value)}
                placeholder="e.g. GRV-LIVE-0006"
                className="w-full min-h-[44px] px-3 py-2 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] bg-white font-mono"
              />
            </div>
            {isGuest && (
              <div className="w-full sm:w-48">
                <label htmlFor="u2-last4" className="block text-sm font-bold text-[var(--ux4g-text-neutral-primary)] mb-1">Last 4 phone digits</label>
                <input
                  id="u2-last4"
                  type="text"
                  maxLength={4}
                  value={trackPhoneLast4}
                  onChange={(e) => setTrackPhoneLast4(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] bg-white font-mono"
                />
              </div>
            )}
            <button
              type="submit"
              className="min-h-[44px] px-6 py-2 bg-[var(--ux4g-color-primary-600)] text-white font-semibold text-sm rounded-[4px] cursor-pointer"
            >
              Search
            </button>
          </form>

          {trackError && (
            <p role="alert" className="text-sm text-[var(--ux4g-text-error-default, #991b1b)] font-semibold">{trackError}</p>
          )}
          {trackLoading && <div className="h-24 bg-[var(--ux4g-color-primary-50)] rounded-[4px] animate-pulse" />}

          {trackedTicket && !trackLoading && (
            <div className="space-y-6">
              <div className="overflow-x-auto border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px]">
                <table className="w-full text-sm text-left">
                  <tbody className="divide-y divide-[var(--ux4g-border-color-neutral-subtle)]">
                    <tr><th className="py-2.5 px-4 bg-[var(--ux4g-color-primary-50)] w-48 font-bold">Complaint number</th><td className="py-2.5 px-4 font-mono font-bold">{trackedTicket.grievance_id}</td></tr>
                    <tr><th className="py-2.5 px-4 bg-[var(--ux4g-color-primary-50)] font-bold">Department</th><td className="py-2.5 px-4">{trackedTicket.department_id || 'Pending assignment'}</td></tr>
                    <tr><th className="py-2.5 px-4 bg-[var(--ux4g-color-primary-50)] font-bold">Status</th><td className={`py-2.5 px-4 ${getStatusColorClass(trackedTicket.status)}`}>{getPlainStatusLabel(trackedTicket.status)}</td></tr>
                    <tr><th className="py-2.5 px-4 bg-[var(--ux4g-color-primary-50)] font-bold">Deadline</th><td className={`py-2.5 px-4 ${getDeadlineColorClass(trackedTicket)}`}>{getDeadlinePhrase(trackedTicket)}</td></tr>
                  </tbody>
                </table>
              </div>

              <div className="p-4 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] flex flex-wrap items-center justify-between gap-3">
                <div className="flex-1 min-w-[240px]">
                  <ProgressSteps activeIndex={getProgressStepIndex(trackedTicket)} />
                </div>
                <button
                  type="button"
                  onClick={() => setShowReceiptFor(trackedTicket.grievance_id)}
                  className="min-h-[44px] px-4 py-2 border border-[var(--ux4g-color-primary-600)] text-[var(--ux4g-color-primary-600)] rounded-[4px] text-sm font-semibold cursor-pointer"
                >
                  Receipt (QR &amp; PDF)
                </button>
              </div>

              {!isGuest && isAwaitingConfirmation(trackedTicket) && (
                <div className="p-4 bg-[var(--ux4g-bg-warning-soft, #fffbeb)] border border-[var(--ux4g-border-color-neutral-subtle)] border-l-4 border-l-[var(--ux4g-text-warning-default, #92400e)] rounded-[4px] space-y-3">
                  <p className="text-sm font-bold text-[var(--ux4g-text-neutral-primary)]">Has this issue been fixed?</p>
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => handleConfirmFix(trackedTicket, true)}
                      className="min-h-[44px] px-4 py-2 bg-[var(--ux4g-text-success-default, #166534)] text-white text-sm font-semibold rounded-[4px] cursor-pointer"
                    >
                      Yes, it is fixed
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowDisputeBox(true)}
                      className="min-h-[44px] px-4 py-2 bg-white border border-[var(--ux4g-text-error-default, #991b1b)] text-[var(--ux4g-text-error-default, #991b1b)] text-sm font-semibold rounded-[4px] cursor-pointer"
                    >
                      No, not fixed
                    </button>
                  </div>
                  {showDisputeBox && (
                    <div className="space-y-2 pt-2">
                      <label htmlFor="u2-dispute" className="block text-xs font-bold">Reason why it is not fixed</label>
                      <textarea
                        id="u2-dispute"
                        rows={2}
                        value={disputeReason}
                        onChange={(e) => setDisputeReason(e.target.value)}
                        className="w-full p-2 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] bg-white text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => handleConfirmFix(trackedTicket, false)}
                        className="min-h-[44px] px-4 py-2 bg-[var(--ux4g-text-error-default, #991b1b)] text-white text-sm font-semibold rounded-[4px] cursor-pointer"
                      >
                        Reopen complaint
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div>
                <h2 className="text-lg font-bold text-[var(--ux4g-color-primary-800)] mb-2">Timeline</h2>
                {trackedTimeline.length === 0 ? (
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
                        {trackedTimeline.map((ev, i) => (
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
          )}
        </div>
      );
    }

    if (nav === 'mine') {
      return (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-4">
          <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)]">My Complaints</h1>
          {tickets.length === 0 ? (
            <p className="text-sm text-[var(--ux4g-text-neutral-secondary)]">No complaints found under your account.</p>
          ) : (
            <div className="overflow-x-auto border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px]">
              <table className="w-full text-left border-collapse text-sm">
                <thead className="bg-[var(--ux4g-color-primary-50)] border-b border-[var(--ux4g-border-color-neutral-subtle)] text-[var(--ux4g-color-primary-800)]">
                  <tr>
                    <th className="py-3 px-4 font-bold">Number</th>
                    <th className="py-3 px-4 font-bold">Subject</th>
                    <th className="py-3 px-4 font-bold">Department</th>
                    <th className="py-3 px-4 font-bold">Expected by</th>
                    <th className="py-3 px-4 font-bold">Status</th>
                    <th className="py-3 px-4 font-bold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ux4g-border-color-neutral-subtle)]">
                  {tickets.map((item) => (
                    <tr key={item.grievance_id} className="hover:bg-[var(--ux4g-color-primary-50)]/50">
                      <td className="py-3 px-4 font-mono font-bold text-[var(--ux4g-color-primary-600)]">{item.grievance_id}</td>
                      <td className="py-3 px-4 max-w-xs truncate">{item.ai_summary || item.complaint_text}</td>
                      <td className="py-3 px-4">{item.department_id || 'Pending'}</td>
                      <td className={`py-3 px-4 tabular-nums ${getDeadlineColorClass(item)}`}>{getDeadlinePhrase(item)}</td>
                      <td className={`py-3 px-4 ${getStatusColorClass(item.status)}`}>{getPlainStatusLabel(item.status)}</td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => openTrackFor(item.grievance_id)}
                          className="text-[var(--ux4g-color-primary-600)] font-semibold hover:underline cursor-pointer"
                        >
                          View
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

    if (nav === 'community') {
      return (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8">
          <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)] mb-4">Community Issues</h1>
          <CommunityFeed currentUser={currentUser} />
        </div>
      );
    }

    return (
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-4">
        <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)]">Help &amp; Frequently Asked Questions</h1>
        <div className="divide-y divide-[var(--ux4g-border-color-neutral-subtle)] border-t border-b border-[var(--ux4g-border-color-neutral-subtle)]">
          {[
            ['How do I lodge a complaint?', 'Open Lodge Complaint, choose Speak or chat or Fill a form, and follow the 3 steps.'],
            ['How do I track a complaint?', 'Open Track Complaint and enter your Complaint number.'],
            ['Can I lodge a complaint in Marathi or Hindi?', 'Yes. Use the MR, HI, or EN selector in the top utility bar.'],
            ['What if the fix is incomplete?', 'When a complaint asks for confirmation, select "No, not fixed" and add a short reason to reopen it.'],
            ['How do I download my receipt?', 'Open your complaint in Track Complaint and click "Receipt (QR & PDF)".'],
            ['How do I use voice input?', 'Choose Speak or chat or click the Speak button in the form. If your microphone is blocked, type your complaint instead.'],
            ['Are my personal details public?', 'No. Community Issues never shows citizen names, phone numbers, or exact addresses.'],
            ['How are sensitive complaints handled?', 'Complaints involving harassment, threats, or bribery are kept private and reviewed by a human officer.'],
            ['Can guests track a complaint?', 'Yes. Enter the Complaint number and the last 4 digits of the registered phone number.'],
            ['Is this an official government website?', 'No. This is a demonstration system with synthetic data and simulated notifications.'],
          ].map(([q, a]) => (
            <details key={q} className="py-3">
              <summary className="text-base font-semibold cursor-pointer min-h-[44px] flex items-center">{q}</summary>
              <p className="text-sm text-[var(--ux4g-text-neutral-secondary)] mt-1 pl-3 border-l-2 border-[var(--ux4g-border-color-neutral-subtle)]">{a}</p>
            </details>
          ))}
        </div>
      </div>
    );
  };

  return (
    <GovShell
      currentUser={currentUser}
      navItems={CITIZEN_NAV}
      activeNav={nav}
      onSelectNav={(id) => {
        setNotice('');
        setNav(id);
      }}
      onOpenProfile={() => setShowProfile(true)}
      onLogout={onLogout}
    >
      {renderContent()}
      <CitizenAccountModal isOpen={showProfile} onClose={() => setShowProfile(false)} currentUser={currentUser} />
      <ComplaintReceiptModal grievanceId={showReceiptFor} isOpen={Boolean(showReceiptFor)} onClose={() => setShowReceiptFor(null)} />
    </GovShell>
  );
}
