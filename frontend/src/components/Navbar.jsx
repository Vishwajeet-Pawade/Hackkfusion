import React, { useState } from 'react';
import { Landmark, User, Phone, ShieldCheck, LogOut, ChevronDown } from 'lucide-react';
import CitizenAccountModal from './CitizenAccountModal';
import OfficerAccountModal from './OfficerAccountModal';

export default function Navbar({ currentUser, liveCount = 0, onLogout }) {
  const [showCitizenModal, setShowCitizenModal] = useState(false);
  const [showOfficerModal, setShowOfficerModal] = useState(false);

  const roleColors = {
    citizen: 'bg-blue-100 text-blue-900 border-blue-300',
    officer: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    admin: 'bg-amber-100 text-amber-900 border-amber-300',
    developer: 'bg-slate-800 text-emerald-300 border-slate-700',
  };

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-300 shadow-xs">
      {/* ── National Tricolor Stripe ── */}
      <div className="h-1.5 bg-gradient-to-r from-orange-500 via-white to-emerald-600" />

      {/* ── Top Official Government Utility Bar ── */}
      <div className="bg-slate-900 text-slate-300 text-xs px-4 sm:px-6 lg:px-8 py-1.5 border-b border-slate-800">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-1.5 text-[11px]">
          <div className="flex items-center space-x-2 font-semibold">
            <span className="text-white font-bold">महाराष्ट्र शासन</span>
            <span className="text-slate-500">|</span>
            <span className="text-slate-200">Government of Maharashtra</span>
            <span className="text-slate-500">|</span>
            <span className="text-slate-300">Public Grievance Redressal System</span>
          </div>
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-1.5 text-slate-200">
              <Phone className="w-3.5 h-3.5 text-emerald-400" />
              <span>Toll-Free Helpline: <strong className="text-white">1800-120-8040</strong></span>
            </div>
            <span className="text-slate-600 hidden sm:inline">|</span>
            <div className="hidden sm:flex items-center space-x-1 text-slate-300">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
              <span>RTS Maharashtra Act 2015</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Main Navigation Bar ── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
        <div className="flex items-center space-x-3 sm:space-x-4 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-slate-900 border-2 border-slate-800 flex items-center justify-center text-amber-400 shadow-sm flex-shrink-0">
            <Landmark className="w-6 h-6" />
          </div>
          <div className="truncate">
            <div className="flex items-center space-x-2">
              <span className="font-extrabold text-lg sm:text-xl text-slate-900 tracking-tight leading-tight truncate">
                Public Grievance Portal
              </span>
              <span className="px-2 py-0.5 text-[10px] font-bold bg-blue-50 text-blue-900 rounded-full border border-blue-200 uppercase tracking-wider hidden md:inline-block">
                District Nanded
              </span>
            </div>
            <p className="text-xs text-slate-600 font-semibold mt-0.5 truncate">
              Collectorate of Nanded · नागरी तक्रार निवारण कक्ष
            </p>
          </div>
        </div>

        {/* User Session & Role Status */}
        {currentUser && (
          <div className="flex items-center space-x-3">
            <button
              type="button"
              onClick={() => {
                if (currentUser.role === 'citizen') setShowCitizenModal(true);
                else if (currentUser.role === 'officer') setShowOfficerModal(true);
              }}
              className="hidden sm:flex items-center space-x-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl px-3 py-1.5 transition cursor-pointer"
              title="View Account Dossier"
            >
              <User className="w-4 h-4 text-slate-600" />
              <span className="text-xs font-bold text-slate-900">{currentUser.name}</span>
              <span className={`px-2 py-0.5 text-[10px] font-extrabold rounded-full border uppercase ${roleColors[currentUser.role] || roleColors.citizen}`}>
                {currentUser.role}
              </span>
              {liveCount > 0 && (
                <span className="px-2 py-0.5 text-[10px] bg-blue-600 text-white rounded-full font-extrabold">
                  {liveCount}
                </span>
              )}
              {(currentUser.role === 'citizen' || currentUser.role === 'officer') && (
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              )}
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        )}
      </div>

      {/* Account Modals (strictly tied to authenticated currentUser) */}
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
