import React, { useState } from 'react';
import type { Exam, Language, MadrasahProfile } from '../types';
import { formatDate, toLocaleDigits, TRANSLATIONS } from '../i18n';
import { getTodayISO } from '../data/seed';
import { formatOrdinal, GRADING_SCALE, type StudentExamSummary } from '../utils/grading';
import { MadrasahHeaderBanner } from './MadrasahHeaderBanner';
import { PrintPreviewModal } from './PrintPreviewModal';

interface MarksheetModalProps {
  exam: Exam;
  summary: StudentExamSummary;
  totalExaminees: number;
  profile: MadrasahProfile;
  lang?: Language;
  onClose: () => void;
}

const SHEET_LABELS: Record<
  Language,
  {
    previewTitle: string;
    printBtn: string;
    close: string;
    sheetTitle: string;
    datePrefix: string;
    studentName: string;
    admissionNo: string;
    classLabel: string;
    rollNo: string;
    guardianName: string;
    phone: string;
    phoneShort: string;
    estLabel: string;
    serial: string;
    subject: string;
    fullMarks: string;
    passMarks: string;
    obtained: string;
    grade: string;
    gp: string;
    remark: string;
    absent: string;
    pass: string;
    fail: string;
    total: string;
    incomplete: string;
    passed: string;
    failed: string;
    totalObtainedLabel: string;
    percentageLabel: string;
    gpaScaleLabel: string;
    meritLabel: string;
    outOf: (n: string) => string;
    gradingTitle: string;
    marksRange: string;
    letterGrade: string;
    gradePoint: string;
    classTeacherSign: string;
    accountantSign: string;
    principalSign: string;
    issueDate: string;
    closingDua: string;
  }
