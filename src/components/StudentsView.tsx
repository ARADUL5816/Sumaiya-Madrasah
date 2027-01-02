import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  UserPlus,
  Phone,
  Pencil,
  Trash2,
  Receipt,
  Download,
  X,
  ArrowLeft,
  QrCode,
} from 'lucide-react';
import type { ClassId, FeePayment, Language, Student } from '../types';
import {
  CLASS_IDS,
  formatCurrency,
  toLocaleDigits,
  type TranslationDict,
} from '../i18n';
import { getQrStrings } from '../i18n/qrStrings';
import { getCurrentMonthISO, getTodayISO } from '../data/seed';
import { ReadOnlyBanner } from './ReadOnlyBanner';

interface StudentsViewProps {
  lang: Language;
  t: TranslationDict;
  students: Student[];
  payments: FeePayment[];
  defaultMonthlyFee: number;
  initialOpenAdd?: boolean;
  initialClassFilter?: ClassId | 'all';
  onAddStudent: (student: Omit<Student, 'id'>) => void;
  onUpdateStudent: (student: Student) => void;
  onDeleteStudent: (id: string) => void;
  onCollectFeeForStudent: (studentId: string) => void;
  onOpenQrCards?: () => void;
  onBack?: () => void;
  readOnly?: boolean;
  canCollectFee?: boolean;
}

