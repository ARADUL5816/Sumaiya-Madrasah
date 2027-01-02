import React, { useEffect, useMemo, useState } from 'react';
import { Check, CheckCheck, Clock, X, Save, CheckCircle2, QrCode } from 'lucide-react';
import type { AttendanceMap, AttendanceStatus, ClassId, Language, Student } from '../types';
import { CLASS_IDS, formatDate, toLocaleDigits, type TranslationDict } from '../i18n';
import { getQrStrings } from '../i18n/qrStrings';
import { getTodayISO } from '../data/seed';
import { ReadOnlyBanner } from './ReadOnlyBanner';

interface AttendanceViewProps {
  lang: Language;
  t: TranslationDict;
  students: Student[];
  attendance: AttendanceMap;
  onSaveDayClass: (date: string, records: Record<string, AttendanceStatus>) => void;
  onOpenQr?: (subTab?: 'dashboard' | 'scanner' | 'cards' | 'reports' | 'history') => void;
  readOnly?: boolean;
}

export const AttendanceView: React.FC<AttendanceViewProps> = ({
  lang,
  t,
  students,
  attendance,
  onSaveDayClass,
  onOpenQr,
  readOnly = false,
}) => {
  const qs = getQrStrings(lang);
  const [selectedClass, setSelectedClass] = useState<ClassId>('play');
  const [selectedDate, setSelectedDate] = useState<string>(getTodayISO());
  const [draft, setDraft] = useState<Record<string, AttendanceStatus>>({});
  const [savedToast, setSavedToast] = useState(false);

  const classStudents = useMemo(
    () =>
      students
        .filter((s) => s.classId === selectedClass)
        .sort((a, b) => a.roll - b.roll),
    [students, selectedClass],
  );

  useEffect(() => {
    const dayRecords = attendance[selectedDate] ?? {};
    const initial: Record<string, AttendanceStatus> = {};
    for (const s of classStudents) {
      if (dayRecords[s.id]) {
        initial[s.id] = dayRecords[s.id];
      }
    }
    setDraft(initial);
    setSavedToast(false);
  }, [selectedDate, selectedClass, attendance, classStudents]);

  const setStatus = (studentId: string, status: AttendanceStatus) => {
    if (readOnly) return;
    setDraft((prev) => ({ ...prev, [studentId]: status }));
    setSavedToast(false);
  };

  const handleMarkAllPresent = () => {
    if (readOnly) return;
    const all: Record<string, AttendanceStatus> = {};
    for (const s of classStudents) {
      all[s.id] = 'present';
    }
    setDraft(all);
    setSavedToast(false);
  };

  const handleSave = () => {
    if (readOnly) return;
    onSaveDayClass(selectedDate, draft);
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 3000);
  };

  const counts = useMemo(() => {
    let present = 0;
    let absent = 0;
    let leave = 0;
    for (const s of classStudents) {
      const st = draft[s.id];
      if (st === 'present') present += 1;
      else if (st === 'absent') absent += 1;
      else if (st === 'leave') leave += 1;
    }
    const unmarked = classStudents.length - present - absent - leave;
    const marked = present + absent + leave;
    const rate = marked > 0 ? Math.round((present / marked) * 100) : 0;
    return { present, absent, leave, unmarked, rate };
  }, [classStudents, draft]);

  return (
    <div className="space-y-3.5 pb-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-[#102A2A] sm:text-xl">{t.attendance.title}</h2>
          <p className="text-xs text-[#4D6A6A]">{t.attendance.subtitle}</p>
        </div>
        {onOpenQr && (
          <button
            type="button"
            onClick={() => onOpenQr('scanner')}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#0F5C5C] px-3.5 text-xs font-bold text-white hover:bg-[#0A4343] whitespace-nowrap"
          >
            <QrCode className="h-4 w-4" />
            <span>{qs.openQrBtn}</span>
          </button>
        )}
      </div>

      {readOnly && <ReadOnlyBanner lang={lang} />}

      {/* Class & Date Selection */}
      <div className="surface-card p-4 space-y-3.5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="att-class" className="mb-1 block text-xs font-semibold text-[#315050]">
              {t.attendance.selectClass}
            </label>
            <select
              id="att-class"
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value as ClassId)}
              className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F7FBFA] px-3.5 text-sm font-medium text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
            >
              {CLASS_IDS.map((cid) => (
                <option key={cid} value={cid}>
                  {t.classes[cid]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="att-date" className="mb-1 block text-xs font-semibold text-[#315050]">
              {t.attendance.selectDate}
            </label>
            <input
              id="att-date"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F7FBFA] px-3.5 text-sm font-medium text-[#102A2A] tabular-nums focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Summary Numbers */}
        <div className="grid grid-cols-4 gap-2 border-t border-[#EEF5F3] pt-3 text-center">
          <div>
            <p className="text-lg font-bold text-[#0F5C5C] tabular-nums">
              {toLocaleDigits(counts.present, lang)}
            </p>
            <p className="text-[11px] font-medium text-[#4D6A6A]">{t.attendance.present}</p>
          </div>
          <div>
            <p className="text-lg font-bold text-[#B91C1C] tabular-nums">
              {toLocaleDigits(counts.absent, lang)}
            </p>
            <p className="text-[11px] font-medium text-[#4D6A6A]">{t.attendance.absent}</p>
          </div>
          <div>
            <p className="text-lg font-bold text-[#B45309] tabular-nums">
              {toLocaleDigits(counts.leave, lang)}
            </p>
            <p className="text-[11px] font-medium text-[#4D6A6A]">{t.attendance.leave}</p>
          </div>
          <div>
            <p className="text-lg font-bold text-[#102A2A] tabular-nums">
              {toLocaleDigits(counts.rate, lang)}%
            </p>
            <p className="text-[11px] font-medium text-[#4D6A6A]">{t.attendance.rateLabel}</p>
          </div>
        </div>
      </div>

      {/* Quick Action Row */}
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-[#4D6A6A] tabular-nums">
          {formatDate(selectedDate, lang)} · {t.classes[selectedClass]}
        </p>
        {!readOnly && classStudents.length > 0 && (
          <button
            type="button"
            onClick={handleMarkAllPresent}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#E6F4F1] px-3.5 text-xs font-semibold text-[#0F5C5C] hover:bg-[#D3EAE4] whitespace-nowrap"
          >
            <CheckCheck className="h-4 w-4" />
            <span>{t.attendance.markAllPresent}</span>
          </button>
        )}
      </div>

      {/* Student Tap List */}
      {classStudents.length === 0 ? (
        <div className="surface-card px-6 py-10 text-center text-sm text-[#4D6A6A]">
          {t.attendance.noStudentsInClass}
        </div>
      ) : (
        <div className="space-y-2.5">
          {classStudents.map((student) => {
            const current = draft[student.id];
            return (
              <div
                key={student.id}
                className="surface-card flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F4F1] text-sm font-bold text-[#0F5C5C] tabular-nums">
                    {toLocaleDigits(student.roll, lang)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#102A2A] truncate">{student.name}</p>
                    <p className="text-xs text-[#4D6A6A] tabular-nums truncate">
                      {t.attendance.rollPrefix} {toLocaleDigits(student.roll, lang)} · {student.guardianName}
                    </p>
                  </div>
                </div>

                {/* One-tap 3-state attendance controls */}
                <div className="grid grid-cols-3 gap-2 sm:w-auto sm:shrink-0" role="group" aria-label={student.name}>
                  <button
                    type="button"
                    disabled={readOnly}
                    onClick={() => setStatus(student.id, 'present')}
                    aria-pressed={current === 'present'}
                    className={`flex min-h-[44px] items-center justify-center gap-1 rounded-xl px-2.5 text-xs font-semibold transition-colors whitespace-nowrap disabled:cursor-default ${
                      current === 'present'
                        ? 'bg-[#0F5C5C] text-white'
                        : 'bg-[#F1F6F5] text-[#315050] hover:bg-[#E1EFEA] disabled:opacity-60 disabled:hover:bg-[#F1F6F5]'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5 shrink-0" />
                    <span>{t.attendance.present}</span>
                  </button>

                  <button
                    type="button"
                    disabled={readOnly}
                    onClick={() => setStatus(student.id, 'absent')}
                    aria-pressed={current === 'absent'}
                    className={`flex min-h-[44px] items-center justify-center gap-1 rounded-xl px-2.5 text-xs font-semibold transition-colors whitespace-nowrap disabled:cursor-default ${
                      current === 'absent'
                        ? 'bg-[#B91C1C] text-white'
                        : 'bg-[#F1F6F5] text-[#315050] hover:bg-[#FCECEC] disabled:opacity-60 disabled:hover:bg-[#F1F6F5]'
                    }`}
                  >
                    <X className="h-3.5 w-3.5 shrink-0" />
                    <span>{t.attendance.absent}</span>
                  </button>

                  <button
                    type="button"
                    disabled={readOnly}
                    onClick={() => setStatus(student.id, 'leave')}
                    aria-pressed={current === 'leave'}
                    className={`flex min-h-[44px] items-center justify-center gap-1 rounded-xl px-2.5 text-xs font-semibold transition-colors whitespace-nowrap disabled:cursor-default ${
                      current === 'leave'
                        ? 'bg-[#B45309] text-white'
                        : 'bg-[#F1F6F5] text-[#315050] hover:bg-[#FDF3E3] disabled:opacity-60 disabled:hover:bg-[#F1F6F5]'
                    }`}
                  >
                    <Clock className="h-3.5 w-3.5 shrink-0" />
                    <span>{t.attendance.leave}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Save Button + Confirmation */}
      {!readOnly && classStudents.length > 0 && (
        <div className="space-y-2.5 pt-1">
          {savedToast && (
            <div
              className="flex items-center justify-center gap-2 rounded-xl bg-[#E6F4F1] px-4 py-3 text-sm font-semibold text-[#0F5C5C]"
              role="status"
            >
              <CheckCircle2 className="h-4.5 w-4.5 shrink-0" />
              <span>{t.attendance.savedToast}</span>
            </div>
          )}
          <button
            type="button"
            onClick={handleSave}
            className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F5C5C] px-5 text-base font-semibold text-white transition-colors hover:bg-[#0A4343] active:scale-[0.99]"
          >
            <Save className="h-5 w-5" />
            <span>{t.attendance.saveAttendance}</span>
          </button>
        </div>
      )}
    </div>
  );
};
