import React from 'react';
import { Landmark, User, Users, Phone, ShieldCheck, Clock } from 'lucide-react';

export default function Navbar({ activeTab, setActiveTab, liveCount = 0 }) {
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
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <div className="w-13 h-13 rounded-2xl bg-slate-900 border-2 border-slate-800 flex items-center justify-center text-amber-400 shadow-sm flex-shrink-0">
            <Landmark className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center space-x-2.5">
              <span className="font-extrabold text-xl text-slate-900 tracking-tight leading-tight">
                Public Grievance Redressal Portal
              </span>
              <span className="px-2.5 py-0.5 text-[10px] font-bold bg-blue-50 text-blue-900 rounded-full border border-blue-200 uppercase tracking-wider hidden sm:inline-block">
                Official Portal
              </span>
            </div>
            <p className="text-xs text-slate-600 font-semibold mt-0.5">
              District Collectorate & Administration · नागरी तक्रार निवारण कक्ष
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="flex items-center space-x-2.5">
          <button
            onClick={() => setActiveTab('citizen')}
            className={`flex items-center space-x-2 px-4.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'citizen'
                ? 'bg-blue-800 text-white shadow-sm ring-2 ring-blue-200'
                : 'text-slate-700 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <User className="w-4 h-4" />
            <span>Citizen Submission</span>
          </button>

          <button
            onClick={() => setActiveTab('officer')}
            className={`flex items-center space-x-2 px-4.5 py-2.5 rounded-xl text-xs font-bold transition-all relative cursor-pointer ${
              activeTab === 'officer'
                ? 'bg-slate-900 text-white shadow-sm ring-2 ring-slate-300'
                : 'text-slate-700 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Officer Dashboard</span>
            {liveCount > 0 && (
              <span className="ml-1 px-2 py-0.5 text-[10px] bg-blue-600 text-white rounded-full font-extrabold">
                {liveCount}
              </span>
            )}
          </button>
        </nav>
      </div>
    </header>
  );
}
