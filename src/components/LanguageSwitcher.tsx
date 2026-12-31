import React from 'react';
import type { Language } from '../types';

interface LanguageSwitcherProps {
  value: Language;
  onChange: (lang: Language) => void;
  variant?: 'compact' | 'light-on-dark' | 'expanded';
  size?: 'default' | 'mini';
}

const LANG_OPTIONS: Array<{ id: Language; short: string; label: string }> = [
  { id: 'bn', short: 'বাং', label: 'বাংলা' },
  { id: 'ar', short: 'ع', label: 'العربية' },
  { id: 'en', short: 'EN', label: 'English' },
];

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  value,
  onChange,
  variant = 'compact',
  size = 'default',
}) => {
  if (variant === 'expanded') {
    return (
      <div className="grid grid-cols-3 gap-2">
        {LANG_OPTIONS.map((opt) => {
          const active = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange(opt.id)}
              className={`min-h-[48px] rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#0F5C5C] text-white'
                  : 'bg-[#EBF5F2] text-[#102A2A] hover:bg-[#DCECE7]'
              }`}
              aria-pressed={active}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    );
  }

  const isDark = variant === 'light-on-dark';
  const isMini = size === 'mini';

  return (
    <div
      className={`inline-flex items-center gap-0.5 shrink-0 ${
        isMini ? 'rounded-lg p-0.5' : 'rounded-xl p-1'
      } ${
        isDark ? 'bg-white/15 border border-white/25' : 'bg-[#EBF5F2] border border-[#D4E6E1]'
      }`}
      role="group"
      aria-label={value === 'ar' ? 'اللغة' : value === 'en' ? 'Language' : 'ভাষা'}
    >
      {LANG_OPTIONS.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={`${
              isMini
                ? 'h-6 min-w-[28px] rounded-md px-1.5 text-[10px]'
                : 'min-h-[34px] min-w-[38px] rounded-lg px-2 text-xs'
            } font-semibold transition-colors whitespace-nowrap shrink-0 ${
              active
                ? isDark
                  ? 'bg-white text-[#0F5C5C]'
                  : 'bg-[#0F5C5C] text-white'
                : isDark
                  ? 'text-white/90 hover:bg-white/10'
                  : 'text-[#315050] hover:text-[#0F5C5C]'
            }`}
            aria-pressed={active}
            title={opt.label}
          >
            {opt.short}
          </button>
        );
      })}
    </div>
  );
};
