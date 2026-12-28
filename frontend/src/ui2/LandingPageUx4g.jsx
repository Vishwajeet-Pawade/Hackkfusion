import React, { useState, useMemo } from 'react';
import {
  Route, Droplets, Zap, Lightbulb, Trash2, HeartPulse, GraduationCap,
  MoreHorizontal, ArrowRight, Send, X, MessageSquare, Globe, Search,
  ChevronDown, Phone, Clock, Mail, Sun, Moon
} from 'lucide-react';
import { useUi } from '../context/UiContext';
import InfoPagesModal from '../components/InfoPagesModal';

const POPULAR_TILES = [
  { id: 'Roads', title: 'Roads', desc: 'Potholes, damaged surfaces, footpaths', icon: Route },
  { id: 'Water Supply', title: 'Water supply', desc: 'Leaks, low pressure, irregular supply', icon: Droplets },
  { id: 'Electricity', title: 'Electricity', desc: 'Power outages, exposed wires, poles', icon: Zap },
  { id: 'Street Lighting', title: 'Street lights', desc: 'Non-working street lamps, dark lanes', icon: Lightbulb },
  { id: 'Sanitation', title: 'Sanitation', desc: 'Garbage collection, blocked drains', icon: Trash2 },
  { id: 'Public Health', title: 'Health', desc: 'Clinic facilities, mosquito control', icon: HeartPulse },
  { id: 'Education', title: 'Education', desc: 'School buildings, drinking water', icon: GraduationCap },
  { id: 'Other', title: 'Other', desc: 'Any other local civic issue', icon: MoreHorizontal },
];

const QUICK_SERVICES = [
  { id: 'lodge', title: 'Lodge a Complaint', desc: 'Submit a new civic grievance online' },
  { id: 'track', title: 'Track a Complaint', desc: 'Check live status with your reference ID' },
  { id: 'types', title: 'View Complaint Categories', desc: 'Browse all supported complaint types A-Z' },
  { id: 'depts', title: 'Find Departments', desc: 'Check responsible district departments' },
  { id: 'guide', title: 'How to File a Complaint', desc: 'Read the step-by-step citizen guide' },
  { id: 'contact', title: 'Contact Support', desc: 'Send a message to the grievance desk' },
];

const HOW_IT_WORKS_STEPS = [
  { num: 1, title: 'Submit Complaint', desc: 'Type or speak in Marathi, Hindi, or English.' },
  { num: 2, title: 'Complaint Verification', desc: 'Review your draft and add location details.' },
  { num: 3, title: 'Department Assignment', desc: 'Routed to the responsible district department.' },
  { num: 4, title: 'Officer Action', desc: 'Assigned officer inspects and updates progress.' },
  { num: 5, title: 'Resolution', desc: 'Work is completed with a target deadline.' },
  { num: 6, title: 'Citizen Feedback', desc: 'Confirm the fix or reopen if unresolved.' },
];

const NOTICES = [
  {
    date: '27 Dec 2026',
    title: 'Multilingual grievance intake active',
    text: 'File and track civic complaints in Marathi, Hindi, and English across Nanded District.',
  },
  {
    date: '25 Dec 2026',
    title: 'Guest status tracking available',
    text: 'Check complaint status using your complaint number and the last 4 digits of the registered phone number.',
  },
];

