import React, { useState } from 'react';
import { User, ShieldCheck, Phone, MapPin, FileText, CheckCircle2, X, RefreshCw, AlertCircle, Clock } from 'lucide-react';

const SAMPLE_CITIZENS = [
  {
    name: 'Sunil Ramesh Deshmukh',
    rtsId: 'RTS-MH-2024-8841',
    phone: '9823012345',
    aadhaar: 'XXXX-XXXX-7142',
    taluka: 'Mukhed',
    district: 'Nanded',
    address: 'Plot No. 42, Main Bazar Galli, Mukhed, Nanded - 431715',
    filingsCount: 3
  },
  {
    name: 'Ramesh Kumar Patil',
    rtsId: 'RTS-MH-2024-1049',
    phone: '9823098765',
    aadhaar: 'XXXX-XXXX-3891',
    taluka: 'Nanded',
    district: 'Nanded',
    address: 'Station Road, Near Government Hospital, Nanded City - 431601',
    filingsCount: 4
  },
  {
    name: 'Vijay Balaji Deshmukh',
    rtsId: 'RTS-MH-2024-5520',
    phone: '9123456789',
    aadhaar: 'XXXX-XXXX-9904',
    taluka: 'Bhokar',
    district: 'Nanded',
    address: 'Ward 2, ST Depot Road, Bhokar Taluka, Nanded - 431801',
    filingsCount: 2
  },
  {
    name: 'Suresh Anandrao Patil',
    rtsId: 'RTS-MH-2024-3298',
    phone: '9876543210',
    aadhaar: 'XXXX-XXXX-6612',
    taluka: 'Degloor',
    district: 'Nanded',
    address: 'Shivaji Chowk, Degloor Taluka, Nanded - 431717',
    filingsCount: 1
  }
];

export default function CitizenAccountModal({ isOpen, onClose, currentCitizen, onSelectCitizen }) {
  if (!isOpen) return null;

  const activeCitizen = currentCitizen || SAMPLE_CITIZENS[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs">
      <div className="bg-white rounded-2xl border border-slate-300 shadow-2xl max-w-xl w-full overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Official Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-blue-800 text-white flex items-center justify-center font-bold">
              <User className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-extrabold text-white tracking-wide">
                  Citizen Profile & Account Dossier
                </h2>
                <span className="px-2 py-0.5 text-[10px] font-bold bg-emerald-700 text-white rounded-full">
                  RTS Verified
                </span>
              </div>
              <p className="text-[11px] text-slate-300">
                Maharashtra Right to Public Services Act (RTS), 2015
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            title="Close Profile"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-6 overflow-y-auto space-y-5">
          
          {/* Identity Card */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-300 relative">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                  Registered Citizen Name
                </span>
                <h3 className="text-lg font-extrabold text-slate-900">
                  {activeCitizen.name}
                </h3>
                <div className="flex items-center gap-2 mt-1 text-xs text-slate-600">
                  <span className="font-mono bg-white px-2 py-0.5 rounded border border-slate-300 font-bold text-blue-900">
                    ID: {activeCitizen.rtsId}
                  </span>
                  <span>·</span>
                  <span className="text-slate-700 font-semibold">{activeCitizen.taluka}, {activeCitizen.district}</span>
                </div>
              </div>
              <div className="text-right">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 px-2 py-1 rounded border border-emerald-200">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                  KYC Authenticated
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 mt-4 pt-3 border-t border-slate-200 text-xs">
              <div>
                <span className="text-slate-500 block text-[11px]">Primary Mobile:</span>
                <span className="font-bold text-slate-900 flex items-center gap-1">
                  <Phone className="w-3 h-3 text-slate-500" /> +91 {activeCitizen.phone}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[11px]">Masked UIDAI / Aadhaar:</span>
                <span className="font-mono font-bold text-slate-900">{activeCitizen.aadhaar}</span>
              </div>
              <div className="col-span-2">
                <span className="text-slate-500 block text-[11px]">Registered Address:</span>
                <span className="font-medium text-slate-800 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />
                  {activeCitizen.address}
                </span>
              </div>
            </div>
          </div>

          {/* Statutory Citizen Rights Under RTS Act */}
          <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-200">
            <h4 className="text-xs font-bold text-blue-950 uppercase tracking-wide flex items-center gap-1.5 mb-2.5">
              <ShieldCheck className="w-4 h-4 text-blue-800" />
              Statutory Entitlements (Maharashtra RTS Act 2015)
            </h4>
            <ul className="space-y-1.5 text-xs text-slate-700">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 flex-shrink-0 mt-0.5" />
                <span><strong>Mandatory Redressal SLA:</strong> All civic grievances must be resolved within statutory timelines (3 to 7 working days).</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 flex-shrink-0 mt-0.5" />
                <span><strong>Appellate Recourse:</strong> Disputed or delayed resolutions are automatically escalated to First Appellate Authority (Sub-Divisional Officer).</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 flex-shrink-0 mt-0.5" />
                <span><strong>Penalty Provisions:</strong> Defaulting departmental officers are subject to daily statutory fine deductions under Section 10.</span>
              </li>
            </ul>
          </div>

          {/* Quick Persona Switcher for Testing */}
          <div>
            <span className="text-xs font-bold text-slate-800 uppercase tracking-wide block mb-2">
              Select or Switch Citizen Persona:
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {SAMPLE_CITIZENS.map(cit => (
                <button
                  key={cit.rtsId}
                  type="button"
                  onClick={() => onSelectCitizen && onSelectCitizen(cit)}
                  className={`p-2.5 rounded-lg border text-left transition cursor-pointer flex flex-col justify-between ${
                    cit.rtsId === activeCitizen.rtsId
                      ? 'bg-blue-800 text-white border-blue-900 shadow-sm'
                      : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div className="font-bold text-xs">{cit.name}</div>
                  <div className={`text-[11px] mt-0.5 ${cit.rtsId === activeCitizen.rtsId ? 'text-blue-100' : 'text-slate-500'}`}>
                    {cit.taluka} · ID: {cit.rtsId}
                  </div>
                </button>
              ))}
            </div>
          </div>

        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3.5 bg-slate-100 border-t border-slate-200 flex items-center justify-between">
          <span className="text-[11px] text-slate-600 font-semibold">
            Identity Session: Citizen Portal (Public Access)
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold transition cursor-pointer"
          >
            Close Account
          </button>
        </div>

      </div>
    </div>
  );
}
