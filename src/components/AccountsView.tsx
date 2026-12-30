import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowDownLeft,
  ArrowUpRight,
  HeartHandshake,
  Save,
  CheckCircle2,
  Search,
  Trash2,
  Download,
  Printer,
  Wallet,
} from 'lucide-react';
import type { AccountEntry, AccountType, FeePayment, Language, MadrasahProfile, PaymentMethod } from '../types';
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

interface AccountsViewProps {
  lang: Language;
  t: TranslationDict;
  profile: MadrasahProfile;
  entries: AccountEntry[];
  payments: FeePayment[];
  onAddEntry: (entry: Omit<AccountEntry, 'id'>) => void;
  onDeleteEntry: (id: string) => void;
  onBack: () => void;
  readOnly?: boolean;
}

const CATEGORIES_BY_TYPE: Record<AccountType, string[]> = {
  income: ['student_fee', 'admission_fee', 'exam_fee', 'books_sale', 'other_income'],
  donation: ['zakat', 'lillah_fund', 'sadaqah', 'fitrah', 'construction'],
  expense: ['salary', 'rent_utility', 'food_boarding', 'books_print', 'maintenance', 'other_expense'],
};

const PAYMENT_METHODS: PaymentMethod[] = ['cash', 'bkash', 'nagad', 'bank'];

