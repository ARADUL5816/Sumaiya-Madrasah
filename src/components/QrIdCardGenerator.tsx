import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import {
  Search,
  Printer,
  Download,
  Share2,
  RefreshCw,
  ImagePlus,
  Trash2,
  ShieldCheck,
  QrCode,
  Loader2,
  CheckCircle2,
  Eye,
  ScanLine,
  ArrowLeft,
  Check,
  X,
} from 'lucide-react';
import type {
  ClassId,
  Language,
  MadrasahProfile,
  QrShiftConfig,
  ShiftId,
  Student,
  StudentQrToken,
} from '../types';
import { CLASS_IDS, toLocaleDigits, type TranslationDict } from '../i18n';
import type { QrStrings } from '../i18n/qrStrings';
import {
  compressPhotoToDataUrl,
  getActiveTokenForStudent,
  getShiftForClass,
} from '../utils/qrAttendance';
import { sanitizeFilename } from '../utils/printExport';
import {
  ID_CARD_HEIGHT_MM,
  ID_CARD_WIDTH_MM,
  PortraitIdCard,
} from './PortraitIdCard';

interface QrIdCardGeneratorProps {
  lang: Language;
  t: TranslationDict;
  qs: QrStrings;
  profile: MadrasahProfile;
  students: Student[];
  tokens: Record<string, StudentQrToken>;
  shiftConfig: QrShiftConfig;
  canManage: boolean;
  onGenerateMissingTokens: () => void;
  onRevokeReissue: (student: Student) => void;
  onUpdateStudentPhoto: (student: Student, photoDataUrl?: string) => void;
}

const APPROVAL_STORAGE_KEY = 'sumaiya_portrait_card_approved_v2';
const CARDS_PER_A4_PAGE = 9; // 3 cols x 3 rows of exact 54mm x 86mm on A4 (210mm x 297mm)

