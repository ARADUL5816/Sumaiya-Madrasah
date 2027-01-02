import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  LayoutDashboard,
  ScanLine,
  IdCard,
  FileBarChart2,
  History,
  RefreshCw,
  WifiOff,
  CheckCircle2,
  Clock,
  ShieldCheck,
  AlertCircle,
  Save,
} from 'lucide-react';
import type {
  AttendanceAuditLog,
  AttendanceStatus,
  Language,
  MadrasahProfile,
  OfflineScanQueueItem,
  QrAttendanceRecord,
  QrAttendanceSource,
  QrShiftConfig,
  ShiftId,
  Student,
  StudentQrToken,
  UserRole,
} from '../types';
import { formatDate, toLocaleDigits, type TranslationDict } from '../i18n';
import { getQrStrings } from '../i18n/qrStrings';
import { getTodayISO } from '../data/seed';
import {
  computeQrDashboardStats,
  formatScanTime,
  formatShortTimestamp,
} from '../utils/qrAttendance';
import { QrScannerPanel, type QrScanCommitOutcome } from './QrScannerPanel';
import { QrIdCardGenerator } from './QrIdCardGenerator';
import { QrReportsPanel } from './QrReportsPanel';

export type QrSubTab = 'dashboard' | 'scanner' | 'cards' | 'reports' | 'history';

interface QrAttendanceViewProps {
  lang: Language;
  t: TranslationDict;
  profile: MadrasahProfile;
  userRole: UserRole;
  students: Student[];
  tokens: Record<string, StudentQrToken>;
  records: Record<string, QrAttendanceRecord>;
  auditLogs: AttendanceAuditLog[];
  shiftConfig: QrShiftConfig;
  offlineQueue: OfflineScanQueueItem[];
  isOnline: boolean;
  syncingQueue: boolean;
  qrRulesPending: boolean;
  initialSubTab?: QrSubTab;
  onScanCommit: (params: {
    student: Student;
    shift: ShiftId;
    date: string;
    status: AttendanceStatus;
    source: QrAttendanceSource;
    tokenUsed?: string;
    allowOverwrite?: boolean;
  }) => Promise<QrScanCommitOutcome>;
  onFlushOfflineQueue: () => Promise<void>;
  onGenerateMissingTokens: () => void;
  onRevokeReissue: (student: Student) => void;
  onUpdateStudentPhoto: (student: Student, photoDataUrl?: string) => void;
  onSaveShiftConfig: (config: QrShiftConfig) => void;
  onBack?: () => void;
}