> = {
  bn: {
    previewTitle: 'মার্কশিট প্রিভিউ (A4 বাংলা)',
    printBtn: 'প্রিন্ট / A4 PDF',
    close: 'বন্ধ করুন',
    sheetTitle: 'শিক্ষার্থীর নম্বরপত্র (মার্কশিট)',
    datePrefix: 'তারিখ',
    studentName: 'শিক্ষার্থীর নাম',
    admissionNo: 'ভর্তি নম্বর',
    classLabel: 'শ্রেণি',
    rollNo: 'রোল নম্বর',
    guardianName: 'অভিভাবকের নাম',
    phone: 'মোবাইল নম্বর',
    phoneShort: 'মোবাইল',
    estLabel: 'স্থাপিত',
    serial: 'ক্রম',
    subject: 'বিষয়ের নাম',
    fullMarks: 'পূর্ণমান',
    passMarks: 'পাস নম্বর',
    obtained: 'প্রাপ্ত নম্বর',
    grade: 'গ্রেড',
    gp: 'জিপি (GP)',
    remark: 'মন্তব্য',
    absent: 'অনুপস্থিত',
    pass: 'পাস',
    fail: 'ফেল',
    total: 'সর্বমোট',
    incomplete: 'অসম্পূর্ণ',
    passed: 'উত্তীর্ণ',
    failed: 'অকৃতকার্য',
    totalObtainedLabel: 'মোট প্রাপ্ত নম্বর',
    percentageLabel: 'শতকরা হার',
    gpaScaleLabel: 'জিপিএ (৫.০০ স্কেল)',
    meritLabel: 'মেধাক্রম',
    outOf: (n) => `${n} জনের মধ্যে`,
    gradingTitle: 'গ্রেডিং পদ্ধতি (তথ্যসূত্র)',
    marksRange: 'নম্বরের পরিসর',
    letterGrade: 'লেটার গ্রেড',
    gradePoint: 'গ্রেড পয়েন্ট',
    classTeacherSign: 'শ্রেণি শিক্ষকের স্বাক্ষর',
    accountantSign: 'হিসাবরক্ষক / পরীক্ষা নিয়ন্ত্রক',
    principalSign: 'মুহতামিম / অধ্যক্ষের স্বাক্ষর',
    issueDate: 'প্রকাশের তারিখ',
    closingDua: 'মহান আল্লাহ তায়ালা শিক্ষার্থীর দ্বীনি ও দুনিয়াবি ইলমে বরকত দান করুন।',
  },
  ar: {
    previewTitle: 'معاينة كشف الدرجات (A4)',
    printBtn: 'طباعة / A4 PDF',
    close: 'إغلاق',
    sheetTitle: 'كشف درجات الطالب (الشهادة)',
    datePrefix: 'التاريخ',
    studentName: 'اسم الطالب',
    admissionNo: 'رقم القبول',
    classLabel: 'الصف',
    rollNo: 'رقم القيد',
    guardianName: 'اسم ولي الأمر',
    phone: 'رقم الهاتف',
    phoneShort: 'هاتف',
    estLabel: 'تأسست',
    serial: 'م',
    subject: 'المادة',
    fullMarks: 'العظمى',
    passMarks: 'النجاح',
    obtained: 'الدرجة',
    grade: 'التقدير',
    gp: 'النقاط (GP)',
    remark: 'الملاحظة',
    absent: 'غائب',
    pass: 'ناجح',
    fail: 'راسب',
    total: 'المجموع الكلي',
    incomplete: 'غير مكتمل',
    passed: 'ناجح',
    failed: 'راسب',
    totalObtainedLabel: 'مجموع الدرجات',
    percentageLabel: 'النسبة المئوية',
    gpaScaleLabel: 'المعدل التراكمي (٥.٠٠)',
    meritLabel: 'الترتيب',
    outOf: (n) => `من بين ${n} طلاب`,
    gradingTitle: 'مقياس التقديرات (مرجع)',
    marksRange: 'نطاق الدرجات',
    letterGrade: 'التقدير',
    gradePoint: 'النقاط',
    classTeacherSign: 'توقيع معلم الصف',
    accountantSign: 'توقيع المحاسب / المراقب',
    principalSign: 'توقيع المدير / رئيس المدرسة',
    issueDate: 'تاريخ الإصدار',
    closingDua: 'نسأل الله تعالى أن يبارك في علم الطالب النافع وعمله الصالح.',
  },
  en: {
    previewTitle: 'Marksheet Preview (A4)',
    printBtn: 'Print / A4 PDF',
    close: 'Close',
    sheetTitle: 'Academic Progress Report (Marksheet)',
    datePrefix: 'Date',
    studentName: 'Student Name',
    admissionNo: 'Admission No',
    classLabel: 'Class',
    rollNo: 'Roll No',
    guardianName: 'Guardian Name',
    phone: 'Phone Number',
    phoneShort: 'Phone',
    estLabel: 'Est.',
    serial: 'SL',
    subject: 'Subject',
    fullMarks: 'Full',
    passMarks: 'Pass',
    obtained: 'Obtained',
    grade: 'Grade',
    gp: 'GP',
    remark: 'Remark',
    absent: 'Absent',
    pass: 'Pass',
    fail: 'Fail',
    total: 'Total',
    incomplete: 'Incomplete',
    passed: 'Passed',
    failed: 'Failed',
    totalObtainedLabel: 'Total Marks',
    percentageLabel: 'Percentage',
    gpaScaleLabel: 'GPA (5.00 Scale)',
    meritLabel: 'Merit Position',
    outOf: (n) => `out of ${n}`,
    gradingTitle: 'Grading Scale (Reference)',
    marksRange: 'Marks Range',
    letterGrade: 'Letter Grade',
    gradePoint: 'Grade Point',
    classTeacherSign: 'Class Teacher',
    accountantSign: 'Accountant / Controller',
    principalSign: 'Principal / Muhtamim',
    issueDate: 'Issue Date',
    closingDua: 'May Allah bless the student with beneficial knowledge and success.',
  },
};

const SHEET_LANG_OPTIONS: Array<{ id: Language; short: string; label: string }> = [
  { id: 'bn', short: 'বাং', label: 'বাংলা' },
  { id: 'ar', short: 'ع', label: 'العربية' },
  { id: 'en', short: 'EN', label: 'English' },
];

