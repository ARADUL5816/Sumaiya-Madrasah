import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  CloudUpload,
  HardDrive,
  Loader2,
  LogOut,
  RefreshCw,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { Language } from '../types';
import { formatDate, toLocaleDigits, type TranslationDict } from '../i18n';
import {
  createBackupPayload,
  type MadrasahBackupData,
  type MadrasahBackupPayload,
} from '../utils/storage';
import {
  DRIVE_BACKUP_FILENAME,
  DriveAuthError,
  deleteDriveBackup,
  downloadDriveBackup,
  findPrimaryDriveBackup,
  initDriveAuth,
  listDriveBackupFiles,
  saveBackupToDrive,
  signInGoogleDrive,
  signOutGoogleDrive,
  type DriveBackupFile,
} from '../utils/googleDriveBackup';

interface GoogleDriveBackupCardProps {
  lang: Language;
  t: TranslationDict;
  backupData: MadrasahBackupData;
  onRestoreBackup: (data: MadrasahBackupData) => void;
  readOnly?: boolean;
}

const AUTO_BACKUP_PREF_KEY = 'sumaiya_gdrive_auto_backup_v1';

const DRIVE_UI: Record<
  Language,
  {
    title: string;
    subtitle: string;
    signInLabel: string;
    signingIn: string;
    connectedAs: string;
    disconnect: string;
    saveBtn: string;
    saving: string;
    refreshBtn: string;
    autoLabel: string;
    autoHint: string;
    lastSavedPrefix: string;
    filesTitle: string;
    noFiles: string;
    restoreBtn: string;
    deleteBtn: string;
    cancelBtn: string;
    confirmOverwriteTitle: string;
    confirmOverwriteBody: string;
    confirmOverwriteBtn: string;
    confirmRestoreTitle: string;
    confirmRestoreBody: string;
    confirmRestoreBtn: string;
    confirmDeleteTitle: string;
    confirmDeleteBody: string;
    confirmDeleteBtn: string;
    saveSuccess: string;
    deleteSuccess: string;
    restoreSuccess: string;
    authExpired: string;
    popupError: string;
    popupClosed: string;
    unauthorizedDomainPrefix: string;
    unauthorizedDomainSuffix: string;
    providerDisabledError: string;
    networkError: string;
    genericError: string;
    invalidFileError: string;
    preferredHint: string;
  }
