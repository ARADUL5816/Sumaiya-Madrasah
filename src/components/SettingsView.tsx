import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, Download, Upload, Save, AlertCircle, KeyRound, Lock, RefreshCw, Cloud } from 'lucide-react';
import type { HashedCredentialsMap, Language, MadrasahProfile, RoleCredentialsMap, UserRole } from '../types';
import { formatDate, toLocaleDigits, type TranslationDict } from '../i18n';
import {
  createBackupPayload,
  parseBackupJSON,
  type MadrasahBackupData,
  type MadrasahBackupPayload,
} from '../utils/storage';
import { getTodayISO } from '../data/seed';
import { firebaseConfig, isOfflinePersistenceEnabled } from '../firebase';
import type { SyncErrorKind, SyncState, UpsertBatchSummary } from '../utils/cloudSync';
import { SyncStatusBadge } from './SyncStatusBadge';
import { DeveloperCredit } from './DeveloperCredit';
import { GoogleDriveBackupCard } from './GoogleDriveBackupCard';
import { ReadOnlyBanner } from './ReadOnlyBanner';

export interface SaveCredentialsResult {
  ok: boolean;
  reason?: 'forbidden' | 'wrong_current' | 'crypto_unavailable';
  synced?: boolean;
  errorKind?: SyncErrorKind;
}

