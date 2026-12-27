import React from 'react';
import { Landmark, ShieldCheck, Building2, CheckCircle2, FileCheck2 } from 'lucide-react';
import { EnterpriseModal, MetaField } from './officer/OfficerUi';

export default function OfficerAccountModal({ isOpen, onClose, currentUser }) {
  if (!isOpen || !currentUser) return null;

  return (
    <EnterpriseModal
      isOpen={isOpen}
      onClose={onClose}
      title="Officer Account Dossier"
      subtitle="Nanded District Grievance Console · Verified Session Profile"
      icon={Landmark}
      maxWidth="max-w-xl"
      footer={
        <div className="w-full flex items-center justify-between gap-3">
          <span className="text-xs text-slate-600 font-medium">
            Demo Operational Session · Role-Scoped Clearance
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 bg-[#05333A] hover:bg-[#0A3A40] text-white rounded-sm text-xs font-semibold transition cursor-pointer"
          >
            Close Dossier
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Identity Summary */}
        <div className="p-4 rounded-sm bg-[#F4F7F7] border border-slate-200 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="text-[11px] uppercase font-bold text-slate-600 tracking-wider">
                Authenticated Department Officer
              </span>
              <h3
                className="text-lg font-bold text-[#05333A] mt-0.5"
                style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
              >
                {currentUser.name}
              </h3>
              <p className="text-xs font-semibold text-[#0A3A40] mt-0.5">
                Department: {currentUser.department_id || 'General'} · Role: {currentUser.role?.toUpperCase()}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-900 bg-emerald-50 px-2.5 py-1 rounded border border-emerald-300">
              <ShieldCheck className="w-3.5 h-3.5" /> Active Session
            </span>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-200">
            <MetaField label="Account ID" value={currentUser.user_id} mono />
            <MetaField label="Username" value={`@${currentUser.username}`} mono />
            <MetaField label="Department Code" value={currentUser.department_id || 'ALL'} />
            <MetaField label="Contact" value={currentUser.phone || 'Official Account'} mono={Boolean(currentUser.phone)} />
            <MetaField
              span2
              label="Jurisdiction Scope"
              value="District Grievance Redressal Console · Nanded Division (16 Talukas)"
            />
          </dl>
        </div>

        {/* Permissions */}
        <div className="p-4 rounded-md bg-white border border-slate-200 space-y-2.5">
          <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
            Authorized Officer Capabilities
          </h4>
          <ul className="space-y-2 text-xs text-slate-800">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 flex-shrink-0 mt-0.5" />
              <span><strong>Departmental Triage:</strong> Inspect assigned complaints, add timeline milestones, request citizen clarification, and propose resolutions.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 flex-shrink-0 mt-0.5" />
              <span><strong>Incident Cluster Oversight:</strong> Review multilingual duplicate clusters and confirm consolidated incident groups without hiding individual reports.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 flex-shrink-0 mt-0.5" />
              <span><strong>SLA &amp; Governance Reporting:</strong> Monitor deadline risk, trigger Action Center escalations, and export weekly PDF audit reports.</span>
            </li>
          </ul>
        </div>

        {/* Jurisdiction & Session Integrity */}
        <div className="p-3.5 rounded-md bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
          <div className="font-bold text-slate-900 flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-blue-700" />
            <span>Covered Administrative Talukas</span>
          </div>
          <p className="leading-relaxed">
            Nanded, Mukhed, Degloor, Biloli, Kandhar, Bhokar, Loha, Hadgaon, Kinwat, Mudkhed, Ardhapur, Himayatnagar, Dharmabad, Umri, Naigaon, Mahur.
          </p>
        </div>

        <div className="flex items-center justify-between p-3 rounded-md bg-emerald-50 border border-emerald-200 text-xs">
          <div className="flex items-center gap-2.5">
            <FileCheck2 className="w-4 h-4 text-emerald-700" />
            <div>
              <span className="font-bold text-emerald-950 block">Role-Based Access Enforcement</span>
              <span className="text-[11px] text-emerald-900">Department isolation &amp; protected-case PII masking enforced server-side</span>
            </div>
          </div>
          <span className="text-[11px] font-bold uppercase px-2 py-0.5 bg-emerald-800 text-white rounded">Verified</span>
        </div>
      </div>
    </EnterpriseModal>
  );
}