export const QrIdCardGenerator: React.FC<QrIdCardGeneratorProps> = ({
  lang,
  t,
  qs,
  profile,
  students,
  tokens,
  shiftConfig,
  canManage,
  onGenerateMissingTokens,
  onRevokeReissue,
  onUpdateStudentPhoto,
}) => {
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState<'all' | ClassId>('all');
  const [shiftFilter, setShiftFilter] = useState<'all' | ShiftId>('all');
  const [sortBy, setSortBy] = useState<'classRoll' | 'newest'>('classRoll');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [qrImages, setQrImages] = useState<Record<string, string>>({});
  const [confirmRevokeStudent, setConfirmRevokeStudent] = useState<Student | null>(null);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [pdfProgress, setPdfProgress] = useState<{ current: number; total: number } | null>(null);
  const [singleBusyId, setSingleBusyId] = useState<string | null>(null);
  const [tokenToast, setTokenToast] = useState<string | null>(null);

  // Sample approved by user — all students' portrait ID cards are unlocked (can still switch back to sample preview)
  const [sampleApproved, setSampleApproved] = useState<boolean>(() => {
    try {
      return localStorage.getItem(APPROVAL_STORAGE_KEY) !== 'false';
    } catch {
      return true;
    }
  });
  const [sampleStudentId, setSampleStudentId] = useState<string>(() => students[0]?.id ?? '');
  const [qrVerifyMap, setQrVerifyMap] = useState<Record<string, 'ok' | 'mismatch'>>({});
  const [verifyingQr, setVerifyingQr] = useState(false);

  const exportStageRef = useRef<HTMLDivElement | null>(null);

  const madrasahName =
    lang === 'ar' ? profile.nameAr : lang === 'en' ? profile.nameEn : profile.nameBn;

  // Filtered students sorted by class/roll OR newest admission first
  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students
      .filter((s) => {
        const sh = getShiftForClass(s.classId, shiftConfig);
        if (shiftFilter !== 'all' && sh !== shiftFilter) return false;
        if (classFilter !== 'all' && s.classId !== classFilter) return false;
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) ||
          s.admissionNo.toLowerCase().includes(q) ||
          String(s.roll).includes(q) ||
          s.guardianName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'newest') {
          const dDiff = (b.admissionDate || '').localeCompare(a.admissionDate || '');
          if (dDiff !== 0) return dDiff;
          return (b.admissionNo || '').localeCompare(a.admissionNo || '');
        }
        if (a.classId !== b.classId) {
          return CLASS_IDS.indexOf(a.classId) - CLASS_IDS.indexOf(b.classId);
        }
        return a.roll - b.roll;
      });
  }, [students, search, classFilter, shiftFilter, shiftConfig, sortBy]);

  // Keep selectedIds synced to valid existing students
  const selectedStudents = useMemo(() => {
    if (selectedIds.length === 0) return [];
    const idSet = new Set(selectedIds);
    return filteredStudents.filter((s) => idSet.has(s.id));
  }, [selectedIds, filteredStudents]);

  const exportTargetStudents = useMemo(() => {
    return selectedStudents.length > 0 ? selectedStudents : filteredStudents;
  }, [selectedStudents, filteredStudents]);

  const toggleSelectStudent = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const clearSelection = () => setSelectedIds([]);

  const sampleStudent = useMemo(() => {
    return students.find((s) => s.id === sampleStudentId) ?? students[0] ?? null;
  }, [students, sampleStudentId]);

  const missingTokenCount = useMemo(
    () => students.filter((s) => !getActiveTokenForStudent(s.id, tokens)).length,
    [students, tokens],
  );

  // Target students whose QR data URL we need right now
  // Before approval, ONLY generate for the sample student!
  const activeTargetStudents = useMemo(() => {
    if (!sampleApproved) {
      return sampleStudent ? [sampleStudent] : [];
    }
    return filteredStudents;
  }, [sampleApproved, sampleStudent, filteredStudents]);

  // Generate high-res QR images purely from each student's EXISTING opaque token (never modifies token!)
  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      const next: Record<string, string> = {};
      for (const s of activeTargetStudents) {
        const active = getActiveTokenForStudent(s.id, tokens);
        if (!active) continue;
        if (qrImages[active.token]) continue;
        try {
          next[active.token] = await QRCode.toDataURL(active.token, {
            errorCorrectionLevel: 'M',
            margin: 2, // generous quiet zone baked into QR PNG
            width: 360,
            color: { dark: '#073A2D', light: '#FFFFFF' },
          });
        } catch {
          // Skip invalid
        }
      }
      if (!cancelled && Object.keys(next).length > 0) {
        setQrImages((prev) => ({ ...prev, ...next }));
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTargetStudents, tokens]);

  const setApprovalState = (approved: boolean) => {
    setSampleApproved(approved);
    try {
      localStorage.setItem(APPROVAL_STORAGE_KEY, approved ? 'true' : 'false');
    } catch {
      // Ignore storage failure
    }
  };

  // Self-verify generated QR image by decoding it with jsQR and matching against stored token
  const verifyQrDataUrl = async (expectedToken: string, dataUrl: string): Promise<'ok' | 'mismatch'> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve('mismatch');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
        const raw = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(raw.data, canvas.width, canvas.height);
        resolve(decoded?.data === expectedToken ? 'ok' : 'mismatch');
      };
      img.onerror = () => resolve('mismatch');
      img.src = dataUrl;
    });
  };

  const handleVerifyVisibleQrs = async () => {
    setVerifyingQr(true);
    try {
      const results: Record<string, 'ok' | 'mismatch'> = {};
      for (const s of activeTargetStudents) {
        const tok = getActiveTokenForStudent(s.id, tokens);
        if (!tok) continue;
        const dataUrl = qrImages[tok.token];
        if (!dataUrl) continue;
        results[tok.token] = await verifyQrDataUrl(tok.token, dataUrl);
      }
      setQrVerifyMap((prev) => ({ ...prev, ...results }));
      const total = Object.keys(results).length;
      const okCount = Object.values(results).filter((v) => v === 'ok').length;
      setTokenToast(
        lang === 'en'
          ? `QR verified: ${okCount}/${total} scannable`
          : lang === 'ar'
            ? `تم التحقق من QR: ${toLocaleDigits(okCount, lang)}/${toLocaleDigits(total, lang)}`
            : `QR যাচাই সম্পন্ন: ${toLocaleDigits(okCount, lang)}/${toLocaleDigits(total, lang)} টি কার্ড স্ক্যানযোগ্য`,
      );
      window.setTimeout(() => setTokenToast(null), 4000);
    } finally {
      setVerifyingQr(false);
    }
  };

  const handlePhotoUpload = async (student: Student, file: File | undefined) => {
    if (!file || !canManage) return;
    try {
      const dataUrl = await compressPhotoToDataUrl(file, 320, 0.84);
      onUpdateStudentPhoto(student, dataUrl);
    } catch {
      // Ignore invalid image safely
    }
  };

  // Build exact 54mm x 86mm high-res A4 PDF (3x3 = 9 portrait cards per A4 page with cut marks)
  const buildPortraitCardsPdfBlob = async (targetList: Student[]) => {
    const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
      import('html2canvas-pro'),
      import('jspdf'),
    ]);

    if ('fonts' in document && document.fonts?.load) {
      await Promise.race([
        Promise.allSettled([
          document.fonts.load('400 14px "Adorsho Lipi"'),
          document.fonts.load('400 10px "Adorsho Lipi"'),
          document.fonts.load('600 9px "Montserrat"'),
          document.fonts.load('700 9px "Montserrat"'),
          document.fonts.ready,
        ]),
        new Promise((r) => window.setTimeout(r, 3000)),
      ]);
    }

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    // Exact A4 geometry for 54mm x 86mm Portrait cards
    // Width: 3 * 54 + 2 * 8 = 178mm -> left/right margin = (210 - 178) / 2 = 16mm
    // Height: 3 * 86 + 2 * 8 = 274mm -> top/bottom margin = (297 - 274) / 2 = 11.5mm
    const cols = 3;
    const gapMm = 8;
    const startX = (210 - (cols * ID_CARD_WIDTH_MM + (cols - 1) * gapMm)) / 2;
    const startY = (297 - (3 * ID_CARD_HEIGHT_MM + 2 * gapMm)) / 2;

    const stage = exportStageRef.current;
    if (!stage) throw new Error('Render stage missing');

    const cardEls = Array.from(stage.querySelectorAll<HTMLElement>('[data-portrait-card-id]'));
    const cardMap = new Map<string, HTMLElement>();
    cardEls.forEach((el) => {
      const id = el.getAttribute('data-portrait-card-id');
      if (id) cardMap.set(id, el);
    });

    const renderedCards: Array<{ studentId: string; img: string }> = [];
    for (let i = 0; i < targetList.length; i += 1) {
      const st = targetList[i];
      setPdfProgress({ current: i + 1, total: targetList.length });
      const el = cardMap.get(st.id);
      if (!el) continue;
      const canvas = await html2canvas(el, {
        scale: 3.5, // ~340+ DPI high-resolution sharp print output
        backgroundColor: '#FFFFFF',
        useCORS: true,
        allowTaint: false,
        logging: false,
      });
      renderedCards.push({ studentId: st.id, img: canvas.toDataURL('image/png') });
    }
    setPdfProgress(null);

    renderedCards.forEach((item, idx) => {
      const pageIndex = Math.floor(idx / CARDS_PER_A4_PAGE);
      const posInPage = idx % CARDS_PER_A4_PAGE;
      if (posInPage === 0 && pageIndex > 0) {
        pdf.addPage('a4', 'portrait');
      }
      const col = posInPage % cols;
      const row = Math.floor(posInPage / cols);
      const x = startX + col * (ID_CARD_WIDTH_MM + gapMm);
      const y = startY + row * (ID_CARD_HEIGHT_MM + gapMm);

      // Draw crisp printer cut marks outside each card boundary (exact 54mm x 86mm)
      pdf.setDrawColor(140, 140, 140);
      pdf.setLineWidth(0.18);
      const m = 3; // mark length mm
      const o = 1.2; // offset outside edge mm
      // Top-left
      pdf.line(x - o - m, y, x - o, y);
      pdf.line(x, y - o - m, x, y - o);
      // Top-right
      pdf.line(x + ID_CARD_WIDTH_MM + o, y, x + ID_CARD_WIDTH_MM + o + m, y);
      pdf.line(x + ID_CARD_WIDTH_MM, y - o - m, x + ID_CARD_WIDTH_MM, y - o);
      // Bottom-left
      pdf.line(x - o - m, y + ID_CARD_HEIGHT_MM, x - o, y + ID_CARD_HEIGHT_MM);
      pdf.line(x, y + ID_CARD_HEIGHT_MM + o, x, y + ID_CARD_HEIGHT_MM + o + m);
      // Bottom-right
      pdf.line(x + ID_CARD_WIDTH_MM + o, y + ID_CARD_HEIGHT_MM, x + ID_CARD_WIDTH_MM + o + m, y + ID_CARD_HEIGHT_MM);
      pdf.line(x + ID_CARD_WIDTH_MM, y + ID_CARD_HEIGHT_MM + o, x + ID_CARD_WIDTH_MM, y + ID_CARD_HEIGHT_MM + o + m);

      // Exact physical dimensions: 54.0mm x 86.0mm at 100% scale!
      pdf.addImage(item.img, 'PNG', x, y, ID_CARD_WIDTH_MM, ID_CARD_HEIGHT_MM);
    });

    // Footer print scale instruction outside card area (bottom margin)
    const totalPages = pdf.getNumberOfPages();
    for (let p = 1; p <= totalPages; p += 1) {
      pdf.setPage(p);
      pdf.setFontSize(7);
      pdf.setTextColor(90, 110, 104);
      pdf.text(
        `Card Size: 54mm x 86mm (Portrait) | Print at Actual Size / 100% Scale | Page ${p}/${totalPages}`,
        105,
        292.5,
        { align: 'center' },
      );
    }

    return pdf;
  };

  const getExportFilename = (targetList: Student[], singleOnly: boolean) => {
    if (singleOnly && sampleStudent) {
      return `sample-id-card-54x86-${sampleStudent.admissionNo || 'preview'}`;
    }
    if (targetList.length === 1) {
      return `id-card-54x86-${targetList[0].admissionNo || targetList[0].id}`;
    }
    if (selectedStudents.length > 0 && targetList.length === selectedStudents.length) {
      return `selected-${targetList.length}-id-cards-54x86`;
    }
    return `portrait-id-cards-a4-54x86-${shiftConfig.academicYear}`;
  };

  const handleDownloadPdf = async (singleOnly = false, customList?: Student[]) => {
    const targetList =
      customList && customList.length > 0
        ? customList
        : singleOnly && sampleStudent
          ? [sampleStudent]
          : exportTargetStudents;
    if (targetList.length === 0) return;
    setGeneratingPdf(true);
    if (customList && customList.length === 1) {
      setSingleBusyId(customList[0].id);
    }
    try {
      const pdf = await buildPortraitCardsPdfBlob(targetList);
      const fname = getExportFilename(targetList, singleOnly);
      pdf.save(`${sanitizeFilename(fname)}.pdf`);
    } finally {
      setPdfProgress(null);
      setSingleBusyId(null);
      setGeneratingPdf(false);
    }
  };

  const handleSharePdf = async (singleOnly = false, customList?: Student[]) => {
    const targetList =
      customList && customList.length > 0
        ? customList
        : singleOnly && sampleStudent
          ? [sampleStudent]
          : exportTargetStudents;
    if (targetList.length === 0) return;
    setGeneratingPdf(true);
    try {
      const pdf = await buildPortraitCardsPdfBlob(targetList);
      const fname = `${sanitizeFilename(getExportFilename(targetList, singleOnly))}.pdf`;
      const blob = pdf.output('blob');
      const file = new File([blob], fname, { type: 'application/pdf' });
      if (typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          title: `${madrasahName} - ${qs.idCardTitle}`,
          text: 'Portrait Student ID Card (54mm × 86mm, Print at 100% Scale)',
          files: [file],
        });
      } else {
        pdf.save(fname);
      }
    } catch {
      // User cancelled share dialog or share unsupported
    } finally {
      setPdfProgress(null);
      setGeneratingPdf(false);
    }
  };

  const handlePrintDirect = async (singleOnly = false, customList?: Student[]) => {
    const targetList =
      customList && customList.length > 0
        ? customList
        : singleOnly && sampleStudent
          ? [sampleStudent]
          : exportTargetStudents;
    if (targetList.length === 0) return;
    setGeneratingPdf(true);
    try {
      const pdf = await buildPortraitCardsPdfBlob(targetList);
      const blobUrl = pdf.output('bloburl');
      // Open PDF blob via anchor so Android/Desktop prints exact 54x86mm at 100% scale
      const a = document.createElement('a');
      a.href = String(blobUrl);
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } finally {
      setPdfProgress(null);
      setGeneratingPdf(false);
    }
  };

  const localizedUi =
    lang === 'ar'
      ? {
          sampleBannerTitle: 'معاينة نموذج البطاقة العمودية (54×86 مم)',
          sampleBannerBody: 'راجع التصميم والخطوط والشعار ورمز QR أولاً. بعد الموافقة سيتم عرض بطاقات جميع الطلاب.',
          approveBtn: 'اعتماد النموذج وعرض بطاقات الجميع',
          backToSample: 'العودة لمعاينة النموذج',
          verifyQrBtn: 'اختبار مسح QR',
          sharePdf: 'مشاركة PDF',
          print100: 'طباعة 100%',
          samplePdf: 'تنزيل نموذج PDF',
          chooseSampleStudent: 'اختر طالباً للمعاينة',
          scaleNote: 'A4 = 9 بطاقات عمودية (54×86 مم) · اطبع بمقياس 100% (Actual Size)',
          sortClassRoll: 'الصف والرقم',
          sortNewest: 'الأحدث تسجيلاً أولاً',
          selectLabel: 'تحديد',
          selectedLabel: 'محدد',
          clearSelection: 'إلغاء التحديد',
          singlePdf: 'PDF',
          downloadSelected: 'تنزيل المحدد',
        }
      : lang === 'en'
        ? {
            sampleBannerTitle: 'Portrait ID Card Sample Preview (54×86 mm)',
            sampleBannerBody: 'Review the Vertical Dark Green / Light Golden design, logo, fonts, and QR code first. All student cards open after approval.',
            approveBtn: 'Approve Design & Show All Cards',
            backToSample: 'Back to Sample Preview',
            verifyQrBtn: 'Test QR Scan',
            sharePdf: 'Share PDF',
            print100: 'Print 100%',
            samplePdf: 'Sample PDF',
            chooseSampleStudent: 'Choose student to preview',
            scaleNote: 'A4 = 9 Portrait cards (54×86 mm) · Print at Actual Size / 100% Scale',
            sortClassRoll: 'Class & Roll',
            sortNewest: 'Newest Admitted First',
            selectLabel: 'Select',
            selectedLabel: 'Selected',
            clearSelection: 'Clear',
            singlePdf: 'PDF',
            downloadSelected: 'Download Selected',
          }
        : {
            sampleBannerTitle: 'নমুনা লম্বালম্বি (Portrait) আইডি কার্ড প্রিভিউ (54×86 mm)',
            sampleBannerBody: 'আগে ডিজাইন, লোগো, ফন্ট, রঙ ও QR কোড যাচাই করুন। অনুমোদন করার পরই সকল শিক্ষার্থীর আলাদা কার্ড ও A4 প্রিন্ট শিট তৈরি হবে।',
            approveBtn: 'নমুনা অনুমোদন করুন ও সবার কার্ড তৈরি করুন',
            backToSample: 'নমুনা প্রিভিউতে ফিরুন',
            verifyQrBtn: 'QR স্ক্যান যাচাই',
            sharePdf: 'PDF শেয়ার',
            print100: 'প্রিন্ট (100%)',
            samplePdf: 'নমুনা PDF',
            chooseSampleStudent: 'নমুনার জন্য শিক্ষার্থী নির্বাচন',
            scaleNote: 'প্রতি A4 পৃষ্ঠায় ৯টি কার্ড (54×86 mm) · প্রিন্টের সময় Actual Size / 100% Scale রাখুন',
            sortClassRoll: 'শ্রেণি ও রোল',
            sortNewest: 'নতুন ভর্তি আগে',
            selectLabel: 'বাছাই',
            selectedLabel: 'নির্বাচিত',
            clearSelection: 'বাছাই বাদ',
            singlePdf: 'PDF',
            downloadSelected: 'বাছাই করা PDF',
          };

  const renderExportStage = (list: Student[]) => (
    <div
      style={{
        position: 'fixed',
        left: '-10000px',
        top: 0,
        pointerEvents: 'none',
        zIndex: -1,
      }}
      aria-hidden="true"
    >
      <div ref={exportStageRef} style={{ display: 'flex', flexDirection: 'column', gap: '20px', backgroundColor: '#FFFFFF' }}>
        {list.map((st) => {
          const activeTok = getActiveTokenForStudent(st.id, tokens);
          return (
            <div key={st.id} data-portrait-card-id={st.id} style={{ display: 'inline-block', backgroundColor: '#FFFFFF' }}>
              <PortraitIdCard
                student={st}
                profile={profile}
                qrDataUrl={activeTok ? qrImages[activeTok.token] : undefined}
                lang={lang}
                t={t}
                academicYear={shiftConfig.academicYear}
                scale={1}
              />
            </div>
          );
        })}
      </div>
    </div>
  );

  // =========================================================================
  // STEP 1: SAMPLE PREVIEW FIRST (DO NOT SHOW ALL STUDENTS UNTIL APPROVED)
  // =========================================================================
  if (!sampleApproved) {
    const sampleToken = sampleStudent ? getActiveTokenForStudent(sampleStudent.id, tokens) : null;
    const sampleQrUrl = sampleToken ? qrImages[sampleToken.token] : undefined;
    const sampleVerify = sampleToken ? qrVerifyMap[sampleToken.token] : undefined;

    return (
      <div className="space-y-4">
        {/* Sample Approval Notice Banner */}
        <div className="surface-card space-y-2.5 border-[#0B4F3E]/30 bg-[#F2F8F6] p-4">
          <div className="flex items-start gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0B4F3E] text-white">
              <Eye className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[#073A2D] sm:text-base">
                {localizedUi.sampleBannerTitle}
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-[#315050]">
                {localizedUi.sampleBannerBody}
              </p>
            </div>
          </div>

          {canManage && missingTokenCount > 0 && (
            <button
              type="button"
              onClick={() => {
                onGenerateMissingTokens();
                setTokenToast(`${toLocaleDigits(missingTokenCount, lang)} ${qs.tokensGeneratedMsg}`);
                window.setTimeout(() => setTokenToast(null), 3000);
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#C8A45D] px-3.5 text-xs font-bold text-white"
            >
              <QrCode className="h-4 w-4" />
              <span>
                {qs.generateMissingTokens} ({toLocaleDigits(missingTokenCount, lang)})
              </span>
            </button>
          )}
        </div>

        {tokenToast && (
          <div className="rounded-xl bg-[#E6F4F1] px-3.5 py-2 text-xs font-semibold text-[#0B4F3E]">
            {tokenToast}
          </div>
        )}

        {/* Choose Sample Student + Quick Photo / QR Self-Test */}
        {sampleStudent && (
          <div className="surface-card space-y-4 p-4">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#315050]">
                  {localizedUi.chooseSampleStudent}
                </label>
                <select
                  value={sampleStudent.id}
                  onChange={(e) => setSampleStudentId(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[#CEE0DC] bg-[#F7FBFA] px-3 text-xs font-semibold text-[#102A2A]"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} — {t.classes[s.classId]} ({qs.rollLabel} {toLocaleDigits(s.roll, lang)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-wrap items-end gap-2">
                {canManage && (
                  <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#EBF5F2] px-3.5 text-xs font-bold text-[#0B4F3E] hover:bg-[#D7EBE5]">
                    <ImagePlus className="h-4 w-4" />
                    <span>{qs.uploadPhoto}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => void handlePhotoUpload(sampleStudent, e.target.files?.[0])}
                    />
                  </label>
                )}
                <button
                  type="button"
                  disabled={!sampleQrUrl || verifyingQr}
                  onClick={() => void handleVerifyVisibleQrs()}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#0B4F3E]/30 bg-white px-3.5 text-xs font-bold text-[#0B4F3E] hover:bg-[#EBF5F2] disabled:opacity-50"
                >
                  {verifyingQr ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanLine className="h-4 w-4" />}
                  <span>{localizedUi.verifyQrBtn}</span>
                </button>
              </div>
            </div>

            {/* Large Centered Live Portrait Card Sample Preview (true 54:86 ratio!) */}
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#B7D4CA] bg-[#F4F8F7] px-4 py-6">
              <div className="shadow-[0_12px_32px_rgba(7,58,45,0.18)] rounded-[18px]">
                <PortraitIdCard
                  student={sampleStudent}
                  profile={profile}
                  qrDataUrl={sampleQrUrl}
                  lang={lang}
                  t={t}
                  academicYear={shiftConfig.academicYear}
                  scale={1.15}
                />
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-[11px] font-semibold text-[#315050]">
                <span className="rounded-lg bg-white px-2.5 py-1 border border-[#DCEAE7]">
                  54mm × 86mm (Portrait · 54:86)
                </span>
                {sampleToken && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#E6F4F1] px-2.5 py-1 text-[#0B4F3E]">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Token v{toLocaleDigits(sampleToken.version, lang)} ({sampleToken.token.slice(0, 10)}…)
                  </span>
                )}
                {sampleVerify === 'ok' && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1 text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    QR Scannable ✓
                  </span>
                )}
                {sampleVerify === 'mismatch' && (
                  <span className="rounded-lg bg-red-100 px-2.5 py-1 text-red-800">
                    QR Check Failed
                  </span>
                )}
              </div>
            </div>

            {/* Action Buttons: Download Sample PDF + Share + Approve All */}
            <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={generatingPdf}
                  onClick={() => void handleDownloadPdf(true)}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#CEE0DC] bg-white px-3.5 text-xs font-bold text-[#0B4F3E] hover:bg-[#EBF5F2] disabled:opacity-50"
                >
                  {generatingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                  <span>{localizedUi.samplePdf}</span>
                </button>
                <button
                  type="button"
                  disabled={generatingPdf}
                  onClick={() => void handleSharePdf(true)}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#CEE0DC] bg-white px-3.5 text-xs font-bold text-[#0B4F3E] hover:bg-[#EBF5F2] disabled:opacity-50"
                >
                  <Share2 className="h-4 w-4" />
                  <span>{localizedUi.sharePdf}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setApprovalState(true)}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#0B4F3E] px-5 text-sm font-bold text-white shadow-sm hover:bg-[#073A2D]"
              >
                <CheckCircle2 className="h-4.5 w-4.5 text-[#D4B26A]" />
                <span>{localizedUi.approveBtn}</span>
              </button>
            </div>
          </div>
        )}

        {sampleStudent && renderExportStage([sampleStudent])}
      </div>
    );
  }

  // =========================================================================
  // STEP 2: APPROVED — ALL STUDENTS INDIVIDUAL 54×86mm PORTRAIT CARDS + A4 PDF
  // =========================================================================
  return (
    <div className="space-y-4">
      {/* Controls Bar */}
      <div className="surface-card space-y-3 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setApprovalState(false)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#CEE0DC] bg-white px-3 text-xs font-bold text-[#315050] hover:bg-[#EBF5F2]"
            >
              <ArrowLeft className={`h-3.5 w-3.5 ${lang === 'ar' ? 'rotate-180' : ''}`} />
              <span>{localizedUi.backToSample}</span>
            </button>

            <button
              type="button"
              disabled={filteredStudents.length === 0 || verifyingQr}
              onClick={() => void handleVerifyVisibleQrs()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#EBF5F2] px-3 text-xs font-bold text-[#0B4F3E] hover:bg-[#D7EBE5] disabled:opacity-50"
            >
              {verifyingQr ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ScanLine className="h-3.5 w-3.5" />}
              <span>{localizedUi.verifyQrBtn}</span>
            </button>

            {canManage && missingTokenCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  onGenerateMissingTokens();
                  setTokenToast(`${toLocaleDigits(missingTokenCount, lang)} ${qs.tokensGeneratedMsg}`);
                  window.setTimeout(() => setTokenToast(null), 3000);
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#C8A45D] px-3 text-xs font-bold text-white"
              >
                <QrCode className="h-4 w-4" />
                <span>
                  {qs.generateMissingTokens} ({toLocaleDigits(missingTokenCount, lang)})
                </span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={exportTargetStudents.length === 0 || generatingPdf}
              onClick={() => void handlePrintDirect(false)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#CEE0DC] bg-white px-3 text-xs font-bold text-[#0B4F3E] hover:bg-[#EBF5F2] disabled:opacity-50"
            >
              <Printer className="h-4 w-4" />
              <span>{localizedUi.print100}</span>
            </button>
            <button
              type="button"
              disabled={exportTargetStudents.length === 0 || generatingPdf}
              onClick={() => void handleSharePdf(false)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#CEE0DC] bg-white px-3 text-xs font-bold text-[#0B4F3E] hover:bg-[#EBF5F2] disabled:opacity-50"
            >
              <Share2 className="h-4 w-4" />
              <span>{localizedUi.sharePdf}</span>
            </button>
            <button
              type="button"
              disabled={exportTargetStudents.length === 0 || generatingPdf}
              onClick={() => void handleDownloadPdf(false)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#0B4F3E] px-4 text-xs font-bold text-white hover:bg-[#073A2D] disabled:opacity-50"
            >
              {generatingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              <span>
                {generatingPdf && pdfProgress
                  ? `${qs.generatingPdf} (${toLocaleDigits(pdfProgress.current, lang)}/${toLocaleDigits(pdfProgress.total, lang)})`
                  : generatingPdf
                    ? qs.generatingPdf
                    : selectedStudents.length > 0
                      ? `${localizedUi.downloadSelected} (${toLocaleDigits(selectedStudents.length, lang)})`
                      : qs.downloadCardsPdf}
              </span>
            </button>
          </div>
        </div>

        {/* Selected cards indicator when user picks 1, 2 or specific students */}
        {selectedStudents.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#0B4F3E]/25 bg-[#EBF5F2] px-3 py-2 text-xs">
            <span className="font-bold text-[#073A2D]">
              {lang === 'en'
                ? `${selectedStudents.length} card(s) selected — Print/Share/PDF exports only selected cards`
                : lang === 'ar'
                  ? `تم تحديد ${toLocaleDigits(selectedStudents.length, lang)} بطاقة — سيتم تصدير المحددة فقط`
                  : `নির্বাচিত: ${toLocaleDigits(selectedStudents.length, lang)}টি কার্ড — এখন শুধু বাছাই করা কার্ডগুলোই ডাউনলোড/প্রিন্ট হবে`}
            </span>
            <button
              type="button"
              onClick={clearSelection}
              className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[#315050] border border-[#CEE0DC] hover:bg-[#F7FBFA]"
            >
              <X className="h-3.5 w-3.5" />
              <span>{localizedUi.clearSelection}</span>
            </button>
          </div>
        )}

        {tokenToast && (
          <div className="rounded-xl bg-[#E6F4F1] px-3 py-2 text-xs font-semibold text-[#0B4F3E]">
            {tokenToast}
          </div>
        )}

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-[#648282]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={qs.searchStudentPlaceholder}
              className="min-h-[42px] w-full rounded-xl border border-[#DCEAE7] bg-[#F7FBFA] ps-9 pe-3 text-xs text-[#102A2A] focus:border-[#0B4F3E] focus:bg-white focus:outline-none"
            />
          </div>
          <select
            value={shiftFilter}
            onChange={(e) => setShiftFilter(e.target.value as 'all' | ShiftId)}
            className="min-h-[42px] rounded-xl border border-[#DCEAE7] bg-[#F7FBFA] px-3 text-xs font-semibold text-[#102A2A]"
          >
            <option value="all">{qs.allShifts}</option>
            <option value="shift1">{qs.shift1}</option>
            <option value="shift2">{qs.shift2}</option>
          </select>
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value as 'all' | ClassId)}
            className="min-h-[42px] rounded-xl border border-[#DCEAE7] bg-[#F7FBFA] px-3 text-xs font-semibold text-[#102A2A]"
          >
            <option value="all">{t.allClasses}</option>
            {CLASS_IDS.map((cid) => (
              <option key={cid} value={cid}>
                {t.classes[cid]}
              </option>
            ))}
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'classRoll' | 'newest')}
            className="min-h-[42px] rounded-xl border border-[#DCEAE7] bg-[#F7FBFA] px-3 text-xs font-semibold text-[#0B4F3E]"
          >
            <option value="classRoll">{localizedUi.sortClassRoll}</option>
            <option value="newest">{localizedUi.sortNewest}</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-[#4D6A6A]">
          <p>
            {lang === 'en'
              ? 'Tip: Tick 1–2 cards or tap a card’s PDF button for newly admitted students.'
              : lang === 'ar'
                ? 'ملاحظة: حدد بطاقة أو اثنتين أو اضغط PDF لكل طالب جديد.'
                : 'টিপস: নতুন ১–২ জন শিক্ষার্থীর কার্ড লাগলে কার্ডে বাছাই টিক দিন অথবা উপরের PDF বাটনে চাপুন।'}
          </p>
          {exportTargetStudents.length > 0 && (
            <span className="rounded-lg bg-[#E6F4F1] px-2.5 py-1 font-bold text-[#0B4F3E]">
              {lang === 'en'
                ? `${exportTargetStudents.length} cards · ${Math.ceil(exportTargetStudents.length / CARDS_PER_A4_PAGE)} A4 page(s)`
                : lang === 'ar'
                  ? `${toLocaleDigits(exportTargetStudents.length, lang)} بطاقة · ${toLocaleDigits(Math.ceil(exportTargetStudents.length / CARDS_PER_A4_PAGE), lang)} صفحة A4`
                  : `মোট ${toLocaleDigits(exportTargetStudents.length, lang)}টি কার্ড · ${toLocaleDigits(Math.ceil(exportTargetStudents.length / CARDS_PER_A4_PAGE), lang)}টি A4 পৃষ্ঠা`}
            </span>
          )}
        </div>
      </div>

      {/* Responsive Grid of Individual Portrait ID Cards */}
      {filteredStudents.length === 0 ? (
        <div className="surface-card px-6 py-10 text-center text-sm text-[#4D6A6A]">
          {t.students.emptyTitle}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredStudents.map((student) => {
            const activeToken = getActiveTokenForStudent(student.id, tokens);
            const qrDataUrl = activeToken ? qrImages[activeToken.token] : undefined;
            const verifyStatus = activeToken ? qrVerifyMap[activeToken.token] : undefined;
            const isSelected = selectedIds.includes(student.id);
            const isBusySingle = singleBusyId === student.id;

            return (
              <div
                key={student.id}
                className={`surface-card flex flex-col items-center gap-3 p-3.5 transition-colors ${
                  isSelected ? 'ring-2 ring-[#0B4F3E] bg-[#F2F8F6]' : ''
                }`}
              >
                {/* Top Quick-Select Toggle + Single Card PDF Action */}
                <div className="flex w-full items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => toggleSelectStudent(student.id)}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-bold transition-colors ${
                      isSelected
                        ? 'bg-[#0B4F3E] text-white'
                        : 'border border-[#CEE0DC] bg-white text-[#315050] hover:bg-[#EBF5F2]'
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded border ${
                        isSelected ? 'border-white bg-white text-[#0B4F3E]' : 'border-[#9ABAB1] bg-white'
                      }`}
                    >
                      {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                    </span>
                    <span>{isSelected ? localizedUi.selectedLabel : localizedUi.selectLabel}</span>
                  </button>

                  <button
                    type="button"
                    disabled={generatingPdf}
                    onClick={() => void handleDownloadPdf(false, [student])}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#E6F4F1] px-2.5 text-[11px] font-bold text-[#0B4F3E] hover:bg-[#D2EAE3] disabled:opacity-50"
                    title={lang === 'bn' ? 'শুধু এই ১টি কার্ডের PDF ডাউনলোড করুন' : 'Download only this 1 card PDF'}
                  >
                    {isBusySingle ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                    <span>{localizedUi.singlePdf}</span>
                  </button>
                </div>

                <div className="rounded-[15px] shadow-[0_6px_18px_rgba(7,58,45,0.12)]">
                  <PortraitIdCard
                    student={student}
                    profile={profile}
                    qrDataUrl={qrDataUrl}
                    lang={lang}
                    t={t}
                    academicYear={shiftConfig.academicYear}
                    scale={0.96}
                  />
                </div>

                {/* Action Controls per card */}
                <div className="flex w-full flex-wrap items-center justify-between gap-1.5 border-t border-[#EEF5F3] pt-2.5">
                  {canManage && (
                    <div className="flex items-center gap-1.5">
                      <label className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg bg-[#EBF5F2] px-2.5 text-[11px] font-semibold text-[#0B4F3E] hover:bg-[#D8ECE6]">
                        <ImagePlus className="h-3.5 w-3.5" />
                        <span>{qs.uploadPhoto}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => void handlePhotoUpload(student, e.target.files?.[0])}
                        />
                      </label>
                      {student.photoDataUrl && (
                        <button
                          type="button"
                          onClick={() => onUpdateStudentPhoto(student, undefined)}
                          className="inline-flex min-h-[34px] items-center rounded-lg bg-red-50 px-2 text-red-600"
                          title={qs.removePhoto}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  )}

                  {canManage && (
                    <button
                      type="button"
                      onClick={() => setConfirmRevokeStudent(student)}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 text-[11px] font-bold text-amber-800 hover:bg-amber-100"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>{activeToken ? qs.revokeReissue : qs.generateMissingTokens}</span>
                    </button>
                  )}
                </div>

                {activeToken && (
                  <div className="flex w-full items-center justify-between text-[10px] text-[#4D6A6A]">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#0B4F3E]">
                      <ShieldCheck className="h-3 w-3" />
                      v{toLocaleDigits(activeToken.version, lang)}
                      {verifyStatus === 'ok' && <span className="text-emerald-700">· QR ✓</span>}
                      {verifyStatus === 'mismatch' && <span className="text-red-600">· Err</span>}
                    </span>
                    <span dir="ltr" className="font-mono text-[9px] text-[#6A8888]">
                      {activeToken.token.slice(0, 10)}…
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Offscreen Unscaled Render Stage for Crisp 3.5x High-Res PDF Export (Exact 54mm x 86mm) */}
      {renderExportStage(filteredStudents)}

      {/* Revoke / Re-issue Confirmation Modal */}
      {confirmRevokeStudent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setConfirmRevokeStudent(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-[#102A2A]">{qs.revokeConfirmTitle}</h3>
            <p className="text-xs font-semibold text-[#0B4F3E]">{confirmRevokeStudent.name}</p>
            <p className="text-xs leading-relaxed text-[#4D6A6A]">{qs.revokeConfirmBody}</p>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmRevokeStudent(null)}
                className="min-h-[42px] flex-1 rounded-xl bg-[#EBF5F2] text-xs font-bold text-[#102A2A]"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  onRevokeReissue(confirmRevokeStudent);
                  setConfirmRevokeStudent(null);
                }}
                className="min-h-[42px] flex-1 rounded-xl bg-[#B45309] text-xs font-bold text-white hover:bg-[#92400E]"
              >
                {qs.revokeReissue}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
