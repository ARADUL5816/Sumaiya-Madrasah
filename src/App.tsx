/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Home, CalendarCheck, Receipt, LayoutGrid, Wallet, FileSpreadsheet } from 'lucide-react';
import type {
  AccountEntry,
  AttendanceAuditLog,
  AttendanceMap,
  AttendanceStatus,
  AuthSession,
  ClassId,
  Exam,
  ExamMarksMap,
  FeePayment,
  HashedCredentialsMap,
  Language,
  MadrasahProfile,
  MenuView,
  Notice,
  OfflineScanQueueItem,
  QrAttendanceRecord,
  QrAttendanceSource,
  QrShiftConfig,
  RoleCredentialsMap,
  SalaryPayment,
  ShiftId,
  StaffAttendanceMap,
  StaffMember,
  Student,
  StudentQrToken,
  TabId,
  UserRole,
} from './types';
import { TRANSLATIONS } from './i18n';
import {
  DEFAULT_CREDENTIALS,
  loadAccounts,
  loadAttendance,
  loadCredentials,
  loadExamMarks,
  loadExams,
  loadHashedCredentials,
  loadLanguage,
  loadNotices,
  loadPayments,
  loadProfile,
  loadQrAuditLogs,
  loadQrRecords,
  loadQrShiftConfig,
  loadQrTokens,
  loadSalaryPayments,
  loadSession,
  loadStaff,
  loadStaffAttendance,
  loadStudents,
  resetAllDemoData,
  saveAccounts,
  saveAttendance,
  saveCredentials,
  saveExamMarks,
  saveExams,
  saveHashedCredentials,
  saveLanguage,
  saveNotices,
  savePayments,
  saveProfile,
  saveQrAuditLogs,
  saveQrRecords,
  saveQrShiftConfig,
  saveQrTokens,
  saveSalaryPayments,
  saveSession,
  saveStaff,
  saveStaffAttendance,
  saveStudents,
  applyBackupData,
  clearAllDeletedIds,
  loadAllLocalData,
  recordDeletedId,
  type MadrasahBackupData,
} from './utils/storage';
import { createHashedCredential, verifyPassword } from './utils/passwordHash';
import {
  COLLECTIONS,
  cloudDeleteAccountEntry,
  cloudDeleteExam,
  cloudDeleteNotice,
  cloudDeletePayment,
  cloudDeleteSalaryPayment,
  cloudDeleteStaffMember,
  cloudDeleteStudent,
  cloudReplaceAllData,
  cloudSaveAccountEntry,
  cloudSaveAuthCredentials,
  cloudSaveDayAttendance,
  cloudSaveExam,
  cloudSaveExamMarks,
  cloudSaveNotice,
  cloudSavePayment,
  cloudSaveProfile,
  cloudSaveSalaryPayment,
  cloudSaveStaffDayAttendance,
  cloudSaveStaffMember,
  cloudSaveStudent,
  loadLastSyncedAt,
  pushAllLocalToCloud,
  subscribeToCloudData,
  syncFromCloud,
  type SyncErrorKind,
  type SyncState,
  type UpsertBatchSummary,
} from './utils/cloudSync';
import { LoginView } from './components/LoginView';
import { MadrasahHeaderBanner } from './components/MadrasahHeaderBanner';
import { LanguageSwitcher } from './components/LanguageSwitcher';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallBanner';
import { SyncStatusBadge } from './components/SyncStatusBadge';
import { HomeView } from './components/HomeView';
import { StudentsView } from './components/StudentsView';
import { AttendanceView } from './components/AttendanceView';
import { FeesView } from './components/FeesView';
import { NoticesView } from './components/NoticesView';
import { SettingsView, type SaveCredentialsResult } from './components/SettingsView';
import { MenuRootView } from './components/MenuView';
import { ExamsView } from './components/ExamsView';
import { AccountsView } from './components/AccountsView';
import { StaffView } from './components/StaffView';
import { ReportsView } from './components/ReportsView';
import { QrAttendanceView, type QrSubTab } from './components/QrAttendanceView';
import { QuestionPaperView } from './components/QuestionPaperView';
import type { QrScanCommitOutcome } from './components/QrScannerPanel';
import {
  buildAuditLog,
  buildQrRecordId,
  createDeviceLabel,
  enqueueOfflineScan,
  getActiveTokenForStudent,
  issueTokenForStudent,
  loadOfflineScanQueue,
  removeOfflineScanByRecordId,
  saveOfflineScanQueue,
} from './utils/qrAttendance';
import {
  cloudCommitQrScan,
  cloudSaveBulkQrTokens,
  cloudSaveQrShiftConfig,
  cloudSaveQrTokenUpdate,
  fetchQrDataFromCloud,
  subscribeToQrCloudData,
} from './utils/qrCloudSync';

