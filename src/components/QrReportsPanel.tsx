import React, { useMemo, useRef, useState } from 'react';
import { Printer, Download, Loader2 } from 'lucide-react';
import type {
  ClassId,
  Language,
  MadrasahProfile,
  QrAttendanceRecord,
  QrShiftConfig,
  ShiftId,
  Student,
} from '../types';
import { CLASS_IDS, formatDate, formatMonth, toLocaleDigits, type TranslationDict } from '../i18n';
import type { QrStrings } from '../i18n/qrStrings';
import { getCurrentMonthISO, getTodayISO } from '../data/seed';
import { formatScanTime, getShiftForClass } from '../utils/qrAttendance';
import { downloadElementAsPdf, openStandalonePrintTab } from '../utils/printExport';
import { MadrasahHeaderBanner } from './MadrasahHeaderBanner';

type QrReportType = 'daily' | 'monthly' | 'student' | 'class' | 'shift';

interface QrReportsPanelProps {
  lang: Language;
  t: TranslationDict;
  qs: QrStrings;
  profile: MadrasahProfile;
  students: Student[];
  records: Record<string, QrAttendanceRecord>;
  shiftConfig: QrShiftConfig;
}

export const QrReportsPanel: React.FC<QrReportsPanelProps> = ({
  lang,
  t,
  qs,
  profile,
  students,
  records,
  shiftConfig,
}) => {
  const [reportType, setReportType] = useState<QrReportType>('daily');
  const [selectedDate, setSelectedDate] = useState(getTodayISO());
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthISO());
  const [selectedShift, setSelectedShift] = useState<'all' | ShiftId>('all');
  const [selectedClass, setSelectedClass] = useState<'all' | ClassId>('all');
  const [selectedStudentId, setSelectedStudentId] = useState<string>(students[0]?.id ?? '');
  const [exportingPdf, setExportingPdf] = useState(false);

  const reportRef = useRef<HTMLDivElement | null>(null);
  const madrasahName =
    lang === 'ar' ? profile.nameAr : lang === 'en' ? profile.nameEn : profile.nameBn;

  const allRecords = useMemo(() => Object.values(records), [records]);

  const filteredStudents = useMemo(() => {
    return students
      .filter((s) => {
        const sh = getShiftForClass(s.classId, shiftConfig);
        if (selectedShift !== 'all' && sh !== selectedShift) return false;
        if (selectedClass !== 'all' && s.classId !== selectedClass) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.classId !== b.classId) return CLASS_IDS.indexOf(a.classId) - CLASS_IDS.indexOf(b.classId);
        return a.roll - b.roll;
      });
  }, [students, selectedShift, selectedClass, shiftConfig]);

  const dailyRows = useMemo(() => {
    const mapByStudent = new Map<string, QrAttendanceRecord>();
    allRecords
      .filter((r) => r.date === selectedDate)
      .forEach((r) => mapByStudent.set(r.studentId, r));
    return filteredStudents.map((student) => ({
      student,
      shift: getShiftForClass(student.classId, shiftConfig),
      record: mapByStudent.get(student.id) ?? null,
    }));
  }, [allRecords, filteredStudents, selectedDate, shiftConfig]);

  const monthlyRows = useMemo(() => {
    const prefix = `${selectedMonth}-`;
    const monthRecs = allRecords.filter((r) => r.date.startsWith(prefix));
    return filteredStudents.map((student) => {
      const stRecs = monthRecs.filter((r) => r.studentId === student.id);
      const present = stRecs.filter((r) => r.status === 'present').length;
      const absent = stRecs.filter((r) => r.status === 'absent').length;
      const leave = stRecs.filter((r) => r.status === 'leave').length;
      const total = present + absent + leave;
      const pct = total > 0 ? Math.round((present / total) * 100) : 0;
      return { student, shift: getShiftForClass(student.classId, shiftConfig), present, absent, leave, total, pct };
    });
  }, [allRecords, filteredStudents, selectedMonth, shiftConfig]);

  const classRows = useMemo(() => {
    const prefix = `${selectedMonth}-`;
    const monthRecs = allRecords.filter((r) => r.date.startsWith(prefix));
    return CLASS_IDS.map((cid) => {
      const shift = getShiftForClass(cid, shiftConfig);
      if (selectedShift !== 'all' && shift !== selectedShift) return null;
      const cStudents = students.filter((s) => s.classId === cid);
      const cRecs = monthRecs.filter((r) => r.classId === cid);
      const present = cRecs.filter((r) => r.status === 'present').length;
      const absent = cRecs.filter((r) => r.status === 'absent').length;
      const leave = cRecs.filter((r) => r.status === 'leave').length;
      const total = present + absent + leave;
      const pct = total > 0 ? Math.round((present / total) * 100) : 0;
      return { cid, shift, studentCount: cStudents.length, present, absent, leave, total, pct };
    }).filter((x): x is NonNullable<typeof x> => x !== null);
  }, [allRecords, students, selectedMonth, selectedShift, shiftConfig]);

  const shiftRows = useMemo(() => {
    const prefix = `${selectedMonth}-`;
    const monthRecs = allRecords.filter((r) => r.date.startsWith(prefix));
    return (['shift1', 'shift2'] as ShiftId[]).map((sh) => {
      const shStudents = students.filter((s) => getShiftForClass(s.classId, shiftConfig) === sh);
      const shRecs = monthRecs.filter((r) => r.shift === sh);
      const present = shRecs.filter((r) => r.status === 'present').length;
      const absent = shRecs.filter((r) => r.status === 'absent').length;
      const leave = shRecs.filter((r) => r.status === 'leave').length;
      const total = present + absent + leave;
      const pct = total > 0 ? Math.round((present / total) * 100) : 0;
      return { shift: sh, studentCount: shStudents.length, present, absent, leave, total, pct };
    });
  }, [allRecords, students, selectedMonth, shiftConfig]);

  const selectedStudent = students.find((s) => s.id === selectedStudentId) ?? students[0] ?? null;
  const studentHistoryRows = useMemo(() => {
    if (!selectedStudent) return [];
    const prefix = `${selectedMonth}-`;
    return allRecords
      .filter((r) => r.studentId === selectedStudent.id && r.date.startsWith(prefix))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [allRecords, selectedStudent, selectedMonth]);

  const handlePrint = async () => {
    if (!reportRef.current) return;
    await openStandalonePrintTab(reportRef.current, {
      title: `${madrasahName} - ${qs.tabReports}`,
      filename: `qr-attendance-${reportType}-${reportType === 'daily' ? selectedDate : selectedMonth}`,
      lang,
      paperSize: 'a4',
      madrasahHeader: madrasahName,
    });
  };

  const handlePdf = async () => {
    if (!reportRef.current) return;
    setExportingPdf(true);
    try {
      await downloadElementAsPdf(reportRef.current, {
        title: `${madrasahName} - ${qs.tabReports}`,
        filename: `qr-attendance-${reportType}-${reportType === 'daily' ? selectedDate : selectedMonth}`,
        lang,
        paperSize: 'a4',
        madrasahHeader: madrasahName,
      });
    } finally {
      setExportingPdf(false);
    }
  };

  const statusLabel = (st: 'present' | 'absent' | 'leave' | undefined) => {
    if (st === 'present') return qs.present;
    if (st === 'absent') return qs.absent;
    if (st === 'leave') return qs.leave;
    return qs.unmarked;
  };

  const sourceLabel = (src: QrAttendanceRecord['source']) => {
    if (src === 'gate') return qs.sourceGate;
    if (src === 'classroom') return qs.sourceClassroom;
    return qs.sourceManual;
  };

  const reportTabs: Array<{ id: QrReportType; label: string }> = [
    { id: 'daily', label: qs.reportDaily },
    { id: 'monthly', label: qs.reportMonthly },
    { id: 'student', label: qs.reportStudent },
    { id: 'class', label: qs.reportClass },
    { id: 'shift', label: qs.reportShift },
  ];

  return (
    <div className="space-y-3.5">
      {/* Report Filter Controls */}
      <div className="surface-card space-y-3 p-3.5 no-print">
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {reportTabs.map((rt) => (
            <button
              key={rt.id}
              type="button"
              onClick={() => setReportType(rt.id)}
              className={`min-h-[38px] shrink-0 rounded-lg px-3.5 text-xs font-bold whitespace-nowrap ${
                reportType === rt.id
                  ? 'bg-[#0F5C5C] text-white'
                  : 'bg-[#EBF5F2] text-[#315050] hover:bg-[#D8ECE6]'
              }`}
            >
              {rt.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {reportType === 'daily' ? (
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="min-h-[42px] rounded-xl border border-[#DCEAE7] bg-[#F7FBFA] px-3 text-xs font-semibold text-[#102A2A]"
            />
          ) : (
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="min-h-[42px] rounded-xl border border-[#DCEAE7] bg-[#F7FBFA] px-3 text-xs font-semibold text-[#102A2A]"
            />
          )}

          {reportType === 'student' ? (
            <select
              value={selectedStudent?.id ?? ''}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="min-h-[42px] rounded-xl border border-[#DCEAE7] bg-[#F7FBFA] px-3 text-xs font-semibold text-[#102A2A] sm:col-span-2"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({t.classes[s.classId]} - {qs.rollLabel} {toLocaleDigits(s.roll, lang)})
                </option>
              ))}
            </select>
          ) : (
            <>
              <select
                value={selectedShift}
                onChange={(e) => setSelectedShift(e.target.value as 'all' | ShiftId)}
                className="min-h-[42px] rounded-xl border border-[#DCEAE7] bg-[#F7FBFA] px-3 text-xs font-semibold text-[#102A2A]"
              >
                <option value="all">{qs.allShifts}</option>
                <option value="shift1">{qs.shift1}</option>
                <option value="shift2">{qs.shift2}</option>
              </select>
              {reportType !== 'class' && reportType !== 'shift' && (
                <select
                  value={selectedClass}
                  onChange={(e) => setSelectedClass(e.target.value as 'all' | ClassId)}
                  className="min-h-[42px] rounded-xl border border-[#DCEAE7] bg-[#F7FBFA] px-3 text-xs font-semibold text-[#102A2A]"
                >
                  <option value="all">{t.allClasses}</option>
                  {CLASS_IDS.map((cid) => (
                    <option key={cid} value={cid}>
                      {t.classes[cid]}
                    </option>
                  ))}
                </select>
              )}
            </>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={() => void handlePrint()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#CEE0DC] bg-white px-3.5 text-xs font-bold text-[#0F5C5C] hover:bg-[#EBF5F2]"
          >
            <Printer className="h-4 w-4" />
            <span>{qs.printReport}</span>
          </button>
          <button
            type="button"
            disabled={exportingPdf}
            onClick={() => void handlePdf()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#0F5C5C] px-4 text-xs font-bold text-white hover:bg-[#0A4343] disabled:opacity-60"
          >
            {exportingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            <span>{qs.downloadPdf}</span>
          </button>
        </div>
      </div>

      {/* Printable A4 Report Sheet */}
      <div ref={reportRef} className="print-report-sheet surface-card space-y-4 p-4 sm:p-5">
        <div className="border-b-2 border-[#0F5C5C] pb-3 text-center">
          <MadrasahHeaderBanner variant="a4" alt={madrasahName} className="mx-auto max-h-[82px]" />
          <h3 className="mt-2 text-sm font-bold text-[#0A4343] sm:text-base">
            {qs.pageTitle} — {reportTabs.find((x) => x.id === reportType)?.label}
          </h3>
          <p className="text-xs text-[#4D6A6A] tabular-nums">
            {reportType === 'daily' ? formatDate(selectedDate, lang) : formatMonth(selectedMonth, lang)}
          </p>
        </div>

        <div className="print-overflow-visible overflow-x-auto">
          {reportType === 'daily' && (
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-[#E6F4F1] text-[#0A4343]">
                  <th className="border border-[#CBE0DC] px-2 py-2 text-start">{qs.rollLabel}</th>
                  <th className="border border-[#CBE0DC] px-2 py-2 text-start">{t.students.name}</th>
                  <th className="border border-[#CBE0DC] px-2 py-2 text-start">{t.students.classLabel}</th>
                  <th className="border border-[#CBE0DC] px-2 py-2 text-start">{qs.selectShift}</th>
                  <th className="border border-[#CBE0DC] px-2 py-2 text-center">{qs.present} / {qs.absent}</th>
                  <th className="border border-[#CBE0DC] px-2 py-2 text-center">{qs.previousScanAt}</th>
                </tr>
              </thead>
              <tbody>
                {dailyRows.map(({ student, shift, record }) => (
                  <tr key={student.id}>
                    <td className="border border-[#DDECE8] px-2 py-1.5 tabular-nums">{toLocaleDigits(student.roll, lang)}</td>
                    <td className="border border-[#DDECE8] px-2 py-1.5 font-semibold">{student.name}</td>
                    <td className="border border-[#DDECE8] px-2 py-1.5">{t.classes[student.classId]}</td>
                    <td className="border border-[#DDECE8] px-2 py-1.5">{shift === 'shift1' ? qs.shift1 : qs.shift2}</td>
                    <td className="border border-[#DDECE8] px-2 py-1.5 text-center font-bold">
                      {statusLabel(record?.status)}
                    </td>
                    <td className="border border-[#DDECE8] px-2 py-1.5 text-center tabular-nums">
                      {record ? `${formatScanTime(record.scannedAt, lang)} (${sourceLabel(record.source)})` : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {reportType === 'monthly' && (
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-[#E6F4F1] text-[#0A4343]">
                  <th className="border border-[#CBE0DC] px-2 py-2 text-start">{qs.rollLabel}</th>
                  <th className="border border-[#CBE0DC] px-2 py-2 text-start">{t.students.name}</th>
                  <th className="border border-[#CBE0DC] px-2 py-2 text-start">{t.students.classLabel}</th>
                  <th className="border border-[#CBE0DC] px-2 py-2 text-center">{qs.present}</th>
                  <th className="border border-[#CBE0DC] px-2 py-2 text-center">{qs.absent}</th>
                  <th className="border border-[#CBE0DC] px-2 py-2 text-center">{qs.leave}</th>
                  <th className="border border-[#CBE0DC] px-2 py-2 text-center">{qs.rateLabel}</th>
                </tr>
              </thead>
              <tbody>
                {monthlyRows.map((row) => (
                  <tr key={row.student.id}>
                    <td className="border border-[#DDECE8] px-2 py-1.5 tabular-nums">{toLocaleDigits(row.student.roll, lang)}</td>
                    <td className="border border-[#DDECE8] px-2 py-1.5 font-semibold">{row.student.name}</td>
                    <td className="border border-[#DDECE8] px-2 py-1.5">{t.classes[row.student.classId]}</td>
                    <td className="border border-[#DDECE8] px-2 py-1.5 text-center font-bold text-[#0F5C5C] tabular-nums">{toLocaleDigits(row.present, lang)}</td>
                    <td className="border border-[#DDECE8] px-2 py-1.5 text-center font-bold text-[#B91C1C] tabular-nums">{toLocaleDigits(row.absent, lang)}</td>
                    <td className="border border-[#DDECE8] px-2 py-1.5 text-center font-bold text-[#B45309] tabular-nums">{toLocaleDigits(row.leave, lang)}</td>
                    <td className="border border-[#DDECE8] px-2 py-1.5 text-center font-bold tabular-nums">{toLocaleDigits(row.pct, lang)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {reportType === 'student' && (
            <div className="space-y-3">
              {selectedStudent && (
                <div className="rounded-xl bg-[#F4F8F7] p-3 text-xs">
                  <p className="text-sm font-bold text-[#0A4343]">{selectedStudent.name}</p>
                  <p className="text-[#4D6A6A]">
                    {t.classes[selectedStudent.classId]} · {qs.rollLabel}: {toLocaleDigits(selectedStudent.roll, lang)} ·{' '}
                    {selectedStudent.admissionNo}
                  </p>
                </div>
              )}
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-[#E6F4F1] text-[#0A4343]">
                    <th className="border border-[#CBE0DC] px-2 py-2 text-start">{qs.selectDate}</th>
                    <th className="border border-[#CBE0DC] px-2 py-2 text-start">{qs.selectShift}</th>
                    <th className="border border-[#CBE0DC] px-2 py-2 text-center">{qs.present} / {qs.absent}</th>
                    <th className="border border-[#CBE0DC] px-2 py-2 text-center">{qs.previousScanAt}</th>
                    <th className="border border-[#CBE0DC] px-2 py-2 text-start">{qs.deviceLabel}</th>
                  </tr>
                </thead>
                <tbody>
                  {studentHistoryRows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="border border-[#DDECE8] px-3 py-5 text-center text-[#4D6A6A]">
                        {qs.noScansYet}
                      </td>
                    </tr>
                  ) : (
                    studentHistoryRows.map((rec) => (
                      <tr key={rec.id}>
                        <td className="border border-[#DDECE8] px-2 py-1.5 tabular-nums">{formatDate(rec.date, lang)}</td>
                        <td className="border border-[#DDECE8] px-2 py-1.5">{rec.shift === 'shift1' ? qs.shift1 : qs.shift2}</td>
                        <td className="border border-[#DDECE8] px-2 py-1.5 text-center font-bold">{statusLabel(rec.status)}</td>
                        <td className="border border-[#DDECE8] px-2 py-1.5 text-center tabular-nums">
                          {formatScanTime(rec.scannedAt, lang)} ({sourceLabel(rec.source)})
                        </td>
                        <td className="border border-[#DDECE8] px-2 py-1.5">{rec.deviceInfo}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {reportType === 'class' && (
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-[#E6F4F1] text-[#0A4343]">
                  <th className="border border-[#CBE0DC] px-2 py-2 text-start">{t.students.classLabel}</th>
                  <th className="border border-[#CBE0DC] px-2 py-2 text-start">{qs.selectShift}</th>
                  <th className="border border-[#CBE0DC] px-2 py-2 text-center">{qs.totalStudents}</th>
                  <th className="border border-[#CBE0DC] px-2 py-2 text-center">{qs.present}</th>
                  <th className="border border-[#CBE0DC] px-2 py-2 text-center">{qs.absent}</th>
                  <th className="border border-[#CBE0DC] px-2 py-2 text-center">{qs.leave}</th>
                  <th className="border border-[#CBE0DC] px-2 py-2 text-center">{qs.rateLabel}</th>
                </tr>
              </thead>
              <tbody>
                {classRows.map((row) => (
                  <tr key={row.cid}>
                    <td className="border border-[#DDECE8] px-2 py-1.5 font-semibold">{t.classes[row.cid]}</td>
                    <td className="border border-[#DDECE8] px-2 py-1.5">{row.shift === 'shift1' ? qs.shift1 : qs.shift2}</td>
                    <td className="border border-[#DDECE8] px-2 py-1.5 text-center tabular-nums">{toLocaleDigits(row.studentCount, lang)}</td>
                    <td className="border border-[#DDECE8] px-2 py-1.5 text-center font-bold text-[#0F5C5C] tabular-nums">{toLocaleDigits(row.present, lang)}</td>
                    <td className="border border-[#DDECE8] px-2 py-1.5 text-center font-bold text-[#B91C1C] tabular-nums">{toLocaleDigits(row.absent, lang)}</td>
                    <td className="border border-[#DDECE8] px-2 py-1.5 text-center font-bold text-[#B45309] tabular-nums">{toLocaleDigits(row.leave, lang)}</td>
                    <td className="border border-[#DDECE8] px-2 py-1.5 text-center font-bold tabular-nums">{toLocaleDigits(row.pct, lang)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {reportType === 'shift' && (
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-[#E6F4F1] text-[#0A4343]">
                  <th className="border border-[#CBE0DC] px-2 py-2 text-start">{qs.selectShift}</th>
                  <th className="border border-[#CBE0DC] px-2 py-2 text-center">{qs.totalStudents}</th>
                  <th className="border border-[#CBE0DC] px-2 py-2 text-center">{qs.present}</th>
                  <th className="border border-[#CBE0DC] px-2 py-2 text-center">{qs.absent}</th>
                  <th className="border border-[#CBE0DC] px-2 py-2 text-center">{qs.leave}</th>
                  <th className="border border-[#CBE0DC] px-2 py-2 text-center">{qs.rateLabel}</th>
                </tr>
              </thead>
              <tbody>
                {shiftRows.map((row) => (
                  <tr key={row.shift}>
                    <td className="border border-[#DDECE8] px-2 py-1.5 font-semibold">
                      {row.shift === 'shift1' ? qs.shift1 : qs.shift2}
                      <span className="ms-1.5 text-[10px] text-[#4D6A6A]">
                        ({row.shift === 'shift1' ? shiftConfig.shift1Time : shiftConfig.shift2Time})
                      </span>
                    </td>
                    <td className="border border-[#DDECE8] px-2 py-1.5 text-center tabular-nums">{toLocaleDigits(row.studentCount, lang)}</td>
                    <td className="border border-[#DDECE8] px-2 py-1.5 text-center font-bold text-[#0F5C5C] tabular-nums">{toLocaleDigits(row.present, lang)}</td>
                    <td className="border border-[#DDECE8] px-2 py-1.5 text-center font-bold text-[#B91C1C] tabular-nums">{toLocaleDigits(row.absent, lang)}</td>
                    <td className="border border-[#DDECE8] px-2 py-1.5 text-center font-bold text-[#B45309] tabular-nums">{toLocaleDigits(row.leave, lang)}</td>
                    <td className="border border-[#DDECE8] px-2 py-1.5 text-center font-bold tabular-nums">{toLocaleDigits(row.pct, lang)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="flex justify-between pt-6 text-[11px] text-[#315050]">
          <div className="w-36 border-t border-[#94B3AE] pt-1 text-center">{t.fees.authoritySign}</div>
          <div className="w-36 border-t border-[#94B3AE] pt-1 text-center">{t.auth.roleTeacher}</div>
        </div>
      </div>
    </div>
  );
};
