import React from 'react';
import { Landmark, Phone, Mail, Clock, ShieldCheck, MapPin, HelpCircle } from 'lucide-react';
import { useUi } from '../context/UiContext';
import { HELPLINE_CONTACT } from '../data/helpFaq';

export default function Footer({ onNavigateTab }) {
  const { lang, openHelp, t } = useUi();
  const locale = lang === 'mr' ? 'mr' : lang === 'hi' ? 'hi' : 'en';
  return (
    <footer className="bg-civic-900 text-slate-300 border-t-4 border-civic-700 mt-16">
      {/* Main 4-Column Footer */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">

          {/* Col 1: Government Identity & Mission */}
          <div className="space-y-4">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center text-amber-400 shadow-md">
                <Landmark className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-extrabold text-white text-base leading-tight">{t('brandTitle')}</h3>
                <p className="text-xs text-amber-400 font-bold">{t('demoStrip')}</p>
              </div>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Interactive AI prototype demonstrating multilingual civic grievance intake, clustering, and SLA tracking for Nanded District.
            </p>
            <div className="pt-2 flex items-center space-x-2 text-xs text-emerald-400 font-semibold">
              <ShieldCheck className="w-4 h-4" />
              <span>Demo Prototype Environment</span>
            </div>
          </div>

          {/* Col 2: Citizen Services */}
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-white uppercase tracking-wider border-b border-slate-800 pb-2">
              {t('citizenServicesFooter')}
            </h4>
            <ul className="space-y-2 text-xs text-slate-300">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateTab && onNavigateTab('citizen')}
                  className="hover:text-white transition flex items-center gap-1.5 cursor-pointer text-left"
                >
                  <span className="text-blue-400">›</span> Submit New Public Grievance
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateTab && onNavigateTab('citizen')}
                  className="hover:text-white transition flex items-center gap-1.5 cursor-pointer text-left"
                >
                  <span className="text-blue-400">›</span> Track Existing Grievance Status
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateTab && onNavigateTab('citizen')}
                  className="hover:text-white transition flex items-center gap-1.5 cursor-pointer text-left"
                >
                  <span className="text-blue-400">›</span> Dispute / Reopen Resolution
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateTab && onNavigateTab('officer')}
                  className="hover:text-white transition flex items-center gap-1.5 cursor-pointer text-left"
                >
                  <span className="text-blue-400">›</span> Department Officer Login
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => notify({
                    type: 'info',
                    message: 'Demo Prototype: Sample SLA targets (3–15 days) come from the synthetic category dataset, not an official charter.',
                  })}
                  className="min-h-[44px] hover:text-white transition flex items-center gap-1.5 cursor-pointer text-left"
                >
                  <span className="text-blue-400">›</span> Demo SLA Matrix Info
                </button>
              </li>
            </ul>
          </div>

          {/* Col 3: Key Departments */}
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-white uppercase tracking-wider border-b border-slate-800 pb-2">
              Integrated Departments
            </h4>
            <ul className="space-y-2 text-xs text-slate-300">
              <li className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                <span>Public Works Department (PWD - Roads & Bridges)</span>
              </li>
              <li className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                <span>Water Supply & Sanitation Department</span>
              </li>
              <li className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                <span>Maharashtra State Electricity (MSEDCL)</span>
              </li>
              <li className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                <span>Municipal Corporation & Nagar Parishad</span>
              </li>
              <li className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                <span>Public Health & Primary Health Centers</span>
              </li>
            </ul>
          </div>

          {/* Col 4: District Helplines & Contact */}
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-white uppercase tracking-wider border-b border-slate-800 pb-2">
              {locale === 'mr' ? 'जनतक्रार निवारण कक्ष' : locale === 'hi' ? 'जनशिकायत निवारण प्रकोष्ठ' : 'Public Grievance Cell'}
            </h4>
            <div className="space-y-2.5 text-xs text-slate-300">
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" aria-hidden="true" />
                <span>{locale === 'mr' ? 'नांदेड जिल्हा पायलट प्रणाली' : locale === 'hi' ? 'नांदेड़ जिला पायलट प्रणाली' : 'Nanded District Demo Scope · Prototype Testbed'}</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-amber-400 flex-shrink-0" aria-hidden="true" />
                <span>{locale === 'mr' ? 'हेल्पलाइन:' : locale === 'hi' ? 'हेल्पलाइन:' : 'Helpline:'} <strong className="text-white">{HELPLINE_CONTACT.phone}</strong></span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400 flex-shrink-0" aria-hidden="true" />
                <span><strong className="text-white">{t('demoStrip')}</strong></span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-blue-300 flex-shrink-0" aria-hidden="true" />
                <span>{locale === 'mr' ? 'ईमेल:' : locale === 'hi' ? 'ईमेल:' : 'Support Email:'} <strong className="text-white">{HELPLINE_CONTACT.email}</strong></span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-400 flex-shrink-0" aria-hidden="true" />
                <span>{HELPLINE_CONTACT.hours[locale]}</span>
              </div>
              <button
                type="button"
                onClick={openHelp}
                className="min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 mt-1 rounded-lg bg-civic-800 hover:bg-civic-700 text-white border border-civic-600 text-xs font-bold cursor-pointer transition"
              >
                <HelpCircle className="w-4 h-4" aria-hidden="true" />
                <span>{t('faq')}</span>
              </button>
            </div>
          </div>

        </div>
      </div>

      {/* Bottom Copyright & Policies Bar */}
      <div className="border-t border-slate-800 bg-black/60 py-5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-300 gap-3">
          <p className="text-center sm:text-left">
            &copy; 2026 Nanded District Grievance AI Prototype. <strong>{t('demoStrip')}</strong>.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 text-xs">
            <span>{locale === 'mr' ? 'हेल्पलाइन:' : locale === 'hi' ? 'हेल्पलाइन:' : 'Helpline:'} <strong className="text-white">{HELPLINE_CONTACT.shortPhone}</strong></span>
            <span>·</span>
            <button
              type="button"
              onClick={openHelp}
              className="min-h-[44px] px-2 text-slate-200 hover:text-white underline font-semibold cursor-pointer"
            >
              {t('faq')}
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
