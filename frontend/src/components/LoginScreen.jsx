import React, { useState } from 'react';
import {
  Landmark, User, Shield, Lock, Phone, KeyRound,
  LogIn, UserPlus, AlertCircle, RefreshCw, Settings
} from 'lucide-react';
import { loginUser, signupCitizen, guestLogin, requestCitizenOtp, verifyCitizenOtp } from '../api';

export default function LoginScreen({ onAuthenticated }) {
  // Three portal choices: Citizen, Officer, Other (Admin / Developer).
  const [portalChoice, setPortalChoice] = useState('citizen'); // 'citizen' | 'officer' | 'other'
  const [isSignup, setIsSignup] = useState(false);
  const [citizenAuthMode, setCitizenAuthMode] = useState('password'); // 'password' | 'otp'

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
  };

  const handleRequestOtp = async (e) => {
    if (e) e.preventDefault();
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
    } catch (err) {
      setErrorMsg(err.message || 'Unable to send OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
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
      if (onAuthenticated) onAuthenticated(res.user);
    } catch (err) {
      setErrorMsg(err.message || 'OTP verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!identifier.trim() || !password) {
      setErrorMsg('Please enter your credentials.');
      return;
    }
    setLoading(true);
    try {
      const res = await loginUser({
        identifier: identifier.trim(),
        password,
        login_type: portalChoice,
      });
      if (onAuthenticated) onAuthenticated(res.user);
    } catch (err) {
      setErrorMsg(err.message || 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!name.trim() || !phone.trim() || !signupPassword) {
      setErrorMsg('Please fill in name, phone number, and password.');
      return;
    }
    setLoading(true);
    try {
      const res = await signupCitizen({
        name: name.trim(),
        phone: phone.trim(),
        password: signupPassword,
      });
      if (onAuthenticated) onAuthenticated(res.user);
    } catch (err) {
      setErrorMsg(err.message || 'Citizen sign-up failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleGuestContinue = async () => {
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
      ? 'Citizen Sign In'
      : portalChoice === 'officer'
      ? 'Officer Sign In'
      : 'Other Sign In';

  const identifierLabel =
    portalChoice === 'citizen' ? 'Username / Phone' : 'Username';

  const identifierPlaceholder =
    portalChoice === 'citizen' ? 'Enter phone number or username' : 'Enter username';

  return (
    <div className="max-w-md mx-auto my-8 bg-white rounded-2xl border border-slate-300 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="bg-slate-900 p-6 text-white border-b border-slate-800">
        <div className="flex items-center space-x-3">
          <div className="w-11 h-11 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-amber-400">
            <Landmark className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold tracking-tight">District Grievance Portal</h2>
            <p className="text-xs text-slate-300">Role-Based Access Authentication</p>
          </div>
        </div>

        {/* Citizen / Officer / Other Selector */}
        <div className="grid grid-cols-3 gap-1.5 mt-5 bg-slate-800 p-1 rounded-xl border border-slate-700">
          <button
            type="button"
            onClick={() => handlePortalSwitch('citizen')}
            className={`py-2 px-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
              portalChoice === 'citizen'
                ? 'bg-blue-700 text-white shadow-xs'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>Citizen</span>
          </button>
          <button
            type="button"
            onClick={() => handlePortalSwitch('officer')}
            className={`py-2 px-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
              portalChoice === 'officer'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Officer</span>
          </button>
          <button
            type="button"
            onClick={() => handlePortalSwitch('other')}
            className={`py-2 px-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
              portalChoice === 'other'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Other</span>
          </button>
        </div>
      </div>

      <div className="p-6 space-y-5">
        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs font-semibold flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-700 flex-shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {isSignup && portalChoice === 'citizen' ? (
          <form onSubmit={handleSignupSubmit} className="space-y-4">
            <div className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-blue-700" />
              <span>Create Citizen Account</span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
              <div className="relative flex items-center">
                <User className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter full name"
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Phone Number</label>
              <div className="relative flex items-center">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Enter phone number"
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Password (min 6 chars)</label>
              <div className="relative flex items-center">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                <input
                  type="password"
                  value={signupPassword}
                  onChange={(e) => setSignupPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-blue-800 hover:bg-blue-900 disabled:bg-slate-300 text-white font-bold text-sm rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
              <span>Register & Sign In</span>
            </button>

            <div className="text-center pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => { setIsSignup(false); setErrorMsg(''); }}
                className="text-xs font-bold text-blue-800 hover:underline cursor-pointer"
              >
                Already registered? Back to Citizen Login
              </button>
            </div>
          </form>
        ) : portalChoice === 'citizen' && citizenAuthMode === 'otp' ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Phone className="w-4 h-4 text-blue-700" />
                <span>Citizen Phone + OTP Sign In</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCitizenAuthMode('password');
                  setErrorMsg('');
                  setOtpSent(false);
                  setDemoOtpHint('');
                }}
                className="text-xs font-bold text-blue-800 hover:underline cursor-pointer"
              >
                Use Password
              </button>
            </div>

            {!otpSent ? (
              <form onSubmit={handleRequestOtp} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Phone Number</label>
                  <div className="relative flex items-center">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                    <input
                      type="text"
                      value={otpPhone}
                      onChange={(e) => setOtpPhone(e.target.value)}
                      placeholder="10-digit mobile number"
                      className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Full Name (optional for new citizens)</label>
                  <div className="relative flex items-center">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                    <input
                      type="text"
                      value={otpName}
                      onChange={(e) => setOtpName(e.target.value)}
                      placeholder="Enter name if first-time sign in"
                      className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 bg-blue-800 hover:bg-blue-900 disabled:bg-slate-300 text-white font-bold text-sm rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Phone className="w-4 h-4" />}
                  <span>Send 6-Digit OTP</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-3">
                {demoOtpHint && (
                  <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-950 text-xs font-semibold">
                    Demo OTP for testing: <span className="font-mono font-extrabold tracking-widest">{demoOtpHint}</span>
                  </div>
                )}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Enter 6-Digit OTP sent to {otpPhone}
                  </label>
                  <div className="relative flex items-center">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                    <input
                      type="text"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="6-digit OTP"
                      className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 text-sm font-mono font-bold tracking-widest outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 text-white font-bold text-sm rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
                  <span>Verify OTP &amp; Sign In</span>
                </button>
                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    onClick={() => { setOtpSent(false); setOtpCode(''); setDemoOtpHint(''); }}
                    className="text-slate-600 hover:underline font-semibold cursor-pointer"
                  >
                    Change Number
                  </button>
                  <button
                    type="button"
                    onClick={handleRequestOtp}
                    disabled={loading}
                    className="text-blue-800 hover:underline font-bold cursor-pointer"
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
                  className="text-xs font-bold text-blue-800 hover:underline cursor-pointer"
                >
                  New citizen? Sign up
                </button>
              </div>
              <button
                type="button"
                onClick={handleGuestContinue}
                disabled={loading}
                className="w-full py-2 px-3 bg-slate-100 hover:bg-slate-200 disabled:bg-slate-50 text-slate-800 border border-slate-300 rounded-xl text-xs font-bold transition cursor-pointer"
              >
                Continue as Guest (Read-Only: Feed, FAQ &amp; Track Ticket)
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <LogIn className="w-4 h-4 text-slate-700" />
                <span>{loginHeading}</span>
              </div>
              {portalChoice === 'citizen' && (
                <button
                  type="button"
                  onClick={() => {
                    setCitizenAuthMode('otp');
                    setErrorMsg('');
                    setOtpSent(false);
                    setDemoOtpHint('');
                  }}
                  className="text-xs font-bold text-blue-800 hover:underline cursor-pointer"
                >
                  Sign in with Phone + OTP
                </button>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {identifierLabel}
              </label>
              <div className="relative flex items-center">
                <User className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                <input
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={identifierPlaceholder}
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Password</label>
              <div className="relative flex items-center">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white font-bold text-sm rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
              <span>Sign In</span>
            </button>

            {portalChoice === 'citizen' ? (
              <div className="space-y-3 pt-2 border-t border-slate-200">
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => { setIsSignup(true); setErrorMsg(''); }}
                    className="text-xs font-bold text-blue-800 hover:underline cursor-pointer"
                  >
                    New citizen? Sign up
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleGuestContinue}
                  disabled={loading}
                  className="w-full py-2 px-3 bg-slate-100 hover:bg-slate-200 disabled:bg-slate-50 text-slate-800 border border-slate-300 rounded-xl text-xs font-bold transition cursor-pointer"
                >
                  Continue as Guest (Read-Only: Feed, FAQ &amp; Track Ticket)
                </button>
              </div>
            ) : portalChoice === 'officer' ? (
              <p className="text-[11px] text-slate-500 text-center pt-2 border-t border-slate-200">
                Officer accounts are provisioned by District Administration.
              </p>
            ) : (
              <p className="text-[11px] text-slate-500 text-center pt-2 border-t border-slate-200">
                Enter your username and password to continue.
              </p>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
