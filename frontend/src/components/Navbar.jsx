import React from 'react';
import { ShieldCheck, User, Users, Activity, FileText } from 'lucide-react';

export default function Navbar({ activeTab, setActiveTab, liveCount = 0 }) {
  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-lg bg-emerald-600 flex items-center justify-center text-white shadow-md">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-bold text-lg text-slate-900 tracking-tight">District Grievance AI</span>
              <span className="px-2 py-0.5 text-xs font-semibold bg-emerald-100 text-emerald-800 rounded-full">
                HackFusion 4.0
              </span>
            </div>
            <p className="text-xs text-slate-500">Autonomous Grievance Ingestion & Human-in-the-Loop Governance</p>
          </div>
        </div>

        <nav className="flex items-center space-x-2">
          <button
            onClick={() => setActiveTab('citizen')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === 'citizen'
                ? 'bg-emerald-600 text-white shadow'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <User className="w-4 h-4" />
            <span>Citizen Portal</span>
          </button>

          <button
            onClick={() => setActiveTab('officer')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-medium transition-all relative ${
              activeTab === 'officer'
                ? 'bg-emerald-600 text-white shadow'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Officer Dashboard</span>
            {liveCount > 0 && (
              <span className="ml-1 px-1.5 py-0.5 text-xs bg-amber-500 text-white rounded-full font-bold">
                {liveCount}
              </span>
            )}
          </button>
        </nav>
      </div>
    </header>
  );
}
