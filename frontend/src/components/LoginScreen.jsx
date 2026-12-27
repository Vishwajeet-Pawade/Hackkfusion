import React, { useState, useEffect } from 'react';
import {
  Landmark, User, Shield, Lock, Phone, KeyRound,
  LogIn, UserPlus, AlertCircle, RefreshCw, Settings, Eye, EyeOff
} from 'lucide-react';
import { loginUser, signupCitizen, guestLogin, requestCitizenOtp, verifyCitizenOtp } from '../api';
import { useUi } from '../context/UiContext';

export default function LoginScreen({ onAuthenticated, initialPortal = 'citizen', onPortalChange }) {
  const { t, notify } = useUi();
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
  const [showPassword, setShowPassword] = useState(false);
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [showOtp, setShowOtp] = useState(true);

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

  const identifierLabel = portalChoice === 'citizen' ? 'Phone Number / Username' : 'Username';
  const identifierPlaceholder = portalChoice === 'citizen' ? 'Enter 10-digit phone or username' : 'Enter username';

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
              <span>Create Citizen Account</span>
            </div>

            <div>
              <label htmlFor="signup-name" className="block text-sm font-bold text-slate-800 mb-1">Full Name</label>
              <div className="relative flex items-center">
                <User className="w-4 h-4 text-slate-500 absolute left-3 pointer-events-none" />
                <input
                  id="signup-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter full name"
                  className="w-full min-h-[44px] pl-10 pr-3 py-2.5 rounded-xl border border-slate-300 text-base outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>
            </div>

            <div>
              <label htmlFor="signup-phone" className="block text-sm font-bold text-slate-800 mb-1">Phone Number</label>
              <div className="relative flex items-center">
                <Phone className="w-4 h-4 text-slate-500 absolute left-3 pointer-events-none" />
                <input
                  id="signup-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full min-h-[44px] pl-10 pr-3 py-2.5 rounded-xl border border-slate-300 text-base outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>
            </div>

            <div>
              <label htmlFor="signup-pw" className="block text-sm font-bold text-slate-800 mb-1">Password (min 6 chars)</label>
              <div className="relative flex items-center">
                <KeyRound className="w-4 h-4 text-slate-500 absolute left-3 pointer-events-none" />
                <input
                  id="signup-pw"
                  type={showSignupPassword ? 'text' : 'password'}
                  value={signupPassword}
                  onChange={(e) => setSignupPassword(e.target.value)}
                  placeholder="Create password"
                  className="w-full min-h-[44px] pl-10 pr-11 py-2.5 rounded-sm border border-slate-300 text-base outline-none focus:ring-2 focus:ring-[#0A3A40]"
                />
                <button
                  type="button"
                  onClick={() => setShowSignupPassword((v) => !v)}
                  aria-label={showSignupPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 p-1 text-slate-600 hover:text-[#05333A] cursor-pointer"
                >
                  {showSignupPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] py-2.5 bg-blue-800 hover:bg-blue-900 disabled:bg-slate-400 text-white font-bold text-base rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? <RefreshCw className="w-5 h-5 animate-spin" /> : <UserPlus className="w-5 h-5" />}
              <span>Register &amp; Sign In</span>
            </button>

            <div className="text-center pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => { setIsSignup(false); setErrorMsg(''); }}
                className="min-h-[44px] px-3 text-sm font-bold text-blue-800 hover:underline cursor-pointer"
              >
                Already registered? Back to Login
              </button>
            </div>
          </form>
        ) : portalChoice === 'citizen' && citizenAuthMode === 'otp' ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Phone className="w-5 h-5 text-blue-700" />
                <span>Phone + OTP Sign In</span>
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
                Use Password
              </button>
            </div>

            {!otpSent ? (
              <form onSubmit={handleRequestOtp} className="space-y-3.5">
                <div>
                  <label htmlFor="otp-phone" className="block text-sm font-bold text-slate-800 mb-1">Phone Number</label>
                  <div className="relative flex items-center">
                    <Phone className="w-4 h-4 text-slate-500 absolute left-3 pointer-events-none" />
                    <input
                      id="otp-phone"
                      type="tel"
                      value={otpPhone}
                      onChange={(e) => setOtpPhone(e.target.value)}
                      placeholder="10-digit mobile number"
                      className="w-full min-h-[44px] pl-10 pr-3 py-2.5 rounded-xl border border-slate-300 text-base outline-none focus:ring-2 focus:ring-blue-700"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="otp-name" className="block text-sm font-bold text-slate-800 mb-1">Full Name (optional for new citizens)</label>
                  <div className="relative flex items-center">
                    <User className="w-4 h-4 text-slate-500 absolute left-3 pointer-events-none" />
                    <input
                      id="otp-name"
                      type="text"
                      value={otpName}
                      onChange={(e) => setOtpName(e.target.value)}
                      placeholder="Your name if first time"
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
                  <span>Send 6-Digit OTP</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-3.5">
                {demoOtpHint && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-sm font-semibold">
                    Demo OTP for testing: <span className="font-mono font-extrabold tracking-widest">{demoOtpHint}</span>
                  </div>
                )}
                <div>
                  <label htmlFor="otp-code" className="block text-sm font-bold text-slate-800 mb-1">
                    Enter 6-Digit OTP sent to {otpPhone}
                  </label>
                  <div className="relative flex items-center">
                    <KeyRound className="w-4 h-4 text-slate-500 absolute left-3 pointer-events-none" />
                    <input
                      id="otp-code"
                      type={showOtp ? 'text' : 'password'}
                      inputMode="numeric"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="6-digit OTP"
                      className="w-full min-h-[44px] pl-10 pr-11 py-2.5 rounded-sm border border-slate-300 text-base font-mono font-bold tracking-widest outline-none focus:ring-2 focus:ring-[#0A3A40]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowOtp((v) => !v)}
                      aria-label={showOtp ? 'Hide OTP' : 'Show OTP'}
                      className="absolute right-2.5 p-1 text-slate-600 hover:text-[#05333A] cursor-pointer"
                    >
                      {showOtp ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[48px] py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-400 text-white font-bold text-base rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loading ? <RefreshCw className="w-5 h-5 animate-spin" /> : <LogIn className="w-5 h-5" />}
                  <span>Verify OTP &amp; Sign In</span>
                </button>
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => { setOtpSent(false); setOtpCode(''); setDemoOtpHint(''); }}
                    className="min-h-[44px] px-2 text-sm text-slate-700 hover:underline font-semibold cursor-pointer"
                  >
                    Change Number
                  </button>
                  <button
                    type="button"
                    onClick={handleRequestOtp}
                    disabled={loading}
                    className="min-h-[44px] px-2 text-sm text-blue-800 hover:underline font-bold cursor-pointer"
                  >
                    Resend OTP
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
              <label htmlFor="login-pw" className="block text-sm font-bold text-slate-800 mb-1">Password</label>
              <div className="relative flex items-center">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3 pointer-events-none" />
                <input
                  id="login-pw"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full min-h-[44px] pl-10 pr-11 py-2.5 rounded-sm border border-slate-300 text-base outline-none focus:ring-2 focus:ring-[#0A3A40]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 p-1 text-slate-600 hover:text-[#05333A] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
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
                For officer, supervisor, and field worker accounts. Provisioned by District Administration.
              </p>
            ) : (
              <p className="text-xs text-slate-600 text-center pt-2 border-t border-slate-200">
                For admin and developer accounts. Enter your username and password to continue.
              </p>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