export default function App() {
  const [lang, setLang] = useState<Language>(() => loadLanguage());
  const [session, setSession] = useState<AuthSession | null>(() => loadSession());
  const [credentials, setCredentials] = useState<RoleCredentialsMap>(() => loadCredentials());
  const [hashedCredentials, setHashedCredentials] = useState<Partial<HashedCredentialsMap>>(() =>
    loadHashedCredentials(),
  );
  const [students, setStudents] = useState<Student[]>(() => loadStudents());
  const [attendance, setAttendance] = useState<AttendanceMap>(() => loadAttendance());
  const [payments, setPayments] = useState<FeePayment[]>(() => loadPayments());
  const [notices, setNotices] = useState<Notice[]>(() => loadNotices());
  const [profile, setProfile] = useState<MadrasahProfile>(() => loadProfile());
  const [exams, setExams] = useState<Exam[]>(() => loadExams());
  const [examMarks, setExamMarks] = useState<ExamMarksMap>(() => loadExamMarks());
  const [accounts, setAccounts] = useState<AccountEntry[]>(() => loadAccounts());
  const [staff, setStaff] = useState<StaffMember[]>(() => loadStaff());
  const [staffAttendance, setStaffAttendance] = useState<StaffAttendanceMap>(() => loadStaffAttendance());
  const [salaryPayments, setSalaryPayments] = useState<SalaryPayment[]>(() => loadSalaryPayments());

  // QR Code Attendance System state (persisted locally + synced cleanly to Firestore)
  const [qrTokens, setQrTokens] = useState<Record<string, StudentQrToken>>(() => loadQrTokens());
  const [qrRecords, setQrRecords] = useState<Record<string, QrAttendanceRecord>>(() => loadQrRecords());
  const [qrAuditLogs, setQrAuditLogs] = useState<AttendanceAuditLog[]>(() => loadQrAuditLogs());
  const [qrShiftConfig, setQrShiftConfig] = useState<QrShiftConfig>(() => loadQrShiftConfig());
  const [offlineScanQueue, setOfflineScanQueue] = useState<OfflineScanQueueItem[]>(() => loadOfflineScanQueue());
  const [isOnline, setIsOnline] = useState<boolean>(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [syncingQrQueue, setSyncingQrQueue] = useState(false);
  const [qrRulesPending, setQrRulesPending] = useState(false);
  const [qrInitialSubTab, setQrInitialSubTab] = useState<QrSubTab>('dashboard');
  const qrLiveUnsubRef = React.useRef<(() => void) | null>(null);
  const offlineQueueRef = React.useRef<OfflineScanQueueItem[]>(offlineScanQueue);
  offlineQueueRef.current = offlineScanQueue;

  // Hybrid Firestore Sync state
  const [syncState, setSyncState] = useState<SyncState>(() =>
    navigator.onLine ? 'syncing' : 'offline',
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(() => loadLastSyncedAt());
  const [hasPendingWrites, setHasPendingWrites] = useState(false);
  const [syncErrorKind, setSyncErrorKind] = useState<SyncErrorKind>(null);
  const [syncedStudentsCount, setSyncedStudentsCount] = useState<number | null>(null);
  const liveUnsubRef = React.useRef<(() => void) | null>(null);
  const latestBackupRef = React.useRef<MadrasahBackupData>({
    students,
    attendance,
    payments,
    notices,
    profile,
    exams,
    examMarks,
    accounts,
    staff,
    staffAttendance,
    salaryPayments,
  });

  useEffect(() => {
    latestBackupRef.current = {
      students,
      attendance,
      payments,
      notices,
      profile,
      exams,
      examMarks,
      accounts,
      staff,
      staffAttendance,
      salaryPayments,
    };
  }, [
    students,
    attendance,
    payments,
    notices,
    profile,
    exams,
    examMarks,
    accounts,
    staff,
    staffAttendance,
    salaryPayments,
  ]);

  const getLandingTabForRole = (role: UserRole): TabId => {
    if (role === 'accountant') return 'fees';
    if (role === 'teacher') return 'attendance';
    return 'home';
  };

  // Navigation state
  const [activeTab, setActiveTab] = useState<TabId>(() => {
    const existing = loadSession();
    return existing ? getLandingTabForRole(existing.role) : 'home';
  });
  const [menuView, setMenuView] = useState<MenuView>('root');
  const [studentsOpenAdd, setStudentsOpenAdd] = useState(false);
  const [studentsClassFilter, setStudentsClassFilter] = useState<ClassId | 'all'>('all');
  const [feesInitialSubTab, setFeesInitialSubTab] = useState<'collect' | 'due' | 'receipts'>('collect');
  const [preselectedStudentId, setPreselectedStudentId] = useState<string | null>(null);

  const t = TRANSLATIONS[lang];

  // Sync HTML lang & RTL direction immediately on language change
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title = t.appName;
    saveLanguage(lang);
  }, [lang, t.appName]);

  const handleCloudError = React.useCallback((kind: SyncErrorKind) => {
    setSyncErrorKind(kind);
    if (kind === 'permission') {
      setSyncState('error');
    } else if (!navigator.onLine || kind === 'offline') {
      setSyncState('offline');
    } else {
      setSyncState('error');
    }
  }, []);

  const handleCloudSuccess = React.useCallback(() => {
    setSyncErrorKind(null);
    setLastSyncedAt(loadLastSyncedAt());
    if (navigator.onLine) {
      setSyncState('synced');
    }
  }, []);

  const cloudWriteCallbacks = React.useMemo(
    () => ({ onError: handleCloudError, onSuccess: handleCloudSuccess }),
    [handleCloudError, handleCloudSuccess],
  );

  const markWriteStarted = React.useCallback(() => {
    setSyncState(navigator.onLine ? 'syncing' : 'offline');
  }, []);

  const createDocId = (prefix: string) =>
    `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  const applyIncomingHashedCredentials = React.useCallback(
    (incoming: Partial<HashedCredentialsMap>) => {
      setHashedCredentials((prev) => {
        const merged: Partial<HashedCredentialsMap> = { ...prev, ...incoming };
        saveHashedCredentials(merged);
        return merged;
      });
      setCredentials((prev) => {
        const next: RoleCredentialsMap = {
          admin: incoming.admin
            ? { username: incoming.admin.username, password: '' }
            : prev.admin,
          accountant: incoming.accountant
            ? { username: incoming.accountant.username, password: '' }
            : prev.accountant,
          teacher: incoming.teacher
            ? { username: incoming.teacher.username, password: '' }
            : prev.teacher,
        };
        saveCredentials(next);
        return next;
      });
    },
    [],
  );

  const attachLiveListeners = React.useCallback(() => {
    if (liveUnsubRef.current) return;
    liveUnsubRef.current = subscribeToCloudData({
      onStudents: (items) => {
        setStudents(items);
        saveStudents(items);
        setSyncedStudentsCount(items.length);
        console.info(`[Firestore Sync] Live students snapshot: ${items.length}`, items.map((s) => s.id));
      },
      onAttendance: (map) => {
        setAttendance(map);
        saveAttendance(map);
      },
      onPayments: (items) => {
        setPayments(items);
        savePayments(items);
      },
      onExams: (items) => {
        setExams(items);
        saveExams(items);
      },
      onExamMarks: (map) => {
        setExamMarks(map);
        saveExamMarks(map);
      },
      onStaff: (items) => {
        setStaff(items);
        saveStaff(items);
      },
      onStaffAttendance: (map) => {
        setStaffAttendance(map);
        saveStaffAttendance(map);
      },
      onSalaryPayments: (items) => {
        setSalaryPayments(items);
        saveSalaryPayments(items);
      },
      onAccounts: (items) => {
        setAccounts(items);
        saveAccounts(items);
      },
      onNotices: (items) => {
        setNotices(items);
        saveNotices(items);
      },
      onProfile: (nextProfile) => {
        setProfile(nextProfile);
        saveProfile(nextProfile);
      },
      onAuthCredentials: applyIncomingHashedCredentials,
      onMetaChange: ({ hasPendingWrites: pending, fromCache }) => {
        setHasPendingWrites(pending);
        if (!navigator.onLine) {
          setSyncState('offline');
        } else if (pending) {
          setSyncState('syncing');
        } else if (!fromCache) {
          setSyncState('synced');
          setSyncErrorKind(null);
          setLastSyncedAt(loadLastSyncedAt());
        }
      },
      onError: handleCloudError,
    });
  }, [applyIncomingHashedCredentials, handleCloudError]);

  const applyCloudSnapshot = React.useCallback((data: MadrasahBackupData) => {
    applyBackupData(data);
    setStudents(data.students);
    setAttendance(data.attendance);
    setPayments(data.payments);
    setNotices(data.notices);
    setProfile(data.profile);
    setExams(data.exams);
    setExamMarks(data.examMarks);
    setAccounts(data.accounts);
    setStaff(data.staff);
    setStaffAttendance(data.staffAttendance);
    setSalaryPayments(data.salaryPayments);
  }, []);

  const runCloudSync = React.useCallback(async (): Promise<'pulled' | 'seeded' | 'merged' | 'offline'> => {
    if (!navigator.onLine) {
      setSyncState('offline');
      setSyncErrorKind('offline');
      return 'offline';
    }
    setSyncState('syncing');
    setSyncErrorKind(null);
    const localSnapshot = loadAllLocalData();
    const result = await syncFromCloud(localSnapshot);
    if (result.authCredentials) {
      applyIncomingHashedCredentials(result.authCredentials);
    }
    if ((result.mode === 'merged' || result.mode === 'pulled') && result.data) {
      applyCloudSnapshot(result.data);
      setLastSyncedAt(loadLastSyncedAt());
      if (typeof result.studentsCloudCount === 'number') {
        setSyncedStudentsCount(result.studentsCloudCount);
      }
      if (result.errorKind === 'permission') {
        setSyncState('error');
        setSyncErrorKind('permission');
      } else {
        setSyncState(result.fromCache ? 'offline' : 'synced');
        setSyncErrorKind(result.errorKind ?? null);
      }
      attachLiveListeners();
      return result.mode;
    }
    if (result.mode === 'seeded') {
      setLastSyncedAt(loadLastSyncedAt());
      if (typeof result.studentsCloudCount === 'number') {
        setSyncedStudentsCount(result.studentsCloudCount);
      }
      setSyncState(result.errorKind === 'permission' ? 'error' : 'synced');
      setSyncErrorKind(result.errorKind ?? null);
      attachLiveListeners();
      return 'seeded';
    }
    if (result.errorKind === 'permission') {
      setSyncState('error');
      setSyncErrorKind('permission');
    } else {
      setSyncState('offline');
      setSyncErrorKind(result.errorKind ?? 'offline');
    }
    return 'offline';
  }, [applyCloudSnapshot, applyIncomingHashedCredentials, attachLiveListeners]);

  const handlePushAllLocalToCloud = React.useCallback(async (): Promise<UpsertBatchSummary> => {
    if (session?.role !== 'admin') {
      return {
        upserted: 0,
        failed: 0,
        failedPaths: [],
        errorKind: 'permission',
        studentsAttempted: 0,
        studentsUpserted: 0,
        studentsFailed: 0,
      };
    }
    if (!navigator.onLine) {
      setSyncState('offline');
      setSyncErrorKind('offline');
      return {
        upserted: 0,
        failed: 0,
        failedPaths: [],
        errorKind: 'offline',
        studentsAttempted: 0,
        studentsUpserted: 0,
        studentsFailed: 0,
      };
    }
    setSyncState('syncing');
    setSyncErrorKind(null);
    const localSnapshot = loadAllLocalData();
    const summary = await pushAllLocalToCloud(localSnapshot, handleCloudError);
    if (summary.errorKind === 'permission' && summary.upserted === 0) {
      setSyncState('error');
      setSyncErrorKind('permission');
    } else if (summary.errorKind === 'offline') {
      setSyncState('offline');
      setSyncErrorKind('offline');
    } else {
      setLastSyncedAt(loadLastSyncedAt());
      setSyncedStudentsCount(summary.studentsUpserted);
      setSyncState(summary.failed > 0 ? 'error' : 'synced');
      setSyncErrorKind(summary.errorKind);
    }
    attachLiveListeners();
    return summary;
  }, [attachLiveListeners, handleCloudError, session?.role]);

  // Flush queued offline QR scans idempotently using deterministic record IDs
  const handleFlushOfflineQueue = React.useCallback(async () => {
    if (!navigator.onLine || offlineQueueRef.current.length === 0) return;
    setSyncingQrQueue(true);
    try {
      let currentQueue = [...offlineQueueRef.current];
      for (const item of [...currentQueue]) {
        const allowOverwrite = item.auditLog.action === 'manual_update';
        const res = await cloudCommitQrScan(item.record, item.auditLog, allowOverwrite);
        if (res.outcome === 'created' || res.outcome === 'updated' || res.outcome === 'duplicate') {
          currentQueue = removeOfflineScanByRecordId(currentQueue, item.record.id);
          saveOfflineScanQueue(currentQueue);
          setOfflineScanQueue(currentQueue);
          if (res.outcome === 'duplicate') {
            setQrRecords((prev) => {
              const merged = { ...prev, [res.existing.id]: res.existing };
              saveQrRecords(merged);
              return merged;
            });
          }
        } else if (res.outcome === 'permission_denied') {
          setQrRulesPending(true);
          break;
        } else if (res.outcome === 'offline') {
          break;
        }
      }
    } finally {
      setSyncingQrQueue(false);
    }
  }, []);

  // Initial background sync from Firestore (after instant LocalStorage boot) + online/offline monitoring
  useEffect(() => {
    void runCloudSync();

    // Non-blocking QR cloud fetch & live subscription (graceful when rules not updated yet)
    void fetchQrDataFromCloud().then((res) => {
      setQrRulesPending(res.rulesPending);
      if (res.tokens && Object.keys(res.tokens).length > 0) {
        setQrTokens((prev) => {
          const merged = { ...prev, ...res.tokens };
          saveQrTokens(merged);
          return merged;
        });
      }
      if (res.records && Object.keys(res.records).length > 0) {
        setQrRecords((prev) => {
          const merged = { ...prev, ...res.records };
          saveQrRecords(merged);
          return merged;
        });
      }
      if (res.logs && res.logs.length > 0) {
        setQrAuditLogs((prev) => {
          const map = new Map<string, AttendanceAuditLog>();
          for (const l of [...res.logs!, ...prev]) map.set(l.id, l);
          const merged = Array.from(map.values())
            .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
            .slice(0, 500);
          saveQrAuditLogs(merged);
          return merged;
        });
      }
      if (res.shiftConfig) {
        setQrShiftConfig(res.shiftConfig);
        saveQrShiftConfig(res.shiftConfig);
      }
      if (!res.rulesPending && navigator.onLine) {
        void handleFlushOfflineQueue();
      }
    });

    qrLiveUnsubRef.current = subscribeToQrCloudData({
      onTokens: (cloudMap) => {
        setQrTokens((prev) => {
          const merged = { ...prev, ...cloudMap };
          saveQrTokens(merged);
          return merged;
        });
      },
      onRecords: (cloudMap) => {
        setQrRecords((prev) => {
          const merged = { ...prev, ...cloudMap };
          saveQrRecords(merged);
          return merged;
        });
      },
      onAuditLogs: (cloudLogs) => {
        setQrAuditLogs((prev) => {
          const map = new Map<string, AttendanceAuditLog>();
          for (const l of [...cloudLogs, ...prev]) map.set(l.id, l);
          const merged = Array.from(map.values())
            .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
            .slice(0, 500);
          saveQrAuditLogs(merged);
          return merged;
        });
      },
      onShiftConfig: (cfg) => {
        setQrShiftConfig(cfg);
        saveQrShiftConfig(cfg);
      },
      onRulesPending: setQrRulesPending,
    });

    const handleOnline = () => {
      setIsOnline(true);
      void runCloudSync();
      void handleFlushOfflineQueue();
    };
    const handleOffline = () => {
      setIsOnline(false);
      setSyncState('offline');
      setSyncErrorKind('offline');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (liveUnsubRef.current) {
        liveUnsubRef.current();
        liveUnsubRef.current = null;
      }
      if (qrLiveUnsubRef.current) {
        qrLiveUnsubRef.current();
        qrLiveUnsubRef.current = null;
      }
    };
  }, [runCloudSync, handleFlushOfflineQueue]);

  // Keep non-admin users off the admin-only home dashboard tab
  useEffect(() => {
    if (!session) return;
    if (session.role !== 'admin' && activeTab === 'home') {
      setActiveTab(getLandingTabForRole(session.role));
    }
  }, [session, activeTab]);

  const handleLogin = (username: string, role: UserRole) => {
    const next: AuthSession = {
      username,
      role,
      loggedInAt: new Date().toISOString(),
    };
    setSession(next);
    saveSession(next);
    setActiveTab(getLandingTabForRole(role));
    setMenuView('root');
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleSaveCredentials = async (
    role: UserRole,
    cleanUsername: string,
    newPassword: string,
    currentAdminPassword?: string,
  ): Promise<SaveCredentialsResult> => {
    if (session?.role !== 'admin') {
      return { ok: false, reason: 'forbidden' };
    }

    try {
      if (role === 'admin') {
        const existingAdminHash = hashedCredentials.admin;
        const validCurrent = existingAdminHash
          ? await verifyPassword(currentAdminPassword ?? '', existingAdminHash)
          : credentials.admin.password.length > 0 &&
            (currentAdminPassword ?? '') === credentials.admin.password;
        if (!validCurrent) {
          return { ok: false, reason: 'wrong_current' };
        }
      }

      const resolveRoleHash = async (targetRole: UserRole) => {
        if (targetRole === role) {
          return createHashedCredential(cleanUsername, newPassword);
        }
        if (hashedCredentials[targetRole]) {
          return hashedCredentials[targetRole]!;
        }
        const fallbackUsername =
          credentials[targetRole].username.trim() || DEFAULT_CREDENTIALS[targetRole].username;
        const fallbackPassword =
          credentials[targetRole].password || DEFAULT_CREDENTIALS[targetRole].password;
        return createHashedCredential(fallbackUsername, fallbackPassword);
      };

      const [adminHash, accountantHash, teacherHash] = await Promise.all([
        resolveRoleHash('admin'),
        resolveRoleHash('accountant'),
        resolveRoleHash('teacher'),
      ]);

      const nextHashed: HashedCredentialsMap = {
        admin: adminHash,
        accountant: accountantHash,
        teacher: teacherHash,
      };

      // Save salted hashes locally and scrub plaintext passwords from localStorage
      applyIncomingHashedCredentials(nextHashed);

      // Push salted hashes to Firestore settings/auth so laptops & phones update immediately
      const cloudRes = await cloudSaveAuthCredentials(nextHashed);
      if (cloudRes.ok) {
        setLastSyncedAt(loadLastSyncedAt());
      }
      return {
        ok: true,
        synced: cloudRes.ok,
        errorKind: cloudRes.errorKind,
      };
    } catch {
      return { ok: false, reason: 'crypto_unavailable' };
    }
  };

  const handleLogout = () => {
    setSession(null);
    saveSession(null);
    setMenuView('root');
  };

  const handleLockApp = () => {
    handleLogout();
  };

  const handleAddStudent = (data: Omit<Student, 'id'>) => {
    if (session?.role !== 'admin') return;
    const baseStudent: Student = {
      ...data,
      id: createDocId('st'),
    };
    // Auto-issue a unique cryptographically random QR token (no PII inside token)
    const deviceInfo = createDeviceLabel();
    const { newToken, logs } = issueTokenForStudent({
      student: baseStudent,
      existingTokens: qrTokens,
      actorUsername: session.username,
      actorRole: session.role,
      deviceInfo,
      revokeExisting: false,
    });
    const newStudent: Student = {
      ...baseStudent,
      qrToken: newToken.token,
      qrIssuedAt: newToken.issuedAt,
      qrVersion: newToken.version,
    };
    const nextTokens = { ...qrTokens, [newToken.token]: newToken };
    const nextLogs = [...logs, ...qrAuditLogs].slice(0, 500);
    setQrTokens(nextTokens);
    saveQrTokens(nextTokens);
    setQrAuditLogs(nextLogs);
    saveQrAuditLogs(nextLogs);

    const next = [...students, newStudent];
    setStudents(next);
    saveStudents(next);
    setStudentsOpenAdd(false);
    markWriteStarted();
    void cloudSaveStudent(newStudent, cloudWriteCallbacks);
    void cloudSaveQrTokenUpdate({ newToken, revokedTokens: [], logs, studentId: newStudent.id }).then((r) => {
      if (r.permissionDenied) setQrRulesPending(true);
    });
  };

  const handleUpdateStudent = (updated: Student) => {
    if (session?.role !== 'admin') return;
    const next = students.map((s) => (s.id === updated.id ? updated : s));
    setStudents(next);
    saveStudents(next);
    markWriteStarted();
    void cloudSaveStudent(updated, cloudWriteCallbacks);
  };

  const handleDeleteStudent = (id: string) => {
    if (session?.role !== 'admin') return;
    const next = students.filter((s) => s.id !== id);
    recordDeletedId(COLLECTIONS.students, id);
    setStudents(next);
    saveStudents(next);
    markWriteStarted();
    void cloudDeleteStudent(id, cloudWriteCallbacks);
  };

  const handleSaveDayAttendance = (date: string, records: Record<string, AttendanceStatus>) => {
    if (session?.role !== 'admin' && session?.role !== 'teacher') return;
    const mergedDay = {
      ...(attendance[date] ?? {}),
      ...records,
    };
    const next: AttendanceMap = {
      ...attendance,
      [date]: mergedDay,
    };
    setAttendance(next);
    saveAttendance(next);
    markWriteStarted();
    // Send only the edited records map so concurrent offline devices merge cleanly per studentId
    void cloudSaveDayAttendance(date, records, cloudWriteCallbacks);
  };

  const handleAddPayment = (data: Omit<FeePayment, 'id' | 'receiptNo'>): FeePayment => {
    if (session?.role !== 'admin' && session?.role !== 'accountant') {
      throw new Error('Unauthorized role');
    }
    const year = data.month.slice(0, 4) || String(new Date().getFullYear());
    const nextSeq = 1001 + payments.length;
    const created: FeePayment = {
      ...data,
      id: createDocId('pay'),
      receiptNo: `RCP-${year}-${nextSeq}`,
    };
    const next = [created, ...payments];
    setPayments(next);
    savePayments(next);
    markWriteStarted();
    void cloudSavePayment(created, cloudWriteCallbacks);
    return created;
  };

  const handleDeletePayment = (id: string) => {
    if (session?.role !== 'admin' && session?.role !== 'accountant') return;
    const next = payments.filter((p) => p.id !== id);
    recordDeletedId(COLLECTIONS.payments, id);
    setPayments(next);
    savePayments(next);
    markWriteStarted();
    void cloudDeletePayment(id, cloudWriteCallbacks);
  };

  const handleAddNotice = (data: Omit<Notice, 'id'>) => {
    if (session?.role !== 'admin') return;
    const created: Notice = {
      ...data,
      id: createDocId('nt'),
    };
    const next = [created, ...notices];
    setNotices(next);
    saveNotices(next);
    markWriteStarted();
    void cloudSaveNotice(created, cloudWriteCallbacks);
  };

  const handleUpdateNotice = (updated: Notice) => {
    if (session?.role !== 'admin') return;
    const next = notices.map((n) => (n.id === updated.id ? updated : n));
    setNotices(next);
    saveNotices(next);
    markWriteStarted();
    void cloudSaveNotice(updated, cloudWriteCallbacks);
  };

  const handleDeleteNotice = (id: string) => {
    if (session?.role !== 'admin') return;
    const next = notices.filter((n) => n.id !== id);
    recordDeletedId(COLLECTIONS.notices, id);
    setNotices(next);
    saveNotices(next);
    markWriteStarted();
    void cloudDeleteNotice(id, cloudWriteCallbacks);
  };

  const handleSaveProfile = (nextProfile: MadrasahProfile) => {
    if (session?.role !== 'admin') return;
    setProfile(nextProfile);
    saveProfile(nextProfile);
    markWriteStarted();
    void cloudSaveProfile(nextProfile, cloudWriteCallbacks);
  };

  const handleAddExam = (data: Omit<Exam, 'id'>): Exam => {
    if (session?.role !== 'admin') {
      throw new Error('Unauthorized role');
    }
    const created: Exam = {
      ...data,
      id: createDocId('ex'),
    };
    const next = [created, ...exams];
    setExams(next);
    saveExams(next);
    markWriteStarted();
    void cloudSaveExam(created, cloudWriteCallbacks);
    return created;
  };

  const handleUpdateExam = (updated: Exam) => {
    if (session?.role !== 'admin') return;
    const next = exams.map((e) => (e.id === updated.id ? updated : e));
    setExams(next);
    saveExams(next);
    markWriteStarted();
    void cloudSaveExam(updated, cloudWriteCallbacks);
  };

  const handleDeleteExam = (id: string) => {
    if (session?.role !== 'admin') return;
    const nextExams = exams.filter((e) => e.id !== id);
    const nextMarks = { ...examMarks };
    delete nextMarks[id];
    recordDeletedId(COLLECTIONS.exams, id);
    recordDeletedId(COLLECTIONS.examMarks, id);
    setExams(nextExams);
    setExamMarks(nextMarks);
    saveExams(nextExams);
    saveExamMarks(nextMarks);
    markWriteStarted();
    void cloudDeleteExam(id, cloudWriteCallbacks);
  };

  const handleSaveStudentMarks = (
    examId: string,
    studentId: string,
    marks: Record<string, number>,
  ) => {
    if (session?.role !== 'admin' && session?.role !== 'teacher') return;
    const updatedExamMarks = {
      ...(examMarks[examId] ?? {}),
      [studentId]: marks,
    };
    const next: ExamMarksMap = {
      ...examMarks,
      [examId]: updatedExamMarks,
    };
    setExamMarks(next);
    saveExamMarks(next);
    markWriteStarted();
    // Send only this student's marks map so concurrent teachers merge cleanly in Firestore
    void cloudSaveExamMarks(examId, { [studentId]: marks }, cloudWriteCallbacks);
  };

  const handleAddAccountEntry = (data: Omit<AccountEntry, 'id'>) => {
    if (session?.role !== 'admin' && session?.role !== 'accountant') return;
    const created: AccountEntry = {
      ...data,
      id: createDocId('acc'),
    };
    const next = [created, ...accounts];
    setAccounts(next);
    saveAccounts(next);
    markWriteStarted();
    void cloudSaveAccountEntry(created, cloudWriteCallbacks);
  };

  const handleDeleteAccountEntry = (id: string) => {
    if (session?.role !== 'admin' && session?.role !== 'accountant') return;
    const next = accounts.filter((e) => e.id !== id);
    recordDeletedId(COLLECTIONS.accounts, id);
    setAccounts(next);
    saveAccounts(next);
    markWriteStarted();
    void cloudDeleteAccountEntry(id, cloudWriteCallbacks);
  };

  const handleAddStaff = (data: Omit<StaffMember, 'id'>) => {
    if (session?.role !== 'admin') return;
    const created: StaffMember = { ...data, id: createDocId('stf') };
    const next = [...staff, created];
    setStaff(next);
    saveStaff(next);
    markWriteStarted();
    void cloudSaveStaffMember(created, cloudWriteCallbacks);
  };

  const handleUpdateStaff = (updated: StaffMember) => {
    if (session?.role !== 'admin') return;
    const next = staff.map((m) => (m.id === updated.id ? updated : m));
    setStaff(next);
    saveStaff(next);
    markWriteStarted();
    void cloudSaveStaffMember(updated, cloudWriteCallbacks);
  };

  const handleDeleteStaff = (id: string) => {
    if (session?.role !== 'admin') return;
    const next = staff.filter((m) => m.id !== id);
    recordDeletedId(COLLECTIONS.staff, id);
    setStaff(next);
    saveStaff(next);
    markWriteStarted();
    void cloudDeleteStaffMember(id, cloudWriteCallbacks);
  };

  const handleSaveStaffAttendance = (date: string, records: Record<string, AttendanceStatus>) => {
    if (session?.role !== 'admin') return;
    const mergedDay = {
      ...(staffAttendance[date] ?? {}),
      ...records,
    };
    const next: StaffAttendanceMap = {
      ...staffAttendance,
      [date]: mergedDay,
    };
    setStaffAttendance(next);
    saveStaffAttendance(next);
    markWriteStarted();
    void cloudSaveStaffDayAttendance(date, records, cloudWriteCallbacks);
  };

  const handleAddSalaryPayment = (data: Omit<SalaryPayment, 'id'>) => {
    if (session?.role !== 'admin') return;
    const created: SalaryPayment = { ...data, id: createDocId('sal') };
    const next = [created, ...salaryPayments];
    setSalaryPayments(next);
    saveSalaryPayments(next);
    markWriteStarted();
    void cloudSaveSalaryPayment(created, cloudWriteCallbacks);
  };

  const handleDeleteSalaryPayment = (id: string) => {
    if (session?.role !== 'admin') return;
    const next = salaryPayments.filter((p) => p.id !== id);
    recordDeletedId(COLLECTIONS.salaryPayments, id);
    setSalaryPayments(next);
    saveSalaryPayments(next);
    markWriteStarted();
    void cloudDeleteSalaryPayment(id, cloudWriteCallbacks);
  };

  const handleRestoreBackup = (data: MadrasahBackupData) => {
    if (session?.role !== 'admin') return;
    clearAllDeletedIds();
    applyCloudSnapshot(data);
    setSyncState(navigator.onLine ? 'syncing' : 'offline');
    void cloudReplaceAllData(data, handleCloudError).then((ok) => {
      if (ok) {
        setLastSyncedAt(loadLastSyncedAt());
        setSyncState('synced');
      }
    });
  };

  const handleResetDemo = () => {
    if (session?.role !== 'admin') return;
    clearAllDeletedIds();
    const restored = resetAllDemoData();
    setStudents(restored.students);
    setAttendance(restored.attendance);
    setPayments(restored.payments);
    setNotices(restored.notices);
    setProfile(restored.profile);
    setExams(restored.exams);
    setExamMarks(restored.examMarks);
    setAccounts(restored.accounts);
    setStaff(restored.staff);
    setStaffAttendance(restored.staffAttendance);
    setSalaryPayments(restored.salaryPayments);
    setSyncState(navigator.onLine ? 'syncing' : 'offline');
    void cloudReplaceAllData(restored, handleCloudError).then((ok) => {
      if (ok) {
        setLastSyncedAt(loadLastSyncedAt());
        setSyncState('synced');
      }
    });
  };

  const navigateTab = (tab: TabId) => {
    setActiveTab(tab);
    if (tab === 'menu') {
      setMenuView('root');
    }
    setStudentsOpenAdd(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const openStudentsFromHome = (opts?: { openAdd?: boolean; classFilter?: ClassId | 'all' }) => {
    setStudentsClassFilter(opts?.classFilter ?? 'all');
    setStudentsOpenAdd(Boolean(opts?.openAdd));
    setActiveTab('menu');
    setMenuView('students');
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const openFeesFromAnywhere = (tab: 'collect' | 'due' | 'receipts' = 'collect', studentId?: string) => {
    setFeesInitialSubTab(tab);
    if (studentId) {
      setPreselectedStudentId(studentId);
    }
    setActiveTab('fees');
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const openNoticesFromHome = () => {
    setActiveTab('menu');
    setMenuView('notices');
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const openQrAttendance = (subTab: QrSubTab = 'dashboard') => {
    setQrInitialSubTab(subTab);
    setActiveTab('menu');
    setMenuView('qr');
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  // QR Attendance System Handlers
  const handleQrScanCommit = async (params: {
    student: Student;
    shift: ShiftId;
    date: string;
    status: AttendanceStatus;
    source: QrAttendanceSource;
    tokenUsed?: string;
    allowOverwrite?: boolean;
  }): Promise<QrScanCommitOutcome> => {
    if (!session || (session.role !== 'admin' && session.role !== 'teacher')) {
      throw new Error('Unauthorized role');
    }

    const recordId = buildQrRecordId(params.date, params.shift, params.student.id);
    const existingLocal = qrRecords[recordId];
    if (existingLocal && !params.allowOverwrite) {
      return { kind: 'duplicate', record: existingLocal, existing: existingLocal };
    }

    const now = new Date().toISOString();
    const deviceInfo = createDeviceLabel();
    const nextRecord: QrAttendanceRecord = {
      id: recordId,
      studentId: params.student.id,
      classId: params.student.classId,
      shift: params.shift,
      date: params.date,
      status: params.status,
      source: params.source,
      scannedAt: existingLocal && params.allowOverwrite ? existingLocal.scannedAt : now,
      recordedBy: session.username,
      recordedByRole: session.role,
      deviceInfo,
      ...(params.tokenUsed ? { tokenUsed: params.tokenUsed } : {}),
      updatedAt: now,
    };

    const auditLog = buildAuditLog({
      recordId,
      studentId: params.student.id,
      date: params.date,
      shift: params.shift,
      action: existingLocal || params.source === 'manual' ? 'manual_update' : 'scan_create',
      previousStatus: existingLocal?.status,
      newStatus: params.status,
      source: params.source,
      actorUsername: session.username,
      actorRole: session.role,
      deviceInfo,
    });

    const applyLocally = (rec: QrAttendanceRecord, log: AttendanceAuditLog | null) => {
      setQrRecords((prev) => {
        const next = { ...prev, [rec.id]: rec };
        saveQrRecords(next);
        return next;
      });
      if (log) {
        setQrAuditLogs((prev) => {
          const next = [log, ...prev].slice(0, 500);
          saveQrAuditLogs(next);
          return next;
        });
      }
      // Mirror into legacy attendance map so Home KPI ring & Reports stay 100% synced
      setAttendance((prev) => {
        const mergedDay = { ...(prev[rec.date] ?? {}), [rec.studentId]: rec.status };
        const next = { ...prev, [rec.date]: mergedDay };
        saveAttendance(next);
        return next;
      });
    };

    if (!navigator.onLine) {
      applyLocally(nextRecord, auditLog);
      const nextQueue = enqueueOfflineScan(offlineScanQueue, {
        record: nextRecord,
        auditLog,
        queuedAt: now,
        attempts: 0,
      });
      setOfflineScanQueue(nextQueue);
      saveOfflineScanQueue(nextQueue);
      return { kind: 'queued_offline', record: nextRecord };
    }

    const cloudRes = await cloudCommitQrScan(nextRecord, auditLog, Boolean(params.allowOverwrite));
    if (cloudRes.outcome === 'duplicate') {
      applyLocally(cloudRes.existing, null);
      return { kind: 'duplicate', record: cloudRes.existing, existing: cloudRes.existing };
    }
    if (cloudRes.outcome === 'offline') {
      applyLocally(nextRecord, auditLog);
      const nextQueue = enqueueOfflineScan(offlineScanQueue, {
        record: nextRecord,
        auditLog,
        queuedAt: now,
        attempts: 0,
      });
      setOfflineScanQueue(nextQueue);
      saveOfflineScanQueue(nextQueue);
      return { kind: 'queued_offline', record: nextRecord };
    }
    if (cloudRes.outcome === 'permission_denied') {
      setQrRulesPending(true);
      applyLocally(nextRecord, auditLog);
      // Still sync legacy daily attendance document which existing rules allow
      void cloudSaveDayAttendance(params.date, { [params.student.id]: params.status }, cloudWriteCallbacks);
      return { kind: existingLocal ? 'updated' : 'created', record: nextRecord };
    }

    applyLocally(nextRecord, auditLog);
    return { kind: existingLocal ? 'updated' : 'created', record: nextRecord };
  };

  const handleGenerateMissingQrTokens = () => {
    if (!session || session.role !== 'admin') return;
    const deviceInfo = createDeviceLabel();
    const workingTokens = { ...qrTokens };
    const createdTokens: StudentQrToken[] = [];
    const createdLogs: AttendanceAuditLog[] = [];
    const updatedStudents = students.map((st) => {
      if (getActiveTokenForStudent(st.id, workingTokens)) return st;
      const { newToken, logs } = issueTokenForStudent({
        student: st,
        existingTokens: workingTokens,
        actorUsername: session.username,
        actorRole: session.role,
        deviceInfo,
        revokeExisting: false,
      });
      workingTokens[newToken.token] = newToken;
      createdTokens.push(newToken);
      createdLogs.push(...logs);
      return {
        ...st,
        qrToken: newToken.token,
        qrIssuedAt: newToken.issuedAt,
        qrVersion: newToken.version,
      };
    });

    if (createdTokens.length === 0) return;
    setQrTokens(workingTokens);
    saveQrTokens(workingTokens);
    const nextLogs = [...createdLogs, ...qrAuditLogs].slice(0, 500);
    setQrAuditLogs(nextLogs);
    saveQrAuditLogs(nextLogs);
    setStudents(updatedStudents);
    saveStudents(updatedStudents);

    void cloudSaveBulkQrTokens(createdTokens, createdLogs).then((r) => {
      if (r.permissionDenied) setQrRulesPending(true);
    });
  };

  const handleRevokeReissueQrToken = (student: Student) => {
    if (!session || session.role !== 'admin') return;
    const deviceInfo = createDeviceLabel();
    const { newToken, revokedTokens, logs } = issueTokenForStudent({
      student,
      existingTokens: qrTokens,
      actorUsername: session.username,
      actorRole: session.role,
      deviceInfo,
      revokeExisting: true,
    });

    const nextTokens = { ...qrTokens };
    for (const rev of revokedTokens) nextTokens[rev.token] = rev;
    nextTokens[newToken.token] = newToken;

    const nextLogs = [...logs, ...qrAuditLogs].slice(0, 500);
    const updatedStudent: Student = {
      ...student,
      qrToken: newToken.token,
      qrIssuedAt: newToken.issuedAt,
      qrVersion: newToken.version,
    };

    setQrTokens(nextTokens);
    saveQrTokens(nextTokens);
    setQrAuditLogs(nextLogs);
    saveQrAuditLogs(nextLogs);
    const nextStudents = students.map((s) => (s.id === student.id ? updatedStudent : s));
    setStudents(nextStudents);
    saveStudents(nextStudents);

    void cloudSaveQrTokenUpdate({
      newToken,
      revokedTokens,
      logs,
      studentId: student.id,
    }).then((r) => {
      if (r.permissionDenied) setQrRulesPending(true);
    });
  };

  const handleUpdateStudentPhoto = (student: Student, photoDataUrl?: string) => {
    if (!session || session.role !== 'admin') return;
    const updated: Student = { ...student, photoDataUrl };
    handleUpdateStudent(updated);
  };

  const handleSaveQrShiftConfig = (cfg: QrShiftConfig) => {
    if (!session || session.role !== 'admin') return;
    setQrShiftConfig(cfg);
    saveQrShiftConfig(cfg);
    void cloudSaveQrShiftConfig(cfg).then((r) => {
      if (r.permissionDenied) setQrRulesPending(true);
    });
  };

  if (!session) {
    return (
      <>
        <LoginView
          lang={lang}
          onChangeLang={setLang}
          t={t}
          profile={profile}
          credentials={credentials}
          hashedCredentials={hashedCredentials}
          onLogin={handleLogin}
        />
        <OfflineIndicator t={t} />
      </>
    );
  }

  const userRole = session.role;
  const isAdmin = userRole === 'admin';
  const canEditAttendance = isAdmin || userRole === 'teacher';
  const canEditFees = isAdmin || userRole === 'accountant';
  const canEditAccounts = isAdmin || userRole === 'accountant';
  const canEditMarks = isAdmin || userRole === 'teacher';

  const madrasahName =
    lang === 'ar' ? profile.nameAr : lang === 'en' ? profile.nameEn : profile.nameBn;

  type NavItem = {
    key: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    active: boolean;
    onClick: () => void;
  };

  const navItems: NavItem[] = isAdmin
    ? [
        {
          key: 'home',
          label: t.nav.home,
          icon: Home,
          active: activeTab === 'home',
          onClick: () => navigateTab('home'),
        },
        {
          key: 'attendance',
          label: t.nav.attendance,
          icon: CalendarCheck,
          active: activeTab === 'attendance',
          onClick: () => navigateTab('attendance'),
        },
        {
          key: 'fees',
          label: t.nav.fees,
          icon: Receipt,
          active: activeTab === 'fees',
          onClick: () => navigateTab('fees'),
        },
        {
          key: 'menu',
          label: t.nav.menu,
          icon: LayoutGrid,
          active: activeTab === 'menu',
          onClick: () => navigateTab('menu'),
        },
      ]
    : userRole === 'accountant'
      ? [
          {
            key: 'fees',
            label: t.nav.fees,
            icon: Receipt,
            active: activeTab === 'fees',
            onClick: () => navigateTab('fees'),
          },
          {
            key: 'accounts',
            label: t.nav.accounts,
            icon: Wallet,
            active: activeTab === 'menu' && menuView === 'accounts',
            onClick: () => {
              setActiveTab('menu');
              setMenuView('accounts');
              window.scrollTo({ top: 0, behavior: 'instant' });
            },
          },
          {
            key: 'menu',
            label: t.nav.menu,
            icon: LayoutGrid,
            active: activeTab === 'menu' && menuView === 'root',
            onClick: () => navigateTab('menu'),
          },
        ]
      : [
          {
            key: 'attendance',
            label: t.nav.attendance,
            icon: CalendarCheck,
            active: activeTab === 'attendance',
            onClick: () => navigateTab('attendance'),
          },
          {
            key: 'marks',
            label: t.nav.marks,
            icon: FileSpreadsheet,
            active: activeTab === 'menu' && menuView === 'exams',
            onClick: () => {
              setActiveTab('menu');
              setMenuView('exams');
              window.scrollTo({ top: 0, behavior: 'instant' });
            },
          },
          {
            key: 'menu',
            label: t.nav.menu,
            icon: LayoutGrid,
            active: activeTab === 'menu' && menuView === 'root',
            onClick: () => navigateTab('menu'),
          },
        ];

  const isHomeScreen = isAdmin && activeTab === 'home';

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      lang={lang}
      className="min-h-screen bg-[#F4F8F7] text-[#102A2A]"
    >
      {/* Compact Sticky Header with official Madrasah banner (other tabs; Home uses top hero) */}
      {!isHomeScreen && (
        <header className="no-print sticky top-0 z-30 border-b border-[#D7E6E2] bg-white/95 backdrop-blur-sm pt-safe shadow-[0_1px_3px_rgba(15,92,92,0.05)]">
          <div className="mx-auto flex h-12 sm:h-14 max-w-5xl items-center justify-between gap-2 px-2.5 sm:px-6">
            <button
              type="button"
              onClick={() => navigateTab(getLandingTabForRole(userRole))}
              className="flex min-w-0 flex-1 items-center text-start"
              aria-label={madrasahName}
            >
              <MadrasahHeaderBanner
                variant="app"
                alt={madrasahName}
                className="max-h-[36px] sm:max-h-[46px]"
              />
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <SyncStatusBadge
                state={syncState}
                t={t}
                variant="header"
                onClick={() => {
                  setActiveTab('menu');
                  setMenuView('settings');
                  window.scrollTo({ top: 0, behavior: 'instant' });
                }}
              />
              <div className="hidden lg:flex">
                <PWAInstallButton t={t} mode="inline" />
              </div>
              <LanguageSwitcher value={lang} onChange={setLang} variant="compact" size="mini" />
            </div>
          </div>
        </header>
      )}

      {/* Main Content Area (bottom padded for fixed tab bar) */}
      <main
        className={`mx-auto max-w-5xl px-3 pb-20 sm:px-6 sm:pb-24 ${
          isHomeScreen ? 'pt-0 sm:pt-4' : 'pt-2 sm:pt-4'
        }`}
      >
        {isHomeScreen && (
          <HomeView
            lang={lang}
            onChangeLang={setLang}
            t={t}
            profile={profile}
            students={students}
            attendance={attendance}
            payments={payments}
            notices={notices}
            syncState={syncState}
            onOpenSyncSettings={() => {
              setActiveTab('menu');
              setMenuView('settings');
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
            onOpenStudents={openStudentsFromHome}
            onOpenAttendance={() => navigateTab('attendance')}
            onOpenFees={(tab) => openFeesFromAnywhere(tab ?? 'collect')}
            onOpenNotices={openNoticesFromHome}
          />
        )}

        {activeTab === 'attendance' && (
          <AttendanceView
            lang={lang}
            t={t}
            students={students}
            attendance={attendance}
            onSaveDayClass={handleSaveDayAttendance}
            onOpenQr={openQrAttendance}
            readOnly={!canEditAttendance}
          />
        )}

        {activeTab === 'fees' && (
          <FeesView
            lang={lang}
            t={t}
            profile={profile}
            students={students}
            payments={payments}
            initialSubTab={!canEditFees ? 'receipts' : feesInitialSubTab}
            preselectedStudentId={canEditFees ? preselectedStudentId : null}
            onClearPreselected={() => setPreselectedStudentId(null)}
            onAddPayment={handleAddPayment}
            onDeletePayment={handleDeletePayment}
            readOnly={!canEditFees}
          />
        )}

        {activeTab === 'menu' && menuView === 'root' && (
          <MenuRootView
            lang={lang}
            onChangeLang={setLang}
            t={t}
            profile={profile}
            userRole={userRole}
            studentCount={students.length}
            staffCount={staff.length}
            examCount={exams.length}
            accountsCount={accounts.length}
            noticeCount={notices.length}
            username={session.username}
            onOpenSubView={(v) => {
              setStudentsOpenAdd(false);
              if (v === 'qr') setQrInitialSubTab('dashboard');
              setMenuView(v);
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
            onNavigateTab={navigateTab}
            onResetDemoData={handleResetDemo}
            onLockApp={handleLockApp}
            onLogout={handleLogout}
          />
        )}

        {activeTab === 'menu' && menuView === 'qr' && (
          <QrAttendanceView
            lang={lang}
            t={t}
            profile={profile}
            userRole={userRole}
            students={students}
            tokens={qrTokens}
            records={qrRecords}
            auditLogs={qrAuditLogs}
            shiftConfig={qrShiftConfig}
            offlineQueue={offlineScanQueue}
            isOnline={isOnline}
            syncingQueue={syncingQrQueue}
            qrRulesPending={qrRulesPending}
            initialSubTab={qrInitialSubTab}
            onScanCommit={handleQrScanCommit}
            onFlushOfflineQueue={handleFlushOfflineQueue}
            onGenerateMissingTokens={handleGenerateMissingQrTokens}
            onRevokeReissue={handleRevokeReissueQrToken}
            onUpdateStudentPhoto={handleUpdateStudentPhoto}
            onSaveShiftConfig={handleSaveQrShiftConfig}
            onBack={() => setMenuView('root')}
          />
        )}

        {activeTab === 'menu' && menuView === 'questionPaper' && (
          <QuestionPaperView
            lang={lang}
            t={t}
            profile={profile}
            userRole={userRole}
            username={session.username}
            onBack={() => setMenuView('root')}
          />
        )}

        {activeTab === 'menu' && menuView === 'staff' && (
          <StaffView
            lang={lang}
            t={t}
            profile={profile}
            staff={staff}
            staffAttendance={staffAttendance}
            salaryPayments={salaryPayments}
            onAddStaff={handleAddStaff}
            onUpdateStaff={handleUpdateStaff}
            onDeleteStaff={handleDeleteStaff}
            onSaveAttendance={handleSaveStaffAttendance}
            onAddSalaryPayment={handleAddSalaryPayment}
            onDeleteSalaryPayment={handleDeleteSalaryPayment}
            onBack={() => setMenuView('root')}
            readOnly={!isAdmin}
          />
        )}

        {activeTab === 'menu' && menuView === 'accounts' && (
          <AccountsView
            lang={lang}
            t={t}
            profile={profile}
            entries={accounts}
            payments={payments}
            onAddEntry={handleAddAccountEntry}
            onDeleteEntry={handleDeleteAccountEntry}
            onBack={() => setMenuView('root')}
            readOnly={!canEditAccounts}
          />
        )}

        {activeTab === 'menu' && menuView === 'reports' && (
          <ReportsView
            lang={lang}
            t={t}
            profile={profile}
            students={students}
            attendance={attendance}
            payments={payments}
            exams={exams}
            examMarks={examMarks}
            onBack={() => setMenuView('root')}
          />
        )}

        {activeTab === 'menu' && menuView === 'exams' && (
          <ExamsView
            lang={lang}
            t={t}
            profile={profile}
            students={students}
            exams={exams}
            examMarks={examMarks}
            onAddExam={handleAddExam}
            onUpdateExam={handleUpdateExam}
            onDeleteExam={handleDeleteExam}
            onSaveStudentMarks={handleSaveStudentMarks}
            onBack={() => setMenuView('root')}
            readOnlyExams={!isAdmin}
            readOnlyMarks={!canEditMarks}
          />
        )}

        {activeTab === 'menu' && menuView === 'students' && (
          <StudentsView
            lang={lang}
            t={t}
            students={students}
            payments={payments}
            defaultMonthlyFee={profile.defaultMonthlyFee}
            initialOpenAdd={isAdmin && studentsOpenAdd}
            initialClassFilter={studentsClassFilter}
            onAddStudent={handleAddStudent}
            onUpdateStudent={handleUpdateStudent}
            onDeleteStudent={handleDeleteStudent}
            onCollectFeeForStudent={(studentId) => openFeesFromAnywhere('collect', studentId)}
            onOpenQrCards={() => openQrAttendance('cards')}
            onBack={() => {
              setStudentsOpenAdd(false);
              setMenuView('root');
            }}
            readOnly={!isAdmin}
            canCollectFee={canEditFees}
          />
        )}

        {activeTab === 'menu' && menuView === 'notices' && (
          <NoticesView
            lang={lang}
            t={t}
            profile={profile}
            students={students}
            notices={notices}
            onAddNotice={handleAddNotice}
            onUpdateNotice={handleUpdateNotice}
            onDeleteNotice={handleDeleteNotice}
            onBack={() => setMenuView('root')}
            readOnly={!isAdmin}
          />
        )}

        {activeTab === 'menu' && (menuView === 'settings' || menuView === 'backup') && (
          <SettingsView
            lang={lang}
            t={t}
            profile={profile}
            credentials={credentials}
            hashedCredentials={hashedCredentials}
            backupData={{
              students,
              attendance,
              payments,
              notices,
              profile,
              exams,
              examMarks,
              accounts,
              staff,
              staffAttendance,
              salaryPayments,
            }}
            syncState={syncState}
            lastSyncedAt={lastSyncedAt}
            hasPendingWrites={hasPendingWrites}
            syncErrorKind={syncErrorKind}
            syncedStudentsCount={syncedStudentsCount}
            onSyncNow={runCloudSync}
            onPushAllLocal={handlePushAllLocalToCloud}
            onSave={handleSaveProfile}
            onSaveCredentials={handleSaveCredentials}
            onRestoreBackup={handleRestoreBackup}
            onLockApp={handleLockApp}
            onBack={() => setMenuView('root')}
            focusSection={menuView === 'backup' ? 'backup' : undefined}
            readOnly={!isAdmin}
          />
        )}
      </main>

      {/* Fixed Role-Aware Bottom Navigation Bar (64px height) */}
      <nav
        className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-[#DCEAE7] bg-white pb-safe"
        aria-label={t.nav.primaryNavLabel}
      >
        <div
          className={`mx-auto grid h-16 max-w-5xl items-center ${
            navItems.length === 3 ? 'grid-cols-3' : 'grid-cols-4'
          }`}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={item.onClick}
                className={`flex h-full min-h-[48px] flex-col items-center justify-center gap-1 transition-colors ${
                  item.active ? 'text-[#0F5C5C]' : 'text-[#5C7A7A] hover:text-[#0F5C5C]'
                }`}
                aria-current={item.active ? 'page' : undefined}
              >
                <div
                  className={`flex h-7 w-12 items-center justify-center rounded-xl transition-colors ${
                    item.active ? 'bg-[#E6F4F1]' : ''
                  }`}
                >
                  <Icon className="h-[20px] w-[20px]" />
                </div>
                <span className={`text-[11px] leading-none whitespace-nowrap ${item.active ? 'font-bold' : 'font-medium'}`}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <OfflineIndicator t={t} />
    </div>
  );
}