const LANDING_COPY = {
  en: {
    portalName: 'Nanded District Grievance Portal',
    aboutPortal: 'About this portal',
    departments: 'Departments',
    search: 'Search',
    typesAZ: 'Complaint Types A-Z',
    howToGuides: 'How-To Guides',
    contactUs: 'Contact Us',
    signIn: 'Sign in',
    district: 'Nanded District',
    heroTitle: 'Welcome to SamadhanAI',
    heroSub: 'Your starting place to report civic issues in Marathi, Hindi, or English for Nanded District and track every update.',
    lodgeCta: 'Lodge a Complaint',
    trackCta: 'Track a Complaint',
    quickServices: 'Quick Services',
    lightMode: 'Light',
    darkMode: 'Dark',
    chatbotTitle: 'SamadhanAI Chatbot',
    chatbotDesc: 'Welcome. I can help you file a civic complaint in Marathi, Hindi, or English, or track your existing complaint.',
    chatbotPlaceholder: 'How can I help you?',
    aboutText: 'Official-style civic grievance intake portal for Nanded District supporting Marathi, Hindi, and English with tracking, routing, and privacy masking.',
  },
  mr: {
    portalName: 'नांदेड जिल्हा तक्रार निवारण पोर्टल',
    aboutPortal: 'या पोर्टलबद्दल',
    departments: 'विभाग',
    search: 'शोधा',
    typesAZ: 'तक्रार प्रकार अ-ज्ञ',
    howToGuides: 'मार्गदर्शक सूचना',
    contactUs: 'संपर्क साधा',
    signIn: 'लॉगिन करा',
    district: 'नांदेड जिल्हा',
    heroTitle: 'समाधानAI मध्ये आपले स्वागत आहे',
    heroSub: 'नांदेड जिल्ह्यासाठी मराठी, हिंदी किंवा इंग्रजीमध्ये नागरी समस्या नोंदवा आणि प्रत्येक अपडेट ट्रॅक करा.',
    lodgeCta: 'तक्रार नोंदवा',
    trackCta: 'तक्रार ट्रॅक करा',
    quickServices: 'त्वरित सेवा',
    lightMode: 'प्रकाश',
    darkMode: 'गडद',
    chatbotTitle: 'समाधानAI चॅटबॉट',
    chatbotDesc: 'स्वागत आहे. मराठी, हिंदी किंवा इंग्रजीत नागरी तक्रार नोंदवण्यासाठी किंवा तक्रार ट्रॅक करण्यासाठी मी मदत करू शकतो.',
    chatbotPlaceholder: 'मी तुम्हाला कशी मदत करू शकतो?',
    aboutText: 'नांदेड जिल्ह्यासाठी मराठी, हिंदी आणि इंग्रजीमध्ये तक्रार नोंदणी, ट्रॅकिंग आणि गोपनीयता संरक्षणासह नागरी तक्रार पोर्टल.',
  },
  hi: {
    portalName: 'नांदेड़ जिला शिकायत निवारण पोर्टल',
    aboutPortal: 'इस पोर्टल के बारे में',
    departments: 'विभाग',
    search: 'खोजें',
    typesAZ: 'शिकायत प्रकार A-Z',
    howToGuides: 'दिशानिर्देश',
    contactUs: 'संपर्क करें',
    signIn: 'साइन इन करें',
    district: 'नांदेड़ जिला',
    heroTitle: 'समाधानAI में आपका स्वागत है',
    heroSub: 'नांदेड़ जिले के लिए मराठी, हिंदी या अंग्रेजी में नागरिक समस्याएं दर्ज करें और हर अपडेट ट्रैक करें।',
    lodgeCta: 'शिकायत दर्ज करें',
    trackCta: 'शिकायत ट्रैक करें',
    quickServices: 'त्वरित सेवाएं',
    lightMode: 'लाइट',
    darkMode: 'डार्क',
    chatbotTitle: 'समाधानAI चैटबॉट',
    chatbotDesc: 'स्वागत है। मैं मराठी, हिंदी या अंग्रेज़ी में नागरिक शिकायत दर्ज करने या ट्रैक करने में आपकी मदद कर सकता हूँ।',
    chatbotPlaceholder: 'मैं आपकी क्या मदद कर सकता हूँ?',
    aboutText: 'नांदेड़ जिले के लिए मराठी, हिंदी और अंग्रेजी में शिकायत दर्ज करने, ट्रैकिंग और गोपनीयता सुरक्षा वाला नागरिक पोर्टल।',
  },
};

