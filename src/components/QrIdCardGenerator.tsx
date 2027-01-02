import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Search,
  Printer,
  Download,
  RefreshCw,
  ImagePlus,
  Trash2,
  ShieldCheck,
  QrCode,
  Loader2,
  User,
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
import { openStandalonePrintTab, sanitizeFilename } from '../utils/printExport';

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

const CARDS_PER_PAGE = 8; // 2 columns x 4 rows cleanly on A4 portrait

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
  const [qrImages, setQrImages] = useState<Record<string, string>>({});
  const [confirmRevokeStudent, setConfirmRevokeStudent] = useState<Student | null>(null);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [tokenToast, setTokenToast] = useState<string | null>(null);

  const printSheetRef = useRef<HTMLDivElement | null>(null);

  const madrasahName =
    lang === 'ar' ? profile.nameAr : lang === 'en' ? profile.nameEn : profile.nameBn;

  // Filtered students sorted by class then roll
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
        if (a.classId !== b.classId) {
          return CLASS_IDS.indexOf(a.classId) - CLASS_IDS.indexOf(b.classId);
        }
        return a.roll - b.roll;
      });
  }, [students, search, classFilter, shiftFilter, shiftConfig]);

  const missingTokenCount = useMemo(
    () => students.filter((s) => !getActiveTokenForStudent(s.id, tokens)).length,
    [students, tokens],
  );

  // Auto-generate QR data URLs purely from the opaque token string (ZERO PII!)
  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      const next: Record<string, string> = {};
      for (const s of filteredStudents) {
        const active = getActiveTokenForStudent(s.id, tokens);
        if (!active) continue;
        if (qrImages[active.token]) {
          next[active.token] = qrImages[active.token];
          continue;
        }
        try {
          // Only the opaque token is encoded inside the QR code
          next[active.token] = await QRCode.toDataURL(active.token, {
            errorCorrectionLevel: 'M',
            margin: 1,
            width: 240,
            color: { dark: '#0A4343', light: '#FFFFFF' },
          });
        } catch {
          // Skip broken generation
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
  }, [filteredStudents, tokens]);

  // Chunk into A4 pages of 8 cards each so PDF export never slices cards mid-way
  const pages = useMemo(() => {
    const out: Student[][] = [];
    for (let i = 0; i < filteredStudents.length; i += CARDS_PER_PAGE) {
      out.push(filteredStudents.slice(i, i + CARDS_PER_PAGE));
    }
    return out;
  }, [filteredStudents]);

  const handlePhotoUpload = async (student: Student, file: File | undefined) => {
    if (!file || !canManage) return;
    try {
      const dataUrl = await compressPhotoToDataUrl(file, 240, 0.78);
      onUpdateStudentPhoto(student, dataUrl);
    } catch {
      // Ignore invalid image safely
    }
  };

  const handlePrintA4 = async () => {
    if (!printSheetRef.current) return;
    await openStandalonePrintTab(printSheetRef.current, {
      title: `${madrasahName} - ${qs.idCardTitle}`,
      filename: `id-cards-${shiftConfig.academicYear}`,
      lang,
      paperSize: 'a4',
      madrasahHeader: madrasahName,
    });
  };

  const handleDownloadPdf = async () => {
    if (!printSheetRef.current || pages.length === 0) return;
    setGeneratingPdf(true);
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import('html2canvas-pro'),
        import('jspdf'),
      ]);
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
      const pageEls = Array.from(
        printSheetRef.current.querySelectorAll<HTMLElement>('[data-id-card-page="true"]'),
      );

      for (let i = 0; i < pageEls.length; i += 1) {
        const el = pageEls[i];
        const canvas = await html2canvas(el, {
          scale: 2,
          backgroundColor: '#ffffff',
          useCORS: true,
          allowTaint: false,
          logging: false,
        });
        const imgData = canvas.toDataURL('image/jpeg', 0.94);
        if (i > 0) pdf.addPage('a4', 'portrait');
        const imgW = 200;
        const imgH = Math.min(287, (canvas.height * imgW) / canvas.width);
        pdf.addImage(imgData, 'JPEG', 5, 5, imgW, imgH);
      }

      pdf.save(`${sanitizeFilename(`madrasah-id-cards-${shiftConfig.academicYear}`)}.pdf`);
    } catch {
      // Fallback to printable standalone tab if canvas fails
      await handlePrintA4();
    } finally {
      setGeneratingPdf(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Controls Bar */}
      <div className="surface-card space-y-3 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {canManage && missingTokenCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  onGenerateMissingTokens();
                  setTokenToast(`${toLocaleDigits(missingTokenCount, lang)} ${qs.tokensGeneratedMsg}`);
                  window.setTimeout(() => setTokenToast(null), 3000);
                }}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#C8A45D] px-3.5 text-xs font-bold text-white hover:bg-[#B28F4A]"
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
              disabled={filteredStudents.length === 0}
              onClick={() => void handlePrintA4()}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#CEE0DC] bg-white px-3.5 text-xs font-bold text-[#0F5C5C] hover:bg-[#EBF5F2] disabled:opacity-50"
            >
              <Printer className="h-4 w-4" />
              <span>{qs.printCardsA4}</span>
            </button>
            <button
              type="button"
              disabled={filteredStudents.length === 0 || generatingPdf}
              onClick={() => void handleDownloadPdf()}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#0F5C5C] px-4 text-xs font-bold text-white hover:bg-[#0A4343] disabled:opacity-50"
            >
              {generatingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              <span>{generatingPdf ? qs.generatingPdf : qs.downloadCardsPdf}</span>
            </button>
          </div>
        </div>

        {tokenToast && (
          <div className="rounded-xl bg-[#E6F4F1] px-3 py-2 text-xs font-semibold text-[#0F5C5C]">
            {tokenToast}
          </div>
        )}

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-[#648282]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={qs.searchStudentPlaceholder}
              className="min-h-[42px] w-full rounded-xl border border-[#DCEAE7] bg-[#F7FBFA] ps-9 pe-3 text-xs text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
            />
          </div>
          <select
            value={shiftFilter}
            onChange={(e) => setShiftFilter(e.target.value as 'all' | ShiftId)}
            className="min-h-[42px] rounded-xl border border-[#DCEAE7] bg-[#F7FBFA] px-3 text-xs font-semibold text-[#102A2A] focus:border-[#0F5C5C] focus:outline-none"
          >
            <option value="all">{qs.allShifts}</option>
            <option value="shift1">{qs.shift1}</option>
            <option value="shift2">{qs.shift2}</option>
          </select>
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value as 'all' | ClassId)}
            className="min-h-[42px] rounded-xl border border-[#DCEAE7] bg-[#F7FBFA] px-3 text-xs font-semibold text-[#102A2A] focus:border-[#0F5C5C] focus:outline-none"
          >
            <option value="all">{t.allClasses}</option>
            {CLASS_IDS.map((cid) => (
              <option key={cid} value={cid}>
                {t.classes[cid]}
              </option>
            ))}
          </select>
        </div>
        <p className="text-[11px] text-[#4D6A6A]">{qs.cardsPerPageHint}</p>
      </div>

      {/* Screen Preview & Interactive Token Controls */}
      {filteredStudents.length === 0 ? (
        <div className="surface-card px-6 py-10 text-center text-sm text-[#4D6A6A]">
          {t.students.emptyTitle}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filteredStudents.map((student) => {
            const activeToken = getActiveTokenForStudent(student.id, tokens);
            const qrDataUrl = activeToken ? qrImages[activeToken.token] : undefined;
            const year = student.academicYear || shiftConfig.academicYear;
            const section = student.section ? ` (${student.section})` : '';

            return (
              <div key={student.id} className="surface-card overflow-hidden p-3 space-y-2.5">
                {/* Crisp Card Preview */}
                <div className="overflow-hidden rounded-xl border-2 border-[#0F5C5C] bg-white">
                  <div className="flex items-center gap-2 bg-[#0F5C5C] px-3 py-2 text-white">
                    <img
                      src="/assets/madrasah-logo.png"
                      alt={madrasahName}
                      className="h-9 w-9 shrink-0 rounded-full bg-white p-0.5 object-contain"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold leading-tight">{madrasahName}</p>
                      <p className="text-[10px] text-[#D8F0EA]">{qs.idCardTitle}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 p-3">
                    <div className="h-16 w-14 shrink-0 overflow-hidden rounded-lg border border-[#CEE0DC] bg-[#F4F8F7] flex items-center justify-center">
                      {student.photoDataUrl ? (
                        <img
                          src={student.photoDataUrl}
                          alt={student.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <User className="h-7 w-7 text-[#94B3AE]" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-0.5 text-[11px] leading-snug text-[#102A2A]">
                      <p className="truncate text-sm font-bold text-[#0A4343]">{student.name}</p>
                      <p className="truncate">
                        <span className="text-[#4D6A6A]">{qs.fatherNameLabel}:</span> {student.guardianName}
                      </p>
                      <p className="truncate">
                        <span className="text-[#4D6A6A]">{qs.classSectionLabel}:</span>{' '}
                        {t.classes[student.classId]}
                        {section}
                      </p>
                      <p className="tabular-nums">
                        <span className="text-[#4D6A6A]">{qs.rollLabel}:</span>{' '}
                        <strong>{toLocaleDigits(student.roll, lang)}</strong> ·{' '}
                        <span className="text-[#4D6A6A]">{qs.yearLabel}:</span> {toLocaleDigits(year, lang)}
                      </p>
                      <p className="truncate tabular-nums font-mono text-[10px] text-[#315050]" dir="ltr">
                        ID: {student.admissionNo}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-col items-center gap-1">
                      <div className="h-20 w-20 rounded-lg border border-[#CEE0DC] bg-white p-1 flex items-center justify-center">
                        {qrDataUrl ? (
                          <img src={qrDataUrl} alt="QR Code" className="h-full w-full object-contain" />
                        ) : (
                          <QrCode className="h-8 w-8 text-[#B6CFCA]" />
                        )}
                      </div>
                      <span className="text-[9px] font-semibold text-[#0F5C5C]">
                        {activeToken ? `v${toLocaleDigits(activeToken.version, lang)}` : '—'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Action Strip */}
                {canManage && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <div className="flex items-center gap-1.5">
                      <label className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg bg-[#EBF5F2] px-2.5 text-[11px] font-semibold text-[#0F5C5C] hover:bg-[#D8ECE6]">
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
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-red-50 px-2.5 text-[11px] font-semibold text-red-600"
                          title={qs.removePhoto}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setConfirmRevokeStudent(student)}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 text-[11px] font-bold text-amber-800 hover:bg-amber-100"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>{activeToken ? qs.revokeReissue : qs.generateMissingTokens}</span>
                    </button>
                  </div>
                )}

                {activeToken && (
                  <div className="flex items-center justify-between text-[10px] text-[#4D6A6A]">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#0F5C5C]">
                      <ShieldCheck className="h-3 w-3" />
                      {qs.activeBadge} · {qs.versionLabel} {toLocaleDigits(activeToken.version, lang)}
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

      {/* Hidden A4 Printable Multi-Card Pages (8 cards per A4 page, 2x4 grid) */}
      <div className="sr-only" aria-hidden="true">
        <div ref={printSheetRef}>
          {pages.map((pageStudents, pIdx) => (
            <div
              key={pIdx}
              data-id-card-page="true"
              style={{
                width: '794px',
                minHeight: '1100px',
                padding: '20px',
                backgroundColor: '#ffffff',
                boxSizing: 'border-box',
                pageBreakAfter: pIdx < pages.length - 1 ? 'always' : 'auto',
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: '16px',
                alignContent: 'start',
              }}
            >
              {pageStudents.map((student) => {
                const activeToken = getActiveTokenForStudent(student.id, tokens);
                const qrDataUrl = activeToken ? qrImages[activeToken.token] : undefined;
                const year = student.academicYear || shiftConfig.academicYear;
                const section = student.section ? ` (${student.section})` : '';

                return (
                  <div
                    key={student.id}
                    style={{
                      border: '2px solid #0F5C5C',
                      borderRadius: '10px',
                      overflow: 'hidden',
                      backgroundColor: '#ffffff',
                      height: '245px',
                      display: 'flex',
                      flexDirection: 'column',
                      breakInside: 'avoid',
                    }}
                  >
                    <div
                      style={{
                        backgroundColor: '#0F5C5C',
                        color: '#ffffff',
                        padding: '8px 12px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        borderBottom: '3px solid #C8A45D',
                      }}
                    >
                      <img
                        src="/assets/madrasah-logo.png"
                        alt={madrasahName}
                        style={{
                          width: '38px',
                          height: '38px',
                          borderRadius: '50%',
                          backgroundColor: '#ffffff',
                          padding: '2px',
                          objectFit: 'contain',
                          flexShrink: 0,
                        }}
                      />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: '12px', fontWeight: 700, lineHeight: 1.25 }}>
                          {madrasahName}
                        </div>
                        <div style={{ fontSize: '10px', color: '#DCEFEB' }}>{qs.idCardTitle}</div>
                      </div>
                    </div>

                    <div
                      style={{
                        flex: 1,
                        padding: '12px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                      }}
                    >
                      <div
                        style={{
                          width: '62px',
                          height: '76px',
                          border: '1px solid #B7D4CE',
                          borderRadius: '6px',
                          overflow: 'hidden',
                          backgroundColor: '#F4F8F7',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {student.photoDataUrl ? (
                          <img
                            src={student.photoDataUrl}
                            alt={student.name}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                        ) : (
                          <span style={{ fontSize: '20px', color: '#7A9B96', fontWeight: 700 }}>
                            {student.name.slice(0, 1)}
                          </span>
                        )}
                      </div>

                      <div style={{ flex: 1, minWidth: 0, fontSize: '11px', lineHeight: 1.45, color: '#102A2A' }}>
                        <div style={{ fontSize: '13px', fontWeight: 700, color: '#0A4343', marginBottom: '2px' }}>
                          {student.name}
                        </div>
                        <div>{qs.fatherNameLabel}: {student.guardianName}</div>
                        <div>{qs.classSectionLabel}: {t.classes[student.classId]}{section}</div>
                        <div>{qs.rollLabel}: <strong>{toLocaleDigits(student.roll, lang)}</strong></div>
                        <div style={{ fontSize: '10px', fontFamily: 'monospace' }} dir="ltr">
                          {qs.studentIdLabel}: {student.admissionNo}
                        </div>
                        <div>{qs.yearLabel}: {toLocaleDigits(year, lang)}</div>
                      </div>

                      <div style={{ width: '88px', textAlign: 'center', flexShrink: 0 }}>
                        {qrDataUrl && (
                          <img
                            src={qrDataUrl}
                            alt="QR"
                            style={{
                              width: '84px',
                              height: '84px',
                              border: '1px solid #CBE0DC',
                              borderRadius: '6px',
                              padding: '2px',
                              backgroundColor: '#ffffff',
                            }}
                          />
                        )}
                        <div style={{ fontSize: '8px', color: '#0F5C5C', marginTop: '2px' }}>
                          {qs.scanVerifyNote}
                        </div>
                      </div>
                    </div>

                    <div
                      style={{
                        backgroundColor: '#EBF5F2',
                        padding: '4px 10px',
                        fontSize: '9px',
                        color: '#315050',
                        display: 'flex',
                        justifyContent: 'space-between',
                      }}
                    >
                      <span>{getShiftForClass(student.classId, shiftConfig) === 'shift1' ? qs.shift1 : qs.shift2}</span>
                      <span>{profile.phone}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Revoke / Re-issue Confirm Modal */}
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
            <p className="text-xs font-semibold text-[#0F5C5C]">{confirmRevokeStudent.name}</p>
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