> = {
  bn: {
    title: 'Google Drive ব্যাকআপ ও রিস্টোর',
    subtitle:
      'আপনার পছন্দের Gmail অ্যাকাউন্ট (যেমন: hazratsumaiyarnuranimadrasha@gmail.com) যুক্ত করে সব তথ্যের ব্যাকআপ সরাসরি Google Drive-এ সংরক্ষণ ও রিস্টোর করুন।',
    signInLabel: 'Sign in with Google',
    signingIn: 'যুক্ত হচ্ছে...',
    connectedAs: 'সংযুক্ত অ্যাকাউন্ট:',
    disconnect: 'বিচ্ছিন্ন করুন',
    saveBtn: 'Drive-এ ব্যাকআপ সেভ করুন',
    saving: 'আপলোড হচ্ছে...',
    refreshBtn: 'তালিকা রিফ্রেশ',
    autoLabel: 'স্বয়ংক্রিয় ব্যাকআপ (চালু সেশনে)',
    autoHint: 'চালু থাকলে তথ্য পরিবর্তনের ১৫ সেকেন্ড পর স্বয়ংক্রিয়ভাবে Google Drive-এ আপডেট হবে।',
    lastSavedPrefix: 'সর্বশেষ Drive ব্যাকআপ:',
    filesTitle: 'Google Drive-এ সংরক্ষিত ব্যাকআপ ফাইলসমূহ',
    noFiles: 'এখনো Google Drive-এ কোনো ব্যাকআপ ফাইল নেই।',
    restoreBtn: 'রিস্টোর',
    deleteBtn: 'মুছুন',
    cancelBtn: 'বাতিল',
    confirmOverwriteTitle: 'Google Drive ব্যাকআপ আপডেট করবেন?',
    confirmOverwriteBody:
      'Google Drive-এ আগের সংরক্ষিত ব্যাকআপ ফাইলটি (sumaiya-madrasah-auto-backup.json) বর্তমান তথ্য দিয়ে আপডেট করা হবে।',
    confirmOverwriteBtn: 'হ্যাঁ, আপডেট করুন',
    confirmRestoreTitle: 'Google Drive থেকে রিস্টোর করবেন?',
    confirmRestoreBody:
      'এই ব্যাকআপ ফাইলটির তথ্য দিয়ে বর্তমান অ্যাপের সকল রেকর্ড প্রতিস্থাপন করা হবে।',
    confirmRestoreBtn: 'হ্যাঁ, রিস্টোর করুন',
    confirmDeleteTitle: 'ব্যাকআপ ফাইল মুছে ফেলবেন?',
    confirmDeleteBody:
      'Google Drive থেকে এই ব্যাকআপ ফাইলটি স্থায়ীভাবে মুছে ফেলা হবে। এটি আর ফিরিয়ে আনা যাবে না।',
    confirmDeleteBtn: 'হ্যাঁ, মুছুন',
    saveSuccess: 'Google Drive-এ ব্যাকআপ সফলভাবে সংরক্ষিত হয়েছে।',
    deleteSuccess: 'Google Drive থেকে ব্যাকআপ ফাইলটি মুছে ফেলা হয়েছে।',
    restoreSuccess: 'Google Drive থেকে সকল তথ্য সফলভাবে রিস্টোর হয়েছে।',
    authExpired: 'Google Drive সেশনের মেয়াদ শেষ হয়েছে। অনুগ্রহ করে আবার সাইন-ইন করুন।',
    popupError: 'পপ-আপ ব্লক করা হয়েছে। অনুগ্রহ করে ব্রাউজারে পপ-আপ অনুমতি দিয়ে আবার চেষ্টা করুন।',
    popupClosed: 'সাইন-ইন উইন্ডো বন্ধ হয়ে গেছে। অনুগ্রহ করে আবার চেষ্টা করুন।',
    unauthorizedDomainPrefix: 'এই ডোমেইনটি (',
    unauthorizedDomainSuffix: ') এখনো Firebase Authorized Domains-এ যুক্ত করা হয়নি। Firebase Console → Authentication → Settings → Authorized domains-এ এটি যুক্ত করুন।',
    providerDisabledError: 'Firebase Console-এ Google Sign-In চালু করা নেই।',
    networkError: 'ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।',
    genericError: 'Google Drive-এ যোগাযোগ করতে সমস্যা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।',
    invalidFileError: 'ব্যাকআপ ফাইলটি সঠিক নয় বা পড়া যায়নি।',
    preferredHint: 'সাইন-ইন পপ-আপে আপনার পছন্দের Gmail বেছে নিতে পারবেন।',
  },
  ar: {
    title: 'النسخ الاحتياطي والاستعادة عبر Google Drive',
    subtitle:
      'اربط حساب Gmail المفضل لديك لحفظ واستعادة نسخ احتياطية لجميع بيانات المدرسة مباشرةً في Google Drive.',
    signInLabel: 'Sign in with Google',
    signingIn: 'جارٍ الاتصال...',
    connectedAs: 'الحساب المتصل:',
    disconnect: 'فصل الحساب',
    saveBtn: 'حفظ النسخة في Drive',
    saving: 'جارٍ الرفع...',
    refreshBtn: 'تحديث القائمة',
    autoLabel: 'نسخ احتياطي تلقائي (خلال الجلسة)',
    autoHint: 'عند التفعيل يتم تحديث النسخة في Google Drive تلقائياً بعد 15 ثانية من أي تعديل.',
    lastSavedPrefix: 'آخر نسخة في Drive:',
    filesTitle: 'ملفات النسخ الاحتياطي المحفوظة في Google Drive',
    noFiles: 'لا توجد ملفات نسخ احتياطي في Google Drive بعد.',
    restoreBtn: 'استعادة',
    deleteBtn: 'حذف',
    cancelBtn: 'إلغاء',
    confirmOverwriteTitle: 'تحديث النسخة الاحتياطية في Drive؟',
    confirmOverwriteBody:
      'سيتم تحديث الملف السابق (sumaiya-madrasah-auto-backup.json) في Google Drive بالبيانات الحالية.',
    confirmOverwriteBtn: 'نعم، تحديث',
    confirmRestoreTitle: 'الاستعادة من Google Drive؟',
    confirmRestoreBody:
      'سيتم استبدال بيانات التطبيق الحالية بمحتوى ملف النسخة الاحتياطية المحدد.',
    confirmRestoreBtn: 'نعم، استعادة',
    confirmDeleteTitle: 'حذف ملف النسخة الاحتياطية؟',
    confirmDeleteBody: 'سيتم حذف هذا الملف نهائياً من Google Drive ولا يمكن التراجع عن ذلك.',
    confirmDeleteBtn: 'نعم، حذف',
    saveSuccess: 'تم حفظ النسخة الاحتياطية في Google Drive بنجاح.',
    deleteSuccess: 'تم حذف ملف النسخة الاحتياطية من Google Drive.',
    restoreSuccess: 'تمت استعادة جميع البيانات من Google Drive بنجاح.',
    authExpired: 'انتهت جلسة Google Drive. يرجى تسجيل الدخول مرة أخرى.',
    popupError: 'تم حظر النافذة المنبثقة. يرجى السماح بالنوافذ المنبثقة والمحاولة مرة أخرى.',
    popupClosed: 'تم إغلاق نافذة تسجيل الدخول قبل الإكمال. يرجى المحاولة مرة أخرى.',
    unauthorizedDomainPrefix: 'هذا النطاق (',
    unauthorizedDomainSuffix: ') غير مضاف بعد في Firebase Authorized Domains. أضفه من Firebase Console ← Authentication ← Settings ← Authorized domains.',
    providerDisabledError: 'تسجيل الدخول عبر Google غير مفعّل في Firebase Console.',
    networkError: 'تحقق من الاتصال بالإنترنت ثم حاول مرة أخرى.',
    genericError: 'تعذر الاتصال بـ Google Drive. يرجى المحاولة لاحقاً.',
    invalidFileError: 'ملف النسخة الاحتياطية غير صالح.',
    preferredHint: 'يمكنك اختيار حساب Gmail الذي تريده من نافذة تسجيل الدخول.',
  },
  en: {
    title: 'Google Drive Backup & Restore',
    subtitle:
      'Connect your preferred Gmail account (e.g., hazratsumaiyarnuranimadrasha@gmail.com) to save, update, and restore Madrasah backups directly in Google Drive.',
    signInLabel: 'Sign in with Google',
    signingIn: 'Connecting...',
    connectedAs: 'Connected account:',
    disconnect: 'Disconnect',
    saveBtn: 'Save Backup to Drive',
    saving: 'Uploading...',
    refreshBtn: 'Refresh List',
    autoLabel: 'Auto-backup (active session)',
    autoHint: 'When enabled, updates the Google Drive backup automatically 15s after changes.',
    lastSavedPrefix: 'Last Drive backup:',
    filesTitle: 'Saved Backups in Google Drive',
    noFiles: 'No backup files found in Google Drive yet.',
    restoreBtn: 'Restore',
    deleteBtn: 'Delete',
    cancelBtn: 'Cancel',
    confirmOverwriteTitle: 'Update Google Drive Backup?',
    confirmOverwriteBody:
      'Your existing backup file (sumaiya-madrasah-auto-backup.json) in Google Drive will be updated with the latest records.',
    confirmOverwriteBtn: 'Yes, Update',
    confirmRestoreTitle: 'Restore from Google Drive?',
    confirmRestoreBody:
      'All current records in the app will be replaced with the contents of this Drive backup file.',
    confirmRestoreBtn: 'Yes, Restore',
    confirmDeleteTitle: 'Delete Backup File?',
    confirmDeleteBody:
      'This backup file will be permanently deleted from Google Drive. This cannot be undone.',
    confirmDeleteBtn: 'Yes, Delete',
    saveSuccess: 'Backup saved to Google Drive successfully.',
    deleteSuccess: 'Backup file deleted from Google Drive.',
    restoreSuccess: 'All data restored from Google Drive successfully.',
    authExpired: 'Your Google Drive session expired. Please sign in again.',
    popupError: 'Pop-up was blocked. Please allow pop-ups in your browser and try again.',
    popupClosed: 'The sign-in pop-up was closed before finishing. Please try again.',
    unauthorizedDomainPrefix: 'This domain (',
    unauthorizedDomainSuffix: ') is not yet added to Firebase Authorized Domains. Add it in Firebase Console → Authentication → Settings → Authorized domains.',
    providerDisabledError: 'Google Sign-In is disabled in Firebase Console.',
    networkError: 'Check your internet connection and try again.',
    genericError: 'Could not reach Google Drive right now. Please try again.',
    invalidFileError: 'Invalid backup file format.',
    preferredHint: 'You can pick whichever Gmail account you prefer in the Google sign-in pop-up.',
  },
};