export const MarksheetModal: React.FC<MarksheetModalProps> = ({
  exam,
  summary,
  totalExaminees,
  profile,
  lang = 'bn',
  onClose,
}) => {
  const [sheetLang, setSheetLang] = useState<Language>(lang);
  const tr = TRANSLATIONS[sheetLang];
  const labels = SHEET_LABELS[sheetLang];
  const { student } = summary;

  const madrasahName =
    sheetLang === 'ar' ? profile.nameAr : sheetLang === 'en' ? profile.nameEn : profile.nameBn;
  const madrasahHeader =
    sheetLang === 'bn' ? profile.nameBn : `${madrasahName} · ${profile.nameBn}`;

  const langSwitcher = (
    <div className="inline-flex items-center gap-0.5 rounded-lg border border-[#D4E6E1] bg-[#EBF5F2] p-0.5">
      {SHEET_LANG_OPTIONS.map((opt) => (
        <button
          key={opt.id}
          type="button"
          onClick={() => setSheetLang(opt.id)}
          className={`min-h-[30px] min-w-[30px] rounded-md px-1.5 text-[11px] font-semibold transition-colors ${
            sheetLang === opt.id
              ? 'bg-[#0F5C5C] text-white'
              : 'text-[#315050] hover:text-[#0F5C5C]'
          }`}
          title={opt.label}
          aria-pressed={sheetLang === opt.id}
        >
          {opt.short}
        </button>
      ))}
    </div>
  );

  return (
    <PrintPreviewModal
      title={`${labels.sheetTitle} — ${student.name}`}
      filename={`marksheet-${student.admissionNo}-${exam.date}`}
      lang={sheetLang}
      t={TRANSLATIONS[sheetLang]}
      paperSize="a4"
      madrasahHeader={madrasahHeader}
      headerExtra={langSwitcher}
      onClose={onClose}
    >
      {/* Formal A4 Marksheet Document */}
      <div
        className={`p-5 text-[#102A2A] sm:p-9 ${
          sheetLang === 'bn' ? 'print-font-bn font-[var(--font-bn)]' : sheetLang === 'ar' ? 'print-font-ar font-[var(--font-ar)]' : 'font-[var(--font-en)]'
        }`}
      >
        <div className="rounded-md border-2 border-[#0F5C5C] p-4 sm:p-7">
          {/* Institution Header */}
          <header className="print-keep-together border-b-2 border-[#0F5C5C] pb-4 text-center">
            <MadrasahHeaderBanner variant="a4" alt={madrasahName} />

              <div className="mt-4 inline-block border-y border-[#0F5C5C]/40 px-6 py-1.5">
                <h2 className="text-base font-bold text-[#102A2A] sm:text-lg">
                  {labels.sheetTitle}
                </h2>
                <p className="text-xs font-medium text-[#0F5C5C] sm:text-sm">
                  {exam.title} · {exam.term} · {labels.datePrefix}:{' '}
                  <span className="tabular-nums">{formatDate(exam.date, sheetLang)}</span>
                </p>
              </div>
            </header>

            {/* Student Metadata Grid */}
            <section className="mt-5 grid grid-cols-1 gap-x-8 gap-y-2 rounded-lg border border-[#DCEAE7] bg-[#F7FBFA] p-4 text-sm sm:grid-cols-2">
              <div className="flex items-baseline justify-between gap-2 border-b border-[#E5F0ED] pb-1.5">
                <span className="text-[#4D6A6A]">{labels.studentName}</span>
                <span className="font-bold text-[#102A2A] text-end">{student.name}</span>
              </div>
              <div className="flex items-baseline justify-between gap-2 border-b border-[#E5F0ED] pb-1.5">
                <span className="text-[#4D6A6A]">{labels.admissionNo}</span>
                <span dir="ltr" className="font-semibold text-[#102A2A] tabular-nums">
                  {student.admissionNo}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2 border-b border-[#E5F0ED] pb-1.5">
                <span className="text-[#4D6A6A]">{labels.classLabel}</span>
                <span className="font-semibold text-[#102A2A]">{tr.classes[exam.classId]}</span>
              </div>
              <div className="flex items-baseline justify-between gap-2 border-b border-[#E5F0ED] pb-1.5">
                <span className="text-[#4D6A6A]">{labels.rollNo}</span>
                <span className="font-bold text-[#102A2A] tabular-nums">
                  {toLocaleDigits(student.roll, sheetLang)}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[#4D6A6A]">{labels.guardianName}</span>
                <span className="font-medium text-[#102A2A] text-end">{student.guardianName}</span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[#4D6A6A]">{labels.phone}</span>
                <span dir="ltr" className="font-medium text-[#102A2A] tabular-nums">
                  {toLocaleDigits(student.phone, sheetLang)}
                </span>
              </div>
            </section>

            {/* Subject-wise Marks Table */}
            <section className="mt-5 overflow-x-auto print-overflow-visible">
              <table className="w-full border-collapse border border-[#0F5C5C]/40 text-xs sm:text-sm">
                <thead>
                  <tr className="bg-[#0F5C5C] text-white">
                    <th className="border border-[#0F5C5C]/50 px-2 py-2.5 text-center font-semibold">
                      {labels.serial}
                    </th>
                    <th className="border border-[#0F5C5C]/50 px-3 py-2.5 text-start font-semibold">
                      {labels.subject}
                    </th>
                    <th className="border border-[#0F5C5C]/50 px-2 py-2.5 text-center font-semibold">
                      {labels.fullMarks}
                    </th>
                    <th className="border border-[#0F5C5C]/50 px-2 py-2.5 text-center font-semibold">
                      {labels.passMarks}
                    </th>
                    <th className="border border-[#0F5C5C]/50 px-2 py-2.5 text-center font-semibold">
                      {labels.obtained}
                    </th>
                    <th className="border border-[#0F5C5C]/50 px-2 py-2.5 text-center font-semibold">
                      {labels.grade}
                    </th>
                    <th className="border border-[#0F5C5C]/50 px-2 py-2.5 text-center font-semibold">
                      {labels.gp}
                    </th>
                    <th className="border border-[#0F5C5C]/50 px-2 py-2.5 text-center font-semibold">
                      {labels.remark}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {summary.subjects.map((item, idx) => (
                    <tr
                      key={item.subject.id}
                      className={idx % 2 === 1 ? 'bg-[#F6FAF9]' : 'bg-white'}
                    >
                      <td className="border border-[#CFE1DD] px-2 py-2.5 text-center tabular-nums">
                        {toLocaleDigits(idx + 1, sheetLang)}
                      </td>
                      <td className="border border-[#CFE1DD] px-3 py-2.5 font-medium text-[#102A2A]">
                        {item.subject.name}
                      </td>
                      <td className="border border-[#CFE1DD] px-2 py-2.5 text-center tabular-nums">
                        {toLocaleDigits(item.subject.fullMarks, sheetLang)}
                      </td>
                      <td className="border border-[#CFE1DD] px-2 py-2.5 text-center tabular-nums text-[#4D6A6A]">
                        {toLocaleDigits(item.subject.passMarks, sheetLang)}
                      </td>
                      <td className="border border-[#CFE1DD] px-2 py-2.5 text-center font-bold tabular-nums">
                        {item.obtained === null ? '—' : toLocaleDigits(item.obtained, sheetLang)}
                      </td>
                      <td
                        dir="ltr"
                        className={`border border-[#CFE1DD] px-2 py-2.5 text-center font-bold ${
                          item.obtained !== null && !item.passed
                            ? 'text-[#B91C1C]'
                            : 'text-[#0F5C5C]'
                        }`}
                      >
                        {item.grade}
                      </td>
                      <td className="border border-[#CFE1DD] px-2 py-2.5 text-center tabular-nums">
                        {item.obtained === null ? '—' : toLocaleDigits(item.point.toFixed(2), sheetLang)}
                      </td>
                      <td className="border border-[#CFE1DD] px-2 py-2.5 text-center text-xs">
                        {item.obtained === null ? (
                          <span className="text-[#648282]">{labels.absent}</span>
                        ) : item.passed ? (
                          <span className="font-medium text-[#0F5C5C]">{labels.pass}</span>
                        ) : (
                          <span className="font-semibold text-[#B91C1C]">{labels.fail}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-[#E6F4F1] font-bold text-[#0F5C5C]">
                    <td colSpan={2} className="border border-[#0F5C5C]/40 px-3 py-2.5 text-end">
                      {labels.total}
                    </td>
                    <td className="border border-[#0F5C5C]/40 px-2 py-2.5 text-center tabular-nums">
                      {toLocaleDigits(summary.totalFull, sheetLang)}
                    </td>
                    <td className="border border-[#0F5C5C]/40 px-2 py-2.5 text-center">—</td>
                    <td className="border border-[#0F5C5C]/40 px-2 py-2.5 text-center tabular-nums">
                      {summary.hasAnyMarks ? toLocaleDigits(summary.totalObtained, sheetLang) : '—'}
                    </td>
                    <td dir="ltr" className="border border-[#0F5C5C]/40 px-2 py-2.5 text-center">
                      {summary.grade}
                    </td>
                    <td className="border border-[#0F5C5C]/40 px-2 py-2.5 text-center tabular-nums">
                      {summary.hasAnyMarks ? toLocaleDigits(summary.gpa.toFixed(2), sheetLang) : '—'}
                    </td>
                    <td className="border border-[#0F5C5C]/40 px-2 py-2.5 text-center text-xs">
                      {!summary.hasAnyMarks ? labels.incomplete : summary.passed ? labels.passed : labels.failed}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </section>

            {/* Result Summary Boxes */}
            <section className="print-keep-together mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-[#CFE1DD] bg-[#F7FBFA] p-3 text-center">
                <p className="text-[11px] font-medium text-[#4D6A6A]">{labels.totalObtainedLabel}</p>
                <p className="mt-1 text-base font-bold text-[#102A2A] tabular-nums">
                  {summary.hasAnyMarks
                    ? `${toLocaleDigits(summary.totalObtained, sheetLang)} / ${toLocaleDigits(summary.totalFull, sheetLang)}`
                    : '—'}
                </p>
              </div>
              <div className="rounded-lg border border-[#CFE1DD] bg-[#F7FBFA] p-3 text-center">
                <p className="text-[11px] font-medium text-[#4D6A6A]">{labels.percentageLabel}</p>
                <p className="mt-1 text-base font-bold text-[#102A2A] tabular-nums">
                  {summary.hasAnyMarks ? `${toLocaleDigits(summary.percentage.toFixed(1), sheetLang)}%` : '—'}
                </p>
              </div>
              <div className="rounded-lg border border-[#0F5C5C]/40 bg-[#E6F4F1] p-3 text-center">
                <p className="text-[11px] font-medium text-[#0F5C5C]">{labels.gpaScaleLabel}</p>
                <p className="mt-1 text-base font-bold text-[#0F5C5C] tabular-nums">
                  {summary.hasAnyMarks ? (
                    <>
                      {toLocaleDigits(summary.gpa.toFixed(2), sheetLang)}{' '}
                      <span dir="ltr" className="inline-block">({summary.grade})</span>
                    </>
                  ) : (
                    '—'
                  )}
                </p>
              </div>
              <div className="rounded-lg border border-[#CFE1DD] bg-[#FBF6EA] p-3 text-center">
                <p className="text-[11px] font-medium text-[#7A5B1F]">{labels.meritLabel}</p>
                <p className="mt-1 text-base font-bold text-[#7A5B1F] tabular-nums">
                  {summary.meritPosition
                    ? `${formatOrdinal(summary.meritPosition, sheetLang)} (${labels.outOf(toLocaleDigits(totalExaminees, sheetLang))})`
                    : '—'}
                </p>
              </div>
            </section>

            {/* Grading Scale Reference */}
            <section className="print-keep-together mt-5 overflow-x-auto print-overflow-visible">
              <p className="mb-1.5 text-xs font-semibold text-[#315050]">{labels.gradingTitle}</p>
              <table className="w-full min-w-[420px] border-collapse border border-[#DCEAE7] text-[11px]">
                <thead>
                  <tr className="bg-[#F4F8F7] text-[#315050]">
                    <th className="border border-[#DCEAE7] px-2 py-1 text-start font-semibold">
                      {labels.marksRange}
                    </th>
                    {GRADING_SCALE.map((g) => (
                      <th key={g.grade} className="border border-[#DCEAE7] px-1.5 py-1 text-center font-semibold tabular-nums">
                        {sheetLang === 'ar' ? g.rangeAr : sheetLang === 'en' ? g.rangeEn : g.rangeBn}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-[#DCEAE7] px-2 py-1 font-medium text-[#315050]">
                      {labels.letterGrade}
                    </td>
                    {GRADING_SCALE.map((g) => (
                      <td
                        key={g.grade}
                        dir="ltr"
                        className="border border-[#DCEAE7] px-1.5 py-1 text-center font-bold text-[#0F5C5C]"
                      >
                        {g.grade}
                      </td>
                    ))}
                  </tr>
                  <tr className="bg-[#FAFDFC]">
                    <td className="border border-[#DCEAE7] px-2 py-1 font-medium text-[#315050]">
                      {labels.gradePoint}
                    </td>
                    {GRADING_SCALE.map((g) => (
                      <td key={g.grade} className="border border-[#DCEAE7] px-1.5 py-1 text-center tabular-nums">
                        {sheetLang === 'ar' ? g.pointAr : sheetLang === 'en' ? g.pointEn : g.point}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </section>

            {/* Signatures */}
            <footer className="print-keep-together mt-14 grid grid-cols-3 gap-6 text-center text-xs text-[#315050] sm:gap-10">
              <div>
                <div className="border-t border-dashed border-[#6D8B8B] pt-1.5 font-medium">
                  {labels.classTeacherSign}
                </div>
              </div>
              <div>
                <div className="border-t border-dashed border-[#6D8B8B] pt-1.5 font-medium">
                  {labels.accountantSign}
                </div>
              </div>
              <div>
                <div className="border-t border-dashed border-[#6D8B8B] pt-1.5 font-medium">
                  {labels.principalSign}
                </div>
                <p className="mt-0.5 text-[11px] text-[#4D6A6A]">{profile.principalName}</p>
              </div>
            </footer>

            <p className="mt-6 border-t border-[#E6F0ED] pt-3 text-center text-[11px] text-[#4D6A6A]">
              {labels.issueDate}: {formatDate(getTodayISO(), sheetLang)} · {madrasahName} — {labels.closingDua}
            </p>
          </div>
        </div>
    </PrintPreviewModal>
  );
};
