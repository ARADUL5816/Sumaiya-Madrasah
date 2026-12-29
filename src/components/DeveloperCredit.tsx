import React from 'react';
import { MapPin, UserCheck } from 'lucide-react';
import type { Language } from '../types';

interface DeveloperCreditProps {
  lang: Language;
  variant?: 'card' | 'footer';
}

const CREDIT_COPY: Record<
  Language,
  {
    label: string;
    name: string;
    role: string;
    location: string;
  }
> = {
  bn: {
    label: 'অ্যাপ নির্মাতা ও পরিচিতি',
    name: 'আরাদুল ইসলাম',
    role: 'শিক্ষক, হযরত সুমাইয়া (রা.) নূরানী মাদরাসা',
    location: 'পাথরঘাটা',
  },
  ar: {
    label: 'مُطوّر التطبيق',
    name: 'أرادول إسلام',
    role: 'معلم، مدرسة السيدة سمية (رضي الله عنها) النورانية',
    location: 'باثرغاتا',
  },
  en: {
    label: 'App Builder',
    name: 'Aradul Islam',
    role: 'Teacher, Hazrat Sumaiya (RA) Nurani Madrasah',
    location: 'Patharghata',
  },
};

export const DeveloperCredit: React.FC<DeveloperCreditProps> = ({
  lang,
  variant = 'card',
}) => {
  const copy = CREDIT_COPY[lang];

  if (variant === 'footer') {
    return (
      <footer className="mt-5 border-t border-[#DCEAE7] pt-3.5 text-center">
        <p className="text-[11px] font-semibold text-[#4D6A6A]">{copy.label}</p>
        <p className="mt-0.5 text-sm font-bold text-[#0F5C5C]">{copy.name}</p>
        <p className="mt-0.5 text-xs text-[#315050]">
          {copy.role} · {copy.location}
        </p>
      </footer>
    );
  }

  return (
    <section className="surface-card flex items-center gap-3.5 p-4">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E6F4F1] text-[#0F5C5C]">
        <UserCheck className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold text-[#0F5C5C]">{copy.label}</p>
        <p className="mt-0.5 text-sm font-bold text-[#102A2A] truncate">{copy.name}</p>
        <p className="mt-0.5 text-xs leading-snug text-[#4D6A6A]">{copy.role}</p>
        <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[#315050]">
          <MapPin className="h-3 w-3 shrink-0 text-[#0F5C5C]" />
          <span>{copy.location}</span>
        </p>
      </div>
    </section>
  );
};
