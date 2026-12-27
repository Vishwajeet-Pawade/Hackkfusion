import React from 'react';
import { Landmark, ShieldCheck } from 'lucide-react';
import { useUi } from '../context/UiContext';

export default function TrustBanner({ departmentLabel = '' }) {
  const { lang } = useUi();

  const deptHeading =
    lang === 'mr'
      ? 'नांदेड जिल्हा प्रशासन · जनतक्रार निवारण विभाग'
      : lang === 'hi'
      ? 'नांदेड़ जिला प्रशासन · जनशिकायत निवारण विभाग'
      : 'District Administration · Public Grievance Redressal';

  return (
    <div
      role="region"
      aria-label="Official pilot banner"
      className="bg-civic-900 text-slate-100 px-3 sm:px-6 lg:px-8 py-1.5 border-b border-civic-800"
    >
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0 font-semibold">
          <Landmark className="w-3.5 h-3.5 text-slate-200 flex-shrink-0" aria-hidden="true" />
          <span className="truncate text-slate-100">{deptHeading}</span>
          {departmentLabel && (
            <span className="hidden md:inline text-slate-300 truncate">
              · {departmentLabel}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 text-slate-100 font-semibold whitespace-nowrap">
          <ShieldCheck className="w-3.5 h-3.5 text-accent-600 flex-shrink-0" aria-hidden="true" />
          <span>Nanded District - Pilot</span>
        </div>
      </div>
    </div>
  );
}