export const QrAttendanceView: React.FC<QrAttendanceViewProps> = ({
  lang,
  t,
  profile,
  userRole,
  students,
  tokens,
  records,
  auditLogs,
  shiftConfig,
  offlineQueue,
  isOnline,
  syncingQueue,
  qrRulesPending,
  initialSubTab = 'dashboard',
  onScanCommit,
  onFlushOfflineQueue,
  onGenerateMissingTokens,
  onRevokeReissue,
  onUpdateStudentPhoto,
  onSaveShiftConfig,
  onBack,
}) => {
  const qs = getQrStrings(lang);
  const isAdmin = userRole === 'admin';
  const canScan = isAdmin || userRole === 'teacher';

  const [subTab, setSubTab] = useState<QrSubTab>(initialSubTab);
  const [dashDate, setDashDate] = useState<string>(getTodayISO());
  const [shiftFilter, setShiftFilter] = useState<'all' | ShiftId>('all');

  // Shift config draft state (admin)
  const [cfgDraft, setCfgDraft] = useState<QrShiftConfig>(shiftConfig);
  const [cfgSavedToast, setCfgSavedToast] = useState(false);

  const stats = useMemo(
    () =>
      computeQrDashboardStats({
        date: dashDate,
        students,
        records,
        shiftConfig,
        shiftFilter,
      }),
    [dashDate, students, records, shiftConfig, shiftFilter],
  );

  const studentNameMap = useMemo(
    () => new Map(students.map((s) => [s.id, s.name])),
    [students],
  );

  const tabs: Array<{ id: QrSubTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'dashboard', label: qs.tabDashboard, icon: LayoutDashboard },
    { id: 'scanner', label: qs.tabScanner, icon: ScanLine },
    { id: 'cards', label: qs.tabCards, icon: IdCard },
    { id: 'reports', label: qs.tabReports, icon: FileBarChart2 },
    { id: 'history', label: qs.tabHistory, icon: History },
  ];

  const sourceBadge = (src: QrAttendanceSource) => {
    if (src === 'gate') return qs.sourceGate;
    if (src === 'classroom') return qs.sourceClassroom;
    return qs.sourceManual;
  };

  const statusBadgeStyle = (st: AttendanceStatus) => {
    if (st === 'present') return 'bg-[#E6F4F1] text-[#0F5C5C]';
    if (st === 'absent') return 'bg-red-50 text-[#B91C1C]';
    return 'bg-amber-50 text-[#B45309]';
  };

  const statusLabel = (st: AttendanceStatus) => {
    if (st === 'present') return qs.present;
    if (st === 'absent') return qs.absent;
    return qs.leave;
  };

  const actionLabel = (action: AttendanceAuditLog['action']) => {
    if (action === 'scan_create') return qs.actionScanCreate;
    if (action === 'manual_update') return qs.actionManualUpdate;
    if (action === 'token_issue') return qs.actionTokenIssue;
    return qs.actionTokenRevoke;
  };

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    onSaveShiftConfig(cfgDraft);
    setCfgSavedToast(true);
    window.setTimeout(() => setCfgSavedToast(false), 2600);
  };

  return (
    <div className="space-y-3.5 pb-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DFECE9] bg-white text-[#102A2A] hover:bg-[#EBF5F2]"
              aria-label={t.menu.backToMenu}
            >
              <ArrowLeft className={`h-4.5 w-4.5 ${lang === 'ar' ? 'rotate-180' : ''}`} />
            </button>
          )}
          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold text-[#102A2A] sm:text-xl">{qs.pageTitle}</h2>
            <p className="truncate text-xs text-[#4D6A6A]">{qs.pageSubtitle}</p>
          </div>
        </div>
      </div>

      {/* Offline Queue Banner */}
      {offlineQueue.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
            <WifiOff className="h-4 w-4 shrink-0 text-amber-700" />
            <span>
              {qs.offlinePendingTitle}: {toLocaleDigits(offlineQueue.length, lang)}
            </span>
          </div>
          {isOnline && (
            <button
              type="button"
              disabled={syncingQueue}
              onClick={() => void onFlushOfflineQueue()}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#0F5C5C] px-3 text-xs font-bold text-white disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncingQueue ? 'animate-spin' : ''}`} />
              <span>{syncingQueue ? qs.syncing : qs.syncNow}</span>
            </button>
          )}
        </div>
      )}

      {/* Subtle Firestore Rules Reminder (only if cloud returned permission-denied on new QR collections) */}
      {qrRulesPending && (
        <div className="flex items-start gap-2 rounded-xl border border-[#CEE0DC] bg-[#EBF5F2] px-3.5 py-2.5 text-[11px] text-[#315050]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#0F5C5C]" />
          <span>{qs.rulesNotice}</span>
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-[#DFECE9] bg-white p-1.5">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#0F5C5C] text-white'
                  : 'text-[#315050] hover:bg-[#EBF5F2]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* DASHBOARD TAB */}
      {subTab === 'dashboard' && (
        <div className="space-y-3.5">
          {/* Date & Shift Filter */}
          <div className="surface-card grid grid-cols-1 gap-2.5 p-3.5 sm:grid-cols-2">
            <div>
              <label htmlFor="qr-dash-date" className="mb-1 block text-xs font-semibold text-[#315050]">
                {qs.selectDate}
              </label>
              <input
                id="qr-dash-date"
                type="date"
                value={dashDate}
                onChange={(e) => setDashDate(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-[#CEE0DC] bg-[#F7FBFA] px-3 text-sm font-medium text-[#102A2A] tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="qr-dash-shift" className="mb-1 block text-xs font-semibold text-[#315050]">
                {qs.selectShift}
              </label>
              <select
                id="qr-dash-shift"
                value={shiftFilter}
                onChange={(e) => setShiftFilter(e.target.value as 'all' | ShiftId)}
                className="min-h-[42px] w-full rounded-xl border border-[#CEE0DC] bg-[#F7FBFA] px-3 text-sm font-medium text-[#102A2A]"
              >
                <option value="all">{qs.allShifts}</option>
                <option value="shift1">{qs.shift1} ({qs.shift1Hint})</option>
                <option value="shift2">{qs.shift2} ({qs.shift2Hint})</option>
              </select>
            </div>
          </div>

          {/* 4 KPI Cards */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="surface-card p-3.5">
              <p className="text-xs font-medium text-[#4D6A6A]">{qs.totalStudents}</p>
              <p className="mt-1 text-2xl font-bold text-[#102A2A] tabular-nums">
                {toLocaleDigits(stats.totalStudents, lang)}
              </p>
              <p className="text-[11px] text-[#4D6A6A] tabular-nums">{formatDate(dashDate, lang)}</p>
            </div>
            <div className="surface-card p-3.5">
              <p className="text-xs font-medium text-[#4D6A6A]">{qs.present}</p>
              <p className="mt-1 text-2xl font-bold text-[#0F5C5C] tabular-nums">
                {toLocaleDigits(stats.present, lang)}
              </p>
              <p className="text-[11px] font-semibold text-[#0F5C5C] tabular-nums">
                {toLocaleDigits(stats.rate, lang)}% {qs.rateLabel}
              </p>
            </div>
            <div className="surface-card p-3.5">
              <p className="text-xs font-medium text-[#4D6A6A]">{qs.absent}</p>
              <p className="mt-1 text-2xl font-bold text-[#B91C1C] tabular-nums">
                {toLocaleDigits(stats.absent, lang)}
              </p>
              <p className="text-[11px] text-[#4D6A6A] tabular-nums">
                {qs.unmarked}: {toLocaleDigits(stats.unmarked, lang)}
              </p>
            </div>
            <div className="surface-card p-3.5">
              <p className="text-xs font-medium text-[#4D6A6A]">{qs.leave}</p>
              <p className="mt-1 text-2xl font-bold text-[#B45309] tabular-nums">
                {toLocaleDigits(stats.leave, lang)}
              </p>
              <p className="text-[11px] text-[#4D6A6A]">
                {offlineQueue.length === 0 ? qs.onlineSynced : `${toLocaleDigits(offlineQueue.length, lang)} pending`}
              </p>
            </div>
          </div>

          {/* Shift-wise Breakdown */}
          <div className="space-y-2">
            <h3 className="px-1 text-xs font-bold text-[#315050]">{qs.shiftBreakdown}</h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {(['shift1', 'shift2'] as ShiftId[]).map((sh) => {
                const sb = stats.byShift[sh];
                return (
                  <div key={sh} className="surface-card space-y-2 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-[#0A4343]">
                          {sh === 'shift1' ? qs.shift1 : qs.shift2}
                        </p>
                        <p className="text-[11px] text-[#4D6A6A]">
                          {sh === 'shift1' ? shiftConfig.shift1Time : shiftConfig.shift2Time} ·{' '}
                          {sh === 'shift1' ? qs.shift1Hint : qs.shift2Hint}
                        </p>
                      </div>
                      <span className="rounded-lg bg-[#E6F4F1] px-2.5 py-1 text-xs font-bold text-[#0F5C5C] tabular-nums">
                        {toLocaleDigits(sb.rate, lang)}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#EBF5F2]">
                      <div
                        className="h-full rounded-full bg-[#0F5C5C] transition-all"
                        style={{ width: `${Math.min(100, sb.rate)}%` }}
                      />
                    </div>
                    <div className="grid grid-cols-4 gap-1 text-center text-[11px] tabular-nums">
                      <span className="font-semibold text-[#102A2A]">{qs.totalStudents}: {toLocaleDigits(sb.totalStudents, lang)}</span>
                      <span className="font-semibold text-[#0F5C5C]">{qs.present}: {toLocaleDigits(sb.present, lang)}</span>
                      <span className="font-semibold text-[#B91C1C]">{qs.absent}: {toLocaleDigits(sb.absent, lang)}</span>
                      <span className="font-semibold text-[#B45309]">{qs.leave}: {toLocaleDigits(sb.leave, lang)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Class-wise Breakdown */}
          <div className="surface-card overflow-hidden">
            <div className="border-b border-[#EEF5F3] px-4 py-2.5">
              <h3 className="text-xs font-bold text-[#315050]">{qs.classBreakdown}</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#F7FBFA] text-[#4D6A6A]">
                  <tr>
                    <th className="px-3 py-2 text-start">{t.students.classLabel}</th>
                    <th className="px-2 py-2 text-center">{qs.totalStudents}</th>
                    <th className="px-2 py-2 text-center">{qs.present}</th>
                    <th className="px-2 py-2 text-center">{qs.absent}</th>
                    <th className="px-2 py-2 text-center">{qs.leave}</th>
                    <th className="px-3 py-2 text-center">{qs.rateLabel}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF5F3]">
                  {stats.byClass.map((c) => (
                    <tr key={c.classId}>
                      <td className="px-3 py-2 font-semibold text-[#102A2A]">
                        {t.classes[c.classId]}
                        <span className="ms-1.5 text-[10px] font-normal text-[#648282]">
                          ({c.shift === 'shift1' ? qs.shift1 : qs.shift2})
                        </span>
                      </td>
                      <td className="px-2 py-2 text-center tabular-nums">{toLocaleDigits(c.totalStudents, lang)}</td>
                      <td className="px-2 py-2 text-center font-bold text-[#0F5C5C] tabular-nums">{toLocaleDigits(c.present, lang)}</td>
                      <td className="px-2 py-2 text-center font-bold text-[#B91C1C] tabular-nums">{toLocaleDigits(c.absent, lang)}</td>
                      <td className="px-2 py-2 text-center font-bold text-[#B45309] tabular-nums">{toLocaleDigits(c.leave, lang)}</td>
                      <td className="px-3 py-2 text-center font-bold tabular-nums">{toLocaleDigits(c.rate, lang)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Scanned Students List */}
          <div className="surface-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#EEF5F3] px-4 py-2.5">
              <h3 className="text-xs font-bold text-[#315050]">
                {qs.scannedTodayList} ({toLocaleDigits(stats.scannedRecords.length, lang)})
              </h3>
              {canScan && (
                <button
                  type="button"
                  onClick={() => setSubTab('scanner')}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#0F5C5C] px-2.5 py-1 text-[11px] font-bold text-white"
                >
                  <ScanLine className="h-3.5 w-3.5" />
                  <span>{qs.tabScanner}</span>
                </button>
              )}
            </div>
            {stats.scannedRecords.length === 0 ? (
              <div className="px-6 py-8 text-center text-xs text-[#4D6A6A]">{qs.noScansYet}</div>
            ) : (
              <div className="divide-y divide-[#EEF5F3]">
                {stats.scannedRecords.map(({ record, student }) => (
                  <div key={record.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#102A2A]">{student.name}</p>
                      <p className="truncate text-[11px] text-[#4D6A6A] tabular-nums">
                        {t.classes[student.classId]} · {qs.rollLabel} {toLocaleDigits(student.roll, lang)} ·{' '}
                        {record.shift === 'shift1' ? qs.shift1 : qs.shift2} · {sourceBadge(record.source)}
                      </p>
                    </div>
                    <div className="shrink-0 text-end">
                      <span className={`inline-block rounded-lg px-2 py-0.5 text-[11px] font-bold ${statusBadgeStyle(record.status)}`}>
                        {statusLabel(record.status)}
                      </span>
                      <p className="mt-0.5 flex items-center justify-end gap-1 text-[10px] text-[#4D6A6A] tabular-nums">
                        <Clock className="h-3 w-3" />
                        {formatScanTime(record.scannedAt, lang)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SCANNER TAB */}
      {subTab === 'scanner' && (
        <QrScannerPanel
          lang={lang}
          t={t}
          qs={qs}
          userRole={userRole}
          students={students}
          tokens={tokens}
          records={records}
          shiftConfig={shiftConfig}
          isOnline={isOnline}
          onScanCommit={onScanCommit}
        />
      )}

      {/* ID CARDS TAB */}
      {subTab === 'cards' && (
        <QrIdCardGenerator
          lang={lang}
          t={t}
          qs={qs}
          profile={profile}
          students={students}
          tokens={tokens}
          shiftConfig={shiftConfig}
          canManage={isAdmin}
          onGenerateMissingTokens={onGenerateMissingTokens}
          onRevokeReissue={onRevokeReissue}
          onUpdateStudentPhoto={onUpdateStudentPhoto}
        />
      )}

      {/* REPORTS TAB */}
      {subTab === 'reports' && (
        <QrReportsPanel
          lang={lang}
          t={t}
          qs={qs}
          profile={profile}
          students={students}
          records={records}
          shiftConfig={shiftConfig}
        />
      )}

      {/* HISTORY & SHIFT CONFIG TAB (Admin Only) */}
      {subTab === 'history' && (
        <div className="space-y-4">
          {!isAdmin ? (
            <div className="surface-card flex flex-col items-center gap-2 px-6 py-10 text-center">
              <ShieldCheck className="h-8 w-8 text-[#0F5C5C]" />
              <p className="text-sm font-semibold text-[#102A2A]">{qs.adminOnlyHistory}</p>
            </div>
          ) : (
            <>
              {/* Shift Configuration Form */}
              <form onSubmit={handleSaveConfig} className="surface-card space-y-3 p-4">
                <h3 className="text-sm font-bold text-[#0A4343]">{qs.hifzShiftSetting}</h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#315050]">
                      {t.classes.hifz} → {qs.selectShift}
                    </label>
                    <select
                      value={cfgDraft.hifzShift}
                      onChange={(e) => setCfgDraft({ ...cfgDraft, hifzShift: e.target.value as ShiftId })}
                      className="min-h-[42px] w-full rounded-xl border border-[#CEE0DC] bg-[#F7FBFA] px-3 text-sm font-medium text-[#102A2A]"
                    >
                      <option value="shift1">{qs.shift1}</option>
                      <option value="shift2">{qs.shift2}</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#315050]">
                      {qs.academicYearLabel}
                    </label>
                    <input
                      type="text"
                      value={cfgDraft.academicYear}
                      onChange={(e) => setCfgDraft({ ...cfgDraft, academicYear: e.target.value })}
                      className="min-h-[42px] w-full rounded-xl border border-[#CEE0DC] bg-[#F7FBFA] px-3 text-sm text-[#102A2A] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#315050]">
                      {qs.shift1} ({qs.shiftTimeLabel})
                    </label>
                    <input
                      type="text"
                      value={cfgDraft.shift1Time}
                      onChange={(e) => setCfgDraft({ ...cfgDraft, shift1Time: e.target.value })}
                      className="min-h-[42px] w-full rounded-xl border border-[#CEE0DC] bg-[#F7FBFA] px-3 text-sm text-[#102A2A]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#315050]">
                      {qs.shift2} ({qs.shiftTimeLabel})
                    </label>
                    <input
                      type="text"
                      value={cfgDraft.shift2Time}
                      onChange={(e) => setCfgDraft({ ...cfgDraft, shift2Time: e.target.value })}
                      className="min-h-[42px] w-full rounded-xl border border-[#CEE0DC] bg-[#F7FBFA] px-3 text-sm text-[#102A2A]"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#0F5C5C] px-4 text-xs font-bold text-white hover:bg-[#0A4343]"
                  >
                    <Save className="h-4 w-4" />
                    <span>{qs.saveConfig}</span>
                  </button>
                  {cfgSavedToast && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F5C5C]">
                      <CheckCircle2 className="h-4 w-4" />
                      {qs.configSaved}
                    </span>
                  )}
                </div>
              </form>

              {/* Immutable Audit Log */}
              <div className="surface-card overflow-hidden">
                <div className="border-b border-[#EEF5F3] px-4 py-3">
                  <h3 className="text-sm font-bold text-[#0A4343]">
                    {qs.auditTitle} ({toLocaleDigits(auditLogs.length, lang)})
                  </h3>
                </div>
                {auditLogs.length === 0 ? (
                  <p className="px-6 py-10 text-center text-xs text-[#4D6A6A]">{qs.auditEmpty}</p>
                ) : (
                  <div className="divide-y divide-[#EEF5F3]">
                    {auditLogs.slice(0, 150).map((log) => (
                      <div key={log.id} className="flex flex-col gap-1 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#102A2A]">
                            {actionLabel(log.action)} — {studentNameMap.get(log.studentId) ?? log.studentId}
                          </p>
                          <p className="text-[11px] text-[#4D6A6A] tabular-nums">
                            {log.actorUsername} ({log.actorRole}) · {log.deviceInfo}
                            {log.previousStatus ? ` · ${log.previousStatus} → ${log.newStatus}` : log.newStatus ? ` · ${log.newStatus}` : ''}
                            {log.note ? ` · ${log.note}` : ''}
                          </p>
                        </div>
                        <span className="shrink-0 text-[10px] font-medium text-[#648282] tabular-nums">
                          {formatShortTimestamp(log.timestamp, lang)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
