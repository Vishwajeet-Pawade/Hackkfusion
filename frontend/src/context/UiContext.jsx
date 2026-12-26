import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { WifiOff, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

const LANG_STORAGE_KEY = 'samadhan_ui_lang';

const UI_STRINGS = {
  en: {
    brandTitle: 'SamadhanAI · Nanded',
    brandSub: 'Civic Grievance Portal (Demo)',
    demoStrip: 'Demo - not an official government service',
    signOut: 'Sign Out',
    offlineBanner: 'You are offline. Reconnect to submit complaints or load fresh updates.',
    sessionExpired: 'Your session expired or was revoked. Please sign in again.',
    retry: 'Retry',
    cancel: 'Cancel',
    confirm: 'Confirm',
    close: 'Close',
    citizen: 'Citizen',
    officer: 'Officer',
    other: 'Other',
    citizenSignIn: 'Citizen Sign In',
    officerSignIn: 'Officer Sign In',
    otherSignIn: 'Admin / Developer Sign In',
    signIn: 'Sign In',
    signUp: 'New citizen? Sign up',
    phoneOtpSignIn: 'Sign in with Phone + OTP',
    continueGuest: 'Continue as Guest (Feed, FAQ & Track)',
    fileComplaintTitle: 'File a Complaint',
    fileComplaintDesc: 'Speak or type in Marathi, Hindi, or English.',
    trackComplaintTitle: 'Track My Complaint',
    trackComplaintDesc: 'View plain-language progress, SLA date & timeline.',
    myComplaints: 'My Complaints',
    communityFeed: 'Community Feed',
    faq: 'Help & FAQ',
    aiAssistant: 'AI Voice & Chat',
    standardForm: 'Guided Form',
    needsAction: 'Needs Action',
    dueSoon: 'Due Soon',
    inProgress: 'In Progress',
    resolved: 'Resolved',
    adminHome: 'Admin Overview',
    officerMgmt: 'Officer Management',
    auditLog: 'Audit Log',
  },
  mr: {
    brandTitle: 'समाधान AI · नांदेड',
    brandSub: 'नागरी तक्रार पोर्टल (डेमो)',
    demoStrip: 'डेमो - ही अधिकृत सरकारी सेवा नाही',
    signOut: 'बाहेर पडा',
    offlineBanner: 'आपण ऑफलाइन आहात. तक्रार नोंदवण्यासाठी किंवा ताजी माहिती पाहण्यासाठी इंटरनेट जोडा.',
    sessionExpired: 'आपले सत्र संपले आहे. कृपया पुन्हा लॉग इन करा.',
    retry: 'पुन्हा प्रयत्न करा',
    cancel: 'रद्द करा',
    confirm: 'निश्चित करा',
    close: 'बंद करा',
    citizen: 'नागरिक',
    officer: 'अधिकारी',
    other: 'प्रशासन',
    citizenSignIn: 'नागरिक लॉग इन',
    officerSignIn: 'अधिकारी लॉग इन',
    otherSignIn: 'प्रशासन / डेव्हलपर लॉग इन',
    signIn: 'लॉग इन करा',
    signUp: 'नवीन नागरिक? नोंदणी करा',
    phoneOtpSignIn: 'फोन + OTP द्वारे लॉग इन',
    continueGuest: 'अतिथी म्हणून पहा (फीड, प्रश्न व ट्रॅक)',
    fileComplaintTitle: 'तक्रार नोंदवा',
    fileComplaintDesc: 'मराठी, हिंदी किंवा इंग्रजीत बोलून किंवा लिहून सांगा.',
    trackComplaintTitle: 'तक्रार ट्रॅक करा',
    trackComplaintDesc: 'सोप्या भाषेत सद्यस्थिती, SLA तारीख व टप्पे पहा.',
    myComplaints: 'माझ्या तक्रारी',
    communityFeed: 'परिसर तक्रारी',
    faq: 'मदत व प्रश्न',
    aiAssistant: 'AI व्हॉइस चॅट',
    standardForm: 'सोपा फॉर्म',
    needsAction: 'कारवाई आवश्यक',
    dueSoon: 'मुदत जवळ',
    inProgress: 'काम सुरू',
    resolved: 'पूर्ण झाले',
    adminHome: 'प्रशासन आढावा',
    officerMgmt: 'अधिकारी व्यवस्थापन',
    auditLog: 'ऑडिट नोंदवही',
  },
  hi: {
    brandTitle: 'समाधान AI · नांदेड़',
    brandSub: 'नागरिक शिकायत पोर्टल (डेमो)',
    demoStrip: 'डेमो - यह आधिकारिक सरकारी सेवा नहीं है',
    signOut: 'लॉग आउट',
    offlineBanner: 'आप ऑफ़लाइन हैं। शिकायत दर्ज करने या ताज़ा स्थिति देखने के लिए इंटरनेट से जुड़ें।',
    sessionExpired: 'आपका सत्र समाप्त हो गया है। कृपया पुनः साइन इन करें।',
    retry: 'पुनः प्रयास करें',
    cancel: 'रद्द करें',
    confirm: 'पुष्टि करें',
    close: 'बंद करें',
    citizen: 'नागरिक',
    officer: 'अधिकारी',
    other: 'प्रशासन',
    citizenSignIn: 'नागरिक साइन इन',
    officerSignIn: 'अधिकारी साइन इन',
    otherSignIn: 'प्रशासन / डेवलपर साइन इन',
    signIn: 'साइन इन करें',
    signUp: 'नए नागरिक? पंजीकरण करें',
    phoneOtpSignIn: 'फ़ोन + OTP से लॉग इन',
    continueGuest: 'अतिथि के रूप में देखें (फ़ीड, प्रश्न व ट्रैक)',
    fileComplaintTitle: 'शिकायत दर्ज करें',
    fileComplaintDesc: 'मराठी, हिंदी या अंग्रेज़ी में बोलकर या लिखकर बताएं।',
    trackComplaintTitle: 'शिकायत ट्रैक करें',
    trackComplaintDesc: 'सरल शब्दों में प्रगति, SLA तिथि व चरण देखें।',
    myComplaints: 'मेरी शिकायतें',
    communityFeed: 'क्षेत्रीय शिकायतें',
    faq: 'सहायता व प्रश्न',
    aiAssistant: 'AI वॉइस चैट',
    standardForm: 'निर्देशित फ़ॉर्म',
    needsAction: 'कार्रवाई आवश्यक',
    dueSoon: 'समय-सीमा निकट',
    inProgress: 'प्रगति पर',
    resolved: 'निस्तारित',
    adminHome: 'प्रशासन सारांश',
    officerMgmt: 'अधिकारी प्रबंधन',
    auditLog: 'ऑडिट लॉग',
  },
};

const UiContext = createContext(null);

export function UiProvider({ children, onSessionExpired }) {
  const [lang, setLangState] = useState(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'mr' || saved === 'hi' || saved === 'en') return saved;
    } catch {}
    return 'mr';
  });

  const [isOffline, setIsOffline] = useState(() => (typeof navigator !== 'undefined' ? !navigator.onLine : false));
  const [sessionNotice, setSessionNotice] = useState('');
  const [toasts, setToasts] = useState([]);
  const [dialog, setDialog] = useState(null);
  const [reasonInput, setReasonInput] = useState('');
  const [dialogError, setDialogError] = useState('');
  const resolverRef = useRef(null);

  const setLang = useCallback((nextLang) => {
    const valid = ['mr', 'hi', 'en'].includes(nextLang) ? nextLang : 'mr';
    setLangState(valid);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, valid);
    } catch {}
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const t = useCallback(
    (key) => UI_STRINGS[lang]?.[key] || UI_STRINGS.en[key] || key,
    [lang]
  );

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback((arg, typeFallback = 'info') => {
    const opts = typeof arg === 'string' ? { message: arg, type: typeFallback } : (arg || {});
    if (!opts.message) return;
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const item = {
      id,
      type: opts.type || 'info',
      message: String(opts.message),
    };
    setToasts((prev) => [...prev.slice(-3), item]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((x) => x.id !== id));
    }, opts.duration || 5000);
  }, []);

  const confirmAction = useCallback((options = {}) => {
    return new Promise((resolve) => {
      resolverRef.current = resolve;
      setReasonInput(options.defaultReason || '');
      setDialogError('');
      setDialog({
        title: options.title || 'Confirm Action',
        message: options.message || 'Please confirm you want to proceed.',
        confirmLabel: options.confirmLabel || 'Confirm',
        cancelLabel: options.cancelLabel || 'Cancel',
        tone: options.tone || 'primary', // primary | danger | success
        requireReason: Boolean(options.requireReason),
        optionalReason: Boolean(options.optionalReason),
        reasonLabel: options.reasonLabel || 'Reason / Notes',
        reasonPlaceholder: options.reasonPlaceholder || 'Enter details...',
      });
    });
  }, []);

  const closeDialog = (confirmed) => {
    if (confirmed && dialog?.requireReason && !reasonInput.trim()) {
      setDialogError('Please enter a brief reason before confirming.');
      return;
    }
    const resolve = resolverRef.current;
    resolverRef.current = null;
    const finalReason = reasonInput.trim();
    setDialog(null);
    setReasonInput('');
    setDialogError('');
    if (resolve) resolve({ confirmed: Boolean(confirmed), reason: finalReason });
  };

  useEffect(() => {
    const onOnline = () => {
      setIsOffline(false);
      notify({ type: 'success', message: 'Internet connection restored.' });
    };
    const onOffline = () => setIsOffline(true);
    const onExpired = (ev) => {
      const msg = ev?.detail?.message || t('sessionExpired');
      setSessionNotice(msg);
      if (onSessionExpired) onSessionExpired(msg);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('samadhan:session-expired', onExpired);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('samadhan:session-expired', onExpired);
    };
  }, [notify, onSessionExpired, t]);

  useEffect(() => {
    if (!dialog) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') closeDialog(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <UiContext.Provider
      value={{
        lang,
        setLang,
        t,
        isOffline,
        sessionNotice,
        setSessionNotice,
        notify,
        confirmAction,
      }}
    >
      {/* Global Offline Warning Banner */}
      {isOffline && (
        <div
          role="alert"
          className="bg-rose-800 text-white px-4 py-3 text-sm font-bold flex items-center justify-center gap-2 sticky top-0 z-50 shadow"
        >
          <WifiOff className="w-5 h-5 flex-shrink-0" />
          <span>{t('offlineBanner')}</span>
        </div>
      )}

      {/* Session Expiry Notice */}
      {sessionNotice && (
        <div
          role="alert"
          className="bg-amber-100 border-b-2 border-amber-400 text-amber-950 px-4 py-3 text-sm font-semibold flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 max-w-7xl mx-auto">
            <AlertTriangle className="w-5 h-5 text-amber-800 flex-shrink-0" />
            <span>{sessionNotice}</span>
          </div>
          <button
            type="button"
            aria-label="Dismiss session warning"
            onClick={() => setSessionNotice('')}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg hover:bg-amber-200 text-amber-900 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      )}

      {children}

      {/* Accessible In-Page Toast Stack */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed top-16 sm:top-4 right-4 left-4 sm:left-auto sm:w-96 z-50 flex flex-col gap-2 pointer-events-none"
        >
          {toasts.map((toast) => {
            const palette =
              toast.type === 'success'
                ? 'bg-emerald-900 text-white border-emerald-700'
                : toast.type === 'error'
                ? 'bg-rose-900 text-white border-rose-700'
                : toast.type === 'warning'
                ? 'bg-amber-900 text-white border-amber-700'
                : 'bg-slate-900 text-white border-slate-700';
            const Icon =
              toast.type === 'success'
                ? CheckCircle2
                : toast.type === 'error' || toast.type === 'warning'
                ? AlertTriangle
                : Info;
            return (
              <div
                key={toast.id}
                role="status"
                className={`pointer-events-auto rounded-xl border px-4 py-3 shadow-lg flex items-center justify-between gap-3 text-sm font-semibold ${palette}`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-5 h-5 flex-shrink-0" />
                  <span className="leading-snug break-words">{toast.message}</span>
                </div>
                <button
                  type="button"
                  aria-label="Dismiss message"
                  onClick={() => dismissToast(toast.id)}
                  className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-lg hover:bg-white/10 cursor-pointer flex-shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Accessible In-Page Confirmation Dialog */}
      {dialog && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ui-confirm-title"
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-slate-300 shadow-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <h2 id="ui-confirm-title" className="text-lg font-bold text-slate-900">
                {dialog.title}
              </h2>
              <button
                type="button"
                aria-label="Close dialog"
                onClick={() => closeDialog(false)}
                className="min-w-[44px] min-h-[44px] -mt-2 -mr-2 flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-slate-700 leading-relaxed">{dialog.message}</p>

            {(dialog.requireReason || dialog.optionalReason) && (
              <div className="space-y-1.5">
                <label className="block text-sm font-bold text-slate-800">
                  {dialog.reasonLabel} {dialog.requireReason ? '*' : ''}
                </label>
                <textarea
                  rows={3}
                  value={reasonInput}
                  onChange={(e) => {
                    setReasonInput(e.target.value);
                    if (dialogError) setDialogError('');
                  }}
                  placeholder={dialog.reasonPlaceholder}
                  className="w-full p-3 border border-slate-300 rounded-xl text-base text-slate-900 outline-none focus:ring-2 focus:ring-blue-700"
                />
                {dialogError && (
                  <p className="text-sm font-semibold text-rose-700">{dialogError}</p>
                )}
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => closeDialog(false)}
                className="min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-bold text-sm cursor-pointer"
              >
                {dialog.cancelLabel}
              </button>
              <button
                type="button"
                onClick={() => closeDialog(true)}
                className={`min-h-[44px] px-5 py-2.5 rounded-xl font-bold text-sm text-white cursor-pointer ${
                  dialog.tone === 'danger'
                    ? 'bg-rose-700 hover:bg-rose-800'
                    : dialog.tone === 'success'
                    ? 'bg-emerald-700 hover:bg-emerald-800'
                    : 'bg-blue-800 hover:bg-blue-900'
                }`}
              >
                {dialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </UiContext.Provider>
  );
}

export function useUi() {
  const ctx = useContext(UiContext);
  if (!ctx) {
    throw new Error('useUi must be used inside UiProvider');
  }
  return ctx;
}
