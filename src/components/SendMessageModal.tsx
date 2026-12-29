import React, { useEffect, useMemo, useState } from 'react';
import { X, Copy, Check, MessageCircle, MessageSquare } from 'lucide-react';
import type { Language, MadrasahProfile, Notice, Student } from '../types';
import {
  TRANSLATIONS,
  formatCurrency,
  formatDate,
  formatMonth,
  type TranslationDict,
} from '../i18n';
import { getCurrentMonthISO, getTodayISO } from '../data/seed';

export type MessageTemplateType = 'notice' | 'absent' | 'fee' | 'custom';

interface SendMessageModalProps {
  lang: Language;
  t: TranslationDict;
  profile: MadrasahProfile;
  students: Student[];
  notices: Notice[];
  initialNotice?: Notice | null;
  onClose: () => void;
}

function normalizePhoneForWhatsApp(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('01') && digits.length === 11) {
    return `88${digits}`;
  }
  if (digits.startsWith('8801') && digits.length === 13) {
    return digits;
  }
  return digits;
}

function normalizePhoneForSms(raw: string): string {
  return raw.replace(/[^\d+]/g, '');
}

function buildMessageText(params: {
  msgLang: Language;
  template: MessageTemplateType;
  profile: MadrasahProfile;
  student: Student | null;
  notice: Notice | null;
}): string {
  const { msgLang, template, profile, student, notice } = params;
  const mt = TRANSLATIONS[msgLang];
  const madrasahName =
    msgLang === 'ar'
      ? profile.nameAr
      : msgLang === 'en'
        ? profile.nameEn
        : profile.nameBn;

  const bismillah = mt.bismillah;
  const todayStr = formatDate(getTodayISO(), msgLang);
  const currentMonthStr = formatMonth(getCurrentMonthISO(), msgLang);

  const guardianGreeting = student
    ? msgLang === 'ar'
      ? `السلام عليكم ورحمة الله وبركاته،\nالأخ الفاضل ولي أمر الطالب/الطالبة: ${student.name} (${mt.classes[student.classId]})`
      : msgLang === 'en'
        ? `Assalamu Alaikum,\nDear ${student.guardianName} (Guardian of ${student.name}, ${mt.classes[student.classId]}),`
        : `আসসালামু আলাইকুম,\nসম্মানিত অভিভাবক ${student.guardianName} (${student.name}, ${mt.classes[student.classId]}),`
    : msgLang === 'ar'
      ? 'السلام عليكم ورحمة الله وبركاته،\nالأخ الفاضل ولي الأمر الكريم،'
      : msgLang === 'en'
        ? 'Assalamu Alaikum,\nDear Guardian,'
        : 'আসসালামু আলাইকুম,\nসম্মানিত অভিভাবক,';

  const closing =
    msgLang === 'ar'
      ? `جزاكم الله خيراً.\nإدارة ${madrasahName}\nهاتف: ${profile.phone}`
      : msgLang === 'en'
        ? `JazakAllahu Khairan.\n${madrasahName}\nPhone: ${profile.phone}`
        : `জাযাকাল্লাহু খাইরান।\n${madrasahName}\nযোগাযোগ: ${profile.phone}`;

  if (template === 'notice') {
    if (!notice) {
      return `${bismillah}\n${madrasahName}\n\n${guardianGreeting}\n\n${closing}`;
    }
    const priorityTag =
      notice.priority === 'urgent'
        ? `[${mt.noticePriorities.urgent}] `
        : notice.priority === 'important'
          ? `[${mt.noticePriorities.important}] `
          : '';
    const dateLabel = formatDate(notice.date, msgLang);
    const header =
      msgLang === 'ar'
        ? `${priorityTag}${notice.title}\n${mt.noticeCategories[notice.category]} · ${dateLabel}`
        : msgLang === 'en'
          ? `${priorityTag}${notice.title}\n${mt.noticeCategories[notice.category]} · ${dateLabel}`
          : `${priorityTag}${notice.title}\n${mt.noticeCategories[notice.category]} · ${dateLabel}`;

    return `${bismillah}\n${madrasahName}\n\n${guardianGreeting}\n\n${header}\n\n${notice.body}\n\n${closing}`;
  }

  if (template === 'absent') {
    const body =
      msgLang === 'ar'
        ? `نحيطكم علماً بأن الطالب/الطالبة ${student ? student.name : '...'} كان غائباً اليوم (${todayStr}). نرجو إبلاغ إدارة المدرسة عن سبب الغياب، ونتمنى له دوام الصحة والتوفيق.`
        : msgLang === 'en'
          ? `This is to inform you that ${student ? student.name : 'your child'} was absent from class today (${todayStr}). Please let the madrasah office know the reason for the absence.`
          : `আপনাকে অবগত করা যাচ্ছে যে, আপনার সন্তান ${student ? student.name : 'শিক্ষার্থী'} আজ (${todayStr}) মাদরাসায় অনুপস্থিত ছিল। অনুপস্থিতির কারণ জানিয়ে অফিসকে অবহিত করার অনুরোধ রইল।`;

    return `${bismillah}\n${madrasahName}\n\n${guardianGreeting}\n\n${body}\n\n${closing}`;
  }

  if (template === 'fee') {
    const feeText = student
      ? formatCurrency(student.monthlyFee, msgLang)
      : formatCurrency(profile.defaultMonthlyFee, msgLang);
    const body =
      msgLang === 'ar'
        ? `نود تذكيركم بأن الرسوم الشهرية عن شهر ${currentMonthStr} بمبلغ (${feeText}) لا تزال مستحقة. يرجى السداد في مكتب المدرسة في أقرب وقت ممكن واستلام الإيصال.`
        : msgLang === 'en'
          ? `This is a gentle reminder that the monthly tuition fee for ${currentMonthStr} (${feeText}) is currently due. Kindly submit it at the madrasah office at your earliest convenience.`
          : `সম্মানের সাথে জানানো যাচ্ছে যে, ${currentMonthStr} মাসের নির্ধারিত বেতন (${feeText}) এখনো বকেয়া রয়েছে। অনুগ্রহ করে সুবিধামতো সময়ে অফিসে জমা দিয়ে রসিদ সংগ্রহ করুন।`;

    return `${bismillah}\n${madrasahName}\n\n${guardianGreeting}\n\n${body}\n\n${closing}`;
  }

  // custom
  return `${bismillah}\n${madrasahName}\n\n${guardianGreeting}\n\n\n\n${closing}`;
}

