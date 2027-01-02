import type {
  AttendanceAuditLog,
  AttendanceStatus,
  ClassId,
  Language,
  OfflineScanQueueItem,
  QrAttendanceRecord,
  QrAttendanceSource,
  QrShiftConfig,
  ShiftId,
  Student,
  StudentQrToken,
  UserRole,
} from '../types';
import { CLASS_IDS } from '../i18n';

export const SHIFT1_BASE_CLASSES: ClassId[] = ['play', 'nursery', 'nurani1'];
export const SHIFT2_BASE_CLASSES: ClassId[] = ['nurani2', 'nurani3', 'class4', 'class5'];

export const DEFAULT_QR_SHIFT_CONFIG: QrShiftConfig = {
  hifzShift: 'shift1',
  shift1Time: '07:30 - 10:30',
  shift2Time: '10:45 - 13:30',
  academicYear: String(new Date().getFullYear()),
};

const QR_TOKEN_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const QR_TOKEN_PREFIX = 'SMQ-';
const QR_TOKEN_BODY_LEN = 20;
const QR_TOKEN_RE = /^SMQ-[A-Z2-9]{16,32}$/;

const OFFLINE_QUEUE_KEY = 'sumaiya_qr_offline_queue_v1';

export function getShiftForClass(
  classId: ClassId,
  config: QrShiftConfig = DEFAULT_QR_SHIFT_CONFIG,
): ShiftId {
  if (SHIFT1_BASE_CLASSES.includes(classId)) return 'shift1';
  if (SHIFT2_BASE_CLASSES.includes(classId)) return 'shift2';
  // hifz is configurable so the Madrasah can keep it in Shift 1 or Shift 2
  return config.hifzShift === 'shift2' ? 'shift2' : 'shift1';
}

export function getClassesForShift(
  shift: ShiftId,
  config: QrShiftConfig = DEFAULT_QR_SHIFT_CONFIG,
): ClassId[] {
  return CLASS_IDS.filter((cid) => getShiftForClass(cid, config) === shift);
}