function formatFileSize(bytesStr?: string): string {
  const bytes = Number(bytesStr || 0);
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const GoogleDriveBackupCard: React.FC<GoogleDriveBackupCardProps> = ({
  lang,
  t,
  backupData,
  onRestoreBackup,
  readOnly = false,
}) => {
  const ui = DRIVE_UI[lang];

  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const [files, setFiles] = useState<DriveBackupFile[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [busySave, setBusySave] = useState(false);
  const [busyFileId, setBusyFileId] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  const [autoBackupEnabled, setAutoBackupEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(AUTO_BACKUP_PREF_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  // Explicit confirmation modals for mutating Drive operations
  const [confirmOverwriteFile, setConfirmOverwriteFile] = useState<DriveBackupFile | null>(null);
  const [confirmDeleteFile, setConfirmDeleteFile] = useState<DriveBackupFile | null>(null);
  const [pendingRestore, setPendingRestore] = useState<{
    file: DriveBackupFile;
    payload: MadrasahBackupPayload;
  } | null>(null);

  const backupDataRef = useRef(backupData);
  backupDataRef.current = backupData;
  const lastUploadedSignatureRef = useRef<string>('');

  const handleAuthExpired = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    setFiles([]);
    setNotice({ kind: 'error', text: ui.authExpired });
  }, [ui.authExpired]);

  const refreshFiles = useCallback(
    async (token: string) => {
      setLoadingFiles(true);
      try {
        const list = await listDriveBackupFiles(token);
        setFiles(list);
        const primary = list.find((f) => f.name === DRIVE_BACKUP_FILENAME);
        if (primary?.modifiedTime) {
          setLastSavedAt(primary.modifiedTime);
        }
      } catch (err) {
        if (err instanceof DriveAuthError) {
          handleAuthExpired();
        } else {
          setNotice({ kind: 'error', text: ui.genericError });
        }
      } finally {
        setLoadingFiles(false);
      }
    },
    [handleAuthExpired, ui.genericError],
  );

  useEffect(() => {
    const unsubscribe = initDriveAuth(
      (signedInUser, token) => {
        setUser(signedInUser);
        setAccessToken(token);
        setIsCheckingAuth(false);
        void refreshFiles(token);
      },
      () => {
        setUser(null);
        setAccessToken(null);
        setIsCheckingAuth(false);
      },
    );
    return unsubscribe;
  }, [refreshFiles]);

  const toggleAutoBackup = (next: boolean) => {
    if (readOnly) return;
    setAutoBackupEnabled(next);
    try {
      localStorage.setItem(AUTO_BACKUP_PREF_KEY, next ? 'true' : 'false');
    } catch {
      // ignore storage quota errors
    }
  };

  // Debounced auto-backup while signed in with an active in-memory token
  const serializedSignature = JSON.stringify({
    s: backupData.students.length,
    a: Object.keys(backupData.attendance).length,
    p: backupData.payments.length,
    n: backupData.notices.length,
    e: backupData.exams.length,
    m: Object.keys(backupData.examMarks).length,
    ac: backupData.accounts.length,
    st: backupData.staff.length,
    sa: Object.keys(backupData.staffAttendance).length,
    sp: backupData.salaryPayments.length,
    pr: backupData.profile,
  });

  useEffect(() => {
    if (readOnly || !autoBackupEnabled || !accessToken) return;
    if (!lastUploadedSignatureRef.current) {
      lastUploadedSignatureRef.current = serializedSignature;
      return;
    }
    if (lastUploadedSignatureRef.current === serializedSignature) return;

    const timer = window.setTimeout(async () => {
      try {
        const existing = await findPrimaryDriveBackup(accessToken);
        const payload = createBackupPayload(backupDataRef.current);
        const saved = await saveBackupToDrive(accessToken, payload, existing?.id ?? null);
        lastUploadedSignatureRef.current = serializedSignature;
        setLastSavedAt(saved.modifiedTime || new Date().toISOString());
        await refreshFiles(accessToken);
      } catch (err) {
        if (err instanceof DriveAuthError) {
          handleAuthExpired();
        }
      }
    }, 15_000);

    return () => window.clearTimeout(timer);
  }, [readOnly, autoBackupEnabled, accessToken, serializedSignature, handleAuthExpired, refreshFiles]);

  const handleGoogleSignIn = async () => {
    if (readOnly) return;
    setIsSigningIn(true);
    setNotice(null);
    try {
      const result = await signInGoogleDrive();
      setUser(result.user);
      setAccessToken(result.accessToken);
      lastUploadedSignatureRef.current = serializedSignature;
      await refreshFiles(result.accessToken);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        setNotice({
          kind: 'error',
          text: `${ui.unauthorizedDomainPrefix}${host}${ui.unauthorizedDomainSuffix}`,
        });
      } else if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
        setNotice({ kind: 'error', text: ui.popupError });
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setNotice({ kind: 'error', text: ui.popupClosed });
      } else if (code === 'auth/operation-not-allowed') {
        setNotice({ kind: 'error', text: ui.providerDisabledError });
      } else if (code === 'auth/network-request-failed') {
        setNotice({ kind: 'error', text: ui.networkError });
      } else {
        setNotice({
          kind: 'error',
          text: code ? `${ui.genericError} (${code})` : ui.genericError,
        });
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleDisconnect = async () => {
    if (readOnly) return;
    try {
      await signOutGoogleDrive();
    } finally {
      setUser(null);
      setAccessToken(null);
      setFiles([]);
      setNotice(null);
    }
  };

  const executeSave = async (existingFileId: string | null) => {
    if (readOnly || !accessToken) return;
    setBusySave(true);
    setNotice(null);
    try {
      const payload = createBackupPayload(backupData);
      const saved = await saveBackupToDrive(accessToken, payload, existingFileId);
      lastUploadedSignatureRef.current = serializedSignature;
      setLastSavedAt(saved.modifiedTime || new Date().toISOString());
      setNotice({ kind: 'success', text: ui.saveSuccess });
      await refreshFiles(accessToken);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        handleAuthExpired();
      } else {
        setNotice({ kind: 'error', text: ui.genericError });
      }
    } finally {
      setBusySave(false);
      setConfirmOverwriteFile(null);
    }
  };

  const handleClickSave = async () => {
    if (readOnly || !accessToken || busySave) return;
    setNotice(null);
    setBusySave(true);
    try {
      const existing = await findPrimaryDriveBackup(accessToken);
      if (existing) {
        // Explicit user confirmation required before overwriting existing Drive file
        setBusySave(false);
        setConfirmOverwriteFile(existing);
        return;
      }
      await executeSave(null);
    } catch (err) {
      setBusySave(false);
      if (err instanceof DriveAuthError) {
        handleAuthExpired();
      } else {
        setNotice({ kind: 'error', text: ui.genericError });
      }
    }
  };

  const handlePrepareRestore = async (file: DriveBackupFile) => {
    if (readOnly || !accessToken) return;
    setBusyFileId(file.id);
    setNotice(null);
    try {
      const payload = await downloadDriveBackup(accessToken, file.id);
      setPendingRestore({ file, payload });
    } catch (err) {
      if (err instanceof DriveAuthError) {
        handleAuthExpired();
      } else if (err instanceof Error && err.message === 'INVALID_BACKUP_JSON') {
        setNotice({ kind: 'error', text: ui.invalidFileError });
      } else {
        setNotice({ kind: 'error', text: ui.genericError });
      }
    } finally {
      setBusyFileId(null);
    }
  };

  const handleConfirmRestore = () => {
    if (readOnly || !pendingRestore) return;
    onRestoreBackup(pendingRestore.payload.data);
    setPendingRestore(null);
    setNotice({ kind: 'success', text: ui.restoreSuccess });
  };

  const handleConfirmDelete = async () => {
    if (readOnly || !accessToken || !confirmDeleteFile) return;
    const targetId = confirmDeleteFile.id;
    setBusyFileId(targetId);
    setConfirmDeleteFile(null);
    setNotice(null);
    try {
      await deleteDriveBackup(accessToken, targetId);
      setNotice({ kind: 'success', text: ui.deleteSuccess });
      await refreshFiles(accessToken);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        handleAuthExpired();
      } else {
        setNotice({ kind: 'error', text: ui.genericError });
      }
    } finally {
      setBusyFileId(null);
    }
  };

  const formatTimestamp = (iso: string) => {
    const datePart = formatDate(iso.slice(0, 10), lang);
    const timePart = new Date(iso).toLocaleTimeString(
      lang === 'bn' ? 'bn-BD' : lang === 'ar' ? 'ar-SA' : 'en-US',
      { hour: '2-digit', minute: '2-digit' },
    );
    return `${datePart}, ${timePart}`;
  };

  return (
    <div className="mt-4 rounded-2xl border border-[#D4E6E1] bg-[#F7FBFA] p-4 space-y-3.5">
      {/* Header */}
      <div className="space-y-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white border border-[#DCECE8] text-[#0F5C5C]">
            <HardDrive className="h-4.5 w-4.5" />
          </div>
          <h4 className="min-w-0 text-sm font-bold text-[#102A2A] leading-snug">{ui.title}</h4>
        </div>
        <p className="text-xs leading-relaxed text-[#4D6A6A] break-words [overflow-wrap:anywhere]">
          {ui.subtitle}
        </p>
      </div>

      {/* Loading auth state */}
      {isCheckingAuth && (
        <div className="flex items-center justify-center gap-2 py-4 text-xs text-[#4D6A6A]">
          <Loader2 className="h-4 w-4 animate-spin text-[#0F5C5C]" />
          <span>{ui.signingIn}</span>
        </div>
      )}

      {/* Signed-Out: Official-style Google Sign-In button */}
      {!isCheckingAuth && !accessToken && (
        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isSigningIn || readOnly}
            className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-3 rounded-lg border border-[#747775] bg-white px-4 py-2 text-sm font-medium text-[#1F1F1F] shadow-sm transition-colors hover:bg-[#F8F9FA] disabled:cursor-not-allowed disabled:opacity-55"
          >
            {isSigningIn ? (
              <Loader2 className="h-4.5 w-4.5 animate-spin text-[#0F5C5C]" />
            ) : (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 48 48"
                className="h-5 w-5 shrink-0"
                aria-hidden="true"
              >
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
            )}
            <span>{isSigningIn ? ui.signingIn : ui.signInLabel}</span>
          </button>
          <p className="text-[11px] text-[#4D6A6A]">
            {readOnly
              ? lang === 'bn'
                ? 'শুধুমাত্র অ্যাডমিন Google Drive সংযুক্ত ও ব্যাকআপ নিয়ন্ত্রণ করতে পারবেন।'
                : lang === 'ar'
                  ? 'يمكن للمدير فقط ربط Google Drive وإدارة النسخ الاحتياطي.'
                  : 'Only Admin can connect Google Drive and manage backups.'
              : ui.preferredHint}
          </p>
        </div>
      )}

      {/* Signed-In: Drive Backup Controls & File List */}
      {!isCheckingAuth && accessToken && (
        <div className="space-y-3.5">
          {/* Account Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCECE8] bg-white px-3.5 py-2.5">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[#4D6A6A]">{ui.connectedAs}</p>
              <p dir="ltr" className="truncate text-xs font-bold text-[#0F5C5C]">
                {user?.email || 'Google Drive'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleDisconnect}
              disabled={readOnly}
              className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg border border-[#E0D4D4] bg-white px-2.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{ui.disconnect}</span>
            </button>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={handleClickSave}
              disabled={readOnly || busySave}
              className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#0F5C5C] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0A4343] disabled:cursor-not-allowed disabled:opacity-55"
            >
              {busySave ? (
                <Loader2 className="h-4 w-4 animate-spin shrink-0" />
              ) : (
                <CloudUpload className="h-4 w-4 shrink-0" />
              )}
              <span>{busySave ? ui.saving : ui.saveBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => void refreshFiles(accessToken)}
              disabled={loadingFiles}
              className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-[#CEE0DC] bg-white px-4 text-xs font-semibold text-[#315050] hover:bg-[#EBF5F2] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingFiles ? 'animate-spin' : ''}`} />
              <span>{ui.refreshBtn}</span>
            </button>
          </div>

          {/* Auto-backup Toggle */}
          <label className={`flex items-start justify-between gap-3 rounded-xl border border-[#DCECE8] bg-white px-3.5 py-2.5 ${readOnly ? 'cursor-not-allowed opacity-65' : 'cursor-pointer'}`}>
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#102A2A]">{ui.autoLabel}</p>
              <p className="mt-0.5 text-[11px] leading-snug text-[#4D6A6A]">{ui.autoHint}</p>
              {lastSavedAt && (
                <p className="mt-1 text-[11px] font-medium text-[#0F5C5C] tabular-nums">
                  {ui.lastSavedPrefix} {formatTimestamp(lastSavedAt)}
                </p>
              )}
            </div>
            <input
              type="checkbox"
              checked={autoBackupEnabled}
              disabled={readOnly}
              onChange={(e) => toggleAutoBackup(e.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 accent-[#0F5C5C] disabled:cursor-not-allowed"
            />
          </label>

          {/* Saved Files List */}
          <div className="rounded-xl border border-[#DCECE8] bg-white overflow-hidden">
            <div className="border-b border-[#EEF5F3] px-3.5 py-2">
              <p className="text-xs font-bold text-[#102A2A]">{ui.filesTitle}</p>
            </div>
            {loadingFiles && files.length === 0 ? (
              <div className="flex items-center justify-center gap-2 py-5 text-xs text-[#4D6A6A]">
                <Loader2 className="h-4 w-4 animate-spin text-[#0F5C5C]" />
              </div>
            ) : files.length === 0 ? (
              <p className="px-3.5 py-4 text-center text-xs text-[#648282]">{ui.noFiles}</p>
            ) : (
              <div className="divide-y divide-[#EEF5F3]">
                {files.map((file) => {
                  const busy = busyFileId === file.id;
                  const sizeLabel = formatFileSize(file.size);
                  return (
                    <div
                      key={file.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p dir="ltr" className="truncate text-xs font-semibold text-[#102A2A]">
                          {file.name}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#4D6A6A] tabular-nums">
                          {formatTimestamp(file.modifiedTime)}
                          {sizeLabel ? ` · ${sizeLabel}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handlePrepareRestore(file)}
                          disabled={readOnly || busy}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#E6F4F1] px-2.5 text-xs font-semibold text-[#0F5C5C] hover:bg-[#D2EAE4] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {busy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <RotateCcw className="h-3.5 w-3.5" />
                          )}
                          <span>{ui.restoreBtn}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteFile(file)}
                          disabled={readOnly || busy}
                          className="flex h-[34px] w-[34px] items-center justify-center rounded-lg text-[#648282] hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40"
                          aria-label={ui.deleteBtn}
                          title={ui.deleteBtn}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Status Notice */}
      {notice && (
        <div
          role="status"
          className={`flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold leading-relaxed ${
            notice.kind === 'success'
              ? 'bg-[#E6F4F1] text-[#0F5C5C]'
              : 'bg-red-50 text-red-700'
          }`}
        >
          {notice.kind === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span className="min-w-0 break-words [overflow-wrap:anywhere]">{notice.text}</span>
        </div>
      )}

      {/* Confirm Overwrite Modal */}
      {confirmOverwriteFile && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setConfirmOverwriteFile(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="animate-sheet-up w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-[#102A2A]">{ui.confirmOverwriteTitle}</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#4D6A6A]">{ui.confirmOverwriteBody}</p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmOverwriteFile(null)}
                className="min-h-[44px] flex-1 rounded-xl bg-[#EBF5F2] text-sm font-semibold text-[#102A2A]"
              >
                {ui.cancelBtn}
              </button>
              <button
                type="button"
                onClick={() => void executeSave(confirmOverwriteFile.id)}
                className="min-h-[44px] flex-1 rounded-xl bg-[#0F5C5C] text-sm font-semibold text-white hover:bg-[#0A4343]"
              >
                {ui.confirmOverwriteBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Restore Modal */}
      {pendingRestore && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setPendingRestore(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="animate-sheet-up w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-[#102A2A]">{ui.confirmRestoreTitle}</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#4D6A6A]">{ui.confirmRestoreBody}</p>
            <div className="mt-3 rounded-xl bg-[#F4F8F7] p-3 text-xs text-[#315050] space-y-1 tabular-nums">
              <p className="font-semibold text-[#0F5C5C]">
                {t.settings.backupDateLabel}:{' '}
                {formatDate(pendingRestore.payload.exportedAt.slice(0, 10), lang)}
              </p>
              <p>
                {t.settings.backupSummaryStudents}:{' '}
                {toLocaleDigits(pendingRestore.payload.data.students.length, lang)} ·{' '}
                {t.settings.backupSummaryReceipts}:{' '}
                {toLocaleDigits(pendingRestore.payload.data.payments.length, lang)} ·{' '}
                {t.settings.backupSummaryAccounts}:{' '}
                {toLocaleDigits(pendingRestore.payload.data.accounts.length, lang)}
              </p>
            </div>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setPendingRestore(null)}
                className="min-h-[44px] flex-1 rounded-xl bg-[#EBF5F2] text-sm font-semibold text-[#102A2A]"
              >
                {ui.cancelBtn}
              </button>
              <button
                type="button"
                onClick={handleConfirmRestore}
                className="min-h-[44px] flex-1 rounded-xl bg-[#0F5C5C] text-sm font-semibold text-white hover:bg-[#0A4343]"
              >
                {ui.confirmRestoreBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Modal */}
      {confirmDeleteFile && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setConfirmDeleteFile(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="animate-sheet-up w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-[#102A2A]">{ui.confirmDeleteTitle}</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#4D6A6A]">{ui.confirmDeleteBody}</p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteFile(null)}
                className="min-h-[44px] flex-1 rounded-xl bg-[#EBF5F2] text-sm font-semibold text-[#102A2A]"
              >
                {ui.cancelBtn}
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                className="min-h-[44px] flex-1 rounded-xl bg-red-600 text-sm font-semibold text-white hover:bg-red-700"
              >
                {ui.confirmDeleteBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
