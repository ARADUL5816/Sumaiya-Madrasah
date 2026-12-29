import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Printer,
  Users,
  Wallet,
  CalendarCheck,
  FileSpreadsheet,
  FileText,
} from 'lucide-react';
import type {
  AttendanceMap,
  ClassId,
  Exam,
  ExamMarksMap,
  FeePayment,
  Language,
  MadrasahProfile,
  Student,
} from '../types';
import {
  CLASS_IDS,
  formatCurrency,
  formatDate,
  formatMonth,
  toLocaleDigits,
  type TranslationDict,
} from '../i18n';
import { getCurrentMonthISO, getTodayISO } from '../data/seed';
import {
  computeExamResults,
  formatGPA,
  formatOrdinal,
  type StudentExamSummary,
} from '../utils/grading';
import { MadrasahHeaderBanner } from './MadrasahHeaderBanner';
import { MarksheetModal } from './MarksheetModal';
import { PrintPreviewModal } from './PrintPreviewModal';

type ReportTab = 'students' | 'fees' | 'attendance' | 'exams';

interface ReportsViewProps {
  lang: Language;
  t: TranslationDict;
  profile: MadrasahProfile;
  students: Student[];
  attendance: AttendanceMap;
  payments: FeePayment[];
  exams: Exam[];
  examMarks: ExamMarksMap;
  onBack?: () => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  lang,
  t,
  profile,
  students,
  attendance,
  payments,
  exams,
  examMarks,
  onBack,
}) => {
  const [activeReport, setActiveReport] = useState<ReportTab>('students');
  const [selectedClass, setSelectedClass] = useState<'all' | ClassId>('all');
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthISO());
  const [selectedExamId, setSelectedExamId] = useState<string>(exams[0]?.id ?? '');
  const [marksheetSummary, setMarksheetSummary] = useState<StudentExamSummary | null>(null);
  const [showPrintPreview, setShowPrintPreview] = useState(false);

  const todayISO = getTodayISO();

  const madrasahName =
    lang === 'ar' ? profile.nameAr : lang === 'en' ? profile.nameEn : profile.nameBn;

  // Filtered & sorted students (by class, then roll)
  const filteredStudents = useMemo(() => {
    const classOrder: Record<ClassId, number> = {
      play: 0,
      nursery: 1,
      nurani1: 2,
      nurani2: 3,
      nurani3: 4,
      class4: 5,
      class5: 6,
      hifz: 7,
    };
    return students
      .filter((s) => selectedClass === 'all' || s.classId === selectedClass)
      .sort((a, b) => {
        if (a.classId !== b.classId) return classOrder[a.classId] - classOrder[b.classId];
        return a.roll - b.roll;
      });
  }, [students, selectedClass]);

  const totalMonthlyFeeExpected = useMemo(
    () => filteredStudents.reduce((sum, s) => sum + s.monthlyFee, 0),
    [filteredStudents],
  );

  // Report 2: Monthly Fee Collection & Due data
  const feeReportRows = useMemo(() => {
    const monthlyPayments = payments.filter(
      (p) => p.month === selectedMonth && p.feeType === 'monthly',
    );
    return filteredStudents.map((student) => {
      const stPayments = monthlyPayments.filter((p) => p.studentId === student.id);
      const paidAmount = stPayments.reduce((sum, p) => sum + p.amount + p.discount, 0);
      const cashReceived = stPayments.reduce((sum, p) => sum + p.amount, 0);
      const dueAmount = Math.max(0, student.monthlyFee - paidAmount);
      const latestMethod = stPayments[0]?.method ?? null;
      const status: 'paid' | 'partial' | 'due' =
        dueAmount === 0 && student.monthlyFee > 0
          ? 'paid'
          : paidAmount > 0
            ? 'partial'
            : 'due';
      return {
        student,
        paidAmount: cashReceived,
        settledAmount: paidAmount,
        dueAmount,
        latestMethod,
        status,
      };
    });
  }, [filteredStudents, payments, selectedMonth]);

  const feeSummary = useMemo(() => {
    const expected = filteredStudents.reduce((sum, s) => sum + s.monthlyFee, 0);
    const collected = feeReportRows.reduce((sum, r) => sum + r.paidAmount, 0);
    const settled = feeReportRows.reduce((sum, r) => sum + Math.min(r.settledAmount, r.student.monthlyFee), 0);
    const due = feeReportRows.reduce((sum, r) => sum + r.dueAmount, 0);
    const rate = expected > 0 ? Math.round((settled / expected) * 100) : 0;
    return { expected, collected, due, rate };
  }, [filteredStudents, feeReportRows]);

  // Report 3: Monthly Attendance Summary
  const attendanceMonthDates = useMemo(() => {
    const prefix = `${selectedMonth}-`;
    return Object.keys(attendance)
      .filter((d) => d.startsWith(prefix))
      .sort();
  }, [attendance, selectedMonth]);

  const attendanceReportRows = useMemo(() => {
    return filteredStudents.map((student) => {
      let present = 0;
      let absent = 0;
      let leave = 0;
      attendanceMonthDates.forEach((dateKey) => {
        const status = attendance[dateKey]?.[student.id];
        if (status === 'present') present += 1;
        else if (status === 'absent') absent += 1;
        else if (status === 'leave') leave += 1;
      });
      const totalMarked = present + absent + leave;
      const pct = totalMarked > 0 ? Math.round((present / totalMarked) * 1000) / 10 : 0;
      return { student, present, absent, leave, totalMarked, pct };
    });
  }, [filteredStudents, attendance, attendanceMonthDates]);

  const attendanceSummary = useMemo(() => {
    const totalPresent = attendanceReportRows.reduce((sum, r) => sum + r.present, 0);
    const totalAbsent = attendanceReportRows.reduce((sum, r) => sum + r.absent, 0);
    const totalLeave = attendanceReportRows.reduce((sum, r) => sum + r.leave, 0);
    const totalMarked = totalPresent + totalAbsent + totalLeave;
    const avgRate = totalMarked > 0 ? Math.round((totalPresent / totalMarked) * 1000) / 10 : 0;
    return {
      recordedDays: attendanceMonthDates.length,
      totalPresent,
      totalAbsent,
      totalLeave,
      avgRate,
    };
  }, [attendanceReportRows, attendanceMonthDates]);

  // Report 4: Exam Results / Marksheet
  const activeExam = useMemo(
    () => exams.find((e) => e.id === selectedExamId) ?? exams[0] ?? null,
    [exams, selectedExamId],
  );

  const examResults = useMemo(() => {
    if (!activeExam) return [];
    return computeExamResults(activeExam, students, examMarks);
  }, [activeExam, students, examMarks]);

  const examResultsSorted = useMemo(() => {
    return [...examResults].sort((a, b) => {
      if (a.meritPosition && b.meritPosition) return a.meritPosition - b.meritPosition;
      if (a.meritPosition) return -1;
      if (b.meritPosition) return 1;
      return a.student.roll - b.student.roll;
    });
  }, [examResults]);

  const examStats = useMemo(() => {
    const total = examResults.length;
    const graded = examResults.filter((r) => r.hasAnyMarks);
    const passed = graded.filter((r) => r.passed);
    const passRate = graded.length > 0 ? Math.round((passed.length / graded.length) * 100) : 0;
    const topGpa = graded.reduce((max, r) => (r.gpa > max ? r.gpa : max), 0);
    return {
      total,
      gradedCount: graded.length,
      passRate,
      topGpa,
    };
  }, [examResults]);

  const handlePrint = () => {
    setShowPrintPreview(true);
  };

  const reportTabs: Array<{
    id: ReportTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'students', label: t.reports.tabStudents, icon: Users },
    { id: 'fees', label: t.reports.tabFees, icon: Wallet },
    { id: 'attendance', label: t.reports.tabAttendance, icon: CalendarCheck },
    { id: 'exams', label: t.reports.tabExams, icon: FileSpreadsheet },
  ];

  const currentReportTitle =
    activeReport === 'students'
      ? t.reports.studentListTitle
      : activeReport === 'fees'
        ? t.reports.feeReportTitle
        : activeReport === 'attendance'
          ? t.reports.attendanceReportTitle
          : t.reports.examResultTitle;

  const currentFilterSummary = (() => {
    const classLabel =
      selectedClass === 'all' ? t.allClasses : t.classes[selectedClass];
    if (activeReport === 'students') {
      return `${t.reports.classLabel}: ${classLabel}`;
    }
    if (activeReport === 'fees' || activeReport === 'attendance') {
      return `${formatMonth(selectedMonth, lang)} · ${classLabel}`;
    }
    if (activeExam) {
      return `${activeExam.title} · ${t.classes[activeExam.classId]} · ${activeExam.term}`;
    }
    return '';
  })();

  const showClassFilter = activeReport !== 'exams';
  const showMonthFilter = activeReport === 'fees' || activeReport === 'attendance';

  return (
    <div className="animate-fade-up space-y-4 pb-6">
      {/* Main view is hidden while printing an individual Marksheet modal */}
      <div className={marksheetSummary ? 'no-print space-y-4' : 'space-y-4'}>
        {/* Top Screen Header (hidden on print) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-[#DFECE9] text-[#102A2A] hover:bg-[#EBF5F2]"
                aria-label={t.menu.backToMenu}
              >
                <ArrowLeft className={`h-4.5 w-4.5 ${lang === 'ar' ? 'rotate-180' : ''}`} />
              </button>
            )}
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-[#102A2A] sm:text-xl truncate">
                {t.reports.title}
              </h2>
              <p className="text-xs text-[#4D6A6A]">{t.reports.subtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handlePrint}
            disabled={activeReport === 'exams' && !activeExam}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#0F5C5C] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#0A4343] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Printer className="h-4 w-4 shrink-0" />
            <span>{t.reports.printBtn}</span>
          </button>
        </div>

        {/* 4 Report Tabs (hidden on print) */}
        <div className="no-print grid grid-cols-2 gap-2 sm:grid-cols-4">
          {reportTabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeReport === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveReport(tab.id)}
                className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#0F5C5C] text-white'
                    : 'surface-card text-[#315050] hover:bg-[#EBF5F2]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Filter Controls (hidden on print) */}
        <div className="no-print surface-card p-3.5 sm:p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {showClassFilter && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#315050]">
                  {t.reports.filterClass}
                </label>
                <select
                  value={selectedClass}
                  onChange={(e) => setSelectedClass(e.target.value as 'all' | ClassId)}
                  className="min-h-[44px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                >
                  <option value="all">{t.allClasses}</option>
                  {CLASS_IDS.map((cid) => (
                    <option key={cid} value={cid}>
                      {t.classes[cid]}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {showMonthFilter && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#315050]">
                  {t.reports.filterMonth}
                </label>
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3 text-sm text-[#102A2A] tabular-nums focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                />
              </div>
            )}

            {activeReport === 'exams' && (
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#315050]">
                  {t.reports.selectExam}
                </label>
                {exams.length === 0 ? (
                  <p className="py-2 text-sm text-[#4D6A6A]">{t.reports.noExamsFound}</p>
                ) : (
                  <select
                    value={activeExam?.id ?? ''}
                    onChange={(e) => setSelectedExamId(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                  >
                    {exams.map((exam) => (
                      <option key={exam.id} value={exam.id}>
                        {exam.title} — {t.classes[exam.classId]} ({exam.term})
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            <div className="flex items-end">
              <p className="text-xs font-medium text-[#4D6A6A] py-2">
                {t.reports.printA4Note}
              </p>
            </div>
          </div>
          {activeReport === 'exams' && activeExam && (
            <p className="mt-2.5 text-xs text-[#0F5C5C]">
              {t.reports.openMarksheetHint}
            </p>
          )}
        </div>

        {/* Crisp A4 Print-Ready Report Sheet */}
        {(() => {
          const reportSheet = (
            <article
              dir={lang === 'ar' ? 'rtl' : 'ltr'}
              lang={lang}
          className={`print-report-sheet surface-card p-4 text-[#102A2A] sm:p-7 ${
            lang === 'bn' ? 'print-font-bn' : lang === 'ar' ? 'print-font-ar' : ''
          }`}
        >
          {/* Official Madrasah Header */}
          <header className="print-keep-together border-b-2 border-[#0F5C5C] pb-3.5 text-center">
            <MadrasahHeaderBanner variant="a4" alt={profile.nameBn} />

            <div className="mt-3 flex flex-col items-center gap-1 border-t border-[#DCEAE7] pt-2.5 sm:flex-row sm:justify-between">
              <div className="text-center sm:text-start">
                <h2 className="text-sm font-bold text-[#102A2A] sm:text-base">
                  {currentReportTitle}
                </h2>
                {currentFilterSummary && (
                  <p className="text-xs font-medium text-[#0F5C5C]">{currentFilterSummary}</p>
                )}
              </div>
              <p className="text-xs text-[#4D6A6A] tabular-nums">
                {t.reports.reportDate}: <span className="font-semibold text-[#102A2A]">{formatDate(todayISO, lang)}</span>
              </p>
            </div>
          </header>

          {/* ========== REPORT 1: STUDENT LIST ========== */}
          {activeReport === 'students' && (
            <div className="mt-4 space-y-4">
              <div className="print-keep-together grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                <div className="rounded-lg border border-[#DCEAE7] bg-[#F7FBFA] p-3">
                  <p className="text-[11px] font-medium text-[#4D6A6A]">{t.reports.totalStudentsLabel}</p>
                  <p className="mt-0.5 text-lg font-bold text-[#0F5C5C] tabular-nums">
                    {toLocaleDigits(filteredStudents.length, lang)}
                  </p>
                </div>
                <div className="rounded-lg border border-[#DCEAE7] bg-[#F7FBFA] p-3">
                  <p className="text-[11px] font-medium text-[#4D6A6A]">{t.reports.classLabel}</p>
                  <p className="mt-0.5 text-sm font-bold text-[#102A2A] truncate">
                    {selectedClass === 'all' ? t.allClasses : t.classes[selectedClass]}
                  </p>
                </div>
                <div className="col-span-2 sm:col-span-1 rounded-lg border border-[#DCEAE7] bg-[#F7FBFA] p-3">
                  <p className="text-[11px] font-medium text-[#4D6A6A]">{t.reports.totalExpectedFee}</p>
                  <p className="mt-0.5 text-lg font-bold text-[#102A2A] tabular-nums">
                    {formatCurrency(totalMonthlyFeeExpected, lang)}
                  </p>
                </div>
              </div>

              {filteredStudents.length === 0 ? (
                <p className="py-10 text-center text-sm text-[#4D6A6A]">
                  {t.reports.noStudentsFound}
                </p>
              ) : (
                <div className="overflow-x-auto print-overflow-visible">
                  <table className="w-full min-w-[600px] border-collapse border border-[#CFE1DD] text-xs">
                    <thead>
                      <tr className="bg-[#0F5C5C] text-white">
                        <th className="border border-[#0F5C5C]/50 px-2 py-2 text-center font-semibold">
                          {t.reports.serialNo}
                        </th>
                        <th className="border border-[#0F5C5C]/50 px-2 py-2 text-start font-semibold">
                          {t.reports.admissionNo}
                        </th>
                        <th className="border border-[#0F5C5C]/50 px-2 py-2 text-center font-semibold">
                          {t.reports.rollNo}
                        </th>
                        <th className="border border-[#0F5C5C]/50 px-2.5 py-2 text-start font-semibold">
                          {t.reports.studentName}
                        </th>
                        <th className="border border-[#0F5C5C]/50 px-2 py-2 text-start font-semibold">
                          {t.reports.classLabel}
                        </th>
                        <th className="border border-[#0F5C5C]/50 px-2.5 py-2 text-start font-semibold">
                          {t.reports.guardianName}
                        </th>
                        <th className="border border-[#0F5C5C]/50 px-2 py-2 text-start font-semibold">
                          {t.reports.phone}
                        </th>
                        <th className="border border-[#0F5C5C]/50 px-2 py-2 text-end font-semibold">
                          {t.reports.monthlyFee}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredStudents.map((st, idx) => (
                        <tr
                          key={st.id}
                          className={idx % 2 === 1 ? 'bg-[#F6FAF9]' : 'bg-white'}
                        >
                          <td className="border border-[#CFE1DD] px-2 py-2 text-center tabular-nums">
                            {toLocaleDigits(idx + 1, lang)}
                          </td>
                          <td dir="ltr" className="border border-[#CFE1DD] px-2 py-2 text-start tabular-nums whitespace-nowrap">
                            {st.admissionNo}
                          </td>
                          <td className="border border-[#CFE1DD] px-2 py-2 text-center font-semibold tabular-nums">
                            {toLocaleDigits(st.roll, lang)}
                          </td>
                          <td className="border border-[#CFE1DD] px-2.5 py-2 font-semibold text-[#102A2A]">
                            {st.name}
                          </td>
                          <td className="border border-[#CFE1DD] px-2 py-2 whitespace-nowrap">
                            {t.classes[st.classId]}
                          </td>
                          <td className="border border-[#CFE1DD] px-2.5 py-2">
                            {st.guardianName}
                          </td>
                          <td className="border border-[#CFE1DD] px-2 py-2 tabular-nums whitespace-nowrap" dir="ltr">
                            {st.phone}
                          </td>
                          <td className="border border-[#CFE1DD] px-2 py-2 text-end font-semibold tabular-nums whitespace-nowrap">
                            {formatCurrency(st.monthlyFee, lang)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-[#E6F4F1] font-bold text-[#0F5C5C]">
                        <td colSpan={7} className="border border-[#0F5C5C]/40 px-2.5 py-2 text-end">
                          {t.reports.totalRowLabel} ({toLocaleDigits(filteredStudents.length, lang)})
                        </td>
                        <td className="border border-[#0F5C5C]/40 px-2 py-2 text-end tabular-nums whitespace-nowrap">
                          {formatCurrency(totalMonthlyFeeExpected, lang)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ========== REPORT 2: MONTHLY FEE COLLECTION & DUE ========== */}
          {activeReport === 'fees' && (
            <div className="mt-4 space-y-4">
              <div className="print-keep-together grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-lg border border-[#DCEAE7] bg-[#F7FBFA] p-3">
                  <p className="text-[11px] font-medium text-[#4D6A6A]">{t.reports.totalExpectedFee}</p>
                  <p className="mt-0.5 text-base font-bold text-[#102A2A] tabular-nums">
                    {formatCurrency(feeSummary.expected, lang)}
                  </p>
                </div>
                <div className="rounded-lg border border-[#0F5C5C]/30 bg-[#E6F4F1] p-3">
                  <p className="text-[11px] font-medium text-[#0F5C5C]">{t.reports.totalCollectedLabel}</p>
                  <p className="mt-0.5 text-base font-bold text-[#0F5C5C] tabular-nums">
                    {formatCurrency(feeSummary.collected, lang)}
                  </p>
                </div>
                <div className="rounded-lg border border-[#E5C9B8] bg-[#FDF2EC] p-3">
                  <p className="text-[11px] font-medium text-[#B45309]">{t.reports.totalDueLabel}</p>
                  <p className="mt-0.5 text-base font-bold text-[#B45309] tabular-nums">
                    {formatCurrency(feeSummary.due, lang)}
                  </p>
                </div>
                <div className="rounded-lg border border-[#DCEAE7] bg-[#F7FBFA] p-3">
                  <p className="text-[11px] font-medium text-[#4D6A6A]">{t.reports.collectionRateLabel}</p>
                  <p className="mt-0.5 text-base font-bold text-[#0F5C5C] tabular-nums">
                    {toLocaleDigits(feeSummary.rate, lang)}%
                  </p>
                </div>
              </div>

              {feeReportRows.length === 0 ? (
                <p className="py-10 text-center text-sm text-[#4D6A6A]">
                  {t.reports.noStudentsFound}
                </p>
              ) : (
                <div className="overflow-x-auto print-overflow-visible">
                  <table className="w-full min-w-[600px] border-collapse border border-[#CFE1DD] text-xs">
                    <thead>
                      <tr className="bg-[#0F5C5C] text-white">
                        <th className="border border-[#0F5C5C]/50 px-2 py-2 text-center font-semibold">
                          {t.reports.rollNo}
                        </th>
                        <th className="border border-[#0F5C5C]/50 px-2.5 py-2 text-start font-semibold">
                          {t.reports.studentName}
                        </th>
                        <th className="border border-[#0F5C5C]/50 px-2 py-2 text-start font-semibold">
                          {t.reports.classLabel}
                        </th>
                        <th className="border border-[#0F5C5C]/50 px-2 py-2 text-end font-semibold">
                          {t.reports.monthlyFee}
                        </th>
                        <th className="border border-[#0F5C5C]/50 px-2 py-2 text-end font-semibold">
                          {t.reports.paidAmount}
                        </th>
                        <th className="border border-[#0F5C5C]/50 px-2 py-2 text-end font-semibold">
                          {t.reports.dueAmount}
                        </th>
                        <th className="border border-[#0F5C5C]/50 px-2 py-2 text-center font-semibold">
                          {t.reports.method}
                        </th>
                        <th className="border border-[#0F5C5C]/50 px-2 py-2 text-center font-semibold">
                          {t.reports.status}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {feeReportRows.map((row, idx) => (
                        <tr
                          key={row.student.id}
                          className={idx % 2 === 1 ? 'bg-[#F6FAF9]' : 'bg-white'}
                        >
                          <td className="border border-[#CFE1DD] px-2 py-2 text-center font-semibold tabular-nums">
                            {toLocaleDigits(row.student.roll, lang)}
                          </td>
                          <td className="border border-[#CFE1DD] px-2.5 py-2 font-semibold text-[#102A2A]">
                            {row.student.name}
                          </td>
                          <td className="border border-[#CFE1DD] px-2 py-2 whitespace-nowrap">
                            {t.classes[row.student.classId]}
                          </td>
                          <td className="border border-[#CFE1DD] px-2 py-2 text-end tabular-nums whitespace-nowrap">
                            {formatCurrency(row.student.monthlyFee, lang)}
                          </td>
                          <td className="border border-[#CFE1DD] px-2 py-2 text-end font-semibold text-[#0F5C5C] tabular-nums whitespace-nowrap">
                            {formatCurrency(row.paidAmount, lang)}
                          </td>
                          <td
                            className={`border border-[#CFE1DD] px-2 py-2 text-end font-semibold tabular-nums whitespace-nowrap ${
                              row.dueAmount > 0 ? 'text-[#B45309]' : 'text-[#4D6A6A]'
                            }`}
                          >
                            {formatCurrency(row.dueAmount, lang)}
                          </td>
                          <td className="border border-[#CFE1DD] px-2 py-2 text-center whitespace-nowrap">
                            {row.latestMethod ? t.paymentMethods[row.latestMethod] : '—'}
                          </td>
                          <td
                            className={`border border-[#CFE1DD] px-2 py-2 text-center font-bold whitespace-nowrap ${
                              row.status === 'paid'
                                ? 'text-[#0F5C5C]'
                                : row.status === 'partial'
                                  ? 'text-[#0369A1]'
                                  : 'text-[#B91C1C]'
                            }`}
                          >
                            {row.status === 'paid'
                              ? t.reports.paidStatus
                              : row.status === 'partial'
                                ? t.reports.partialStatus
                                : t.reports.dueStatus}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-[#E6F4F1] font-bold text-[#0F5C5C]">
                        <td colSpan={3} className="border border-[#0F5C5C]/40 px-2.5 py-2 text-end">
                          {t.reports.totalRowLabel}
                        </td>
                        <td className="border border-[#0F5C5C]/40 px-2 py-2 text-end tabular-nums whitespace-nowrap">
                          {formatCurrency(feeSummary.expected, lang)}
                        </td>
                        <td className="border border-[#0F5C5C]/40 px-2 py-2 text-end tabular-nums whitespace-nowrap">
                          {formatCurrency(feeSummary.collected, lang)}
                        </td>
                        <td className="border border-[#0F5C5C]/40 px-2 py-2 text-end text-[#B45309] tabular-nums whitespace-nowrap">
                          {formatCurrency(feeSummary.due, lang)}
                        </td>
                        <td colSpan={2} className="border border-[#0F5C5C]/40 px-2 py-2 text-center tabular-nums">
                          {toLocaleDigits(feeSummary.rate, lang)}%
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ========== REPORT 3: MONTHLY ATTENDANCE SUMMARY ========== */}
          {activeReport === 'attendance' && (
            <div className="mt-4 space-y-4">
              <div className="print-keep-together grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                <div className="rounded-lg border border-[#DCEAE7] bg-[#F7FBFA] p-3">
                  <p className="text-[11px] font-medium text-[#4D6A6A]">{t.reports.recordedDaysLabel}</p>
                  <p className="mt-0.5 text-base font-bold text-[#102A2A] tabular-nums">
                    {toLocaleDigits(attendanceSummary.recordedDays, lang)}
                  </p>
                </div>
                <div className="rounded-lg border border-[#0F5C5C]/30 bg-[#E6F4F1] p-3">
                  <p className="text-[11px] font-medium text-[#0F5C5C]">{t.reports.totalPresentCount}</p>
                  <p className="mt-0.5 text-base font-bold text-[#0F5C5C] tabular-nums">
                    {toLocaleDigits(attendanceSummary.totalPresent, lang)}
                  </p>
                </div>
                <div className="rounded-lg border border-red-200 bg-red-50/70 p-3">
                  <p className="text-[11px] font-medium text-[#B91C1C]">{t.reports.totalAbsentCount}</p>
                  <p className="mt-0.5 text-base font-bold text-[#B91C1C] tabular-nums">
                    {toLocaleDigits(attendanceSummary.totalAbsent, lang)}
                  </p>
                </div>
                <div className="rounded-lg border border-[#E5C9B8] bg-[#FDF2EC] p-3">
                  <p className="text-[11px] font-medium text-[#B45309]">{t.reports.totalLeaveCount}</p>
                  <p className="mt-0.5 text-base font-bold text-[#B45309] tabular-nums">
                    {toLocaleDigits(attendanceSummary.totalLeave, lang)}
                  </p>
                </div>
                <div className="col-span-2 sm:col-span-1 rounded-lg border border-[#DCEAE7] bg-[#F7FBFA] p-3">
                  <p className="text-[11px] font-medium text-[#4D6A6A]">{t.reports.avgAttendanceLabel}</p>
                  <p className="mt-0.5 text-base font-bold text-[#0F5C5C] tabular-nums">
                    {toLocaleDigits(attendanceSummary.avgRate, lang)}%
                  </p>
                </div>
              </div>

              {filteredStudents.length === 0 ? (
                <p className="py-10 text-center text-sm text-[#4D6A6A]">
                  {t.reports.noStudentsFound}
                </p>
              ) : attendanceSummary.recordedDays === 0 ? (
                <p className="py-10 text-center text-sm text-[#4D6A6A]">
                  {t.reports.noAttendanceData}
                </p>
              ) : (
                <div className="overflow-x-auto print-overflow-visible">
                  <table className="w-full min-w-[560px] border-collapse border border-[#CFE1DD] text-xs">
                    <thead>
                      <tr className="bg-[#0F5C5C] text-white">
                        <th className="border border-[#0F5C5C]/50 px-2 py-2 text-center font-semibold">
                          {t.reports.rollNo}
                        </th>
                        <th className="border border-[#0F5C5C]/50 px-2.5 py-2 text-start font-semibold">
                          {t.reports.studentName}
                        </th>
                        <th className="border border-[#0F5C5C]/50 px-2 py-2 text-start font-semibold">
                          {t.reports.classLabel}
                        </th>
                        <th className="border border-[#0F5C5C]/50 px-2 py-2 text-center font-semibold">
                          {t.reports.presentDays}
                        </th>
                        <th className="border border-[#0F5C5C]/50 px-2 py-2 text-center font-semibold">
                          {t.reports.absentDays}
                        </th>
                        <th className="border border-[#0F5C5C]/50 px-2 py-2 text-center font-semibold">
                          {t.reports.leaveDays}
                        </th>
                        <th className="border border-[#0F5C5C]/50 px-2 py-2 text-center font-semibold">
                          {t.reports.totalMarkedDays}
                        </th>
                        <th className="border border-[#0F5C5C]/50 px-2 py-2 text-center font-semibold">
                          {t.reports.attendancePct}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {attendanceReportRows.map((row, idx) => (
                        <tr
                          key={row.student.id}
                          className={idx % 2 === 1 ? 'bg-[#F6FAF9]' : 'bg-white'}
                        >
                          <td className="border border-[#CFE1DD] px-2 py-2 text-center font-semibold tabular-nums">
                            {toLocaleDigits(row.student.roll, lang)}
                          </td>
                          <td className="border border-[#CFE1DD] px-2.5 py-2 font-semibold text-[#102A2A]">
                            {row.student.name}
                          </td>
                          <td className="border border-[#CFE1DD] px-2 py-2 whitespace-nowrap">
                            {t.classes[row.student.classId]}
                          </td>
                          <td className="border border-[#CFE1DD] px-2 py-2 text-center font-semibold text-[#0F5C5C] tabular-nums">
                            {toLocaleDigits(row.present, lang)}
                          </td>
                          <td className="border border-[#CFE1DD] px-2 py-2 text-center font-semibold text-[#B91C1C] tabular-nums">
                            {toLocaleDigits(row.absent, lang)}
                          </td>
                          <td className="border border-[#CFE1DD] px-2 py-2 text-center font-semibold text-[#B45309] tabular-nums">
                            {toLocaleDigits(row.leave, lang)}
                          </td>
                          <td className="border border-[#CFE1DD] px-2 py-2 text-center tabular-nums">
                            {toLocaleDigits(row.totalMarked, lang)}
                          </td>
                          <td className="border border-[#CFE1DD] px-2 py-2 text-center font-bold text-[#0F5C5C] tabular-nums">
                            {row.totalMarked > 0 ? `${toLocaleDigits(row.pct, lang)}%` : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-[#E6F4F1] font-bold text-[#0F5C5C]">
                        <td colSpan={3} className="border border-[#0F5C5C]/40 px-2.5 py-2 text-end">
                          {t.reports.totalRowLabel}
                        </td>
                        <td className="border border-[#0F5C5C]/40 px-2 py-2 text-center tabular-nums">
                          {toLocaleDigits(attendanceSummary.totalPresent, lang)}
                        </td>
                        <td className="border border-[#0F5C5C]/40 px-2 py-2 text-center text-[#B91C1C] tabular-nums">
                          {toLocaleDigits(attendanceSummary.totalAbsent, lang)}
                        </td>
                        <td className="border border-[#0F5C5C]/40 px-2 py-2 text-center text-[#B45309] tabular-nums">
                          {toLocaleDigits(attendanceSummary.totalLeave, lang)}
                        </td>
                        <td className="border border-[#0F5C5C]/40 px-2 py-2 text-center tabular-nums">
                          {toLocaleDigits(
                            attendanceSummary.totalPresent +
                              attendanceSummary.totalAbsent +
                              attendanceSummary.totalLeave,
                            lang,
                          )}
                        </td>
                        <td className="border border-[#0F5C5C]/40 px-2 py-2 text-center tabular-nums">
                          {toLocaleDigits(attendanceSummary.avgRate, lang)}%
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ========== REPORT 4: EXAM RESULT / MARKSHEET ========== */}
          {activeReport === 'exams' && (
            <div className="mt-4 space-y-4">
              {!activeExam ? (
                <div className="py-10 text-center">
                  <FileSpreadsheet className="mx-auto h-8 w-8 text-[#8CA8A8]" />
                  <p className="mt-2 text-base font-semibold text-[#102A2A]">
                    {t.reports.noExamsFound}
                  </p>
                  <p className="mt-1 text-sm text-[#4D6A6A]">{t.reports.noExamsBody}</p>
                </div>
              ) : (
                <>
                  <div className="print-keep-together grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <div className="rounded-lg border border-[#DCEAE7] bg-[#F7FBFA] p-3">
                      <p className="text-[11px] font-medium text-[#4D6A6A]">
                        {t.reports.examExamineesLabel}
                      </p>
                      <p className="mt-0.5 text-base font-bold text-[#102A2A] tabular-nums">
                        {toLocaleDigits(examStats.total, lang)}
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#DCEAE7] bg-[#F7FBFA] p-3">
                      <p className="text-[11px] font-medium text-[#4D6A6A]">
                        {t.reports.examGradedLabel}
                      </p>
                      <p className="mt-0.5 text-base font-bold text-[#0F5C5C] tabular-nums">
                        {toLocaleDigits(examStats.gradedCount, lang)}
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#0F5C5C]/30 bg-[#E6F4F1] p-3">
                      <p className="text-[11px] font-medium text-[#0F5C5C]">
                        {t.reports.examPassRateLabel}
                      </p>
                      <p className="mt-0.5 text-base font-bold text-[#0F5C5C] tabular-nums">
                        {toLocaleDigits(examStats.passRate, lang)}%
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#E5D5B0] bg-[#FBF6EA] p-3">
                      <p className="text-[11px] font-medium text-[#7A5B1F]">
                        {t.reports.examTopGpaLabel}
                      </p>
                      <p className="mt-0.5 text-base font-bold text-[#7A5B1F] tabular-nums">
                        {examStats.gradedCount > 0 ? formatGPA(examStats.topGpa, lang) : '—'}
                      </p>
                    </div>
                  </div>

                  {examResultsSorted.length === 0 ? (
                    <p className="py-10 text-center text-sm text-[#4D6A6A]">
                      {t.reports.noStudentsFound}
                    </p>
                  ) : (
                    <div className="overflow-x-auto print-overflow-visible">
                      <table className="w-full min-w-[680px] border-collapse border border-[#CFE1DD] text-[11px] sm:text-xs">
                        <thead>
                          <tr className="bg-[#0F5C5C] text-white">
                            <th className="border border-[#0F5C5C]/50 px-1.5 py-2 text-center font-semibold">
                              {t.reports.rollNo}
                            </th>
                            <th className="border border-[#0F5C5C]/50 px-2 py-2 text-start font-semibold">
                              {t.reports.studentName}
                            </th>
                            {activeExam.subjects.map((sub) => (
                              <th
                                key={sub.id}
                                className="border border-[#0F5C5C]/50 px-1.5 py-2 text-center font-semibold"
                              >
                                {sub.name}
                              </th>
                            ))}
                            <th className="border border-[#0F5C5C]/50 px-1.5 py-2 text-center font-semibold">
                              {t.reports.totalMarksCol}
                            </th>
                            <th className="border border-[#0F5C5C]/50 px-1.5 py-2 text-center font-semibold">
                              {t.reports.gpaCol}
                            </th>
                            <th className="border border-[#0F5C5C]/50 px-1.5 py-2 text-center font-semibold">
                              {t.reports.gradeCol}
                            </th>
                            <th className="border border-[#0F5C5C]/50 px-1.5 py-2 text-center font-semibold">
                              {t.reports.meritCol}
                            </th>
                            <th className="border border-[#0F5C5C]/50 px-1.5 py-2 text-center font-semibold">
                              {t.reports.resultCol}
                            </th>
                            <th className="no-print border border-[#0F5C5C]/50 px-2 py-2 text-center font-semibold">
                              {t.reports.openMarksheet}
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {examResultsSorted.map((res, idx) => (
                            <tr
                              key={res.student.id}
                              className={idx % 2 === 1 ? 'bg-[#F6FAF9]' : 'bg-white'}
                            >
                              <td className="border border-[#CFE1DD] px-1.5 py-2 text-center font-semibold tabular-nums">
                                {toLocaleDigits(res.student.roll, lang)}
                              </td>
                              <td className="border border-[#CFE1DD] px-2 py-2 font-semibold text-[#102A2A] whitespace-nowrap">
                                {res.student.name}
                              </td>
                              {res.subjects.map((sub) => (
                                <td
                                  key={sub.subject.id}
                                  className={`border border-[#CFE1DD] px-1.5 py-2 text-center tabular-nums ${
                                    sub.obtained !== null && !sub.passed
                                      ? 'font-bold text-[#B91C1C]'
                                      : ''
                                  }`}
                                >
                                  {sub.obtained === null
                                    ? '—'
                                    : toLocaleDigits(sub.obtained, lang)}
                                </td>
                              ))}
                              <td className="border border-[#CFE1DD] px-1.5 py-2 text-center font-bold tabular-nums">
                                {res.hasAnyMarks
                                  ? `${toLocaleDigits(res.totalObtained, lang)}/${toLocaleDigits(res.totalFull, lang)}`
                                  : '—'}
                              </td>
                              <td className="border border-[#CFE1DD] px-1.5 py-2 text-center font-bold text-[#0F5C5C] tabular-nums">
                                {res.hasAnyMarks ? formatGPA(res.gpa, lang) : '—'}
                              </td>
                              <td
                                dir="ltr"
                                className={`border border-[#CFE1DD] px-1.5 py-2 text-center font-bold ${
                                  res.hasAnyMarks && !res.passed
                                    ? 'text-[#B91C1C]'
                                    : 'text-[#0F5C5C]'
                                }`}
                              >
                                {res.grade}
                              </td>
                              <td className="border border-[#CFE1DD] px-1.5 py-2 text-center font-semibold text-[#7A5B1F] tabular-nums whitespace-nowrap">
                                {formatOrdinal(res.meritPosition, lang)}
                              </td>
                              <td className="border border-[#CFE1DD] px-1.5 py-2 text-center font-semibold whitespace-nowrap">
                                {!res.hasAnyMarks ? (
                                  <span className="text-[#648282]">{t.reports.pendingLabel}</span>
                                ) : res.passed ? (
                                  <span className="text-[#0F5C5C]">{t.reports.passedLabel}</span>
                                ) : (
                                  <span className="text-[#B91C1C]">{t.reports.failedLabel}</span>
                                )}
                              </td>
                              <td className="no-print border border-[#CFE1DD] px-1.5 py-1.5 text-center">
                                <button
                                  type="button"
                                  onClick={() => setMarksheetSummary(res)}
                                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#E6F4F1] px-2.5 text-[11px] font-semibold text-[#0F5C5C] hover:bg-[#D5EBE6] whitespace-nowrap"
                                >
                                  <FileText className="h-3.5 w-3.5" />
                                  <span>{t.reports.openMarksheet}</span>
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Crisp Signature Footer (Accountant & Principal) */}
          <footer className="print-keep-together mt-12 pt-4">
            <div className="grid grid-cols-2 gap-8 sm:gap-20 text-center text-xs text-[#315050]">
              <div>
                <div className="border-t border-dashed border-[#6D8B8B] pt-2 font-semibold text-[#102A2A]">
                  {t.reports.accountantSign}
                </div>
              </div>
              <div>
                <div className="border-t border-dashed border-[#6D8B8B] pt-2 font-semibold text-[#102A2A]">
                  {t.reports.principalSign}
                </div>
                <p className="mt-0.5 text-[11px] text-[#4D6A6A]">{profile.principalName}</p>
              </div>
            </div>

            <p className="mt-6 border-t border-[#E6F0ED] pt-2.5 text-center text-[11px] text-[#4D6A6A]">
              {profile.nameBn} · {t.reports.footerNote} ·{' '}
              <span className="tabular-nums">{formatDate(todayISO, lang)}</span>
            </p>
          </footer>
        </article>
          );

          const exportFilename =
            activeReport === 'students'
              ? `students-list-${selectedClass}`
              : activeReport === 'fees'
                ? `fees-report-${selectedMonth}`
                : activeReport === 'attendance'
                  ? `attendance-report-${selectedMonth}`
                  : `exam-results-${activeExam?.date ?? todayISO}`;

          return (
            <>
              {reportSheet}

              {showPrintPreview && (
                <PrintPreviewModal
                  title={
                    currentFilterSummary
                      ? `${currentReportTitle} — ${currentFilterSummary}`
                      : currentReportTitle
                  }
                  filename={exportFilename}
                  lang={lang}
                  t={t}
                  paperSize="a4"
                  madrasahHeader={
                    lang === 'bn' ? profile.nameBn : `${madrasahName} · ${profile.nameBn}`
                  }
                  onClose={() => setShowPrintPreview(false)}
                >
                  {reportSheet}
                </PrintPreviewModal>
              )}
            </>
          );
        })()}
      </div>

      {/* Individual A4 Marksheet Modal linked to Exam Results */}
      {marksheetSummary && activeExam && (
        <MarksheetModal
          exam={activeExam}
          summary={marksheetSummary}
          totalExaminees={examResults.filter((r) => r.hasAnyMarks).length || examResults.length}
          profile={profile}
          lang={lang}
          onClose={() => setMarksheetSummary(null)}
        />
      )}
    </div>
  );
};
