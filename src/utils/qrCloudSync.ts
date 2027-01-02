import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  runTransaction,
  setDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase';
import type {
  AttendanceAuditLog,
  QrAttendanceRecord,
  QrShiftConfig,
  StudentQrToken,
} from '../types';
import { DEFAULT_QR_SHIFT_CONFIG } from './qrAttendance';

export const QR_COLLECTIONS = {
  tokens: 'qrTokens',
  records: 'qrAttendanceRecords',
  auditLogs: 'attendanceAuditLogs',
  settings: 'settings',
  legacyAttendance: 'attendance',
  students: 'students',
} as const;

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (val !== undefined) {
        out[key] = stripUndefined(val);
      }
    }
    return out as T;
  }
  return value;
}

function isPermissionDenied(err: unknown): boolean {
  return (err as { code?: string })?.code === 'permission-denied';
}

export type QrCloudScanOutcome =
  | { outcome: 'created' }
  | { outcome: 'updated' }
  | { outcome: 'duplicate'; existing: QrAttendanceRecord }
  | { outcome: 'permission_denied' }
  | { outcome: 'offline' }
  | { outcome: 'error' };

/**
 * Atomic Firestore transaction to prevent duplicate attendance records even when
 * two devices scan the same student's QR card at the exact same millisecond.
 */
export async function cloudCommitQrScan(
  record: QrAttendanceRecord,
  auditLog: AttendanceAuditLog,
  allowOverwrite = false,
): Promise<QrCloudScanOutcome> {
  if (!navigator.onLine) {
    return { outcome: 'offline' };
  }

  try {
    const recordRef = doc(db, QR_COLLECTIONS.records, record.id);
    const logRef = doc(db, QR_COLLECTIONS.auditLogs, auditLog.id);
    const legacyDayRef = doc(db, QR_COLLECTIONS.legacyAttendance, record.date);

    const txResult = await runTransaction(db, async (tx) => {
      const existingSnap = await tx.get(recordRef);
      if (existingSnap.exists() && !allowOverwrite) {
        return {
          outcome: 'duplicate' as const,
          existing: existingSnap.data() as QrAttendanceRecord,
        };
      }

      const legacySnap = await tx.get(legacyDayRef);
      const existingLegacyRecords =
        legacySnap.exists() && typeof legacySnap.data().records === 'object'
          ? (legacySnap.data().records as Record<string, string>)
          : {};

      tx.set(recordRef, stripUndefined(record));
      tx.set(logRef, stripUndefined(auditLog));
      tx.set(
        legacyDayRef,
        {
          date: record.date,
          records: {
            ...existingLegacyRecords,
            [record.studentId]: record.status,
          },
          updatedAt: new Date().toISOString(),
        },
        { merge: true },
      );

      return { outcome: existingSnap.exists() ? ('updated' as const) : ('created' as const) };
    });

    return txResult;
  } catch (err) {
    if (isPermissionDenied(err)) {
      console.warn('[QR Firestore] permission-denied on qrAttendanceRecords — update firestore.rules in Firebase Console.');
      return { outcome: 'permission_denied' };
    }
    if (!navigator.onLine) {
      return { outcome: 'offline' };
    }
    console.warn('[QR Firestore] Transaction failed, queueing for retry:', err);
    return { outcome: 'offline' };
  }
}

export async function cloudSaveQrTokenUpdate(params: {
  newToken: StudentQrToken;
  revokedTokens: StudentQrToken[];
  logs: AttendanceAuditLog[];
  studentId: string;
}): Promise<{ ok: boolean; permissionDenied?: boolean }> {
  if (!navigator.onLine) return { ok: false };
  try {
    const batch = writeBatch(db);
    for (const revoked of params.revokedTokens) {
      batch.set(doc(db, QR_COLLECTIONS.tokens, revoked.token), stripUndefined(revoked), { merge: true });
    }
    batch.set(doc(db, QR_COLLECTIONS.tokens, params.newToken.token), stripUndefined(params.newToken));
    for (const log of params.logs) {
      batch.set(doc(db, QR_COLLECTIONS.auditLogs, log.id), stripUndefined(log));
    }
    batch.set(
      doc(db, QR_COLLECTIONS.students, params.studentId),
      {
        qrToken: params.newToken.token,
        qrIssuedAt: params.newToken.issuedAt,
        qrVersion: params.newToken.version,
      },
      { merge: true },
    );
    await batch.commit();
    return { ok: true };
  } catch (err) {
    if (isPermissionDenied(err)) {
      console.warn('[QR Firestore] permission-denied on qrTokens — update firestore.rules in Firebase Console.');
      return { ok: false, permissionDenied: true };
    }
    console.warn('[QR Firestore] Failed to save QR token update:', err);
    return { ok: false };
  }
}

export async function cloudSaveBulkQrTokens(
  newTokens: StudentQrToken[],
  logs: AttendanceAuditLog[],
): Promise<{ ok: boolean; permissionDenied?: boolean }> {
  if (!navigator.onLine || newTokens.length === 0) return { ok: false };
  try {
    const batch = writeBatch(db);
    for (const tok of newTokens) {
      batch.set(doc(db, QR_COLLECTIONS.tokens, tok.token), stripUndefined(tok));
      batch.set(
        doc(db, QR_COLLECTIONS.students, tok.studentId),
        {
          qrToken: tok.token,
          qrIssuedAt: tok.issuedAt,
          qrVersion: tok.version,
        },
        { merge: true },
      );
    }
    for (const log of logs) {
      batch.set(doc(db, QR_COLLECTIONS.auditLogs, log.id), stripUndefined(log));
    }
    await batch.commit();
    return { ok: true };
  } catch (err) {
    if (isPermissionDenied(err)) {
      return { ok: false, permissionDenied: true };
    }
    console.warn('[QR Firestore] Bulk token write failed:', err);
    return { ok: false };
  }
}

