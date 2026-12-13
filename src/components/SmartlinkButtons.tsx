import React from 'react';
import { ExternalLink } from 'lucide-react';

/** Adsterra Smartlinks — place on pages as buttons (Adsterra publisher guide) */
export const SMARTLINKS = [
  {
    id: 'sl1',
    url: 'https://asiafilm.org/4/e9b8dc3c5c5c75d1dfc54dd05cbc186e',
    label: 'Special Offer 1',
  },
  {
    id: 'sl2',
    url: 'https://asiafilm.org/4/fafa0dfa098cf1262460e1609984deea',
    label: 'Special Offer 2',
  },
];

interface SmartlinkButtonsProps {
  /** Optional extra class for the wrapper */
  className?: string;
  /** Compact style for tighter spaces */
  compact?: boolean;
}

export function SmartlinkButtons({ className = '', compact = false }: SmartlinkButtonsProps) {
  return (
    <div
      className={`flex flex-wrap items-center justify-center gap-2.5 ${className}`}
      role="group"
      aria-label="Sponsored offers"
    >
      {SMARTLINKS.map((link) => (
        <a
          key={link.id}
          href={link.url}
          target="_blank"
          rel="noopener noreferrer sponsored"
          className={
            compact
              ? 'inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-4 py-2 text-[10px] font-bold uppercase tracking-wide text-slate-200 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-white'
              : 'inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-5 py-2.5 text-[11px] font-bold uppercase tracking-wide text-slate-200 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-white'
          }
        >
          {link.label}
          <ExternalLink className="h-3.5 w-3.5 opacity-70" />
        </a>
      ))}
    </div>
  );
}
