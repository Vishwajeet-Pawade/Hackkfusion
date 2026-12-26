import React, { useState } from 'react';
import { Landmark, User, ShieldCheck, LogOut, ChevronDown, Globe, Sun, Moon } from 'lucide-react';
import CitizenAccountModal from './CitizenAccountModal';
import OfficerAccountModal from './OfficerAccountModal';
import { useUi } from '../context/UiContext';

export default function Navbar({ currentUser, liveCount = 0, onLogout }) {
  const [showCitizenModal, setShowCitizenModal] = useState(false);
  const [showOfficerModal, setShowOfficerModal] = useState(false);
  const { lang, setLang, theme, toggleTheme, t } = useUi();

  const roleColors = {
    citizen: 'bg-blue-100 text-blue-900 border-blue-300',
    guest: 'bg-slate-100 text-slate-800 border-slate-300',
    officer: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    field_worker: 'bg-teal-100 text-teal-900 border-teal-300',
    supervisor: 'bg-indigo-100 text-indigo-900 border-indigo-300',
    admin: 'bg-amber-100 text-amber-900 border-amber-300',
    developer: 'bg-slate-800 text-emerald-300 border-slate-700',
  };

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-300 shadow-xs">
      {/* Demo Notice Accent */}
      <div className="h-1 bg-gradient-to-r from-amber-500 via-blue-700 to-emerald-600" />

      {/* Compact Top Utility Strip */}
      <div className="bg-slate-900 text-slate-200 px-3 sm:px-6 lg:px-8 py-1.5 border-b border-slate-800">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 font-semibold min-w-0">
            <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 font-extrabold text-xs uppercase tracking-wide whitespace-nowrap">
              DEMO
            </span>
            <span className="text-slate-200 truncate">{t('demoStrip')}</span>
          </div>
          <div className="hidden sm:flex items-center gap-1.5 text-slate-300">
            <ShieldCheck className="w-4 h-4 text-blue-400" />
            <span>Nanded District Prototype</span>
          </div>
        </div>
      </div>

      {/* Main Navigation Bar */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-amber-400 flex-shrink-0">
            <Landmark className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-base sm:text-xl text-slate-900 tracking-tight leading-snug">
                {t('brandTitle')}
              </span>
              <span className="px-2 py-0.5 text-xs font-bold bg-blue-50 text-blue-900 rounded-full border border-blue-200 hidden lg:inline-block">
                Nanded
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 font-medium leading-snug">
              {t('brandSub')}
            </p>
          </div>
        </div>

        {/* Language Switcher + Account / Sign Out */}
        <div className="flex flex-wrap items-center gap-2 ml-auto">
          <div
            role="group"
            aria-label="Interface language"
            className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-300"
          >
            <Globe className="w-4 h-4 text-slate-600 ml-2 mr-1 hidden sm:block" aria-hidden="true" />
            {[
              ['mr', 'मराठी', 'Marathi'],
              ['hi', 'हिंदी', 'Hindi'],
              ['en', 'EN', 'English'],
            ].map(([code, label, full]) => (
              <button
                key={code}
                type="button"
                aria-label={`Switch interface language to ${full}`}
                aria-pressed={lang === code}
                onClick={() => setLang(code)}
                className={`min-h-[44px] min-w-[44px] px-2.5 rounded-lg text-xs sm:text-sm font-bold transition cursor-pointer ${
                  lang === code
                    ? 'bg-blue-800 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-pressed={theme === 'dark'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center gap-1.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 text-xs sm:text-sm font-bold transition cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
            <span className="hidden sm:inline">{theme === 'dark' ? t('lightMode') : t('darkMode')}</span>
          </button>

          {currentUser && (
            <div className="flex items-center gap-2">
              {(currentUser.role === 'citizen' || currentUser.role === 'officer') && (
                <button
                  type="button"
                  aria-label="View account profile"
                  onClick={() => {
                    if (currentUser.role === 'citizen') setShowCitizenModal(true);
                    else if (currentUser.role === 'officer') setShowOfficerModal(true);
                  }}
                  className="min-h-[44px] flex items-center gap-2 bg-slate-50 hover:bg-slate-100 border border-slate-300 rounded-xl px-3 py-2 transition cursor-pointer"
                >
                  <User className="w-4 h-4 text-slate-700" />
                  <span className="hidden md:inline text-sm font-bold text-slate-900 max-w-[140px] truncate">
                    {currentUser.name}
                  </span>
                  <span className={`px-2 py-0.5 text-xs font-bold rounded-full border uppercase ${roleColors[currentUser.role] || roleColors.citizen}`}>
                    {currentUser.role}
                  </span>
                  {liveCount > 0 && (
                    <span className="px-2 py-0.5 text-xs bg-blue-700 text-white rounded-full font-bold">
                      {liveCount}
                    </span>
                  )}
                  <ChevronDown className="w-4 h-4 text-slate-500 hidden sm:block" />
                </button>
              )}

              <button
                type="button"
                aria-label={t('signOut')}
                onClick={onLogout}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-slate-900 hover:bg-slate-800 text-white transition cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-4 h-4 flex-shrink-0" />
                <span className="hidden sm:inline">{t('signOut')}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Account Modals */}
      {currentUser?.role === 'citizen' && (
        <CitizenAccountModal
          isOpen={showCitizenModal}
          onClose={() => setShowCitizenModal(false)}
          currentUser={currentUser}
        />
      )}

      {currentUser?.role === 'officer' && (
        <OfficerAccountModal
          isOpen={showOfficerModal}
          onClose={() => setShowOfficerModal(false)}
          currentUser={currentUser}
        />
      )}
    </header>
  );
}
