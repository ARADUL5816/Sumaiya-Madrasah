import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Download,
  FileText,
  Printer,
  Share2,
  ShieldCheck,
  BookOpen,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import type { Language, MadrasahProfile, UserRole } from '../../types';
import { toLocaleDigits, type TranslationDict } from '../../i18n';
import type { QpQuestion, QpQuestionPaper } from '../../types/questionPaper';
import { getQpStrings } from '../../i18n/questionPaperStrings';
import { exportQuestionPaperDocx } from '../../utils/qpDocxExport';
import { calculateSectionRequiredMarks } from '../../utils/qpCloudSync';
import { openStandalonePrintTab, sanitizeFilename } from '../../utils/printExport';
import { EmblemImage } from '../EmblemImage';

interface QpPaperPreviewProps {
  lang: Language;
  t: TranslationDict;
  profile: MadrasahProfile;
  userRole: UserRole;
  paper: QpQuestionPaper;
  onBack: () => void;
}

function hasArabic(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text);
}

function fontStyleFor(lang: Language | 'mixed', text?: string): React.CSSProperties {
  if (text && hasArabic(text)) {
    return {
      fontFamily: '"Amiri", "Kalpurush", serif',
      lineHeight: 1.85,
    };
  }
  if (lang === 'ar') {
    return {
      fontFamily: '"Amiri", "Cairo", serif',
      lineHeight: 1.85,
    };
  }
  if (lang === 'en') {
    return {
      fontFamily: '"Plus Jakarta Sans", "Kalpurush", sans-serif',
      lineHeight: 1.55,
    };
  }
  return {
    fontFamily: '"Kalpurush", "Noto Sans Bengali", "Amiri", sans-serif',
    lineHeight: 1.62,
  };
}