export const StudentsView: React.FC<StudentsViewProps> = ({
  lang,
  t,
  students,
  payments,
  defaultMonthlyFee,
  initialOpenAdd = false,
  initialClassFilter = 'all',
  onAddStudent,
  onUpdateStudent,
  onDeleteStudent,
  onCollectFeeForStudent,
  onOpenQrCards,
  onBack,
  readOnly = false,
  canCollectFee = true,
}) => {
  const qs = getQrStrings(lang);
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState<ClassId | 'all'>(initialClassFilter);
  const [showForm, setShowForm] = useState(!readOnly && initialOpenAdd);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Form fields
  const [name, setName] = useState('');
  const [admissionNo, setAdmissionNo] = useState('');
  const [classId, setClassId] = useState<ClassId>('nurani1');
  const [roll, setRoll] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [phone, setPhone] = useState('');
  const [monthlyFee, setMonthlyFee] = useState(String(defaultMonthlyFee));
  const [address, setAddress] = useState('');
  const [section, setSection] = useState('');
  const [academicYear, setAcademicYear] = useState(String(new Date().getFullYear()));
  const [formError, setFormError] = useState('');

  useEffect(() => {
    setClassFilter(initialClassFilter);
  }, [initialClassFilter]);

  useEffect(() => {
    if (initialOpenAdd && !readOnly) {
      openAddModal();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialOpenAdd, readOnly]);

  const currentMonth = getCurrentMonthISO();
  const paidIds = useMemo(() => {
    return new Set(
      payments
        .filter((p) => p.month === currentMonth && p.feeType === 'monthly')
        .map((p) => p.studentId),
    );
  }, [payments, currentMonth]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students
      .filter((s) => {
        if (classFilter !== 'all' && s.classId !== classFilter) return false;
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) ||
          s.admissionNo.toLowerCase().includes(q) ||
          s.guardianName.toLowerCase().includes(q) ||
          s.phone.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.classId !== b.classId) {
          return CLASS_IDS.indexOf(a.classId) - CLASS_IDS.indexOf(b.classId);
        }
        return a.roll - b.roll;
      });
  }, [students, classFilter, search]);

  const openAddModal = () => {
    if (readOnly) return;
    const targetClass: ClassId = classFilter !== 'all' ? classFilter : 'nurani1';
    const nextRoll =
      Math.max(
        0,
        ...students.filter((s) => s.classId === targetClass).map((s) => s.roll),
      ) + 1;
    setEditingStudent(null);
    setName('');
    setAdmissionNo('');
    setClassId(targetClass);
    setRoll(String(nextRoll));
    setGuardianName('');
    setPhone('');
    setMonthlyFee(String(defaultMonthlyFee));
    setAddress('');
    setSection('');
    setAcademicYear(String(new Date().getFullYear()));
    setFormError('');
    setShowForm(true);
  };

  const openEditModal = (student: Student) => {
    if (readOnly) return;
    setEditingStudent(student);
    setName(student.name);
    setAdmissionNo(student.admissionNo);
    setClassId(student.classId);
    setRoll(String(student.roll));
    setGuardianName(student.guardianName);
    setPhone(student.phone);
    setMonthlyFee(String(student.monthlyFee));
    setAddress(student.address ?? '');
    setSection(student.section ?? '');
    setAcademicYear(student.academicYear ?? String(new Date().getFullYear()));
    setFormError('');
    setShowForm(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    if (!name.trim() || !guardianName.trim() || !phone.trim() || !roll.trim()) {
      setFormError(t.students.requiredError);
      return;
    }

    const parsedRoll = Math.max(1, parseInt(roll, 10) || 1);
    const parsedFee = Math.max(0, parseInt(monthlyFee, 10) || defaultMonthlyFee);
    const year = new Date().getFullYear();
    const finalAdmissionNo =
      admissionNo.trim() ||
      `HSN-${year}-${String(students.length + 1).padStart(3, '0')}`;

    if (editingStudent) {
      onUpdateStudent({
        ...editingStudent,
        name: name.trim(),
        admissionNo: finalAdmissionNo,
        classId,
        roll: parsedRoll,
        guardianName: guardianName.trim(),
        phone: phone.trim(),
        monthlyFee: parsedFee,
        address: address.trim() || undefined,
        section: section.trim() || undefined,
        academicYear: academicYear.trim() || undefined,
      });
    } else {
      onAddStudent({
        name: name.trim(),
        admissionNo: finalAdmissionNo,
        classId,
        roll: parsedRoll,
        guardianName: guardianName.trim(),
        phone: phone.trim(),
        monthlyFee: parsedFee,
        admissionDate: getTodayISO(),
        address: address.trim() || undefined,
        section: section.trim() || undefined,
        academicYear: academicYear.trim() || undefined,
      });
    }
    setShowForm(false);
  };

  const handleExportCSV = () => {
    const header = ['Admission No', 'Name', 'Class', 'Roll', 'Guardian', 'Phone', 'Monthly Fee', 'Status'];
    const rows = filteredStudents.map((s) => [
      s.admissionNo,
      s.name,
      t.classes[s.classId],
      String(s.roll),
      s.guardianName,
      s.phone,
      String(s.monthlyFee),
      paidIds.has(s.id) ? 'Paid' : 'Due',
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `students-${getTodayISO()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="animate-fade-up space-y-4 pb-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-[#DFECE9] text-[#102A2A] hover:bg-[#EBF5F2]"
              aria-label={t.menu.backToMenu}
            >
              <ArrowLeft className={`h-4.5 w-4.5 ${lang === 'ar' ? 'rotate-180' : ''}`} />
            </button>
          )}
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-[#102A2A] sm:text-xl truncate">{t.students.title}</h2>
            <p className="text-xs text-[#4D6A6A] tabular-nums">
              {t.students.totalCount}: {toLocaleDigits(filteredStudents.length, lang)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {onOpenQrCards && (
            <button
              type="button"
              onClick={onOpenQrCards}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#CEE0DC] bg-white px-3 text-xs font-semibold text-[#0F5C5C] hover:bg-[#EBF5F2] whitespace-nowrap"
              title={qs.qrCardBtn}
            >
              <QrCode className="h-4 w-4" />
              <span className="hidden sm:inline">{qs.qrCardBtn}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-white border border-[#DFECE9] px-3 text-xs font-semibold text-[#102A2A] hover:bg-[#EBF5F2] whitespace-nowrap"
            title={t.students.exportCsv}
          >
            <Download className="h-4 w-4 text-[#0F5C5C]" />
            <span className="hidden sm:inline">{t.students.exportCsv}</span>
          </button>
          {!readOnly && (
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#0F5C5C] px-4 text-xs font-semibold text-white hover:bg-[#0A4343] whitespace-nowrap"
            >
              <UserPlus className="h-4 w-4" />
              <span>{t.students.addNew}</span>
            </button>
          )}
        </div>
      </div>

      {readOnly && <ReadOnlyBanner lang={lang} />}

      {/* Search + Class Filter */}
      <div className="surface-card p-3.5 space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-[#648282]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.students.searchPlaceholder}
            className="min-h-[46px] w-full rounded-xl border border-[#DCEAE7] bg-[#F7FBFA] ps-10 pe-4 text-sm text-[#102A2A] placeholder:text-[#7A9797] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setClassFilter('all')}
            className={`min-h-[38px] shrink-0 rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              classFilter === 'all'
                ? 'bg-[#0F5C5C] text-white'
                : 'bg-[#EBF5F2] text-[#315050] hover:bg-[#DCEBE7]'
            }`}
          >
            {t.allClasses} ({toLocaleDigits(students.length, lang)})
          </button>
          {CLASS_IDS.map((cid) => {
            const count = students.filter((s) => s.classId === cid).length;
            const active = classFilter === cid;
            return (
              <button
                key={cid}
                type="button"
                onClick={() => setClassFilter(cid)}
                className={`min-h-[38px] shrink-0 rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#0F5C5C] text-white'
                    : 'bg-[#EBF5F2] text-[#315050] hover:bg-[#DCEBE7]'
                }`}
              >
                {t.classes[cid]} ({toLocaleDigits(count, lang)})
              </button>
            );
          })}
        </div>
      </div>

      {/* Students List */}
      {filteredStudents.length === 0 ? (
        <div className="surface-card px-6 py-12 text-center">
          <p className="text-base font-semibold text-[#102A2A]">{t.students.emptyTitle}</p>
          <p className="mt-1 text-sm text-[#4D6A6A]">{t.students.emptyBody}</p>
          {!readOnly && (
            <button
              type="button"
              onClick={openAddModal}
              className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0F5C5C] px-5 text-sm font-semibold text-white"
            >
              <UserPlus className="h-4 w-4" />
              <span>{t.students.addNew}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filteredStudents.map((student) => {
            const isPaid = paidIds.has(student.id);
            return (
              <article key={student.id} className="surface-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E6F4F1] text-sm font-bold text-[#0F5C5C] tabular-nums">
                      {toLocaleDigits(student.roll, lang)}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-[#102A2A] truncate">{student.name}</h3>
                      <p className="mt-0.5 text-xs text-[#4D6A6A] tabular-nums">
                        <span>{t.classes[student.classId]}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span dir="ltr" className="inline-block tabular-nums">{student.admissionNo}</span>
                      </p>
                      <p className="mt-1 text-xs text-[#315050]">
                        <span>{student.guardianName}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span dir="ltr" className="inline-block tabular-nums">{student.phone}</span>
                      </p>
                    </div>
                  </div>
                  <div className="text-end shrink-0">
                    <p className="text-sm font-bold text-[#102A2A] tabular-nums">
                      {formatCurrency(student.monthlyFee, lang)}
                    </p>
                    <p
                      className={`mt-0.5 text-xs font-semibold ${
                        isPaid ? 'text-[#0F5C5C]' : 'text-[#B45309]'
                      }`}
                    >
                      {isPaid ? t.students.paidStatus : t.students.dueStatus}
                    </p>
                  </div>
                </div>

                {/* Action Row */}
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#EEF5F3] pt-3">
                  <div className="flex items-center gap-1.5">
                    <a
                      href={`tel:${student.phone.replace(/[^\d+]/g, '')}`}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#EBF5F2] px-3 text-xs font-semibold text-[#0F5C5C] hover:bg-[#DAEBE6] whitespace-nowrap"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      <span>{t.students.callGuardian}</span>
                    </a>
                    {canCollectFee && (
                      <button
                        type="button"
                        onClick={() => onCollectFeeForStudent(student.id)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#EBF5F2] px-3 text-xs font-semibold text-[#102A2A] hover:bg-[#DAEBE6] whitespace-nowrap"
                      >
                        <Receipt className="h-3.5 w-3.5 text-[#0F5C5C]" />
                        <span>{t.students.collectFeeAction}</span>
                      </button>
                    )}
                  </div>
                  {!readOnly && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(student)}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-[#4D6A6A] hover:bg-[#EBF5F2] hover:text-[#0F5C5C]"
                        aria-label={t.edit}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingId(student.id)}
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
      )}

      {/* Add / Edit Modal Sheet */}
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
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#EBF3F1]">
              <h3 className="text-lg font-bold text-[#102A2A]">
                {editingStudent ? t.students.editTitle : t.students.addNew}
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

            <form onSubmit={handleSave} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#315050]">
                  {t.students.name} *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#315050]">
                    {t.students.admissionNo}
                  </label>
                  <input
                    type="text"
                    value={admissionNo}
                    onChange={(e) => setAdmissionNo(e.target.value)}
                    placeholder={t.students.autoGeneratedHint}
                    className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 text-sm text-[#102A2A] placeholder:text-xs placeholder:text-[#86A3A3] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#315050]">
                    {t.students.roll} *
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={roll}
                    onChange={(e) => setRoll(e.target.value)}
                    className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 text-sm text-[#102A2A] tabular-nums focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#315050]">
                    {t.students.classLabel} *
                  </label>
                  <select
                    value={classId}
                    onChange={(e) => setClassId(e.target.value as ClassId)}
                    className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                  >
                    {CLASS_IDS.map((cid) => (
                      <option key={cid} value={cid}>
                        {t.classes[cid]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#315050]">
                    {t.students.monthlyFee}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={monthlyFee}
                    onChange={(e) => setMonthlyFee(e.target.value)}
                    className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 text-sm text-[#102A2A] tabular-nums focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#315050]">
                  {t.students.guardianName} *
                </label>
                <input
                  type="text"
                  value={guardianName}
                  onChange={(e) => setGuardianName(e.target.value)}
                  className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#315050]">
                  {t.students.phone} *
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="017XX-XXXXXX"
                  className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 text-sm text-[#102A2A] tabular-nums focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#315050]">
                    {qs.sectionLabel}
                  </label>
                  <input
                    type="text"
                    value={section}
                    onChange={(e) => setSection(e.target.value)}
                    placeholder="ক / A"
                    className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#315050]">
                    {qs.academicYearLabel}
                  </label>
                  <input
                    type="text"
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                    placeholder="2026"
                    className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 text-sm text-[#102A2A] tabular-nums focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#315050]">
                  {t.students.address}
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                />
              </div>

              {formError && (
                <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">{formError}</p>
              )}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="min-h-[48px] flex-1 rounded-xl bg-[#EBF5F2] text-sm font-semibold text-[#102A2A] hover:bg-[#DCEBE7]"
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

      {/* Delete Confirm Modal */}
      {!readOnly && deletingId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setDeletingId(null)}
        >
          <div
            className="animate-sheet-up w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-[#102A2A]">{t.students.deleteConfirm}</h3>
            <p className="mt-1.5 text-sm text-[#4D6A6A]">
              {students.find((s) => s.id === deletingId)?.name}
            </p>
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
                  onDeleteStudent(deletingId);
                  setDeletingId(null);
                }}
                className="min-h-[44px] flex-1 rounded-xl bg-red-600 text-sm font-semibold text-white hover:bg-red-700"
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
