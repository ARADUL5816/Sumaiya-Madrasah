import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  MessageCircle,
  MessageSquare,
  PhoneCall,
  Send,
  Share2,
  User,
  Users,
  X,
} from 'lucide-react';
import type { ClassId, Language, MadrasahProfile, Notice, Student } from '../types';
import {
  TRANSLATIONS,
  formatCurrency,
  formatDate,
  formatMonth,
  toLocaleDigits,
  type TranslationDict,
} from '../i18n';
import { getCurrentMonthISO, getTodayISO } from '../data/seed';

export type MessageTemplateType = 'notice' | 'absent' | 'fee' | 'custom';
export type SendMode = 'broadcast' | 'single';

interface SendMessageModalProps {
  lang: Language;
  t: TranslationDict;
  profile: MadrasahProfile;
  students: Student[];
  notices: Notice[];
  initialNotice?: Notice | null;
  initialMode?: SendMode;
  onOpenVoiceNotice?: (notice: Notice | null) => void;
  onClose: () => void;
}

interface GuardianContact {
  key: string;
  phoneRaw: string;
  smsPhone: string;
  waPhone: string;
  guardianName: string;
  studentNames: string[];
  classIds: ClassId[];
}

const CLASS_ORDER: ClassId[] = [
  'play',
  'nursery',
  'nurani1',
  'nurani2',
  'nurani3',
  'class4',
  'class5',
  'hifz',
];

const BROADCAST_UI: Record<
  Language,
  {
    tabBroadcast: string;
    tabSingle: string;
    classFilterLabel: string;
    allClasses: string;
    selectedCountPrefix: string;
    selectedCountUnit: string;
    selectAll: string;
    clearAll: string;
    groupSmsBtn: string;
    shareBtn: string;
    copyNumbersBtn: string;
    numbersCopied: string;
    exportVcfBtn: string;
    vcfDownloaded: string;
    waQueueTitle: string;
    waQueueHint: string;
    sentLabel: string;
    noContacts: string;
    hintNote: string;
    shareFallbackMsg: string;
    showContactsBtn: string;
    hideContactsBtn: string;
    resetSentBtn: string;
  }