export const QpPaperPreview: React.FC<QpPaperPreviewProps> = ({
  lang,
  t,
  profile,
  userRole,
  paper,
  onBack,
}) => {
  const qs = getQpStrings(lang);
  const canViewAnswerKey = userRole === 'admin' || userRole === 'teacher';
  const [mode, setMode] = useState<'student' | 'answer'>('student');
  const [busy, setBusy] = useState<'pdf' | 'docx' | 'print' | 'share' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);

  const paperLang: Language =
    paper.syllabus.language === 'mixed' ? lang : paper.syllabus.language;
  const isRtl = paperLang === 'ar';

  const madrasahName =
    paperLang === 'ar' ? profile.nameAr : paperLang === 'en' ? profile.nameEn : profile.nameBn;
  const madrasahAddress =
    paperLang === 'ar'
      ? profile.addressAr
      : paperLang === 'en'
        ? profile.addressEn
        : profile.addressBn;
  const className = t.classes[paper.syllabus.classId];

  const optionLetters =
    paperLang === 'bn'
      ? ['ক', 'খ', 'গ', 'ঘ']
      : paperLang === 'ar'
        ? ['أ', 'ب', 'ج', 'د']
        : ['A', 'B', 'C', 'D'];

  const selectedQuestions = useMemo(
    () =>
      [...paper.questions]
        .filter((q) => q.selected)
        .sort((a, b) => a.order - b.order),
    [paper.questions],
  );

  const groupedSections = useMemo(() => {
    const map = new Map<string, QpQuestion[]>();
    for (const q of selectedQuestions) {
      const key = q.sectionName || (paperLang === 'ar' ? 'عام' : paperLang === 'en' ? 'General' : 'সাধারণ');
      const arr = map.get(key) ?? [];
      arr.push(q);
      map.set(key, arr);
    }
    return Array.from(map.entries()).map(([sectionName, items]) => ({
      sectionName,
      items,
      secDef: paper.sections.find((s) => s.name === sectionName),
    }));
  }, [selectedQuestions, paper.sections, paperLang]);

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 3200);
  };

  const labels =
    paperLang === 'ar'
      ? {
          year: 'العام الدراسي',
          class: 'الصف',
          subject: 'المادة',
          time: 'الوقت',
          marks: 'الدرجة الكلية',
          studentName: 'اسم الطالب/ة',
          roll: 'الرقم',
          answerPrefix: 'الإجابة:',
          sourceLogTitle: 'سجل مصادر الأسئلة (للمعلم والإدارة فقط)',
          doNotDistribute: 'نسخة المعلم — لا تُوزع على الطلاب',
          answerKeySuffix: 'نموذج الإجابة للمعلم',
          footerNote: `بالتوفيق والنجاح — ${profile.nameAr}`,
        }
      : paperLang === 'en'
        ? {
            year: 'Academic Year',
            class: 'Class',
            subject: 'Subject',
            time: 'Duration',
            marks: 'Full Marks',
            studentName: 'Student Name',
            roll: 'Roll',
            answerPrefix: 'Answer:',
            sourceLogTitle: 'Source Reference Log (Teachers & Admin Only)',
            doNotDistribute: 'Teacher Copy — Do Not Distribute to Students',
            answerKeySuffix: 'Teacher Answer Key',
            footerNote: `${profile.nameEn}`,
          }
        : {
            year: 'শিক্ষাবর্ষ',
            class: 'শ্রেণি',
            subject: 'বিষয়',
            time: 'সময়',
            marks: 'পূর্ণমান',
            studentName: 'শিক্ষার্থীর নাম',
            roll: 'রোল',
            answerPrefix: 'উত্তর:',
            sourceLogTitle: 'উৎস রেফারেন্স তালিকা (শুধু শিক্ষক ও প্রশাসকের জন্য)',
            doNotDistribute: 'শিক্ষকের উত্তরমালা — শিক্ষার্থীদের বিতরণ করবেন না',
            answerKeySuffix: 'শিক্ষকের উত্তরমালা',
            footerNote: `${profile.nameBn}`,
          };

  const generatePdfBlob = async (): Promise<{ blob: Blob; filename: string } | null> => {
    const el = sheetRef.current;
    if (!el) return null;
    if ('fonts' in document && document.fonts?.ready) {
      await Promise.race([
        document.fonts.ready.catch(() => undefined),
        new Promise((r) => window.setTimeout(r, 2500)),
      ]);
    }
    const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
      import('html2canvas-pro'),
      import('jspdf'),
    ]);

    const targetWidthPx = 794; // A4 @ 96dpi
    const wrapper = document.createElement('div');
    wrapper.setAttribute('dir', isRtl ? 'rtl' : 'ltr');
    wrapper.setAttribute('lang', paperLang);
    wrapper.style.position = 'fixed';
    wrapper.style.left = '-10000px';
    wrapper.style.top = '0';
    wrapper.style.width = `${targetWidthPx}px`;
    wrapper.style.backgroundColor = '#ffffff';
    wrapper.style.padding = '22px 26px';
    wrapper.style.boxSizing = 'border-box';
    wrapper.style.fontFamily =
      paperLang === 'ar'
        ? '"Amiri", "Cairo", serif'
        : paperLang === 'en'
          ? '"Plus Jakarta Sans", "Kalpurush", sans-serif'
          : '"Kalpurush", "Noto Sans Bengali", "Amiri", sans-serif';

    const clone = el.cloneNode(true) as HTMLElement;
    clone.style.boxShadow = 'none';
    clone.style.borderRadius = '0';
    clone.style.width = '100%';
    clone.style.maxWidth = '100%';
    clone.querySelectorAll('.no-print').forEach((n) => n.remove());
    wrapper.appendChild(clone);
    document.body.appendChild(wrapper);

    try {
      const canvas = await html2canvas(wrapper, {
        scale: 2.5,
        backgroundColor: '#ffffff',
        useCORS: true,
        allowTaint: false,
        logging: false,
        windowWidth: targetWidthPx,
        width: targetWidthPx,
      });

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true,
      });

      const pageWidthMm = 210;
      const pageHeightMm = 297;
      const marginMm = 8;
      const printableW = pageWidthMm - marginMm * 2;
      const printableH = pageHeightMm - marginMm * 2;
      const pxPerMm = canvas.width / printableW;
      const sliceH = Math.floor(printableH * pxPerMm);

      let offsetY = 0;
      let pageIdx = 0;
      while (offsetY < canvas.height) {
        const h = Math.min(sliceH, canvas.height - offsetY);
        const pageCanvas = document.createElement('canvas');
        pageCanvas.width = canvas.width;
        pageCanvas.height = h;
        const ctx = pageCanvas.getContext('2d');
        if (!ctx) throw new Error('Canvas failed');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        ctx.drawImage(canvas, 0, offsetY, canvas.width, h, 0, 0, canvas.width, h);
        const dataUrl = pageCanvas.toDataURL('image/jpeg', 0.94);
        if (pageIdx > 0) pdf.addPage('a4', 'portrait');
        pdf.addImage(dataUrl, 'JPEG', marginMm, marginMm, printableW, h / pxPerMm);
        offsetY += h;
        pageIdx += 1;
      }

      const filename = `${sanitizeFilename(
        `${paper.title}-${mode === 'answer' ? 'answer-key' : 'student-paper'}`,
      )}.pdf`;
      return { blob: pdf.output('blob'), filename };
    } finally {
      if (wrapper.parentNode) wrapper.parentNode.removeChild(wrapper);
    }
  };

  const handleDownloadPdf = async () => {
    setBusy('pdf');
    try {
      const res = await generatePdfBlob();
      if (!res) return;
      const url = URL.createObjectURL(res.blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = res.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
      showNotice(lang === 'bn' ? 'A4 PDF ডাউনলোড হয়েছে' : lang === 'ar' ? 'تم تنزيل PDF' : 'A4 PDF downloaded');
    } catch {
      showNotice(lang === 'bn' ? 'PDF তৈরিতে সমস্যা হয়েছে' : 'PDF export failed');
    } finally {
      setBusy(null);
    }
  };

  const handleSharePdf = async () => {
    setBusy('share');
    try {
      const res = await generatePdfBlob();
      if (!res) return;
      const file = new File([res.blob], res.filename, { type: 'application/pdf' });
      if (typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title: paper.title, files: [file] });
      } else {
        const url = URL.createObjectURL(res.blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = res.filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
        showNotice(
          lang === 'bn'
            ? 'সরাসরি শেয়ার সমর্থিত নয় — PDF ডাউনলোড করা হয়েছে'
            : 'Share unavailable — PDF downloaded',
        );
      }
    } catch {
      // User cancelled share or failed
    } finally {
      setBusy(null);
    }
  };

  const handleDocx = async () => {
    setBusy('docx');
    try {
      await exportQuestionPaperDocx({
        paper,
        profile,
        lang,
        t,
        includeAnswerKey: mode === 'answer' && canViewAnswerKey,
      });
      showNotice(
        lang === 'bn'
          ? 'সম্পাদনাযোগ্য Word (.docx) ডাউনলোড হয়েছে'
          : lang === 'ar'
            ? 'تم تنزيل ملف Word'
            : 'Editable Word (.docx) downloaded',
      );
    } catch {
      showNotice(lang === 'bn' ? 'Word ফাইল তৈরিতে সমস্যা হয়েছে' : 'Word export failed');
    } finally {
      setBusy(null);
    }
  };

  const handlePrint = async () => {
    if (!sheetRef.current) return;
    setBusy('print');
    try {
      await openStandalonePrintTab(sheetRef.current, {
        title: mode === 'answer' ? `${paper.title} — ${labels.answerKeySuffix}` : paper.title,
        filename: `${paper.title}-${mode}`,
        lang: paperLang,
        paperSize: 'a4',
        madrasahHeader: madrasahName,
        autoPrint: true,
      });
    } catch {
      window.print();
    } finally {
      setBusy(null);
    }
  };

  let runningQuestionNo = 1;

  return (
    <div className="space-y-3 pb-8">
      {/* Top Toolbar */}
      <div className="no-print surface-card space-y-3 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#EBF5F2] px-3 text-xs font-bold text-[#0F5C5C]"
          >
            <ArrowLeft className={`h-4 w-4 ${lang === 'ar' ? 'rotate-180' : ''}`} />
            <span>{lang === 'bn' ? 'তালিকায় ফিরুন' : lang === 'ar' ? 'رجوع' : 'Back'}</span>
          </button>

          {canViewAnswerKey && (
            <div className="flex rounded-xl bg-[#EEF5F3] p-1">
              <button
                type="button"
                onClick={() => setMode('student')}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors ${
                  mode === 'student' ? 'bg-white text-[#0F5C5C] shadow-xs' : 'text-[#4D6A6A]'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>{qs.studentPaperOnly}</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('answer')}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors ${
                  mode === 'answer' ? 'bg-[#0F5C5C] text-white shadow-xs' : 'text-[#4D6A6A]'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{qs.teacherAnswerKey}</span>
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void handleDocx()}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#0F5C5C] bg-white px-3 text-xs font-bold text-[#0F5C5C] hover:bg-[#F1F9F7] disabled:opacity-50"
          >
            {busy === 'docx' ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
            <span>{qs.exportDocx}</span>
          </button>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void handleDownloadPdf()}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#0F5C5C] px-3 text-xs font-bold text-white hover:bg-[#0A4343] disabled:opacity-50"
          >
            {busy === 'pdf' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            <span>{qs.exportPdf}</span>
          </button>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void handlePrint()}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#CEE0DC] bg-[#F4F8F7] px-3 text-xs font-bold text-[#102A2A] hover:bg-[#E6F4F1] disabled:opacity-50"
          >
            {busy === 'print' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />}
            <span>{qs.printPaper}</span>
          </button>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void handleSharePdf()}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#CEE0DC] bg-[#F4F8F7] px-3 text-xs font-bold text-[#102A2A] hover:bg-[#E6F4F1] disabled:opacity-50"
          >
            {busy === 'share' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Share2 className="h-4 w-4" />}
            <span>{qs.sharePaper}</span>
          </button>
        </div>

        {notice && (
          <div className="flex items-center gap-2 rounded-xl bg-[#E6F4F1] px-3 py-2 text-xs font-bold text-[#0F5C5C]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}
      </div>

      {/* Institutional A4 Printable Sheet */}
      <div className="overflow-x-auto pb-2">
        <div
          ref={sheetRef}
          dir={isRtl ? 'rtl' : 'ltr'}
          lang={paperLang}
          style={fontStyleFor(paperLang)}
          className="mx-auto w-full max-w-[794px] rounded-xl border-2 border-[#0F5C5C] bg-white p-5 text-[#102A2A] shadow-sm sm:p-8"
        >
          {/* Header */}
          <div className="border-b-2 border-[#0F5C5C] pb-3.5 text-center">
            <div className="flex items-center justify-center gap-3">
              <EmblemImage size={54} alt={madrasahName} className="shrink-0" />
              <div className="min-w-0">
                <h1 className="text-xl font-bold text-[#0F5C5C] sm:text-2xl leading-snug">
                  {madrasahName}
                </h1>
                <p className="text-xs text-[#4D6A6A]">{madrasahAddress}</p>
              </div>
            </div>

            <div className="mt-2.5 inline-block rounded-lg border border-[#D4B876] bg-[#FDF8EC] px-4 py-1 text-sm font-bold text-[#0A4343]">
              {mode === 'answer' && canViewAnswerKey
                ? `${paper.title} — ${labels.answerKeySuffix}`
                : paper.title}
            </div>

            {mode === 'answer' && canViewAnswerKey && (
              <p className="mt-1.5 text-[11px] font-bold text-[#B45309]">
                ⚠ {labels.doNotDistribute}
              </p>
            )}
          </div>

          {/* Metadata Grid */}
          <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 border-b border-[#0F5C5C]/40 pb-3 text-xs sm:grid-cols-3 sm:text-[13px]">
            <div>
              <span className="font-bold text-[#0F5C5C]">{labels.class}: </span>
              <span className="font-semibold">{className}</span>
            </div>
            <div>
              <span className="font-bold text-[#0F5C5C]">{labels.subject}: </span>
              <span className="font-semibold">{paper.syllabus.subject}</span>
            </div>
            <div>
              <span className="font-bold text-[#0F5C5C]">{labels.year}: </span>
              <span className="font-semibold">{toLocaleDigits(paper.syllabus.academicYear, paperLang)}</span>
            </div>
            <div>
              <span className="font-bold text-[#0F5C5C]">{labels.time}: </span>
              <span className="font-semibold">{paper.syllabus.duration}</span>
            </div>
            <div className="sm:col-span-2 text-end">
              <span className="font-bold text-[#0F5C5C]">{labels.marks}: </span>
              <span className="rounded bg-[#E6F4F1] px-2 py-0.5 font-bold text-[#0A4343]">
                {toLocaleDigits(paper.syllabus.totalMarks, paperLang)}
              </span>
            </div>
          </div>

          {/* Student Fill-in Row (Only on Student Question Paper) */}
          {mode === 'student' && (
            <div className="mt-2.5 flex flex-wrap gap-4 border-b border-dashed border-[#BFD4CF] pb-2.5 text-xs">
              <div className="flex-1 min-w-[180px]">
                <span className="font-semibold text-[#315050]">{labels.studentName}: </span>
                <span className="inline-block w-40 border-b border-[#6C8989]" />
              </div>
              <div>
                <span className="font-semibold text-[#315050]">{labels.roll}: </span>
                <span className="inline-block w-16 border-b border-[#6C8989]" />
              </div>
            </div>
          )}

          {/* Sections & Questions */}
          <div className="mt-4 space-y-5">
            {groupedSections.map((group) => {
              const secTotal =
                group.secDef && group.secDef.requiredCount && group.secDef.requiredCount < group.items.length
                  ? calculateSectionRequiredMarks(
                      group.items.length,
                      group.secDef.marksPerQuestion,
                      group.secDef.requiredCount,
                    )
                  : group.items.reduce((sum, q) => sum + (Number(q.marks) || 0), 0);

              return (
                <section key={group.sectionName} className="space-y-2.5">
                  <div className="flex items-baseline justify-between gap-2 border-b border-[#0F5C5C] pb-1">
                    <h2 className="text-sm font-bold text-[#0F5C5C] sm:text-[15px]">
                      {group.sectionName}
                      {group.secDef?.optionalRule && (
                        <span className="ms-2 text-xs font-medium text-[#4D6A6A]">
                          ({group.secDef.optionalRule})
                        </span>
                      )}
                    </h2>
                    <span className="shrink-0 text-xs font-bold text-[#8F6D2E]">
                      [{toLocaleDigits(secTotal, paperLang)}]
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {group.items.map((q) => {
                      const qNum = runningQuestionNo++;
                      return (
                        <div key={q.id} className="print-keep-together text-[13.5px] leading-relaxed">
                          <div className="flex items-start justify-between gap-3">
                            <p
                              className="min-w-0 flex-1 whitespace-pre-wrap"
                              style={fontStyleFor(paperLang, q.questionText)}
                              dir={hasArabic(q.questionText) && !isRtl ? 'rtl' : undefined}
                            >
                              <span className="me-1.5 font-bold text-[#0F5C5C]">
                                {toLocaleDigits(qNum, paperLang)}.
                              </span>
                              <span>{q.questionText}</span>
                            </p>
                            <span className="shrink-0 pt-0.5 text-xs font-bold text-[#315050]">
                              ({toLocaleDigits(q.marks, paperLang)})
                            </span>
                          </div>

                          {/* MCQ Options */}
                          {q.type === 'mcq' && q.options && q.options.length > 0 && (
                            <div className="mt-1.5 grid grid-cols-1 gap-x-4 gap-y-1 ps-6 text-[13px] sm:grid-cols-2">
                              {q.options.map((opt, idx) => (
                                <p
                                  key={idx}
                                  style={fontStyleFor(paperLang, opt)}
                                  dir={hasArabic(opt) && !isRtl ? 'rtl' : undefined}
                                >
                                  <span className="me-1 font-semibold text-[#0F5C5C]">
                                    ({optionLetters[idx] || idx + 1})
                                  </span>
                                  <span>{opt}</span>
                                </p>
                              ))}
                            </div>
                          )}

                          {/* Matching Pairs Table */}
                          {q.type === 'matching' && q.matchingPairs && q.matchingPairs.length > 0 && (
                            <div className="mt-1.5 ps-6">
                              <table className="w-full max-w-md border-collapse border border-[#BFD4CF] text-xs sm:text-[13px]">
                                <tbody>
                                  {q.matchingPairs.map((pair, pIdx) => (
                                    <tr key={pIdx}>
                                      <td className="w-1/2 border border-[#BFD4CF] px-2.5 py-1">
                                        {toLocaleDigits(pIdx + 1, paperLang)}. {pair.left}
                                      </td>
                                      <td className="w-1/2 border border-[#BFD4CF] px-2.5 py-1">
                                        {pair.right}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}

                          {/* Teacher Answer Key ONLY — strictly hidden on Student Paper */}
                          {mode === 'answer' && canViewAnswerKey && q.answer && (
                            <div className="mt-1.5 rounded-lg border border-[#B8D9CE] bg-[#F1F9F6] px-3 py-1.5 text-xs text-[#0A4343]">
                              <span className="font-bold">{labels.answerPrefix} </span>
                              <span
                                className="whitespace-pre-wrap"
                                style={fontStyleFor(paperLang, q.answer)}
                              >
                                {q.answer}
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>

          {/* Teacher Source Reference Log ONLY */}
          {mode === 'answer' && canViewAnswerKey && selectedQuestions.length > 0 && (
            <div className="mt-6 border-t-2 border-dashed border-[#D4B876] pt-3">
              <h3 className="mb-2 text-xs font-bold text-[#8F6D2E]">{labels.sourceLogTitle}</h3>
              <div className="space-y-1 text-[11px] text-[#4D6A6A]">
                {selectedQuestions.map((q, idx) => (
                  <p key={q.id}>
                    <span className="font-bold text-[#0F5C5C]">
                      {toLocaleDigits(idx + 1, paperLang)}.
                    </span>{' '}
                    [{q.sourceRef.chapter || '-'} | Pg {q.sourceRef.pageNo || '-'} |{' '}
                    {q.sourceRef.lesson || '-'}]
                  </p>
                ))}
              </div>
            </div>
          )}

          {/* Institutional Footer */}
          <div className="mt-6 border-t border-[#DCEAE7] pt-2.5 text-center text-[11px] font-semibold text-[#4D6A6A]">
            {mode === 'answer' ? labels.doNotDistribute : labels.footerNote}
          </div>
        </div>
      </div>
    </div>
  );
};
