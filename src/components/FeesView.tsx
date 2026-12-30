import React, { useEffect, useMemo, useState } from 'react';
import {
  Receipt,
  Printer,
  CheckCircle2,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import type {
  FeePayment,
  FeeType,
  Language,
  MadrasahProfile,
  PaymentMethod,
  Student,
} from '../types';
import {
  formatCurrency,
  formatDate,
  formatMonth,
  toLocaleDigits,
  type TranslationDict,
} from '../i18n';
import { getCurrentMonthISO, getTodayISO } from '../data/seed';
import { ReceiptModal } from './ReceiptModal';
import { ReadOnlyBanner } from './ReadOnlyBanner';

interface FeesViewProps {
  lang: Language;
  t: TranslationDict;
  profile: MadrasahProfile;
  students: Student[];
  payments: FeePayment[];
  initialSubTab?: 'collect' | 'due' | 'receipts';
  preselectedStudentId?: string | null;
  onClearPreselected?: () => void;
  onAddPayment: (payment: Omit<FeePayment, 'id' | 'receiptNo'>) => FeePayment;
  onDeletePayment: (id: string) => void;
  readOnly?: boolean;
}

const FEE_TYPES: FeeType[] = ['monthly', 'admission', 'exam', 'books'];
const PAYMENT_METHODS: PaymentMethod[] = ['cash', 'bkash', 'nagad', 'bank'];

export const FeesView: React.FC<FeesViewProps> = ({
  lang,
  t,
  profile,
  students,
  payments,
  initialSubTab = 'collect',
  preselectedStudentId = null,
  onClearPreselected,
  onAddPayment,
  onDeletePayment,
  readOnly = false,
}) => {
  const [subTab, setSubTab] = useState<'collect' | 'due' | 'receipts'>(
    readOnly && initialSubTab === 'collect' ? 'receipts' : initialSubTab,
  );
  const [month, setMonth] = useState<string>(getCurrentMonthISO());

  // Collect Form State
  const [studentId, setStudentId] = useState<string>(preselectedStudentId ?? '');
  const [feeType, setFeeType] = useState<FeeType>('monthly');
  const [amount, setAmount] = useState<string>('');
  const [discount, setDiscount] = useState<string>('0');
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [note, setNote] = useState<string>('');
  const [formError, setFormError] = useState<string>('');
  const [activeReceipt, setActiveReceipt] = useState<FeePayment | null>(null);
  const [deletingPaymentId, setDeletingPaymentId] = useState<string | null>(null);

  useEffect(() => {
    setSubTab(readOnly && initialSubTab === 'collect' ? 'receipts' : initialSubTab);
  }, [initialSubTab, readOnly]);

  useEffect(() => {
    if (preselectedStudentId && !readOnly) {
      setStudentId(preselectedStudentId);
      setSubTab('collect');
      const st = students.find((s) => s.id === preselectedStudentId);
      if (st) setAmount(String(st.monthlyFee));
      onClearPreselected?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preselectedStudentId, readOnly]);

  const monthPayments = useMemo(
    () =>
      payments
        .filter((p) => p.month === month)
        .sort((a, b) => (b.date > a.date ? 1 : b.receiptNo.localeCompare(a.receiptNo))),
    [payments, month],
  );

  const paidMonthlyIds = useMemo(
    () =>
      new Set(
        monthPayments
          .filter((p) => p.feeType === 'monthly')
          .map((p) => p.studentId),
      ),
    [monthPayments],
  );

  const dueStudents = useMemo(
    () => students.filter((s) => !paidMonthlyIds.has(s.id)),
    [students, paidMonthlyIds],
  );

  const totalCollected = useMemo(
    () => monthPayments.reduce((sum, p) => sum + p.amount, 0),
    [monthPayments],
  );

  const totalDue = useMemo(
    () => dueStudents.reduce((sum, s) => sum + s.monthlyFee, 0),
    [dueStudents],
  );

  const selectedStudent = students.find((s) => s.id === studentId);
  const isAlreadyPaidMonthly =
    Boolean(studentId) && feeType === 'monthly' && paidMonthlyIds.has(studentId);

  const handleStudentChange = (newId: string) => {
    setStudentId(newId);
    setFormError('');
    const st = students.find((s) => s.id === newId);
    if (st && feeType === 'monthly') {
      setAmount(String(st.monthlyFee));
    }
  };

  const handleFeeTypeChange = (next: FeeType) => {
    setFeeType(next);
    if (next === 'monthly' && selectedStudent) {
      setAmount(String(selectedStudent.monthlyFee));
    }
  };

  const parsedAmount = Math.max(0, Number(amount) || 0);
  const parsedDiscount = Math.max(0, Number(discount) || 0);
  const netPaid = Math.max(0, parsedAmount - parsedDiscount);

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    if (!studentId) {
      setFormError(t.fees.selectStudentError);
      return;
    }
    if (netPaid <= 0) {
      setFormError(t.fees.invalidAmountError);
      return;
    }
    setFormError('');

    const created = onAddPayment({
      studentId,
      month,
      feeType,
      amount: netPaid,
      discount: parsedDiscount,
      method,
      date: getTodayISO(),
      note: note.trim() || undefined,
      collectedBy: t.menu.authorityUser,
    });

    setActiveReceipt(created);
    setNote('');
    setDiscount('0');
  };

  const jumpToCollect = (sid: string) => {
    if (readOnly) return;
    const st = students.find((s) => s.id === sid);
    setStudentId(sid);
    setFeeType('monthly');
    setAmount(st ? String(st.monthlyFee) : '');
    setDiscount('0');
    setFormError('');
    setSubTab('collect');
  };

  return (
    <div className="animate-fade-up space-y-4 pb-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#102A2A] sm:text-xl">{t.fees.title}</h2>
          <p className="text-xs text-[#4D6A6A]">{t.fees.subtitle}</p>
        </div>
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          aria-label={t.fees.monthFilter}
          className="min-h-[42px] rounded-xl border border-[#CEE0DC] bg-white px-3 text-xs font-semibold text-[#102A2A] tabular-nums focus:border-[#0F5C5C] focus:outline-none"
        />
      </div>

      {readOnly && <ReadOnlyBanner lang={lang} />}

      {/* Month Summary Bar */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="surface-card p-3.5 text-center">
          <p className="text-[11px] font-medium text-[#4D6A6A]">{t.fees.collectedLabel}</p>
          <p className="mt-1 text-base font-bold text-[#0F5C5C] tabular-nums sm:text-lg">
            {formatCurrency(totalCollected, lang)}
          </p>
        </div>
        <div className="surface-card p-3.5 text-center">
          <p className="text-[11px] font-medium text-[#4D6A6A]">{t.fees.dueLabel}</p>
          <p className="mt-1 text-base font-bold text-[#B45309] tabular-nums sm:text-lg">
            {formatCurrency(totalDue, lang)}
          </p>
        </div>
        <div className="surface-card p-3.5 text-center">
          <p className="text-[11px] font-medium text-[#4D6A6A]">{t.fees.dueStudentsLabel}</p>
          <p className="mt-1 text-base font-bold text-[#102A2A] tabular-nums sm:text-lg">
            {toLocaleDigits(dueStudents.length, lang)}
          </p>
        </div>
      </div>

      {/* Segmented Tabs */}
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#E4F0ED] p-1">
        {(['collect', 'due', 'receipts'] as const).map((tabKey) => {
          const active = subTab === tabKey;
          const label =
            tabKey === 'collect'
              ? t.fees.tabCollect
              : tabKey === 'due'
                ? `${t.fees.tabDue} (${toLocaleDigits(dueStudents.length, lang)})`
                : `${t.fees.tabReceipts} (${toLocaleDigits(monthPayments.length, lang)})`;
          return (
            <button
              key={tabKey}
              type="button"
              onClick={() => setSubTab(tabKey)}
              className={`min-h-[42px] rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap truncate ${
                active
                  ? 'bg-white text-[#0F5C5C] shadow-xs'
                  : 'text-[#315050] hover:text-[#0F5C5C]'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Collect Fee Form */}
      {subTab === 'collect' && (
        <form onSubmit={handleRecordPayment} className="surface-card space-y-4 p-4 sm:p-6">
          <fieldset disabled={readOnly} className="space-y-4 disabled:opacity-75">
          <div>
            <label htmlFor="fee-student" className="mb-1 block text-xs font-semibold text-[#315050]">
              {t.fees.selectStudent} *
            </label>
            <select
              id="fee-student"
              value={studentId}
              onChange={(e) => handleStudentChange(e.target.value)}
              className="min-h-[48px] w-full rounded-xl border border-[#CEE0DC] bg-[#F7FBFA] px-3.5 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
              required
            >
              <option value="">{t.fees.selectStudentPlaceholder}</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} — {t.classes[s.classId]} ({t.attendance.rollPrefix} {toLocaleDigits(s.roll, lang)})
                </option>
              ))}
            </select>
            {isAlreadyPaidMonthly && (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[#0F5C5C]">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>{t.fees.alreadyPaidHint}</span>
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="fee-month" className="mb-1 block text-xs font-semibold text-[#315050]">
                {t.fees.selectMonth}
              </label>
              <input
                id="fee-month"
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F7FBFA] px-3.5 text-sm text-[#102A2A] tabular-nums focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="fee-type" className="mb-1 block text-xs font-semibold text-[#315050]">
                {t.fees.feeType}
              </label>
              <select
                id="fee-type"
                value={feeType}
                onChange={(e) => handleFeeTypeChange(e.target.value as FeeType)}
                className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F7FBFA] px-3.5 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
              >
                {FEE_TYPES.map((ft) => (
                  <option key={ft} value={ft}>
                    {t.feeTypes[ft]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="fee-amount" className="mb-1 block text-xs font-semibold text-[#315050]">
                {t.fees.amount} *
              </label>
              <input
                id="fee-amount"
                type="number"
                min="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="600"
                className="min-h-[48px] w-full rounded-xl border border-[#CEE0DC] bg-[#F7FBFA] px-3.5 text-base font-semibold text-[#102A2A] tabular-nums focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                required
              />
            </div>
            <div>
              <label htmlFor="fee-discount" className="mb-1 block text-xs font-semibold text-[#315050]">
                {t.fees.discount}
              </label>
              <input
                id="fee-discount"
                type="number"
                min="0"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-[#CEE0DC] bg-[#F7FBFA] px-3.5 text-base text-[#102A2A] tabular-nums focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-semibold text-[#315050]">{t.fees.paymentMethod}</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {PAYMENT_METHODS.map((pm) => {
                const active = method === pm;
                return (
                  <button
                    key={pm}
                    type="button"
                    onClick={() => setMethod(pm)}
                    className={`min-h-[44px] rounded-xl px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#0F5C5C] text-white'
                        : 'bg-[#EBF5F2] text-[#315050] hover:bg-[#DCEBE7]'
                    }`}
                    aria-pressed={active}
                  >
                    {t.paymentMethods[pm]}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="fee-note" className="mb-1 block text-xs font-semibold text-[#315050]">
              {t.fees.note}
            </label>
            <input
              id="fee-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t.fees.notePlaceholder}
              className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F7FBFA] px-3.5 text-sm text-[#102A2A] placeholder:text-[#86A3A3] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Net Preview */}
          <div className="surface-subtle flex items-center justify-between px-4 py-3">
            <span className="text-sm font-medium text-[#315050]">{t.fees.netPayable}</span>
            <span className="text-xl font-bold text-[#0F5C5C] tabular-nums">
              {formatCurrency(netPaid, lang)}
            </span>
          </div>

          {formError && (
            <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs text-red-700">{formError}</p>
          )}
          </fieldset>

          {!readOnly && (
            <button
              type="submit"
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F5C5C] px-5 text-base font-semibold text-white transition-colors hover:bg-[#0A4343] active:scale-[0.99]"
            >
              <Printer className="h-5 w-5" />
              <span>{t.fees.recordPayment}</span>
            </button>
          )}
        </form>
      )}

      {/* Tab 2: Due List */}
      {subTab === 'due' && (
        <div className="space-y-2.5">
          {dueStudents.length === 0 ? (
            <div className="surface-card px-6 py-10 text-center">
              <CheckCircle2 className="mx-auto h-9 w-9 text-[#0F5C5C]" />
              <p className="mt-2 text-base font-bold text-[#102A2A]">{t.fees.dueEmptyTitle}</p>
              <p className="mt-1 text-sm text-[#4D6A6A]">{t.fees.dueEmptyBody}</p>
            </div>
          ) : (
            dueStudents.map((st) => (
              <div
                key={st.id}
                className="surface-card flex items-center justify-between gap-3 p-4"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FDF2EC] text-[#B45309]">
                    <AlertCircle className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#102A2A] truncate">{st.name}</p>
                    <p className="mt-0.5 text-xs text-[#4D6A6A] tabular-nums">
                      <span>{t.classes[st.classId]}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span>
                        {t.attendance.rollPrefix} {toLocaleDigits(st.roll, lang)}
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-[#648282] tabular-nums">
                      {st.guardianName} · {st.phone}
                    </p>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <span className="text-sm font-bold text-[#B45309] tabular-nums">
                    {formatCurrency(st.monthlyFee, lang)}
                  </span>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => jumpToCollect(st.id)}
                      className="min-h-[38px] rounded-lg bg-[#0F5C5C] px-3.5 text-xs font-semibold text-white hover:bg-[#0A4343] whitespace-nowrap"
                    >
                      {t.fees.payNow}
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 3: Receipts History */}
      {subTab === 'receipts' && (
        <div className="space-y-2.5">
          {monthPayments.length === 0 ? (
            <div className="surface-card px-6 py-10 text-center text-sm text-[#4D6A6A]">
              {t.fees.receiptsEmpty}
            </div>
          ) : (
            monthPayments.map((payment) => {
              const st = students.find((s) => s.id === payment.studentId);
              return (
                <div
                  key={payment.id}
                  className="surface-card flex items-center justify-between gap-3 p-4"
                >
                  <button
                    type="button"
                    onClick={() => setActiveReceipt(payment)}
                    className="flex flex-1 items-start gap-3 text-start min-w-0"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F4F1] text-[#0F5C5C]">
                      <Receipt className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#102A2A] truncate">
                        {st?.name ?? '—'}
                      </p>
                      <p className="mt-0.5 text-xs text-[#4D6A6A] tabular-nums">
                        <span>{payment.receiptNo}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{formatDate(payment.date, lang)}</span>
                      </p>
                      <p className="mt-0.5 text-xs text-[#648282]">
                        <span>{t.feeTypes[payment.feeType]}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{t.paymentMethods[payment.method]}</span>
                      </p>
                    </div>
                  </button>

                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <span className="text-sm font-bold text-[#0F5C5C] tabular-nums">
                      {formatCurrency(payment.amount, lang)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setActiveReceipt(payment)}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#EBF5F2] px-2.5 text-xs font-semibold text-[#0F5C5C] hover:bg-[#DAEBE6] whitespace-nowrap"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        <span>{t.fees.viewReceipt}</span>
                      </button>
                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() => setDeletingPaymentId(payment.id)}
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
        </div>
      )}

      {/* Printable Receipt Modal */}
      {activeReceipt && (
        <ReceiptModal
          payment={activeReceipt}
          student={students.find((s) => s.id === activeReceipt.studentId)}
          profile={profile}
          lang={lang}
          t={t}
          onClose={() => setActiveReceipt(null)}
        />
      )}

      {/* Delete Payment Confirm */}
      {!readOnly && deletingPaymentId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 no-print"
          onClick={() => setDeletingPaymentId(null)}
        >
          <div
            className="animate-sheet-up w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-[#102A2A]">{t.confirmDelete}</h3>
            <p className="mt-1 text-xs text-[#4D6A6A] tabular-nums">
              {payments.find((p) => p.id === deletingPaymentId)?.receiptNo} · {formatMonth(month, lang)}
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setDeletingPaymentId(null)}
                className="min-h-[44px] flex-1 rounded-xl bg-[#EBF5F2] text-sm font-semibold text-[#102A2A]"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeletePayment(deletingPaymentId);
                  setDeletingPaymentId(null);
                }}
                className="min-h-[44px] flex-1 rounded-xl bg-red-600 text-sm font-semibold text-white"
              >
                {t.delete}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