export function buildQrRecordId(date: string, shift: ShiftId, studentId: string): string {
  const safeId = studentId.trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${date}_${shift}_${safeId}`;
}

export function isValidQrTokenFormat(raw: string): boolean {
  return QR_TOKEN_RE.test(raw.trim().toUpperCase());
}

/**
 * Generates a cryptographically random, unguessable, non-PII opaque token.
 * Contains zero student name, phone, roll, or database ID characters.
 */
export function generateSecureQrToken(existingTokens?: Set<string>): string {
  const bytes = new Uint8Array(QR_TOKEN_BODY_LEN);
  for (let attempt = 0; attempt < 25; attempt += 1) {
    if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
      globalThis.crypto.getRandomValues(bytes);
    } else {
      throw new Error('Secure random generator is unavailable in this browser.');
    }
    let body = '';
    for (let i = 0; i < QR_TOKEN_BODY_LEN; i += 1) {
      body += QR_TOKEN_ALPHABET[bytes[i] % QR_TOKEN_ALPHABET.length];
    }
    const candidate = `${QR_TOKEN_PREFIX}${body}`;
    if (!existingTokens || !existingTokens.has(candidate)) {
      return candidate;
    }
  }
  throw new Error('Could not generate unique QR token.');
}

export function getActiveTokenForStudent(
  studentId: string,
  tokens: Record<string, StudentQrToken>,
): StudentQrToken | null {
  const matches = Object.values(tokens)
    .filter((tok) => tok.studentId === studentId && tok.status === 'active')
    .sort((a, b) => {
      if (b.version !== a.version) return b.version - a.version;
      return b.issuedAt.localeCompare(a.issuedAt);
    });
  return matches[0] ?? null;
}

export function getMaxTokenVersionForStudent(
  studentId: string,
  tokens: Record<string, StudentQrToken>,
): number {
  let max = 0;
  for (const tok of Object.values(tokens)) {
    if (tok.studentId === studentId && tok.version > max) {
      max = tok.version;
    }
  }
  return max;
}

export function createDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Unknown Device';
  const ua = navigator.userAgent || '';
  if (/Android/i.test(ua)) return /Mobile/i.test(ua) ? 'Android Phone' : 'Android Tablet';
  if (/iPhone/i.test(ua)) return 'iPhone';
  if (/iPad/i.test(ua)) return 'iPad';
  if (/Windows/i.test(ua)) return 'Windows Laptop/PC';
  if (/Macintosh|Mac OS/i.test(ua)) return 'Mac';
  if (/Linux/i.test(ua)) return 'Linux PC';
  return 'Web Device';
}

export function formatScanTime(iso: string, lang: Language): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const locale = lang === 'bn' ? 'bn-BD' : lang === 'ar' ? 'ar-EG' : 'en-US';
  try {
    return d.toLocaleTimeString(locale, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    });
  } catch {
    return d.toTimeString().slice(0, 8);
  }
}

export function formatShortTimestamp(iso: string, lang: Language): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const locale = lang === 'bn' ? 'bn-BD' : lang === 'ar' ? 'ar-EG' : 'en-US';
  try {
    return d.toLocaleString(locale, {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return d.toISOString().slice(0, 16).replace('T', ' ');
  }
}

export function issueTokenForStudent(params: {
  student: Student;
  existingTokens: Record<string, StudentQrToken>;
  actorUsername: string;
  actorRole: UserRole;
  deviceInfo: string;
  revokeExisting: boolean;
}): {
  newToken: StudentQrToken;
  revokedTokens: StudentQrToken[];
  logs: AttendanceAuditLog[];
} {
  const now = new Date().toISOString();
  const existingSet = new Set(Object.keys(params.existingTokens));
  const revokedTokens: StudentQrToken[] = [];
  const logs: AttendanceAuditLog[] = [];

  for (const tok of Object.values(params.existingTokens)) {
    if (tok.studentId === params.student.id && tok.status === 'active') {
      if (params.revokeExisting) {
        const revoked: StudentQrToken = {
          ...tok,
          status: 'revoked',
          revokedAt: now,
          revokedBy: params.actorUsername,
        };
        revokedTokens.push(revoked);
        logs.push({
          id: `log-rev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          recordId: tok.token,
          studentId: params.student.id,
          date: now.slice(0, 10),
          shift: getShiftForClass(params.student.classId),
          action: 'token_revoke',
          actorUsername: params.actorUsername,
          actorRole: params.actorRole,
          deviceInfo: params.deviceInfo,
          timestamp: now,
          note: `v${tok.version} revoked`,
        });
      }
    }
  }

  const nextVersion = getMaxTokenVersionForStudent(params.student.id, params.existingTokens) + 1;
  const tokenValue = generateSecureQrToken(existingSet);
  const newToken: StudentQrToken = {
    token: tokenValue,
    studentId: params.student.id,
    status: 'active',
    version: nextVersion,
    issuedAt: now,
    issuedBy: params.actorUsername,
  };

  logs.push({
    id: `log-iss-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    recordId: tokenValue,
    studentId: params.student.id,
    date: now.slice(0, 10),
    shift: getShiftForClass(params.student.classId),
    action: 'token_issue',
    actorUsername: params.actorUsername,
    actorRole: params.actorRole,
    deviceInfo: params.deviceInfo,
    timestamp: now,
    note: `v${nextVersion} issued`,
  });

  return { newToken, revokedTokens, logs };
}

export type ResolveTokenResult =
  | { ok: true; token: StudentQrToken; student: Student }
  | { ok: false; reason: 'invalid_format' | 'not_found' | 'revoked' | 'student_missing'; tokenValue: string };

export function resolveStudentByQrToken(
  rawInput: string,
  tokens: Record<string, StudentQrToken>,
  students: Student[],
): ResolveTokenResult {
  const tokenValue = rawInput.trim().toUpperCase();
  if (!isValidQrTokenFormat(tokenValue)) {
    return { ok: false, reason: 'invalid_format', tokenValue };
  }
  const tokenObj = tokens[tokenValue];
  if (!tokenObj) {
    return { ok: false, reason: 'not_found', tokenValue };
  }
  if (tokenObj.status !== 'active') {
    return { ok: false, reason: 'revoked', tokenValue };
  }
  const student = students.find((s) => s.id === tokenObj.studentId);
  if (!student) {
    return { ok: false, reason: 'student_missing', tokenValue };
  }
  return { ok: true, token: tokenObj, student };
}

export function buildAuditLog(params: {
  recordId: string;
  studentId: string;
  date: string;
  shift: ShiftId;
  action: AttendanceAuditLog['action'];
  previousStatus?: AttendanceStatus;
  newStatus?: AttendanceStatus;
  source?: QrAttendanceSource;
  actorUsername: string;
  actorRole: UserRole;
  deviceInfo: string;
  note?: string;
}): AttendanceAuditLog {
  return {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    recordId: params.recordId,
    studentId: params.studentId,
    date: params.date,
    shift: params.shift,
    action: params.action,
    ...(params.previousStatus ? { previousStatus: params.previousStatus } : {}),
    ...(params.newStatus ? { newStatus: params.newStatus } : {}),
    ...(params.source ? { source: params.source } : {}),
    actorUsername: params.actorUsername,
    actorRole: params.actorRole,
    deviceInfo: params.deviceInfo,
    timestamp: new Date().toISOString(),
    ...(params.note ? { note: params.note } : {}),
  };
}

// Offline Scan Queue (persisted safely in localStorage, deduplicated by deterministic recordId)
export function loadOfflineScanQueue(): OfflineScanQueueItem[] {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveOfflineScanQueue(items: OfflineScanQueueItem[]): void {
  try {
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota failure safely
  }
}

export function enqueueOfflineScan(
  queue: OfflineScanQueueItem[],
  item: OfflineScanQueueItem,
): OfflineScanQueueItem[] {
  const existingIdx = queue.findIndex((q) => q.record.id === item.record.id);
  if (existingIdx >= 0) {
    // Duplicate guard: never queue two scan_create entries for same student+shift+date
    if (item.auditLog.action === 'scan_create') {
      return queue;
    }
    const next = [...queue];
    next[existingIdx] = item;
    return next;
  }
  return [...queue, item];
}

export function removeOfflineScanByRecordId(
  queue: OfflineScanQueueItem[],
  recordId: string,
): OfflineScanQueueItem[] {
  return queue.filter((q) => q.record.id !== recordId);
}

export interface ShiftBreakdownStat {
  shift: ShiftId;
  totalStudents: number;
  present: number;
  absent: number;
  leave: number;
  unmarked: number;
  rate: number;
}

export interface ClassBreakdownStat {
  classId: ClassId;
  shift: ShiftId;
  totalStudents: number;
  present: number;
  absent: number;
  leave: number;
  unmarked: number;
  rate: number;
}

export interface QrDashboardStats {
  totalStudents: number;
  present: number;
  absent: number;
  leave: number;
  unmarked: number;
  rate: number;
  byShift: Record<ShiftId, ShiftBreakdownStat>;
  byClass: ClassBreakdownStat[];
  scannedRecords: Array<{ record: QrAttendanceRecord; student: Student }>;
}

export function computeQrDashboardStats(params: {
  date: string;
  students: Student[];
  records: Record<string, QrAttendanceRecord>;
  shiftConfig: QrShiftConfig;
  shiftFilter?: 'all' | ShiftId;
}): QrDashboardStats {
  const { date, students, records, shiftConfig, shiftFilter = 'all' } = params;
  const studentMap = new Map(students.map((s) => [s.id, s]));

  const relevantStudents =
    shiftFilter === 'all'
      ? students
      : students.filter((s) => getShiftForClass(s.classId, shiftConfig) === shiftFilter);

  const byShift: Record<ShiftId, ShiftBreakdownStat> = {
    shift1: { shift: 'shift1', totalStudents: 0, present: 0, absent: 0, leave: 0, unmarked: 0, rate: 0 },
    shift2: { shift: 'shift2', totalStudents: 0, present: 0, absent: 0, leave: 0, unmarked: 0, rate: 0 },
  };

  const classMap = new Map<ClassId, ClassBreakdownStat>();
  for (const cid of CLASS_IDS) {
    classMap.set(cid, {
      classId: cid,
      shift: getShiftForClass(cid, shiftConfig),
      totalStudents: 0,
      present: 0,
      absent: 0,
      leave: 0,
      unmarked: 0,
      rate: 0,
    });
  }

  let present = 0;
  let absent = 0;
  let leave = 0;

  for (const s of students) {
    const shift = getShiftForClass(s.classId, shiftConfig);
    const recId = buildQrRecordId(date, shift, s.id);
    const rec = records[recId];
    const sStat = byShift[shift];
    const cStat = classMap.get(s.classId)!;

    sStat.totalStudents += 1;
    cStat.totalStudents += 1;

    if (rec?.status === 'present') {
      sStat.present += 1;
      cStat.present += 1;
      if (shiftFilter === 'all' || shiftFilter === shift) present += 1;
    } else if (rec?.status === 'absent') {
      sStat.absent += 1;
      cStat.absent += 1;
      if (shiftFilter === 'all' || shiftFilter === shift) absent += 1;
    } else if (rec?.status === 'leave') {
      sStat.leave += 1;
      cStat.leave += 1;
      if (shiftFilter === 'all' || shiftFilter === shift) leave += 1;
    } else {
      sStat.unmarked += 1;
      cStat.unmarked += 1;
    }
  }

  for (const key of ['shift1', 'shift2'] as ShiftId[]) {
    const st = byShift[key];
    st.rate = st.totalStudents > 0 ? Math.round((st.present / st.totalStudents) * 100) : 0;
  }

  const byClass = CLASS_IDS.map((cid) => {
    const c = classMap.get(cid)!;
    c.rate = c.totalStudents > 0 ? Math.round((c.present / c.totalStudents) * 100) : 0;
    return c;
  }).filter((c) => shiftFilter === 'all' || c.shift === shiftFilter);

  const scannedRecords = Object.values(records)
    .filter((rec) => {
      if (rec.date !== date) return false;
      if (shiftFilter !== 'all' && rec.shift !== shiftFilter) return false;
      return studentMap.has(rec.studentId);
    })
    .sort((a, b) => b.scannedAt.localeCompare(a.scannedAt))
    .map((record) => ({ record, student: studentMap.get(record.studentId)! }));

  const totalStudents = relevantStudents.length;
  const unmarked = Math.max(0, totalStudents - present - absent - leave);
  const rate = totalStudents > 0 ? Math.round((present / totalStudents) * 100) : 0;

  return {
    totalStudents,
    present,
    absent,
    leave,
    unmarked,
    rate,
    byShift,
    byClass,
    scannedRecords,
  };
}

export function playScanFeedback(kind: 'success' | 'duplicate' | 'error'): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      if (kind === 'success') navigator.vibrate(80);
      else if (kind === 'duplicate') navigator.vibrate([70, 50, 70]);
      else navigator.vibrate([180, 60, 180]);
    }
  } catch {
    // Ignore vibration unsupported
  }

  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    if (kind === 'success') {
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1174, ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
      osc.start();
      osc.stop(ctx.currentTime + 0.17);
    } else if (kind === 'duplicate') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, ctx.currentTime);
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
      osc.start();
      osc.stop(ctx.currentTime + 0.23);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(240, ctx.currentTime);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
      osc.start();
      osc.stop(ctx.currentTime + 0.29);
    }
  } catch {
    // Ignore Web Audio failures
  }
}

export function compressPhotoToDataUrl(file: File, maxSize = 240, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ratio = Math.min(maxSize / img.width, maxSize / img.height, 1);
        const w = Math.max(1, Math.round(img.width * ratio));
        const h = Math.max(1, Math.round(img.height * ratio));
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}
