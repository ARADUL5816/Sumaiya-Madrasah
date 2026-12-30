import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  UserPlus,
  Phone,
  Pencil,
  Trash2,
  X,
  Check,
  CheckCheck,
  Clock,
  Save,
  CheckCircle2,
  Wallet,
  Printer,
} from 'lucide-react';
import type {
  AttendanceStatus,
  Language,
  MadrasahProfile,
  PaymentMethod,
  SalaryPayment,
  StaffAttendanceMap,
  StaffMember,
} from '../types';
import {
  formatCurrency,
  formatDate,
  formatMonth,
  toLocaleDigits,
  type TranslationDict,
} from '../i18n';
import { getCurrentMonthISO, getTodayISO } from '../data/seed';
import { MadrasahHeaderBanner } from './MadrasahHeaderBanner';
import { PrintPreviewModal } from './PrintPreviewModal';
import { ReadOnlyBanner } from './ReadOnlyBanner';

interface StaffViewProps {
  lang: Language;
  t: TranslationDict;
  profile: MadrasahProfile;
  staff: StaffMember[];
  staffAttendance: StaffAttendanceMap;
  salaryPayments: SalaryPayment[];
  onAddStaff: (member: Omit<StaffMember, 'id'>) => void;
  onUpdateStaff: (member: StaffMember) => void;
  onDeleteStaff: (id: string) => void;
  onSaveAttendance: (date: string, records: Record<string, AttendanceStatus>) => void;
  onAddSalaryPayment: (payment: Omit<SalaryPayment, 'id'>) => void;
  onDeleteSalaryPayment: (id: string) => void;
  onBack: () => void;
  readOnly?: boolean;
}

const PAYMENT_METHODS: PaymentMethod[] = ['cash', 'bkash', 'nagad', 'bank'];

