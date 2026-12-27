import React, { useState } from 'react';
import InfoPagesModal from './InfoPagesModal';

export default function Footer() {
  const [activeInfoPage, setActiveInfoPage] = useState(null);

  const links = [
    ['about', 'About'],
    ['faq', 'Help / FAQs'],
    ['contact', 'Contact'],
    ['accessibility', 'Accessibility Statement'],
    ['policies', 'Website Policies'],
    ['privacy', 'Privacy Notice'],
  ];

  return (
    <footer className="bg-white border-t-2 border-[#17513A] text-[#1A1A1A] mt-12 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-300 pb-5">
          <div>
            <div className="text-lg font-bold text-[#17513A]">SamadhanAI</div>
            <p className="text-xs text-[#4B5563] mt-0.5">
              Demonstration system - not an official government portal. Nanded District Public Grievance Prototype.
            </p>
          </div>
          <nav aria-label="Footer links" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            {links.map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveInfoPage(key)}
                className="min-h-[44px] text-[#17513A] hover:underline font-semibold cursor-pointer"
              >
                {label}
              </button>
            ))}
          </nav>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#4B5563]">
          <p>
            Supported browsers: Chrome, Edge, Firefox, Safari (desktop &amp; mobile). Use browser Print (Ctrl+P) for A4 copy.
          </p>
          <p className="tabular-nums">
            Last updated: 26 Dec 2026 | Version 2.0 (Demo)
          </p>
        </div>
      </div>

      <InfoPagesModal pageKey={activeInfoPage} onClose={() => setActiveInfoPage(null)} />
    </footer>
  );
}
