import React from 'react';
import { Landmark, ShieldCheck, Mail, Phone, MapPin, Building2, CheckCircle2, X, Award, FileCheck2 } from 'lucide-react';

export default function OfficerAccountModal({ isOpen, onClose }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs">
      <div className="bg-white rounded-2xl border border-slate-300 shadow-2xl max-w-xl w-full overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Official Collectorate Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-bold">
              <Landmark className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-extrabold text-white tracking-wide">
                  District Administrative Officer Dossier
                </h2>
                <span className="px-2 py-0.5 text-[10px] font-bold bg-amber-500 text-slate-950 rounded-full">
                  Tier-1 Apex
                </span>
              </div>
              <p className="text-[11px] text-slate-300">
                Office of the District Collector & District Magistrate, Nanded
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            title="Close Dossier"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          
          {/* Officer Identity Card */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-300">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                  Designated Officer
                </span>
                <h3 className="text-lg font-extrabold text-slate-900">
                  Dr. Pravin Kumar, IAS
                </h3>
                <p className="text-xs font-bold text-blue-900 mt-0.5">
                  District Collector & District Magistrate (DM), Nanded
                </p>
                <div className="flex items-center gap-2 mt-1.5 text-xs text-slate-600">
                  <span className="font-mono bg-white px-2 py-0.5 rounded border border-slate-300 font-bold text-slate-800">
                    Cadre: IAS-MH-2016-04409
                  </span>
                  <span>·</span>
                  <span className="text-slate-700 font-semibold">Maharashtra Cadre</span>
                </div>
              </div>
              <div className="text-right">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-900 bg-blue-50 px-2 py-1 rounded border border-blue-200">
                  <ShieldCheck className="w-3.5 h-3.5 text-blue-800" />
                  Statutory Apex Clearance
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 mt-4 pt-3 border-t border-slate-200 text-xs">
              <div>
                <span className="text-slate-500 block text-[11px]">Official Email:</span>
                <span className="font-semibold text-slate-900 flex items-center gap-1">
                  <Mail className="w-3 h-3 text-slate-500" /> collector.nanded@maharashtra.gov.in
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[11px]">Direct Office Line:</span>
                <span className="font-semibold text-slate-900 flex items-center gap-1">
                  <Phone className="w-3 h-3 text-slate-500" /> 02462-234001
                </span>
              </div>
              <div className="col-span-2">
                <span className="text-slate-500 block text-[11px]">Headquarters / Chamber:</span>
                <span className="font-medium text-slate-800 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />
                  Chamber of the Collector, Station Road, Nanded - 431601
                </span>
              </div>
            </div>
          </div>

          {/* Statutory Appellate & Administrative Mandate */}
          <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200">
            <h4 className="text-xs font-bold text-amber-950 uppercase tracking-wide flex items-center gap-1.5 mb-2.5">
              <Award className="w-4 h-4 text-amber-800" />
              Statutory Authority (Maharashtra RTS Act 2015 & CrPC)
            </h4>
            <ul className="space-y-1.5 text-xs text-slate-700">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 flex-shrink-0 mt-0.5" />
                <span><strong>Appellate Jurisdiction:</strong> Final Appellate Authority for all unresolved or disputed citizen grievances in Nanded District.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 flex-shrink-0 mt-0.5" />
                <span><strong>Inter-Departmental Oversight:</strong> Direct administrative power over PWD, Municipal Corporations, Health, Rural Water, MSEDCL, and Police.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 flex-shrink-0 mt-0.5" />
                <span><strong>Autonomous Action Dispatch:</strong> Authorized to sanction emergency repairs, issue show-cause notices, and enforce SLA compliance.</span>
              </li>
            </ul>
          </div>

          {/* Jurisdiction Summary */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-xs font-bold text-slate-800 uppercase tracking-wide flex items-center gap-1.5 mb-1.5">
              <Building2 className="w-3.5 h-3.5 text-blue-700" />
              Assigned Administrative Jurisdiction
            </span>
            <p className="text-xs text-slate-700 leading-relaxed">
              Full territorial jurisdiction across all <strong>16 Talukas</strong>: Nanded, Mukhed, Degloor, Biloli, Kandhar, Bhokar, Loha, Hadgaon, Kinwat, Mudkhed, Ardhapur, Himayatnagar, Dharmabad, Umri, Naigaon, Mahur.
            </p>
          </div>

          {/* Digital Signature Authentication Badge */}
          <div className="flex items-center justify-between p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs">
            <div className="flex items-center space-x-2">
              <FileCheck2 className="w-4 h-4 text-emerald-700" />
              <div>
                <span className="font-bold text-emerald-950 block">Class-3 Digital Signature Certificate (DSC)</span>
                <span className="text-[11px] text-emerald-800 font-mono">Serial: GoM-IAS-2016-04409-VALID</span>
              </div>
            </div>
            <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 bg-emerald-700 text-white rounded">
              Active
            </span>
          </div>

        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3.5 bg-slate-100 border-t border-slate-200 flex items-center justify-between">
          <span className="text-[11px] text-slate-600 font-semibold">
            Administrative Session: Officer Console (Restricted Clearance)
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold transition cursor-pointer"
          >
            Close Dossier
          </button>
        </div>

      </div>
    </div>
  );
}
