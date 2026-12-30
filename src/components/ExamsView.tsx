import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  Pencil,
  Plus,
  Printer,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type { ClassId, Exam, ExamMarksMap, ExamSubject, Language, MadrasahProfile, Student } from '../types';
import { CLASS_IDS, formatDate, toLocaleDigits, type TranslationDict } from '../i18n';
import { getTodayISO } from '../data/seed';
import {
  calculateSubjectGrade,
  computeExamResults,
  formatGPA,
  formatOrdinal,
  type StudentExamSummary,
} from '../utils/grading';
import { MarksheetModal } from './MarksheetModal';
import { ReadOnlyBanner } from './ReadOnlyBanner';

interface ExamsViewProps {
  lang: Language;
  t: TranslationDict;
  profile: MadrasahProfile;
  students: Student[];
  exams: Exam[];
  examMarks: ExamMarksMap;
  onAddExam: (exam: Omit<Exam, 'id'>) => Exam;
  onUpdateExam: (exam: Exam) => void;
  onDeleteExam: (id: string) => void;
  onSaveStudentMarks: (examId: string, studentId: string, marks: Record<string, number>) => void;
  onBack: () => void;
  readOnlyExams?: boolean;
  readOnlyMarks?: boolean;
}

const SUBJECT_UI: Record<
  Language,
  {
    addManualBtn: string;
    manageBtn: string;
    addModalTitle: string;
    manageModalTitle: string;
    namePlaceholder: string;
    fullMarksLabel: string;
    passMarksLabel: string;
    addConfirmBtn: string;
    saveChangesBtn: string;
    nameRequiredError: string;
    addedNotice: string;
    updatedNotice: string;
    minOneSubjectHint: string;
    maxSubjectsError: string;
    removeConfirmHint: string;
    confirmRemoveBtn: string;
  }
> = {
  bn: {
    addManualBtn: 'নতুন বিষয় যোগ করুন',
    manageBtn: 'বিষয় সম্পাদনা',
    addModalTitle: 'নতুন বিষয় যোগ করুন',
    manageModalTitle: 'বিষয়সমূহ সম্পাদনা করুন',
    namePlaceholder: 'যেমন: আরবি / সাধারণ জ্ঞান / হাতের লেখা',
    fullMarksLabel: 'পূর্ণমান',
    passMarksLabel: 'পাস নম্বর',
    addConfirmBtn: 'বিষয় যোগ করুন',
    saveChangesBtn: 'পরিবর্তন সংরক্ষণ করুন',
    nameRequiredError: 'অনুগ্রহ করে বিষয়ের নাম লিখুন।',
    addedNotice: 'নতুন বিষয় যুক্ত হয়েছে।',
    updatedNotice: 'বিষয় তালিকা হালনাগাদ হয়েছে।',
    minOneSubjectHint: 'কমপক্ষে একটি বিষয় থাকতে হবে।',
    maxSubjectsError: 'একটি পরীক্ষায় সর্বোচ্চ ৪০টি বিষয় যোগ করা যাবে।',
    removeConfirmHint: 'এই বিষয়টি তালিকা থেকে মুছে ফেলবেন?',
    confirmRemoveBtn: 'মুছুন',
  },
  ar: {
    addManualBtn: 'إضافة مادة جديدة',
    manageBtn: 'تعديل المواد',
    addModalTitle: 'إضافة مادة جديدة',
    manageModalTitle: 'تعديل مواد الاختبار',
    namePlaceholder: 'مثال: الخط العربي / الفقه / السيرة',
    fullMarksLabel: 'الدرجة الكاملة',
    passMarksLabel: 'درجة النجاح',
    addConfirmBtn: 'إضافة المادة',
    saveChangesBtn: 'حفظ التغييرات',
    nameRequiredError: 'يرجى إدخال اسم المادة.',
    addedNotice: 'تمت إضافة المادة الجديدة.',
    updatedNotice: 'تم تحديث قائمة المواد.',
    minOneSubjectHint: 'يجب أن تبقى مادة واحدة على الأقل.',
    maxSubjectsError: 'يمكن إضافة 40 مادة كحد أقصى لكل اختبار.',
    removeConfirmHint: 'هل تريد حذف هذه المادة من القائمة؟',
    confirmRemoveBtn: 'حذف',
  },
  en: {
    addManualBtn: 'Add Subject',
    manageBtn: 'Edit Subjects',
    addModalTitle: 'Add New Subject',
    manageModalTitle: 'Edit Exam Subjects',
    namePlaceholder: 'e.g., Arabic / General Knowledge / Handwriting',
    fullMarksLabel: 'Full Marks',
    passMarksLabel: 'Pass Marks',
    addConfirmBtn: 'Add Subject',
    saveChangesBtn: 'Save Changes',
    nameRequiredError: 'Please enter a subject name.',
    addedNotice: 'New subject added.',
    updatedNotice: 'Subject list updated.',
    minOneSubjectHint: 'At least one subject is required.',
    maxSubjectsError: 'A maximum of 40 subjects can be added per exam.',
    removeConfirmHint: 'Remove this subject from the exam?',
    confirmRemoveBtn: 'Remove',
  },
};

