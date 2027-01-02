import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Camera,
  Image as ImageIcon,
  FileUp,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Trash2,
  Edit3,
  Plus,
  Save,
  ShieldCheck,
  BookOpen,
  Crop,
  Loader2,
  RefreshCw,
  Eye,
  Database,
  History,
  FileText,
  Lock,
  Layers,
  CheckSquare,
  Square,
  Filter,
  Copy,
} from 'lucide-react';
import type { ClassId, Language, MadrasahProfile, UserRole } from '../types';
import { toLocaleDigits, type TranslationDict } from '../i18n';
import { getQpStrings } from '../i18n/questionPaperStrings';
import {
  ALL_QUESTION_TYPES,
  SUBJECT_PRESETS,
  getRecommendedQuestionTypes,
  type DifficultyLevel,
  type PaperStatus,
  type QpLanguage,
  type QpLocalUploadItem,
  type QpPermissionsConfig,
  type QpQuestion,
  type QpQuestionPaper,
  type QpReferenceTemplate,
  type QpSourcePage,
  type QpTemplateSection,
  type QualityStatus,
  type QuestionType,
  type ReferenceMode,
} from '../types/questionPaper';
import {
  DEFAULT_QP_PERMISSIONS,
  calculatePaperTotalMarks,
  calculateSectionRequiredMarks,
  callQuestionPaperApi,
  cloudDeleteBankQuestion,
  cloudDeletePaper,
  cloudDeleteSourcePage,
  cloudDeleteTemplate,
  cloudSaveBankQuestion,
  cloudSavePaper,
  cloudSaveQpPermissions,
  cloudSaveSourcePage,
  cloudSaveTemplate,
  createQpId,
  fetchAllQpFromCloud,
  loadLocalQpSnapshot,
  persistLocalQpSnapshot,
  type CloudSyncNotice,
} from '../utils/qpCloudSync';
import { QpImageEditorModal } from './qp/QpImageEditorModal';
import { QpPaperPreview } from './qp/QpPaperPreview';

type QpTab = 'sources' | 'ocr' | 'syllabus' | 'generate' | 'bank' | 'papers';

const CLASS_IDS: ClassId[] = [
  'play',
  'nursery',
  'nurani1',
  'nurani2',
  'nurani3',
  'class4',
  'class5',
  'hifz',
];

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB per page/PDF

interface QuestionPaperViewProps {
  lang: Language;
  t: TranslationDict;
  profile: MadrasahProfile;
  userRole: UserRole;
  username: string;
  onBack: () => void;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read file'));
    };
    reader.onerror = () => reject(new Error('File read error'));
    reader.readAsDataURL(file);
  });
}

function parseDataUrl(dataUrl: string): { mimeType: string; dataBase64: string } {
  const m = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!m) {
    throw new Error('Invalid file encoding');
  }
  return { mimeType: m[1], dataBase64: m[2] };
}

function qualityBadgeStyle(status: QualityStatus) {
  if (status === 'verified') return 'bg-[#E6F4F1] text-[#0F5C5C] border-[#B8D9CE]';
  if (status === 'source_missing') return 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]';
  return 'bg-[#FEF7E6] text-[#9A6700] border-[#F2D59B]';
}

function statusBadgeStyle(status: PaperStatus) {
  if (status === 'final') return 'bg-[#0F5C5C] text-white';
  if (status === 'approved') return 'bg-[#E6F4F1] text-[#0F5C5C] border border-[#B8D9CE]';
  return 'bg-[#F4F8F7] text-[#4D6A6A] border border-[#CEE0DC]';
}

