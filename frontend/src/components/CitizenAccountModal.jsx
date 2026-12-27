import React from 'react';
import { User, ShieldCheck, Phone, MapPin, CheckCircle2, X } from 'lucide-react';

export default function CitizenAccountModal({ isOpen, onClose, currentUser }) {
  if (!isOpen || !currentUser) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white rounded-sm border border-slate-200 shadow-2xl max-w-xl w-full overflow-hidden flex flex-col max-h-[92vh]">

        {/* Official Header */}
        <div className="px-6 py-4 bg-[#05333A] text-white flex items-center justify-between border-b border-[#0A3A40]">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-sm bg-[#0A3A40] border border-white/20 text-white flex items-center justify-center font-bold">
              <User className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2
                  className="text-base font-bold text-white tracking-wide"
                  style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
                >
                  Citizen Profile & Account Dossier
                </h2>
                <span className="px-2 py-0.5 text-[10px] font-bold bg-white/15 border border-white/25 text-white rounded-sm">
                  Authenticated
                </span>
              </div>
              <p className="text-[11px] text-white/80 font-medium">
                Nanded District Grievance Portal
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-sm text-white/80 hover:text-white hover:bg-white/10 transition cursor-pointer"
            title="Close Profile"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-6 overflow-y-auto space-y-5">

          {/* Identity Card (derived strictly from authenticated user) */}
          <div className="p-4 rounded-sm bg-[#F4F7F7] border border-slate-200 relative">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                  Registered Citizen Name
                </span>
                <h3
                  className="text-lg font-bold text-[#05333A]"
                  style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
                >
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
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#05333A] bg-white px-2 py-1 rounded-sm border border-slate-200">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#0A3A40]" />
                  Session Active
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 mt-4 pt-3 border-t border-slate-200 text-xs">
              <div>
                <span className="text-slate-500 block text-[11px]">Primary Mobile:</span>
                <span className="font-bold text-slate-900 flex items-center gap-1">
                  <Phone className="w-3 h-3 text-slate-500" /> {currentUser.phone || 'Not provided'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[11px]">Account Role:</span>
                <span className="font-mono font-bold text-slate-900 uppercase">{currentUser.role}</span>
              </div>
              <div className="col-span-2">
                <span className="text-slate-500 block text-[11px]">Portal Scope:</span>
                <span className="font-medium text-slate-800 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />
                  Authenticated Citizen Grievance Filing & Tracking
                </span>
              </div>
            </div>
          </div>

          {/* Demo Rights & Workflow Summary */}
          <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-200">
            <h4 className="text-xs font-bold text-blue-950 uppercase tracking-wide flex items-center gap-1.5 mb-2.5">
              <ShieldCheck className="w-4 h-4 text-blue-800" />
              Demo Portal Workflow & SLA Notice
            </h4>
            <ul className="space-y-1.5 text-xs text-slate-700">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 flex-shrink-0 mt-0.5" />
                <span><strong>Target SLA Window (Demo):</strong> Civic grievances are tracked against prototype category targets (3 to 7 days).</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 flex-shrink-0 mt-0.5" />
                <span><strong>Citizen Confirmation & Dispute:</strong> Proposed resolutions require citizen confirmation or reopen with priority stars.</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3.5 bg-slate-100 border-t border-slate-200 flex items-center justify-between">
          <span className="text-[11px] text-slate-600 font-semibold">
            Authenticated via /api/auth/me
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold transition cursor-pointer"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
}
