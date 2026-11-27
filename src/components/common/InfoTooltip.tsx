import React, { useState } from 'react';
import { HelpCircle } from 'lucide-react';

interface InfoTooltipProps {
  title?: string;
  content: string;
  formula?: string;
}

export const InfoTooltip: React.FC<InfoTooltipProps> = ({ title, content, formula }) => {
  const [open, setOpen] = useState(false);

  return (
    <div
      className="relative inline-flex items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={title ? `Explain ${title}` : 'Metric explanation'}
        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
      >
        <HelpCircle className="h-3.5 w-3.5" />
      </button>
      {open && (
        <div
          role="tooltip"
          className="absolute right-0 top-6 z-50 w-72 rounded-lg border border-slate-200 bg-slate-900 p-3 text-left text-xs text-slate-100 shadow-lg"
        >
          {title && <p className="mb-1 font-semibold text-white">{title}</p>}
          <p className="leading-relaxed text-slate-200">{content}</p>
          {formula && (
            <div className="mt-2 rounded bg-slate-800 px-2 py-1.5 font-mono text-[11px] text-blue-200">
              {formula}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