export const QuestionPaperView: React.FC<QuestionPaperViewProps> = ({
  lang,
  t,
  profile,
  userRole,
  username,
  onBack,
}) => {
  const qs = getQpStrings(lang);
  const isAdmin = userRole === 'admin';
  const isTeacher = userRole === 'teacher';
  const canAuthor = isAdmin || isTeacher;

  // Persistent state (local cache + Firestore sync — NO base64 images stored!)
  const [sources, setSources] = useState<QpSourcePage[]>(() => loadLocalQpSnapshot().sources);
  const [templates, setTemplates] = useState<QpReferenceTemplate[]>(
    () => loadLocalQpSnapshot().templates,
  );
  const [bank, setBank] = useState<QpQuestion[]>(() => loadLocalQpSnapshot().bank);
  const [papers, setPapers] = useState<QpQuestionPaper[]>(() => loadLocalQpSnapshot().papers);
  const [permissions, setPermissions] = useState<QpPermissionsConfig>(
    () => loadLocalQpSnapshot().permissions || DEFAULT_QP_PERMISSIONS,
  );

  const canApprovePaper = isAdmin || (isTeacher && permissions.teachersCanApprove);
  const canDeleteBankItem = isAdmin || (isTeacher && permissions.teachersCanDeleteBank);

  const [tab, setTab] = useState<QpTab>('sources');
  const [cloudNotice, setCloudNotice] = useState<CloudSyncNotice>('ok');
  const [toast, setToast] = useState<{ kind: 'ok' | 'warn' | 'err'; text: string } | null>(null);
  const [previewPaper, setPreviewPaper] = useState<QpQuestionPaper | null>(null);

  // Local in-memory upload queue (never persisted to Firestore!)
  const [uploadQueue, setUploadQueue] = useState<QpLocalUploadItem[]>([]);
  const [uploadMetaClass, setUploadMetaClass] = useState<ClassId>('nurani1');
  const [uploadMetaSubject, setUploadMetaSubject] = useState<string>(SUBJECT_PRESETS[lang][0]);
  const [uploadMetaYear, setUploadMetaYear] = useState<string>('2027');
  const [uploadMetaChapter, setUploadMetaChapter] = useState<string>('');
  const [uploadMetaLesson, setUploadMetaLesson] = useState<string>('');
  const [editingImageItem, setEditingImageItem] = useState<QpLocalUploadItem | null>(null);
  const [ocrBusyAll, setOcrBusyAll] = useState(false);

  // Reference Exam Paper state
  const [refClass, setRefClass] = useState<ClassId>('nurani1');
  const [refSubject, setRefSubject] = useState<string>(SUBJECT_PRESETS[lang][0]);
  const [refYear, setRefYear] = useState<string>('2026');
  const [refExamType, setRefExamType] = useState<string>(
    lang === 'ar' ? 'نهائي' : lang === 'en' ? 'Annual Exam' : 'বার্ষিক পরীক্ষা',
  );
  const [refPasteText, setRefPasteText] = useState<string>('');
  const [refFile, setRefFile] = useState<{ fileName: string; dataUrl: string; isPdf: boolean } | null>(null);
  const [refBusy, setRefBusy] = useState(false);

  // Syllabus & Pattern state (draft builder)
  const [editingPaperId, setEditingPaperId] = useState<string | null>(null);
  const [paperTitle, setPaperTitle] = useState<string>(
    lang === 'ar'
      ? 'الامتحان الفصلي الأول'
      : lang === 'en'
        ? 'First Term Examination'
        : '১ম সাময়িক পরীক্ষা',
  );
  const [academicYear, setAcademicYear] = useState<string>('2027');
  const [examType, setExamType] = useState<string>(
    lang === 'ar' ? 'الامتحان الأول' : lang === 'en' ? 'First Term' : '১ম সাময়িক',
  );
  const [classId, setClassId] = useState<ClassId>('nurani1');
  const [subject, setSubject] = useState<string>(SUBJECT_PRESETS[lang][0]);
  const [selectedChapters, setSelectedChapters] = useState<string[]>([]);
  const [pageRange, setPageRange] = useState<string>('');
  const [lessonFocus, setLessonFocus] = useState<string>('');
  const [totalMarks, setTotalMarks] = useState<number>(50);
  const [duration, setDuration] = useState<string>(
    lang === 'ar' ? 'ساعتان' : lang === 'en' ? '2 Hours' : '২ ঘণ্টা',
  );
  const [paperLang, setPaperLang] = useState<QpLanguage>(lang);
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('mixed');
  const [referenceMode, setReferenceMode] = useState<ReferenceMode>('custom_structure');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [showAllTypes, setShowAllTypes] = useState<boolean>(false);
  const [sections, setSections] = useState<QpTemplateSection[]>([
    {
      id: createQpId('sec'),
      name: lang === 'ar' ? 'القسم أ' : lang === 'en' ? 'Section A' : 'ক বিভাগ',
      questionType: 'mcq',
      count: 10,
      marksPerQuestion: 1,
    },
    {
      id: createQpId('sec'),
      name: lang === 'ar' ? 'القسم ب' : lang === 'en' ? 'Section B' : 'খ বিভাগ',
      questionType: 'short',
      count: 5,
      marksPerQuestion: 4,
    },
    {
      id: createQpId('sec'),
      name: lang === 'ar' ? 'القسم ج' : lang === 'en' ? 'Section C' : 'গ বিভাগ',
      questionType: 'qa',
      count: 2,
      marksPerQuestion: 10,
    },
  ]);

  // Generation & Questions Workspace
  const [questions, setQuestions] = useState<QpQuestion[]>([]);
  const [insufficientWarnings, setInsufficientWarnings] = useState<string[]>([]);
  const [qualitySummary, setQualitySummary] = useState<string>('');
  const [genBusy, setGenBusy] = useState(false);
  const [qcBusy, setQcBusy] = useState(false);
  const [regenId, setRegenId] = useState<string | null>(null);
  const [expandedAnswerIds, setExpandedAnswerIds] = useState<Record<string, boolean>>({});
  const [editingQuestion, setEditingQuestion] = useState<QpQuestion | null>(null);
  const [historyPaper, setHistoryPaper] = useState<QpQuestionPaper | null>(null);

  // Question Bank filters
  const [bankSearch, setBankSearch] = useState('');
  const [bankClassFilter, setBankClassFilter] = useState<ClassId | 'all'>('all');
  const [bankTypeFilter, setBankTypeFilter] = useState<QuestionType | 'all'>('all');

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const refFileInputRef = useRef<HTMLInputElement | null>(null);

  const notify = (text: string, kind: 'ok' | 'warn' | 'err' = 'ok') => {
    setToast({ kind, text });
    window.setTimeout(() => setToast(null), 4000);
  };

  // Sync local cache on change
  useEffect(() => {
    persistLocalQpSnapshot({ sources, templates, bank, papers, permissions });
  }, [sources, templates, bank, papers, permissions]);

  // Fetch cloud snapshot on mount
  useEffect(() => {
    let active = true;
    void fetchAllQpFromCloud().then((res) => {
      if (!active) return;
      setCloudNotice(res.status);
      if (res.status === 'ok') {
        if (res.sources && res.sources.length > 0) {
          setSources((prev) => {
            const m = new Map<string, QpSourcePage>();
            for (const s of [...prev, ...res.sources!]) m.set(s.id, s);
            return Array.from(m.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
          });
        }
        if (res.templates && res.templates.length > 0) {
          setTemplates((prev) => {
            const m = new Map<string, QpReferenceTemplate>();
            for (const tpl of [...prev, ...res.templates!]) m.set(tpl.id, tpl);
            return Array.from(m.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
          });
        }
        if (res.bank && res.bank.length > 0) {
          setBank((prev) => {
            const m = new Map<string, QpQuestion>();
            for (const q of [...prev, ...res.bank!]) m.set(q.id, q);
            return Array.from(m.values());
          });
        }
        if (res.papers && res.papers.length > 0) {
          setPapers((prev) => {
            const m = new Map<string, QpQuestionPaper>();
            for (const p of [...prev, ...res.papers!]) m.set(p.id, p);
            return Array.from(m.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
          });
        }
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Derived helpers
  const recommendedTypes = useMemo(() => getRecommendedQuestionTypes(subject), [subject]);
  const selectableQuestionTypes = showAllTypes ? ALL_QUESTION_TYPES : recommendedTypes;

  const availableChapters = useMemo(() => {
    const set = new Set<string>();
    sources.forEach((s) => {
      if (s.chapter.trim()) set.add(s.chapter.trim());
    });
    return Array.from(set);
  }, [sources]);

  const plannedTotalMarks = useMemo(
    () =>
      sections.reduce(
        (sum, s) => sum + calculateSectionRequiredMarks(s.count, s.marksPerQuestion, s.requiredCount),
        0,
      ),
    [sections],
  );

  const selectedTotalMarks = useMemo(
    () => calculatePaperTotalMarks(questions, sections),
    [questions, sections],
  );

  const marksMatched =
    questions.length > 0 && Math.abs(selectedTotalMarks - totalMarks) < 0.01;

  const verifiedSourcesCount = useMemo(
    () => sources.filter((s) => s.verifiedByTeacher).length,
    [sources],
  );

  const filteredBank = useMemo(() => {
    const q = bankSearch.trim().toLowerCase();
    return bank.filter((item) => {
      if (bankClassFilter !== 'all' && item.classId !== bankClassFilter) return false;
      if (bankTypeFilter !== 'all' && item.type !== bankTypeFilter) return false;
      if (q) {
        const hay = `${item.questionText} ${item.subject || ''} ${item.sourceRef.chapter || ''} ${item.sourceRef.lesson || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bank, bankSearch, bankClassFilter, bankTypeFilter]);

  const activeReferenceTemplate = useMemo(
    () => templates.find((tpl) => tpl.id === selectedTemplateId),
    [templates, selectedTemplateId],
  );

  // If preview mode active, render dedicated A4 preview screen
  if (previewPaper) {
    return (
      <QpPaperPreview
        lang={lang}
        t={t}
        profile={profile}
        userRole={userRole}
        paper={previewPaper}
        onBack={() => setPreviewPaper(null)}
      />
    );
  }

  // File Selection Handlers
  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const added: QpLocalUploadItem[] = [];
    for (const file of Array.from(files)) {
      if (file.size > MAX_FILE_BYTES) {
        notify(`${file.name}: ফাইল ১০MB-এর বেশি হতে পারবে না`, 'warn');
        continue;
      }
      const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      const isImg = /^image\/(jpeg|jpg|png|webp)$/i.test(file.type);
      if (!isPdf && !isImg) {
        notify(`${file.name}: শুধু JPG, PNG, WebP অথবা PDF সমর্থিত`, 'warn');
        continue;
      }
      try {
        const dataUrl = await readFileAsDataUrl(file);
        added.push({
          id: createQpId('upl'),
          fileName: file.name,
          mimeType: isPdf ? 'application/pdf' : file.type,
          dataUrl,
          isPdf,
          rotation: 0,
          zoom: 1,
          pageNo: String(uploadQueue.length + added.length + 1),
          chapter: uploadMetaChapter || (lang === 'bn' ? 'অধ্যায় ১' : 'Chapter 1'),
          lesson: uploadMetaLesson,
          status: 'pending',
        });
      } catch {
        notify(`${file.name}: পড়া যায়নি`, 'err');
      }
    }
    if (added.length > 0) {
      setUploadQueue((prev) => [...prev, ...added]);
      notify(
        lang === 'bn'
          ? `${toLocaleDigits(added.length, lang)}টি ফাইল যুক্ত হয়েছে`
          : `${added.length} file(s) added`,
      );
    }
  };

  const handleRunOcrItem = async (item: QpLocalUploadItem) => {
    if (!canAuthor) return;
    setUploadQueue((prev) =>
      prev.map((x) => (x.id === item.id ? { ...x, status: 'processing', errorMsg: undefined } : x)),
    );
    try {
      const { mimeType, dataBase64 } = parseDataUrl(item.dataUrl);
      const data = await callQuestionPaperApi<{
        extractedText: string;
        detectedLanguage: QpLanguage;
        unclearSegments: string[];
        confidence: 'high' | 'medium' | 'low';
        hasHarakat: boolean;
      }>({
        action: 'ocr',
        mimeType,
        dataBase64,
        language: paperLang,
        pageNo: item.pageNo,
      });

      const now = new Date().toISOString();
      const page: QpSourcePage = {
        id: createQpId('src'),
        classId: uploadMetaClass,
        subject: uploadMetaSubject.trim() || SUBJECT_PRESETS[lang][0],
        chapter: item.chapter.trim() || (lang === 'bn' ? 'অধ্যায় ১' : 'Chapter 1'),
        pageNo: item.pageNo.trim() || '1',
        lesson: item.lesson.trim(),
        academicYear: uploadMetaYear.trim() || '2027',
        language: data.detectedLanguage || paperLang,
        fileName: item.fileName,
        extractedText: data.extractedText,
        unclearSegments: data.unclearSegments || [],
        confidence: data.confidence || 'medium',
        hasHarakat: Boolean(data.hasHarakat),
        verifiedByTeacher: false,
        createdBy: username,
        createdAt: now,
        updatedAt: now,
      };
      setSources((prev) => [page, ...prev]);
      const syncStatus = await cloudSaveSourcePage(page);
      if (syncStatus === 'permission_denied') setCloudNotice('permission_denied');

      setUploadQueue((prev) =>
        prev.map((x) =>
          x.id === item.id ? { ...x, status: 'done', sourcePageId: page.id } : x,
        ),
      );
      notify(
        lang === 'bn'
          ? `OCR সম্পন্ন: ${item.fileName} — এখন যাচাই করুন`
          : `OCR complete: ${item.fileName}`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'OCR failed';
      setUploadQueue((prev) =>
        prev.map((x) => (x.id === item.id ? { ...x, status: 'error', errorMsg: msg } : x)),
      );
      notify(msg, 'err');
    }
  };

  const handleRunOcrAll = async () => {
    const pending = uploadQueue.filter((i) => i.status === 'pending' || i.status === 'error');
    if (pending.length === 0) return;
    setOcrBusyAll(true);
    try {
      for (const item of pending) {
        // Sequential to respect API rate limit and keep UI responsive
        await handleRunOcrItem(item);
      }
      setTab('ocr');
    } finally {
      setOcrBusyAll(false);
    }
  };

  // Reference Exam Analysis
  const handleAnalyzeReference = async () => {
    if (!canAuthor) return;
    if (!refFile && refPasteText.trim().length < 20) {
      notify(
        lang === 'bn'
          ? 'পুরোনো প্রশ্নপত্রের ছবি/PDF দিন অথবা টেক্সট পেস্ট করুন'
          : 'Upload a reference paper or paste text',
        'warn',
      );
      return;
    }
    setRefBusy(true);
    try {
      const payload: Record<string, unknown> = {
        action: 'analyze_reference',
        className: t.classes[refClass],
        subject: refSubject,
      };
      if (refFile) {
        const parsed = parseDataUrl(refFile.dataUrl);
        payload.mimeType = parsed.mimeType;
        payload.dataBase64 = parsed.dataBase64;
      } else {
        payload.pastedText = refPasteText.trim();
      }
      const res = await callQuestionPaperApi<{
        title: string;
        totalMarks: number;
        duration: string;
        languageStyle: string;
        presentationStyle: string;
        difficultyProfile: DifficultyLevel;
        sections: Array<{
          name: string;
          questionType: QuestionType;
          count: number;
          marksPerQuestion: number;
          optionalRule?: string;
          requiredCount?: number;
        }>;
        avoidQuestions: string[];
        notes?: string;
      }>(payload);

      const now = new Date().toISOString();
      const tpl: QpReferenceTemplate = {
        id: createQpId('tpl'),
        title: res.title || `${refSubject} — ${refExamType} (${refYear})`,
        classId: refClass,
        subject: refSubject,
        academicYear: refYear,
        examType: refExamType,
        totalMarks: Number(res.totalMarks) || 50,
        duration: res.duration || duration,
        languageStyle: res.languageStyle || 'Standard Madrasah',
        presentationStyle: res.presentationStyle || 'Sectioned A4',
        difficultyProfile: res.difficultyProfile || 'mixed',
        sections: (res.sections || []).map((s) => ({
          id: createQpId('sec'),
          name: s.name,
          questionType: s.questionType,
          count: Number(s.count) || 1,
          marksPerQuestion: Number(s.marksPerQuestion) || 1,
          optionalRule: s.optionalRule,
          requiredCount: s.requiredCount,
        })),
        avoidQuestions: res.avoidQuestions || [],
        notes: res.notes,
        createdBy: username,
        createdAt: now,
        updatedAt: now,
      };
      setTemplates((prev) => [tpl, ...prev]);
      const syncStatus = await cloudSaveTemplate(tpl);
      if (syncStatus === 'permission_denied') setCloudNotice('permission_denied');
      setRefFile(null);
      setRefPasteText('');
      notify(
        lang === 'bn'
          ? 'পুরোনো প্রশ্নপত্রের নমুনা (Template) সংরক্ষিত হয়েছে!'
          : 'Reference template saved!',
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Reference analysis failed', 'err');
    } finally {
      setRefBusy(false);
    }
  };

  const handleApplyTemplate = (tpl: QpReferenceTemplate) => {
    setSelectedTemplateId(tpl.id);
    setClassId(tpl.classId);
    setSubject(tpl.subject);
    setTotalMarks(tpl.totalMarks);
    setDuration(tpl.duration);
    setDifficulty(tpl.difficultyProfile);
    setSections(tpl.sections.map((s) => ({ ...s, id: createQpId('sec') })));
    setReferenceMode('follow_reference');
    setTab('syllabus');
    notify(
      lang === 'bn' ? `নমুনা প্রয়োগ হয়েছে: ${tpl.title}` : `Applied template: ${tpl.title}`,
    );
  };

  // OCR Verification Handlers
  const handleUpdateSource = async (page: QpSourcePage) => {
    const updated: QpSourcePage = { ...page, updatedAt: new Date().toISOString() };
    setSources((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    const st = await cloudSaveSourcePage(updated);
    if (st === 'permission_denied') setCloudNotice('permission_denied');
  };

  const handleDeleteSource = async (id: string) => {
    setSources((prev) => prev.filter((s) => s.id !== id));
    await cloudDeleteSourcePage(id);
  };

  // Syllabus Section Builder
  const addSection = () => {
    const nextType = recommendedTypes[sections.length % recommendedTypes.length] || 'short';
    setSections((prev) => [
      ...prev,
      {
        id: createQpId('sec'),
        name:
          lang === 'ar'
            ? `القسم ${prev.length + 1}`
            : lang === 'en'
              ? `Section ${String.fromCharCode(65 + prev.length)}`
              : `বিভাগ ${toLocaleDigits(prev.length + 1, lang)}`,
        questionType: nextType,
        count: 5,
        marksPerQuestion: 2,
      },
    ]);
  };

  // Generate Questions via Gemini
  const handleGenerateQuestions = async (opts?: { singleReplace?: QpQuestion }) => {
    if (!canAuthor) return;

    const candidateSources = sources.filter((s) => {
      if (permissions.requireOcrApproval && !s.verifiedByTeacher) return false;
      if (selectedChapters.length > 0 && !selectedChapters.includes(s.chapter)) return false;
      return true;
    });

    if (candidateSources.length === 0) {
      notify(
        lang === 'bn'
          ? 'প্রথমে OCR যাচাই ট্যাব থেকে কমপক্ষে ১টি উৎস অনুমোদন করুন!'
          : 'Approve at least 1 verified OCR source page first!',
        'warn',
      );
      setTab('ocr');
      return;
    }

    const reqSections = opts?.singleReplace
      ? [
          {
            name: opts.singleReplace.sectionName,
            questionType: opts.singleReplace.type,
            count: 1,
            marksPerQuestion: opts.singleReplace.marks,
          },
        ]
      : sections.map((s) => ({
          name: s.name,
          questionType: s.questionType,
          count: s.count,
          marksPerQuestion: s.marksPerQuestion,
          optionalRule: s.optionalRule,
          requiredCount: s.requiredCount,
        }));

    if (opts?.singleReplace) setRegenId(opts.singleReplace.id);
    else setGenBusy(true);

    try {
      const res = await callQuestionPaperApi<{
        questions: Array<{
          type: QuestionType;
          sectionName: string;
          questionText: string;
          options?: string[];
          matchingPairs?: Array<{ left: string; right: string }>;
          answer: string;
          marks: number;
          difficulty: 'easy' | 'medium' | 'hard';
          sourceRef: { sourceId?: string; chapter: string; pageNo: string; lesson: string; excerpt?: string };
          qualityStatus: QualityStatus;
          qualityNotes: string[];
        }>;
        insufficientSourceWarnings: string[];
      }>({
        action: 'generate_questions',
        syllabus: {
          language: paperLang,
          className: t.classes[classId],
          subject,
          examType,
          academicYear,
          pageRange,
          lessonFocus,
        },
        difficulty,
        referenceMode,
        referenceTemplate: activeReferenceTemplate
          ? {
              title: activeReferenceTemplate.title,
              languageStyle: activeReferenceTemplate.languageStyle,
              presentationStyle: activeReferenceTemplate.presentationStyle,
              avoidQuestions: activeReferenceTemplate.avoidQuestions,
            }
          : null,
        regenerateHint: opts?.singleReplace
          ? `Generate a fresh replacement different from: "${opts.singleReplace.questionText.slice(0, 120)}"`
          : '',
        sections: reqSections,
        sources: candidateSources.map((s) => ({
          id: s.id,
          chapter: s.chapter,
          pageNo: s.pageNo,
          lesson: s.lesson,
          extractedText: s.extractedText,
        })),
      });

      if (opts?.singleReplace) {
        const replacement = res.questions?.[0];
        if (replacement) {
          setQuestions((prev) =>
            prev.map((q) =>
              q.id === opts.singleReplace!.id
                ? {
                    ...replacement,
                    id: q.id,
                    order: q.order,
                    selected: q.selected,
                    classId,
                    subject,
                    academicYear,
                    examType,
                  }
                : q,
            ),
          );
          notify(lang === 'bn' ? 'প্রশ্নটি নতুন করে তৈরি হয়েছে' : 'Question regenerated');
        }
      } else {
        const now = new Date().toISOString();
        const created: QpQuestion[] = (res.questions || []).map((q, idx) => ({
          ...q,
          id: createQpId('q'),
          selected: true,
          order: idx + 1,
          classId,
          subject,
          academicYear,
          examType,
          createdAt: now,
        }));
        setQuestions(created);
        setInsufficientWarnings(res.insufficientSourceWarnings || []);
        setQualitySummary('');
        setTab('generate');
        notify(
          lang === 'bn'
            ? `${toLocaleDigits(created.length, lang)}টি প্রশ্ন তৈরি হয়েছে!`
            : `Generated ${created.length} questions!`,
        );
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Question generation failed', 'err');
    } finally {
      setGenBusy(false);
      setRegenId(null);
    }
  };

  // 10-Point Quality Check
  const handleRunQualityCheck = async () => {
    if (questions.length === 0) return;
    setQcBusy(true);
    try {
      const candidateSources = sources.filter((s) =>
        permissions.requireOcrApproval ? s.verifiedByTeacher : true,
      );
      const res = await callQuestionPaperApi<{
        results: Array<{
          id: string;
          qualityStatus: QualityStatus;
          qualityNotes: string[];
        }>;
        summary: string;
      }>({
        action: 'quality_check',
        syllabus: {
          language: paperLang,
          className: t.classes[classId],
          subject,
          examType,
          academicYear,
        },
        totalMarks,
        questions: questions
          .filter((q) => q.selected)
          .map((q) => ({
            id: q.id,
            type: q.type,
            questionText: q.questionText,
            options: q.options,
            answer: q.answer,
            marks: q.marks,
            sourceRef: q.sourceRef,
          })),
        sources: candidateSources.map((s) => ({
          chapter: s.chapter,
          pageNo: s.pageNo,
          extractedText: s.extractedText,
        })),
      });

      const byId = new Map(res.results.map((r) => [r.id, r]));
      setQuestions((prev) =>
        prev.map((q) => {
          const hit = byId.get(q.id);
          if (!hit) return q;
          return {
            ...q,
            qualityStatus: hit.qualityStatus,
            qualityNotes: hit.qualityNotes || [],
          };
        }),
      );
      setQualitySummary(res.summary || '');
      notify(lang === 'bn' ? '১০-পয়েন্ট নির্ভুলতা যাচাই সম্পন্ন!' : '10-point check finished');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Quality check failed', 'err');
    } finally {
      setQcBusy(false);
    }
  };

  // Bulk & Single Question Controls
  const moveQuestion = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= questions.length) return;
    const next = [...questions];
    [next[idx], next[target]] = [next[target], next[idx]];
    setQuestions(next.map((q, i) => ({ ...q, order: i + 1 })));
  };

  const handleSaveToBank = async (q: QpQuestion) => {
    const bankItem: QpQuestion = {
      ...q,
      id: createQpId('qb'),
      classId,
      subject,
      academicYear,
      examType,
      usedCount: (q.usedCount || 0) + 1,
      lastUsedAt: new Date().toISOString(),
      createdAt: q.createdAt || new Date().toISOString(),
    };
    setBank((prev) => [bankItem, ...prev]);
    const st = await cloudSaveBankQuestion(bankItem);
    if (st === 'permission_denied') setCloudNotice('permission_denied');
    notify(lang === 'bn' ? 'প্রশ্ন ব্যাংকে সংরক্ষিত হয়েছে' : 'Saved to Question Bank');
  };

  const handleSaveAllSelectedToBank = async () => {
    const sel = questions.filter((q) => q.selected);
    if (sel.length === 0) return;
    for (const q of sel) {
      await handleSaveToBank(q);
    }
  };

  const handleAddFromBank = (q: QpQuestion) => {
    const cloned: QpQuestion = {
      ...q,
      id: createQpId('q'),
      selected: true,
      order: questions.length + 1,
    };
    setQuestions((prev) => [...prev, cloned]);
    const updatedBankItem: QpQuestion = {
      ...q,
      usedCount: (q.usedCount || 0) + 1,
      lastUsedAt: new Date().toISOString(),
    };
    setBank((prev) => prev.map((b) => (b.id === q.id ? updatedBankItem : b)));
    void cloudSaveBankQuestion(updatedBankItem);
    notify(lang === 'bn' ? 'প্রশ্নটি বর্তমান প্রশ্নপত্রে যুক্ত হয়েছে' : 'Added to current paper');
  };

  // Save / Approve / Finalize Paper
  const handlePersistPaper = async (targetStatus: PaperStatus) => {
    if (!canAuthor) return;
    if (targetStatus !== 'draft' && !canApprovePaper) {
      notify(
        lang === 'bn'
          ? 'অনুমোদন বা চূড়ান্ত প্রকাশের অনুমতি শুধু অ্যাডমিনের আছে'
          : 'Only admin can approve/finalize',
        'warn',
      );
      return;
    }
    if (targetStatus !== 'draft' && !marksMatched) {
      notify(qs.marksMismatchError, 'err');
      return;
    }
    if (questions.filter((q) => q.selected).length === 0) {
      notify(lang === 'bn' ? 'কমপক্ষে ১টি প্রশ্ন নির্বাচন করুন' : 'Select at least 1 question', 'warn');
      return;
    }

    const now = new Date().toISOString();
    const existing = editingPaperId ? papers.find((p) => p.id === editingPaperId) : undefined;
    const paper: QpQuestionPaper = {
      id: existing?.id || createQpId('qp'),
      title: paperTitle.trim() || `${subject} — ${examType}`,
      syllabus: {
        academicYear,
        examType,
        classId,
        subject,
        chapters: selectedChapters,
        pageRange,
        lessonFocus,
        totalMarks,
        duration,
        language: paperLang,
      },
      referenceMode,
      referenceTemplateId: selectedTemplateId || undefined,
      sections,
      questions: questions.map((q, i) => ({ ...q, order: i + 1 })),
      computedTotalMarks: selectedTotalMarks,
      status: targetStatus,
      qualitySummary: qualitySummary || undefined,
      insufficientWarnings: insufficientWarnings.length ? insufficientWarnings : undefined,
      createdBy: existing?.createdBy || username,
      createdByRole: existing?.createdByRole || userRole,
      approvedBy: targetStatus !== 'draft' ? username : existing?.approvedBy,
      approvedAt: targetStatus !== 'draft' ? now : existing?.approvedAt,
      revisions: [
        {
          at: now,
          by: username,
          role: userRole,
          action: existing ? `Updated (${targetStatus})` : `Created (${targetStatus})`,
          status: targetStatus,
        },
        ...(existing?.revisions || []),
      ].slice(0, 25),
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };

    setEditingPaperId(paper.id);
    setPapers((prev) => [paper, ...prev.filter((p) => p.id !== paper.id)]);
    const st = await cloudSavePaper(paper);
    if (st === 'permission_denied') setCloudNotice('permission_denied');

    notify(
      targetStatus === 'final'
        ? lang === 'bn'
          ? 'প্রশ্নপত্র চূড়ান্তভাবে প্রকাশিত হয়েছে!'
          : 'Paper finalized!'
        : targetStatus === 'approved'
          ? lang === 'bn'
            ? 'প্রশ্নপত্র অনুমোদিত হয়েছে!'
            : 'Paper approved!'
          : lang === 'bn'
            ? 'খসড়া সংরক্ষিত হয়েছে!'
            : 'Draft saved!',
    );

    if (targetStatus === 'final') {
      setPreviewPaper(paper);
    }
  };

  const handleLoadPaperIntoEditor = (paper: QpQuestionPaper) => {
    setEditingPaperId(paper.id);
    setPaperTitle(paper.title);
    setAcademicYear(paper.syllabus.academicYear);
    setExamType(paper.syllabus.examType);
    setClassId(paper.syllabus.classId);
    setSubject(paper.syllabus.subject);
    setSelectedChapters(paper.syllabus.chapters || []);
    setPageRange(paper.syllabus.pageRange || '');
    setLessonFocus(paper.syllabus.lessonFocus || '');
    setTotalMarks(paper.syllabus.totalMarks);
    setDuration(paper.syllabus.duration);
    setPaperLang(paper.syllabus.language);
    setReferenceMode(paper.referenceMode);
    setSelectedTemplateId(paper.referenceTemplateId || '');
    setSections(paper.sections);
    setQuestions(paper.questions);
    setQualitySummary(paper.qualitySummary || '');
    setInsufficientWarnings(paper.insufficientWarnings || []);
    setTab('generate');
  };

  const handleSavePermissions = async (next: QpPermissionsConfig) => {
    if (!isAdmin) return;
    setPermissions(next);
    const st = await cloudSaveQpPermissions(next);
    if (st === 'permission_denied') setCloudNotice('permission_denied');
    notify(lang === 'bn' ? 'অনুমতি সেটিংস আপডেট হয়েছে' : 'Permissions updated');
  };

  const tabItems: Array<{ id: QpTab; label: string; badge?: number }> = [
    { id: 'sources', label: qs.tabs.sources, badge: uploadQueue.filter((i) => i.status !== 'done').length || undefined },
    { id: 'ocr', label: qs.tabs.ocr, badge: sources.length || undefined },
    { id: 'syllabus', label: qs.tabs.syllabus },
    { id: 'generate', label: qs.tabs.generate, badge: questions.length || undefined },
    { id: 'bank', label: qs.tabs.bank, badge: bank.length || undefined },
    { id: 'papers', label: qs.tabs.papers, badge: papers.length || undefined },
  ];

  return (
    <div className="animate-fade-up space-y-3 pb-10">
      {/* Header Bar */}
      <div className="surface-card flex items-start gap-3 p-3.5">
        <button
          type="button"
          onClick={onBack}
          className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EBF5F2] text-[#0F5C5C]"
          aria-label="Back"
        >
          <ArrowLeft className={`h-5 w-5 ${lang === 'ar' ? 'rotate-180' : ''}`} />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-[#102A2A] sm:text-lg">{qs.moduleTitle}</h2>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F4F1] px-2.5 py-0.5 text-[10px] font-bold text-[#0F5C5C]">
              <Sparkles className="h-3 w-3" />
              BN · AR · EN
            </span>
          </div>
          <p className="text-xs text-[#4D6A6A]">{qs.moduleSubtitle}</p>
        </div>
      </div>

      {/* Notices */}
      {!canAuthor && (
        <div className="flex items-center gap-2 rounded-xl border border-[#F2D59B] bg-[#FEF7E6] px-3.5 py-2.5 text-xs font-semibold text-[#9A6700]">
          <Lock className="h-4 w-4 shrink-0" />
          <span>{qs.viewOnlyNotice}</span>
        </div>
      )}

      {cloudNotice === 'permission_denied' && (
        <div className="flex items-start gap-2 rounded-xl border border-[#F2D59B] bg-[#FEF7E6] px-3.5 py-2.5 text-[11px] font-semibold text-[#9A6700]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {lang === 'bn'
              ? 'ক্লাউড সিঙ্ক চালু করতে Firebase Console → Rules-এ আপডেট করা firestore.rules পেস্ট করে Publish করুন। আপাতত ডেটা এই ডিভাইসে সংরক্ষিত আছে।'
              : 'Publish the updated firestore.rules in Firebase Console to enable cloud sync. Data is safely saved on this device.'}
          </span>
        </div>
      )}

      {toast && (
        <div
          className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-bold ${
            toast.kind === 'err'
              ? 'bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]'
              : toast.kind === 'warn'
                ? 'bg-[#FEF7E6] text-[#9A6700] border border-[#F2D59B]'
                : 'bg-[#E6F4F1] text-[#0F5C5C] border border-[#B8D9CE]'
          }`}
        >
          {toast.kind === 'ok' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Horizontal Scrollable Tabs */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
        {tabItems.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition-colors ${
                active
                  ? 'bg-[#0F5C5C] text-white shadow-xs'
                  : 'border border-[#DCEAE7] bg-white text-[#315050] hover:bg-[#F1F9F7]'
              }`}
            >
              <span>{item.label}</span>
              {typeof item.badge === 'number' && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] leading-none ${
                    active ? 'bg-white/25 text-white' : 'bg-[#E6F4F1] text-[#0F5C5C]'
                  }`}
                >
                  {toLocaleDigits(item.badge, lang)}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ============ TAB 1: SOURCES & REFERENCE PAPER ============ */}
      {tab === 'sources' && (
        <div className="space-y-4">
          {/* Textbook Uploader Card */}
          <div className="surface-card space-y-3 p-4">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-bold text-[#102A2A]">
                <BookOpen className="h-4.5 w-4.5 text-[#0F5C5C]" />
                <span>{qs.uploadTextbookTitle}</span>
              </h3>
              <p className="mt-0.5 text-xs text-[#4D6A6A]">{qs.uploadTextbookDesc}</p>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <label className="space-y-1 text-[11px] font-semibold text-[#315050]">
                <span>{t.students.classLabel}</span>
                <select
                  value={uploadMetaClass}
                  onChange={(e) => setUploadMetaClass(e.target.value as ClassId)}
                  className="min-h-[40px] w-full rounded-xl border border-[#CEE0DC] bg-white px-2.5 text-xs"
                >
                  {CLASS_IDS.map((c) => (
                    <option key={c} value={c}>
                      {t.classes[c]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-[11px] font-semibold text-[#315050]">
                <span>{lang === 'bn' ? 'বিষয়' : 'Subject'}</span>
                <input
                  list="qp-subjects-src"
                  value={uploadMetaSubject}
                  onChange={(e) => setUploadMetaSubject(e.target.value)}
                  className="min-h-[40px] w-full rounded-xl border border-[#CEE0DC] bg-white px-2.5 text-xs"
                />
                <datalist id="qp-subjects-src">
                  {SUBJECT_PRESETS[lang].map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </label>
              <label className="space-y-1 text-[11px] font-semibold text-[#315050]">
                <span>{lang === 'bn' ? 'অধ্যায়' : 'Chapter'}</span>
                <input
                  value={uploadMetaChapter}
                  onChange={(e) => setUploadMetaChapter(e.target.value)}
                  placeholder={lang === 'bn' ? 'যেমন: অধ্যায় ১' : 'e.g. Ch 1'}
                  className="min-h-[40px] w-full rounded-xl border border-[#CEE0DC] bg-white px-2.5 text-xs"
                />
              </label>
              <label className="space-y-1 text-[11px] font-semibold text-[#315050]">
                <span>{lang === 'bn' ? 'শিক্ষাবর্ষ' : 'Year'}</span>
                <input
                  value={uploadMetaYear}
                  onChange={(e) => setUploadMetaYear(e.target.value)}
                  className="min-h-[40px] w-full rounded-xl border border-[#CEE0DC] bg-white px-2.5 text-xs"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  void handleFilesSelected(e.target.files);
                  e.target.value = '';
                }}
              />
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="hidden"
                onChange={(e) => {
                  void handleFilesSelected(e.target.files);
                  e.target.value = '';
                }}
              />
              <input
                ref={pdfInputRef}
                type="file"
                accept="application/pdf"
                multiple
                className="hidden"
                onChange={(e) => {
                  void handleFilesSelected(e.target.files);
                  e.target.value = '';
                }}
              />

              <button
                type="button"
                disabled={!canAuthor}
                onClick={() => cameraInputRef.current?.click()}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0F5C5C] px-3 text-xs font-bold text-white disabled:opacity-50"
              >
                <Camera className="h-4 w-4" />
                <span>{qs.takePhoto}</span>
              </button>
              <button
                type="button"
                disabled={!canAuthor}
                onClick={() => galleryInputRef.current?.click()}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#0F5C5C] bg-white px-3 text-xs font-bold text-[#0F5C5C] disabled:opacity-50"
              >
                <ImageIcon className="h-4 w-4" />
                <span>{qs.pickGallery}</span>
              </button>
              <button
                type="button"
                disabled={!canAuthor}
                onClick={() => pdfInputRef.current?.click()}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#CEE0DC] bg-[#F4F8F7] px-3 text-xs font-bold text-[#102A2A] disabled:opacity-50"
              >
                <FileUp className="h-4 w-4" />
                <span>{qs.uploadPdf}</span>
              </button>
            </div>

            <label className="block space-y-1 text-[11px] font-semibold text-[#315050]">
              <span>{lang === 'bn' ? 'পাঠ / টপিক (ঐচ্ছিক)' : 'Lesson / Topic (optional)'}</span>
              <input
                value={uploadMetaLesson}
                onChange={(e) => setUploadMetaLesson(e.target.value)}
                placeholder={lang === 'bn' ? 'যেমন: ঈমান ও আকাইদ' : 'e.g. Iman & Aqaid'}
                className="min-h-[38px] w-full rounded-xl border border-[#CEE0DC] bg-white px-3 text-xs"
              />
            </label>

            {/* Pending Upload Queue */}
            {uploadQueue.length > 0 && (
              <div className="space-y-2.5 border-t border-[#EEF5F3] pt-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#102A2A]">
                    {lang === 'bn'
                      ? `আপলোড করা পৃষ্ঠা (${toLocaleDigits(uploadQueue.length, lang)})`
                      : `Uploaded Files (${uploadQueue.length})`}
                  </p>
                  <button
                    type="button"
                    disabled={ocrBusyAll || !canAuthor}
                    onClick={() => void handleRunOcrAll()}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#0F5C5C] px-3 text-xs font-bold text-white disabled:opacity-50"
                  >
                    {ocrBusyAll ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    <span>{qs.runOcrAll}</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {uploadQueue.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-col gap-2.5 rounded-xl border border-[#DCEAE7] bg-[#F7FBFA] p-2.5 sm:flex-row sm:items-center"
                    >
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#CEE0DC] bg-white">
                        {item.isPdf ? (
                          <FileText className="h-7 w-7 text-[#0F5C5C]" />
                        ) : (
                          <img
                            src={item.dataUrl}
                            alt={item.fileName}
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="truncate text-xs font-bold text-[#102A2A]">{item.fileName}</p>
                          {item.status === 'done' && (
                            <span className="rounded-full bg-[#E6F4F1] px-2 py-0.5 text-[10px] font-bold text-[#0F5C5C]">
                              ✓ OCR Done
                            </span>
                          )}
                          {item.status === 'error' && (
                            <span className="rounded-full bg-[#FEF2F2] px-2 py-0.5 text-[10px] font-bold text-[#B91C1C]">
                              {item.errorMsg || 'Error'}
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          <input
                            value={item.chapter}
                            onChange={(e) =>
                              setUploadQueue((prev) =>
                                prev.map((x) =>
                                  x.id === item.id ? { ...x, chapter: e.target.value } : x,
                                ),
                              )
                            }
                            placeholder={lang === 'bn' ? 'অধ্যায়' : 'Chapter'}
                            className="min-h-[32px] rounded-lg border border-[#CEE0DC] bg-white px-2 text-[11px]"
                          />
                          <input
                            value={item.pageNo}
                            onChange={(e) =>
                              setUploadQueue((prev) =>
                                prev.map((x) =>
                                  x.id === item.id ? { ...x, pageNo: e.target.value } : x,
                                ),
                              )
                            }
                            placeholder={lang === 'bn' ? 'পৃষ্ঠা' : 'Page'}
                            className="min-h-[32px] rounded-lg border border-[#CEE0DC] bg-white px-2 text-[11px]"
                          />
                          <input
                            value={item.lesson}
                            onChange={(e) =>
                              setUploadQueue((prev) =>
                                prev.map((x) =>
                                  x.id === item.id ? { ...x, lesson: e.target.value } : x,
                                ),
                              )
                            }
                            placeholder={lang === 'bn' ? 'পাঠ' : 'Lesson'}
                            className="min-h-[32px] rounded-lg border border-[#CEE0DC] bg-white px-2 text-[11px]"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {!item.isPdf && (
                          <button
                            type="button"
                            onClick={() => setEditingImageItem(item)}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#CEE0DC] bg-white px-2.5 text-[11px] font-bold text-[#0F5C5C]"
                          >
                            <Crop className="h-3.5 w-3.5" />
                            <span>Crop</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={item.status === 'processing' || !canAuthor}
                          onClick={() => void handleRunOcrItem(item)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#0F5C5C] px-2.5 text-[11px] font-bold text-white disabled:opacity-50"
                        >
                          {item.status === 'processing' ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="h-3.5 w-3.5" />
                          )}
                          <span>{qs.runOcr}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setUploadQueue((prev) => prev.filter((x) => x.id !== item.id))
                          }
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-red-50 text-red-600"
                          aria-label="Remove"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Reference Previous Exam Paper Card */}
          <div className="surface-card space-y-3 p-4">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-bold text-[#102A2A]">
                <Layers className="h-4.5 w-4.5 text-[#8F6D2E]" />
                <span>{qs.uploadRefTitle}</span>
              </h3>
              <p className="mt-0.5 text-xs text-[#4D6A6A]">{qs.uploadRefDesc}</p>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <select
                value={refClass}
                onChange={(e) => setRefClass(e.target.value as ClassId)}
                className="min-h-[38px] rounded-xl border border-[#CEE0DC] bg-white px-2.5 text-xs"
              >
                {CLASS_IDS.map((c) => (
                  <option key={c} value={c}>
                    {t.classes[c]}
                  </option>
                ))}
              </select>
              <input
                value={refSubject}
                onChange={(e) => setRefSubject(e.target.value)}
                placeholder={lang === 'bn' ? 'বিষয়' : 'Subject'}
                className="min-h-[38px] rounded-xl border border-[#CEE0DC] bg-white px-2.5 text-xs"
              />
              <input
                value={refExamType}
                onChange={(e) => setRefExamType(e.target.value)}
                placeholder={lang === 'bn' ? 'পরীক্ষার ধরন' : 'Exam type'}
                className="min-h-[38px] rounded-xl border border-[#CEE0DC] bg-white px-2.5 text-xs"
              />
              <input
                value={refYear}
                onChange={(e) => setRefYear(e.target.value)}
                placeholder={lang === 'bn' ? 'সাল' : 'Year'}
                className="min-h-[38px] rounded-xl border border-[#CEE0DC] bg-white px-2.5 text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={refFileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (!f) return;
                  if (f.size > MAX_FILE_BYTES) {
                    notify('ফাইল ১০MB-এর বেশি হতে পারবে না', 'warn');
                    return;
                  }
                  void readFileAsDataUrl(f).then((dataUrl) => {
                    setRefFile({
                      fileName: f.name,
                      dataUrl,
                      isPdf: f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'),
                    });
                  });
                }}
              />
              <button
                type="button"
                disabled={!canAuthor}
                onClick={() => refFileInputRef.current?.click()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D4B876] bg-[#FDF8EC] px-3 text-xs font-bold text-[#8F6D2E]"
              >
                <FileUp className="h-4 w-4" />
                <span>
                  {refFile
                    ? refFile.fileName
                    : lang === 'bn'
                      ? 'পুরোনো প্রশ্নপত্র আপলোড (ছবি/PDF)'
                      : 'Upload Reference Image/PDF'}
                </span>
              </button>
              {refFile && (
                <button
                  type="button"
                  onClick={() => setRefFile(null)}
                  className="text-xs font-bold text-red-600"
                >
                  ✕
                </button>
              )}
            </div>

            <textarea
              rows={3}
              value={refPasteText}
              onChange={(e) => setRefPasteText(e.target.value)}
              placeholder={
                lang === 'bn'
                  ? 'অথবা পুরোনো প্রশ্নপত্রের লেখা এখানে পেস্ট করুন...'
                  : 'Or paste previous exam paper text here...'
              }
              className="w-full rounded-xl border border-[#CEE0DC] bg-white p-2.5 text-xs"
            />

            <button
              type="button"
              disabled={refBusy || !canAuthor}
              onClick={() => void handleAnalyzeReference()}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#8F6D2E] px-4 text-xs font-bold text-white disabled:opacity-50"
            >
              {refBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              <span>{qs.analyzeRef}</span>
            </button>

            {templates.length > 0 && (
              <div className="space-y-2 border-t border-[#EEF5F3] pt-3">
                <p className="text-xs font-bold text-[#102A2A]">
                  {lang === 'bn'
                    ? `সংরক্ষিত নমুনা টেমপ্লেট (${toLocaleDigits(templates.length, lang)})`
                    : `Saved Reference Templates (${templates.length})`}
                </p>
                {templates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCEAE7] bg-[#F7FBFA] p-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#102A2A]">{tpl.title}</p>
                      <p className="text-[11px] text-[#4D6A6A]">
                        {t.classes[tpl.classId]} · {tpl.subject} · {toLocaleDigits(tpl.totalMarks, lang)}{' '}
                        {lang === 'bn' ? 'নম্বর' : 'marks'} · {toLocaleDigits(tpl.sections.length, lang)}{' '}
                        {lang === 'bn' ? 'বিভাগ' : 'sections'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleApplyTemplate(tpl)}
                        className="inline-flex min-h-[34px] items-center rounded-lg bg-[#0F5C5C] px-2.5 text-[11px] font-bold text-white"
                      >
                        {lang === 'bn' ? 'ব্যবহার করুন' : 'Use Pattern'}
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => {
                            setTemplates((prev) => prev.filter((x) => x.id !== tpl.id));
                            void cloudDeleteTemplate(tpl.id);
                          }}
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============ TAB 2: OCR VERIFICATION ============ */}
      {tab === 'ocr' && (
        <div className="space-y-3">
          <div className="surface-card flex flex-wrap items-center justify-between gap-2 p-3.5">
            <div>
              <h3 className="text-sm font-bold text-[#102A2A]">
                {lang === 'bn' ? 'OCR টেক্সট যাচাই ও সম্পাদনা' : 'OCR Verification & Editing'}
              </h3>
              <p className="text-xs text-[#4D6A6A]">
                {lang === 'bn'
                  ? `অনুমোদিত উৎস: ${toLocaleDigits(verifiedSourcesCount, lang)} / ${toLocaleDigits(sources.length, lang)} পৃষ্ঠা`
                  : `Approved sources: ${verifiedSourcesCount} / ${sources.length} pages`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTab('syllabus')}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#0F5C5C] px-3 text-xs font-bold text-white"
            >
              <span>{lang === 'bn' ? 'সিলেবাসে যান' : 'Next: Syllabus'}</span>
            </button>
          </div>

          {sources.length === 0 ? (
            <div className="surface-card p-6 text-center text-xs text-[#4D6A6A]">
              {lang === 'bn'
                ? 'এখনো কোনো OCR উৎস নেই। "উৎস ও নমুনা" ট্যাব থেকে বইয়ের ছবি বা PDF আপলোড করুন।'
                : 'No OCR pages yet. Upload textbook images or PDFs in the Sources tab.'}
            </div>
          ) : (
            sources.map((src) => (
              <div key={src.id} className="surface-card space-y-2.5 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                        src.verifiedByTeacher
                          ? 'border-[#B8D9CE] bg-[#E6F4F1] text-[#0F5C5C]'
                          : 'border-[#F2D59B] bg-[#FEF7E6] text-[#9A6700]'
                      }`}
                    >
                      {src.verifiedByTeacher ? `✓ ${qs.verifiedBadge}` : qs.pendingBadge}
                    </span>
                    <span className="rounded-full bg-[#F4F8F7] px-2 py-0.5 text-[10px] font-semibold text-[#315050]">
                      {src.language.toUpperCase()} · {src.confidence}
                    </span>
                    {src.hasHarakat && (
                      <span className="rounded-full bg-[#EBF5F2] px-2 py-0.5 text-[10px] font-bold text-[#0F5C5C]">
                        হরকত সংরক্ষিত
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={!canAuthor}
                    onClick={() => void handleDeleteSource(src.id)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 text-red-600 disabled:opacity-40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <input
                    value={src.chapter}
                    onChange={(e) =>
                      setSources((prev) =>
                        prev.map((x) => (x.id === src.id ? { ...x, chapter: e.target.value } : x)),
                      )
                    }
                    placeholder={lang === 'bn' ? 'অধ্যায়' : 'Chapter'}
                    className="min-h-[36px] rounded-lg border border-[#CEE0DC] bg-white px-2 text-xs"
                  />
                  <input
                    value={src.pageNo}
                    onChange={(e) =>
                      setSources((prev) =>
                        prev.map((x) => (x.id === src.id ? { ...x, pageNo: e.target.value } : x)),
                      )
                    }
                    placeholder={lang === 'bn' ? 'পৃষ্ঠা' : 'Page'}
                    className="min-h-[36px] rounded-lg border border-[#CEE0DC] bg-white px-2 text-xs"
                  />
                  <input
                    value={src.lesson}
                    onChange={(e) =>
                      setSources((prev) =>
                        prev.map((x) => (x.id === src.id ? { ...x, lesson: e.target.value } : x)),
                      )
                    }
                    placeholder={lang === 'bn' ? 'পাঠ' : 'Lesson'}
                    className="min-h-[36px] rounded-lg border border-[#CEE0DC] bg-white px-2 text-xs"
                  />
                </div>

                {src.unclearSegments && src.unclearSegments.length > 0 && (
                  <div className="rounded-xl border border-[#F2D59B] bg-[#FEF7E6] p-2.5 text-[11px] text-[#9A6700]">
                    <p className="font-bold">⚠ অস্পষ্ট অংশ (অনুগ্রহ করে বই দেখে ঠিক করুন):</p>
                    <p className="mt-0.5">{src.unclearSegments.join(' • ')}</p>
                  </div>
                )}

                <textarea
                  rows={6}
                  dir={src.language === 'ar' ? 'rtl' : 'ltr'}
                  value={src.extractedText}
                  onChange={(e) =>
                    setSources((prev) =>
                      prev.map((x) =>
                        x.id === src.id ? { ...x, extractedText: e.target.value } : x,
                      ),
                    )
                  }
                  style={{
                    fontFamily:
                      src.language === 'ar'
                        ? '"Amiri", serif'
                        : '"Kalpurush", "Plus Jakarta Sans", sans-serif',
                  }}
                  className="w-full rounded-xl border border-[#CEE0DC] bg-white p-3 text-sm leading-relaxed"
                />

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={!canAuthor}
                    onClick={() => {
                      void handleUpdateSource(src);
                      notify(lang === 'bn' ? 'পরিবর্তন সংরক্ষিত হয়েছে' : 'Saved');
                    }}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#CEE0DC] bg-[#F4F8F7] px-3 text-xs font-bold text-[#102A2A]"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>{qs.saveDraft}</span>
                  </button>
                  <button
                    type="button"
                    disabled={!canAuthor}
                    onClick={() => {
                      const next: QpSourcePage = {
                        ...src,
                        verifiedByTeacher: !src.verifiedByTeacher,
                        verifiedAt: new Date().toISOString(),
                        verifiedBy: username,
                      };
                      void handleUpdateSource(next);
                      notify(
                        next.verifiedByTeacher
                          ? lang === 'bn'
                            ? 'উৎস অনুমোদিত হয়েছে!'
                            : 'Source approved!'
                          : lang === 'bn'
                            ? 'অনুমোদন প্রত্যাহার করা হয়েছে'
                            : 'Approval removed',
                      );
                    }}
                    className={`inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold ${
                      src.verifiedByTeacher
                        ? 'border border-[#B8D9CE] bg-[#E6F4F1] text-[#0F5C5C]'
                        : 'bg-[#0F5C5C] text-white'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>
                      {src.verifiedByTeacher
                        ? lang === 'bn'
                          ? 'অনুমোদিত (বাতিল করতে ট্যাপ করুন)'
                          : 'Approved (Tap to Unapprove)'
                        : qs.approveSource}
                    </span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ============ TAB 3: SYLLABUS & PATTERN ============ */}
      {tab === 'syllabus' && (
        <div className="space-y-3.5">
          <div className="surface-card space-y-3 p-4">
            <h3 className="text-sm font-bold text-[#102A2A]">
              {lang === 'bn' ? 'পরীক্ষার সিলেবাস ও তথ্য' : 'Exam Syllabus & Metadata'}
            </h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <label className="space-y-1 text-[11px] font-semibold text-[#315050]">
                <span>{lang === 'bn' ? 'প্রশ্নপত্রের শিরোনাম' : 'Paper Title'}</span>
                <input
                  value={paperTitle}
                  onChange={(e) => setPaperTitle(e.target.value)}
                  className="min-h-[40px] w-full rounded-xl border border-[#CEE0DC] bg-white px-3 text-xs"
                />
              </label>
              <label className="space-y-1 text-[11px] font-semibold text-[#315050]">
                <span>{lang === 'bn' ? 'পরীক্ষার ধরন' : 'Exam Type'}</span>
                <input
                  value={examType}
                  onChange={(e) => setExamType(e.target.value)}
                  className="min-h-[40px] w-full rounded-xl border border-[#CEE0DC] bg-white px-3 text-xs"
                />
              </label>
              <label className="space-y-1 text-[11px] font-semibold text-[#315050]">
                <span>{t.students.classLabel}</span>
                <select
                  value={classId}
                  onChange={(e) => setClassId(e.target.value as ClassId)}
                  className="min-h-[40px] w-full rounded-xl border border-[#CEE0DC] bg-white px-3 text-xs"
                >
                  {CLASS_IDS.map((c) => (
                    <option key={c} value={c}>
                      {t.classes[c]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-[11px] font-semibold text-[#315050]">
                <span>{lang === 'bn' ? 'বিষয়' : 'Subject'}</span>
                <input
                  list="qp-subjects-syl"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="min-h-[40px] w-full rounded-xl border border-[#CEE0DC] bg-white px-3 text-xs"
                />
                <datalist id="qp-subjects-syl">
                  {SUBJECT_PRESETS[lang].map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </label>
              <label className="space-y-1 text-[11px] font-semibold text-[#315050]">
                <span>{lang === 'bn' ? 'শিক্ষাবর্ষ' : 'Academic Year'}</span>
                <input
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  className="min-h-[40px] w-full rounded-xl border border-[#CEE0DC] bg-white px-3 text-xs"
                />
              </label>
              <label className="space-y-1 text-[11px] font-semibold text-[#315050]">
                <span>{lang === 'bn' ? 'পূর্ণমান' : 'Total Marks'}</span>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={totalMarks}
                  onChange={(e) => setTotalMarks(Number(e.target.value) || 0)}
                  className="min-h-[40px] w-full rounded-xl border border-[#CEE0DC] bg-white px-3 text-xs"
                />
              </label>
              <label className="space-y-1 text-[11px] font-semibold text-[#315050]">
                <span>{lang === 'bn' ? 'সময়' : 'Duration'}</span>
                <input
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  className="min-h-[40px] w-full rounded-xl border border-[#CEE0DC] bg-white px-3 text-xs"
                />
              </label>
              <label className="space-y-1 text-[11px] font-semibold text-[#315050]">
                <span>{lang === 'bn' ? 'প্রশ্নপত্রের ভাষা' : 'Paper Language'}</span>
                <select
                  value={paperLang}
                  onChange={(e) => setPaperLang(e.target.value as QpLanguage)}
                  className="min-h-[40px] w-full rounded-xl border border-[#CEE0DC] bg-white px-3 text-xs"
                >
                  <option value="bn">বাংলা</option>
                  <option value="ar">العربية (হরকতসহ)</option>
                  <option value="en">English</option>
                  <option value="mixed">মিশ্র (বাংলা + আরবি/ইংরেজি)</option>
                </select>
              </label>
            </div>

            {availableChapters.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-[#315050]">
                  {lang === 'bn' ? 'অধ্যায় নির্বাচন (একাধিক):' : 'Select Chapters:'}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {availableChapters.map((ch) => {
                    const checked = selectedChapters.includes(ch);
                    return (
                      <button
                        key={ch}
                        type="button"
                        onClick={() =>
                          setSelectedChapters((prev) =>
                            checked ? prev.filter((x) => x !== ch) : [...prev, ch],
                          )
                        }
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                          checked
                            ? 'border-[#0F5C5C] bg-[#0F5C5C] text-white'
                            : 'border-[#CEE0DC] bg-white text-[#315050]'
                        }`}
                      >
                        {checked ? '✓ ' : ''}
                        {ch}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <input
                value={pageRange}
                onChange={(e) => setPageRange(e.target.value)}
                placeholder={lang === 'bn' ? 'পৃষ্ঠা সীমা (যেমন: ১-১২)' : 'Page range'}
                className="min-h-[38px] rounded-xl border border-[#CEE0DC] bg-white px-3 text-xs"
              />
              <input
                value={lessonFocus}
                onChange={(e) => setLessonFocus(e.target.value)}
                placeholder={lang === 'bn' ? 'নির্দিষ্ট পাঠ ফোকাস' : 'Lesson focus'}
                className="min-h-[38px] rounded-xl border border-[#CEE0DC] bg-white px-3 text-xs"
              />
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                className="min-h-[38px] rounded-xl border border-[#CEE0DC] bg-white px-3 text-xs"
              >
                {(['easy', 'medium', 'hard', 'mixed'] as DifficultyLevel[]).map((d) => (
                  <option key={d} value={d}>
                    {qs.difficulty[d]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Reference Mode */}
          <div className="surface-card space-y-2.5 p-4">
            <h3 className="text-sm font-bold text-[#102A2A]">
              {lang === 'bn' ? 'প্রশ্ন কাঠামো পদ্ধতি' : 'Pattern Mode'}
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {(['follow_reference', 'custom_structure', 'hybrid'] as ReferenceMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setReferenceMode(m)}
                  className={`min-h-[42px] rounded-xl border px-3 text-xs font-bold ${
                    referenceMode === m
                      ? 'border-[#0F5C5C] bg-[#0F5C5C] text-white'
                      : 'border-[#CEE0DC] bg-white text-[#315050]'
                  }`}
                >
                  {qs.refModes[m]}
                </button>
              ))}
            </div>
            {referenceMode !== 'custom_structure' && templates.length > 0 && (
              <select
                value={selectedTemplateId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedTemplateId(id);
                  const found = templates.find((x) => x.id === id);
                  if (found && referenceMode === 'follow_reference') {
                    setSections(found.sections.map((s) => ({ ...s, id: createQpId('sec') })));
                    setTotalMarks(found.totalMarks);
                  }
                }}
                className="min-h-[40px] w-full rounded-xl border border-[#CEE0DC] bg-white px-3 text-xs"
              >
                <option value="">
                  {lang === 'bn' ? 'নমুনা টেমপ্লেট নির্বাচন করুন' : 'Select reference template'}
                </option>
                {templates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.title} ({toLocaleDigits(tpl.totalMarks, lang)})
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Dynamic Section Builder */}
          <div className="surface-card space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#102A2A]">
                  {lang === 'bn' ? 'বিভাগ ও নম্বর বণ্টন' : 'Sections & Marks Distribution'}
                </h3>
                <p
                  className={`text-xs font-bold ${
                    Math.abs(plannedTotalMarks - totalMarks) < 0.01
                      ? 'text-[#0F5C5C]'
                      : 'text-[#B91C1C]'
                  }`}
                >
                  {lang === 'bn'
                    ? `পরিকল্পিত যোগফল: ${toLocaleDigits(plannedTotalMarks, lang)} / ${toLocaleDigits(totalMarks, lang)}`
                    : `Planned Sum: ${plannedTotalMarks} / ${totalMarks}`}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowAllTypes((v) => !v)}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#CEE0DC] bg-[#F4F8F7] px-2.5 text-[11px] font-bold text-[#315050]"
                >
                  <Filter className="h-3.5 w-3.5" />
                  <span>{showAllTypes ? 'বিষয়ভিত্তিক' : 'সব ১৭ ধরন'}</span>
                </button>
                <button
                  type="button"
                  onClick={addSection}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#0F5C5C] px-2.5 text-[11px] font-bold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{lang === 'bn' ? 'বিভাগ যোগ' : 'Add'}</span>
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {sections.map((sec) => {
                const secMarks = calculateSectionRequiredMarks(
                  sec.count,
                  sec.marksPerQuestion,
                  sec.requiredCount,
                );
                return (
                  <div
                    key={sec.id}
                    className="space-y-2 rounded-xl border border-[#DCEAE7] bg-[#F7FBFA] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <input
                        value={sec.name}
                        onChange={(e) =>
                          setSections((prev) =>
                            prev.map((x) => (x.id === sec.id ? { ...x, name: e.target.value } : x)),
                          )
                        }
                        className="min-h-[36px] flex-1 rounded-lg border border-[#CEE0DC] bg-white px-2.5 text-xs font-bold"
                      />
                      <span className="shrink-0 rounded-lg bg-[#E6F4F1] px-2 py-1 text-[11px] font-bold text-[#0F5C5C]">
                        = {toLocaleDigits(secMarks, lang)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSections((prev) => prev.filter((x) => x.id !== sec.id))}
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      <select
                        value={sec.questionType}
                        onChange={(e) =>
                          setSections((prev) =>
                            prev.map((x) =>
                              x.id === sec.id
                                ? { ...x, questionType: e.target.value as QuestionType }
                                : x,
                            ),
                          )
                        }
                        className="col-span-2 min-h-[36px] rounded-lg border border-[#CEE0DC] bg-white px-2 text-xs"
                      >
                        {selectableQuestionTypes.map((qt) => (
                          <option key={qt} value={qt}>
                            {qs.questionTypes[qt]}
                          </option>
                        ))}
                        {!selectableQuestionTypes.includes(sec.questionType) && (
                          <option value={sec.questionType}>
                            {qs.questionTypes[sec.questionType]}
                          </option>
                        )}
                      </select>
                      <label className="flex items-center gap-1 rounded-lg border border-[#CEE0DC] bg-white px-2 text-[11px]">
                        <span className="text-[#4D6A6A]">সংখ্যা:</span>
                        <input
                          type="number"
                          min={1}
                          max={40}
                          value={sec.count}
                          onChange={(e) =>
                            setSections((prev) =>
                              prev.map((x) =>
                                x.id === sec.id
                                  ? { ...x, count: Math.max(1, Number(e.target.value) || 1) }
                                  : x,
                              ),
                            )
                          }
                          className="min-h-[32px] w-full font-bold outline-none"
                        />
                      </label>
                      <label className="flex items-center gap-1 rounded-lg border border-[#CEE0DC] bg-white px-2 text-[11px]">
                        <span className="text-[#4D6A6A]">মান:</span>
                        <input
                          type="number"
                          min={0.5}
                          step={0.5}
                          max={50}
                          value={sec.marksPerQuestion}
                          onChange={(e) =>
                            setSections((prev) =>
                              prev.map((x) =>
                                x.id === sec.id
                                  ? {
                                      ...x,
                                      marksPerQuestion: Math.max(0.5, Number(e.target.value) || 1),
                                    }
                                  : x,
                              ),
                            )
                          }
                          className="min-h-[32px] w-full font-bold outline-none"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        value={sec.optionalRule || ''}
                        onChange={(e) =>
                          setSections((prev) =>
                            prev.map((x) =>
                              x.id === sec.id ? { ...x, optionalRule: e.target.value } : x,
                            ),
                          )
                        }
                        placeholder={
                          lang === 'bn'
                            ? 'ঐচ্ছিক নিয়ম (যেমন: যেকোনো ৫টির উত্তর)'
                            : 'Optional rule (e.g. Any 5 of 7)'
                        }
                        className="min-h-[34px] rounded-lg border border-[#CEE0DC] bg-white px-2.5 text-[11px]"
                      />
                      <input
                        type="number"
                        min={0}
                        max={sec.count}
                        value={sec.requiredCount ?? ''}
                        onChange={(e) =>
                          setSections((prev) =>
                            prev.map((x) =>
                              x.id === sec.id
                                ? {
                                    ...x,
                                    requiredCount: e.target.value
                                      ? Number(e.target.value)
                                      : undefined,
                                  }
                                : x,
                            ),
                          )
                        }
                        placeholder={
                          lang === 'bn'
                            ? 'কতটির নম্বর গণনা হবে (ঐচ্ছিক)'
                            : 'Required count for total marks'
                        }
                        className="min-h-[34px] rounded-lg border border-[#CEE0DC] bg-white px-2.5 text-[11px]"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              disabled={genBusy || !canAuthor}
              onClick={() => void handleGenerateQuestions()}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F5C5C] px-4 text-sm font-bold text-white shadow-sm hover:bg-[#0A4343] disabled:opacity-50"
            >
              {genBusy ? (
                <Loader2 className="h-4.5 w-4.5 animate-spin" />
              ) : (
                <Sparkles className="h-4.5 w-4.5" />
              )}
              <span>{qs.generateBtn}</span>
            </button>
          </div>
        </div>
      )}

      {/* ============ TAB 4: GENERATE & SELECT QUESTIONS ============ */}
      {tab === 'generate' && (
        <div className="space-y-3">
          {/* Mandatory AI Disclaimer */}
          <div className="flex items-start gap-2 rounded-xl border border-[#CEE0DC] bg-[#F1F9F7] px-3.5 py-2.5 text-[11px] font-semibold text-[#315050]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0F5C5C]" />
            <span>{qs.aiDisclaimer}</span>
          </div>

          {insufficientWarnings.length > 0 && (
            <div className="rounded-xl border border-[#F2D59B] bg-[#FEF7E6] p-3 text-xs text-[#9A6700]">
              <p className="font-bold">⚠ উৎস সতর্কতা:</p>
              <ul className="mt-1 list-disc space-y-0.5 ps-4">
                {insufficientWarnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Toolbar */}
          <div className="surface-card space-y-2.5 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold">
                <span className="text-[#4D6A6A]">
                  {lang === 'bn' ? 'নির্বাচিত পূর্ণমান:' : 'Selected Marks:'}{' '}
                </span>
                <span className={marksMatched ? 'text-[#0F5C5C]' : 'text-[#B91C1C]'}>
                  {toLocaleDigits(selectedTotalMarks, lang)} / {toLocaleDigits(totalMarks, lang)}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  disabled={genBusy || !canAuthor}
                  onClick={() => void handleGenerateQuestions()}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-[#0F5C5C] px-3 text-xs font-bold text-white disabled:opacity-50"
                >
                  {genBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  <span>{lang === 'bn' ? 'পুনরায় তৈরি' : 'Generate'}</span>
                </button>
                <button
                  type="button"
                  disabled={qcBusy || questions.length === 0}
                  onClick={() => void handleRunQualityCheck()}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[#8F6D2E] bg-[#FDF8EC] px-3 text-xs font-bold text-[#8F6D2E] disabled:opacity-50"
                >
                  {qcBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ShieldCheck className="h-3.5 w-3.5" />
                  )}
                  <span>{qs.qualityCheckBtn}</span>
                </button>
              </div>
            </div>

            {qualitySummary && (
              <p className="rounded-lg bg-[#E6F4F1] px-2.5 py-1.5 text-[11px] font-semibold text-[#0A4343]">
                {qualitySummary}
              </p>
            )}

            {questions.length > 0 && (
              <div className="flex flex-wrap gap-1.5 border-t border-[#EEF5F3] pt-2">
                <button
                  type="button"
                  onClick={() =>
                    setQuestions((prev) => prev.map((q) => ({ ...q, selected: true })))
                  }
                  className="rounded-lg border border-[#CEE0DC] bg-white px-2.5 py-1 text-[11px] font-bold text-[#315050]"
                >
                  {lang === 'bn' ? 'সব নির্বাচন' : 'Select All'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setQuestions((prev) => prev.map((q) => ({ ...q, selected: false })))
                  }
                  className="rounded-lg border border-[#CEE0DC] bg-white px-2.5 py-1 text-[11px] font-bold text-[#315050]"
                >
                  {lang === 'bn' ? 'সব বাতিল' : 'Deselect All'}
                </button>
                <button
                  type="button"
                  disabled={!canAuthor}
                  onClick={() => setQuestions((prev) => prev.filter((q) => !q.selected))}
                  className="rounded-lg bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-600"
                >
                  {lang === 'bn' ? 'নির্বাচিত মুছুন' : 'Delete Selected'}
                </button>
                <button
                  type="button"
                  disabled={!canAuthor}
                  onClick={() => void handleSaveAllSelectedToBank()}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#EBF5F2] px-2.5 py-1 text-[11px] font-bold text-[#0F5C5C]"
                >
                  <Database className="h-3 w-3" />
                  <span>{lang === 'bn' ? 'ব্যাংকে সেভ' : 'Save to Bank'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Question Cards */}
          {questions.length === 0 ? (
            <div className="surface-card p-6 text-center text-xs text-[#4D6A6A]">
              {lang === 'bn'
                ? 'এখনো কোনো প্রশ্ন তৈরি হয়নি। "সিলেবাস ও নিয়ম" ট্যাব থেকে AI দিয়ে প্রশ্ন তৈরি করুন অথবা প্রশ্ন ব্যাংক থেকে যুক্ত করুন।'
                : 'No questions generated yet. Generate from the Syllabus tab or add from the Question Bank.'}
            </div>
          ) : (
            questions.map((q, idx) => (
              <div
                key={q.id}
                className={`surface-card space-y-2 p-3.5 transition-opacity ${
                  q.selected ? '' : 'opacity-65'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setQuestions((prev) =>
                          prev.map((x) =>
                            x.id === q.id ? { ...x, selected: !x.selected } : x,
                          ),
                        )
                      }
                      className="text-[#0F5C5C]"
                      aria-label="Select question"
                    >
                      {q.selected ? (
                        <CheckSquare className="h-4.5 w-4.5" />
                      ) : (
                        <Square className="h-4.5 w-4.5 text-[#8CA8A8]" />
                      )}
                    </button>
                    <span className="text-xs font-bold text-[#0F5C5C]">
                      #{toLocaleDigits(idx + 1, lang)}
                    </span>
                    <span className="rounded bg-[#EBF5F2] px-2 py-0.5 text-[10px] font-bold text-[#0F5C5C]">
                      {q.sectionName}
                    </span>
                    <span className="rounded bg-[#F4F8F7] px-2 py-0.5 text-[10px] font-semibold text-[#315050]">
                      {qs.questionTypes[q.type]}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${qualityBadgeStyle(
                        q.qualityStatus,
                      )}`}
                    >
                      {qs.quality[q.qualityStatus]}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="rounded bg-[#FDF8EC] px-2 py-0.5 text-[10px] font-bold text-[#8F6D2E]">
                      {toLocaleDigits(q.marks, lang)} {lang === 'bn' ? 'নম্বর' : 'pts'}
                    </span>
                    <button
                      type="button"
                      onClick={() => moveQuestion(idx, -1)}
                      disabled={idx === 0}
                      className="rounded p-1 text-[#4D6A6A] disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveQuestion(idx, 1)}
                      disabled={idx === questions.length - 1}
                      className="rounded p-1 text-[#4D6A6A] disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <p className="whitespace-pre-wrap text-sm font-medium text-[#102A2A]">
                  {q.questionText}
                </p>

                {q.type === 'mcq' && q.options && q.options.length > 0 && (
                  <div className="grid grid-cols-1 gap-1 ps-3 text-xs text-[#315050] sm:grid-cols-2">
                    {q.options.map((o, oIdx) => (
                      <p key={oIdx}>
                        • {o}
                      </p>
                    ))}
                  </div>
                )}

                {q.qualityNotes && q.qualityNotes.length > 0 && (
                  <div className="rounded-lg bg-[#FEF7E6] px-2.5 py-1.5 text-[11px] text-[#9A6700]">
                    {q.qualityNotes.join(' | ')}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#4D6A6A]">
                  <span>
                    📖 {q.sourceRef.chapter || '-'} · Pg {q.sourceRef.pageNo || '-'}
                    {q.sourceRef.lesson ? ` · ${q.sourceRef.lesson}` : ''}
                  </span>
                  <span className="font-semibold">{qs.difficulty[q.difficulty]}</span>
                </div>

                {expandedAnswerIds[q.id] && canAuthor && (
                  <div className="rounded-lg border border-[#B8D9CE] bg-[#F1F9F6] px-3 py-1.5 text-xs text-[#0A4343]">
                    <span className="font-bold">উত্তর: </span>
                    <span className="whitespace-pre-wrap">{q.answer}</span>
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5 border-t border-[#EEF5F3] pt-2">
                  {canAuthor && (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedAnswerIds((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                      }
                      className="rounded-lg bg-[#EBF5F2] px-2.5 py-1 text-[11px] font-bold text-[#0F5C5C]"
                    >
                      {expandedAnswerIds[q.id] ? 'উত্তর লুকান' : 'উত্তর দেখুন'}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={!canAuthor}
                    onClick={() => setEditingQuestion({ ...q })}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#CEE0DC] bg-white px-2.5 py-1 text-[11px] font-bold text-[#315050]"
                  >
                    <Edit3 className="h-3 w-3" />
                    <span>{lang === 'bn' ? 'সম্পাদনা' : 'Edit'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={regenId === q.id || !canAuthor}
                    onClick={() => void handleGenerateQuestions({ singleReplace: q })}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#CEE0DC] bg-white px-2.5 py-1 text-[11px] font-bold text-[#0F5C5C]"
                  >
                    {regenId === q.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3 w-3" />
                    )}
                    <span>{lang === 'bn' ? 'বদলান' : 'Regen'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={!canAuthor}
                    onClick={() => void handleSaveToBank(q)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#CEE0DC] bg-white px-2.5 py-1 text-[11px] font-bold text-[#8F6D2E]"
                  >
                    <Database className="h-3 w-3" />
                    <span>ব্যাংক</span>
                  </button>
                  <button
                    type="button"
                    disabled={!canAuthor}
                    onClick={() => setQuestions((prev) => prev.filter((x) => x.id !== q.id))}
                    className="ms-auto rounded-lg bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}

          {/* Save / Approve / Finalize Footer */}
          {questions.length > 0 && (
            <div className="surface-card space-y-2 p-3.5">
              {!marksMatched && (
                <div className="flex items-center gap-2 rounded-lg bg-[#FEF2F2] px-3 py-2 text-[11px] font-bold text-[#B91C1C]">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{qs.marksMismatchError}</span>
                </div>
              )}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <button
                  type="button"
                  disabled={!canAuthor}
                  onClick={() => void handlePersistPaper('draft')}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#0F5C5C] bg-white text-xs font-bold text-[#0F5C5C] disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  <span>{qs.saveDraft}</span>
                </button>
                <button
                  type="button"
                  disabled={!canApprovePaper || !marksMatched}
                  onClick={() => void handlePersistPaper('approved')}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#0F5C5C] text-xs font-bold text-white disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{qs.approvePaper}</span>
                </button>
                <button
                  type="button"
                  disabled={!canApprovePaper || !marksMatched}
                  onClick={() => void handlePersistPaper('final')}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#8F6D2E] text-xs font-bold text-white disabled:opacity-50"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>{qs.finalizePaper}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ============ TAB 5: QUESTION BANK ============ */}
      {tab === 'bank' && (
        <div className="space-y-3">
          <div className="surface-card grid grid-cols-1 gap-2 p-3.5 sm:grid-cols-3">
            <input
              value={bankSearch}
              onChange={(e) => setBankSearch(e.target.value)}
              placeholder={lang === 'bn' ? 'প্রশ্ন, অধ্যায় বা বিষয় খুঁজুন...' : 'Search bank...'}
              className="min-h-[38px] rounded-xl border border-[#CEE0DC] bg-white px-3 text-xs"
            />
            <select
              value={bankClassFilter}
              onChange={(e) => setBankClassFilter(e.target.value as ClassId | 'all')}
              className="min-h-[38px] rounded-xl border border-[#CEE0DC] bg-white px-3 text-xs"
            >
              <option value="all">{lang === 'bn' ? 'সব শ্রেণি' : 'All Classes'}</option>
              {CLASS_IDS.map((c) => (
                <option key={c} value={c}>
                  {t.classes[c]}
                </option>
              ))}
            </select>
            <select
              value={bankTypeFilter}
              onChange={(e) => setBankTypeFilter(e.target.value as QuestionType | 'all')}
              className="min-h-[38px] rounded-xl border border-[#CEE0DC] bg-white px-3 text-xs"
            >
              <option value="all">{lang === 'bn' ? 'সব ধরন' : 'All Types'}</option>
              {ALL_QUESTION_TYPES.map((qt) => (
                <option key={qt} value={qt}>
                  {qs.questionTypes[qt]}
                </option>
              ))}
            </select>
          </div>

          {filteredBank.length === 0 ? (
            <div className="surface-card p-6 text-center text-xs text-[#4D6A6A]">
              {lang === 'bn' ? 'প্রশ্ন ব্যাংকে কোনো প্রশ্ন পাওয়া যায়নি।' : 'No questions found in bank.'}
            </div>
          ) : (
            filteredBank.map((q) => (
              <div key={q.id} className="surface-card space-y-2 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px] font-bold">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {q.classId && (
                      <span className="rounded bg-[#EBF5F2] px-2 py-0.5 text-[#0F5C5C]">
                        {t.classes[q.classId]}
                      </span>
                    )}
                    <span className="rounded bg-[#F4F8F7] px-2 py-0.5 text-[#315050]">
                      {qs.questionTypes[q.type]}
                    </span>
                    <span className="rounded bg-[#FDF8EC] px-2 py-0.5 text-[#8F6D2E]">
                      ব্যবহৃত: {toLocaleDigits(q.usedCount || 1, lang)} বার
                    </span>
                  </div>
                  <span className="text-[#4D6A6A]">{q.academicYear || ''}</span>
                </div>
                <p className="text-sm text-[#102A2A]">{q.questionText}</p>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-[#4D6A6A]">
                    {q.subject || '-'} · {q.sourceRef.chapter || '-'}
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={!canAuthor}
                      onClick={() => handleAddFromBank(q)}
                      className="rounded-lg bg-[#0F5C5C] px-2.5 py-1 text-[11px] font-bold text-white"
                    >
                      + প্রশ্নপত্রে যোগ
                    </button>
                    {canDeleteBankItem && (
                      <button
                        type="button"
                        onClick={() => {
                          setBank((prev) => prev.filter((x) => x.id !== q.id));
                          void cloudDeleteBankQuestion(q.id);
                        }}
                        className="rounded-lg bg-red-50 px-2 py-1 text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ============ TAB 6: SAVED PAPERS & PRINT + ADMIN PERMISSIONS ============ */}
      {tab === 'papers' && (
        <div className="space-y-3.5">
          {papers.length === 0 ? (
            <div className="surface-card p-6 text-center text-xs text-[#4D6A6A]">
              {lang === 'bn'
                ? 'এখনো কোনো প্রশ্নপত্র সংরক্ষিত নেই।'
                : 'No saved question papers yet.'}
            </div>
          ) : (
            papers.map((p) => (
              <div key={p.id} className="surface-card space-y-2.5 p-3.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-bold text-[#102A2A]">{p.title}</h4>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${statusBadgeStyle(
                          p.status,
                        )}`}
                      >
                        {qs.status[p.status]}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#4D6A6A]">
                      {t.classes[p.syllabus.classId]} · {p.syllabus.subject} ·{' '}
                      {toLocaleDigits(p.syllabus.totalMarks, lang)}{' '}
                      {lang === 'bn' ? 'নম্বর' : 'marks'} ·{' '}
                      {toLocaleDigits(p.questions.filter((q) => q.selected).length, lang)}{' '}
                      {lang === 'bn' ? 'টি প্রশ্ন' : 'questions'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPreviewPaper(p)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#0F5C5C] px-3 text-xs font-bold text-white"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>{lang === 'bn' ? 'প্রিভিউ, Word ও PDF' : 'Preview / Word / PDF'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={!canAuthor}
                    onClick={() => handleLoadPaperIntoEditor(p)}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[#CEE0DC] bg-white px-2.5 text-xs font-bold text-[#315050]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>{lang === 'bn' ? 'সম্পাদনা' : 'Edit'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const now = new Date().toISOString();
                      const copy: QpQuestionPaper = {
                        ...p,
                        id: createQpId('qp'),
                        title: `${p.title} (Copy)`,
                        status: 'draft',
                        createdBy: username,
                        createdAt: now,
                        updatedAt: now,
                        revisions: [
                          {
                            at: now,
                            by: username,
                            role: userRole,
                            action: 'Duplicated',
                            status: 'draft',
                          },
                        ],
                      };
                      setPapers((prev) => [copy, ...prev]);
                      void cloudSavePaper(copy);
                      notify(lang === 'bn' ? 'প্রশ্নপত্রের কপি তৈরি হয়েছে' : 'Duplicated');
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[#CEE0DC] bg-white px-2.5 text-xs font-bold text-[#0F5C5C]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>{lang === 'bn' ? 'কপি' : 'Copy'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setHistoryPaper(p)}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[#CEE0DC] bg-white px-2.5 text-xs font-bold text-[#4D6A6A]"
                  >
                    <History className="h-3.5 w-3.5" />
                    <span>{lang === 'bn' ? 'ইতিহাস' : 'Log'}</span>
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setPapers((prev) => prev.filter((x) => x.id !== p.id));
                        void cloudDeletePaper(p.id);
                      }}
                      className="ms-auto inline-flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}

          {/* Admin Permissions Control Panel */}
          {isAdmin && (
            <div className="surface-card space-y-2.5 border border-[#D4B876] p-4">
              <h3 className="flex items-center gap-2 text-sm font-bold text-[#102A2A]">
                <ShieldCheck className="h-4.5 w-4.5 text-[#8F6D2E]" />
                <span>{lang === 'bn' ? 'অ্যাডমিন অনুমতি নিয়ন্ত্রণ' : 'Admin Permissions'}</span>
              </h3>
              {[
                {
                  key: 'requireOcrApproval' as const,
                  label:
                    lang === 'bn'
                      ? 'প্রশ্ন তৈরির আগে OCR যাচাই ও অনুমোদন বাধ্যতামূলক'
                      : 'Require teacher OCR verification before generating',
                },
                {
                  key: 'teachersCanApprove' as const,
                  label:
                    lang === 'bn'
                      ? 'শিক্ষকরা প্রশ্নপত্র অনুমোদন/চূড়ান্ত করতে পারবেন'
                      : 'Allow teachers to approve/finalize papers',
                },
                {
                  key: 'teachersCanDeleteBank' as const,
                  label:
                    lang === 'bn'
                      ? 'শিক্ষকরা প্রশ্ন ব্যাংক থেকে প্রশ্ন মুছতে পারবেন'
                      : 'Allow teachers to delete from Question Bank',
                },
              ].map((perm) => (
                <label
                  key={perm.key}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-xl bg-[#F7FBFA] px-3 py-2 text-xs font-semibold text-[#102A2A]"
                >
                  <span>{perm.label}</span>
                  <input
                    type="checkbox"
                    checked={permissions[perm.key]}
                    onChange={(e) =>
                      void handleSavePermissions({
                        ...permissions,
                        [perm.key]: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-[#0F5C5C]"
                  />
                </label>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ============ IMAGE CROP/ROTATE/ZOOM MODAL ============ */}
      {editingImageItem && (
        <QpImageEditorModal
          lang={lang}
          imageUrl={editingImageItem.dataUrl}
          fileName={editingImageItem.fileName}
          initialRotation={editingImageItem.rotation}
          onCancel={() => setEditingImageItem(null)}
          onApply={(editedDataUrl, rot) => {
            setUploadQueue((prev) =>
              prev.map((x) =>
                x.id === editingImageItem.id
                  ? { ...x, dataUrl: editedDataUrl, rotation: rot, status: 'pending' }
                  : x,
              ),
            );
            setEditingImageItem(null);
            notify(lang === 'bn' ? 'ছবি আপডেট হয়েছে' : 'Image updated');
          }}
        />
      )}

      {/* ============ EDIT QUESTION MODAL ============ */}
      {editingQuestion && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3"
          onClick={() => setEditingQuestion(null)}
        >
          <div
            className="w-full max-w-lg space-y-3 rounded-2xl bg-white p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-bold text-[#102A2A]">
              {lang === 'bn' ? 'প্রশ্ন সম্পাদনা' : 'Edit Question'}
            </h3>
            <textarea
              rows={3}
              value={editingQuestion.questionText}
              onChange={(e) =>
                setEditingQuestion({ ...editingQuestion, questionText: e.target.value })
              }
              className="w-full rounded-xl border border-[#CEE0DC] p-2.5 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1 text-[11px] font-semibold text-[#315050]">
                <span>{lang === 'bn' ? 'নম্বর' : 'Marks'}</span>
                <input
                  type="number"
                  min={0.5}
                  step={0.5}
                  value={editingQuestion.marks}
                  onChange={(e) =>
                    setEditingQuestion({
                      ...editingQuestion,
                      marks: Math.max(0.5, Number(e.target.value) || 1),
                    })
                  }
                  className="min-h-[36px] w-full rounded-lg border border-[#CEE0DC] px-2 text-xs"
                />
              </label>
              <label className="space-y-1 text-[11px] font-semibold text-[#315050]">
                <span>{lang === 'bn' ? 'কঠিনতা' : 'Difficulty'}</span>
                <select
                  value={editingQuestion.difficulty}
                  onChange={(e) =>
                    setEditingQuestion({
                      ...editingQuestion,
                      difficulty: e.target.value as 'easy' | 'medium' | 'hard',
                    })
                  }
                  className="min-h-[36px] w-full rounded-lg border border-[#CEE0DC] px-2 text-xs"
                >
                  <option value="easy">{qs.difficulty.easy}</option>
                  <option value="medium">{qs.difficulty.medium}</option>
                  <option value="hard">{qs.difficulty.hard}</option>
                </select>
              </label>
            </div>
            <label className="block space-y-1 text-[11px] font-semibold text-[#315050]">
              <span>{lang === 'bn' ? 'উত্তর (শুধু শিক্ষকের উত্তরমালায়)' : 'Answer Key'}</span>
              <textarea
                rows={2}
                value={editingQuestion.answer}
                onChange={(e) =>
                  setEditingQuestion({ ...editingQuestion, answer: e.target.value })
                }
                className="w-full rounded-xl border border-[#CEE0DC] p-2.5 text-xs"
              />
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditingQuestion(null)}
                className="min-h-[40px] flex-1 rounded-xl border border-[#CEE0DC] text-xs font-bold text-[#315050]"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuestions((prev) =>
                    prev.map((x) => (x.id === editingQuestion.id ? editingQuestion : x)),
                  );
                  setEditingQuestion(null);
                }}
                className="min-h-[40px] flex-1 rounded-xl bg-[#0F5C5C] text-xs font-bold text-white"
              >
                {t.save}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============ REVISION HISTORY MODAL ============ */}
      {historyPaper && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3"
          onClick={() => setHistoryPaper(null)}
        >
          <div
            className="w-full max-w-md space-y-3 rounded-2xl bg-white p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-bold text-[#102A2A]">
              {lang === 'bn' ? 'সংশোধনের ইতিহাস' : 'Revision History'} — {historyPaper.title}
            </h3>
            <div className="max-h-64 space-y-1.5 overflow-y-auto text-xs">
              {historyPaper.revisions.map((r, i) => (
                <div key={i} className="rounded-lg bg-[#F4F8F7] px-3 py-2">
                  <p className="font-bold text-[#0F5C5C]">{r.action}</p>
                  <p className="text-[11px] text-[#4D6A6A]">
                    {r.by} ({r.role}) · {new Date(r.at).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setHistoryPaper(null)}
              className="min-h-[40px] w-full rounded-xl bg-[#0F5C5C] text-xs font-bold text-white"
            >
              {lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
