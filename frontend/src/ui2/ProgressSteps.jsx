import React from 'react';

const STEPS = ['Received', 'Assigned', 'In progress', 'Fixed'];

export default function ProgressSteps({ activeIndex = 0 }) {
  const clamped = Math.min(Math.max(activeIndex, 0), STEPS.length - 1);
  return (
    <ol
      aria-label="Complaint progress"
      className="flex items-start justify-between gap-1 sm:gap-2 w-full"
    >
      {STEPS.map((label, idx) => {
        const done = idx < clamped || clamped === STEPS.length - 1;
        const current = clamped !== STEPS.length - 1 && idx === clamped;
        return (
          <li key={label} className="flex-1 min-w-0 flex flex-col items-center text-center">
            <div className="w-full flex items-center">
              <div
                className={`h-1.5 flex-1 rounded-l-full ${
                  idx === 0
                    ? 'bg-transparent'
                    : idx <= clamped
                      ? 'bg-[#13805C]'
                      : 'bg-[#DDE4E4]'
                }`}
              />
              <span
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border-2 flex-shrink-0 ${
                  done
                    ? 'bg-[#13805C] border-[#13805C] text-white'
                    : current
                      ? 'bg-[#F4C542] border-[#F4C542] text-[#202B2C]'
                      : 'bg-white border-[#DDE4E4] text-[#667477]'
                }`}
              >
                {idx + 1}
              </span>
              <div
                className={`h-1.5 flex-1 rounded-r-full ${
                  idx === STEPS.length - 1
                    ? 'bg-transparent'
                    : idx < clamped
                      ? 'bg-[#13805C]'
                      : 'bg-[#DDE4E4]'
                }`}
              />
            </div>
            <span
              className={`mt-2 text-[11px] sm:text-xs leading-tight truncate max-w-full ${
                done
                  ? 'text-[#13805C] font-semibold'
                  : current
                    ? 'text-[#202B2C] font-bold'
                    : 'text-[#667477] font-medium'
              }`}
            >
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