const DEFAULT_SUBJECTS = (lang: Language): Array<{ id: string; name: string; fullMarks: string; passMarks: string }> => {
  if (lang === 'ar') {
    return [
      { id: 'draft-1', name: 'القرآن والتجويد', fullMarks: '100', passMarks: '33' },
      { id: 'draft-2', name: 'الحديث والفقه', fullMarks: '100', passMarks: '33' },
      { id: 'draft-3', name: 'اللغة العربية', fullMarks: '100', passMarks: '33' },
      { id: 'draft-4', name: 'الرياضيات', fullMarks: '100', passMarks: '33' },
      { id: 'draft-5', name: 'الإنجليزية', fullMarks: '100', passMarks: '33' },
    ];
  }
  if (lang === 'en') {
    return [
      { id: 'draft-1', name: 'Quran & Tajweed', fullMarks: '100', passMarks: '33' },
      { id: 'draft-2', name: 'Hadith & Masail', fullMarks: '100', passMarks: '33' },
      { id: 'draft-3', name: 'Bengali', fullMarks: '100', passMarks: '33' },
      { id: 'draft-4', name: 'Mathematics', fullMarks: '100', passMarks: '33' },
      { id: 'draft-5', name: 'English', fullMarks: '100', passMarks: '33' },
    ];
  }
  return [
    { id: 'draft-1', name: 'কুরআন ও তাজবীদ', fullMarks: '100', passMarks: '33' },
    { id: 'draft-2', name: 'হাদিস ও মাসআলা', fullMarks: '100', passMarks: '33' },
    { id: 'draft-3', name: 'বাংলা', fullMarks: '100', passMarks: '33' },
    { id: 'draft-4', name: 'গণিত', fullMarks: '100', passMarks: '33' },
    { id: 'draft-5', name: 'ইংরেজি', fullMarks: '100', passMarks: '33' },
  ];
};

const DEFAULT_TERM = (lang: Language): string =>
  lang === 'ar' ? 'نصفي' : lang === 'en' ? 'Mid-Term' : 'ষাণ্মাসিক';