export async function cloudSaveQrShiftConfig(
  config: QrShiftConfig,
): Promise<{ ok: boolean; permissionDenied?: boolean }> {
  if (!navigator.onLine) return { ok: false };
  try {
    await setDoc(doc(db, QR_COLLECTIONS.settings, 'qrConfig'), stripUndefined(config), { merge: true });
    return { ok: true };
  } catch (err) {
    if (isPermissionDenied(err)) {
      return { ok: false, permissionDenied: true };
    }
    console.warn('[QR Firestore] Shift config save failed:', err);
    return { ok: false };
  }
}

export interface QrLiveCallbacks {
  onTokens: (tokens: Record<string, StudentQrToken>) => void;
  onRecords: (records: Record<string, QrAttendanceRecord>) => void;
  onAuditLogs: (logs: AttendanceAuditLog[]) => void;
  onShiftConfig: (config: QrShiftConfig) => void;
  onRulesPending: (pending: boolean) => void;
}

export async function fetchQrDataFromCloud(): Promise<{
  tokens?: Record<string, StudentQrToken>;
  records?: Record<string, QrAttendanceRecord>;
  logs?: AttendanceAuditLog[];
  shiftConfig?: QrShiftConfig;
  rulesPending: boolean;
}> {
  if (!navigator.onLine) return { rulesPending: false };
  try {
    const [tokensSnap, recordsSnap, logsSnap, cfgSnap] = await Promise.all([
      getDocs(collection(db, QR_COLLECTIONS.tokens)),
      getDocs(collection(db, QR_COLLECTIONS.records)),
      getDocs(collection(db, QR_COLLECTIONS.auditLogs)),
      getDoc(doc(db, QR_COLLECTIONS.settings, 'qrConfig')),
    ]);

    const tokens: Record<string, StudentQrToken> = {};
    tokensSnap.docs.forEach((d) => {
      tokens[d.id] = { ...(d.data() as StudentQrToken), token: d.id };
    });

    const records: Record<string, QrAttendanceRecord> = {};
    recordsSnap.docs.forEach((d) => {
      records[d.id] = { ...(d.data() as QrAttendanceRecord), id: d.id };
    });

    const logs = logsSnap.docs
      .map((d) => ({ ...(d.data() as AttendanceAuditLog), id: d.id }))
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .slice(0, 500);

    const shiftConfig = cfgSnap.exists()
      ? { ...DEFAULT_QR_SHIFT_CONFIG, ...(cfgSnap.data() as Partial<QrShiftConfig>) }
      : undefined;

    return { tokens, records, logs, shiftConfig, rulesPending: false };
  } catch (err) {
    if (isPermissionDenied(err)) {
      console.warn('[QR Firestore] Rules not yet updated in Firebase Console for QR collections.');
      return { rulesPending: true };
    }
    return { rulesPending: false };
  }
}

export function subscribeToQrCloudData(callbacks: QrLiveCallbacks): () => void {
  const unsubs: Unsubscribe[] = [];

  const handleErr = (err: unknown) => {
    if (isPermissionDenied(err)) {
      callbacks.onRulesPending(true);
    }
  };

  unsubs.push(
    onSnapshot(
      collection(db, QR_COLLECTIONS.tokens),
      (snap) => {
        if (snap.metadata.fromCache) return;
        callbacks.onRulesPending(false);
        const map: Record<string, StudentQrToken> = {};
        snap.docs.forEach((d) => {
          map[d.id] = { ...(d.data() as StudentQrToken), token: d.id };
        });
        callbacks.onTokens(map);
      },
      handleErr,
    ),
  );

  unsubs.push(
    onSnapshot(
      collection(db, QR_COLLECTIONS.records),
      (snap) => {
        if (snap.metadata.fromCache) return;
        callbacks.onRulesPending(false);
        const map: Record<string, QrAttendanceRecord> = {};
        snap.docs.forEach((d) => {
          map[d.id] = { ...(d.data() as QrAttendanceRecord), id: d.id };
        });
        callbacks.onRecords(map);
      },
      handleErr,
    ),
  );

  unsubs.push(
    onSnapshot(
      collection(db, QR_COLLECTIONS.auditLogs),
      (snap) => {
        if (snap.metadata.fromCache) return;
        const list = snap.docs
          .map((d) => ({ ...(d.data() as AttendanceAuditLog), id: d.id }))
          .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
          .slice(0, 500);
        callbacks.onAuditLogs(list);
      },
      handleErr,
    ),
  );

  unsubs.push(
    onSnapshot(
      doc(db, QR_COLLECTIONS.settings, 'qrConfig'),
      (snap) => {
        if (snap.metadata.fromCache || !snap.exists()) return;
        callbacks.onShiftConfig({
          ...DEFAULT_QR_SHIFT_CONFIG,
          ...(snap.data() as Partial<QrShiftConfig>),
        });
      },
      handleErr,
    ),
  );

  return () => {
    unsubs.forEach((u) => {
      try {
        u();
      } catch {
        // Ignore cleanup errors
      }
    });
  };
}