> = {
  bn: {
    tabBroadcast: 'সকল অভিভাবক (১-ক্লিক)',
    tabSingle: 'একজন অভিভাবক',
    classFilterLabel: 'শ্রেণি নির্বাচন',
    allClasses: 'সকল শ্রেণি',
    selectedCountPrefix: 'নির্বাচিত অভিভাবক:',
    selectedCountUnit: 'জন',
    selectAll: 'সব সিলেক্ট',
    clearAll: 'বাতিল',
    groupSmsBtn: 'সবাইকে গ্রুপ SMS পাঠান',
    shareBtn: 'শেয়ার (WhatsApp/গ্রুপ)',
    copyNumbersBtn: 'সব নম্বর কপি',
    numbersCopied: 'নম্বর কপি হয়েছে!',
    exportVcfBtn: 'কন্টাক্টস ফাইল (.vcf)',
    vcfDownloaded: 'কন্টাক্টস ফাইল ডাউনলোড হয়েছে!',
    waQueueTitle: 'WhatsApp-এ দ্রুত পাঠানোর তালিকা',
    waQueueHint: 'প্রতিটি বাটনে ট্যাপ করলে বার্তাটি তৈরি হয়ে যাবে এবং পাঠানো চিহ্ন দেখাবে।',
    sentLabel: 'পাঠানো হয়েছে',
    noContacts: 'এই শ্রেণিতে কোনো বৈধ ফোন নম্বর পাওয়া যায়নি।',
    hintNote:
      'টিপস: "সবাইকে গ্রুপ SMS পাঠান" চাপলে ফোনের SMS অ্যাপে সব নির্বাচিত নম্বর ও নোটিশ একবারে বসে যাবে। আর WhatsApp Broadcast লিস্ট বানাতে ".vcf" ফাইলটি ডাউনলোড করে একবার ফোনের Contacts-এ ইমপোর্ট করুন।',
    shareFallbackMsg: 'এই ডিভাইসে সরাসরি শেয়ার চালু নেই—বার্তাটি কপি করা হয়েছে।',
    showContactsBtn: 'তালিকা দেখুন / বাছাই করুন',
    hideContactsBtn: 'তালিকা লুকান',
    resetSentBtn: 'চিহ্ন রিসেট',
  },
  ar: {
    tabBroadcast: 'جميع أولياء الأمور (نقرة واحدة)',
    tabSingle: 'ولي أمر واحد',
    classFilterLabel: 'تصفية حسب الصف',
    allClasses: 'جميع الصفوف',
    selectedCountPrefix: 'أولياء الأمور المحددون:',
    selectedCountUnit: '',
    selectAll: 'تحديد الكل',
    clearAll: 'إلغاء الكل',
    groupSmsBtn: 'إرسال SMS جماعي للجميع',
    shareBtn: 'مشاركة (واتساب/مجموعة)',
    copyNumbersBtn: 'نسخ جميع الأرقام',
    numbersCopied: 'تم نسخ الأرقام!',
    exportVcfBtn: 'تنزيل جهات الاتصال (.vcf)',
    vcfDownloaded: 'تم تنزيل ملف جهات الاتصال!',
    waQueueTitle: 'قائمة الإرسال السريع عبر واتساب',
    waQueueHint: 'اضغط على زر كل ولي أمر لفتح الرسالة جاهزة وسيتم تمييزه كمُرسل.',
    sentLabel: 'تم الإرسال',
    noContacts: 'لا توجد أرقام هواتف صالحة لهذا الصف.',
    hintNote:
      'ملاحظة: يفتح زر SMS الجماعي تطبيق الرسائل مع جميع الأرقام المحددة والرسالة جاهزة فوراً. ولإنشاء قائمة بث واتساب، نزّل ملف .vcf واستورده إلى جهات الاتصال.',
    shareFallbackMsg: 'المشاركة المباشرة غير متاحة — تم نسخ الرسالة بدلاً من ذلك.',
    showContactsBtn: 'عرض / اختيار القائمة',
    hideContactsBtn: 'إخفاء القائمة',
    resetSentBtn: 'إعادة التعيين',
  },
  en: {
    tabBroadcast: 'All Guardians (1-Click)',
    tabSingle: 'Single Guardian',
    classFilterLabel: 'Class Filter',
    allClasses: 'All Classes',
    selectedCountPrefix: 'Selected guardians:',
    selectedCountUnit: '',
    selectAll: 'Select All',
    clearAll: 'Clear',
    groupSmsBtn: 'Send Group SMS to All',
    shareBtn: 'Share (WhatsApp/Group)',
    copyNumbersBtn: 'Copy All Numbers',
    numbersCopied: 'Numbers Copied!',
    exportVcfBtn: 'Contacts (.vcf)',
    vcfDownloaded: 'Contacts file downloaded!',
    waQueueTitle: 'Quick WhatsApp Queue',
    waQueueHint: 'Tap each guardian button to open the pre-filled message and mark as sent.',
    sentLabel: 'Sent',
    noContacts: 'No valid guardian phone numbers found for this filter.',
    hintNote:
      'Tip: "Send Group SMS to All" opens your phone SMS app with every selected number and the notice pre-filled. To create a WhatsApp Broadcast list, download the ".vcf" file once and import into Contacts.',
    shareFallbackMsg: 'Direct share is unavailable here — message copied instead.',
    showContactsBtn: 'Show / Pick Contacts',
    hideContactsBtn: 'Hide List',
    resetSentBtn: 'Reset Sent',
  },
};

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

function cleanVcfValue(value: string): string {
  return value.replace(/[\r\n;,]/g, ' ').trim();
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
    const header = `${priorityTag}${notice.title}\n${mt.noticeCategories[notice.category]} · ${dateLabel}`;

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

  return `${bismillah}\n${madrasahName}\n\n${guardianGreeting}\n\n\n\n${closing}`;
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      return document.execCommand('copy');
    } finally {
      document.body.removeChild(textarea);
    }
  }
}

