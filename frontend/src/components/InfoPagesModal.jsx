import React, { useEffect } from 'react';
import { X } from 'lucide-react';

const INFO_PAGES = {
  about: {
    title: 'About SamadhanAI',
    sections: [
      {
        heading: 'Purpose',
        body: 'SamadhanAI is a demonstration public grievance redressal portal for Nanded District. It shows how citizens can lodge civic complaints in Marathi, Hindi, or English, track progress step by step, and confirm whether an issue has been resolved.',
      },
      {
        heading: 'Demonstration Notice',
        body: 'This is a demonstration system — not an official government portal. It is not affiliated with CPGRAMS, Aaple Sarkar, or any government department, and does not submit real statutory filings.',
      },
      {
        heading: 'How Sensitive Complaints Are Handled',
        body: 'Complaints involving harassment, threats, safety, or bribery are marked as protected and routed strictly for private human officer review. Reporter identity and exact location details are masked.',
      },
    ],
  },
  faq: {
    title: 'Help & Frequently Asked Questions',
    sections: [
      {
        heading: 'Who can lodge a complaint?',
        body: 'Any citizen can register with a mobile number and password (or Phone + OTP in demo mode) to lodge and track complaints. Guests can browse public community issues, read FAQs, and track a complaint with its ID and last 4 phone digits.',
      },
      {
        heading: 'Which languages are supported?',
        body: 'You can switch the interface and submit complaints in Marathi (मराठी), Hindi (हिंदी), and English using the language selector in the top utility bar.',
      },
      {
        heading: 'How do I confirm or dispute a fix?',
        body: 'When an officer marks a complaint as fixed, open Track Complaint and choose "Yes, it is fixed" to close it, or "No, it is not fixed" with a short reason to reopen it for review.',
      },
      {
        heading: 'Do I receive real SMS or WhatsApp messages?',
        body: 'No. Because this is a demonstration system, OTP codes are shown on screen for testing and WhatsApp/Email alerts are simulated inside the system log.',
      },
    ],
  },
  contact: {
    title: 'Contact & Office Hours',
    sections: [
      {
        heading: 'Demo Grievance Cell',
        body: 'Scope: Nanded District Demonstration Prototype\nSimulated Email: demo-dept@example.invalid\nReference Hours: Monday – Friday, 09:45 AM – 06:15 PM (IST)',
      },
      {
        heading: 'Official Government Services',
        body: 'For real statutory grievances, please use your state or national official public grievance portal.',
      },
    ],
  },
  accessibility: {
    title: 'Accessibility Statement',
    sections: [
      {
        heading: 'Standards & Controls',
        body: 'This portal incorporates core GIGW 3.0 and WCAG 2.2 AA accessibility controls in the top utility bar: a Skip to main content link, text resizing (A-, A, A+), High-Contrast mode, Light/Dark theme, keyboard focus outlines, semantic landmarks (header, nav, main, footer), and minimum 44px touch targets.',
      },
      {
        heading: 'Languages & Offline Fonts',
        body: 'Noto Sans Devanagari is bundled locally so Marathi and Hindi scripts remain clear and readable even without external font CDNs.',
      },
    ],
  },
  policies: {
    title: 'Website Policies',
    sections: [
      {
        heading: 'Terms of Use',
        body: 'This website is provided strictly as a technical demonstration. Do not submit real personally identifiable information, emergency threats, or confidential legal records.',
      },
      {
        heading: 'Supported Browsers & Printing',
        body: 'Supported on current versions of Chrome, Edge, Firefox, and Safari on desktop, tablet, and mobile. Use your browser Print option (Ctrl+P) to print any page cleanly on A4 paper; navigation bars are automatically hidden when printing.',
      },
    ],
  },
  privacy: {
    title: 'Privacy Notice',
    sections: [
      {
        heading: 'Data Minimization & Masking',
        body: 'Public community listings never display citizen names, phone numbers, exact addresses, GPS coordinates, or photos. Sensitive complaints automatically redact reporter identity and exact locality from general officer queues.',
      },
      {
        heading: 'Local Preferences',
        body: 'Your selected language, text size, contrast mode, and theme are stored locally in your browser (localStorage) solely to preserve your preferences across refreshes.',
      },
    ],
  },
};

export default function InfoPagesModal({ pageKey, onClose }) {
  useEffect(() => {
    if (!pageKey) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && onClose) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pageKey, onClose]);

  const page = pageKey ? INFO_PAGES[pageKey] : null;
  if (!page) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="info-page-title"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div className="relative bg-white border border-slate-300 rounded w-full max-w-2xl max-h-[88vh] flex flex-col">
        <div className="px-6 py-4 border-b border-slate-300 flex items-center justify-between gap-4 bg-[#17513A] text-white">
          <h2 id="info-page-title" className="text-base font-bold">{page.title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close page"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded border border-white/30 text-white hover:bg-white/10 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>
        <div className="p-6 overflow-y-auto space-y-5 text-[#1A1A1A]">
          {page.sections.map((s) => (
            <section key={s.heading} className="space-y-1.5 border-b border-slate-200 pb-4 last:border-b-0 last:pb-0">
              <h3 className="text-sm font-bold text-[#17513A] uppercase tracking-wide">{s.heading}</h3>
              <p className="text-base leading-relaxed whitespace-pre-line">{s.body}</p>
            </section>
          ))}
        </div>
        <div className="px-6 py-3 border-t border-slate-300 bg-[#F7F8FA] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 py-2 bg-[#17513A] hover:bg-[#0F3D2B] text-white rounded text-sm font-bold cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
