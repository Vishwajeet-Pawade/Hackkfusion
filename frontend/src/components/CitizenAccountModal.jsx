import React from 'react';
import { User, ShieldCheck, Phone, MapPin, CheckCircle2, X } from 'lucide-react';
import { useUi } from '../context/UiContext';

const ACCOUNT_I18N = {
  en: {
    title: 'Citizen Profile & Account Dossier',
    authBadge: 'Authenticated',
    portalSub: 'Nanded District Grievance Portal',
    closeTitle: 'Close Profile',
    regName: 'Registered Citizen Name',
    sessionActive: 'Session Active',
    mobileLabel: 'Primary Mobile:',
    notProvided: 'Not provided',
    roleLabel: 'Account Role:',
    scopeLabel: 'Portal Scope:',
    scopeText: 'Authenticated Citizen Grievance Filing & Tracking',
    rightsTitle: 'Demo Portal Workflow & SLA Notice',
    slaTitle: 'Target SLA Window (Demo):',
    slaDesc: 'Civic grievances are tracked against prototype category targets (3 to 7 days).',
    confirmTitle: 'Citizen Confirmation & Dispute:',
    confirmDesc: 'Proposed resolutions require citizen confirmation or reopen with priority stars.',
    verifiedFooter: 'Authenticated via active session',
    closeBtn: 'Close',
  },
  mr: {
    title: 'नागरिक प्रोफाइल आणि खाते तपशील',
    authBadge: 'पडताळलेले',
    portalSub: 'नांदेड जिल्हा तक्रार निवारण पोर्टल',
    closeTitle: 'प्रोफाइल बंद करा',
    regName: 'नोंदणीकृत नागरिकाचे नाव',
    sessionActive: 'सत्र सक्रिय',
    mobileLabel: 'प्राथमिक मोबाइल:',
    notProvided: 'दिलेले नाही',
    roleLabel: 'खाते भूमिका:',
    scopeLabel: 'पोर्टल कार्यक्षेत्र:',
    scopeText: 'अधिकृत नागरिक तक्रार नोंदणी व ट्रॅकिंग',
    rightsTitle: 'डेमो पोर्टल कार्यपद्धती व मुदत सूचना',
    slaTitle: 'अपेक्षित मुदत कालावधी (डेमो):',
    slaDesc: 'नागरी तक्रारी नमुना विषय मुदतीनुसार (३ ते ७ दिवस) ट्रॅक केल्या जातात.',
    confirmTitle: 'नागरिक खात्री व तक्रार पुन्हा उघडणे:',
    confirmDesc: 'निवारण नोंदवल्यानंतर नागरिकांची खात्री आवश्यक असते किंवा प्राधान्यांसह तक्रार पुन्हा उघडते.',
    verifiedFooter: 'सक्रिय सत्राद्वारे पडताळलेले',
    closeBtn: 'बंद करा',
  },
  hi: {
    title: 'नागरिक प्रोफाइल व खाता विवरण',
    authBadge: 'सत्यापित',
    portalSub: 'नांदेड़ जिला शिकायत निवारण पोर्टल',
    closeTitle: 'प्रोफाइल बंद करें',
    regName: 'पंजीकृत नागरिक का नाम',
    sessionActive: 'सत्र सक्रिय',
    mobileLabel: 'प्राथमिक मोबाइल:',
    notProvided: 'उपलब्ध नहीं',
    roleLabel: 'खाता भूमिका:',
    scopeLabel: 'पोर्टल कार्यक्षेत्र:',
    scopeText: 'सत्यापित नागरिक शिकायत पंजीकरण व ट्रैकिंग',
    rightsTitle: 'डेमो पोर्टल कार्यप्रणाली व समयसीमा सूचना',
    slaTitle: 'लक्षित समयसीमा (डेमो):',
    slaDesc: 'नागरिक शिकायतें प्रोटोटाइप श्रेणी लक्ष्य (3 से 7 दिन) के अनुसार ट्रैक की जाती हैं।',
    confirmTitle: 'नागरिक पुष्टि व पुनः खोलना:',
    confirmDesc: 'समाधान प्रस्तावित होने पर नागरिक की पुष्टि आवश्यक होती है या प्राथमिकता के साथ पुनः खुलता है।',
    verifiedFooter: 'सक्रिय सत्र द्वारा सत्यापित',
    closeBtn: 'बंद करें',
  },
};