export default function LandingPageUx4g({
  categories = [],
  onLodgeComplaint,
  onTrackComplaint,
  onOfficerLogin,
}) {
  const { lang, setLang, theme, toggleTheme } = useUi();
  const c = LANDING_COPY[lang] || LANDING_COPY.en;
  const [page, setPage] = useState('home'); // 'home' | 'types' | 'type-detail' | 'contact' | 'sitemap'
  const [selectedType, setSelectedType] = useState(null);
  const [typeSearch, setTypeSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [typePage, setTypePage] = useState(1);
  const [showAboutBar, setShowAboutBar] = useState(false);
  const [activeInfo, setActiveInfo] = useState(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatPrompt, setChatPrompt] = useState('');

  // Contact form
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactMsg, setContactMsg] = useState('');
  const [contactSent, setContactSent] = useState(false);

  const safeCategories = Array.isArray(categories) ? categories : [];
  const categoryGroups = useMemo(() => {
    return ['ALL', ...Array.from(new Set(safeCategories.map((c) => c.category).filter(Boolean))).sort()];
  }, [safeCategories]);

  const filteredTypes = useMemo(() => {
    const q = typeSearch.trim().toLowerCase();
    return safeCategories.filter((c) => {
      if (typeFilter !== 'ALL' && c.category !== typeFilter) return false;
      if (q) {
        const hay = [c.category, c.subcategory, c.department_name, c.category_id].filter(Boolean).join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [safeCategories, typeSearch, typeFilter]);

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(filteredTypes.length / pageSize));
  const pagedTypes = filteredTypes.slice((typePage - 1) * pageSize, typePage * pageSize);

  const openTypeDetail = (cat) => {
    setSelectedType(cat);
    setPage('type-detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleContactSubmit = (e) => {
    e.preventDefault();
    if (!contactName.trim() || !contactMsg.trim()) return;
    setContactSent(true);
    setContactName('');
    setContactEmail('');
    setContactMsg('');
  };

  return (
    <div
      className="ux4g-scope min-h-screen flex flex-col bg-white text-[#1A1A1A]"
      style={{
        fontFamily: 'var(--ux4g-font-family-base, "Noto Sans", system-ui, sans-serif)',
      }}
    >
      {/* Top Utility Bar */}
      <div className="w-full py-2.5 px-4 sm:px-8 text-xs bg-[#05333A] text-white">
        <div className="max-w-[1280px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <a href="#main-content" className="sr-only focus:not-sr-only underline font-semibold text-white">
              Skip to main content
            </a>
            <span className="truncate opacity-95">
              {c.portalName}
            </span>
            <button
              type="button"
              aria-expanded={showAboutBar}
              onClick={() => setShowAboutBar((v) => !v)}
              className="inline-flex items-center gap-1 font-bold hover:underline cursor-pointer text-white"
            >
              <span>{c.aboutPortal}</span>
              <ChevronDown size={13} aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div role="group" aria-label="Language" className="inline-flex items-center gap-1.5">
              <Globe size={13} aria-hidden="true" />
              {[['en', 'English'], ['mr', 'मराठी'], ['hi', 'हिंदी']].map(([code, label]) => (
                <button
                  key={code}
                  type="button"
                  aria-pressed={lang === code}
                  onClick={() => setLang(code)}
                  className="px-1 py-0.5 text-xs cursor-pointer text-white"
                  style={{
                    fontWeight: lang === code ? 700 : 400,
                    textDecoration: lang === code ? 'underline' : 'none',
                    textDecorationColor: lang === code ? '#D4A03C' : undefined,
                    textUnderlineOffset: lang === code ? '3px' : undefined,
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setPage('types')}
              className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold cursor-pointer text-white hover:underline"
            >
              <span>{c.departments}</span>
            </button>

            <button
              type="button"
              onClick={() => setPage('types')}
              className="inline-flex items-center gap-1 text-xs font-semibold cursor-pointer text-white hover:underline"
            >
              <Search size={13} aria-hidden="true" />
              <span>{c.search}</span>
            </button>

            <button
              type="button"
              aria-pressed={theme === 'dark'}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              onClick={toggleTheme}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-sm border text-xs font-bold cursor-pointer ${
                theme === 'dark'
                  ? 'bg-[#E8C15A] text-[#05333A] border-[#E8C15A]'
                  : 'border-white/30 text-white hover:bg-white/10'
              }`}
            >
              {theme === 'dark' ? <Sun size={13} aria-hidden="true" /> : <Moon size={13} aria-hidden="true" />}
              <span>{theme === 'dark' ? c.lightMode : c.darkMode}</span>
            </button>
          </div>
        </div>

        {showAboutBar && (
          <div className="mt-2 py-2.5 px-4 border-t border-white/20 text-xs max-w-[1280px] mx-auto text-white/95">
            {c.aboutText}
          </div>
        )}
      </div>

      {/* Header with Centered Emblem & Wordmark */}
      <header className="w-full bg-white border-b border-slate-200">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-4 flex flex-col md:flex-row items-center justify-between gap-4">
          <nav aria-label="Left navigation" className="flex items-center gap-8 text-sm font-semibold text-[#1A1A1A]">
            <button
              type="button"
              onClick={() => setPage('types')}
              className="cursor-pointer hover:text-[#05333A] border-b-2 border-transparent hover:border-[#D4A03C] pb-0.5 transition-colors"
            >
              {c.typesAZ}
            </button>
            <button
              type="button"
              onClick={() => { setPage('home'); setTimeout(() => document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' }), 50); }}
              className="cursor-pointer hover:text-[#05333A] border-b-2 border-transparent hover:border-[#D4A03C] pb-0.5 transition-colors"
            >
              {c.howToGuides}
            </button>
          </nav>

          {/* Centered supplied emblem + wordmark */}
          <button
            type="button"
            onClick={() => setPage('home')}
            className="flex items-center gap-2.5 cursor-pointer"
          >
            <img src="/brand/emblem-mh.jpg" alt="SamadhanAI emblem" width={40} height={40} className="w-10 h-10 rounded-sm object-cover border border-slate-200 flex-shrink-0" />
            <div className="flex flex-col items-start">
              <span
                className="text-2xl font-bold tracking-[0.12em] uppercase text-[#05333A]"
                style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
              >
                SamadhanAI
              </span>
              <span className="text-[11px] uppercase tracking-widest text-slate-500">{c.district}</span>
            </div>
          </button>

          <nav aria-label="Right navigation" className="flex flex-wrap items-center justify-center gap-6 text-sm font-semibold text-[#1A1A1A]">
            <button
              type="button"
              onClick={() => setPage('types')}
              className="cursor-pointer hover:text-[#05333A] border-b-2 border-transparent hover:border-[#D4A03C] pb-0.5 transition-colors"
            >
              {c.departments}
            </button>
            <button
              type="button"
              onClick={() => setPage('contact')}
              className="cursor-pointer hover:text-[#05333A] border-b-2 border-transparent hover:border-[#D4A03C] pb-0.5 transition-colors"
            >
              {c.contactUs}
            </button>
            <button
              type="button"
              onClick={onOfficerLogin}
              className="px-4 py-1.5 rounded-sm border-2 border-[#05333A] text-[#05333A] hover:bg-[#05333A] hover:border-[#D4A03C] hover:text-white text-xs font-bold uppercase tracking-wider cursor-pointer transition"
            >
              {c.signIn}
            </button>
          </nav>
        </div>
      </header>

      <main id="main-content" className="flex-1 w-full">
        {page === 'home' && (
          <>
            {/* Full-bleed Split Overlapping Hero Banner */}
            <section className="relative w-full overflow-hidden bg-[#0A3A40] min-h-[380px] md:min-h-[460px] flex items-center">
              {/* Left full-bleed building image */}
              <div className="hidden md:block absolute inset-y-0 left-0 w-[58%]">
                <img
                  src="/hero-maharashtra.jpg"
                  alt="Maharashtra heritage civic building in Nanded portal banner"
                  className="w-full h-full object-cover object-center"
                />
              </div>

              {/* Right tinted panel */}
              <div className="hidden md:block absolute inset-y-0 right-0 w-[42%] bg-[#0A3A40]" />

              {/* Overlapping White Card */}
              <div className="relative z-10 max-w-[1280px] w-full mx-auto px-4 sm:px-8 py-12 flex justify-end">
                <div className="w-full md:w-[54%] bg-white text-[#1A1A1A] p-8 sm:p-12 shadow-lg border border-slate-100 border-l-4 border-l-[#D4A03C]">
                  <h1
                    className="text-4xl sm:text-5xl font-bold leading-tight text-[#0B1F22]"
                    style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
                  >
                    {c.heroTitle}
                  </h1>
                  <p className="mt-4 text-base sm:text-lg leading-relaxed text-slate-600 max-w-md">
                    {c.heroSub}
                  </p>
                  <div className="mt-7 flex flex-wrap items-center gap-5">
                    <button
                      type="button"
                      onClick={() => onLodgeComplaint('')}
                      className="group inline-flex items-center gap-3 px-6 py-3 rounded-sm bg-[#D4A03C] hover:bg-[#c2902e] text-[#05333A] font-bold text-xs uppercase tracking-[0.12em] cursor-pointer transition min-h-[48px] shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4A03C]"
                    >
                      <span>{c.lodgeCta}</span>
                      <ArrowRight size={16} className="transition-transform duration-150 group-hover:translate-x-1" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={onTrackComplaint}
                      className="text-sm font-semibold underline cursor-pointer text-[#05333A] hover:text-[#D4A03C] transition-colors"
                    >
                      {c.trackCta}
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Quick Services (6 cards) */}
            <section className="max-w-[1200px] mx-auto px-4 sm:px-8 pt-10 pb-2">
              <h2 className="text-2xl font-bold mb-4 text-[#05333A]" style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}>
                {c.quickServices}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {QUICK_SERVICES.map((qs) => (
                  <button
                    key={qs.id}
                    type="button"
                    onClick={() => {
                      if (qs.id === 'lodge') onLodgeComplaint('');
                      else if (qs.id === 'track') onTrackComplaint();
                      else if (qs.id === 'types' || qs.id === 'depts') setPage('types');
                      else if (qs.id === 'guide') document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' });
                      else if (qs.id === 'contact') setPage('contact');
                    }}
                    className="group p-4 border border-slate-200 border-l-4 border-l-transparent hover:border-[#D4A03C] hover:border-l-[#D4A03C] hover:shadow-sm bg-white rounded-sm text-left cursor-pointer transition-all flex items-start justify-between gap-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D4A03C]"
                  >
                    <div>
                      <div className="text-sm font-bold text-[#05333A]">{qs.title}</div>
                      <div className="text-xs text-slate-600 mt-1">{qs.desc}</div>
                    </div>
                    <ArrowRight size={15} className="mt-1 flex-shrink-0 text-[#D4A03C] opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </section>

            {/* Complaint types (8 popular tiles) */}
            <section className="max-w-[1200px] mx-auto px-4 sm:px-8 py-12">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                <h2 className="text-2xl font-bold" style={{ color: 'var(--ux4g-color-primary-900)', fontFamily: 'var(--ux4g-font-family-display)' }}>
                  Complaint types
                </h2>
                <button
                  type="button"
                  onClick={() => setPage('types')}
                  className="text-sm font-semibold underline cursor-pointer"
                  style={{ color: 'var(--ux4g-color-primary-700)' }}
                >
                  Browse all complaint types
                </button>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {POPULAR_TILES.map((tile) => {
                  const Icon = tile.icon;
                  return (
                    <button
                      key={tile.id}
                      type="button"
                      onClick={() => onLodgeComplaint(tile.title)}
                      className="group ux4g-card ux4g-card-outline ux4g-card-vertical p-5 rounded-sm border hover:border-[#D4A03C] hover:shadow-sm text-left flex flex-col gap-2 cursor-pointer transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D4A03C]"
                      style={{
                        backgroundColor: 'var(--ux4g-bg-neutral-primary)',
                        borderColor: 'var(--ux4g-border-color-neutral-subtle)',
                      }}
                    >
                      <span
                        className="w-10 h-10 rounded-full flex items-center justify-center transition-colors group-hover:bg-[#D4A03C] group-hover:text-[#05333A]"
                        style={{ backgroundColor: 'var(--ux4g-color-primary-50)', color: 'var(--ux4g-color-primary-700)' }}
                      >
                        <Icon size={19} aria-hidden="true" />
                      </span>
                      <span className="text-base font-bold">{tile.title}</span>
                      <span className="text-xs opacity-75 leading-snug">{tile.desc}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* How it works */}
            <section
              id="how-it-works"
              className="w-full py-12 px-4 sm:px-8 border-y"
              style={{
                backgroundColor: 'var(--ux4g-bg-neutral-secondary)',
                borderColor: 'var(--ux4g-border-color-neutral-subtle)',
              }}
            >
              <div className="max-w-[1200px] mx-auto">
                <h2 className="text-2xl font-bold mb-6" style={{ color: 'var(--ux4g-color-primary-900)', fontFamily: 'var(--ux4g-font-family-display)' }}>
                  How it works
                </h2>
                <div className="ux4g-stepper ux4g-stepper-horizontal grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {HOW_IT_WORKS_STEPS.map((s) => (
                    <div
                      key={s.num}
                      className="ux4g-card ux4g-card-solid p-5 rounded-sm border space-y-2"
                      style={{ backgroundColor: 'var(--ux4g-bg-neutral-primary)', borderColor: 'var(--ux4g-border-color-neutral-subtle)' }}
                    >
                      <span
                        className="ux4g-tag-tonal-brand ux4g-tag-s inline-block px-2 py-0.5 rounded text-xs font-bold"
                        style={{ backgroundColor: 'var(--ux4g-color-primary-50)', color: 'var(--ux4g-color-primary-700)' }}
                      >
                        Step {s.num}
                      </span>
                      <h3 className="text-base font-bold">{s.title}</h3>
                      <p className="text-sm opacity-80 leading-relaxed">{s.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Notices (2 cards) + Sensitive Complaints Alert */}
            <section className="max-w-[1200px] mx-auto px-4 sm:px-8 py-12 space-y-6">
              <h2 className="text-2xl font-bold" style={{ color: 'var(--ux4g-color-primary-900)', fontFamily: 'var(--ux4g-font-family-display)' }}>
                Notices
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {NOTICES.map((n, i) => (
                  <article
                    key={i}
                    className="ux4g-card ux4g-card-outline p-5 rounded-sm border space-y-2"
                    style={{ backgroundColor: 'var(--ux4g-bg-neutral-primary)', borderColor: 'var(--ux4g-border-color-neutral-subtle)' }}
                  >
                    <span className="text-xs font-bold" style={{ color: 'var(--ux4g-color-primary-700)' }}>{n.date}</span>
                    <h3 className="text-base font-bold">{n.title}</h3>
                    <p className="text-sm opacity-80 leading-relaxed">{n.text}</p>
                  </article>
                ))}
              </div>
              <div role="note" className="ux4g-alert ux4g-alert-warning p-4 rounded-sm border text-sm">
                <strong>Sensitive complaints notice: </strong>
                Complaints about harassment, threats, or bribery are handled privately and strictly by a human officer.
              </div>
            </section>
          </>
        )}

        {page === 'types' && (
          <section className="max-w-[1200px] mx-auto px-4 sm:px-8 py-10 space-y-6">
            <nav aria-label="Breadcrumb" className="ux4g-breadcrumb text-xs flex items-center gap-2 opacity-80">
              <button type="button" onClick={() => setPage('home')} className="underline cursor-pointer">Home</button>
              <span>/</span>
              <span>Complaint Types A-Z</span>
            </nav>

            <h1 className="text-3xl font-bold" style={{ color: 'var(--ux4g-color-primary-900)', fontFamily: 'var(--ux4g-font-family-display)' }}>
              Complaint Types A-Z
            </h1>

            <div className="flex flex-wrap gap-2">
              {['Road', 'Water', 'Street', 'Garbage', 'Health'].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => { setTypeSearch(chip); setTypePage(1); }}
                  className="ux4g-filter-chip-md px-3 py-1.5 rounded border text-xs font-semibold cursor-pointer"
                  style={{ borderColor: 'var(--ux4g-border-color-neutral-subtle)', backgroundColor: 'var(--ux4g-color-primary-50)' }}
                >
                  {chip}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                aria-label="Search complaint types"
                value={typeSearch}
                onChange={(e) => { setTypeSearch(e.target.value); setTypePage(1); }}
                placeholder="Search complaint types..."
                className="sm:col-span-2 min-h-[44px] px-3 py-2 border rounded"
                style={{ borderColor: 'var(--ux4g-border-color-neutral-subtle)' }}
              />
              <select
                aria-label="Filter by category"
                value={typeFilter}
                onChange={(e) => { setTypeFilter(e.target.value); setTypePage(1); }}
                className="min-h-[44px] px-3 py-2 border rounded"
                style={{ borderColor: 'var(--ux4g-border-color-neutral-subtle)' }}
              >
                {categoryGroups.map((g) => <option key={g} value={g}>{g === 'ALL' ? 'All Categories' : g}</option>)}
              </select>
            </div>

            {pagedTypes.length === 0 ? (
              <p className="text-sm opacity-80">No complaint types match your search.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {pagedTypes.map((cat) => (
                  <button
                    key={cat.category_id}
                    type="button"
                    onClick={() => openTypeDetail(cat)}
                    className="ux4g-card ux4g-card-outline p-5 rounded-sm border text-left space-y-1 cursor-pointer"
                    style={{ backgroundColor: 'var(--ux4g-bg-neutral-primary)', borderColor: 'var(--ux4g-border-color-neutral-subtle)' }}
                  >
                    <div className="text-xs font-bold uppercase opacity-70">{cat.category}</div>
                    <div className="text-base font-bold" style={{ color: 'var(--ux4g-color-primary-800)' }}>
                      {cat.subcategory || cat.category}
                    </div>
                    <div className="text-xs opacity-75">
                      Department: {cat.department_name || cat.department_id} · Target: {cat.sla_days || 7} days
                    </div>
                  </button>
                ))}
              </div>
            )}

            <nav aria-label="Pagination" className="ux4g-pagination-wrapper flex items-center justify-between pt-4 border-t" style={{ borderColor: 'var(--ux4g-border-color-neutral-subtle)' }}>
              <span className="text-xs opacity-80">Page {typePage} of {totalPages} ({filteredTypes.length} types)</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={typePage <= 1}
                  onClick={() => setTypePage((p) => p - 1)}
                  className="ux4g-btn-outline-neutral ux4g-btn-sm px-3 py-2 rounded border cursor-pointer disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={typePage >= totalPages}
                  onClick={() => setTypePage((p) => p + 1)}
                  className="ux4g-btn-outline-neutral ux4g-btn-sm px-3 py-2 rounded border cursor-pointer disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </nav>
          </section>
        )}

        {page === 'type-detail' && selectedType && (
          <section className="max-w-[900px] mx-auto px-4 sm:px-8 py-10 space-y-6">
            <nav aria-label="Breadcrumb" className="ux4g-breadcrumb text-xs flex items-center gap-2 opacity-80">
              <button type="button" onClick={() => setPage('home')} className="underline cursor-pointer">Home</button>
              <span>/</span>
              <button type="button" onClick={() => setPage('types')} className="underline cursor-pointer">Complaint Types A-Z</button>
              <span>/</span>
              <span>{selectedType.subcategory || selectedType.category}</span>
            </nav>

            <h1 className="text-3xl font-bold" style={{ color: 'var(--ux4g-color-primary-900)', fontFamily: 'var(--ux4g-font-family-display)' }}>
              {selectedType.subcategory || selectedType.category}
            </h1>

            <table className="ux4g-table w-full text-sm border" style={{ borderColor: 'var(--ux4g-border-color-neutral-subtle)' }}>
              <tbody>
                <tr className="border-b" style={{ borderColor: 'var(--ux4g-border-color-neutral-subtle)' }}>
                  <th className="p-3 text-left font-bold w-56" style={{ backgroundColor: 'var(--ux4g-color-primary-50)' }}>Category</th>
                  <td className="p-3">{selectedType.category}</td>
                </tr>
                <tr className="border-b" style={{ borderColor: 'var(--ux4g-border-color-neutral-subtle)' }}>
                  <th className="p-3 text-left font-bold" style={{ backgroundColor: 'var(--ux4g-color-primary-50)' }}>Responsible department</th>
                  <td className="p-3">{selectedType.department_name || selectedType.department_id}</td>
                </tr>
                <tr className="border-b" style={{ borderColor: 'var(--ux4g-border-color-neutral-subtle)' }}>
                  <th className="p-3 text-left font-bold" style={{ backgroundColor: 'var(--ux4g-color-primary-50)' }}>Target resolution time</th>
                  <td className="p-3">{selectedType.sla_days || 7} days</td>
                </tr>
              </tbody>
            </table>

            {(selectedType.sensitive || selectedType.identity_hiding) && (
              <div className="ux4g-alert ux4g-alert-warning p-4 rounded border text-sm">
                This complaint type is handled privately by a human officer. Identity and exact location details are masked.
              </div>
            )}

            <button
              type="button"
              onClick={() => onLodgeComplaint(selectedType.category)}
              className="px-6 py-3 rounded bg-[#05333A] hover:bg-[#0A3A40] text-white font-bold cursor-pointer min-h-[48px]"
            >
              Lodge this complaint
            </button>
          </section>
        )}

        {page === 'contact' && (
          <section className="max-w-[900px] mx-auto px-4 sm:px-8 py-10 space-y-6">
            <nav aria-label="Breadcrumb" className="ux4g-breadcrumb text-xs flex items-center gap-2 opacity-80">
              <button type="button" onClick={() => setPage('home')} className="underline cursor-pointer">Home</button>
              <span>/</span>
              <span>Contact Us</span>
            </nav>
            <h1 className="text-3xl font-bold" style={{ color: 'var(--ux4g-color-primary-900)', fontFamily: 'var(--ux4g-font-family-display)' }}>
              Contact Us
            </h1>

            {contactSent && (
              <div role="status" className="ux4g-alert ux4g-alert-success p-4 rounded border text-sm">
                Message recorded (demonstration mode — no external email sent).
              </div>
            )}

            <form onSubmit={handleContactSubmit} className="space-y-4 border p-6 rounded" style={{ borderColor: 'var(--ux4g-border-color-neutral-subtle)' }}>
              <div>
                <label htmlFor="c-name" className="block text-sm font-bold mb-1">Full Name *</label>
                <input id="c-name" required value={contactName} onChange={(e) => setContactName(e.target.value)} className="w-full min-h-[44px] px-3 py-2 border rounded" style={{ borderColor: 'var(--ux4g-border-color-neutral-subtle)' }} />
              </div>
              <div>
                <label htmlFor="c-email" className="block text-sm font-bold mb-1">Email (optional)</label>
                <input id="c-email" type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} className="w-full min-h-[44px] px-3 py-2 border rounded" style={{ borderColor: 'var(--ux4g-border-color-neutral-subtle)' }} />
              </div>
              <div>
                <label htmlFor="c-msg" className="block text-sm font-bold mb-1">Message *</label>
                <textarea id="c-msg" required rows={4} value={contactMsg} onChange={(e) => setContactMsg(e.target.value)} className="w-full p-3 border rounded" style={{ borderColor: 'var(--ux4g-border-color-neutral-subtle)' }} />
              </div>
              <button type="submit" className="px-5 py-2.5 rounded bg-[#05333A] hover:bg-[#0A3A40] text-white font-bold cursor-pointer min-h-[44px]">
                Send message
              </button>
            </form>
          </section>
        )}

        {page === 'sitemap' && (
          <section className="max-w-[900px] mx-auto px-4 sm:px-8 py-10 space-y-6">
            <nav aria-label="Breadcrumb" className="ux4g-breadcrumb text-xs flex items-center gap-2 opacity-80">
              <button type="button" onClick={() => setPage('home')} className="underline cursor-pointer">Home</button>
              <span>/</span>
              <span>Sitemap</span>
            </nav>
            <h1 className="text-3xl font-bold" style={{ color: 'var(--ux4g-color-primary-900)', fontFamily: 'var(--ux4g-font-family-display)' }}>
              Sitemap
            </h1>
            <ul className="space-y-2 text-sm underline">
              <li><button type="button" onClick={() => setPage('home')} className="cursor-pointer">Home</button></li>
              <li><button type="button" onClick={() => setPage('types')} className="cursor-pointer">Complaint Types A-Z ({safeCategories.length})</button></li>
              <li><button type="button" onClick={() => setPage('contact')} className="cursor-pointer">Contact Us</button></li>
              <li><button type="button" onClick={onLodgeComplaint} className="cursor-pointer">Lodge a Complaint</button></li>
              <li><button type="button" onClick={onTrackComplaint} className="cursor-pointer">Track a Complaint</button></li>
              <li><button type="button" onClick={onOfficerLogin} className="cursor-pointer">Officer / Admin Login</button></li>
              <li><button type="button" onClick={() => setActiveInfo('faq')} className="cursor-pointer">Help &amp; FAQs</button></li>
              <li><button type="button" onClick={() => setActiveInfo('accessibility')} className="cursor-pointer">Accessibility Statement</button></li>
              <li><button type="button" onClick={() => setActiveInfo('privacy')} className="cursor-pointer">Privacy Notice</button></li>
              <li><button type="button" onClick={() => setActiveInfo('policies')} className="cursor-pointer">Website Policies &amp; Terms</button></li>
            </ul>
          </section>
        )}
      </main>

      {/* Floating Bottom-Right Chatbot Widget */}
      <div className="fixed bottom-4 right-4 z-40">
        {chatOpen ? (
          <div
            className="w-[calc(100vw-2rem)] sm:w-[310px] border rounded-sm overflow-hidden shadow-lg"
            style={{ backgroundColor: 'var(--ux4g-bg-neutral-primary)', borderColor: 'var(--ux4g-border-color-neutral-subtle)' }}
          >
            <div className="px-4 py-2.5 flex items-center justify-between bg-[#05333A] text-white border-b border-white/15">
              <span className="text-xs font-bold text-white">{c.chatbotTitle}</span>
              <button type="button" aria-label="Close chatbot" onClick={() => setChatOpen(false)} className="cursor-pointer text-white hover:text-[#E8C15A]">
                <X size={16} />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <p className="text-xs opacity-90 leading-relaxed">
                {c.chatbotDesc}
              </p>
              <form
                onSubmit={(e) => { e.preventDefault(); onLodgeComplaint(''); }}
                className="flex items-center border rounded px-2.5 py-2"
                style={{ backgroundColor: 'var(--ux4g-bg-neutral-secondary)', borderColor: 'var(--ux4g-border-color-neutral-subtle)' }}
              >
                <input
                  type="text"
                  value={chatPrompt}
                  onChange={(e) => setChatPrompt(e.target.value)}
                  placeholder={c.chatbotPlaceholder}
                  className="flex-1 bg-transparent text-xs outline-none"
                />
                <button type="submit" aria-label="Send message" className="cursor-pointer text-[#05333A] dark:text-[#E8C15A]">
                  <Send size={14} />
                </button>
              </form>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setChatOpen(true)}
            className="flex items-center gap-2 px-4 py-3 rounded-sm text-xs font-bold shadow-md cursor-pointer bg-[#05333A] hover:bg-[#0A3A40] text-white border border-white/25"
          >
            <MessageSquare size={15} aria-hidden="true" />
            <span>{c.chatbotTitle}</span>
          </button>
        )}
      </div>

      {/* Footer */}
      <footer className="w-full py-10 px-4 sm:px-8 mt-auto bg-[#05333A] text-white">
        <div className="max-w-[1280px] mx-auto grid grid-cols-1 md:grid-cols-2 gap-8 pb-6 border-b" style={{ borderColor: 'var(--ux4g-color-primary-700)' }}>
          <div className="space-y-2 text-sm">
            <h2 className="text-base font-bold">How can we help?</h2>
            <p className="inline-flex items-center gap-2 text-xs opacity-90">
              <Phone size={13} aria-hidden="true" /> Helpline: 1800-000-0000 (placeholder - demonstration only)
            </p>
            <p className="inline-flex items-center gap-2 text-xs opacity-90 block">
              <Clock size={13} aria-hidden="true" /> Hours: Mon–Fri, 09:45 AM – 06:15 PM
            </p>
            <button
              type="button"
              onClick={() => setPage('contact')}
              className="inline-flex items-center gap-1.5 text-xs font-bold underline cursor-pointer text-white hover:text-[#E8C15A]"
            >
              <Mail size={13} aria-hidden="true" /> Send a message
            </button>
          </div>

          <div className="space-y-2 text-sm">
            <h2 className="text-base font-bold">Nanded District</h2>
            <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs underline">
              <li><button type="button" onClick={() => setPage('types')} className="cursor-pointer">Departments</button></li>
              <li><button type="button" onClick={() => setPage('types')} className="cursor-pointer">Complaint Types</button></li>
              <li><button type="button" onClick={() => setPage('home')} className="cursor-pointer">Notices</button></li>
              <li><button type="button" onClick={() => setPage('sitemap')} className="cursor-pointer">Sitemap</button></li>
            </ul>
          </div>
        </div>

        <div className="max-w-[1280px] mx-auto pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs opacity-85">
          <p>SamadhanAI — Nanded District Grievance Portal (demonstration system, not an official government site).</p>
          <div className="flex flex-wrap gap-4 underline">
            <button type="button" onClick={() => setActiveInfo('accessibility')} className="cursor-pointer">Accessibility</button>
            <button type="button" onClick={() => setActiveInfo('privacy')} className="cursor-pointer">Privacy</button>
            <button type="button" onClick={() => setActiveInfo('policies')} className="cursor-pointer">Terms</button>
            <button type="button" onClick={() => setPage('sitemap')} className="cursor-pointer">Sitemap</button>
          </div>
        </div>
      </footer>

      <InfoPagesModal pageKey={activeInfo} onClose={() => setActiveInfo(null)} />
    </div>
  );
}
