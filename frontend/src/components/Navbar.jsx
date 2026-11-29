import React, { useState } from 'react';
import { Landmark, User, Users, Phone, ShieldCheck, Zap, UserCheck, ChevronDown } from 'lucide-react';
import CitizenAccountModal from './CitizenAccountModal';
import OfficerAccountModal from './OfficerAccountModal';

export default function Navbar({ 
  activeTab, 
  setActiveTab, 
  liveCount = 0,
  currentCitizen,
  onSelectCitizen 
}) {
  const [showCitizenModal, setShowCitizenModal] = useState(false);
  const [showOfficerModal, setShowOfficerModal] = useState(false);

  const citizen = currentCitizen || {
    name: 'Sunil Ramesh Deshmukh',
    rtsId: 'RTS-MH-2024-8841',
    phone: '9823012345',
    taluka: 'Mukhed',
    district: 'Nanded'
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

        {/* Right Section: Tabs + Active Account Badge */}
        <div className="flex items-center space-x-3">
          {/* Navigation Tabs */}
          <nav className="flex items-center space-x-1.5 sm:space-x-2">
            <button
              onClick={() => setActiveTab('citizen')}
              className={`flex items-center space-x-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'citizen'
                  ? 'bg-blue-800 text-white shadow-sm ring-2 ring-blue-200'
                  : 'text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <User className="w-4 h-4" />
              <span className="hidden sm:inline">Citizen Submission</span>
              <span className="sm:hidden">Citizen</span>
            </button>

            <button
              onClick={() => setActiveTab('officer')}
              className={`flex items-center space-x-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all relative cursor-pointer ${
                activeTab === 'officer'
                  ? 'bg-slate-900 text-white shadow-sm ring-2 ring-slate-300'
                  : 'text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <Users className="w-4 h-4" />
              <span className="hidden sm:inline">Officer Dashboard</span>
              <span className="sm:hidden">Officer</span>
              {liveCount > 0 && (
                <span className="ml-1 px-1.5 py-0.2 text-[10px] bg-blue-600 text-white rounded-full font-extrabold">
                  {liveCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('actions')}
              className={`flex items-center space-x-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'actions'
                  ? 'bg-emerald-700 text-white shadow-sm ring-2 ring-emerald-200'
                  : 'text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <Zap className="w-4 h-4 text-amber-400" />
              <span className="hidden sm:inline">Action Center</span>
              <span className="sm:hidden">Actions</span>
            </button>
          </nav>

          <div className="h-8 w-px bg-slate-300 hidden sm:block" />

          {/* Account Profile Badge Button */}
          {activeTab === 'citizen' ? (
            <button
              type="button"
              onClick={() => setShowCitizenModal(true)}
              className="flex items-center space-x-2 pl-2 pr-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-slate-800 transition cursor-pointer shadow-2xs group"
              title="Click to view Citizen Account Profile"
            >
              <div className="w-7 h-7 rounded-lg bg-blue-800 text-white flex items-center justify-center text-xs font-bold flex-shrink-0">
                SD
              </div>
              <div className="text-left hidden lg:block">
                <div className="text-[11px] font-extrabold text-slate-900 leading-tight group-hover:text-blue-900">
                  {citizen.name.split(' ')[0]} {citizen.name.split(' ')[1] || ''}
                </div>
                <div className="text-[10px] text-slate-500 font-semibold leading-tight">
                  Citizen Account · {citizen.taluka}
                </div>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-800 hidden sm:inline" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowOfficerModal(true)}
              className="flex items-center space-x-2 pl-2 pr-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 hover:border-slate-400 text-slate-800 transition cursor-pointer shadow-2xs group"
              title="Click to view Officer Administrative Dossier"
            >
              <div className="w-7 h-7 rounded-lg bg-slate-900 text-amber-400 flex items-center justify-center text-xs font-bold flex-shrink-0">
                PK
              </div>
              <div className="text-left hidden lg:block">
                <div className="text-[11px] font-extrabold text-slate-900 leading-tight">
                  Dr. Pravin Kumar, IAS
                </div>
                <div className="text-[10px] text-slate-500 font-semibold leading-tight">
                  District Collector · Nanded
                </div>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-900 hidden sm:inline" />
            </button>
          )}
        </div>
      </div>

      {/* Account Modals */}
      <CitizenAccountModal 
        isOpen={showCitizenModal} 
        onClose={() => setShowCitizenModal(false)}
        currentCitizen={citizen}
        onSelectCitizen={(c) => {
          if (onSelectCitizen) onSelectCitizen(c);
          setShowCitizenModal(false);
        }}
      />

      <OfficerAccountModal
        isOpen={showOfficerModal}
        onClose={() => setShowOfficerModal(false)}
      />
    </header>
  );
}