export const SendMessageModal: React.FC<SendMessageModalProps> = ({
  lang,
  t,
  profile,
  students,
  notices,
  initialNotice = null,
  onClose,
}) => {
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [msgLang, setMsgLang] = useState<Language>(lang);
  const [template, setTemplate] = useState<MessageTemplateType>(
    initialNotice ? 'notice' : notices.length > 0 ? 'notice' : 'absent',
  );
  const [selectedNoticeId, setSelectedNoticeId] = useState<string>(
    initialNotice?.id ?? notices[0]?.id ?? '',
  );
  const [messageText, setMessageText] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [phoneError, setPhoneError] = useState(false);

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedStudentId) ?? null,
    [students, selectedStudentId],
  );

  const selectedNotice = useMemo(
    () => notices.find((n) => n.id === selectedNoticeId) ?? null,
    [notices, selectedNoticeId],
  );

  // Sync guardian phone whenever user selects a student
  const handleSelectStudent = (studentId: string) => {
    setSelectedStudentId(studentId);
    const found = students.find((s) => s.id === studentId);
    if (found) {
      setPhone(found.phone);
      setPhoneError(false);
    }
  };

  // Auto-generate formatted message when selections change
  useEffect(() => {
    setMessageText(
      buildMessageText({
        msgLang,
        template,
        profile,
        student: selectedStudent,
        notice: selectedNotice,
      }),
    );
  }, [msgLang, template, profile, selectedStudent, selectedNotice]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(messageText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = messageText;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        setTimeout(() => setCopied(false), 2400);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  };

  const waDigits = normalizePhoneForWhatsApp(phone);
  const smsNumber = normalizePhoneForSms(phone);
  const encodedMsg = encodeURIComponent(messageText);
  const hasPhone = waDigits.length >= 6;

  const handleExternalClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!hasPhone) {
      e.preventDefault();
      setPhoneError(true);
    } else {
      setPhoneError(false);
    }
  };

  const templateOptions: Array<{ id: MessageTemplateType; label: string }> = [
    { id: 'notice', label: t.notices.msgTemplateNotice },
    { id: 'absent', label: t.notices.msgTemplateAbsent },
    { id: 'fee', label: t.notices.msgTemplateFee },
    { id: 'custom', label: t.notices.msgTemplateCustom },
  ];

  const langOptions: Array<{ id: Language; label: string }> = [
    { id: 'bn', label: 'বাংলা' },
    { id: 'ar', label: 'العربية' },
    { id: 'en', label: 'English' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-sheet-up max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#D7E5E2] sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#EBF3F1] pb-3">
          <div className="flex items-center gap-2 min-w-0">
            <MessageSquare className="h-5 w-5 shrink-0 text-[#0F5C5C]" />
            <h3 className="text-lg font-bold text-[#102A2A] truncate">
              {t.notices.msgModalTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#4D6A6A] hover:bg-[#EBF5F2]"
            aria-label={t.close}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {/* Student / Guardian Selector */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#315050]">
                {t.notices.msgRecipientLabel}
              </label>
              <select
                value={selectedStudentId}
                onChange={(e) => handleSelectStudent(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
              >
                <option value="">{t.notices.msgRecipientPlaceholder}</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} — {s.guardianName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#315050]">
                {t.notices.msgPhoneLabel}
              </label>
              <input
                type="tel"
                inputMode="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (phoneError) setPhoneError(false);
                }}
                placeholder="01XXXXXXXXX"
                className={`min-h-[44px] w-full rounded-xl border bg-[#F9FCFB] px-3 text-sm text-[#102A2A] tabular-nums focus:bg-white focus:outline-none ${
                  phoneError
                    ? 'border-red-400 focus:border-red-500'
                    : 'border-[#CEE0DC] focus:border-[#0F5C5C]'
                }`}
              />
            </div>
          </div>

          {phoneError && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {t.notices.msgMissingPhone}
            </p>
          )}

          {/* Message Language */}
          <div>
            <p className="mb-1.5 text-xs font-semibold text-[#315050]">
              {t.notices.msgLanguageLabel}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {langOptions.map((opt) => {
                const active = msgLang === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMsgLang(opt.id)}
                    className={`min-h-[40px] rounded-xl text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#0F5C5C] text-white'
                        : 'bg-[#EBF5F2] text-[#315050] hover:bg-[#DCECE8]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Template Selector */}
          <div>
            <p className="mb-1.5 text-xs font-semibold text-[#315050]">
              {t.notices.msgTemplateLabel}
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {templateOptions.map((opt) => {
                const active = template === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTemplate(opt.id)}
                    className={`min-h-[40px] rounded-xl px-2 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#E6F4F1] text-[#0F5C5C] ring-1 ring-[#0F5C5C]'
                        : 'bg-[#F4F8F7] text-[#4D6A6A] hover:bg-[#EBF5F2]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Notice picker when Notice template is selected */}
          {template === 'notice' && notices.length > 0 && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#315050]">
                {t.notices.msgSelectNotice}
              </label>
              <select
                value={selectedNoticeId}
                onChange={(e) => setSelectedNoticeId(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
              >
                {notices.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Message Preview Textarea */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#315050]">
              {t.notices.msgPreviewLabel}
            </label>
            <textarea
              rows={7}
              dir={msgLang === 'ar' ? 'rtl' : 'ltr'}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 py-2.5 text-sm leading-relaxed text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Actions: Copy, WhatsApp, SMS */}
          <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-3">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-[#EBF5F2] px-3 text-sm font-semibold text-[#0F5C5C] transition-colors hover:bg-[#DCECE8]"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span>{copied ? t.notices.msgCopied : t.notices.msgCopyBtn}</span>
            </button>

            <a
              href={hasPhone ? `https://wa.me/${waDigits}?text=${encodedMsg}` : '#'}
              target={hasPhone ? '_blank' : undefined}
              rel={hasPhone ? 'noopener noreferrer' : undefined}
              onClick={handleExternalClick}
              className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-[#15803D] px-3 text-sm font-semibold text-white transition-colors hover:bg-[#166534]"
            >
              <MessageCircle className="h-4 w-4" />
              <span>{t.notices.msgWhatsAppBtn}</span>
            </a>

            <a
              href={hasPhone ? `sms:${smsNumber}?body=${encodedMsg}` : '#'}
              onClick={handleExternalClick}
              className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-[#0F5C5C] px-3 text-sm font-semibold text-white transition-colors hover:bg-[#0A4343]"
            >
              <MessageSquare className="h-4 w-4" />
              <span>{t.notices.msgSmsBtn}</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
