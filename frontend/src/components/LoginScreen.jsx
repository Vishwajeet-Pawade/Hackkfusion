import React, { useState, useEffect } from 'react';
import {
  Landmark, User, Shield, Lock, Phone, KeyRound,
  LogIn, UserPlus, AlertCircle, RefreshCw, Settings
} from 'lucide-react';
import { loginUser, signupCitizen, guestLogin, requestCitizenOtp, verifyCitizenOtp } from '../api';
import { useUi } from '../context/UiContext';

export default function LoginScreen({ onAuthenticated, initialPortal = 'citizen', onPortalChange }) {
  const { lang, t, notify } = useUi();
  const L = lang === 'mr' ? {
    createAcc: 'नवीन नागरिक खाते तयार करा',
    fullName: 'पूर्ण नाव',
    enterName: 'पूर्ण नाव टाका',
    phoneNum: 'मोबाइल क्रमांक',
    phonePh: '१० अंकी मोबाइल क्रमांक',
    pwMin: 'पासवर्ड (किमान ६ अक्षरे)',
    pwCreate: 'पासवर्ड तयार करा',
    regSignIn: 'नोंदणी करा व लॉग इन करा',
    alreadyReg: 'आधीच नोंदणी केली आहे? लॉग इनकडे जा',
    otpTitle: 'फोन + OTP द्वारे लॉग इन',
    usePw: 'पासवर्ड वापरा',
    optName: 'पूर्ण नाव (नवीन नागरिकांसाठी ऐच्छिक)',
    optNamePh: 'प्रथमच येत असल्यास नाव टाका',
    sendOtp: '६-अंकी OTP पाठवा',
    demoOtp: 'चाचणीसाठी डेमो OTP:',
    enterOtpFor: 'या क्रमांकावर आलेला ६-अंकी OTP टाका:',
    otpPh: '६-अंकी OTP',
    verifyOtpBtn: 'OTP पडताळून लॉग इन करा',
    changeNum: 'क्रमांक बदला',
    resendOtp: 'पुन्हा OTP पाठवा',
    identCit: 'फोन क्रमांक / युजरनेम',
    identOff: 'युजरनेम',
    identCitPh: '१० अंकी फोन किंवा युजरनेम',
    identOffPh: 'युजरनेम टाका',
    pwLabel: 'पासवर्ड',
    pwPh: 'पासवर्ड टाका',
    offNote: 'अधिकारी, पर्यवेक्षक आणि क्षेत्रीय कर्मचाऱ्यांसाठी. जिल्हा प्रशासनाकडून खाते दिले जाते.',
    otherNote: 'प्रशासन आणि डेव्हलपर खात्यांसाठी. पुढे जाण्यासाठी युजरनेम व पासवर्ड टाका.',
  } : lang === 'hi' ? {
    createAcc: 'नया नागरिक खाता बनाएं',
    fullName: 'पूरा नाम',
    enterName: 'पूरा नाम दर्ज करें',
    phoneNum: 'मोबाइल नंबर',
    phonePh: '10 अंकों का मोबाइल नंबर',
    pwMin: 'पासवर्ड (न्यूनतम 6 अक्षर)',
    pwCreate: 'पासवर्ड बनाएं',
    regSignIn: 'पंजीकरण करें व साइन इन करें',
    alreadyReg: 'पहले से पंजीकृत? लॉग इन पर लौटें',
    otpTitle: 'फ़ोन + OTP से साइन इन',
    usePw: 'पासवर्ड उपयोग करें',
    optName: 'पूरा नाम (नए नागरिकों के लिए वैकल्पिक)',
    optNamePh: 'पहली बार हों तो अपना नाम दर्ज करें',
    sendOtp: '6-अंकीय OTP भेजें',
    demoOtp: 'परीक्षण के लिए डेमो OTP:',
    enterOtpFor: 'इस नंबर पर भेजा गया 6-अंकीय OTP दर्ज करें:',
    otpPh: '6-अंकीय OTP',
    verifyOtpBtn: 'OTP सत्यापित कर लॉग इन करें',
    changeNum: 'नंबर बदलें',
    resendOtp: 'OTP पुनः भेजें',
    identCit: 'फ़ोन नंबर / यूज़रनेम',
    identOff: 'यूज़रनेम',
    identCitPh: '10 अंकों का फ़ोन या यूज़रनेम',
    identOffPh: 'यूज़रनेम दर्ज करें',
    pwLabel: 'पासवर्ड',
    pwPh: 'पासवर्ड दर्ज करें',
    offNote: 'अधिकारी, पर्यवेक्षक और फ़ील्ड कर्मियों के लिए। जिला प्रशासन द्वारा आवंटित।',
    otherNote: 'प्रशासन व डेवलपर खातों के लिए। आगे बढ़ने के लिए यूज़रनेम व पासवर्ड दर्ज करें।',
  } : {
    createAcc: 'Create Citizen Account',
    fullName: 'Full Name',
    enterName: 'Enter full name',
    phoneNum: 'Phone Number',
    phonePh: '10-digit mobile number',
    pwMin: 'Password (min 6 chars)',
    pwCreate: 'Create password',
    regSignIn: 'Register & Sign In',
    alreadyReg: 'Already registered? Back to Login',
    otpTitle: 'Phone + OTP Sign In',
    usePw: 'Use Password',
    optName: 'Full Name (optional for new citizens)',
    optNamePh: 'Your name if first time',
    sendOtp: 'Send 6-Digit OTP',
    demoOtp: 'Demo OTP for testing:',
    enterOtpFor: 'Enter 6-Digit OTP sent to',
    otpPh: '6-digit OTP',
    verifyOtpBtn: 'Verify OTP & Sign In',
    changeNum: 'Change Number',
    resendOtp: 'Resend OTP',
    identCit: 'Phone Number / Username',
    identOff: 'Username',
    identCitPh: 'Enter 10-digit phone or username',
    identOffPh: 'Enter username',
    pwLabel: 'Password',
    pwPh: 'Enter password',
    offNote: 'For officer, supervisor, and field worker accounts. Provisioned by District Administration.',
    otherNote: 'For admin and developer accounts. Enter your username and password to continue.',
  };
  // Three portal choices: Citizen, Officer (Officer / Supervisor / Field Worker), Other (Admin / Developer).
  const [portalChoice, setPortalChoice] = useState(initialPortal); // 'citizen' | 'officer' | 'other'
  const [isSignup, setIsSignup] = useState(false);
  const [citizenAuthMode, setCitizenAuthMode] = useState('password'); // 'password' | 'otp'

  useEffect(() => {
    setPortalChoice(initialPortal);
    setErrorMsg('');
    if (initialPortal !== 'citizen') {
      setIsSignup(false);
    }
  }, [initialPortal]);

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // Citizen Phone + OTP fields
  const [otpPhone, setOtpPhone] = useState('');
  const [otpName, setOtpName] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [demoOtpHint, setDemoOtpHint] = useState('');

  // Citizen sign-up fields
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [signupPassword, setSignupPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handlePortalSwitch = (choice) => {
    setPortalChoice(choice);
    setErrorMsg('');
    if (choice !== 'citizen') {
      setIsSignup(false);
      setCitizenAuthMode('password');
    }
    if (onPortalChange) {
      onPortalChange(choice);
    }
  };

  const handleRequestOtp = async (e) => {
    if (e) e.preventDefault();
    if (loading) return;
    setErrorMsg('');
    if (!otpPhone.trim()) {
      setErrorMsg('Please enter your mobile phone number.');
      return;
    }
    setLoading(true);
    try {
      const res = await requestCitizenOtp(otpPhone.trim(), otpName.trim());
      setOtpSent(true);
      setDemoOtpHint(res?.demo_otp || '');
      notify({ type: 'success', message: '6-digit verification OTP sent.' });
    } catch (err) {
      setErrorMsg(err.message || 'Unable to send OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (loading) return;
    setErrorMsg('');
    if (!otpPhone.trim() || !otpCode.trim()) {
      setErrorMsg('Please enter your phone number and 6-digit OTP.');
      return;
    }
    setLoading(true);
    try {
      const res = await verifyCitizenOtp({
        phone: otpPhone.trim(),
        otp: otpCode.trim(),
        name: otpName.trim() || undefined,
      });
      notify({ type: 'success', message: `Welcome, ${res.user?.name || 'Citizen'}` });
      if (onAuthenticated) onAuthenticated(res.user);
    } catch (err) {
      setErrorMsg(err.message || 'OTP verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setErrorMsg('');
    if (!identifier.trim() || !password) {
      setErrorMsg('Please enter your phone number/username and password.');
      return;
    }
    setLoading(true);
    try {
      const res = await loginUser({
        identifier: identifier.trim(),
        password,
        login_type: portalChoice,
      });
      notify({ type: 'success', message: `Signed in as ${res.user?.name || res.user?.role}` });
      if (onAuthenticated) onAuthenticated(res.user);
    } catch (err) {
      setErrorMsg(err.message || 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setErrorMsg('');
    if (!name.trim() || !phone.trim() || !signupPassword) {
      setErrorMsg('Please fill in your full name, phone number, and password.');
      return;
    }
    setLoading(true);
    try {
      const res = await signupCitizen({
        name: name.trim(),
        phone: phone.trim(),
        password: signupPassword,
      });
      notify({ type: 'success', message: 'Citizen account created. Welcome!' });
      if (onAuthenticated) onAuthenticated(res.user);
    } catch (err) {
      setErrorMsg(err.message || 'Citizen sign-up failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleGuestContinue = async () => {
    if (loading) return;
    setErrorMsg('');
    setLoading(true);
    try {
      const res = await guestLogin();
      if (onAuthenticated) onAuthenticated(res.user);
    } catch (err) {
      setErrorMsg(err.message || 'Guest access unavailable.');
    } finally {
      setLoading(false);
    }
  };

  const loginHeading =
    portalChoice === 'citizen'
      ? t('citizenSignIn')
      : portalChoice === 'officer'
      ? t('officerSignIn')
      : t('otherSignIn');

  const identifierLabel = portalChoice === 'citizen' ? L.identCit : L.identOff;
  const identifierPlaceholder = portalChoice === 'citizen' ? L.identCitPh : L.identOffPh;

  return (
    <div className="max-w-md mx-auto my-6 sm:my-10 bg-white rounded-sm border border-slate-200 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="bg-[#05333A] p-6 text-white border-b border-[#0A3A40]">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-sm bg-[#0A3A40] border border-white/20 flex items-center justify-center text-white flex-shrink-0">
            <Landmark className="w-6 h-6" />
          </div>
          <div>
            <h1
              className="text-xl font-bold tracking-wide"
              style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
            >
              {t('brandTitle')}
            </h1>
            <p className="text-xs text-white/80 uppercase tracking-wider mt-0.5">{t('brandSub')}</p>
          </div>
        </div>

        {/* Citizen / Officer / Other Selector */}
        <div className="grid grid-cols-3 gap-1.5 mt-5 bg-[#0A3A40] p-1 rounded-sm border border-white/15">
          <button
            type="button"
            onClick={() => handlePortalSwitch('citizen')}
            className={`min-h-[42px] px-2 rounded-sm text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition cursor-pointer ${
              portalChoice === 'citizen'
                ? 'bg-white text-[#05333A]'
                : 'text-white/85 hover:text-white hover:bg-white/10'
            }`}
          >
            <User className="w-4 h-4" />
            <span>{t('citizen')}</span>
          </button>
          <button
            type="button"
            onClick={() => handlePortalSwitch('officer')}
            className={`min-h-[42px] px-2 rounded-sm text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition cursor-pointer ${
              portalChoice === 'officer'
                ? 'bg-white text-[#05333A]'
                : 'text-white/85 hover:text-white hover:bg-white/10'
            }`}
          >
            <Shield className="w-4 h-4" />
            <span>{t('officer')}</span>
          </button>
          <button
            type="button"
            onClick={() => handlePortalSwitch('other')}
            className={`min-h-[42px] px-2 rounded-sm text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition cursor-pointer ${
              portalChoice === 'other'
                ? 'bg-white text-[#05333A]'
                : 'text-white/85 hover:text-white hover:bg-white/10'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>{t('other')}</span>
          </button>
        </div>
      </div>

      <div className="p-5 sm:p-6 space-y-5">
        {errorMsg && (
          <div role="alert" className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-sm font-semibold flex items-start gap-2">
            <AlertCircle className="w-5 h-5 text-rose-700 flex-shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {isSignup && portalChoice === 'citizen' ? (
          <form onSubmit={handleSignupSubmit} className="space-y-4">
            <div className="text-base font-bold text-slate-900 flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-blue-700" />
              <span>{L.createAcc}</span>
            </div>

            <div>
              <label htmlFor="signup-name" className="block text-sm font-bold text-slate-800 mb-1">{L.fullName}</label>
              <div className="relative flex items-center">
                <User className="w-4 h-4 text-slate-500 absolute left-3 pointer-events-none" />
                <input
                  id="signup-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={L.enterName}
                  className="w-full min-h-[44px] pl-10 pr-3 py-2.5 rounded-xl border border-slate-300 text-base outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>
            </div>

            <div>
              <label htmlFor="signup-phone" className="block text-sm font-bold text-slate-800 mb-1">{L.phoneNum}</label>
              <div className="relative flex items-center">
                <Phone className="w-4 h-4 text-slate-500 absolute left-3 pointer-events-none" />
                <input
                  id="signup-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={L.phonePh}
                  className="w-full min-h-[44px] pl-10 pr-3 py-2.5 rounded-xl border border-slate-300 text-base outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>
            </div>

            <div>
              <label htmlFor="signup-pw" className="block text-sm font-bold text-slate-800 mb-1">{L.pwMin}</label>
              <div className="relative flex items-center">
                <KeyRound className="w-4 h-4 text-slate-500 absolute left-3 pointer-events-none" />
                <input
                  id="signup-pw"
                  type="password"
                  value={signupPassword}
                  onChange={(e) => setSignupPassword(e.target.value)}
                  placeholder={L.pwCreate}
                  className="w-full min-h-[44px] pl-10 pr-3 py-2.5 rounded-xl border border-slate-300 text-base outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] py-2.5 bg-blue-800 hover:bg-blue-900 disabled:bg-slate-400 text-white font-bold text-base rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? <RefreshCw className="w-5 h-5 animate-spin" /> : <UserPlus className="w-5 h-5" />}
              <span>{L.regSignIn}</span>
            </button>

            <div className="text-center pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => { setIsSignup(false); setErrorMsg(''); }}
                className="min-h-[44px] px-3 text-sm font-bold text-blue-800 hover:underline cursor-pointer"
              >
                {L.alreadyReg}
              </button>
            </div>
          </form>
        ) : portalChoice === 'citizen' && citizenAuthMode === 'otp' ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Phone className="w-5 h-5 text-blue-700" />
                <span>{L.otpTitle}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCitizenAuthMode('password');
                  setErrorMsg('');
                  setOtpSent(false);
                  setDemoOtpHint('');
                }}
                className="min-h-[44px] px-2 text-sm font-bold text-blue-800 hover:underline cursor-pointer"
              >
                {L.usePw}
              </button>
            </div>

            {!otpSent ? (
              <form onSubmit={handleRequestOtp} className="space-y-3.5">
                <div>
                  <label htmlFor="otp-phone" className="block text-sm font-bold text-slate-800 mb-1">{L.phoneNum}</label>
                  <div className="relative flex items-center">
                    <Phone className="w-4 h-4 text-slate-500 absolute left-3 pointer-events-none" />
                    <input
                      id="otp-phone"
                      type="tel"
                      value={otpPhone}
                      onChange={(e) => setOtpPhone(e.target.value)}
                      placeholder={L.phonePh}
                      className="w-full min-h-[44px] pl-10 pr-3 py-2.5 rounded-xl border border-slate-300 text-base outline-none focus:ring-2 focus:ring-blue-700"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="otp-name" className="block text-sm font-bold text-slate-800 mb-1">{L.optName}</label>
                  <div className="relative flex items-center">
                    <User className="w-4 h-4 text-slate-500 absolute left-3 pointer-events-none" />
                    <input
                      id="otp-name"
                      type="text"
                      value={otpName}
                      onChange={(e) => setOtpName(e.target.value)}
                      placeholder={L.optNamePh}
                      className="w-full min-h-[44px] pl-10 pr-3 py-2.5 rounded-xl border border-slate-300 text-base outline-none focus:ring-2 focus:ring-blue-700"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[48px] py-2.5 bg-blue-800 hover:bg-blue-900 disabled:bg-slate-400 text-white font-bold text-base rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loading ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Phone className="w-5 h-5" />}
                  <span>{L.sendOtp}</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-3.5">
                {demoOtpHint && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-sm font-semibold">
                    {L.demoOtp} <span className="font-mono font-extrabold tracking-widest">{demoOtpHint}</span>
                  </div>
                )}
                <div>
                  <label htmlFor="otp-code" className="block text-sm font-bold text-slate-800 mb-1">
                    {L.enterOtpFor} {otpPhone}
                  </label>
                  <div className="relative flex items-center">
                    <KeyRound className="w-4 h-4 text-slate-500 absolute left-3 pointer-events-none" />
                    <input
                      id="otp-code"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder={L.otpPh}
                      className="w-full min-h-[44px] pl-10 pr-3 py-2.5 rounded-xl border border-slate-300 text-base font-mono font-bold tracking-widest outline-none focus:ring-2 focus:ring-blue-700"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[48px] py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-400 text-white font-bold text-base rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loading ? <RefreshCw className="w-5 h-5 animate-spin" /> : <LogIn className="w-5 h-5" />}
                  <span>{L.verifyOtpBtn}</span>
                </button>
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => { setOtpSent(false); setOtpCode(''); setDemoOtpHint(''); }}
                    className="min-h-[44px] px-2 text-sm text-slate-700 hover:underline font-semibold cursor-pointer"
                  >
                    {L.changeNum}
                  </button>
                  <button
                    type="button"
                    onClick={handleRequestOtp}
                    disabled={loading}
                    className="min-h-[44px] px-2 text-sm text-blue-800 hover:underline font-bold cursor-pointer"
                  >
                    {L.resendOtp}
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-3 pt-2 border-t border-slate-200">
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => { setIsSignup(true); setErrorMsg(''); }}
                  className="min-h-[44px] px-3 text-sm font-bold text-blue-800 hover:underline cursor-pointer"
                >
                  {t('signUp')}
                </button>
              </div>
              <button
                type="button"
                onClick={handleGuestContinue}
                disabled={loading}
                className="w-full min-h-[44px] py-2.5 px-3 bg-slate-100 hover:bg-slate-200 disabled:bg-slate-50 text-slate-900 border border-slate-300 rounded-xl text-sm font-bold transition cursor-pointer"
              >
                {t('continueGuest')}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <LogIn className="w-5 h-5 text-slate-700" />
                <span>{loginHeading}</span>
              </h2>
              {portalChoice === 'citizen' && (
                <button
                  type="button"
                  onClick={() => {
                    setCitizenAuthMode('otp');
                    setErrorMsg('');
                    setOtpSent(false);
                    setDemoOtpHint('');
                  }}
                  className="min-h-[44px] px-2 text-sm font-bold text-blue-800 hover:underline cursor-pointer"
                >
                  {t('phoneOtpSignIn')}
                </button>
              )}
            </div>

            <div>
              <label htmlFor="login-ident" className="block text-sm font-bold text-slate-800 mb-1">
                {identifierLabel}
              </label>
              <div className="relative flex items-center">
                <User className="w-4 h-4 text-slate-500 absolute left-3 pointer-events-none" />
                <input
                  id="login-ident"
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={identifierPlaceholder}
                  className="w-full min-h-[44px] pl-10 pr-3 py-2.5 rounded-xl border border-slate-300 text-base outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-pw" className="block text-sm font-bold text-slate-800 mb-1">{L.pwLabel}</label>
              <div className="relative flex items-center">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3 pointer-events-none" />
                <input
                  id="login-pw"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={L.pwPh}
                  className="w-full min-h-[44px] pl-10 pr-3 py-2.5 rounded-xl border border-slate-300 text-base outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] py-2.5 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white font-bold text-base rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? <RefreshCw className="w-5 h-5 animate-spin" /> : <LogIn className="w-5 h-5" />}
              <span>{t('signIn')}</span>
            </button>

            {portalChoice === 'citizen' ? (
              <div className="space-y-3 pt-2 border-t border-slate-200">
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => { setIsSignup(true); setErrorMsg(''); }}
                    className="min-h-[44px] px-3 text-sm font-bold text-blue-800 hover:underline cursor-pointer"
                  >
                    {t('signUp')}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleGuestContinue}
                  disabled={loading}
                  className="w-full min-h-[44px] py-2.5 px-3 bg-slate-100 hover:bg-slate-200 disabled:bg-slate-50 text-slate-900 border border-slate-300 rounded-xl text-sm font-bold transition cursor-pointer"
                >
                  {t('continueGuest')}
                </button>
              </div>
            ) : portalChoice === 'officer' ? (
              <p className="text-xs text-slate-600 text-center pt-2 border-t border-slate-200">
                {L.offNote}
              </p>
            ) : (
              <p className="text-xs text-slate-600 text-center pt-2 border-t border-slate-200">
                {L.otherNote}
              </p>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
