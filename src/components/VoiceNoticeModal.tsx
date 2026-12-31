import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Download,
  Loader2,
  Mic,
  Phone,
  PhoneCall,
  RotateCcw,
  Share2,
  Sparkles,
  Square,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import type { ClassId, Language, MadrasahProfile, Notice, Student } from '../types';
import { toLocaleDigits, type TranslationDict } from '../i18n';

interface VoiceNoticeModalProps {
  lang: Language;
  t: TranslationDict;
  profile: MadrasahProfile;
  students: Student[];
  notices: Notice[];
  initialNotice?: Notice | null;
  onClose: () => void;
}

type VoiceMode = 'ai' | 'mic';
type VoiceChoice = 'Charon' | 'Puck' | 'Kore';

interface GuardianCallContact {
  key: string;
  phone: string;
  displayPhone: string;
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

const UI_COPY: Record<
  Language,
  {
    modalTitle: string;
    subtitle: string;
    tabAi: string;
    tabMic: string;
    noticeScriptLabel: string;
    noNoticeOption: string;
    scriptTextLabel: string;
    scriptPlaceholder: string;
    speechLangLabel: string;
    voiceStyleLabel: string;
    voiceCharon: string;
    voicePuck: string;
    voiceKore: string;
    generateBtn: string;
    generatingBtn: string;
    generatedReady: string;
    charLimitHint: string;
    emptyTextError: string;
    recordStart: string;
    recordStop: string;
    recordingNow: string;
    reRecord: string;
    downloadAudio: string;
    shareAudio: string;
    micUnsupported: string;
    micDenied: string;
    shareUnsupported: string;
    audioDownloaded: string;
    maxDurationHint: string;
    classFilterLabel: string;
    allClasses: string;
    guardiansLabel: string;
    calledLabel: string;
    callBtn: string;
    callQueueTitle: string;
    callQueueHint: string;
    resetCalled: string;
    exportNumbersBtn: string;
    numbersExported: string;
    noContacts: string;
    autoCallNoticeTitle: string;
    autoCallNoticeBody: string;
    selectAll: string;
    clearAll: string;
  }
> = {
  bn: {
    modalTitle: 'ভয়েস নোটিশ ও গার্ডিয়ান কল',
    subtitle: 'শুদ্ধ কণ্ঠে নোটিশ তৈরি করুন বা নিজে রেকর্ড করে পাঠান',
    tabAi: 'শুদ্ধ কণ্ঠে তৈরি করুন',
    tabMic: 'নিজে রেকর্ড করুন',
    noticeScriptLabel: 'সংরক্ষিত নোটিশ নির্বাচন করুন (ঐচ্ছিক)',
    noNoticeOption: 'নিজে নতুন লেখা লিখুন',
    scriptTextLabel: 'যে লেখা বা নোটিশটি শোনানো হবে',
    scriptPlaceholder: 'আসসালামু আলাইকুম। সম্মানিত অভিভাবকবৃন্দ, আগামীকাল...',
    speechLangLabel: 'পড়ার ভাষা',
    voiceStyleLabel: 'কণ্ঠস্বর নির্বাচন করুন',
    voiceCharon: 'পুরুষ (গম্ভীর ও মার্জিত)',
    voicePuck: 'পুরুষ (স্পষ্ট ও প্রাঞ্জল)',
    voiceKore: 'নারী (নম্র ও মার্জিত)',
    generateBtn: 'মার্জিত কণ্ঠে ভয়েস তৈরি করুন',
    generatingBtn: 'ভয়েস অডিও তৈরি হচ্ছে...',
    generatedReady: 'ভয়েস নোটিশ তৈরি হয়েছে! নিচে শুনে দেখুন, ডাউনলোড বা শেয়ার করুন।',
    charLimitHint: 'সর্বোচ্চ ২,৫০০ অক্ষর।',
    emptyTextError: 'অনুগ্রহ করে নোটিশ নির্বাচন করুন অথবা কিছু লেখা লিখুন।',
    recordStart: 'নিজের কণ্ঠে রেকর্ড শুরু করুন',
    recordStop: 'রেকর্ড থামান',
    recordingNow: 'রেকর্ড চলছে...',
    reRecord: 'আবার তৈরি / রেকর্ড',
    downloadAudio: 'অডিও ডাউনলোড',
    shareAudio: 'WhatsApp/গ্রুপে পাঠান',
    micUnsupported: 'এই ব্রাউজারে অডিও রেকর্ডিং সাপোর্ট করছে না। Chrome/Safari ব্যবহার করুন।',
    micDenied: 'মাইক্রোফোন ব্যবহারের অনুমতি পাওয়া যায়নি। ব্রাউজার সেটিংস থেকে অনুমতি দিন।',
    shareUnsupported: 'সরাসরি অডিও শেয়ার চালু নেই—অডিওটি ডাউনলোড করে WhatsApp-এ পাঠান।',
    audioDownloaded: 'অডিও ফাইল ডাউনলোড হয়েছে!',
    maxDurationHint: 'সর্বোচ্চ ৩ মিনিট রেকর্ড করা যাবে।',
    classFilterLabel: 'শ্রেণি নির্বাচন',
    allClasses: 'সকল শ্রেণি',
    guardiansLabel: 'অভিভাবক',
    calledLabel: 'কল হয়েছে',
    callBtn: 'কল করুন',
    callQueueTitle: 'অভিভাবকদের কল তালিকা (মাদরাসার সিম থেকে)',
    callQueueHint: 'প্রতিটি বাটনে ট্যাপ করলে সরাসরি আপনার ফোন থেকে কল যাবে এবং চিহ্ন থাকবে।',
    resetCalled: 'চিহ্ন রিসেট',
    exportNumbersBtn: 'নম্বর তালিকা (.txt)',
    numbersExported: 'নম্বর ফাইল ডাউনলোড হয়েছে!',
    noContacts: 'এই শ্রেণিতে কোনো বৈধ ফোন নম্বর নেই।',
    autoCallNoticeTitle: 'টিপস',
    autoCallNoticeBody:
      'তৈরি করা .wav অডিওটি WhatsApp/গ্রুপে পাঠাতে পারবেন, অথবা নম্বর তালিকা (.txt) সহ যেকোনো Voice Broadcast / OBD সার্ভিসে আপলোড করে এক ক্লিকে সবার ফোনে শোনাতে পারবেন।',
    selectAll: 'সব সিলেক্ট',
    clearAll: 'বাতিল',
  },
  ar: {
    modalTitle: 'إشعار صوتي واتصال بأولياء الأمور',
    subtitle: 'أنشئ إشعاراً بصوت رصين أو سجّل صوتك وأرسله',
    tabAi: 'توليد بصوت واضح',
    tabMic: 'تسجيل بصوتك',
    noticeScriptLabel: 'اختيار إشعار محفوظ (اختياري)',
    noNoticeOption: 'كتابة نص جديد',
    scriptTextLabel: 'النص الذي سيتم قراءته',
    scriptPlaceholder: 'السلام عليكم ورحمة الله وبركاته، أولياء الأمور الكرام...',
    speechLangLabel: 'لغة القراءة',
    voiceStyleLabel: 'اختيار الصوت',
    voiceCharon: 'رجل (هادئ ورصين)',
    voicePuck: 'رجل (واضح ومهذب)',
    voiceKore: 'امرأة (لطيف ورصين)',
    generateBtn: 'توليد الإشعار الصوتي',
    generatingBtn: 'جارٍ توليد الصوت...',
    generatedReady: 'تم توليد الصوت بنجاح! استمع إليه أو نزّله أو شاركه.',
    charLimitHint: 'الحد الأقصى ٢٥٠٠ حرف.',
    emptyTextError: 'يرجى اختيار إشعار أو كتابة نص أولاً.',
    recordStart: 'بدء تسجيل الصوت',
    recordStop: 'إيقاف التسجيل',
    recordingNow: 'جارٍ التسجيل...',
    reRecord: 'إعادة',
    downloadAudio: 'تنزيل الصوت',
    shareAudio: 'إرسال عبر واتساب/مجموعة',
    micUnsupported: 'هذا المتصفح لا يدعم تسجيل الصوت. استخدم Chrome أو Safari.',
    micDenied: 'تم رفض إذن الميكروفون. يرجى السماح من إعدادات المتصفح.',
    shareUnsupported: 'المشاركة المباشرة غير متاحة — نزّل الملف وأرسله عبر واتساب.',
    audioDownloaded: 'تم تنزيل الملف الصوتي!',
    maxDurationHint: 'الحد الأقصى للتسجيل ٣ دقائق.',
    classFilterLabel: 'تصفية حسب الصف',
    allClasses: 'جميع الصفوف',
    guardiansLabel: 'ولي أمر',
    calledLabel: 'تم الاتصال',
    callBtn: 'اتصال',
    callQueueTitle: 'قائمة الاتصال السريع',
    callQueueHint: 'اضغط على اتصال لطلب الرقم مباشرة من هاتفك وتمييزه.',
    resetCalled: 'إعادة التعيين',
    exportNumbersBtn: 'تنزيل الأرقام (.txt)',
    numbersExported: 'تم تنزيل ملف الأرقام!',
    noContacts: 'لا توجد أرقام هواتف صالحة في هذا الصف.',
    autoCallNoticeTitle: 'ملاحظة',
    autoCallNoticeBody:
      'يمكنك إرسال ملف الصوت (.wav) عبر واتساب مباشرة، أو رفعه مع قائمة الأرقام (.txt) إلى خدمة بث صوتي (OBD) للاتصال الجماعي.',
    selectAll: 'تحديد الكل',
    clearAll: 'إلغاء الكل',
  },
  en: {
    modalTitle: 'Voice Notice & Guardian Call',
    subtitle: 'Generate a polished spoken notice or record your own voice',
    tabAi: 'Generate Clear Voice',
    tabMic: 'Record My Voice',
    noticeScriptLabel: 'Saved Notice (Optional)',
    noNoticeOption: 'Write custom text',
    scriptTextLabel: 'Text or Notice to Read Aloud',
    scriptPlaceholder: 'Assalamu Alaikum. Dear guardians, please be informed that...',
    speechLangLabel: 'Speech Language',
    voiceStyleLabel: 'Voice Style',
    voiceCharon: 'Male (Calm & Dignified)',
    voicePuck: 'Male (Clear & Polite)',
    voiceKore: 'Female (Gentle & Polite)',
    generateBtn: 'Generate Polished Voice Notice',
    generatingBtn: 'Generating voice audio...',
    generatedReady: 'Voice notice is ready! Preview, download, or share below.',
    charLimitHint: 'Maximum 2,500 characters.',
    emptyTextError: 'Please select a notice or enter text first.',
    recordStart: 'Start Voice Recording',
    recordStop: 'Stop Recording',
    recordingNow: 'Recording...',
    reRecord: 'New / Re-record',
    downloadAudio: 'Download Audio',
    shareAudio: 'Share to WhatsApp/Group',
    micUnsupported: 'Audio recording is not supported in this browser. Try Chrome or Safari.',
    micDenied: 'Microphone permission was denied. Please enable it in browser settings.',
    shareUnsupported: 'Direct audio sharing is unavailable — download the file and share in WhatsApp.',
    audioDownloaded: 'Audio file downloaded!',
    maxDurationHint: 'Maximum recording length is 3 minutes.',
    classFilterLabel: 'Class Filter',
    allClasses: 'All Classes',
    guardiansLabel: 'guardians',
    calledLabel: 'Called',
    callBtn: 'Call',
    callQueueTitle: 'Quick Guardian Call Queue',
    callQueueHint: 'Tap Call to dial straight from your phone and track who has been notified.',
    resetCalled: 'Reset',
    exportNumbersBtn: 'Export Numbers (.txt)',
    numbersExported: 'Numbers file downloaded!',
    noContacts: 'No valid guardian phone numbers found for this class.',
    autoCallNoticeTitle: 'Tip',
    autoCallNoticeBody:
      'Share the generated .wav audio directly to WhatsApp/groups, or upload it alongside the exported numbers (.txt) to any Voice Broadcast / OBD provider.',
    selectAll: 'Select All',
    clearAll: 'Clear',
  },
};

const MAX_RECORD_SECONDS = 180;
const MAX_TTS_CHARS = 2500;

function normalizeTel(raw: string): string {
  return raw.replace(/[^\d+]/g, '');
}

function normalizeKey(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('01') && digits.length === 11) return `88${digits}`;
  return digits;
}

