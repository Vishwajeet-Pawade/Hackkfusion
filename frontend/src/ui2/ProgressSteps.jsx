import React from 'react';

const STEPS = ['Received', 'Assigned', 'In progress', 'Fixed', 'Confirmed'];

export default function ProgressSteps({ activeIndex = 0 }) {
  return (
    <ol
      aria-label="Complaint progress"
      className="flex items-center justify-between gap-1 sm:gap-2 w-full"
    >
      {STEPS.map((label, idx) => {
        const done = idx < activeIndex || activeIndex === 4;
        const current = activeIndex !== 4 && idx === activeIndex;
        return (
          <li key={label} className="flex-1 min-w-0 flex flex-col items-center text-center">
            <div className="w-full flex items-center">
              <div
                className={`h-1 flex-1 ${idx === 0 ? 'bg-transparent' : idx <= activeIndex ? 'bg-[var(--ux4g-text-success-default, #166534)]' : 'bg-[var(--ux4g-border-color-neutral-subtle)]'}`}
              />
              <span
                className={`w-6 h-6 rounded-[4px] flex items-center justify-center text-xs font-bold border flex-shrink-0 ${
                  done
                    ? 'bg-[var(--ux4g-text-success-default, #166534)] border-[var(--ux4g-text-success-default, #166534)] text-white'
                    : current
                      ? 'bg-[var(--ux4g-color-primary-600)] border-[var(--ux4g-text-warning-default, #92400e)] text-[var(--ux4g-text-neutral-primary)]'
                      : 'bg-white border-[var(--ux4g-border-color-neutral-subtle)] text-[var(--ux4g-text-neutral-primary)]'
                }`}
              >
                {idx + 1}
              </span>
              <div
                className={`h-1 flex-1 ${idx === STEPS.length - 1 ? 'bg-transparent' : idx < activeIndex ? 'bg-[var(--ux4g-text-success-default, #166534)]' : 'bg-[var(--ux4g-border-color-neutral-subtle)]'}`}
              />
            </div>
            <span
              className={`mt-1.5 text-[11px] sm:text-xs leading-tight truncate max-w-full ${
                done
                  ? 'text-[var(--ux4g-text-success-default, #166534)] font-semibold'
                  : current
                    ? 'text-[var(--ux4g-text-neutral-primary)] font-bold'
                    : 'text-[var(--ux4g-text-neutral-secondary)]'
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