export default function CitizenAccountModal({ isOpen, onClose, currentUser }) {
  const { lang } = useUi();
  if (!isOpen || !currentUser) return null;
  const c = ACCOUNT_I18N[lang] || ACCOUNT_I18N.en;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" role="dialog" aria-modal="true" aria-labelledby="cit-acc-title">
      <div className="bg-white rounded-sm border border-slate-200 shadow-2xl max-w-xl w-full overflow-hidden flex flex-col max-h-[92vh]">
        <div className="px-6 py-4 bg-[#05333A] text-white flex items-center justify-between border-b border-[#0A3A40]">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-sm bg-[#0A3A40] border border-white/20 text-white flex items-center justify-center font-bold">
              <User className="w-5 h-5 text-white" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 id="cit-acc-title" className="text-base font-bold text-white tracking-wide" style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}>
                  {c.title}
                </h2>
                <span className="px-2 py-0.5 text-[10px] font-bold bg-white/15 border border-white/25 text-white rounded-sm">
                  {c.authBadge}
                </span>
              </div>
              <p className="text-[11px] text-white/80 font-medium">{c.portalSub}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={c.closeTitle}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-sm text-white/80 hover:text-white hover:bg-white/10 transition cursor-pointer"
            title={c.closeTitle}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          <div className="p-4 rounded-sm bg-[#F4F7F7] border border-slate-200 relative">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-xs uppercase font-bold text-slate-600 tracking-wider">{c.regName}</span>
                <h3 className="text-lg font-bold text-[#05333A]" style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}>
                  {currentUser.name}
                </h3>
                <div className="flex items-center gap-2 mt-1 text-xs text-slate-600">
                  <span className="font-mono bg-white px-2 py-0.5 rounded-sm border border-slate-200 font-bold text-[#05333A]">
                    ID: {currentUser.user_id}
                  </span>
                  <span>·</span>
                  <span className="text-slate-700 font-semibold">@{currentUser.username}</span>
                </div>
              </div>
              <div className="text-right">
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#05333A] bg-white px-2 py-1 rounded-sm border border-slate-200">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#0A3A40]" aria-hidden="true" />
                  {c.sessionActive}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 mt-4 pt-3 border-t border-slate-200 text-xs">
              <div>
                <span className="text-slate-600 block">{c.mobileLabel}</span>
                <span className="font-bold text-slate-900 flex items-center gap-1">
                  <Phone className="w-3 h-3 text-slate-600" aria-hidden="true" /> {currentUser.phone || c.notProvided}
                </span>
              </div>
              <div>
                <span className="text-slate-600 block">{c.roleLabel}</span>
                <span className="font-mono font-bold text-slate-900 uppercase">{currentUser.role}</span>
              </div>
              <div className="col-span-2">
                <span className="text-slate-600 block">{c.scopeLabel}</span>
                <span className="font-medium text-slate-800 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" aria-hidden="true" />
                  {c.scopeText}
                </span>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-200">
            <h4 className="text-xs font-bold text-blue-950 uppercase tracking-wide flex items-center gap-1.5 mb-2.5">
              <ShieldCheck className="w-4 h-4 text-blue-800" aria-hidden="true" />
              {c.rightsTitle}
            </h4>
            <ul className="space-y-1.5 text-xs text-slate-700">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 flex-shrink-0 mt-0.5" aria-hidden="true" />
                <span><strong>{c.slaTitle}</strong> {c.slaDesc}</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 flex-shrink-0 mt-0.5" aria-hidden="true" />
                <span><strong>{c.confirmTitle}</strong> {c.confirmDesc}</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="px-6 py-3.5 bg-slate-100 border-t border-slate-200 flex items-center justify-between">
          <span className="text-xs text-slate-600 font-semibold">{c.verifiedFooter}</span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 bg-[#05333A] hover:bg-[#0A3A40] text-white rounded-sm text-xs font-bold cursor-pointer"
          >
            {c.closeBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