export const StaffView: React.FC<StaffViewProps> = ({
  lang,
  t,
  profile,
  staff,
  staffAttendance,
  salaryPayments,
  onAddStaff,
  onUpdateStaff,
  onDeleteStaff,
  onSaveAttendance,
  onAddSalaryPayment,
  onDeleteSalaryPayment,
  onBack,
  readOnly = false,
}) => {
  const [tab, setTab] = useState<'directory' | 'attendance' | 'salary'>('directory');

  // Register / Edit Modal state
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [name, setName] = useState('');
  const [designation, setDesignation] = useState('');
  const [phone, setPhone] = useState('');
  const [monthlySalary, setMonthlySalary] = useState('10000');
  const [joiningDate, setJoiningDate] = useState(getTodayISO());
  const [leaveQuota, setLeaveQuota] = useState('12');
  const [formError, setFormError] = useState('');
  const [deletingStaffId, setDeletingStaffId] = useState<string | null>(null);

  // Attendance state
  const [attDate, setAttDate] = useState(getTodayISO());
  const [attDraft, setAttDraft] = useState<Record<string, AttendanceStatus>>({});
  const [attSaved, setAttSaved] = useState(false);

  // Salary state
  const [salaryMonth, setSalaryMonth] = useState(getCurrentMonthISO());
  const [salStaffId, setSalStaffId] = useState('');
  const [salAmount, setSalAmount] = useState('');
  const [salMethod, setSalMethod] = useState<PaymentMethod>('cash');
  const [salNote, setSalNote] = useState('');
  const [salError, setSalError] = useState('');
  const [salSaved, setSalSaved] = useState(false);
  const [deletingSalaryId, setDeletingSalaryId] = useState<string | null>(null);
  const [printingSalary, setPrintingSalary] = useState<SalaryPayment | null>(null);

  const madrasahName = lang === 'ar' ? profile.nameAr : lang === 'en' ? profile.nameEn : profile.nameBn;

  const currentYear = String(new Date().getFullYear());

  // Sync draft attendance when date or records change
  useEffect(() => {
    const dayMap = staffAttendance[attDate] ?? {};
    const initial: Record<string, AttendanceStatus> = {};
    for (const m of staff) {
      if (dayMap[m.id]) initial[m.id] = dayMap[m.id];
    }
    setAttDraft(initial);
    setAttSaved(false);
  }, [attDate, staffAttendance, staff]);

  // Compute leave days used in the current year from saved staffAttendance
  const usedLeaveByStaff = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const [dateKey, dayRecords] of Object.entries(staffAttendance)) {
      if (!dateKey.startsWith(currentYear)) continue;
      for (const [sid, status] of Object.entries(dayRecords)) {
        if (status === 'leave') {
          counts[sid] = (counts[sid] ?? 0) + 1;
        }
      }
    }
    return counts;
  }, [staffAttendance, currentYear]);

  // Salary calculations for selected month
  const monthSalaryPayments = useMemo(
    () =>
      salaryPayments
        .filter((p) => p.month === salaryMonth)
        .sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0)),
    [salaryPayments, salaryMonth],
  );

  const paidByStaffThisMonth = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of monthSalaryPayments) {
      map[p.staffId] = (map[p.staffId] ?? 0) + p.amount;
    }
    return map;
  }, [monthSalaryPayments]);

  const payrollTotals = useMemo(() => {
    const totalPayroll = staff.reduce((sum, m) => sum + m.monthlySalary, 0);
    const totalPaid = monthSalaryPayments.reduce((sum, p) => sum + p.amount, 0);
    const remaining = Math.max(0, totalPayroll - totalPaid);
    return { totalPayroll, totalPaid, remaining };
  }, [staff, monthSalaryPayments]);

  // Attendance summary counts
  const attCounts = useMemo(() => {
    let present = 0;
    let absent = 0;
    let leave = 0;
    for (const m of staff) {
      const st = attDraft[m.id];
      if (st === 'present') present += 1;
      else if (st === 'absent') absent += 1;
      else if (st === 'leave') leave += 1;
    }
    const marked = present + absent + leave;
    const rate = marked > 0 ? Math.round((present / marked) * 100) : 0;
    return { present, absent, leave, rate };
  }, [staff, attDraft]);

  const openAddModal = () => {
    if (readOnly) return;
    setEditing(null);
    setName('');
    setDesignation('');
    setPhone('');
    setMonthlySalary('10000');
    setJoiningDate(getTodayISO());
    setLeaveQuota('12');
    setFormError('');
    setShowForm(true);
  };

  const openEditModal = (member: StaffMember) => {
    if (readOnly) return;
    setEditing(member);
    setName(member.name);
    setDesignation(member.designation);
    setPhone(member.phone);
    setMonthlySalary(String(member.monthlySalary));
    setJoiningDate(member.joiningDate);
    setLeaveQuota(String(member.leaveQuota));
    setFormError('');
    setShowForm(true);
  };

  const handleSaveStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    if (!name.trim() || !designation.trim() || !phone.trim()) {
      setFormError(t.staff.requiredError);
      return;
    }
    const payload = {
      name: name.trim(),
      designation: designation.trim(),
      phone: phone.trim(),
      monthlySalary: Math.max(0, Number(monthlySalary) || 0),
      joiningDate: joiningDate || getTodayISO(),
      leaveQuota: Math.max(0, Number(leaveQuota) || 12),
    };
    if (editing) {
      onUpdateStaff({ ...editing, ...payload });
    } else {
      onAddStaff(payload);
    }
    setShowForm(false);
  };

  const handleMarkAllPresent = () => {
    if (readOnly) return;
    const next: Record<string, AttendanceStatus> = {};
    for (const m of staff) next[m.id] = 'present';
    setAttDraft(next);
    setAttSaved(false);
  };

  const handleSaveAttendance = () => {
    if (readOnly) return;
    onSaveAttendance(attDate, attDraft);
    setAttSaved(true);
    window.setTimeout(() => setAttSaved(false), 3000);
  };

  const jumpToPaySalary = (member: StaffMember) => {
    if (readOnly) return;
    setSalStaffId(member.id);
    setSalAmount(String(member.monthlySalary));
    setSalNote('');
    setSalError('');
    setSalSaved(false);
    setTab('salary');
  };

  const handleRecordSalary = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    const numeric = Number(salAmount);
    if (!salStaffId || !numeric || Number.isNaN(numeric) || numeric <= 0) {
      setSalError(t.staff.salaryError);
      return;
    }
    setSalError('');
    onAddSalaryPayment({
      staffId: salStaffId,
      month: salaryMonth,
      amount: Math.round(numeric),
      method: salMethod,
      date: getTodayISO(),
      note: salNote.trim() || undefined,
    });
    setSalNote('');
    setSalSaved(true);
    window.setTimeout(() => setSalSaved(false), 3000);
  };

  const selectedSalStaff = staff.find((m) => m.id === salStaffId);
  const alreadyPaidSal = Boolean(salStaffId && (paidByStaffThisMonth[salStaffId] ?? 0) >= (selectedSalStaff?.monthlySalary ?? Infinity));

  return (
    <div className="animate-fade-up space-y-4 pb-6">
      {/* Header */}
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
            <h2 className="text-lg font-bold text-[#102A2A] sm:text-xl truncate">{t.staff.title}</h2>
            <p className="text-xs text-[#4D6A6A] tabular-nums">
              {t.staff.totalStaff}: {toLocaleDigits(staff.length, lang)} · {t.staff.subtitle}
            </p>
          </div>
        </div>
        {!readOnly && (
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#0F5C5C] px-4 text-xs font-semibold text-white hover:bg-[#0A4343] whitespace-nowrap shrink-0"
          >
            <UserPlus className="h-4 w-4" />
            <span>{t.staff.addNew}</span>
          </button>
        )}
      </div>

      {readOnly && <ReadOnlyBanner lang={lang} />}

      {/* 3 Segmented Tabs */}
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#E4F0ED] p-1">
        {(['directory', 'attendance', 'salary'] as const).map((key) => {
          const active = tab === key;
          const label =
            key === 'directory'
              ? t.staff.tabDirectory
              : key === 'attendance'
                ? t.staff.tabAttendance
                : t.staff.tabSalary;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`min-h-[42px] rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap truncate ${
                active ? 'bg-white text-[#0F5C5C] shadow-xs' : 'text-[#315050]'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Directory & Leave Balance */}
      {tab === 'directory' && (
        staff.length === 0 ? (
          <div className="surface-card px-6 py-12 text-center">
            <p className="text-base font-bold text-[#102A2A]">{t.staff.emptyTitle}</p>
            <p className="mt-1 text-sm text-[#4D6A6A]">{t.staff.emptyBody}</p>
            {!readOnly && (
              <button
                type="button"
                onClick={openAddModal}
                className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0F5C5C] px-5 text-sm font-semibold text-white"
              >
                <UserPlus className="h-4 w-4" />
                <span>{t.staff.addNew}</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {staff.map((member) => {
              const used = usedLeaveByStaff[member.id] ?? 0;
              const remaining = Math.max(0, member.leaveQuota - used);
              const isPaidCurrent = (paidByStaffThisMonth[member.id] ?? 0) >= member.monthlySalary;

              return (
                <article key={member.id} className="surface-card p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-[#102A2A] truncate">{member.name}</h3>
                      <p className="mt-0.5 text-xs font-medium text-[#0F5C5C]">{member.designation}</p>
                      <p className="mt-1 text-xs text-[#4D6A6A] tabular-nums">
                        <span dir="ltr" className="inline-block tabular-nums">{member.phone}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{t.staff.joinedLabel}: {formatDate(member.joiningDate, lang)}</span>
                      </p>
                    </div>
                    <div className="text-end shrink-0">
                      <p className="text-sm font-bold text-[#102A2A] tabular-nums">
                        {formatCurrency(member.monthlySalary, lang)}
                      </p>
                      <p className={`mt-0.5 text-xs font-semibold ${isPaidCurrent ? 'text-[#0F5C5C]' : 'text-[#B45309]'}`}>
                        {isPaidCurrent ? t.staff.paidStatus : t.staff.dueStatus}
                      </p>
                    </div>
                  </div>

                  {/* Leave Balance Strip */}
                  <div className="mt-3 rounded-xl bg-[#F4F8F7] px-3 py-2 text-xs text-[#315050] tabular-nums">
                    <span className="font-semibold text-[#102A2A]">{t.staff.leaveBalanceTitle}: </span>
                    <span>{t.staff.usedLeave} {toLocaleDigits(used, lang)}</span>
                    <span className="mx-1.5 opacity-60" aria-hidden="true">·</span>
                    <span className={`font-semibold ${remaining <= 2 ? 'text-[#B45309]' : 'text-[#0F5C5C]'}`}>
                      {t.staff.remainingLeave} {toLocaleDigits(remaining, lang)}/{toLocaleDigits(member.leaveQuota, lang)} {t.staff.daysUnit}
                    </span>
                  </div>

                  {/* Actions */}
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#EEF5F3] pt-3">
                    <div className="flex items-center gap-1.5">
                      <a
                        href={`tel:${member.phone.replace(/[^\d+]/g, '')}`}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#EBF5F2] px-3 text-xs font-semibold text-[#0F5C5C] hover:bg-[#DAEBE6] whitespace-nowrap"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        <span>{t.staff.callAction}</span>
                      </a>
                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() => jumpToPaySalary(member)}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#EBF5F2] px-3 text-xs font-semibold text-[#102A2A] hover:bg-[#DAEBE6] whitespace-nowrap"
                        >
                          <Wallet className="h-3.5 w-3.5 text-[#0F5C5C]" />
                          <span>{t.staff.paySalaryAction}</span>
                        </button>
                      )}
                    </div>
                    {!readOnly && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(member)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-[#4D6A6A] hover:bg-[#EBF5F2] hover:text-[#0F5C5C]"
                          aria-label={t.edit}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingStaffId(member.id)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-[#4D6A6A] hover:bg-red-50 hover:text-red-600"
                          aria-label={t.delete}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )
      )}

      {/* Tab 2: Daily Attendance */}
      {tab === 'attendance' && (
        <div className="space-y-4">
          <div className="surface-card space-y-3.5 p-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="flex-1 min-w-[180px]">
                <label htmlFor="staff-att-date" className="mb-1 block text-xs font-semibold text-[#315050]">
                  {t.staff.selectDate}
                </label>
                <input
                  id="staff-att-date"
                  type="date"
                  value={attDate}
                  onChange={(e) => setAttDate(e.target.value)}
                  className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F7FBFA] px-3.5 text-sm font-medium text-[#102A2A] tabular-nums focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                />
              </div>
              {!readOnly && staff.length > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllPresent}
                  className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl bg-[#E6F4F1] px-4 text-xs font-semibold text-[#0F5C5C] hover:bg-[#D3EAE4] whitespace-nowrap"
                >
                  <CheckCheck className="h-4 w-4" />
                  <span>{t.staff.markAllPresent}</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-4 gap-2 border-t border-[#EEF5F3] pt-3 text-center">
              <div>
                <p className="text-lg font-bold text-[#0F5C5C] tabular-nums">{toLocaleDigits(attCounts.present, lang)}</p>
                <p className="text-[11px] font-medium text-[#4D6A6A]">{t.staff.present}</p>
              </div>
              <div>
                <p className="text-lg font-bold text-[#B91C1C] tabular-nums">{toLocaleDigits(attCounts.absent, lang)}</p>
                <p className="text-[11px] font-medium text-[#4D6A6A]">{t.staff.absent}</p>
              </div>
              <div>
                <p className="text-lg font-bold text-[#B45309] tabular-nums">{toLocaleDigits(attCounts.leave, lang)}</p>
                <p className="text-[11px] font-medium text-[#4D6A6A]">{t.staff.leave}</p>
              </div>
              <div>
                <p className="text-lg font-bold text-[#102A2A] tabular-nums">{toLocaleDigits(attCounts.rate, lang)}%</p>
                <p className="text-[11px] font-medium text-[#4D6A6A]">{t.staff.rateLabel}</p>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            {staff.map((member) => {
              const current = attDraft[member.id];
              const used = usedLeaveByStaff[member.id] ?? 0;
              const remaining = Math.max(0, member.leaveQuota - used);

              return (
                <div
                  key={member.id}
                  className="surface-card flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#102A2A] truncate">{member.name}</p>
                    <p className="text-xs text-[#4D6A6A] tabular-nums">
                      <span>{member.designation}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span>
                        {t.staff.remainingLeave}: {toLocaleDigits(remaining, lang)} {t.staff.daysUnit}
                      </span>
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-2 sm:shrink-0" role="group" aria-label={member.name}>
                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => {
                        if (readOnly) return;
                        setAttDraft((prev) => ({ ...prev, [member.id]: 'present' }));
                        setAttSaved(false);
                      }}
                      aria-pressed={current === 'present'}
                      className={`flex min-h-[44px] items-center justify-center gap-1 rounded-xl px-2.5 text-xs font-semibold transition-colors whitespace-nowrap disabled:cursor-default ${
                        current === 'present' ? 'bg-[#0F5C5C] text-white' : 'bg-[#F1F6F5] text-[#315050] disabled:opacity-60'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5 shrink-0" />
                      <span>{t.staff.present}</span>
                    </button>

                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => {
                        if (readOnly) return;
                        setAttDraft((prev) => ({ ...prev, [member.id]: 'absent' }));
                        setAttSaved(false);
                      }}
                      aria-pressed={current === 'absent'}
                      className={`flex min-h-[44px] items-center justify-center gap-1 rounded-xl px-2.5 text-xs font-semibold transition-colors whitespace-nowrap disabled:cursor-default ${
                        current === 'absent' ? 'bg-[#B91C1C] text-white' : 'bg-[#F1F6F5] text-[#315050] disabled:opacity-60'
                      }`}
                    >
                      <X className="h-3.5 w-3.5 shrink-0" />
                      <span>{t.staff.absent}</span>
                    </button>

                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => {
                        if (readOnly) return;
                        setAttDraft((prev) => ({ ...prev, [member.id]: 'leave' }));
                        setAttSaved(false);
                      }}
                      aria-pressed={current === 'leave'}
                      className={`flex min-h-[44px] items-center justify-center gap-1 rounded-xl px-2.5 text-xs font-semibold transition-colors whitespace-nowrap disabled:cursor-default ${
                        current === 'leave' ? 'bg-[#B45309] text-white' : 'bg-[#F1F6F5] text-[#315050] disabled:opacity-60'
                      }`}
                    >
                      <Clock className="h-3.5 w-3.5 shrink-0" />
                      <span>{t.staff.leave}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {attSaved && (
            <div className="flex items-center justify-center gap-2 rounded-xl bg-[#E6F4F1] px-4 py-3 text-sm font-semibold text-[#0F5C5C]" role="status">
              <CheckCircle2 className="h-4.5 w-4.5 shrink-0" />
              <span>{t.staff.attendanceSaved}</span>
            </div>
          )}

          {!readOnly && staff.length > 0 && (
            <button
              type="button"
              onClick={handleSaveAttendance}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F5C5C] text-base font-semibold text-white hover:bg-[#0A4343]"
            >
              <Save className="h-5 w-5" />
              <span>{t.staff.saveAttendance}</span>
            </button>
          )}
        </div>
      )}

      {/* Tab 3: Salary Payment Log */}
      {tab === 'salary' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-semibold text-[#315050]">{formatMonth(salaryMonth, lang)}</p>
            <input
              type="month"
              value={salaryMonth}
              onChange={(e) => setSalaryMonth(e.target.value)}
              aria-label={t.staff.salaryMonthLabel}
              className="min-h-[42px] rounded-xl border border-[#CEE0DC] bg-white px-3 text-xs font-semibold text-[#102A2A] tabular-nums focus:border-[#0F5C5C] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="surface-card p-3.5 text-center">
              <p className="text-[11px] font-medium text-[#4D6A6A]">{t.staff.totalPayroll}</p>
              <p className="mt-1 text-base font-bold text-[#102A2A] tabular-nums">
                {formatCurrency(payrollTotals.totalPayroll, lang)}
              </p>
            </div>
            <div className="surface-card p-3.5 text-center">
              <p className="text-[11px] font-medium text-[#4D6A6A]">{t.staff.salaryPaidTotal}</p>
              <p className="mt-1 text-base font-bold text-[#0F5C5C] tabular-nums">
                {formatCurrency(payrollTotals.totalPaid, lang)}
              </p>
            </div>
            <div className="surface-card p-3.5 text-center">
              <p className="text-[11px] font-medium text-[#4D6A6A]">{t.staff.salaryDueTotal}</p>
              <p className="mt-1 text-base font-bold text-[#B45309] tabular-nums">
                {formatCurrency(payrollTotals.remaining, lang)}
              </p>
            </div>
          </div>

          {/* Pay Salary Form */}
          {!readOnly && (
          <form onSubmit={handleRecordSalary} className="surface-card space-y-3.5 p-4 sm:p-5">
            <div>
              <label htmlFor="sal-staff" className="mb-1 block text-xs font-semibold text-[#315050]">
                {t.staff.selectStaff} *
              </label>
              <select
                id="sal-staff"
                value={salStaffId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSalStaffId(id);
                  const found = staff.find((m) => m.id === id);
                  if (found) setSalAmount(String(found.monthlySalary));
                  setSalSaved(false);
                  setSalError('');
                }}
                className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F7FBFA] px-3 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                required
              >
                <option value="">{t.staff.selectStaffPlaceholder}</option>
                {staff.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} — {m.designation} ({formatCurrency(m.monthlySalary, lang)})
                  </option>
                ))}
              </select>
              {alreadyPaidSal && (
                <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[#0F5C5C]">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>{t.staff.alreadyPaidHint}</span>
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="sal-amount" className="mb-1 block text-xs font-semibold text-[#315050]">
                  {t.staff.amountLabel} *
                </label>
                <input
                  id="sal-amount"
                  type="number"
                  min="1"
                  value={salAmount}
                  onChange={(e) => setSalAmount(e.target.value)}
                  className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F7FBFA] px-3.5 text-base font-bold text-[#102A2A] tabular-nums focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                  required
                />
              </div>
              <div>
                <label htmlFor="sal-note" className="mb-1 block text-xs font-semibold text-[#315050]">
                  {t.staff.noteLabel}
                </label>
                <input
                  id="sal-note"
                  type="text"
                  value={salNote}
                  onChange={(e) => setSalNote(e.target.value)}
                  placeholder={t.staff.notePlaceholder}
                  className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F7FBFA] px-3.5 text-sm text-[#102A2A] placeholder:text-[#86A3A3] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-xs font-semibold text-[#315050]">{t.staff.methodLabel}</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {PAYMENT_METHODS.map((pm) => (
                  <button
                    key={pm}
                    type="button"
                    onClick={() => setSalMethod(pm)}
                    aria-pressed={salMethod === pm}
                    className={`min-h-[42px] rounded-xl px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                      salMethod === pm ? 'bg-[#0F5C5C] text-white' : 'bg-[#EBF5F2] text-[#315050]'
                    }`}
                  >
                    {t.paymentMethods[pm]}
                  </button>
                ))}
              </div>
            </div>

            {salError && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">{salError}</p>}

            {salSaved && (
              <div className="flex items-center justify-center gap-2 rounded-xl bg-[#E6F4F1] px-4 py-2.5 text-sm font-semibold text-[#0F5C5C]" role="status">
                <CheckCircle2 className="h-4.5 w-4.5 shrink-0" />
                <span>{t.staff.salarySaved}</span>
              </div>
            )}

            <button
              type="submit"
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F5C5C] text-sm font-semibold text-white hover:bg-[#0A4343]"
            >
              <Wallet className="h-4.5 w-4.5" />
              <span>{t.staff.recordSalary}</span>
            </button>
          </form>
          )}

          {/* Salary History */}
          <section className="space-y-2.5">
            <h3 className="px-1 text-sm font-bold text-[#102A2A]">{t.staff.salaryHistoryTitle}</h3>
            {monthSalaryPayments.length === 0 ? (
              <div className="surface-card px-6 py-8 text-center text-sm text-[#4D6A6A]">
                {t.staff.noSalaryHistory}
              </div>
            ) : (
              monthSalaryPayments.map((pay) => {
                const member = staff.find((m) => m.id === pay.staffId);
                return (
                  <div key={pay.id} className="surface-card flex items-start justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#102A2A] truncate">
                        {member?.name ?? '—'}
                      </p>
                      <p className="mt-0.5 text-xs text-[#4D6A6A] tabular-nums">
                        <span>{member?.designation ?? '—'}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{formatDate(pay.date, lang)}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{t.paymentMethods[pay.method]}</span>
                      </p>
                      {pay.note && <p className="mt-1 text-xs text-[#315050]">{pay.note}</p>}
                    </div>
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <span className="text-sm font-bold text-[#0F5C5C] tabular-nums">
                        {formatCurrency(pay.amount, lang)}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setPrintingSalary(pay)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[#4D6A6A] hover:bg-[#EBF5F2] hover:text-[#0F5C5C]"
                          aria-label={t.reports.printBtn}
                          title={t.reports.printBtn}
                        >
                          <Printer className="h-3.5 w-3.5" />
                        </button>
                        {!readOnly && (
                          <button
                            type="button"
                            onClick={() => setDeletingSalaryId(pay.id)}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#648282] hover:bg-red-50 hover:text-red-600"
                            aria-label={t.delete}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </section>
        </div>
      )}

      {/* Register / Edit Staff Modal */}
      {!readOnly && showForm && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          onClick={() => setShowForm(false)}
        >
          <div
            className="animate-sheet-up max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#D7E5E2] sm:hidden" />
            <div className="flex items-center justify-between gap-3 border-b border-[#EBF3F1] pb-3">
              <h3 className="text-lg font-bold text-[#102A2A]">
                {editing ? t.staff.editTitle : t.staff.addNew}
              </h3>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-[#4D6A6A] hover:bg-[#EBF5F2]"
                aria-label={t.close}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveStaff} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#315050]">{t.staff.name} *</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#315050]">{t.staff.designation} *</label>
                <input
                  type="text"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  placeholder={t.staff.designationPlaceholder}
                  className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 text-sm text-[#102A2A] placeholder:text-[#86A3A3] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#315050]">{t.staff.phone} *</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="017XX-XXXXXX"
                    className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 text-sm text-[#102A2A] tabular-nums focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#315050]">{t.staff.monthlySalary}</label>
                  <input
                    type="number"
                    min="0"
                    value={monthlySalary}
                    onChange={(e) => setMonthlySalary(e.target.value)}
                    className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 text-sm text-[#102A2A] tabular-nums focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#315050]">{t.staff.joiningDate}</label>
                  <input
                    type="date"
                    value={joiningDate}
                    onChange={(e) => setJoiningDate(e.target.value)}
                    className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3 text-sm text-[#102A2A] tabular-nums focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#315050]">{t.staff.leaveQuota}</label>
                  <input
                    type="number"
                    min="0"
                    value={leaveQuota}
                    onChange={(e) => setLeaveQuota(e.target.value)}
                    className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 text-sm text-[#102A2A] tabular-nums focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {formError && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">{formError}</p>}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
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

      {/* Delete Staff Confirm */}
      {!readOnly && deletingStaffId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setDeletingStaffId(null)}
        >
          <div
            className="animate-sheet-up w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-[#102A2A]">{t.staff.deleteConfirm}</h3>
            <p className="mt-1 text-xs text-[#4D6A6A]">
              {staff.find((m) => m.id === deletingStaffId)?.name}
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setDeletingStaffId(null)}
                className="min-h-[44px] flex-1 rounded-xl bg-[#EBF5F2] text-sm font-semibold text-[#102A2A]"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteStaff(deletingStaffId);
                  setDeletingStaffId(null);
                }}
                className="min-h-[44px] flex-1 rounded-xl bg-red-600 text-sm font-semibold text-white"
              >
                {t.delete}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Salary Confirm */}
      {!readOnly && deletingSalaryId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setDeletingSalaryId(null)}
        >
          <div
            className="animate-sheet-up w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-[#102A2A]">{t.staff.deleteSalaryConfirm}</h3>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setDeletingSalaryId(null)}
                className="min-h-[44px] flex-1 rounded-xl bg-[#EBF5F2] text-sm font-semibold text-[#102A2A]"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteSalaryPayment(deletingSalaryId);
                  setDeletingSalaryId(null);
                }}
                className="min-h-[44px] flex-1 rounded-xl bg-red-600 text-sm font-semibold text-white"
              >
                {t.delete}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Printable Salary Receipt Modal */}
      {printingSalary && (() => {
        const salMember = staff.find((m) => m.id === printingSalary.staffId);
        return (
          <PrintPreviewModal
            title={`${t.staff.tabSalary} — ${salMember?.name ?? ''}`}
            filename={`salary-receipt-${printingSalary.month}-${printingSalary.id}`}
            lang={lang}
            t={t}
            paperSize="a5"
            madrasahHeader={madrasahName}
            onClose={() => setPrintingSalary(null)}
          >
            <div
              className={`p-5 sm:p-7 ${
                lang === 'ar' ? 'print-font-ar' : lang === 'bn' ? 'print-font-bn' : ''
              }`}
            >
              <div className="border-b-2 border-[#0F5C5C] pb-3.5 text-center">
                <MadrasahHeaderBanner variant="receipt" alt={madrasahName} />
                <p className="mt-2.5 text-sm font-bold text-[#102A2A]">{t.staff.tabSalary}</p>
              </div>

              <div className="mt-4 space-y-2 rounded-xl bg-[#F4F8F7] p-4 text-sm">
                <div className="flex justify-between gap-4">
                  <span className="text-[#4D6A6A]">{t.staff.name}</span>
                  <span className="font-bold text-[#102A2A] text-end">{salMember?.name ?? '—'}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#4D6A6A]">{t.staff.designation}</span>
                  <span className="font-medium text-[#102A2A] text-end">{salMember?.designation ?? '—'}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#4D6A6A]">{t.staff.salaryMonthLabel}</span>
                  <span className="font-medium text-[#102A2A] text-end">{formatMonth(printingSalary.month, lang)}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#4D6A6A]">{t.fees.dateLabel}</span>
                  <span className="font-medium text-[#102A2A] text-end tabular-nums">{formatDate(printingSalary.date, lang)}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#4D6A6A]">{t.fees.methodLabel}</span>
                  <span className="font-medium text-[#102A2A] text-end">{t.paymentMethods[printingSalary.method]}</span>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between rounded-xl border border-[#DFECE9] bg-[#E6F4F1] px-4 py-3">
                <span className="font-bold text-[#0F5C5C]">{t.fees.totalPaidLabel}</span>
                <span className="text-base font-bold text-[#0F5C5C] tabular-nums">
                  {formatCurrency(printingSalary.amount, lang)}
                </span>
              </div>

              {printingSalary.note && (
                <p className="mt-3 text-xs text-[#4D6A6A]">{printingSalary.note}</p>
              )}

              <div className="mt-12 grid grid-cols-2 gap-8 pt-2 text-center text-xs text-[#4D6A6A]">
                <div>
                  <div className="border-t border-dashed border-[#8CA8A8] pt-1.5">{salMember?.name ?? t.staff.name}</div>
                </div>
                <div>
                  <div className="border-t border-dashed border-[#8CA8A8] pt-1.5">{t.reports.principalSign}</div>
                </div>
              </div>
            </div>
          </PrintPreviewModal>
        );
      })()}
    </div>
  );
};