interface SettingsViewProps {
  lang: Language;
  t: TranslationDict;
  profile: MadrasahProfile;
  credentials: RoleCredentialsMap;
  hashedCredentials: Partial<HashedCredentialsMap>;
  backupData: MadrasahBackupData;
  syncState: SyncState;
  lastSyncedAt: string | null;
  hasPendingWrites: boolean;
  syncErrorKind: SyncErrorKind;
  syncedStudentsCount: number | null;
  onSyncNow: () => Promise<'pulled' | 'seeded' | 'merged' | 'offline'>;
  onPushAllLocal: () => Promise<UpsertBatchSummary>;
  onSave: (profile: MadrasahProfile) => void;
  onSaveCredentials: (
    role: UserRole,
    username: string,
    newPassword: string,
    currentAdminPassword?: string,
  ) => Promise<SaveCredentialsResult>;
  onRestoreBackup: (data: MadrasahBackupData) => void;
  onLockApp: () => void;
  onBack: () => void;
  focusSection?: 'backup';
  readOnly?: boolean;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  lang,
  t,
  profile,
  credentials,
  hashedCredentials,
  backupData,
  syncState,
  lastSyncedAt,
  hasPendingWrites,
  syncErrorKind,
  syncedStudentsCount,
  onSyncNow,
  onPushAllLocal,
  onSave,
  onSaveCredentials,
  onRestoreBackup,
  onLockApp,
  onBack,
  focusSection,
  readOnly = false,
}) => {
  const backupSectionRef = useRef<HTMLElement | null>(null);
  const [form, setForm] = useState<MadrasahProfile>(profile);
  const [saved, setSaved] = useState(false);
  const [syncMessage, setSyncMessage] = useState<{ kind: 'success' | 'warn'; text: string } | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);

  // Backup & Restore state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupMessage, setBackupMessage] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [pendingBackup, setPendingBackup] = useState<MadrasahBackupPayload | null>(null);

  // Security / PIN state
  const [pinRole, setPinRole] = useState<UserRole>('admin');
  const [pinUsername, setPinUsername] = useState<string>(
    hashedCredentials.admin?.username || credentials.admin.username,
  );
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinSaving, setPinSaving] = useState(false);
  const [pinMessage, setPinMessage] = useState<{ kind: 'success' | 'warn' | 'error'; text: string } | null>(null);

  useEffect(() => {
    setForm(profile);
  }, [profile]);

  useEffect(() => {
    if (focusSection === 'backup') {
      const timer = window.setTimeout(() => {
        backupSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
      return () => window.clearTimeout(timer);
    }
  }, [focusSection]);

  useEffect(() => {
    setPinUsername(hashedCredentials[pinRole]?.username || credentials[pinRole].username);
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
    setPinMessage(null);
    // Intentionally reset inputs only when switching the selected role
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinRole]);

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || pinSaving) return;
    const cleanUser = pinUsername.trim();
    const nextPass = newPin.trim();
    const confirmPass = confirmPin.trim();

    if (!cleanUser || nextPass.length < 4) {
      setPinMessage({ kind: 'error', text: t.auth.pinLengthError });
      return;
    }
    if (nextPass !== confirmPass) {
      setPinMessage({ kind: 'error', text: t.auth.pinMismatchError });
      return;
    }

    setPinSaving(true);
    const result = await onSaveCredentials(
      pinRole,
      cleanUser,
      nextPass,
      pinRole === 'admin' ? currentPin.trim() : undefined,
    );
    setPinSaving(false);

    if (!result.ok) {
      if (result.reason === 'wrong_current') {
        setPinMessage({ kind: 'error', text: t.auth.pinWrongCurrentError });
      } else if (result.reason === 'forbidden') {
        setPinMessage({
          kind: 'error',
          text:
            lang === 'ar'
              ? 'فقط المدير (Admin) يمكنه تغيير كلمات المرور.'
              : lang === 'en'
                ? 'Only Admin can change passwords.'
                : 'শুধুমাত্র অ্যাডমিন পাসওয়ার্ড পরিবর্তন করতে পারবেন।',
        });
      } else {
        setPinMessage({
          kind: 'error',
          text:
            lang === 'ar'
              ? 'تعذر تشفير كلمة المرور في هذا المتصفح (يتطلب HTTPS).'
              : lang === 'en'
                ? 'Unable to hash password in this browser context (HTTPS required).'
                : 'এই ব্রাউজারে পাসওয়ার্ড নিরাপদভাবে সংরক্ষণ করা যায়নি (HTTPS সংযোগ প্রয়োজন)।',
        });
      }
      return;
    }

    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');

    if (result.synced) {
      setPinMessage({
        kind: 'success',
        text:
          lang === 'ar'
            ? 'تم حفظ كلمة المرور وتفعيلها على جميع الأجهزة (الهاتف والكمبيوتر).'
            : lang === 'en'
              ? 'Password saved and synced to all devices (phone & laptop).'
              : 'পাসওয়ার্ড সংরক্ষিত হয়েছে এবং ফোন ও ল্যাপটপসহ সব ডিভাইসে কার্যকর হয়েছে।',
      });
    } else if (result.errorKind === 'permission') {
      setPinMessage({
        kind: 'warn',
        text:
          lang === 'ar'
            ? 'تم الحفظ محلياً، لكن فشلت المزامنة السحابية. يرجى تحديث Firestore Rules لـ settings/auth.'
            : lang === 'en'
              ? 'Saved on this device, but cloud sync failed. Please publish updated Firestore Rules for settings/auth.'
              : 'এই ডিভাইসে সংরক্ষিত হয়েছে, তবে ক্লাউডে সিঙ্ক হয়নি। Firebase Console-এ আপডেট করা Firestore Rules (settings/auth) Publish করুন।',
      });
    } else {
      setPinMessage({
        kind: 'warn',
        text:
          lang === 'ar'
            ? 'تم الحفظ على هذا الجهاز (دون إنترنت). يرجى الحفظ مرة أخرى عند الاتصال للمزامنة.'
            : lang === 'en'
              ? 'Saved on this device only (offline). Please save again when online to sync across devices.'
              : 'অফলাইনে থাকায় এই ডিভাইসে সংরক্ষিত হয়েছে। সব ডিভাইসে কার্যকর করতে ইন্টারনেট সংযোগ দিয়ে আবার সংরক্ষণ করুন।',
      });
    }
    window.setTimeout(() => setPinMessage(null), 6000);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    onSave({
      ...form,
      email: (form.email ?? 'hazratsumaiyarnuranimadrasha@gmail.com').trim(),
      defaultMonthlyFee: Math.max(0, Number(form.defaultMonthlyFee) || 0),
    });
    setSaved(true);
    window.setTimeout(() => setSaved(false), 3000);
  };

  const handleExportBackup = () => {
    const payload = createBackupPayload(backupData);
    const jsonString = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sumaiya-madrasah-backup-${getTodayISO()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setBackupMessage({ kind: 'success', text: t.settings.exportSuccess });
    window.setTimeout(() => setBackupMessage(null), 4000);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (readOnly) {
      e.target.value = '';
      return;
    }
    const file = e.target.files?.[0];
    // Reset input value so the same file can be re-selected later if needed
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = parseBackupJSON(text);
      if (!parsed) {
        setBackupMessage({ kind: 'error', text: t.settings.importError });
        return;
      }
      setBackupMessage(null);
      setPendingBackup(parsed);
    } catch {
      setBackupMessage({ kind: 'error', text: t.settings.importError });
    }
  };

  const handleConfirmRestore = () => {
    if (readOnly || !pendingBackup) return;
    onRestoreBackup(pendingBackup.data);
    setPendingBackup(null);
    setBackupMessage({ kind: 'success', text: t.settings.importSuccess });
    window.setTimeout(() => setBackupMessage(null), 4500);
  };

  return (
    <div className="animate-fade-up space-y-5 pb-6">
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onBack}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-[#DFECE9] text-[#102A2A] hover:bg-[#EBF5F2]"
          aria-label={t.menu.backToMenu}
        >
          <ArrowLeft className={`h-4.5 w-4.5 ${lang === 'ar' ? 'rotate-180' : ''}`} />
        </button>
        <div>
          <h2 className="text-lg font-bold text-[#102A2A] sm:text-xl">{t.settings.title}</h2>
          <p className="text-xs text-[#4D6A6A]">{t.settings.subtitle}</p>
        </div>
      </div>

      {readOnly && <ReadOnlyBanner lang={lang} />}

      {/* Cloud Sync (Firebase Firestore) Card */}
      <section className="surface-card space-y-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F4F1] text-[#0F5C5C]">
              <Cloud className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-[#102A2A]">{t.sync.cardTitle}</h3>
              <p className="mt-0.5 text-xs leading-relaxed text-[#4D6A6A]">
                {t.sync.cardSubtitle}
              </p>
            </div>
          </div>
          <SyncStatusBadge state={syncBusy || pushBusy ? 'syncing' : syncState} t={t} variant="full" />
        </div>

        <div className="rounded-xl bg-[#F4F8F7] px-3.5 py-2.5 text-xs text-[#315050] space-y-1">
          <p className="flex flex-wrap items-center justify-between gap-2">
            <span>{t.sync.projectLabel}:</span>
            <span dir="ltr" className="font-mono font-semibold text-[#0F5C5C]">
              {firebaseConfig.projectId}
            </span>
          </p>
          <p className="flex flex-wrap items-center justify-between gap-2">
            <span>{t.sync.syncedStudentsLabel}:</span>
            <span className="font-semibold text-[#0F5C5C] tabular-nums">
              {toLocaleDigits(backupData.students.length, lang)} / {syncedStudentsCount !== null ? toLocaleDigits(syncedStudentsCount, lang) : '—'}
            </span>
          </p>
          <p className="flex flex-wrap items-center justify-between gap-2">
            <span>{t.sync.lastSyncedLabel}:</span>
            <span className="font-semibold text-[#102A2A] tabular-nums">
              {lastSyncedAt
                ? `${formatDate(lastSyncedAt.slice(0, 10), lang)} · ${toLocaleDigits(
                    new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    lang,
                  )}`
                : t.sync.neverSynced}
            </span>
          </p>
          <p className="text-[11px] text-[#4D6A6A] pt-1">
            {isOfflinePersistenceEnabled ? t.sync.offlineCacheReady : t.sync.offlineQueueHint}
          </p>
        </div>

        {hasPendingWrites && (
          <p className="flex items-center gap-1.5 text-xs font-medium text-amber-800">
            <RefreshCw className="h-3.5 w-3.5 animate-spin shrink-0" />
            <span>{t.sync.pendingChangesLabel}</span>
          </p>
        )}

        {syncErrorKind === 'permission' && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{t.sync.permissionErrorHint}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <button
            type="button"
            disabled={readOnly || syncBusy || pushBusy || syncState === 'syncing'}
            onClick={async () => {
              if (readOnly) return;
              setSyncBusy(true);
              setSyncMessage(null);
              const res = await onSyncNow();
              setSyncBusy(false);
              if (res === 'merged') {
                setSyncMessage({ kind: 'success', text: t.sync.mergedSuccessMsg });
              } else if (res === 'pulled') {
                setSyncMessage({ kind: 'success', text: t.sync.syncSuccessMsg });
              } else if (res === 'seeded') {
                setSyncMessage({ kind: 'success', text: t.sync.seededSuccessMsg });
              } else {
                setSyncMessage({ kind: 'warn', text: t.sync.syncOfflineMsg });
              }
              window.setTimeout(() => setSyncMessage(null), 5000);
            }}
            className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#0F5C5C] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0A4343] disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 shrink-0 ${syncBusy || syncState === 'syncing' ? 'animate-spin' : ''}`} />
            <span>{syncBusy || syncState === 'syncing' ? t.sync.syncingBtn : t.sync.syncNowBtn}</span>
          </button>

          <button
            type="button"
            disabled={readOnly || pushBusy || syncBusy || syncState === 'syncing'}
            onClick={async () => {
              if (readOnly) return;
              setPushBusy(true);
              setSyncMessage(null);
              const summary = await onPushAllLocal();
              setPushBusy(false);
              if (summary.errorKind === 'offline') {
                setSyncMessage({ kind: 'warn', text: t.sync.syncOfflineMsg });
              } else if (summary.errorKind === 'permission' && summary.upserted === 0) {
                setSyncMessage({ kind: 'warn', text: t.sync.permissionErrorHint });
              } else if (summary.failed > 0) {
                setSyncMessage({
                  kind: 'warn',
                  text: `${t.sync.pushAllPartialMsg} ${toLocaleDigits(summary.upserted, lang)} / ${toLocaleDigits(summary.failed, lang)} (${t.settings.backupSummaryStudents}: ${toLocaleDigits(summary.studentsUpserted, lang)}/${toLocaleDigits(summary.studentsAttempted, lang)})`,
                });
              } else {
                setSyncMessage({
                  kind: 'success',
                  text: `${t.sync.pushAllSuccessMsg} ${toLocaleDigits(summary.upserted, lang)} (${t.settings.backupSummaryStudents}: ${toLocaleDigits(summary.studentsUpserted, lang)}/${toLocaleDigits(summary.studentsAttempted, lang)})`,
                });
              }
              window.setTimeout(() => setSyncMessage(null), 6000);
            }}
            className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#0F5C5C] bg-[#E6F4F1] px-4 text-sm font-semibold text-[#0F5C5C] transition-colors hover:bg-[#D5ECE7] disabled:opacity-60"
          >
            <Upload className={`h-4 w-4 shrink-0 ${pushBusy ? 'animate-pulse' : ''}`} />
            <span>{pushBusy ? t.sync.pushingAllBtn : t.sync.pushAllBtn}</span>
          </button>

          <button
            type="button"
            onClick={handleExportBackup}
            className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#0F5C5C] bg-white px-4 text-sm font-semibold text-[#0F5C5C] transition-colors hover:bg-[#E6F4F1]"
          >
            <Download className="h-4 w-4 shrink-0" />
            <span>{t.settings.exportBackup}</span>
          </button>
        </div>

        {syncMessage && (
          <div
            role="status"
            className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold ${
              syncMessage.kind === 'success'
                ? 'bg-[#E6F4F1] text-[#0F5C5C]'
                : 'bg-amber-50 text-amber-800'
            }`}
          >
            {syncMessage.kind === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{syncMessage.text}</span>
          </div>
        )}
      </section>

      {/* Backup & Restore Card */}
      <section
        id="backup-restore"
        ref={backupSectionRef}
        className={`surface-card scroll-mt-20 space-y-4 p-4 sm:p-6 ${
          focusSection === 'backup' ? 'ring-2 ring-[#0F5C5C]/25' : ''
        }`}
      >
        <div>
          <h3 className="text-base font-bold text-[#102A2A]">{t.settings.backupTitle}</h3>
          <p className="mt-1 text-xs leading-relaxed text-[#4D6A6A] sm:text-sm">
            {t.settings.backupSubtitle}
          </p>
        </div>

        {/* Live Data Count Summary */}
        <p className="rounded-xl bg-[#F4F8F7] px-3.5 py-2.5 text-xs font-medium text-[#315050] tabular-nums">
          <span>
            {t.settings.backupSummaryStudents}: {toLocaleDigits(backupData.students.length, lang)}
          </span>
          <span className="mx-1.5 opacity-60" aria-hidden="true">·</span>
          <span>
            {t.settings.backupSummaryStaff}: {toLocaleDigits(backupData.staff.length, lang)}
          </span>
          <span className="mx-1.5 opacity-60" aria-hidden="true">·</span>
          <span>
            {t.settings.backupSummaryReceipts}: {toLocaleDigits(backupData.payments.length, lang)}
          </span>
          <span className="mx-1.5 opacity-60" aria-hidden="true">·</span>
          <span>
            {t.settings.backupSummaryExams}: {toLocaleDigits(backupData.exams.length, lang)}
          </span>
          <span className="mx-1.5 opacity-60" aria-hidden="true">·</span>
          <span>
            {t.settings.backupSummaryAccounts}: {toLocaleDigits(backupData.accounts.length, lang)}
          </span>
          <span className="mx-1.5 opacity-60" aria-hidden="true">·</span>
          <span>
            {t.settings.backupSummaryNotices}: {toLocaleDigits(backupData.notices.length, lang)}
          </span>
        </p>

        <GoogleDriveBackupCard
          lang={lang}
          t={t}
          backupData={backupData}
          onRestoreBackup={onRestoreBackup}
          readOnly={readOnly}
        />

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleFileChange}
          className="hidden"
          aria-hidden="true"
        />

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={handleExportBackup}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#0F5C5C] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0A4343] active:scale-[0.99]"
          >
            <Download className="h-4.5 w-4.5 shrink-0" />
            <span>{t.settings.exportBackup}</span>
          </button>

          <button
            type="button"
            disabled={readOnly}
            onClick={() => !readOnly && fileInputRef.current?.click()}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#E6F4F1] px-4 text-sm font-semibold text-[#0F5C5C] transition-colors hover:bg-[#D2EAE4] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55"
          >
            <Upload className="h-4.5 w-4.5 shrink-0" />
            <span>{t.settings.importBackup}</span>
          </button>
        </div>

        {backupMessage && (
          <div
            role="status"
            className={`flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold ${
              backupMessage.kind === 'success'
                ? 'bg-[#E6F4F1] text-[#0F5C5C]'
                : 'bg-red-50 text-red-700'
            }`}
          >
            {backupMessage.kind === 'success' ? (
              <CheckCircle2 className="h-4.5 w-4.5 shrink-0" />
            ) : (
              <AlertCircle className="h-4.5 w-4.5 shrink-0" />
            )}
            <span>{backupMessage.text}</span>
          </div>
        )}
      </section>

      {/* Madrasah Profile Form */}
      <form onSubmit={handleSubmit} className="surface-card space-y-4 p-4 sm:p-6">
        <fieldset disabled={readOnly} className="grid grid-cols-1 gap-3.5 md:grid-cols-2 disabled:opacity-80">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#315050]">
              {t.settings.madrasahNameBn}
            </label>
            <input
              type="text"
              value={form.nameBn}
              onChange={(e) => setForm({ ...form, nameBn: e.target.value })}
              className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#315050]">
              {t.settings.madrasahNameAr}
            </label>
            <input
              type="text"
              dir="rtl"
              value={form.nameAr}
              onChange={(e) => setForm({ ...form, nameAr: e.target.value })}
              className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-[#315050]">
              {t.settings.madrasahNameEn}
            </label>
            <input
              type="text"
              value={form.nameEn}
              onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
              className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#315050]">
              {t.settings.addressBn}
            </label>
            <input
              type="text"
              value={form.addressBn}
              onChange={(e) => setForm({ ...form, addressBn: e.target.value })}
              className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#315050]">
              {t.settings.addressAr}
            </label>
            <input
              type="text"
              dir="rtl"
              value={form.addressAr}
              onChange={(e) => setForm({ ...form, addressAr: e.target.value })}
              className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-[#315050]">
              {t.settings.addressEn}
            </label>
            <input
              type="text"
              value={form.addressEn}
              onChange={(e) => setForm({ ...form, addressEn: e.target.value })}
              className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#315050]">
              {t.settings.phone}
            </label>
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 text-sm text-[#102A2A] tabular-nums focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#315050]">
              {t.settings.defaultFee}
            </label>
            <input
              type="number"
              min="0"
              value={form.defaultMonthlyFee}
              onChange={(e) =>
                setForm({ ...form, defaultMonthlyFee: Number(e.target.value) || 0 })
              }
              className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 text-sm text-[#102A2A] tabular-nums focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#315050]">
              {t.settings.principal}
            </label>
            <input
              type="text"
              value={form.principalName}
              onChange={(e) => setForm({ ...form, principalName: e.target.value })}
              className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#315050]">
              {t.settings.established}
            </label>
            <input
              type="text"
              value={form.established}
              onChange={(e) => setForm({ ...form, established: e.target.value })}
              className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 text-sm text-[#102A2A] tabular-nums focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-[#315050]">
              {t.settings.email}
            </label>
            <input
              type="email"
              dir="ltr"
              value={form.email ?? 'hazratsumaiyarnuranimadrasha@gmail.com'}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="hazratsumaiyarnuranimadrasha@gmail.com"
              className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
            />
          </div>
        </fieldset>

        {saved && (
          <div className="flex items-center gap-2 rounded-xl bg-[#E6F4F1] px-4 py-3 text-sm font-semibold text-[#0F5C5C]">
            <CheckCircle2 className="h-4.5 w-4.5 shrink-0" />
            <span>{t.settings.savedMsg}</span>
          </div>
        )}

        {!readOnly && (
          <button
            type="submit"
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F5C5C] text-base font-semibold text-white hover:bg-[#0A4343]"
          >
            <Save className="h-4.5 w-4.5" />
            <span>{t.save}</span>
          </button>
        )}
      </form>

      {/* Change Password / PIN Card */}
      <form onSubmit={handleSavePin} className="surface-card space-y-4 p-4 sm:p-6">
        <div className="flex items-start gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F4F1] text-[#0F5C5C]">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#102A2A]">{t.auth.changePinTitle}</h3>
            <p className="mt-0.5 text-xs text-[#4D6A6A]">{t.auth.changePinSubtitle}</p>
          </div>
        </div>

        {readOnly && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-800">
            <Lock className="h-4 w-4 shrink-0" />
            <span>
              {lang === 'ar'
                ? 'فقط المدير (Admin) يمكنه تغيير كلمات المرور.'
                : lang === 'en'
                  ? 'Only Admin can change passwords.'
                  : 'শুধুমাত্র অ্যাডমিন (মুহতামিম) পাসওয়ার্ড পরিবর্তন করতে পারবেন।'}
            </span>
          </div>
        )}

        <fieldset disabled={readOnly} className="space-y-4 disabled:opacity-75">
        <div className="grid grid-cols-3 gap-2">
          {(['admin', 'accountant', 'teacher'] as UserRole[]).map((role) => {
            const label =
              role === 'admin'
                ? t.auth.roleAdmin
                : role === 'accountant'
                  ? t.auth.roleAccountant
                  : t.auth.roleTeacher;
            const active = pinRole === role;
            return (
              <button
                key={role}
                type="button"
                onClick={() => setPinRole(role)}
                className={`min-h-[42px] rounded-xl px-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#0F5C5C] text-white'
                    : 'bg-[#EBF5F2] text-[#315050] hover:bg-[#DAEBE6]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <p className="text-xs text-[#4D6A6A]">
          {pinRole === 'admin' ? t.auth.adminOwnPinHint : t.auth.resetStaffPinHint}
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#315050]">
              {t.auth.usernameLabel}
            </label>
            <input
              type="text"
              dir="ltr"
              value={pinUsername}
              onChange={(e) => setPinUsername(e.target.value)}
              className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
              required
            />
          </div>

          {pinRole === 'admin' && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#315050]">
                {t.auth.currentPinLabel}
              </label>
              <input
                type="password"
                dir="ltr"
                value={currentPin}
                onChange={(e) => setCurrentPin(e.target.value)}
                placeholder="••••"
                className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                required
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#315050]">
              {t.auth.newPinLabel}
            </label>
            <input
              type="password"
              dir="ltr"
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              placeholder={t.auth.pinPlaceholder}
              className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#315050]">
              {t.auth.confirmPinLabel}
            </label>
            <input
              type="password"
              dir="ltr"
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value)}
              placeholder={t.auth.pinPlaceholder}
              className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
              required
            />
          </div>
        </div>
        </fieldset>

        {pinMessage && (
          <div
            role="status"
            className={`flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold ${
              pinMessage.kind === 'success'
                ? 'bg-[#E6F4F1] text-[#0F5C5C]'
                : pinMessage.kind === 'warn'
                  ? 'bg-amber-50 text-amber-800'
                  : 'bg-red-50 text-red-700'
            }`}
          >
            {pinMessage.kind === 'success' ? (
              <CheckCircle2 className="h-4.5 w-4.5 shrink-0" />
            ) : (
              <AlertCircle className="h-4.5 w-4.5 shrink-0" />
            )}
            <span>{pinMessage.text}</span>
          </div>
        )}

        {!readOnly && (
          <button
            type="submit"
            disabled={pinSaving}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F5C5C] text-sm font-semibold text-white hover:bg-[#0A4343] disabled:opacity-60"
          >
            <KeyRound className={`h-4 w-4 ${pinSaving ? 'animate-pulse' : ''}`} />
            <span>
              {pinSaving
                ? lang === 'ar'
                  ? 'جارٍ الحفظ والمزامنة...'
                  : lang === 'en'
                    ? 'Saving & syncing...'
                    : 'সংরক্ষণ ও সিঙ্ক হচ্ছে...'
                : t.auth.savePinBtn}
            </span>
          </button>
        )}
      </form>

      {/* Lock App Card */}
      <section className="surface-card flex items-center justify-between gap-3 p-4 sm:p-5">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-[#102A2A]">{t.auth.lockApp}</h3>
          <p className="mt-0.5 text-xs text-[#4D6A6A]">{t.auth.lockAppDesc}</p>
        </div>
        <button
          type="button"
          onClick={onLockApp}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-[#FDF2EC] px-4 text-xs font-semibold text-[#B45309] hover:bg-[#FCE6DA] whitespace-nowrap"
        >
          <Lock className="h-4 w-4" />
          <span>{t.auth.lockApp}</span>
        </button>
      </section>

      <DeveloperCredit lang={lang} variant="card" />

      {/* Restore Confirmation Modal */}
      {pendingBackup && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setPendingBackup(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="animate-sheet-up w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-[#102A2A]">{t.settings.restoreConfirmTitle}</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#4D6A6A]">
              {t.settings.restoreConfirmBody}
            </p>
            <div className="mt-3 rounded-xl bg-[#F4F8F7] p-3 text-xs text-[#315050] space-y-1 tabular-nums">
              <p className="font-semibold text-[#0F5C5C]">
                {t.settings.backupDateLabel}: {formatDate(pendingBackup.exportedAt.slice(0, 10), lang)}
              </p>
              <p>
                {t.settings.backupSummaryStudents}: {toLocaleDigits(pendingBackup.data.students.length, lang)} ·{' '}
                {t.settings.backupSummaryReceipts}: {toLocaleDigits(pendingBackup.data.payments.length, lang)} ·{' '}
                {t.settings.backupSummaryExams}: {toLocaleDigits(pendingBackup.data.exams.length, lang)} ·{' '}
                {t.settings.backupSummaryAccounts}: {toLocaleDigits(pendingBackup.data.accounts.length, lang)} ·{' '}
                {t.settings.backupSummaryNotices}: {toLocaleDigits(pendingBackup.data.notices.length, lang)}
              </p>
            </div>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setPendingBackup(null)}
                className="min-h-[44px] flex-1 rounded-xl bg-[#EBF5F2] text-sm font-semibold text-[#102A2A]"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={handleConfirmRestore}
                className="min-h-[44px] flex-1 rounded-xl bg-[#0F5C5C] text-sm font-semibold text-white hover:bg-[#0A4343]"
              >
                {t.settings.restoreConfirmBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