export const ExamsView: React.FC<ExamsViewProps> = ({
  lang,
  t,
  profile,
  students,
  exams,
  examMarks,
  onAddExam,
  onUpdateExam,
  onDeleteExam,
  onSaveStudentMarks,
  onBack,
  readOnlyExams = false,
  readOnlyMarks = false,
}) => {
  const sui = SUBJECT_UI[lang];
  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<'marks' | 'results'>('results');
  const [activeStudentId, setActiveStudentId] = useState<string>('');
  const [draftMarks, setDraftMarks] = useState<Record<string, string>>({});
  const [savedToast, setSavedToast] = useState(false);
  const [subjectNotice, setSubjectNotice] = useState<string | null>(null);
  const prevExamStudentMarksKeyRef = useRef<string>('');

  // Manual subject add / manage modal state (inside Marks Entry)
  const [showAddSubjectModal, setShowAddSubjectModal] = useState(false);
  const [newSubName, setNewSubName] = useState('');
  const [newSubFull, setNewSubFull] = useState('100');
  const [newSubPass, setNewSubPass] = useState('33');
  const [newSubError, setNewSubError] = useState('');

  const [showManageSubjectsModal, setShowManageSubjectsModal] = useState(false);
  const [editSubjectsDraft, setEditSubjectsDraft] = useState<
    Array<{ id: string; name: string; fullMarks: string; passMarks: string }>
  >([]);
  const [manageError, setManageError] = useState('');
  const [pendingRemoveSubId, setPendingRemoveSubId] = useState<string | null>(null);

  // Create exam modal state
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [classId, setClassId] = useState<ClassId>('nurani1');
  const [term, setTerm] = useState(() => DEFAULT_TERM(lang));
  const [date, setDate] = useState(getTodayISO());
  const [subjectsDraft, setSubjectsDraft] = useState(() => DEFAULT_SUBJECTS(lang));
  const [createError, setCreateError] = useState('');

  // Confirm delete & marksheet modal
  const [deletingExamId, setDeletingExamId] = useState<string | null>(null);
  const [marksheetStudentId, setMarksheetStudentId] = useState<string | null>(null);

  const selectedExam = exams.find((e) => e.id === selectedExamId) ?? null;

  const classStudents = useMemo(() => {
    if (!selectedExam) return [];
    return students
      .filter((s) => s.classId === selectedExam.classId)
      .sort((a, b) => a.roll - b.roll);
  }, [students, selectedExam]);

  const examResults = useMemo<StudentExamSummary[]>(() => {
    if (!selectedExam) return [];
    return computeExamResults(selectedExam, students, examMarks);
  }, [selectedExam, students, examMarks]);

  const gradedCount = useMemo(
    () => examResults.filter((r) => r.hasAnyMarks).length,
    [examResults],
  );

  const passCount = useMemo(
    () => examResults.filter((r) => r.passed).length,
    [examResults],
  );

  const highestGpa = useMemo(() => {
    const gpas = examResults.filter((r) => r.hasAnyMarks).map((r) => r.gpa);
    return gpas.length > 0 ? Math.max(...gpas) : 0;
  }, [examResults]);

  const sortedByMerit = useMemo(() => {
    return [...examResults].sort((a, b) => {
      if (a.meritPosition && b.meritPosition) return a.meritPosition - b.meritPosition;
      if (a.meritPosition) return -1;
      if (b.meritPosition) return 1;
      return a.student.roll - b.student.roll;
    });
  }, [examResults]);

  // Select first student when opening an exam
  useEffect(() => {
    if (selectedExam && classStudents.length > 0) {
      if (!classStudents.some((s) => s.id === activeStudentId)) {
        setActiveStudentId(classStudents[0].id);
      }
    } else if (!selectedExam) {
      setActiveStudentId('');
    }
  }, [selectedExam, classStudents, activeStudentId]);

  // Load saved marks into draft when switching student/exam; preserve unsaved typed marks when only subjects change
  useEffect(() => {
    if (!selectedExam || !activeStudentId) {
      prevExamStudentMarksKeyRef.current = '';
      setDraftMarks({});
      return;
    }
    const existing = examMarks[selectedExam.id]?.[activeStudentId] ?? {};
    const marksSignature = JSON.stringify(existing);
    const key = `${selectedExam.id}::${activeStudentId}::${marksSignature}`;

    if (prevExamStudentMarksKeyRef.current !== key) {
      prevExamStudentMarksKeyRef.current = key;
      const nextDraft: Record<string, string> = {};
      for (const sub of selectedExam.subjects) {
        nextDraft[sub.id] = typeof existing[sub.id] === 'number' ? String(existing[sub.id]) : '';
      }
      setDraftMarks(nextDraft);
      setSavedToast(false);
    } else {
      setDraftMarks((prev) => {
        const merged: Record<string, string> = {};
        for (const sub of selectedExam.subjects) {
          merged[sub.id] =
            sub.id in prev
              ? prev[sub.id]
              : typeof existing[sub.id] === 'number'
                ? String(existing[sub.id])
                : '';
        }
        return merged;
      });
    }
  }, [selectedExam, activeStudentId, examMarks]);

  const showSubjectToast = (msg: string) => {
    setSubjectNotice(msg);
    window.setTimeout(() => setSubjectNotice(null), 3000);
  };

  const openAddSubjectModal = () => {
    if (readOnlyExams) return;
    setNewSubName('');
    setNewSubFull('100');
    setNewSubPass('33');
    setNewSubError('');
    setShowAddSubjectModal(true);
  };

  const handleConfirmAddManualSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnlyExams || !selectedExam) return;
    const trimmed = newSubName.trim();
    if (!trimmed) {
      setNewSubError(sui.nameRequiredError);
      return;
    }
    if (selectedExam.subjects.length >= 40) {
      setNewSubError(sui.maxSubjectsError);
      return;
    }
    const full = Math.max(1, Number(newSubFull) || 100);
    const pass = Math.max(0, Math.min(Number(newSubPass) || 0, full));
    const newSubject: ExamSubject = {
      id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      fullMarks: full,
      passMarks: pass,
    };
    onUpdateExam({
      ...selectedExam,
      subjects: [...selectedExam.subjects, newSubject],
    });
    setDraftMarks((prev) => ({ ...prev, [newSubject.id]: '' }));
    setShowAddSubjectModal(false);
    showSubjectToast(sui.addedNotice);
  };

  const openManageSubjectsModal = () => {
    if (readOnlyExams || !selectedExam) return;
    setEditSubjectsDraft(
      selectedExam.subjects.map((sub) => ({
        id: sub.id,
        name: sub.name,
        fullMarks: String(sub.fullMarks),
        passMarks: String(sub.passMarks),
      })),
    );
    setManageError('');
    setPendingRemoveSubId(null);
    setShowManageSubjectsModal(true);
  };

  const handleSaveManagedSubjects = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnlyExams || !selectedExam) return;
    const cleaned: ExamSubject[] = editSubjectsDraft
      .map((item) => {
        const full = Math.max(1, Number(item.fullMarks) || 100);
        const pass = Math.max(0, Math.min(Number(item.passMarks) || 0, full));
        return {
          id: item.id,
          name: item.name.trim(),
          fullMarks: full,
          passMarks: pass,
        };
      })
      .filter((item) => item.name.length > 0);

    if (cleaned.length === 0) {
      setManageError(sui.minOneSubjectHint);
      return;
    }
    if (cleaned.length > 40) {
      setManageError(sui.maxSubjectsError);
      return;
    }
    onUpdateExam({
      ...selectedExam,
      subjects: cleaned,
    });
    setShowManageSubjectsModal(false);
    setPendingRemoveSubId(null);
    showSubjectToast(sui.updatedNotice);
  };

  const openCreateModal = () => {
    setTitle('');
    setClassId('nurani1');
    setTerm(DEFAULT_TERM(lang));
    setDate(getTodayISO());
    setSubjectsDraft(DEFAULT_SUBJECTS(lang));
    setCreateError('');
    setShowCreate(true);
  };

  const handleAddSubjectRow = () => {
    setSubjectsDraft((prev) => [
      ...prev,
      { id: `draft-${Date.now()}`, name: '', fullMarks: '100', passMarks: '33' },
    ]);
  };

  const handleRemoveSubjectRow = (id: string) => {
    if (subjectsDraft.length <= 1) return;
    setSubjectsDraft((prev) => prev.filter((item) => item.id !== id));
  };

  const handleCreateExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnlyExams) return;
    const cleanSubjects: ExamSubject[] = subjectsDraft
      .map((s, idx) => ({
        id: `sub-${Date.now()}-${idx}`,
        name: s.name.trim(),
        fullMarks: Math.max(1, Number(s.fullMarks) || 100),
        passMarks: Math.max(0, Math.min(Number(s.passMarks) || 33, Number(s.fullMarks) || 100)),
      }))
      .filter((s) => s.name.length > 0);

    if (!title.trim() || cleanSubjects.length === 0) {
      setCreateError(t.exams.createError);
      return;
    }

    const created = onAddExam({
      title: title.trim(),
      classId,
      term: term.trim() || DEFAULT_TERM(lang),
      date: date || getTodayISO(),
      subjects: cleanSubjects,
    });
    setShowCreate(false);
    setSelectedExamId(created.id);
    setDetailTab('marks');
  };

  const handleSaveMarks = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnlyMarks || !selectedExam || !activeStudentId) return;
    const numeric: Record<string, number> = {};
    for (const sub of selectedExam.subjects) {
      const raw = (draftMarks[sub.id] ?? '').trim();
      if (raw !== '') {
        const val = Number(raw);
        if (!Number.isNaN(val)) {
          numeric[sub.id] = Math.min(Math.max(0, val), sub.fullMarks);
        }
      }
    }
    onSaveStudentMarks(selectedExam.id, activeStudentId, numeric);
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 3000);
  };

  // Compute live preview for the active student in Enter Marks tab
  const activeStudentDraftSummary = useMemo(() => {
    if (!selectedExam || !activeStudentId) return null;
    const tempMarks: Record<string, number> = {};
    for (const sub of selectedExam.subjects) {
      const raw = (draftMarks[sub.id] ?? '').trim();
      if (raw !== '') {
        const val = Number(raw);
        if (!Number.isNaN(val)) {
          tempMarks[sub.id] = Math.min(Math.max(0, val), sub.fullMarks);
        }
      }
    }
    const previewAll: ExamMarksMap = {
      ...examMarks,
      [selectedExam.id]: {
        ...(examMarks[selectedExam.id] ?? {}),
        [activeStudentId]: tempMarks,
      },
    };
    const results = computeExamResults(selectedExam, students, previewAll);
    return results.find((r) => r.student.id === activeStudentId) ?? null;
  }, [selectedExam, activeStudentId, draftMarks, examMarks, students]);

  const activeIdx = classStudents.findIndex((s) => s.id === activeStudentId);

  const marksheetSummary = useMemo(() => {
    if (!marksheetStudentId) return null;
    return examResults.find((r) => r.student.id === marksheetStudentId) ?? null;
  }, [marksheetStudentId, examResults]);

  // View 1: Exam List
  if (!selectedExam) {
    const sortedExams = [...exams].sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0));

    return (
      <div className="animate-fade-up space-y-4 pb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-[#DFECE9] text-[#102A2A] hover:bg-[#EBF5F2]"
              aria-label={t.menu.backToMenu}
            >
              <ArrowLeft className={`h-4.5 w-4.5 ${lang === 'ar' ? 'rotate-180' : ''}`} />
            </button>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-[#102A2A] sm:text-xl truncate">{t.exams.title}</h2>
              <p className="text-xs text-[#4D6A6A] truncate">{t.exams.subtitle}</p>
            </div>
          </div>
          {!readOnlyExams && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#0F5C5C] px-4 text-xs font-semibold text-white hover:bg-[#0A4343] whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>{t.exams.createNew}</span>
            </button>
          )}
        </div>

        {readOnlyMarks ? (
          <ReadOnlyBanner lang={lang} />
        ) : (
          readOnlyExams && (
            <div className="rounded-xl border border-[#DCEAE7] bg-[#EBF5F2] px-3.5 py-2.5 text-xs font-medium text-[#0F5C5C]">
              {t.auth.restrictedTeacherNotice}
            </div>
          )
        )}

        {sortedExams.length === 0 ? (
          <div className="surface-card px-6 py-12 text-center">
            <FileSpreadsheet className="mx-auto h-9 w-9 text-[#8CA8A8]" />
            <p className="mt-2 text-base font-bold text-[#102A2A]">{t.exams.emptyTitle}</p>
            <p className="mt-1 text-sm text-[#4D6A6A]">{t.exams.emptyBody}</p>
            {!readOnlyExams && (
              <button
                type="button"
                onClick={openCreateModal}
                className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0F5C5C] px-5 text-sm font-semibold text-white"
              >
                <Plus className="h-4 w-4" />
                <span>{t.exams.createNew}</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {sortedExams.map((exam) => {
              const results = computeExamResults(exam, students, examMarks);
              const exGraded = results.filter((r) => r.hasAnyMarks).length;
              const exPassed = results.filter((r) => r.passed).length;

              return (
                <article key={exam.id} className="surface-card flex flex-col justify-between p-4 sm:p-5">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedExamId(exam.id);
                          setDetailTab('results');
                        }}
                        className="flex-1 text-start min-w-0"
                      >
                        <p className="text-xs font-medium text-[#0F5C5C] tabular-nums">
                          <span>{t.classes[exam.classId]}</span>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span>{exam.term}</span>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span>{formatDate(exam.date, lang)}</span>
                        </p>
                        <h3 className="mt-1 text-base font-bold text-[#102A2A] leading-snug">
                          {exam.title}
                        </h3>
                      </button>
                      {!readOnlyExams && (
                        <button
                          type="button"
                          onClick={() => setDeletingExamId(exam.id)}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#648282] hover:bg-red-50 hover:text-red-600"
                          aria-label={t.delete}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    <p className="mt-2.5 text-xs text-[#4D6A6A] tabular-nums">
                      <span>{toLocaleDigits(exam.subjects.length, lang)} {t.exams.subjectCountUnit}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span>{t.exams.gradedLabel}: {toLocaleDigits(exGraded, lang)}/{toLocaleDigits(results.length, lang)}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span>{t.exams.passCountLabel}: {toLocaleDigits(exPassed, lang)}</span>
                    </p>
                  </div>

                  <div className="mt-4 flex gap-2 border-t border-[#EEF5F3] pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedExamId(exam.id);
                        setDetailTab('marks');
                      }}
                      className="min-h-[42px] flex-1 rounded-xl bg-[#EBF5F2] px-3 text-xs font-semibold text-[#102A2A] hover:bg-[#DAEBE6] whitespace-nowrap"
                    >
                      {t.exams.tabMarks}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedExamId(exam.id);
                        setDetailTab('results');
                      }}
                      className="min-h-[42px] flex-1 rounded-xl bg-[#0F5C5C] px-3 text-xs font-semibold text-white hover:bg-[#0A4343] whitespace-nowrap"
                    >
                      {t.exams.tabResults}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Create Exam Modal */}
        {!readOnlyExams && showCreate && (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
            onClick={() => setShowCreate(false)}
          >
            <div
              className="animate-sheet-up max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#D7E5E2] sm:hidden" />
              <div className="flex items-center justify-between gap-3 border-b border-[#EBF3F1] pb-3">
                <h3 className="text-lg font-bold text-[#102A2A]">{t.exams.createNew}</h3>
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-[#4D6A6A] hover:bg-[#EBF5F2]"
                  aria-label={t.close}
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleCreateExam} className="mt-4 space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#315050]">
                    {t.exams.examTitle} *
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={t.exams.examTitlePlaceholder}
                    className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#315050]">
                      {t.exams.classLabel}
                    </label>
                    <select
                      value={classId}
                      onChange={(e) => setClassId(e.target.value as ClassId)}
                      className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                    >
                      {CLASS_IDS.map((cid) => (
                        <option key={cid} value={cid}>
                          {t.classes[cid]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#315050]">
                      {t.exams.termLabel}
                    </label>
                    <input
                      type="text"
                      value={term}
                      onChange={(e) => setTerm(e.target.value)}
                      placeholder={t.exams.termPlaceholder}
                      className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#315050]">
                      {t.exams.dateLabel}
                    </label>
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3 text-sm text-[#102A2A] tabular-nums focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                {/* Dynamic Subject Rows */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-[#315050]">
                      {t.exams.subjectsLabel} ({toLocaleDigits(subjectsDraft.length, lang)})
                    </label>
                    <button
                      type="button"
                      onClick={handleAddSubjectRow}
                      className="min-h-[34px] rounded-lg bg-[#E6F4F1] px-3 text-xs font-semibold text-[#0F5C5C] hover:bg-[#D3EAE4]"
                    >
                      {t.exams.addSubject}
                    </button>
                  </div>

                  <div className="space-y-2">
                    {subjectsDraft.map((sub, idx) => (
                      <div key={sub.id} className="grid grid-cols-12 gap-2 items-center">
                        <input
                          type="text"
                          value={sub.name}
                          onChange={(e) =>
                            setSubjectsDraft((prev) =>
                              prev.map((item) =>
                                item.id === sub.id ? { ...item, name: e.target.value } : item,
                              ),
                            )
                          }
                          placeholder={`${t.exams.subjectName} ${idx + 1}`}
                          className="col-span-6 min-h-[42px] rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3 text-xs sm:text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                        />
                        <input
                          type="number"
                          min="1"
                          value={sub.fullMarks}
                          onChange={(e) =>
                            setSubjectsDraft((prev) =>
                              prev.map((item) =>
                                item.id === sub.id ? { ...item, fullMarks: e.target.value } : item,
                              ),
                            )
                          }
                          title={t.exams.fullMarks}
                          placeholder={t.exams.fullMarks}
                          className="col-span-2 min-h-[42px] rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-2 text-center text-xs tabular-nums focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                        />
                        <input
                          type="number"
                          min="0"
                          value={sub.passMarks}
                          onChange={(e) =>
                            setSubjectsDraft((prev) =>
                              prev.map((item) =>
                                item.id === sub.id ? { ...item, passMarks: e.target.value } : item,
                              ),
                            )
                          }
                          title={t.exams.passMarks}
                          placeholder={t.exams.passMarks}
                          className="col-span-3 min-h-[42px] rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-2 text-center text-xs tabular-nums focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveSubjectRow(sub.id)}
                          disabled={subjectsDraft.length <= 1}
                          className="col-span-1 flex h-9 w-full items-center justify-center rounded-lg text-[#648282] hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                          aria-label={t.delete}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {createError && (
                  <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">{createError}</p>
                )}

                <div className="flex gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCreate(false)}
                    className="min-h-[48px] flex-1 rounded-xl bg-[#EBF5F2] text-sm font-semibold text-[#102A2A]"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="submit"
                    className="min-h-[48px] flex-1 rounded-xl bg-[#0F5C5C] text-sm font-semibold text-white hover:bg-[#0A4343]"
                  >
                    {t.save}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Delete Exam Confirm */}
        {!readOnlyExams && deletingExamId && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onClick={() => setDeletingExamId(null)}
          >
            <div
              className="animate-sheet-up w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-base font-bold text-[#102A2A]">{t.exams.deleteConfirm}</h3>
              <p className="mt-1 text-xs text-[#4D6A6A]">
                {exams.find((e) => e.id === deletingExamId)?.title}
              </p>
              <div className="mt-5 flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setDeletingExamId(null)}
                  className="min-h-[44px] flex-1 rounded-xl bg-[#EBF5F2] text-sm font-semibold text-[#102A2A]"
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteExam(deletingExamId);
                    setDeletingExamId(null);
                  }}
                  className="min-h-[44px] flex-1 rounded-xl bg-red-600 text-sm font-semibold text-white"
                >
                  {t.delete}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // View 2: Selected Exam Detail (Enter Marks + Results & Merit)
  return (
    <div className="animate-fade-up space-y-4 pb-6">
      {/* Header */}
      <div className="flex items-start gap-2.5">
        <button
          type="button"
          onClick={() => setSelectedExamId(null)}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-[#DFECE9] text-[#102A2A] hover:bg-[#EBF5F2]"
          aria-label={t.exams.backToExams}
        >
          <ArrowLeft className={`h-4.5 w-4.5 ${lang === 'ar' ? 'rotate-180' : ''}`} />
        </button>
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-[#102A2A] leading-snug sm:text-xl">
            {selectedExam.title}
          </h2>
          <p className="text-xs text-[#4D6A6A] tabular-nums">
            <span>{t.classes[selectedExam.classId]}</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span>{selectedExam.term}</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span>{formatDate(selectedExam.date, lang)}</span>
          </p>
        </div>
      </div>

      {readOnlyMarks && <ReadOnlyBanner lang={lang} />}

      {/* Summary Stats */}
      <div className="grid grid-cols-4 gap-2">
        <div className="surface-card p-3 text-center">
          <p className="text-[11px] font-medium text-[#4D6A6A]">{t.exams.examineesLabel}</p>
          <p className="mt-0.5 text-base font-bold text-[#102A2A] tabular-nums sm:text-lg">
            {toLocaleDigits(classStudents.length, lang)}
          </p>
        </div>
        <div className="surface-card p-3 text-center">
          <p className="text-[11px] font-medium text-[#4D6A6A]">{t.exams.gradedLabel}</p>
          <p className="mt-0.5 text-base font-bold text-[#102A2A] tabular-nums sm:text-lg">
            {toLocaleDigits(gradedCount, lang)}
          </p>
        </div>
        <div className="surface-card p-3 text-center">
          <p className="text-[11px] font-medium text-[#4D6A6A]">{t.exams.passCountLabel}</p>
          <p className="mt-0.5 text-base font-bold text-[#0F5C5C] tabular-nums sm:text-lg">
            {toLocaleDigits(passCount, lang)}
          </p>
        </div>
        <div className="surface-card p-3 text-center">
          <p className="text-[11px] font-medium text-[#4D6A6A]">{t.exams.highestGpaLabel}</p>
          <p className="mt-0.5 text-base font-bold text-[#0F5C5C] tabular-nums sm:text-lg">
            {gradedCount > 0 ? formatGPA(highestGpa, lang) : '—'}
          </p>
        </div>
      </div>

      {/* Segmented Tabs */}
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#E4F0ED] p-1">
        <button
          type="button"
          onClick={() => setDetailTab('marks')}
          className={`min-h-[42px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
            detailTab === 'marks' ? 'bg-white text-[#0F5C5C] shadow-xs' : 'text-[#315050]'
          }`}
        >
          {t.exams.tabMarks}
        </button>
        <button
          type="button"
          onClick={() => setDetailTab('results')}
          className={`min-h-[42px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
            detailTab === 'results' ? 'bg-white text-[#0F5C5C] shadow-xs' : 'text-[#315050]'
          }`}
        >
          {t.exams.tabResults}
        </button>
      </div>

      {classStudents.length === 0 ? (
        <div className="surface-card px-6 py-10 text-center text-sm text-[#4D6A6A]">
          {t.exams.noStudentsInClass}
        </div>
      ) : detailTab === 'marks' ? (
        <form onSubmit={handleSaveMarks} className="space-y-4">
          {/* Student Picker + Prev/Next */}
          <div className="surface-card space-y-3 p-4">
            <label htmlFor="exam-student-select" className="block text-xs font-semibold text-[#315050]">
              {t.exams.selectStudent}
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={activeIdx <= 0}
                onClick={() => activeIdx > 0 && setActiveStudentId(classStudents[activeIdx - 1].id)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EBF5F2] text-[#0F5C5C] disabled:opacity-35"
                aria-label={t.exams.prevStudent}
              >
                <ChevronLeft className={`h-5 w-5 ${lang === 'ar' ? 'rotate-180' : ''}`} />
              </button>
              <select
                id="exam-student-select"
                value={activeStudentId}
                onChange={(e) => setActiveStudentId(e.target.value)}
                className="min-h-[44px] flex-1 rounded-xl border border-[#CEE0DC] bg-[#F7FBFA] px-3 text-sm font-semibold text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
              >
                {classStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {t.attendance.rollPrefix} {toLocaleDigits(s.roll, lang)} — {s.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={activeIdx < 0 || activeIdx >= classStudents.length - 1}
                onClick={() =>
                  activeIdx >= 0 &&
                  activeIdx < classStudents.length - 1 &&
                  setActiveStudentId(classStudents[activeIdx + 1].id)
                }
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EBF5F2] text-[#0F5C5C] disabled:opacity-35"
                aria-label={t.exams.nextStudent}
              >
                <ChevronRight className={`h-5 w-5 ${lang === 'ar' ? 'rotate-180' : ''}`} />
              </button>
            </div>

            {/* Live Calculation Preview */}
            {activeStudentDraftSummary && (
              <div className="grid grid-cols-4 gap-2 border-t border-[#EEF5F3] pt-3 text-center">
                <div>
                  <p className="text-[11px] text-[#4D6A6A]">{t.exams.totalMarks}</p>
                  <p className="text-sm font-bold text-[#102A2A] tabular-nums">
                    {activeStudentDraftSummary.hasAnyMarks
                      ? `${toLocaleDigits(activeStudentDraftSummary.totalObtained, lang)}/${toLocaleDigits(activeStudentDraftSummary.totalFull, lang)}`
                      : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#4D6A6A]">{t.exams.percentage}</p>
                  <p className="text-sm font-bold text-[#102A2A] tabular-nums">
                    {activeStudentDraftSummary.hasAnyMarks
                      ? `${toLocaleDigits(activeStudentDraftSummary.percentage.toFixed(1), lang)}%`
                      : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#4D6A6A]">{t.exams.gpaLabel}</p>
                  <p className="text-sm font-bold text-[#0F5C5C] tabular-nums">
                    {activeStudentDraftSummary.hasAnyMarks ? (
                      <>
                        {formatGPA(activeStudentDraftSummary.gpa, lang)}{' '}
                        <span dir="ltr" className="inline-block">({activeStudentDraftSummary.grade})</span>
                      </>
                    ) : (
                      '—'
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#4D6A6A]">{t.exams.meritLabel}</p>
                  <p className="text-sm font-bold text-[#7A5B1F] tabular-nums">
                    {formatOrdinal(activeStudentDraftSummary.meritPosition, lang)}
                  </p>
                </div>
              </div>
            )}
          </div>

          <p className="px-1 text-xs text-[#4D6A6A]">{t.exams.enterMarksHint}</p>

          {/* Subject Mark Inputs */}
          <div className="surface-card divide-y divide-[#EEF5F3]">
            {selectedExam.subjects.map((sub) => {
              const raw = (draftMarks[sub.id] ?? '').trim();
              const hasVal = raw !== '' && !Number.isNaN(Number(raw));
              const clamped = hasVal ? Math.min(Math.max(0, Number(raw)), sub.fullMarks) : 0;
              const gradeRes = hasVal
                ? calculateSubjectGrade(clamped, sub.fullMarks, sub.passMarks)
                : null;

              return (
                <div key={sub.id} className="flex items-center justify-between gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#102A2A]">{sub.name}</p>
                    <p className="mt-0.5 text-xs text-[#648282] tabular-nums">
                      {t.exams.fullMarks}: {toLocaleDigits(sub.fullMarks, lang)} · {t.exams.passMarks}: {toLocaleDigits(sub.passMarks, lang)}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="w-12 text-center text-xs font-bold tabular-nums">
                      {gradeRes ? (
                        <span dir="ltr" className={`inline-block ${gradeRes.passed ? 'text-[#0F5C5C]' : 'text-[#B91C1C]'}`}>
                          {gradeRes.grade}
                        </span>
                      ) : (
                        <span className="text-[#8CA8A8]">—</span>
                      )}
                    </div>
                    <input
                      type="number"
                      min="0"
                      max={sub.fullMarks}
                      disabled={readOnlyMarks}
                      value={draftMarks[sub.id] ?? ''}
                      onChange={(e) => {
                        if (readOnlyMarks) return;
                        setDraftMarks((prev) => ({ ...prev, [sub.id]: e.target.value }));
                        setSavedToast(false);
                      }}
                      placeholder={t.exams.obtainedPlaceholder}
                      className="min-h-[46px] w-20 rounded-xl border border-[#CEE0DC] bg-[#F7FBFA] px-2.5 text-center text-base font-bold text-[#102A2A] tabular-nums focus:border-[#0F5C5C] focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:opacity-70"
                    />
                  </div>
                </div>
              );
            })}
            {!readOnlyExams && (
              <div className="flex flex-wrap items-center gap-2 bg-[#F7FBFA] p-3">
                <button
                  type="button"
                  onClick={openAddSubjectModal}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#0F5C5C]/45 bg-white px-3 text-xs font-semibold text-[#0F5C5C] transition-colors hover:bg-[#E6F4F1] whitespace-nowrap"
                >
                  <Plus className="h-4 w-4 shrink-0" />
                  <span>{sui.addManualBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={openManageSubjectsModal}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#EBF5F2] px-3.5 text-xs font-semibold text-[#315050] transition-colors hover:bg-[#DAEBE6] whitespace-nowrap"
                >
                  <Pencil className="h-3.5 w-3.5 shrink-0" />
                  <span>{sui.manageBtn}</span>
                </button>
              </div>
            )}
          </div>

          {subjectNotice && (
            <div className="flex items-center justify-center gap-2 rounded-xl bg-[#E6F4F1] px-4 py-2.5 text-xs font-semibold text-[#0F5C5C]" role="status">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{subjectNotice}</span>
            </div>
          )}

          {savedToast && (
            <div className="flex items-center justify-center gap-2 rounded-xl bg-[#E6F4F1] px-4 py-3 text-sm font-semibold text-[#0F5C5C]" role="status">
              <CheckCircle2 className="h-4.5 w-4.5 shrink-0" />
              <span>{t.exams.marksSaved}</span>
            </div>
          )}

          <div className="flex flex-col gap-2.5 sm:flex-row">
            {!readOnlyMarks && (
              <button
                type="submit"
                className="flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#0F5C5C] px-5 text-sm font-semibold text-white hover:bg-[#0A4343]"
              >
                <Save className="h-4.5 w-4.5" />
                <span>{t.exams.saveMarks}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (!readOnlyMarks) {
                  // Ensure latest draft is saved before printing
                  const numeric: Record<string, number> = {};
                  for (const sub of selectedExam.subjects) {
                    const raw = (draftMarks[sub.id] ?? '').trim();
                    if (raw !== '' && !Number.isNaN(Number(raw))) {
                      numeric[sub.id] = Math.min(Math.max(0, Number(raw)), sub.fullMarks);
                    }
                  }
                  if (Object.keys(numeric).length > 0) {
                    onSaveStudentMarks(selectedExam.id, activeStudentId, numeric);
                  }
                }
                setMarksheetStudentId(activeStudentId);
              }}
              className="flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#E6F4F1] px-5 text-sm font-semibold text-[#0F5C5C] hover:bg-[#D2EAE4] whitespace-nowrap"
            >
              <Printer className="h-4.5 w-4.5" />
              <span>{t.exams.printMarksheet}</span>
            </button>
          </div>
        </form>
      ) : (
        /* Results & Merit Ranking Tab */
        <div className="space-y-3">
          <div className="flex items-center gap-2 px-1">
            <Award className="h-4.5 w-4.5 text-[#0F5C5C]" />
            <h3 className="text-sm font-bold text-[#102A2A]">{t.exams.rankTitle}</h3>
          </div>

          <div className="space-y-2.5">
            {sortedByMerit.map((res) => (
              <div
                key={res.student.id}
                className="surface-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold tabular-nums ${
                      res.meritPosition === 1
                        ? 'bg-[#FBF6EA] text-[#7A5B1F] border border-[#E5CFA0]'
                        : res.passed
                          ? 'bg-[#E6F4F1] text-[#0F5C5C]'
                          : 'bg-[#F1F6F5] text-[#648282]'
                    }`}
                  >
                    {formatOrdinal(res.meritPosition, lang)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#102A2A] truncate">{res.student.name}</p>
                    <p className="mt-0.5 text-xs text-[#4D6A6A] tabular-nums">
                      <span>
                        {t.attendance.rollPrefix} {toLocaleDigits(res.student.roll, lang)}
                      </span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span>
                        {res.hasAnyMarks
                          ? `${toLocaleDigits(res.totalObtained, lang)}/${toLocaleDigits(res.totalFull, lang)} (${toLocaleDigits(res.percentage.toFixed(1), lang)}%)`
                          : t.exams.pendingLabel}
                      </span>
                    </p>
                    {res.hasAnyMarks && (
                      <p className="mt-1 text-xs font-semibold tabular-nums">
                        <span className="text-[#0F5C5C]">
                          {t.exams.gpaLabel}: {formatGPA(res.gpa, lang)}{' '}
                          <span dir="ltr" className="inline-block">({res.grade})</span>
                        </span>
                        <span className="mx-1.5 text-[#8CA8A8]" aria-hidden="true">·</span>
                        <span className={res.passed ? 'text-[#0F5C5C]' : 'text-[#B91C1C]'}>
                          {res.passed ? t.exams.passedLabel : t.exams.failedLabel}
                        </span>
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 sm:shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveStudentId(res.student.id);
                      setDetailTab('marks');
                    }}
                    className="min-h-[40px] flex-1 sm:flex-none rounded-xl bg-[#EBF5F2] px-3.5 text-xs font-semibold text-[#102A2A] hover:bg-[#DAEBE6] whitespace-nowrap"
                  >
                    {t.exams.tabMarks}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMarksheetStudentId(res.student.id)}
                    className="inline-flex min-h-[40px] flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-xl bg-[#0F5C5C] px-3.5 text-xs font-semibold text-white hover:bg-[#0A4343] whitespace-nowrap"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span>{t.exams.actionMarksheet}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Printable A4 Marksheet Modal */}
      {marksheetSummary && (
        <MarksheetModal
          exam={selectedExam}
          summary={marksheetSummary}
          totalExaminees={gradedCount}
          profile={profile}
          lang={lang}
          onClose={() => setMarksheetStudentId(null)}
        />
      )}

      {/* Add Manual Subject Modal */}
      {!readOnlyExams && showAddSubjectModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          onClick={() => setShowAddSubjectModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="animate-sheet-up w-full max-w-md rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#D7E5E2] sm:hidden" />
            <div className="flex items-center justify-between gap-3 border-b border-[#EBF3F1] pb-3">
              <h3 className="text-base font-bold text-[#102A2A]">{sui.addModalTitle}</h3>
              <button
                type="button"
                onClick={() => setShowAddSubjectModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-[#4D6A6A] hover:bg-[#EBF5F2]"
                aria-label={t.close}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmAddManualSubject} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#315050]">
                  {t.exams.subjectName} *
                </label>
                <input
                  type="text"
                  autoFocus
                  value={newSubName}
                  onChange={(e) => {
                    setNewSubName(e.target.value);
                    setNewSubError('');
                  }}
                  placeholder={sui.namePlaceholder}
                  className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#315050]">
                    {sui.fullMarksLabel}
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={newSubFull}
                    onChange={(e) => setNewSubFull(e.target.value)}
                    className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3 text-center text-sm font-semibold text-[#102A2A] tabular-nums focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#315050]">
                    {sui.passMarksLabel}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={newSubPass}
                    onChange={(e) => setNewSubPass(e.target.value)}
                    className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3 text-center text-sm font-semibold text-[#102A2A] tabular-nums focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {newSubError && (
                <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {newSubError}
                </p>
              )}

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowAddSubjectModal(false)}
                  className="min-h-[46px] flex-1 rounded-xl bg-[#EBF5F2] text-sm font-semibold text-[#102A2A]"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="min-h-[46px] flex-1 rounded-xl bg-[#0F5C5C] text-sm font-semibold text-white hover:bg-[#0A4343]"
                >
                  {sui.addConfirmBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manage / Edit Existing Subjects Modal */}
      {!readOnlyExams && showManageSubjectsModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          onClick={() => setShowManageSubjectsModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="animate-sheet-up max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#D7E5E2] sm:hidden" />
            <div className="flex items-center justify-between gap-3 border-b border-[#EBF3F1] pb-3">
              <h3 className="text-base font-bold text-[#102A2A]">{sui.manageModalTitle}</h3>
              <button
                type="button"
                onClick={() => setShowManageSubjectsModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-[#4D6A6A] hover:bg-[#EBF5F2]"
                aria-label={t.close}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveManagedSubjects} className="mt-4 space-y-3">
              <div className="grid grid-cols-12 gap-2 px-1 text-[11px] font-semibold text-[#4D6A6A]">
                <span className="col-span-6">{t.exams.subjectName}</span>
                <span className="col-span-2 text-center">{sui.fullMarksLabel}</span>
                <span className="col-span-3 text-center">{sui.passMarksLabel}</span>
                <span className="col-span-1" />
              </div>

              <div className="space-y-2">
                {editSubjectsDraft.map((item, idx) => (
                  <div key={item.id} className="space-y-1.5">
                    <div className="grid grid-cols-12 gap-2 items-center">
                      <input
                        type="text"
                        value={item.name}
                        onChange={(e) =>
                          setEditSubjectsDraft((prev) =>
                            prev.map((row) =>
                              row.id === item.id ? { ...row, name: e.target.value } : row,
                            ),
                          )
                        }
                        placeholder={`${t.exams.subjectName} ${idx + 1}`}
                        className="col-span-6 min-h-[42px] rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3 text-xs sm:text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                      />
                      <input
                        type="number"
                        min="1"
                        value={item.fullMarks}
                        onChange={(e) =>
                          setEditSubjectsDraft((prev) =>
                            prev.map((row) =>
                              row.id === item.id ? { ...row, fullMarks: e.target.value } : row,
                            ),
                          )
                        }
                        className="col-span-2 min-h-[42px] rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-1.5 text-center text-xs tabular-nums focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                      />
                      <input
                        type="number"
                        min="0"
                        value={item.passMarks}
                        onChange={(e) =>
                          setEditSubjectsDraft((prev) =>
                            prev.map((row) =>
                              row.id === item.id ? { ...row, passMarks: e.target.value } : row,
                            ),
                          )
                        }
                        className="col-span-3 min-h-[42px] rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-1.5 text-center text-xs tabular-nums focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={editSubjectsDraft.length <= 1}
                        onClick={() => setPendingRemoveSubId(item.id)}
                        className="col-span-1 flex h-9 w-full items-center justify-center rounded-lg text-[#648282] hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                        aria-label={t.delete}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    {pendingRemoveSubId === item.id && (
                      <div className="flex items-center justify-between gap-2 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">
                        <span>{sui.removeConfirmHint}</span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setPendingRemoveSubId(null)}
                            className="rounded-lg bg-white px-2.5 py-1 font-semibold text-[#315050]"
                          >
                            {t.cancel}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditSubjectsDraft((prev) => prev.filter((r) => r.id !== item.id));
                              setPendingRemoveSubId(null);
                            }}
                            className="rounded-lg bg-red-600 px-2.5 py-1 font-semibold text-white"
                          >
                            {sui.confirmRemoveBtn}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  if (editSubjectsDraft.length >= 40) {
                    setManageError(sui.maxSubjectsError);
                    return;
                  }
                  setEditSubjectsDraft((prev) => [
                    ...prev,
                    {
                      id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                      name: '',
                      fullMarks: '100',
                      passMarks: '33',
                    },
                  ]);
                }}
                className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#0F5C5C]/45 bg-[#F7FBFA] text-xs font-semibold text-[#0F5C5C] hover:bg-[#E6F4F1]"
              >
                <Plus className="h-4 w-4" />
                <span>{sui.addManualBtn}</span>
              </button>

              {manageError && (
                <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {manageError}
                </p>
              )}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowManageSubjectsModal(false)}
                  className="min-h-[46px] flex-1 rounded-xl bg-[#EBF5F2] text-sm font-semibold text-[#102A2A]"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="min-h-[46px] flex-1 rounded-xl bg-[#0F5C5C] text-sm font-semibold text-white hover:bg-[#0A4343]"
                >
                  {sui.saveChangesBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