function pickSupportedMimeType(): { mimeType: string; ext: string } {
  if (typeof MediaRecorder === 'undefined') return { mimeType: '', ext: 'webm' };
  const candidates: Array<{ mimeType: string; ext: string }> = [
    { mimeType: 'audio/mp4', ext: 'm4a' },
    { mimeType: 'audio/webm;codecs=opus', ext: 'webm' },
    { mimeType: 'audio/webm', ext: 'webm' },
    { mimeType: 'audio/ogg;codecs=opus', ext: 'ogg' },
  ];
  for (const c of candidates) {
    if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return { mimeType: '', ext: 'webm' };
}

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function buildSpokenScript(notice: Notice, profile: MadrasahProfile, speechLang: Language): string {
  if (speechLang === 'ar') {
    return `السلام عليكم ورحمة الله وبركاته.\nإعلان من ${profile.nameAr}.\n${notice.title}.\n${notice.body}\nجزاكم الله خيراً.`;
  }
  if (speechLang === 'en') {
    return `Assalamu Alaikum.\nNotice from ${profile.nameEn}.\n${notice.title}.\n${notice.body}\nJazakAllahu Khairan.`;
  }
  return `আসসালামু আলাইকুম।\n${profile.nameBn} থেকে একটি জরুরি নোটিশ জানানো যাচ্ছে।\n${notice.title}।\n${notice.body}\nজাযাকাল্লাহু খাইরান।`;
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

export const VoiceNoticeModal: React.FC<VoiceNoticeModalProps> = ({
  lang,
  t,
  profile,
  students,
  notices,
  initialNotice = null,
  onClose,
}) => {
  const c = UI_COPY[lang];

  const [mode, setMode] = useState<VoiceMode>('ai');
  const [speechLang, setSpeechLang] = useState<Language>(lang);
  const [voiceChoice, setVoiceChoice] = useState<VoiceChoice>('Charon');
  const [selectedNoticeId, setSelectedNoticeId] = useState<string>(
    initialNotice?.id ?? notices[0]?.id ?? '',
  );
  const [scriptText, setScriptText] = useState<string>(() => {
    const startNotice = initialNotice ?? notices[0] ?? null;
    return startNotice ? buildSpokenScript(startNotice, profile, lang) : '';
  });
  const [generating, setGenerating] = useState(false);

  const [classFilter, setClassFilter] = useState<'all' | ClassId>('all');
  const [excludedKeys, setExcludedKeys] = useState<Set<string>>(() => new Set());
  const [calledKeys, setCalledKeys] = useState<Set<string>>(() => new Set());

  // Recording & output audio state
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioExt, setAudioExt] = useState<string>('wav');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [feedback, setFeedback] = useState<string>('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const audioUrlRef = useRef<string | null>(null);

  const selectedNotice = useMemo(
    () => notices.find((n) => n.id === selectedNoticeId) ?? null,
    [notices, selectedNoticeId],
  );

  const guardianContacts = useMemo<GuardianCallContact[]>(() => {
    const map = new Map<string, GuardianCallContact>();
    for (const s of students) {
      if (classFilter !== 'all' && s.classId !== classFilter) continue;
      const key = normalizeKey(s.phone || '');
      const phone = normalizeTel(s.phone || '');
      if (key.length < 6 || !phone) continue;
      const existing = map.get(key);
      if (existing) {
        if (!existing.studentNames.includes(s.name)) existing.studentNames.push(s.name);
        if (!existing.classIds.includes(s.classId)) existing.classIds.push(s.classId);
      } else {
        map.set(key, {
          key,
          phone,
          displayPhone: s.phone,
          guardianName: s.guardianName || s.name,
          studentNames: [s.name],
          classIds: [s.classId],
        });
      }
    }
    return Array.from(map.values());
  }, [students, classFilter]);

  const selectedContacts = useMemo(
    () => guardianContacts.filter((g) => !excludedKeys.has(g.key)),
    [guardianContacts, excludedKeys],
  );

  const calledCount = useMemo(
    () => selectedContacts.filter((g) => calledKeys.has(g.key)).length,
    [selectedContacts, calledKeys],
  );

  const stopTracks = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((tr) => tr.stop());
      mediaStreamRef.current = null;
    }
  };

  useEffect(() => {
    audioUrlRef.current = audioUrl;
  }, [audioUrl]);

  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore stop errors on unmount
        }
      }
      stopTracks();
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
      }
    };
  }, []);

  const showTempFeedback = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(''), 4000);
  };

  const clearAudio = () => {
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
    }
    setAudioUrl(null);
    setAudioBlob(null);
    setElapsedSec(0);
    setErrorMsg('');
  };

  const handleSelectNotice = (noticeId: string) => {
    setSelectedNoticeId(noticeId);
    const found = notices.find((n) => n.id === noticeId) ?? null;
    if (found) {
      setScriptText(buildSpokenScript(found, profile, speechLang));
    }
    setErrorMsg('');
  };

  const handleChangeSpeechLang = (nextLang: Language) => {
    setSpeechLang(nextLang);
    if (selectedNotice) {
      setScriptText(buildSpokenScript(selectedNotice, profile, nextLang));
    }
  };

  const handleGenerateAiVoice = async () => {
    const cleanText = scriptText.trim();
    if (!cleanText) {
      setErrorMsg(c.emptyTextError);
      return;
    }
    if (cleanText.length > MAX_TTS_CHARS) {
      setErrorMsg(c.charLimitHint);
      return;
    }

    setGenerating(true);
    setErrorMsg('');
    setFeedback('');

    try {
      const isNativeShell =
        typeof window !== 'undefined' &&
        Boolean(
          (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.(),
        );
      const ttsEndpoint = isNativeShell
        ? 'https://sumaiya-madrasah.vercel.app/api/tts'
        : '/api/tts';
      const response = await fetch(ttsEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: cleanText,
          voice: voiceChoice,
          language: speechLang,
        }),
      });

      const contentType = response.headers.get('content-type') ?? '';
      if (!contentType.includes('application/json')) {
        throw new Error(
          lang === 'ar'
            ? 'خدمة توليد الصوت غير متاحة على هذا الرابط حالياً.'
            : lang === 'en'
              ? 'Voice generation server route is not available on this host yet.'
              : 'এই লিংকে ভয়েস তৈরির সার্ভার রুট এখনো সক্রিয় নয়।',
        );
      }

      const data = (await response.json()) as {
        audioBase64?: string;
        mimeType?: string;
        error?: string;
        code?: string;
      };

      if (!response.ok || !data.audioBase64) {
        if (data.code === 'MISSING_API_KEY') {
          throw new Error(
            lang === 'ar'
              ? 'خدمة توليد الصوت غير مفعّلة بعد.'
              : lang === 'en'
                ? 'Voice generation service is not configured yet.'
                : 'ভয়েস তৈরির সার্ভিসটি এখনো কনফিগার করা হয়নি।',
          );
        }
        if (data.code === 'INVALID_API_KEY') {
          throw new Error(
            lang === 'ar'
              ? 'مفتاح الصوت (GEMINI_API_KEY) غير صالح في الخادم. يرجى تحديثه وإعادة النشر.'
              : lang === 'en'
                ? 'The Gemini API key on the server is invalid. Please update GEMINI_API_KEY and redeploy.'
                : 'সার্ভারে দেওয়া ভয়েস API কী (GEMINI_API_KEY) সঠিক নয় বা মেয়াদ শেষ। Vercel-এ সঠিক কী বসিয়ে Redeploy করুন।',
          );
        }
        if (data.code === 'PERMISSION_DENIED') {
          throw new Error(
            lang === 'ar'
              ? 'مفتاح الصوت لا يملك الصلاحية المطلوبة.'
              : lang === 'en'
                ? 'Voice API key does not have permission for this request.'
                : 'ভয়েস API কী-তে অনুমতি নেই। সঠিক কী ব্যবহার করে আবার Redeploy করুন।',
          );
        }
        if (data.code === 'RESOURCE_EXHAUSTED') {
          throw new Error(
            lang === 'ar'
              ? 'تم بلوغ حد الاستخدام المؤقت لتوليد الصوت. حاول بعد قليل.'
              : lang === 'en'
                ? 'Voice generation quota reached. Please try again shortly.'
                : 'ভয়েস তৈরির সীমা আপাতত শেষ হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।',
          );
        }
        throw new Error(
          data.error ||
            (lang === 'ar'
              ? 'تعذر توليد الصوت حالياً.'
              : lang === 'en'
                ? 'Unable to generate voice audio right now.'
                : 'এই মুহূর্তে ভয়েস অডিও তৈরি করা যায়নি। আবার চেষ্টা করুন।'),
        );
      }

      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
      const mimeType = data.mimeType || 'audio/wav';
      const blob = base64ToBlob(data.audioBase64, mimeType);
      const url = URL.createObjectURL(blob);
      setAudioExt(mimeType.includes('mp3') ? 'mp3' : mimeType.includes('ogg') ? 'ogg' : 'wav');
      setAudioBlob(blob);
      setAudioUrl(url);
      showTempFeedback(c.generatedReady);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : lang === 'ar'
            ? 'تعذر توليد الصوت.'
            : lang === 'en'
              ? 'Failed to generate voice.'
              : 'ভয়েস তৈরি করতে সমস্যা হয়েছে।',
      );
    } finally {
      setGenerating(false);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore
      }
    }
    stopTracks();
    setIsRecording(false);
  };

  const startRecording = async () => {
    setErrorMsg('');
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setErrorMsg(c.micUnsupported);
      return;
    }

    try {
      clearAudio();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const { mimeType, ext } = pickSupportedMimeType();
      setAudioExt(ext);
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };
      recorder.onstop = () => {
        const finalMime = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: finalMime });
        if (blob.size > 0) {
          const url = URL.createObjectURL(blob);
          setAudioBlob(blob);
          setAudioUrl(url);
        }
        stopTracks();
        setIsRecording(false);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setElapsedSec(0);

      let seconds = 0;
      timerRef.current = window.setInterval(() => {
        seconds += 1;
        setElapsedSec(seconds);
        if (seconds >= MAX_RECORD_SECONDS) {
          stopRecording();
        }
      }, 1000);
    } catch {
      stopTracks();
      setIsRecording(false);
      setErrorMsg(c.micDenied);
    }
  };

  const getAudioFileName = () => {
    const slug = (selectedNotice?.date ?? new Date().toISOString().slice(0, 10)).replace(/[^0-9-]/g, '');
    return `sumaiya-voice-notice-${slug}.${audioExt}`;
  };

  const handleDownloadAudio = () => {
    if (!audioBlob || !audioUrl) return;
    const link = document.createElement('a');
    link.href = audioUrl;
    link.download = getAudioFileName();
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showTempFeedback(c.audioDownloaded);
  };

  const handleShareAudio = async () => {
    if (!audioBlob) return;
    const title = selectedNotice?.title ?? profile.nameBn;
    const fileName = getAudioFileName();
    const audioFile = new File([audioBlob], fileName, {
      type: audioBlob.type || 'audio/wav',
    });

    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [audioFile] }) &&
      typeof navigator.share === 'function'
    ) {
      try {
        await navigator.share({
          title,
          text: `${profile.nameBn} — ${title}`,
          files: [audioFile],
        });
        return;
      } catch {
        return;
      }
    }

    handleDownloadAudio();
    showTempFeedback(c.shareUnsupported);
  };

  const handleExportNumbers = () => {
    if (selectedContacts.length === 0) return;
    const lines = selectedContacts.map((g) => g.phone);
    const blob = new Blob([lines.join('\r\n') + '\r\n'], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sumaiya-guardian-numbers-${classFilter}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    showTempFeedback(c.numbersExported);
  };

  const markCalled = (key: string) => {
    setCalledKeys((prev) => {
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  };

  const toggleExcluded = (key: string) => {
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
      for (const g of guardianContacts) next.delete(g.key);
      return next;
    });
  };

  const clearAllVisible = () => {
    setExcludedKeys((prev) => {
      const next = new Set(prev);
      for (const g of guardianContacts) next.add(g.key);
      return next;
    });
  };

  const switchMode = (next: VoiceMode) => {
    if (next === mode) return;
    if (isRecording) stopRecording();
    setMode(next);
    setErrorMsg('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      onClick={() => {
        if (!isRecording && !generating) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="animate-sheet-up max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#D7E5E2] sm:hidden" />

        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#EBF3F1] pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F4F1] text-[#0F5C5C]">
              <PhoneCall className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-[#102A2A] truncate sm:text-lg">
                {c.modalTitle}
              </h3>
              <p className="text-xs text-[#4D6A6A]">{c.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopRecording();
              onClose();
            }}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#4D6A6A] hover:bg-[#EBF5F2]"
            aria-label={t.close}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Switcher: AI Clear Voice vs Mic Record */}
        <div className="mt-3.5 grid grid-cols-2 gap-1.5 rounded-xl bg-[#EBF5F2] p-1">
          <button
            type="button"
            onClick={() => switchMode('ai')}
            className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-bold transition-colors ${
              mode === 'ai'
                ? 'bg-[#0F5C5C] text-white shadow-sm'
                : 'text-[#315050] hover:bg-white/70'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{c.tabAi}</span>
          </button>
          <button
            type="button"
            onClick={() => switchMode('mic')}
            className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-bold transition-colors ${
              mode === 'mic'
                ? 'bg-[#0F5C5C] text-white shadow-sm'
                : 'text-[#315050] hover:bg-white/70'
            }`}
          >
            <Mic className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{c.tabMic}</span>
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {/* Notice picker */}
          {notices.length > 0 && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#315050]">
                {c.noticeScriptLabel}
              </label>
              <select
                value={selectedNoticeId}
                onChange={(e) => handleSelectNotice(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
              >
                <option value="">{c.noNoticeOption}</option>
                {notices.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* AI Voice Generation Panel */}
          {mode === 'ai' && (
            <div className="rounded-2xl border border-[#D4E6E1] bg-[#F7FBFA] p-4 space-y-3">
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-[#315050]">
                    {c.scriptTextLabel}
                  </label>
                  <span className="text-[11px] text-[#648282] tabular-nums">
                    {toLocaleDigits(scriptText.length, lang)} / {toLocaleDigits(MAX_TTS_CHARS, lang)}
                  </span>
                </div>
                <textarea
                  rows={4}
                  maxLength={MAX_TTS_CHARS}
                  dir={speechLang === 'ar' ? 'rtl' : 'ltr'}
                  value={scriptText}
                  onChange={(e) => setScriptText(e.target.value)}
                  placeholder={c.scriptPlaceholder}
                  className="w-full rounded-xl border border-[#CEE0DC] bg-white px-3.5 py-2.5 text-sm leading-relaxed text-[#102A2A] focus:border-[#0F5C5C] focus:outline-none"
                />
                {speechLang === 'bn' && (
                  <p className="mt-1 text-[11px] text-[#5B7777]">
                    (রা.), (সা.), (আ.), তাং, নং, তারিখ, সময় ও টাকার চিহ্ন (৳) স্বয়ংক্রিয়ভাবে শুদ্ধ করে পড়া হবে।
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#315050]">
                    {c.speechLangLabel}
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {([
                      { id: 'bn', label: 'বাংলা' },
                      { id: 'ar', label: 'العربية' },
                      { id: 'en', label: 'English' },
                    ] as Array<{ id: Language; label: string }>).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleChangeSpeechLang(opt.id)}
                        className={`min-h-[38px] rounded-xl text-xs font-semibold transition-colors ${
                          speechLang === opt.id
                            ? 'bg-[#0F5C5C] text-white'
                            : 'bg-white border border-[#CEE0DC] text-[#315050] hover:bg-[#EBF5F2]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#315050]">
                    {c.voiceStyleLabel}
                  </label>
                  <select
                    value={voiceChoice}
                    onChange={(e) => setVoiceChoice(e.target.value as VoiceChoice)}
                    className="min-h-[38px] w-full rounded-xl border border-[#CEE0DC] bg-white px-3 text-xs font-semibold text-[#102A2A] focus:border-[#0F5C5C] focus:outline-none"
                  >
                    <option value="Charon">{c.voiceCharon}</option>
                    <option value="Puck">{c.voicePuck}</option>
                    <option value="Kore">{c.voiceKore}</option>
                  </select>
                </div>
              </div>

              <button
                type="button"
                disabled={generating}
                onClick={() => void handleGenerateAiVoice()}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F5C5C] px-4 text-sm font-bold text-white transition-colors hover:bg-[#0A4343] disabled:opacity-65"
              >
                {generating ? (
                  <Loader2 className="h-4.5 w-4.5 animate-spin" />
                ) : (
                  <Volume2 className="h-4.5 w-4.5" />
                )}
                <span>{generating ? c.generatingBtn : c.generateBtn}</span>
              </button>
            </div>
          )}

          {/* Direct Microphone Recording Panel */}
          {mode === 'mic' && (
            <div className="rounded-2xl border border-[#D4E6E1] bg-[#F7FBFA] p-4 space-y-3">
              {selectedNotice && (
                <div className="rounded-xl border border-[#DCEAE7] bg-white px-3.5 py-2.5 text-xs text-[#315050]">
                  <p className="font-bold text-[#0F5C5C]">{selectedNotice.title}</p>
                  <p className="mt-1 whitespace-pre-line leading-relaxed">{selectedNotice.body}</p>
                </div>
              )}

              {!isRecording ? (
                <div className="flex flex-col items-center gap-2 py-2 text-center">
                  <button
                    type="button"
                    onClick={() => void startRecording()}
                    className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl bg-[#0F5C5C] px-6 text-sm font-bold text-white transition-colors hover:bg-[#0A4343] active:scale-[0.99]"
                  >
                    <Mic className="h-4.5 w-4.5" />
                    <span>{c.recordStart}</span>
                  </button>
                  <p className="text-[11px] text-[#4D6A6A]">{c.maxDurationHint}</p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3 py-2 text-center">
                  <div className="flex items-center gap-2 text-sm font-bold text-red-600">
                    <span className="h-2.5 w-2.5 rounded-full bg-red-600 animate-pulse" />
                    <span>{c.recordingNow}</span>
                    <span dir="ltr" className="font-mono tabular-nums">
                      {formatTimer(elapsedSec)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={stopRecording}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-red-600 px-6 text-sm font-bold text-white hover:bg-red-700"
                  >
                    <Square className="h-4 w-4 fill-current" />
                    <span>{c.recordStop}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Error & Feedback Messages */}
          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700" role="alert">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {feedback && (
            <div className="flex items-center gap-2 rounded-xl bg-[#E6F4F1] px-3.5 py-2.5 text-xs font-semibold text-[#0F5C5C]" role="status">
              <Check className="h-4 w-4 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}

          {/* Audio Player + Share / Download */}
          {!isRecording && audioUrl && (
            <div className="rounded-2xl border border-[#0F5C5C]/25 bg-white p-4 space-y-3 shadow-xs">
              <audio controls src={audioUrl} className="w-full" />
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => void handleShareAudio()}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#15803D] px-3 text-xs font-semibold text-white hover:bg-[#166534]"
                >
                  <Share2 className="h-4 w-4 shrink-0" />
                  <span className="truncate">{c.shareAudio}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadAudio}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#0F5C5C] px-3 text-xs font-semibold text-white hover:bg-[#0A4343]"
                >
                  <Download className="h-4 w-4 shrink-0" />
                  <span className="truncate">{c.downloadAudio} (.{audioExt})</span>
                </button>
                <button
                  type="button"
                  onClick={clearAudio}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#CEE0DC] bg-white px-3 text-xs font-semibold text-[#315050] hover:bg-[#EBF5F2]"
                >
                  <RotateCcw className="h-4 w-4 shrink-0" />
                  <span className="truncate">{c.reRecord}</span>
                </button>
              </div>
            </div>
          )}

          {/* Brief practical tip */}
          <div className="rounded-xl border border-[#E8D5A8] bg-[#FBF6EA] px-3.5 py-2 text-[11px] leading-relaxed text-[#6E521C]">
            <strong className="text-[#5A4212]">{c.autoCallNoticeTitle}: </strong>
            {c.autoCallNoticeBody}
          </div>

          {/* Class Filter & Number Export */}
          <div className="rounded-xl border border-[#D4E6E1] bg-[#F4F8F7] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-end justify-between gap-2.5">
              <div className="min-w-0 flex-1">
                <label className="mb-1 block text-[11px] font-semibold text-[#315050]">
                  {c.classFilterLabel}
                </label>
                <select
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value as 'all' | ClassId)}
                  className="min-h-[40px] w-full rounded-xl border border-[#CEE0DC] bg-white px-3 text-xs font-semibold text-[#102A2A] focus:border-[#0F5C5C] focus:outline-none"
                >
                  <option value="all">{c.allClasses}</option>
                  {CLASS_ORDER.map((cid) => (
                    <option key={cid} value={cid}>
                      {t.classes[cid]}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                disabled={selectedContacts.length === 0}
                onClick={handleExportNumbers}
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-[#0F5C5C] bg-white px-3 text-xs font-semibold text-[#0F5C5C] hover:bg-[#E6F4F1] disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{c.exportNumbersBtn}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[#315050]">
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Users className="h-3.5 w-3.5 text-[#0F5C5C]" />
                {toLocaleDigits(calledCount, lang)} / {toLocaleDigits(selectedContacts.length, lang)} {c.calledLabel} ({toLocaleDigits(guardianContacts.length, lang)} {c.guardiansLabel})
              </span>
              <div className="flex items-center gap-2">
                <button type="button" onClick={selectAllVisible} className="text-[#0F5C5C] hover:underline">
                  {c.selectAll}
                </button>
                <span className="text-[#B8CFCA]">·</span>
                <button type="button" onClick={clearAllVisible} className="text-[#648282] hover:underline">
                  {c.clearAll}
                </button>
                {calledKeys.size > 0 && (
                  <>
                    <span className="text-[#B8CFCA]">·</span>
                    <button
                      type="button"
                      onClick={() => setCalledKeys(new Set())}
                      className="text-[#B45309] hover:underline"
                    >
                      {c.resetCalled}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Guardian Call Queue */}
          <div className="rounded-xl border border-[#DCECE8] bg-white">
            <div className="border-b border-[#EEF5F3] px-3.5 py-2.5">
              <p className="text-xs font-bold text-[#102A2A]">{c.callQueueTitle}</p>
              <p className="text-[11px] text-[#4D6A6A]">{c.callQueueHint}</p>
            </div>

            {guardianContacts.length === 0 ? (
              <p className="p-4 text-center text-xs text-[#648282]">{c.noContacts}</p>
            ) : (
              <div className="max-h-56 overflow-y-auto divide-y divide-[#EEF5F3]">
                {guardianContacts.map((g) => {
                  const included = !excludedKeys.has(g.key);
                  const isCalled = calledKeys.has(g.key);
                  return (
                    <div
                      key={g.key}
                      className="flex items-center gap-2.5 px-3.5 py-2.5"
                    >
                      <input
                        type="checkbox"
                        checked={included}
                        onChange={() => toggleExcluded(g.key)}
                        className="h-4 w-4 shrink-0 accent-[#0F5C5C]"
                        aria-label={g.guardianName}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-[#102A2A]">
                          {g.guardianName}
                        </p>
                        <p className="truncate text-[11px] text-[#4D6A6A]">
                          {g.studentNames.join(', ')} ·{' '}
                          <span dir="ltr" className="inline-block tabular-nums">
                            {g.displayPhone}
                          </span>
                        </p>
                      </div>
                      <a
                        href={`tel:${g.phone}`}
                        onClick={() => markCalled(g.key)}
                        className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg px-3 text-[11px] font-semibold transition-colors ${
                          isCalled
                            ? 'bg-[#E6F4F1] text-[#0F5C5C]'
                            : 'bg-[#0F5C5C] text-white hover:bg-[#0A4343]'
                        }`}
                      >
                        {isCalled ? (
                          <Check className="h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <Phone className="h-3.5 w-3.5 shrink-0" />
                        )}
                        <span>{isCalled ? c.calledLabel : c.callBtn}</span>
                      </a>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
