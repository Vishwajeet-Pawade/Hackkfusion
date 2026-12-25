import React from 'react';
import { Landmark, ShieldCheck, Phone, MapPin, Building2, CheckCircle2, X, Award, FileCheck2 } from 'lucide-react';

export default function OfficerAccountModal({ isOpen, onClose, currentUser }) {
  if (!isOpen || !currentUser) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-xl w-full overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-white border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-900 text-amber-400 flex items-center justify-center">
              <Landmark className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-slate-900">Officer Account Dossier</h2>
                <span className="px-2 py-0.5 text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 rounded-md">
                  Tier-1 Apex
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Demo - not an official government service · Nanded District
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            title="Close Dossier"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-4">
          {/* Identity Card */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                  Authenticated Department Officer
                </span>
                <h3 className="text-lg font-bold text-slate-900 mt-0.5">{currentUser.name}</h3>
                <p className="text-xs font-semibold text-blue-800 mt-0.5">
                  Department: {currentUser.department_id || 'General'} · Role: {currentUser.role?.toUpperCase()}
                </p>
                <div className="flex items-center gap-2 mt-2 text-xs text-slate-600">
                  <span className="font-mono bg-white px-2 py-0.5 rounded border border-slate-200 font-semibold text-slate-800">
                    ID: {currentUser.user_id}
                  </span>
                  <span>·</span>
                  <span className="font-medium text-slate-700">@{currentUser.username}</span>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200">
                <ShieldCheck className="w-3.5 h-3.5" /> Verified Session
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 mt-4 pt-3 border-t border-slate-200 text-xs">
              <div>
                <span className="text-slate-500 block text-[11px]">Department Code</span>
                <span className="font-semibold text-slate-900 flex items-center gap-1 mt-0.5">
                  <Building2 className="w-3.5 h-3.5 text-slate-400" /> {currentUser.department_id || 'ALL'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[11px]">Contact</span>
                <span className="font-semibold text-slate-900 flex items-center gap-1 mt-0.5">
                  <Phone className="w-3.5 h-3.5 text-slate-400" /> {currentUser.phone || 'Official Account'}
                </span>
              </div>
              <div className="col-span-2">
                <span className="text-slate-500 block text-[11px]">Jurisdiction Scope</span>
                <span className="font-medium text-slate-800 flex items-center gap-1 mt-0.5">
                  <MapPin className="w-3.5 h-3.5 text-rose-500 flex-shrink-0" />
                  District Grievance Redressal Console · Nanded Division
                </span>
              </div>
            </div>
          </div>

          {/* Permissions */}
          <div className="p-4 rounded-xl bg-amber-50/50 border border-amber-200/80">
            <h4 className="text-xs font-bold text-amber-900 uppercase tracking-wide flex items-center gap-1.5 mb-2.5">
              <Award className="w-4 h-4 text-amber-700" />
              Officer Workflow Permissions
            </h4>
            <ul className="space-y-1.5 text-xs text-slate-700">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0 mt-0.5" />
                <span><strong>Departmental Triage:</strong> Review, assign, update lifecycle milestones, and propose resolutions for assigned cases.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0 mt-0.5" />
                <span><strong>Incident Cluster Oversight:</strong> Inspect multilingual duplicate clusters and confirm consolidated incident groups.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0 mt-0.5" />
                <span><strong>Autonomous Action Dispatch:</strong> Trigger SLA escalations, simulated notifications, and weekly PDF audits.</span>
              </li>
            </ul>
          </div>

          {/* Jurisdiction Summary */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5 mb-1">
              <Building2 className="w-3.5 h-3.5 text-blue-700" />
              Assigned Administrative Jurisdiction
            </span>
            <p className="text-xs text-slate-600 leading-relaxed">
              16 Talukas: Nanded, Mukhed, Degloor, Biloli, Kandhar, Bhokar, Loha, Hadgaon, Kinwat, Mudkhed, Ardhapur, Himayatnagar, Dharmabad, Umri, Naigaon, Mahur.
            </p>
          </div>

          {/* DSC Badge */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs">
            <div className="flex items-center gap-2.5">
              <FileCheck2 className="w-4 h-4 text-emerald-700" />
              <div>
                <span className="font-bold text-emerald-950 block">Class-3 Digital Signature Certificate (DSC)</span>
                <span className="text-[11px] text-emerald-800 font-mono">Serial: GoM-IAS-2016-04409-VALID</span>
              </div>
            </div>
            <span className="text-[10px] font-bold uppercase px-2 py-0.5 bg-emerald-700 text-white rounded">Active</span>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <span className="text-[11px] text-slate-500 font-medium">
            Officer Console Session · Restricted Clearance
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold transition cursor-pointer"
          >
            Close Dossier
          </button>
        </div>
      </div>
    </div>
  );
}
