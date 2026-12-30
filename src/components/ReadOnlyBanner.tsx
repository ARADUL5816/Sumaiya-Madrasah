import React from 'react';
import { Lock } from 'lucide-react';
import type { Language } from '../types';

interface ReadOnlyBannerProps {
  lang: Language;
  customText?: string;
}

const DEFAULT_TEXT: Record<Language, string> = {
  bn: 'শুধু দেখার জন্য — পরিবর্তন করতে মুহতামিম / অ্যাডমিন হিসেবে লগইন করুন।',
  ar: 'للعرض فقط — للتعديل يرجى تسجيل الدخول كمدير.',
  en: 'View only — sign in as Admin to make changes.',
};

export const ReadOnlyBanner: React.FC<ReadOnlyBannerProps> = ({ lang, customText }) => {
  return (
    <div
      role="status"
      className="flex items-start gap-2 rounded-xl border border-[#DCEAE7] bg-[#EBF5F2] px-3.5 py-2.5 text-xs font-medium text-[#0F5C5C]"
    >
      <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span className="leading-relaxed">{customText ?? DEFAULT_TEXT[lang]}</span>
    </div>
  );
};
