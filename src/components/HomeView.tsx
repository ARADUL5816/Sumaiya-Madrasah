import React, { useState } from 'react';
import {
  Users,
  CalendarCheck,
  Wallet,
  AlertCircle,
  UserPlus,
  Receipt,
  ClipboardCheck,
  Bell,
  ChevronRight,
  X,
} from 'lucide-react';
import type { AttendanceMap, ClassId, FeePayment, Language, MadrasahProfile, Notice, Student } from '../types';
import {
  CLASS_IDS,
  formatCurrency,
  formatDate,
  formatMonth,
  toLocaleDigits,
  type TranslationDict,
} from '../i18n';
import { getCurrentMonthISO, getTodayISO } from '../data/seed';
import type { SyncState } from '../utils/cloudSync';
import { SyncStatusBadge } from './SyncStatusBadge';
import { LanguageSwitcher } from './LanguageSwitcher';

interface HomeViewProps {
  lang: Language;
  onChangeLang: (lang: Language) => void;
  t: TranslationDict;
  profile: MadrasahProfile;
  students: Student[];
  attendance: AttendanceMap;
  payments: FeePayment[];
  notices: Notice[];
  syncState: SyncState;
  onOpenSyncSettings: () => void;
  onOpenStudents: (opts?: { openAdd?: boolean; classFilter?: ClassId | 'all' }) => void;
  onOpenAttendance: () => void;
  onOpenFees: (tab?: 'collect' | 'due' | 'receipts') => void;
  onOpenNotices: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  lang,
  onChangeLang,
  t,
  profile,
  students,
  attendance,
  payments,
  notices,
  syncState,
  onOpenSyncSettings,
  onOpenStudents,
  onOpenAttendance,
  onOpenFees,
  onOpenNotices,
}) => {
  const [selectedNotice, setSelectedNotice] = useState<Notice | null>(null);

  const today = getTodayISO();
  const currentMonth = getCurrentMonthISO();
  const todayRecords = attendance[today] ?? {};

  const totalStudents = students.length;
  const presentToday = students.filter((s) => todayRecords[s.id] === 'present').length;
  const markedToday = students.filter((s) => Boolean(todayRecords[s.id])).length;
  const attendancePct =
    markedToday > 0 ? Math.round((presentToday / markedToday) * 100) : 0;

  const monthPayments = payments.filter((p) => p.month === currentMonth);
  const monthlyCollection = monthPayments.reduce((sum, p) => sum + p.amount, 0);

  const paidStudentIds = new Set(
    monthPayments.filter((p) => p.feeType === 'monthly').map((p) => p.studentId),
  );
  const dueStudents = students.filter((s) => !paidStudentIds.has(s.id));
  const totalDue = dueStudents.reduce((sum, s) => sum + s.monthlyFee, 0);

  const madrasahName =
    lang === 'ar' ? profile.nameAr : lang === 'en' ? profile.nameEn : profile.nameBn;

  const priorityRank = { urgent: 3, important: 2, normal: 1 };
  const recentNotices = [...notices]
    .sort((a, b) => {
      if (b.date !== a.date) return b.date > a.date ? 1 : -1;
      return priorityRank[b.priority ?? 'normal'] - priorityRank[a.priority ?? 'normal'];
    })
    .slice(0, 3);

  // SVG progress ring values for attendance card
  const ringRadius = 18;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc - (attendancePct / 100) * ringCirc;

  return (
    <div className="animate-fade-up space-y-5 pb-6">
      {/* Full-top Welcome Hero Banner (replaces header banner image on Home) */}
      <section className="islamic-pattern relative -mx-3 overflow-hidden rounded-b-3xl bg-[#0F5C5C] px-4 pt-[calc(env(safe-area-inset-top)+0.625rem)] pb-4 text-white shadow-sm sm:mx-0 sm:rounded-2xl sm:px-6 sm:pt-5 sm:pb-6">
        <div className="flex items-start justify-between gap-2">
          <p className="font-arabic-display min-w-0 truncate text-base leading-snug text-[#F0DFB8] sm:text-lg">
            {t.bismillah}
          </p>
          <div className="flex shrink-0 items-center gap-1.5">
            <SyncStatusBadge
              state={syncState}
              t={t}
              variant="header"
              tone="dark"
              onClick={onOpenSyncSettings}
            />
            <LanguageSwitcher
              value={lang}
              onChange={onChangeLang}
              variant="light-on-dark"
              size="mini"
            />
          </div>
        </div>

        <div className="mt-2.5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#CFE8E2]">
              <span>{t.home.greeting}</span>
              <span className="mx-1.5 opacity-60" aria-hidden="true">·</span>
              <span className="tabular-nums">{formatDate(today, lang)}</span>
            </p>
            <h2 className="mt-1 text-lg font-bold leading-snug text-white sm:text-2xl text-balance">
              {madrasahName}
            </h2>
          </div>
          <div className="flex shrink-0 items-center gap-2 text-xs text-[#D8EFEA] sm:flex-col sm:items-end sm:gap-0.5">
            <span>{formatMonth(currentMonth, lang)}</span>
            <span className="opacity-50 sm:hidden" aria-hidden="true">·</span>
            <span className="tabular-nums">
              {toLocaleDigits(monthPayments.length, lang)} {t.home.recordsThisMonth}
            </span>
          </div>
        </div>
      </section>

      {/* 4 Summary KPI Cards */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <button
          type="button"
          onClick={() => onOpenStudents({ classFilter: 'all' })}
          className="surface-card flex min-h-[112px] flex-col justify-between p-4 text-start transition-colors hover:border-[#A9CCC4] active:scale-[0.99]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#4D6A6A]">{t.home.totalStudents}</span>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E6F4F1] text-[#0F5C5C]">
              <Users className="h-4.5 w-4.5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-2xl font-bold text-[#102A2A] tabular-nums">
              {toLocaleDigits(totalStudents, lang)}
            </p>
            <p className="mt-0.5 text-xs text-[#4D6A6A] tabular-nums">
              {toLocaleDigits(CLASS_IDS.length, lang)} {t.students.classLabel}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenAttendance}
          className="surface-card flex min-h-[112px] flex-col justify-between p-4 text-start transition-colors hover:border-[#A9CCC4] active:scale-[0.99]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#4D6A6A]">{t.home.todayAttendance}</span>
            <svg width="42" height="42" className="shrink-0 -rotate-90" aria-hidden="true">
              <circle
                cx="21"
                cy="21"
                r={ringRadius}
                fill="none"
                stroke="#E6F4F1"
                strokeWidth="4"
              />
              <circle
                cx="21"
                cy="21"
                r={ringRadius}
                fill="none"
                stroke="#0F5C5C"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={ringCirc}
                strokeDashoffset={ringOffset}
              />
            </svg>
          </div>
          <div className="mt-2">
            <p className="text-2xl font-bold text-[#0F5C5C] tabular-nums">
              {toLocaleDigits(attendancePct, lang)}%
            </p>
            <p className="mt-0.5 text-xs text-[#4D6A6A] tabular-nums">
              {toLocaleDigits(presentToday, lang)}/{toLocaleDigits(totalStudents, lang)} {t.home.presentToday}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onOpenFees('receipts')}
          className="surface-card flex min-h-[112px] flex-col justify-between p-4 text-start transition-colors hover:border-[#A9CCC4] active:scale-[0.99]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#4D6A6A]">{t.home.monthlyCollection}</span>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E6F4F1] text-[#0F5C5C]">
              <Wallet className="h-4.5 w-4.5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-2xl font-bold text-[#102A2A] tabular-nums">
              {formatCurrency(monthlyCollection, lang)}
            </p>
            <p className="mt-0.5 text-xs text-[#4D6A6A] tabular-nums">
              {toLocaleDigits(monthPayments.length, lang)} {t.home.recordsThisMonth}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onOpenFees('due')}
          className="surface-card flex min-h-[112px] flex-col justify-between p-4 text-start transition-colors hover:border-[#E5B8B8] active:scale-[0.99]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#4D6A6A]">{t.home.totalDue}</span>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FDF2EC] text-[#B45309]">
              <AlertCircle className="h-4.5 w-4.5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-2xl font-bold text-[#B45309] tabular-nums">
              {formatCurrency(totalDue, lang)}
            </p>
            <p className="mt-0.5 text-xs text-[#4D6A6A] tabular-nums">
              {toLocaleDigits(dueStudents.length, lang)} {t.home.dueStudentsCount}
            </p>
          </div>
        </button>
      </section>

      {/* 4 Quick Action Buttons */}
      <section>
        <h3 className="mb-3 text-sm font-semibold text-[#102A2A]">{t.home.quickActions}</h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <button
            type="button"
            onClick={() => onOpenStudents({ openAdd: true })}
            className="flex min-h-[76px] flex-col items-center justify-center gap-2 rounded-2xl bg-[#0F5C5C] px-3 py-3.5 text-white transition-colors hover:bg-[#0A4343] active:scale-[0.98]"
          >
            <UserPlus className="h-5 w-5 shrink-0" />
            <span className="text-xs font-semibold text-center leading-tight">{t.home.actionAdmission}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenFees('collect')}
            className="surface-card flex min-h-[76px] flex-col items-center justify-center gap-2 px-3 py-3.5 text-[#0F5C5C] transition-colors hover:bg-[#EBF5F2] active:scale-[0.98]"
          >
            <Receipt className="h-5 w-5 shrink-0" />
            <span className="text-xs font-semibold text-[#102A2A] text-center leading-tight">
              {t.home.actionCollectFee}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenAttendance}
            className="surface-card flex min-h-[76px] flex-col items-center justify-center gap-2 px-3 py-3.5 text-[#0F5C5C] transition-colors hover:bg-[#EBF5F2] active:scale-[0.98]"
          >
            <ClipboardCheck className="h-5 w-5 shrink-0" />
            <span className="text-xs font-semibold text-[#102A2A] text-center leading-tight">
              {t.home.actionAttendance}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenNotices}
            className="surface-card flex min-h-[76px] flex-col items-center justify-center gap-2 px-3 py-3.5 text-[#0F5C5C] transition-colors hover:bg-[#EBF5F2] active:scale-[0.98]"
          >
            <Bell className="h-5 w-5 shrink-0" />
            <span className="text-xs font-semibold text-[#102A2A] text-center leading-tight">
              {t.home.actionNotice}
            </span>
          </button>
        </div>
      </section>

      {/* Main Split: Recent Notices + Class Breakdown */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Recent Notices Box */}
        <section className="surface-card p-5 lg:col-span-7">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EBF3F1]">
            <div className="flex items-center gap-2">
              <Bell className="h-4.5 w-4.5 text-[#0F5C5C]" />
              <h3 className="text-base font-bold text-[#102A2A]">{t.home.recentNotices}</h3>
            </div>
            <button
              type="button"
              onClick={onOpenNotices}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-xs font-semibold text-[#0F5C5C] hover:bg-[#EBF5F2] whitespace-nowrap"
            >
              <span>{t.home.viewAll}</span>
              <ChevronRight className={`h-3.5 w-3.5 ${lang === 'ar' ? 'rotate-180' : ''}`} />
            </button>
          </div>

          {recentNotices.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#4D6A6A]">{t.home.noNotices}</p>
          ) : (
            <div className="divide-y divide-[#EEF5F3]">
              {recentNotices.map((notice) => (
                <button
                  key={notice.id}
                  type="button"
                  onClick={() => setSelectedNotice(notice)}
                  className="flex w-full items-start justify-between gap-3 py-3.5 text-start transition-colors hover:bg-[#F7FBFA] -mx-2 px-2 rounded-lg"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#102A2A] line-clamp-1">{notice.title}</p>
                    <p className="mt-1 text-xs text-[#4D6A6A] line-clamp-2 leading-relaxed">
                      {notice.body}
                    </p>
                    <p className="mt-1.5 text-xs text-[#648282] tabular-nums">
                      {notice.priority && notice.priority !== 'normal' && (
                        <>
                          <span
                            className={`font-semibold ${
                              notice.priority === 'urgent' ? 'text-[#B91C1C]' : 'text-[#B45309]'
                            }`}
                          >
                            {t.noticePriorities[notice.priority]}
                          </span>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                        </>
                      )}
                      <span>{t.noticeCategories[notice.category]}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span>{formatDate(notice.date, lang)}</span>
                    </p>
                  </div>
                  <ChevronRight
                    className={`mt-1 h-4 w-4 shrink-0 text-[#8CA8A8] ${lang === 'ar' ? 'rotate-180' : ''}`}
                  />
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Class Overview */}
        <section className="surface-card p-5 lg:col-span-5">
          <div className="flex items-center gap-2 pb-3 border-b border-[#EBF3F1]">
            <CalendarCheck className="h-4.5 w-4.5 text-[#0F5C5C]" />
            <h3 className="text-base font-bold text-[#102A2A]">{t.home.classOverview}</h3>
          </div>
          <div className="divide-y divide-[#EEF5F3]">
            {CLASS_IDS.map((classId) => {
              const count = students.filter((s) => s.classId === classId).length;
              const pct = totalStudents > 0 ? Math.round((count / totalStudents) * 100) : 0;
              return (
                <button
                  key={classId}
                  type="button"
                  onClick={() => onOpenStudents({ classFilter: classId })}
                  className="flex min-h-[52px] w-full items-center justify-between gap-3 py-2.5 text-start hover:bg-[#F7FBFA] -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="font-medium text-[#102A2A] truncate">{t.classes[classId]}</span>
                      <span className="font-semibold text-[#0F5C5C] tabular-nums shrink-0">
                        {toLocaleDigits(count, lang)} {t.home.studentsUnit}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E6F4F1]">
                      <div
                        className="h-full rounded-full bg-[#0F5C5C]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Notice Detail Modal */}
      {selectedNotice && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          onClick={() => setSelectedNotice(null)}
        >
          <div
            className="animate-sheet-up w-full max-w-md rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#D7E5E2] sm:hidden" />
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#0F5C5C] tabular-nums">
                  {selectedNotice.priority && selectedNotice.priority !== 'normal' && (
                    <>
                      <span
                        className={`font-semibold ${
                          selectedNotice.priority === 'urgent' ? 'text-[#B91C1C]' : 'text-[#B45309]'
                        }`}
                      >
                        {t.noticePriorities[selectedNotice.priority]}
                      </span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                    </>
                  )}
                  <span>{t.noticeCategories[selectedNotice.category]}</span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span>{formatDate(selectedNotice.date, lang)}</span>
                </p>
                <h3 className="mt-1 text-lg font-bold text-[#102A2A]">{selectedNotice.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNotice(null)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#4D6A6A] hover:bg-[#EBF5F2]"
                aria-label={t.close}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-[#315050] whitespace-pre-line">
              {selectedNotice.body}
            </p>
            <button
              type="button"
              onClick={() => setSelectedNotice(null)}
              className="mt-6 min-h-[46px] w-full rounded-xl bg-[#0F5C5C] text-sm font-semibold text-white hover:bg-[#0A4343]"
            >
              {t.close}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