export const AccountsView: React.FC<AccountsViewProps> = ({
  lang,
  t,
  profile,
  entries,
  payments,
  onAddEntry,
  onDeleteEntry,
  onBack,
  readOnly = false,
}) => {
  const [month, setMonth] = useState<string>(getCurrentMonthISO());
  const [tab, setTab] = useState<'entry' | 'ledger' | 'report'>(readOnly ? 'ledger' : 'entry');
  const [showPrintPreview, setShowPrintPreview] = useState(false);

  // Entry form state
  const [type, setType] = useState<AccountType>('income');
  const [category, setCategory] = useState<string>(CATEGORIES_BY_TYPE.income[0]);
  const [amount, setAmount] = useState<string>('');
  const [date, setDate] = useState<string>(getTodayISO());
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [partyName, setPartyName] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [formError, setFormError] = useState<string>('');
  const [savedToast, setSavedToast] = useState(false);

  // Ledger filter state
  const [ledgerFilter, setLedgerFilter] = useState<'all' | AccountType>('all');
  const [search, setSearch] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const monthEntries = useMemo(
    () =>
      entries
        .filter((e) => e.date.startsWith(month))
        .sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : b.id.localeCompare(a.id))),
    [entries, month],
  );

  const totals = useMemo(() => {
    let income = 0;
    let donation = 0;
    let expense = 0;
    for (const e of monthEntries) {
      if (e.type === 'income') income += e.amount;
      else if (e.type === 'donation') donation += e.amount;
      else expense += e.amount;
    }
    const receipts = income + donation;
    const netBalance = receipts - expense;
    return { income, donation, expense, receipts, netBalance };
  }, [monthEntries]);

  const feesCollectedThisMonth = useMemo(
    () => payments.filter((p) => p.month === month).reduce((sum, p) => sum + p.amount, 0),
    [payments, month],
  );

  const filteredLedger = useMemo(() => {
    const q = search.trim().toLowerCase();
    return monthEntries.filter((e) => {
      if (ledgerFilter !== 'all' && e.type !== ledgerFilter) return false;
      if (!q) return true;
      const catLabel = t.accounts.categories[e.category] ?? e.category;
      return (
        catLabel.toLowerCase().includes(q) ||
        (e.partyName ?? '').toLowerCase().includes(q) ||
        (e.note ?? '').toLowerCase().includes(q)
      );
    });
  }, [monthEntries, ledgerFilter, search, t.accounts.categories]);

  const breakdownByType = (targetType: AccountType) => {
    const map: Record<string, number> = {};
    for (const e of monthEntries) {
      if (e.type !== targetType) continue;
      map[e.category] = (map[e.category] ?? 0) + e.amount;
    }
    return Object.entries(map)
      .map(([key, total]) => ({ key, label: t.accounts.categories[key] ?? key, total }))
      .sort((a, b) => b.total - a.total);
  };

  const incomeBreakdown = useMemo(() => breakdownByType('income'), [monthEntries, t.accounts.categories]);
  const donationBreakdown = useMemo(() => breakdownByType('donation'), [monthEntries, t.accounts.categories]);
  const expenseBreakdown = useMemo(() => breakdownByType('expense'), [monthEntries, t.accounts.categories]);

  const handleTypeChange = (next: AccountType) => {
    setType(next);
    setCategory(CATEGORIES_BY_TYPE[next][0]);
    setSavedToast(false);
  };

  const handleSaveEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    const numericAmount = Number(amount);
    if (!numericAmount || Number.isNaN(numericAmount) || numericAmount <= 0) {
      setFormError(t.accounts.invalidAmount);
      return;
    }
    setFormError('');
    onAddEntry({
      type,
      category,
      amount: Math.round(numericAmount),
      date: date || getTodayISO(),
      method,
      partyName: partyName.trim() || undefined,
      note: note.trim() || undefined,
    });
    if (date.slice(0, 7) !== month) {
      setMonth(date.slice(0, 7));
    }
    setAmount('');
    setPartyName('');
    setNote('');
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 3000);
  };

  const handleExportCSV = () => {
    const header = ['Date', 'Type', 'Category', 'Party', 'Method', 'Amount', 'Note'];
    const rows = filteredLedger.map((e) => [
      e.date,
      e.type,
      t.accounts.categories[e.category] ?? e.category,
      e.partyName ?? '',
      t.paymentMethods[e.method],
      String(e.type === 'expense' ? -e.amount : e.amount),
      e.note ?? '',
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `accounts-${month}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const madrasahName =
    lang === 'ar' ? profile.nameAr : lang === 'en' ? profile.nameEn : profile.nameBn;

  const partyPlaceholder =
    type === 'donation'
      ? t.accounts.partyPlaceholderDonation
      : type === 'expense'
        ? t.accounts.partyPlaceholderExpense
        : t.accounts.partyPlaceholderIncome;

  const typeLabel = (entryType: AccountType) =>
    entryType === 'income'
      ? t.accounts.income
      : entryType === 'donation'
        ? t.accounts.donation
        : t.accounts.expense;

  const renderBreakdownSection = (
    heading: string,
    rows: Array<{ key: string; label: string; total: number }>,
    sectionTotal: number,
    barColorClass: string,
    amountColorClass: string,
  ) => (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between border-b border-[#EBF3F1] pb-1.5">
        <h4 className="text-sm font-bold text-[#102A2A]">{heading}</h4>
        <span className={`text-sm font-bold tabular-nums ${amountColorClass}`}>
          {formatCurrency(sectionTotal, lang)}
        </span>
      </div>
      {rows.length === 0 ? (
        <p className="py-2 text-xs text-[#648282]">{t.accounts.noDataForCategory}</p>
      ) : (
        <div className="space-y-2.5">
          {rows.map((row) => {
            const pct = sectionTotal > 0 ? Math.round((row.total / sectionTotal) * 100) : 0;
            return (
              <div key={row.key}>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-[#102A2A]">{row.label}</span>
                  <span className="font-semibold text-[#315050] tabular-nums">
                    {formatCurrency(row.total, lang)} ({toLocaleDigits(pct, lang)}%)
                  </span>
                </div>
                <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[#EDF4F2]">
                  <div
                    className={`h-full rounded-full ${barColorClass}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div className="animate-fade-up space-y-4 pb-6">
      {/* Header */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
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
            <h2 className="text-lg font-bold text-[#102A2A] sm:text-xl truncate">{t.accounts.title}</h2>
            <p className="text-xs text-[#4D6A6A] truncate">{t.accounts.subtitle}</p>
          </div>
        </div>
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          aria-label={t.accounts.dateLabel}
          className="min-h-[42px] rounded-xl border border-[#CEE0DC] bg-white px-3 text-xs font-semibold text-[#102A2A] tabular-nums focus:border-[#0F5C5C] focus:outline-none"
        />
      </div>

      {readOnly && <ReadOnlyBanner lang={lang} />}

      {/* 4 Monthly Summary KPI Cards */}
      <div className="no-print grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <div className="surface-card p-3.5">
          <p className="text-[11px] font-medium text-[#4D6A6A]">{t.accounts.income}</p>
          <p className="mt-1 text-lg font-bold text-[#0F5C5C] tabular-nums">
            {formatCurrency(totals.income, lang)}
          </p>
        </div>
        <div className="surface-card p-3.5">
          <p className="text-[11px] font-medium text-[#4D6A6A]">{t.accounts.donation}</p>
          <p className="mt-1 text-lg font-bold text-[#7A5B1F] tabular-nums">
            {formatCurrency(totals.donation, lang)}
          </p>
        </div>
        <div className="surface-card p-3.5">
          <p className="text-[11px] font-medium text-[#4D6A6A]">{t.accounts.expense}</p>
          <p className="mt-1 text-lg font-bold text-[#B91C1C] tabular-nums">
            {formatCurrency(totals.expense, lang)}
          </p>
        </div>
        <div className="surface-card p-3.5">
          <p className="text-[11px] font-medium text-[#4D6A6A]">
            {t.accounts.netBalance} ({totals.netBalance >= 0 ? t.accounts.surplus : t.accounts.deficit})
          </p>
          <p
            className={`mt-1 text-lg font-bold tabular-nums ${
              totals.netBalance >= 0 ? 'text-[#0F5C5C]' : 'text-[#B91C1C]'
            }`}
          >
            {formatCurrency(totals.netBalance, lang)}
          </p>
        </div>
      </div>

      {/* 3 Segmented Tabs */}
      <div className="no-print grid grid-cols-3 gap-1 rounded-xl bg-[#E4F0ED] p-1">
        {(['entry', 'ledger', 'report'] as const).map((key) => {
          const active = tab === key;
          const label =
            key === 'entry'
              ? t.accounts.tabEntry
              : key === 'ledger'
                ? `${t.accounts.tabLedger} (${toLocaleDigits(monthEntries.length, lang)})`
                : t.accounts.tabReport;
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

      {/* Tab 1: Daily Entry Form */}
      {tab === 'entry' && (
        <form onSubmit={handleSaveEntry} className="surface-card space-y-4 p-4 sm:p-6">
          <fieldset disabled={readOnly} className="space-y-4 disabled:opacity-75">
          <div>
            <p className="mb-1.5 text-xs font-semibold text-[#315050]">{t.accounts.typeLabel}</p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleTypeChange('income')}
                aria-pressed={type === 'income'}
                className={`flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-colors sm:text-sm whitespace-nowrap ${
                  type === 'income'
                    ? 'bg-[#0F5C5C] text-white'
                    : 'bg-[#EBF5F2] text-[#315050] hover:bg-[#DAEBE6]'
                }`}
              >
                <ArrowDownLeft className="h-4 w-4 shrink-0" />
                <span>{t.accounts.income}</span>
              </button>

              <button
                type="button"
                onClick={() => handleTypeChange('donation')}
                aria-pressed={type === 'donation'}
                className={`flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-colors sm:text-sm whitespace-nowrap ${
                  type === 'donation'
                    ? 'bg-[#9A7123] text-white'
                    : 'bg-[#FBF6EA] text-[#6B4F1B] hover:bg-[#F3E9D2]'
                }`}
              >
                <HeartHandshake className="h-4 w-4 shrink-0" />
                <span>{t.accounts.donation}</span>
              </button>

              <button
                type="button"
                onClick={() => handleTypeChange('expense')}
                aria-pressed={type === 'expense'}
                className={`flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-colors sm:text-sm whitespace-nowrap ${
                  type === 'expense'
                    ? 'bg-[#B91C1C] text-white'
                    : 'bg-[#FEF2F2] text-[#991B1B] hover:bg-[#FEE2E2]'
                }`}
              >
                <ArrowUpRight className="h-4 w-4 shrink-0" />
                <span>{t.accounts.expense}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="acc-category" className="mb-1 block text-xs font-semibold text-[#315050]">
                {t.accounts.categoryLabel}
              </label>
              <select
                id="acc-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-[#CEE0DC] bg-[#F7FBFA] px-3.5 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
              >
                {CATEGORIES_BY_TYPE[type].map((catKey) => (
                  <option key={catKey} value={catKey}>
                    {t.accounts.categories[catKey]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="acc-date" className="mb-1 block text-xs font-semibold text-[#315050]">
                {t.accounts.dateLabel}
              </label>
              <input
                id="acc-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-[#CEE0DC] bg-[#F7FBFA] px-3.5 text-sm text-[#102A2A] tabular-nums focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="acc-amount" className="mb-1 block text-xs font-semibold text-[#315050]">
              {t.accounts.amountLabel} *
            </label>
            <input
              id="acc-amount"
              type="number"
              min="1"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setFormError('');
                setSavedToast(false);
              }}
              placeholder="1000"
              className="min-h-[50px] w-full rounded-xl border border-[#CEE0DC] bg-[#F7FBFA] px-3.5 text-lg font-bold text-[#102A2A] tabular-nums focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
              required
            />
          </div>

          <div>
            <p className="mb-1.5 text-xs font-semibold text-[#315050]">{t.accounts.methodLabel}</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {PAYMENT_METHODS.map((pm) => {
                const active = method === pm;
                return (
                  <button
                    key={pm}
                    type="button"
                    onClick={() => setMethod(pm)}
                    aria-pressed={active}
                    className={`min-h-[44px] rounded-xl px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#0F5C5C] text-white'
                        : 'bg-[#EBF5F2] text-[#315050] hover:bg-[#DAEBE6]'
                    }`}
                  >
                    {t.paymentMethods[pm]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="acc-party" className="mb-1 block text-xs font-semibold text-[#315050]">
                {t.accounts.partyLabel}
              </label>
              <input
                id="acc-party"
                type="text"
                value={partyName}
                onChange={(e) => setPartyName(e.target.value)}
                placeholder={partyPlaceholder}
                className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F7FBFA] px-3.5 text-sm text-[#102A2A] placeholder:text-[#86A3A3] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="acc-note" className="mb-1 block text-xs font-semibold text-[#315050]">
                {t.accounts.noteLabel}
              </label>
              <input
                id="acc-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t.accounts.notePlaceholder}
                className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F7FBFA] px-3.5 text-sm text-[#102A2A] placeholder:text-[#86A3A3] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {formError && (
            <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs text-red-700">{formError}</p>
          )}
          </fieldset>

          {savedToast && (
            <div
              className="flex items-center justify-center gap-2 rounded-xl bg-[#E6F4F1] px-4 py-3 text-sm font-semibold text-[#0F5C5C]"
              role="status"
            >
              <CheckCircle2 className="h-4.5 w-4.5 shrink-0" />
              <span>{t.accounts.entrySaved}</span>
            </div>
          )}

          {!readOnly && (
            <button
              type="submit"
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F5C5C] px-5 text-base font-semibold text-white transition-colors hover:bg-[#0A4343] active:scale-[0.99]"
            >
              <Save className="h-5 w-5" />
              <span>{t.accounts.saveEntry}</span>
            </button>
          )}
        </form>
      )}

      {/* Tab 2: Transactions Ledger */}
      {tab === 'ledger' && (
        <div className="space-y-3">
          <div className="surface-card space-y-3 p-3.5">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-[#648282]" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t.accounts.searchPlaceholder}
                  className="min-h-[44px] w-full rounded-xl border border-[#DCEAE7] bg-[#F7FBFA] ps-10 pe-3 text-sm text-[#102A2A] placeholder:text-[#7A9797] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handleExportCSV}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-[#DFECE9] bg-white px-3 text-xs font-semibold text-[#102A2A] hover:bg-[#EBF5F2] whitespace-nowrap"
                title={t.accounts.exportCsv}
              >
                <Download className="h-4 w-4 text-[#0F5C5C]" />
                <span className="hidden sm:inline">{t.accounts.exportCsv}</span>
              </button>
            </div>

            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
              {(['all', 'income', 'donation', 'expense'] as const).map((f) => {
                const active = ledgerFilter === f;
                const label =
                  f === 'all'
                    ? t.accounts.filterAll
                    : f === 'income'
                      ? t.accounts.income
                      : f === 'donation'
                        ? t.accounts.donation
                        : t.accounts.expense;
                return (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setLedgerFilter(f)}
                    className={`min-h-[38px] shrink-0 rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      active ? 'bg-[#0F5C5C] text-white' : 'bg-[#EBF5F2] text-[#315050]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredLedger.length === 0 ? (
            <div className="surface-card px-6 py-10 text-center text-sm text-[#4D6A6A]">
              {t.accounts.emptyLedger}
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredLedger.map((entry) => {
                const isExpense = entry.type === 'expense';
                const isDonation = entry.type === 'donation';
                return (
                  <div
                    key={entry.id}
                    className="surface-card flex items-start justify-between gap-3 p-4"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          isExpense
                            ? 'bg-[#FEF2F2] text-[#B91C1C]'
                            : isDonation
                              ? 'bg-[#FBF6EA] text-[#9A7123]'
                              : 'bg-[#E6F4F1] text-[#0F5C5C]'
                        }`}
                      >
                        {isExpense ? (
                          <ArrowUpRight className="h-5 w-5" />
                        ) : isDonation ? (
                          <HeartHandshake className="h-5 w-5" />
                        ) : (
                          <ArrowDownLeft className="h-5 w-5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#102A2A]">
                          {t.accounts.categories[entry.category] ?? entry.category}
                        </p>
                        <p className="mt-0.5 text-xs text-[#4D6A6A] tabular-nums">
                          <span>{typeLabel(entry.type)}</span>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span>{formatDate(entry.date, lang)}</span>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span>{t.paymentMethods[entry.method]}</span>
                        </p>
                        {(entry.partyName || entry.note) && (
                          <p className="mt-1 text-xs text-[#315050] line-clamp-2">
                            {entry.partyName}
                            {entry.partyName && entry.note ? ' — ' : ''}
                            {entry.note}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <span
                        dir="ltr"
                        className={`inline-block text-sm font-bold tabular-nums ${
                          isExpense
                            ? 'text-[#B91C1C]'
                            : isDonation
                              ? 'text-[#7A5B1F]'
                              : 'text-[#0F5C5C]'
                        }`}
                      >
                        {isExpense ? '-' : '+'}
                        {formatCurrency(entry.amount, lang)}
                      </span>
                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() => setDeletingId(entry.id)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[#648282] hover:bg-red-50 hover:text-red-600"
                          aria-label={t.delete}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Printable Monthly Summary Report */}
      {tab === 'report' && (() => {
        const reportSheet = (
          <section
            dir={lang === 'ar' ? 'rtl' : 'ltr'}
            lang={lang}
            className={`print-report-sheet surface-card space-y-6 p-5 sm:p-7 ${
              lang === 'ar' ? 'print-font-ar' : lang === 'bn' ? 'print-font-bn' : ''
            }`}
          >
            {/* Report Header */}
            <header className="print-keep-together border-b-2 border-[#0F5C5C] pb-4 text-center">
              <MadrasahHeaderBanner variant="a4" alt={madrasahName} />
              <p className="mt-2.5 text-base font-bold text-[#102A2A]">{t.accounts.reportTitle}</p>
              <p className="text-xs font-medium text-[#0F5C5C]">
                {formatMonth(month, lang)} · {toLocaleDigits(monthEntries.length, lang)} {t.accounts.entriesUnit}
              </p>
            </header>

            {/* Statement Totals */}
            <div className="grid grid-cols-1 gap-3 rounded-xl bg-[#F4F8F7] p-4 sm:grid-cols-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#4D6A6A]">{t.accounts.income}</span>
                <span className="font-bold text-[#0F5C5C] tabular-nums">
                  {formatCurrency(totals.income, lang)}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#4D6A6A]">{t.accounts.donation}</span>
                <span className="font-bold text-[#7A5B1F] tabular-nums">
                  {formatCurrency(totals.donation, lang)}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm border-t border-[#DCEAE7] pt-2">
                <span className="font-semibold text-[#102A2A]">{t.accounts.totalIncomeAndDonation}</span>
                <span className="font-bold text-[#0F5C5C] tabular-nums">
                  {formatCurrency(totals.receipts, lang)}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm border-t border-[#DCEAE7] pt-2">
                <span className="font-semibold text-[#102A2A]">{t.accounts.expense}</span>
                <span dir="ltr" className="inline-block font-bold text-[#B91C1C] tabular-nums">
                  -{formatCurrency(totals.expense, lang)}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-[#E6F4F1] px-3.5 py-2.5 sm:col-span-2">
                <span className="flex items-center gap-2 text-sm font-bold text-[#0F5C5C]">
                  <Wallet className="h-4 w-4" />
                  <span>
                    {t.accounts.netBalance} ({totals.netBalance >= 0 ? t.accounts.surplus : t.accounts.deficit})
                  </span>
                </span>
                <span
                  className={`text-lg font-bold tabular-nums ${
                    totals.netBalance >= 0 ? 'text-[#0F5C5C]' : 'text-[#B91C1C]'
                  }`}
                >
                  {formatCurrency(totals.netBalance, lang)}
                </span>
              </div>
            </div>

            {/* Category Breakdowns */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {renderBreakdownSection(
                t.accounts.incomeBreakdown,
                incomeBreakdown,
                totals.income,
                'bg-[#0F5C5C]',
                'text-[#0F5C5C]',
              )}
              {renderBreakdownSection(
                t.accounts.donationBreakdown,
                donationBreakdown,
                totals.donation,
                'bg-[#9A7123]',
                'text-[#7A5B1F]',
              )}
              {renderBreakdownSection(
                t.accounts.expenseBreakdown,
                expenseBreakdown,
                totals.expense,
                'bg-[#B91C1C]',
                'text-[#B91C1C]',
              )}
            </div>

            {/* Fees Module Cross-Reference */}
            <p className="rounded-xl border border-[#DCEAE7] bg-[#F8FCFB] px-4 py-2.5 text-xs text-[#4D6A6A] tabular-nums">
              {t.accounts.feeModuleRef}:{' '}
              <span className="font-bold text-[#0F5C5C]">
                {formatCurrency(feesCollectedThisMonth, lang)}
              </span>
            </p>

            {/* Signatures */}
            <footer className="grid grid-cols-2 gap-10 pt-10 text-center text-xs text-[#4D6A6A]">
              <div className="border-t border-dashed border-[#8CA8A8] pt-1.5">
                {t.accounts.preparedBy}
              </div>
              <div className="border-t border-dashed border-[#8CA8A8] pt-1.5">
                {t.accounts.approvedBy}
              </div>
            </footer>
          </section>
        );

        return (
          <div className="space-y-3">
            <div className="no-print flex justify-end">
              <button
                type="button"
                onClick={() => setShowPrintPreview(true)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0F5C5C] px-4 text-xs font-semibold text-white hover:bg-[#0A4343] whitespace-nowrap"
              >
                <Printer className="h-4 w-4" />
                <span>{t.accounts.printReport}</span>
              </button>
            </div>

            {reportSheet}

            {showPrintPreview && (
              <PrintPreviewModal
                title={`${t.accounts.reportTitle} — ${formatMonth(month, lang)}`}
                filename={`accounts-report-${month}`}
                lang={lang}
                t={t}
                paperSize="a4"
                madrasahHeader={lang === 'bn' ? profile.nameBn : `${madrasahName} · ${profile.nameBn}`}
                onClose={() => setShowPrintPreview(false)}
              >
                {reportSheet}
              </PrintPreviewModal>
            )}
          </div>
        );
      })()}

      {/* Delete Confirm Modal */}
      {!readOnly && deletingId && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setDeletingId(null)}
        >
          <div
            className="animate-sheet-up w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-[#102A2A]">{t.accounts.deleteConfirm}</h3>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setDeletingId(null)}
                className="min-h-[44px] flex-1 rounded-xl bg-[#EBF5F2] text-sm font-semibold text-[#102A2A]"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteEntry(deletingId);
                  setDeletingId(null);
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