export const SendMessageModal: React.FC<SendMessageModalProps> = ({
  lang,
  t,
  profile,
  students,
  notices,
  initialNotice = null,
  initialMode = 'broadcast',
  onOpenVoiceNotice,
  onClose,
}) => {
  const b = BROADCAST_UI[lang];

  const [mode, setMode] = useState<SendMode>(initialMode);
  const [classFilter, setClassFilter] = useState<'all' | ClassId>('all');
  const [excludedKeys, setExcludedKeys] = useState<Set<string>>(() => new Set());
  const [sentKeys, setSentKeys] = useState<Set<string>>(() => new Set());
  const [showContactsList, setShowContactsList] = useState(false);

  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [msgLang, setMsgLang] = useState<Language>(lang);
  const [template, setTemplate] = useState<MessageTemplateType>(
    initialNotice ? 'notice' : notices.length > 0 ? 'notice' : 'custom',
  );
  const [selectedNoticeId, setSelectedNoticeId] = useState<string>(
    initialNotice?.id ?? notices[0]?.id ?? '',
  );
  const [messageText, setMessageText] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [numbersCopied, setNumbersCopied] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string>('');
  const [phoneError, setPhoneError] = useState(false);

  // Deduplicated guardian contacts for the active class filter
  const guardianContacts = useMemo<GuardianContact[]>(() => {
    const map = new Map<string, GuardianContact>();
    for (const s of students) {
      if (classFilter !== 'all' && s.classId !== classFilter) continue;
      const waPhone = normalizePhoneForWhatsApp(s.phone || '');
      const smsPhone = normalizePhoneForSms(s.phone || '');
      if (waPhone.length < 6 || !smsPhone) continue;
      const existing = map.get(waPhone);
      if (existing) {
        if (!existing.studentNames.includes(s.name)) {
          existing.studentNames.push(s.name);
        }
        if (!existing.classIds.includes(s.classId)) {
          existing.classIds.push(s.classId);
        }
      } else {
        map.set(waPhone, {
          key: waPhone,
          phoneRaw: s.phone,
          smsPhone,
          waPhone,
          guardianName: s.guardianName || s.name,
          studentNames: [s.name],
          classIds: [s.classId],
        });
      }
    }
    return Array.from(map.values());
  }, [students, classFilter]);

  const selectedContacts = useMemo(
    () => guardianContacts.filter((c) => !excludedKeys.has(c.key)),
    [guardianContacts, excludedKeys],
  );

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedStudentId) ?? null,
    [students, selectedStudentId],
  );

  const selectedNotice = useMemo(
    () => notices.find((n) => n.id === selectedNoticeId) ?? null,
    [notices, selectedNoticeId],
  );

  const handleSelectStudent = (studentId: string) => {
    setSelectedStudentId(studentId);
    const found = students.find((s) => s.id === studentId);
    if (found) {
      setPhone(found.phone);
      setPhoneError(false);
    }
  };

  useEffect(() => {
    setMessageText(
      buildMessageText({
        msgLang,
        template,
        profile,
        student: mode === 'single' ? selectedStudent : null,
        notice: selectedNotice,
      }),
    );
  }, [msgLang, template, profile, selectedStudent, selectedNotice, mode]);

  const showTempFeedback = (msg: string) => {
    setFeedbackMsg(msg);
    window.setTimeout(() => setFeedbackMsg(''), 3000);
  };

  const handleCopy = async () => {
    const ok = await copyToClipboard(messageText);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    }
  };

  const handleCopyAllNumbers = async () => {
    if (selectedContacts.length === 0) return;
    const joined = selectedContacts.map((c) => c.smsPhone).join(', ');
    const ok = await copyToClipboard(joined);
    if (ok) {
      setNumbersCopied(true);
      window.setTimeout(() => setNumbersCopied(false), 2400);
    }
  };

  const handleShare = async () => {
    const title = selectedNotice?.title ?? (lang === 'bn' ? profile.nameBn : profile.nameEn);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text: messageText });
        return;
      } catch {
        // User cancelled or share blocked — fall through silently if AbortError
        return;
      }
    }
    await copyToClipboard(messageText);
    showTempFeedback(b.shareFallbackMsg);
  };

  const handleExportVcf = () => {
    if (selectedContacts.length === 0) return;
    const orgName = cleanVcfValue(profile.nameBn);
    const vcards = selectedContacts.map((c) => {
      const fn = cleanVcfValue(`${c.guardianName} (${c.studentNames.join(', ')})`);
      const tel = c.waPhone.startsWith('880') ? `+${c.waPhone}` : c.smsPhone;
      return [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `FN:${fn}`,
        `ORG:${orgName}`,
        `TEL;TYPE=CELL:${tel}`,
        'END:VCARD',
      ].join('\r\n');
    });
    const blob = new Blob([vcards.join('\r\n') + '\r\n'], {
      type: 'text/vcard;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sumaiya-guardians-${classFilter}.vcf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    showTempFeedback(b.vcfDownloaded);
  };

  const toggleContact = (key: string) => {
    setExcludedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const selectAllVisible = () => {
    setExcludedKeys((prev) => {
      const next = new Set(prev);
      for (const c of guardianContacts) next.delete(c.key);
      return next;
    });
  };

  const clearAllVisible = () => {
    setExcludedKeys((prev) => {
      const next = new Set(prev);
      for (const c of guardianContacts) next.add(c.key);
      return next;
    });
  };

  const markSent = (key: string) => {
    setSentKeys((prev) => {
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  };

  const encodedMsg = encodeURIComponent(messageText);

  // Single mode links
  const waDigits = normalizePhoneForWhatsApp(phone);
  const smsNumber = normalizePhoneForSms(phone);
  const hasPhone = waDigits.length >= 6;

  // Broadcast 1-click Group SMS link
  const groupSmsNumbers = selectedContacts.map((c) => c.smsPhone).join(',');
  const hasGroupContacts = selectedContacts.length > 0;
  const groupSmsHref = hasGroupContacts ? `sms:${groupSmsNumbers}?body=${encodedMsg}` : '#';

  const handleExternalClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!hasPhone) {
      e.preventDefault();
      setPhoneError(true);
    } else {
      setPhoneError(false);
    }
  };

  const handleGroupSmsClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!hasGroupContacts) {
      e.preventDefault();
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
        className="animate-sheet-up max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#D7E5E2] sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#EBF3F1] pb-3">
          <div className="flex items-center gap-2 min-w-0">
            <Send className="h-5 w-5 shrink-0 text-[#0F5C5C]" />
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

        {/* Mode Switcher: All Guardians (1-Click) vs Single Guardian */}
        <div className="mt-3.5 grid grid-cols-2 gap-1.5 rounded-xl bg-[#EBF5F2] p-1">
          <button
            type="button"
            onClick={() => setMode('broadcast')}
            className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-bold transition-colors ${
              mode === 'broadcast'
                ? 'bg-[#0F5C5C] text-white shadow-sm'
                : 'text-[#315050] hover:bg-white/70'
            }`}
          >
            <Users className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{b.tabBroadcast}</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('single')}
            className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-bold transition-colors ${
              mode === 'single'
                ? 'bg-[#0F5C5C] text-white shadow-sm'
                : 'text-[#315050] hover:bg-white/70'
            }`}
          >
            <User className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{b.tabSingle}</span>
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {/* Broadcast Filter & Count */}
          {mode === 'broadcast' && (
            <div className="rounded-xl border border-[#D4E6E1] bg-[#F4F8F7] p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <label className="mb-1 block text-[11px] font-semibold text-[#315050]">
                    {b.classFilterLabel}
                  </label>
                  <select
                    value={classFilter}
                    onChange={(e) => setClassFilter(e.target.value as 'all' | ClassId)}
                    className="min-h-[40px] w-full rounded-xl border border-[#CEE0DC] bg-white px-3 text-xs font-semibold text-[#102A2A] focus:border-[#0F5C5C] focus:outline-none"
                  >
                    <option value="all">{b.allClasses}</option>
                    {CLASS_ORDER.map((cid) => (
                      <option key={cid} value={cid}>
                        {t.classes[cid]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="text-end shrink-0 pt-4">
                  <p className="text-xs font-semibold text-[#315050]">
                    {b.selectedCountPrefix}{' '}
                    <span className="text-base font-bold text-[#0F5C5C] tabular-nums">
                      {toLocaleDigits(selectedContacts.length, lang)}
                    </span>
                    <span className="text-[#648282] tabular-nums">
                      {' / '}
                      {toLocaleDigits(guardianContacts.length, lang)}
                      {b.selectedCountUnit ? ` ${b.selectedCountUnit}` : ''}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowContactsList((v) => !v)}
                  className="text-xs font-semibold text-[#0F5C5C] underline underline-offset-2"
                >
                  {showContactsList ? b.hideContactsBtn : b.showContactsBtn}
                </button>
                <div className="flex items-center gap-2 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={selectAllVisible}
                    className="text-[#0F5C5C] hover:underline"
                  >
                    {b.selectAll}
                  </button>
                  <span className="text-[#B8CFCA]">·</span>
                  <button
                    type="button"
                    onClick={clearAllVisible}
                    className="text-[#648282] hover:underline"
                  >
                    {b.clearAll}
                  </button>
                </div>
              </div>

              {showContactsList && (
                <div className="max-h-40 overflow-y-auto rounded-lg border border-[#DCECE8] bg-white divide-y divide-[#EEF5F3]">
                  {guardianContacts.length === 0 ? (
                    <p className="p-3 text-center text-xs text-[#648282]">{b.noContacts}</p>
                  ) : (
                    guardianContacts.map((c) => {
                      const checked = !excludedKeys.has(c.key);
                      return (
                        <label
                          key={c.key}
                          className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-xs hover:bg-[#F4F8F7]"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleContact(c.key)}
                            className="h-4 w-4 accent-[#0F5C5C]"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold text-[#102A2A]">
                              {c.guardianName}
                            </p>
                            <p className="truncate text-[11px] text-[#4D6A6A]">
                              {c.studentNames.join(', ')}
                            </p>
                          </div>
                          <span dir="ltr" className="shrink-0 text-[11px] font-medium text-[#315050] tabular-nums">
                            {c.smsPhone}
                          </span>
                        </label>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          )}

          {/* Single Guardian Selector */}
          {mode === 'single' && (
            <>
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
            </>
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
                    className={`min-h-[38px] rounded-xl text-xs font-semibold transition-colors ${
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
                    className={`min-h-[38px] rounded-xl px-2 text-xs font-semibold transition-colors ${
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
                className="min-h-[42px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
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
              rows={6}
              dir={msgLang === 'ar' ? 'rtl' : 'ltr'}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 py-2.5 text-sm leading-relaxed text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
            />
          </div>

          {feedbackMsg && (
            <p className="rounded-xl bg-[#E6F4F1] px-3 py-2 text-xs font-semibold text-[#0F5C5C]">
              {feedbackMsg}
            </p>
          )}

          {/* Broadcast Mode Actions */}
          {mode === 'broadcast' ? (
            <div className="space-y-3">
              {/* Primary 1-Click Group SMS */}
              <a
                href={groupSmsHref}
                onClick={handleGroupSmsClick}
                className={`flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold text-white transition-colors ${
                  hasGroupContacts
                    ? 'bg-[#0F5C5C] hover:bg-[#0A4343]'
                    : 'cursor-not-allowed bg-[#9BB6B2]'
                }`}
              >
                <MessageSquare className="h-4.5 w-4.5 shrink-0" />
                <span>
                  {b.groupSmsBtn} ({toLocaleDigits(selectedContacts.length, lang)})
                </span>
              </a>

              {onOpenVoiceNotice && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenVoiceNotice(selectedNotice);
                  }}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#E8C5B0] bg-[#FDF2EC] px-4 text-sm font-bold text-[#B45309] transition-colors hover:bg-[#FCE6DA]"
                >
                  <PhoneCall className="h-4.5 w-4.5 shrink-0" />
                  <span>
                    {lang === 'ar'
                      ? 'إنشاء / تسجيل إشعار صوتي واتصال'
                      : lang === 'en'
                        ? 'Voice Notice (AI / Record) & Call'
                        : 'ভয়েস নোটিশ (তৈরি / রেকর্ড) ও কল'}
                  </span>
                </button>
              )}

              {/* Secondary 1-Click Share, Copy Message, Copy Numbers, Export VCF */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#15803D] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#166534]"
                >
                  <Share2 className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{b.shareBtn}</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#EBF5F2] px-3 text-xs font-semibold text-[#0F5C5C] transition-colors hover:bg-[#DCECE8]"
                >
                  {copied ? <Check className="h-3.5 w-3.5 shrink-0" /> : <Copy className="h-3.5 w-3.5 shrink-0" />}
                  <span className="truncate">{copied ? t.notices.msgCopied : t.notices.msgCopyBtn}</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyAllNumbers}
                  disabled={!hasGroupContacts}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#CEE0DC] bg-white px-3 text-xs font-semibold text-[#315050] hover:bg-[#F4F8F7] disabled:opacity-50"
                >
                  {numbersCopied ? (
                    <Check className="h-3.5 w-3.5 shrink-0 text-[#0F5C5C]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span className="truncate">
                    {numbersCopied ? b.numbersCopied : b.copyNumbersBtn}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleExportVcf}
                  disabled={!hasGroupContacts}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#CEE0DC] bg-white px-3 text-xs font-semibold text-[#315050] hover:bg-[#F4F8F7] disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{b.exportVcfBtn}</span>
                </button>
              </div>

              <p className="rounded-xl bg-[#FBF6EA] px-3 py-2 text-[11px] leading-relaxed text-[#6E521C]">
                {b.hintNote}
              </p>

              {/* Quick Sequential WhatsApp Queue */}
              {selectedContacts.length > 0 && (
                <div className="rounded-xl border border-[#DCECE8] bg-white">
                  <div className="flex items-center justify-between gap-2 border-b border-[#EEF5F3] px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#102A2A] truncate">{b.waQueueTitle}</p>
                      <p className="text-[11px] text-[#4D6A6A]">{b.waQueueHint}</p>
                    </div>
                    {sentKeys.size > 0 && (
                      <button
                        type="button"
                        onClick={() => setSentKeys(new Set())}
                        className="shrink-0 text-[11px] font-semibold text-[#0F5C5C] hover:underline"
                      >
                        {b.resetSentBtn}
                      </button>
                    )}
                  </div>
                  <div className="max-h-52 overflow-y-auto divide-y divide-[#EEF5F3]">
                    {selectedContacts.map((c) => {
                      const isSent = sentKeys.has(c.key);
                      return (
                        <div
                          key={c.key}
                          className="flex items-center justify-between gap-2 px-3.5 py-2"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-[#102A2A]">
                              {c.guardianName}
                            </p>
                            <p className="truncate text-[11px] text-[#4D6A6A]">
                              {c.studentNames.join(', ')} ·{' '}
                              <span dir="ltr" className="inline-block tabular-nums">
                                {c.smsPhone}
                              </span>
                            </p>
                          </div>
                          <a
                            href={`https://wa.me/${c.waPhone}?text=${encodedMsg}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => markSent(c.key)}
                            className={`inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold transition-colors ${
                              isSent
                                ? 'bg-[#E6F4F1] text-[#0F5C5C]'
                                : 'bg-[#15803D] text-white hover:bg-[#166534]'
                            }`}
                          >
                            {isSent ? (
                              <Check className="h-3.5 w-3.5 shrink-0" />
                            ) : (
                              <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                            )}
                            <span>{isSent ? b.sentLabel : 'WhatsApp'}</span>
                          </a>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Single Guardian Actions: Copy, WhatsApp, SMS */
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
          )}
        </div>
      </div>
    </div>
  );
};
