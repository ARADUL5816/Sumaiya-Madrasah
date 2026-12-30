import {
  collection,
  doc,
  getDoc,
  getDocs,
  getDocsFromServer,
  onSnapshot,
  setDoc,
  writeBatch,
  type CollectionReference,
  type DocumentData,
  type QuerySnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase';
import type {
  AccountEntry,
  AttendanceMap,
  AttendanceStatus,
  Exam,
  ExamMarksMap,
  FeePayment,
  HashedCredentialsMap,
  MadrasahProfile,
  Notice,
  SalaryPayment,
  StaffAttendanceMap,
  StaffMember,
  Student,
  ClassId,
  FeeType,
  PaymentMethod,
  NoticeCategory,
  AccountType,
} from '../types';
import { getTodayISO, INITIAL_PROFILE } from '../data/seed';
import { loadDeletedIds, type MadrasahBackupData } from './storage';
import { normalizeHashedCredentials } from './passwordHash';

export type SyncState = 'synced' | 'syncing' | 'offline' | 'error';

export type SyncErrorKind = 'permission' | 'offline' | 'unknown' | null;

export interface SyncStatusInfo {
  state: SyncState;
  lastSyncedAt: string | null;
  hasPendingWrites: boolean;
  errorKind: SyncErrorKind;
}

const LAST_SYNC_STORAGE_KEY = 'sumaiya_last_sync_v1';

export const COLLECTIONS = {
  students: 'students',
  attendance: 'attendance',
  payments: 'payments',
  exams: 'exams',
  examMarks: 'examMarks',
  staff: 'staff',
  staffAttendance: 'staffAttendance',
  salaryPayments: 'salaryPayments',
  accounts: 'accounts',
  notices: 'notices',
  settings: 'settings',
} as const;

const QUERY_LIMIT = 1000;
const BATCH_CHUNK_SIZE = 400;

export function loadLastSyncedAt(): string | null {
  try {
    return localStorage.getItem(LAST_SYNC_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveLastSyncedAt(iso: string): void {
  try {
    localStorage.setItem(LAST_SYNC_STORAGE_KEY, iso);
  } catch {
    // Ignore storage errors
  }
}

// Firestore rejects explicit `undefined` property values.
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

export function classifySyncError(error: unknown): SyncErrorKind {
  if (!navigator.onLine) return 'offline';
  const code = (error as { code?: string })?.code ?? '';
  if (code === 'permission-denied') return 'permission';
  if (
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    code === 'failed-precondition' ||
    code === 'network-request-failed'
  ) {
    return 'offline';
  }
  return 'unknown';
}

function nowIso(): string {
  return new Date().toISOString();
}

function appendMeta(batch: ReturnType<typeof writeBatch>): void {
  const ref = doc(db, COLLECTIONS.settings, 'meta');
  batch.set(
    ref,
    {
      seeded: true,
      version: 1,
      lastUpdatedAt: nowIso(),
    },
    { merge: true },
  );
}

function safeDocData<T>(data: DocumentData): T {
  return data as T;
}

const VALID_CLASSES = new Set<ClassId>(['play', 'nursery', 'nurani1', 'nurani2', 'nurani3', 'class4', 'class5', 'hifz']);
const VALID_FEE_TYPES = new Set<FeeType>(['monthly', 'admission', 'exam', 'books']);
const VALID_METHODS = new Set<PaymentMethod>(['cash', 'bkash', 'nagad', 'bank']);
const VALID_NOTICE_CATS = new Set<NoticeCategory>(['general', 'exam', 'meeting', 'holiday']);
const VALID_ACCOUNT_TYPES = new Set<AccountType>(['income', 'expense', 'donation']);
const DATE_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;

function ensureDateString(val: unknown): string {
  if (typeof val === 'string' && DATE_RE.test(val.trim())) return val.trim();
  return getTodayISO();
}

function ensureNonNegNumber(val: unknown, fallback = 0): number {
  const n = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

function ensureShortString(val: unknown, maxLen: number, fallback = ''): string {
  const s = typeof val === 'string' ? val.trim() : val == null ? fallback : String(val).trim();
  return s.slice(0, maxLen);
}

function normalizeStudent(s: Student): Student {
  const classId: ClassId = VALID_CLASSES.has(s.classId) ? s.classId : 'nurani1';
  return stripUndefined({
    ...s,
    id: ensureShortString(s.id, 80),
    admissionNo: ensureShortString(s.admissionNo, 40, s.id),
    name: ensureShortString(s.name, 140, 'Student'),
    classId,
    roll: ensureNonNegNumber(s.roll, 1),
    guardianName: ensureShortString(s.guardianName, 140, '-'),
    phone: ensureShortString(s.phone, 32, ''),
    monthlyFee: ensureNonNegNumber(s.monthlyFee, 0),
    admissionDate: ensureDateString(s.admissionDate),
    ...(s.address !== undefined ? { address: ensureShortString(s.address, 250) } : {}),
  });
}

function normalizePayment(p: FeePayment): FeePayment {
  const feeType: FeeType = VALID_FEE_TYPES.has(p.feeType) ? p.feeType : 'monthly';
  const method: PaymentMethod = VALID_METHODS.has(p.method) ? p.method : 'cash';
  return stripUndefined({
    ...p,
    id: ensureShortString(p.id, 80),
    receiptNo: ensureShortString(p.receiptNo, 60, p.id),
    studentId: ensureShortString(p.studentId, 80),
    month: ensureShortString(p.month, 12, getTodayISO().slice(0, 7)),
    feeType,
    amount: ensureNonNegNumber(p.amount, 0),
    discount: ensureNonNegNumber(p.discount, 0),
    method,
    date: ensureDateString(p.date),
    collectedBy: ensureShortString(p.collectedBy, 120, 'Admin'),
    ...(p.note !== undefined ? { note: ensureShortString(p.note, 300) } : {}),
  });
}

function normalizeExam(ex: Exam): Exam {
  const classId: ClassId = VALID_CLASSES.has(ex.classId) ? ex.classId : 'nurani1';
  return stripUndefined({
    ...ex,
    id: ensureShortString(ex.id, 80),
    title: ensureShortString(ex.title, 180, 'Exam'),
    classId,
    term: ensureShortString(ex.term, 80, ''),
    date: ensureDateString(ex.date),
    subjects: Array.isArray(ex.subjects) ? ex.subjects.slice(0, 40) : [],
  });
}

function normalizeStaffMember(m: StaffMember): StaffMember {
  return stripUndefined({
    ...m,
    id: ensureShortString(m.id, 80),
    name: ensureShortString(m.name, 140, 'Staff'),
    designation: ensureShortString(m.designation, 120, ''),
    phone: ensureShortString(m.phone, 32, ''),
    monthlySalary: ensureNonNegNumber(m.monthlySalary, 0),
    joiningDate: ensureDateString(m.joiningDate),
    leaveQuota: ensureNonNegNumber(m.leaveQuota, 12),
  });
}

function normalizeSalaryPayment(sp: SalaryPayment): SalaryPayment {
  const method: PaymentMethod = VALID_METHODS.has(sp.method) ? sp.method : 'cash';
  return stripUndefined({
    ...sp,
    id: ensureShortString(sp.id, 80),
    staffId: ensureShortString(sp.staffId, 80),
    month: ensureShortString(sp.month, 12, getTodayISO().slice(0, 7)),
    amount: ensureNonNegNumber(sp.amount, 0),
    method,
    date: ensureDateString(sp.date),
    ...(sp.note !== undefined ? { note: ensureShortString(sp.note, 300) } : {}),
  });
}

function normalizeAccountEntry(entry: AccountEntry): AccountEntry {
  const type: AccountType = VALID_ACCOUNT_TYPES.has(entry.type) ? entry.type : 'income';
  const method: PaymentMethod = VALID_METHODS.has(entry.method) ? entry.method : 'cash';
  return stripUndefined({
    ...entry,
    id: ensureShortString(entry.id, 80),
    type,
    category: ensureShortString(entry.category, 80, 'other'),
    amount: ensureNonNegNumber(entry.amount, 0),
    date: ensureDateString(entry.date),
    method,
    ...(entry.partyName !== undefined ? { partyName: ensureShortString(entry.partyName, 140) } : {}),
    ...(entry.note !== undefined ? { note: ensureShortString(entry.note, 300) } : {}),
  });
}

function normalizeNotice(n: Notice): Notice {
  const category: NoticeCategory = VALID_NOTICE_CATS.has(n.category) ? n.category : 'general';
  return stripUndefined({
    ...n,
    id: ensureShortString(n.id, 80),
    title: ensureShortString(n.title, 200, 'Notice'),
    body: ensureShortString(n.body, 3000, ''),
    date: ensureDateString(n.date),
    category,
    ...(n.priority ? { priority: n.priority } : {}),
  });
}

interface BatchWriteItem {
  ref: ReturnType<typeof doc>;
  data: DocumentData;
  merge?: boolean;
  label?: string;
}

export interface UpsertBatchSummary {
  upserted: number;
  failed: number;
  failedPaths: string[];
  errorKind: SyncErrorKind;
  studentsAttempted: number;
  studentsUpserted: number;
  studentsFailed: number;
}

async function getDocsPreferServer(colRef: CollectionReference<DocumentData>): Promise<QuerySnapshot<DocumentData>> {
  try {
    return await getDocsFromServer(colRef);
  } catch {
    return await getDocs(colRef);
  }
}

async function commitBatchedWrites(items: BatchWriteItem[]): Promise<void> {
  for (let i = 0; i < items.length; i += BATCH_CHUNK_SIZE) {
    const chunk = items.slice(i, i + BATCH_CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const item of chunk) {
      batch.set(item.ref, stripUndefined(item.data), { merge: true });
    }
    await batch.commit();
  }
}

// Resilient upsert: writes chunks with writeBatch(..., { merge: true }) first; if any chunk fails,
// retries every document individually with setDoc(..., { merge: true }) so valid records like
// st-1798478643024 (আসাদুল) always sync to Firestore and every failure is logged clearly.
async function commitResilientUpserts(items: BatchWriteItem[]): Promise<UpsertBatchSummary> {
  let upserted = 0;
  let failed = 0;
  let studentsAttempted = 0;
  let studentsUpserted = 0;
  let studentsFailed = 0;
  const failedPaths: string[] = [];
  let errorKind: SyncErrorKind = null;

  for (const item of items) {
    if ((item.label ?? item.ref.path).startsWith(`${COLLECTIONS.students}/`)) {
      studentsAttempted += 1;
    }
  }

  for (let i = 0; i < items.length; i += BATCH_CHUNK_SIZE) {
    const chunk = items.slice(i, i + BATCH_CHUNK_SIZE);
    try {
      const batch = writeBatch(db);
      for (const item of chunk) {
        batch.set(item.ref, stripUndefined(item.data), { merge: true });
      }
      await batch.commit();
      upserted += chunk.length;
      for (const item of chunk) {
        if ((item.label ?? item.ref.path).startsWith(`${COLLECTIONS.students}/`)) {
          studentsUpserted += 1;
        }
      }
    } catch (batchErr) {
      const kind = classifySyncError(batchErr);
      console.warn('[Firestore Sync] Chunk writeBatch failed, retrying per document with setDoc({ merge: true }):', batchErr);
      if (kind === 'offline') {
        const remainingStudents = items
          .slice(i)
          .filter((it) => (it.label ?? it.ref.path).startsWith(`${COLLECTIONS.students}/`)).length;
        return {
          upserted,
          failed: items.length - i,
          failedPaths,
          errorKind: 'offline',
          studentsAttempted,
          studentsUpserted,
          studentsFailed: remainingStudents,
        };
      }
      for (const item of chunk) {
        const isStudent = (item.label ?? item.ref.path).startsWith(`${COLLECTIONS.students}/`);
        try {
          await setDoc(item.ref, stripUndefined(item.data), { merge: true });
          upserted += 1;
          if (isStudent) studentsUpserted += 1;
        } catch (singleErr) {
          const path = item.label ?? item.ref.path;
          failed += 1;
          if (isStudent) studentsFailed += 1;
          failedPaths.push(path);
          errorKind = classifySyncError(singleErr) ?? errorKind;
          console.error(`[Firestore Sync] Failed to upsert ${path}:`, singleErr);
        }
      }
    }
  }

  console.info(
    `[Firestore Sync] Batch upsert complete — total: ${upserted}/${items.length} ok (${failed} failed), students: ${studentsUpserted}/${studentsAttempted} ok (${studentsFailed} failed)`,
  );
  if (failedPaths.length > 0) {
    console.warn('[Firestore Sync] Failed document paths:', failedPaths);
  }

  return {
    upserted,
    failed,
    failedPaths,
    errorKind,
    studentsAttempted,
    studentsUpserted,
    studentsFailed,
  };
}

async function commitBatchedDeletes(refs: Array<ReturnType<typeof doc>>): Promise<void> {
  for (let i = 0; i < refs.length; i += BATCH_CHUNK_SIZE) {
    const chunk = refs.slice(i, i + BATCH_CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const ref of chunk) {
      batch.delete(ref);
    }
    await batch.commit();
  }
}

function buildWriteItemsFromBackup(data: MadrasahBackupData): BatchWriteItem[] {
  const items: BatchWriteItem[] = [];
  const updatedAt = nowIso();

  for (const s of data.students) {
    if (!s?.id) continue;
    const norm = normalizeStudent(s);
    items.push({ ref: doc(db, COLLECTIONS.students, norm.id), data: norm, merge: true, label: `students/${norm.id}` });
  }
  for (const [date, records] of Object.entries(data.attendance)) {
    if (!DATE_RE.test(date) || !records || typeof records !== 'object') continue;
    items.push({
      ref: doc(db, COLLECTIONS.attendance, date),
      data: { date, records, updatedAt },
      merge: true,
      label: `attendance/${date}`,
    });
  }
  for (const p of data.payments) {
    if (!p?.id) continue;
    const norm = normalizePayment(p);
    items.push({ ref: doc(db, COLLECTIONS.payments, norm.id), data: norm, merge: true, label: `payments/${norm.id}` });
  }
  for (const ex of data.exams) {
    if (!ex?.id) continue;
    const norm = normalizeExam(ex);
    items.push({ ref: doc(db, COLLECTIONS.exams, norm.id), data: norm, merge: true, label: `exams/${norm.id}` });
  }
  for (const [examId, studentMarks] of Object.entries(data.examMarks)) {
    if (!examId || !studentMarks || typeof studentMarks !== 'object') continue;
    items.push({
      ref: doc(db, COLLECTIONS.examMarks, examId),
      data: { examId, studentMarks, updatedAt },
      merge: true,
      label: `examMarks/${examId}`,
    });
  }
  for (const m of data.staff) {
    if (!m?.id) continue;
    const norm = normalizeStaffMember(m);
    items.push({ ref: doc(db, COLLECTIONS.staff, norm.id), data: norm, merge: true, label: `staff/${norm.id}` });
  }
  for (const [date, records] of Object.entries(data.staffAttendance)) {
    if (!DATE_RE.test(date) || !records || typeof records !== 'object') continue;
    items.push({
      ref: doc(db, COLLECTIONS.staffAttendance, date),
      data: { date, records, updatedAt },
      merge: true,
      label: `staffAttendance/${date}`,
    });
  }
  for (const sp of data.salaryPayments) {
    if (!sp?.id) continue;
    const norm = normalizeSalaryPayment(sp);
    items.push({ ref: doc(db, COLLECTIONS.salaryPayments, norm.id), data: norm, merge: true, label: `salaryPayments/${norm.id}` });
  }
  for (const entry of data.accounts) {
    if (!entry?.id) continue;
    const norm = normalizeAccountEntry(entry);
    items.push({ ref: doc(db, COLLECTIONS.accounts, norm.id), data: norm, merge: true, label: `accounts/${norm.id}` });
  }
  for (const n of data.notices) {
    if (!n?.id) continue;
    const norm = normalizeNotice(n);
    items.push({ ref: doc(db, COLLECTIONS.notices, norm.id), data: norm, merge: true, label: `notices/${norm.id}` });
  }

  items.push({
    ref: doc(db, COLLECTIONS.settings, 'profile'),
    data: data.profile,
    merge: true,
    label: 'settings/profile',
  });
  items.push({
    ref: doc(db, COLLECTIONS.settings, 'meta'),
    data: { seeded: true, version: 1, lastUpdatedAt: updatedAt },
    merge: true,
    label: 'settings/meta',
  });

  return items;
}

export interface PullCloudResult {
  mode: 'pulled' | 'seeded' | 'merged' | 'offline';
  data?: MadrasahBackupData;
  authCredentials?: Partial<HashedCredentialsMap>;
  fromCache: boolean;
  errorKind: SyncErrorKind;
  upsertedCount?: number;
  failedCount?: number;
  studentsLocalCount?: number;
  studentsCloudCount?: number;
  studentsUpserted?: number;
}

function mergeArrayById<T extends { id: string }>(
  cloudItems: T[],
  localItems: T[],
  deletedIds: Set<string>,
  normalize: (item: T) => T,
): { merged: T[]; toUpsert: T[] } {
  const map = new Map<string, T>();
  const cloudIds = new Set<string>();
  for (const item of cloudItems) {
    if (!item?.id || deletedIds.has(item.id)) continue;
    cloudIds.add(item.id);
    map.set(item.id, item);
  }
  const toUpsert: T[] = [];
  for (const localItem of localItems) {
    if (!localItem?.id || deletedIds.has(localItem.id)) continue;
    if (!cloudIds.has(localItem.id)) {
      const normalized = normalize(localItem);
      map.set(normalized.id, normalized);
      toUpsert.push(normalized);
    }
  }
  return { merged: Array.from(map.values()), toUpsert };
}

function mergeAttendanceMaps(
  cloudMap: AttendanceMap,
  localMap: AttendanceMap,
): { merged: AttendanceMap; upsertByDate: Array<{ date: string; records: Record<string, AttendanceStatus> }> } {
  const merged: AttendanceMap = { ...cloudMap };
  const upsertByDate: Array<{ date: string; records: Record<string, AttendanceStatus> }> = [];
  for (const [date, localRecords] of Object.entries(localMap)) {
    if (!DATE_RE.test(date) || !localRecords || typeof localRecords !== 'object') continue;
    const cloudDay = cloudMap[date] ?? {};
    const missingEntries: Record<string, AttendanceStatus> = {};
    for (const [personId, status] of Object.entries(localRecords)) {
      if (!(personId in cloudDay)) {
        missingEntries[personId] = status;
      }
    }
    if (Object.keys(missingEntries).length > 0) {
      merged[date] = { ...missingEntries, ...cloudDay };
      upsertByDate.push({ date, records: missingEntries });
    }
  }
  return { merged, upsertByDate };
}

function mergeExamMarksMaps(
  cloudMap: ExamMarksMap,
  localMap: ExamMarksMap,
): { merged: ExamMarksMap; upsertByExam: Array<{ examId: string; studentMarks: Record<string, Record<string, number>> }> } {
  const merged: ExamMarksMap = { ...cloudMap };
  const upsertByExam: Array<{ examId: string; studentMarks: Record<string, Record<string, number>> }> = [];
  for (const [examId, localExam] of Object.entries(localMap)) {
    if (!examId || !localExam || typeof localExam !== 'object') continue;
    const cloudExam = cloudMap[examId] ?? {};
    const missingStudents: Record<string, Record<string, number>> = {};
    for (const [studentId, marks] of Object.entries(localExam)) {
      if (!(studentId in cloudExam)) {
        missingStudents[studentId] = marks;
      }
    }
    if (Object.keys(missingStudents).length > 0) {
      merged[examId] = { ...missingStudents, ...cloudExam };
      upsertByExam.push({ examId, studentMarks: missingStudents });
    }
  }
  return { merged, upsertByExam };
}

export async function pushAllLocalToCloud(
  localData: MadrasahBackupData,
  onError?: ErrorCb,
): Promise<UpsertBatchSummary> {
  if (!navigator.onLine) {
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
  const items = buildWriteItemsFromBackup(localData);
  const studentIds = localData.students.filter((s) => Boolean(s?.id)).map((s) => s.id);
  console.info(`[Firestore Sync] Pushing ALL local records (${items.length} docs, ${studentIds.length} students):`, studentIds);
  const summary = await commitResilientUpserts(items);
  if (summary.upserted > 0 && summary.errorKind !== 'offline') {
    saveLastSyncedAt(nowIso());
  }
  if (summary.errorKind) {
    onError?.(summary.errorKind);
  }
  return summary;
}

export async function syncFromCloud(
  localFallbackData: MadrasahBackupData,
): Promise<PullCloudResult> {
  if (!navigator.onLine) {
    return { mode: 'offline', fromCache: true, errorKind: 'offline' };
  }

  try {
    const metaRef = doc(db, COLLECTIONS.settings, 'meta');
    const [
      metaSnap,
      studentsSnap,
      attendanceSnap,
      paymentsSnap,
      examsSnap,
      examMarksSnap,
      staffSnap,
      staffAttendanceSnap,
      salarySnap,
      accountsSnap,
      noticesSnap,
      profileSnap,
      authSnap,
    ] = await Promise.all([
      getDoc(metaRef),
      getDocsPreferServer(collection(db, COLLECTIONS.students)),
      getDocsPreferServer(collection(db, COLLECTIONS.attendance)),
      getDocsPreferServer(collection(db, COLLECTIONS.payments)),
      getDocsPreferServer(collection(db, COLLECTIONS.exams)),
      getDocsPreferServer(collection(db, COLLECTIONS.examMarks)),
      getDocsPreferServer(collection(db, COLLECTIONS.staff)),
      getDocsPreferServer(collection(db, COLLECTIONS.staffAttendance)),
      getDocsPreferServer(collection(db, COLLECTIONS.salaryPayments)),
      getDocsPreferServer(collection(db, COLLECTIONS.accounts)),
      getDocsPreferServer(collection(db, COLLECTIONS.notices)),
      getDoc(doc(db, COLLECTIONS.settings, 'profile')),
      getDoc(doc(db, COLLECTIONS.settings, 'auth')).catch((err) => {
        console.warn('[Firestore Sync] Unable to read settings/auth (update Firestore rules if needed):', err);
        return null;
      }),
    ]);

    const authCredentials =
      authSnap && authSnap.exists() ? normalizeHashedCredentials(authSnap.data()) ?? undefined : undefined;

    const anyCloudDocs =
      metaSnap.exists() ||
      !studentsSnap.empty ||
      !attendanceSnap.empty ||
      !paymentsSnap.empty ||
      !examsSnap.empty ||
      !examMarksSnap.empty ||
      !staffSnap.empty ||
      !staffAttendanceSnap.empty ||
      !salarySnap.empty ||
      !accountsSnap.empty ||
      !noticesSnap.empty ||
      profileSnap.exists();

    const fromCache =
      metaSnap.metadata.fromCache && studentsSnap.metadata.fromCache;

    if (!anyCloudDocs) {
      if (fromCache) {
        return { mode: 'offline', fromCache: true, errorKind: 'offline' };
      }
      const items = buildWriteItemsFromBackup(localFallbackData);
      const summary = await commitResilientUpserts(items);
      saveLastSyncedAt(nowIso());
      return {
        mode: 'seeded',
        data: localFallbackData,
        authCredentials,
        fromCache: false,
        errorKind: summary.errorKind,
        upsertedCount: summary.upserted,
        failedCount: summary.failed,
        studentsLocalCount: localFallbackData.students.length,
        studentsCloudCount: summary.studentsUpserted,
        studentsUpserted: summary.studentsUpserted,
      };
    }

    const deleted = loadDeletedIds();
    const delSet = (name: string) => new Set(deleted[name] ?? []);

    // Read cloud snapshots
    const cloudStudents = studentsSnap.docs.slice(0, QUERY_LIMIT).map((d) => safeDocData<Student>({ ...d.data(), id: d.id }));
    const cloudAttendance: AttendanceMap = {};
    attendanceSnap.docs.forEach((d) => {
      const val = d.data() as { records?: Record<string, AttendanceStatus> };
      cloudAttendance[d.id] = val.records ?? (d.data() as Record<string, AttendanceStatus>);
    });
    const cloudPayments = paymentsSnap.docs.slice(0, QUERY_LIMIT).map((d) => safeDocData<FeePayment>({ ...d.data(), id: d.id }));
    const cloudExams = examsSnap.docs.slice(0, QUERY_LIMIT).map((d) => safeDocData<Exam>({ ...d.data(), id: d.id }));
    const cloudExamMarks: ExamMarksMap = {};
    examMarksSnap.docs.forEach((d) => {
      const val = d.data() as { studentMarks?: Record<string, Record<string, number>> };
      cloudExamMarks[d.id] = val.studentMarks ?? {};
    });
    const cloudStaff = staffSnap.docs.slice(0, QUERY_LIMIT).map((d) => safeDocData<StaffMember>({ ...d.data(), id: d.id }));
    const cloudStaffAttendance: StaffAttendanceMap = {};
    staffAttendanceSnap.docs.forEach((d) => {
      const val = d.data() as { records?: Record<string, AttendanceStatus> };
      cloudStaffAttendance[d.id] = val.records ?? {};
    });
    const cloudSalary = salarySnap.docs.slice(0, QUERY_LIMIT).map((d) => safeDocData<SalaryPayment>({ ...d.data(), id: d.id }));
    const cloudAccounts = accountsSnap.docs.slice(0, QUERY_LIMIT).map((d) => safeDocData<AccountEntry>({ ...d.data(), id: d.id }));
    const cloudNotices = noticesSnap.docs.slice(0, QUERY_LIMIT).map((d) => safeDocData<Notice>({ ...d.data(), id: d.id }));

    // Non-destructive MERGE: keep every local record missing from Firestore and queue batch upsert!
    const mStudents = mergeArrayById(cloudStudents, localFallbackData.students, delSet(COLLECTIONS.students), normalizeStudent);
    const mAttendance = mergeAttendanceMaps(cloudAttendance, localFallbackData.attendance);
    const mPayments = mergeArrayById(cloudPayments, localFallbackData.payments, delSet(COLLECTIONS.payments), normalizePayment);
    const mExams = mergeArrayById(cloudExams, localFallbackData.exams, delSet(COLLECTIONS.exams), normalizeExam);
    const mExamMarks = mergeExamMarksMaps(cloudExamMarks, localFallbackData.examMarks);
    const mStaff = mergeArrayById(cloudStaff, localFallbackData.staff, delSet(COLLECTIONS.staff), normalizeStaffMember);
    const mStaffAttendance = mergeAttendanceMaps(cloudStaffAttendance, localFallbackData.staffAttendance);
    const mSalary = mergeArrayById(cloudSalary, localFallbackData.salaryPayments, delSet(COLLECTIONS.salaryPayments), normalizeSalaryPayment);
    const mAccounts = mergeArrayById(cloudAccounts, localFallbackData.accounts, delSet(COLLECTIONS.accounts), normalizeAccountEntry);
    const mNotices = mergeArrayById(cloudNotices, localFallbackData.notices, delSet(COLLECTIONS.notices), normalizeNotice);

    mPayments.merged.sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : b.id.localeCompare(a.id)));
    mSalary.merged.sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0));
    mAccounts.merged.sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0));
    mNotices.merged.sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0));

    const profile: MadrasahProfile = profileSnap.exists()
      ? { ...INITIAL_PROFILE, ...(profileSnap.data() as Partial<MadrasahProfile>) }
      : localFallbackData.profile;

    // Collect every local-only record missing from Firestore and batch-upsert them now
    const updatedAt = nowIso();
    const upsertItems: BatchWriteItem[] = [];
    for (const s of mStudents.toUpsert) {
      upsertItems.push({ ref: doc(db, COLLECTIONS.students, s.id), data: s, merge: true, label: `students/${s.id}` });
    }
    for (const d of mAttendance.upsertByDate) {
      upsertItems.push({ ref: doc(db, COLLECTIONS.attendance, d.date), data: { date: d.date, records: d.records, updatedAt }, merge: true, label: `attendance/${d.date}` });
    }
    for (const p of mPayments.toUpsert) {
      upsertItems.push({ ref: doc(db, COLLECTIONS.payments, p.id), data: p, merge: true, label: `payments/${p.id}` });
    }
    for (const ex of mExams.toUpsert) {
      upsertItems.push({ ref: doc(db, COLLECTIONS.exams, ex.id), data: ex, merge: true, label: `exams/${ex.id}` });
    }
    for (const em of mExamMarks.upsertByExam) {
      upsertItems.push({ ref: doc(db, COLLECTIONS.examMarks, em.examId), data: { examId: em.examId, studentMarks: em.studentMarks, updatedAt }, merge: true, label: `examMarks/${em.examId}` });
    }
    for (const stf of mStaff.toUpsert) {
      upsertItems.push({ ref: doc(db, COLLECTIONS.staff, stf.id), data: stf, merge: true, label: `staff/${stf.id}` });
    }
    for (const d of mStaffAttendance.upsertByDate) {
      upsertItems.push({ ref: doc(db, COLLECTIONS.staffAttendance, d.date), data: { date: d.date, records: d.records, updatedAt }, merge: true, label: `staffAttendance/${d.date}` });
    }
    for (const sp of mSalary.toUpsert) {
      upsertItems.push({ ref: doc(db, COLLECTIONS.salaryPayments, sp.id), data: sp, merge: true, label: `salaryPayments/${sp.id}` });
    }
    for (const acc of mAccounts.toUpsert) {
      upsertItems.push({ ref: doc(db, COLLECTIONS.accounts, acc.id), data: acc, merge: true, label: `accounts/${acc.id}` });
    }
    for (const n of mNotices.toUpsert) {
      upsertItems.push({ ref: doc(db, COLLECTIONS.notices, n.id), data: n, merge: true, label: `notices/${n.id}` });
    }
    if (!profileSnap.exists()) {
      upsertItems.push({ ref: doc(db, COLLECTIONS.settings, 'profile'), data: profile, merge: true, label: 'settings/profile' });
    }
    if (upsertItems.length > 0 || !metaSnap.exists()) {
      upsertItems.push({
        ref: doc(db, COLLECTIONS.settings, 'meta'),
        data: { seeded: true, version: 1, lastUpdatedAt: updatedAt },
        merge: true,
        label: 'settings/meta',
      });
    }

    let summary: UpsertBatchSummary = {
      upserted: 0,
      failed: 0,
      failedPaths: [],
      errorKind: null,
      studentsAttempted: 0,
      studentsUpserted: 0,
      studentsFailed: 0,
    };
    if (upsertItems.length > 0 && !studentsSnap.metadata.fromCache) {
      summary = await commitResilientUpserts(upsertItems);
    }

    const totalCloudStudentsAfter = cloudStudents.length + summary.studentsUpserted;
    console.info(
      `[Firestore Sync] Students synced — local: ${localFallbackData.students.length}, cloudBefore: ${cloudStudents.length}, upsertedNow: ${summary.studentsUpserted}, cloudTotal: ${totalCloudStudentsAfter}, mergedTotal: ${mStudents.merged.length}`,
      mStudents.merged.map((s) => s.id),
    );

    if (!fromCache) {
      saveLastSyncedAt(nowIso());
    }

    return {
      mode: upsertItems.length > 0 ? 'merged' : 'pulled',
      data: {
        students: mStudents.merged,
        attendance: mAttendance.merged,
        payments: mPayments.merged,
        notices: mNotices.merged,
        profile,
        exams: mExams.merged,
        examMarks: mExamMarks.merged,
        accounts: mAccounts.merged,
        staff: mStaff.merged,
        staffAttendance: mStaffAttendance.merged,
        salaryPayments: mSalary.merged,
      },
      authCredentials,
      fromCache,
      errorKind: summary.errorKind,
      upsertedCount: summary.upserted,
      failedCount: summary.failed,
      studentsLocalCount: localFallbackData.students.length,
      studentsCloudCount: totalCloudStudentsAfter,
      studentsUpserted: summary.studentsUpserted,
    };
  } catch (error) {
    const kind = classifySyncError(error);
    return { mode: 'offline', fromCache: true, errorKind: kind };
  }
}

export interface LiveSyncCallbacks {
  onStudents: (items: Student[]) => void;
  onAttendance: (map: AttendanceMap) => void;
  onPayments: (items: FeePayment[]) => void;
  onExams: (items: Exam[]) => void;
  onExamMarks: (map: ExamMarksMap) => void;
  onStaff: (items: StaffMember[]) => void;
  onStaffAttendance: (map: StaffAttendanceMap) => void;
  onSalaryPayments: (items: SalaryPayment[]) => void;
  onAccounts: (items: AccountEntry[]) => void;
  onNotices: (items: Notice[]) => void;
  onProfile: (profile: MadrasahProfile) => void;
  onAuthCredentials?: (creds: Partial<HashedCredentialsMap>) => void;
  onMetaChange: (meta: { hasPendingWrites: boolean; fromCache: boolean }) => void;
  onError: (kind: SyncErrorKind) => void;
}

export function subscribeToCloudData(
  callbacks: LiveSyncCallbacks,
): () => void {
  const unsubs: Unsubscribe[] = [];
  const pendingByKey = new Map<string, boolean>();
  const cacheByKey = new Map<string, boolean>();

  const emitMeta = (key: string, hasPendingWrites: boolean, fromCache: boolean) => {
    pendingByKey.set(key, hasPendingWrites);
    cacheByKey.set(key, fromCache);
    const anyPending = Array.from(pendingByKey.values()).some(Boolean);
    const allCache = cacheByKey.size > 0 && Array.from(cacheByKey.values()).every(Boolean);
    if (!anyPending && !allCache) {
      saveLastSyncedAt(nowIso());
    }
    callbacks.onMetaChange({ hasPendingWrites: anyPending, fromCache: allCache });
  };

  const handleErr = (error: unknown) => {
    callbacks.onError(classifySyncError(error));
  };

  const opts = { includeMetadataChanges: true };

  unsubs.push(
    onSnapshot(
      collection(db, COLLECTIONS.students),
      opts,
      (snap) => {
        emitMeta('students', snap.metadata.hasPendingWrites, snap.metadata.fromCache);
        if (snap.metadata.fromCache) return;
        const list = snap.docs.slice(0, QUERY_LIMIT).map((d) => safeDocData<Student>({ ...d.data(), id: d.id }));
        callbacks.onStudents(list);
      },
      handleErr,
    ),
  );

  unsubs.push(
    onSnapshot(
      collection(db, COLLECTIONS.attendance),
      opts,
      (snap) => {
        emitMeta('attendance', snap.metadata.hasPendingWrites, snap.metadata.fromCache);
        if (snap.metadata.fromCache) return;
        const map: AttendanceMap = {};
        snap.docs.forEach((d) => {
          const val = d.data() as { records?: Record<string, AttendanceStatus> };
          map[d.id] = val.records ?? (d.data() as Record<string, AttendanceStatus>);
        });
        callbacks.onAttendance(map);
      },
      handleErr,
    ),
  );

  unsubs.push(
    onSnapshot(
      collection(db, COLLECTIONS.payments),
      opts,
      (snap) => {
        emitMeta('payments', snap.metadata.hasPendingWrites, snap.metadata.fromCache);
        if (snap.metadata.fromCache) return;
        const list = snap.docs.slice(0, QUERY_LIMIT).map((d) => safeDocData<FeePayment>({ ...d.data(), id: d.id }));
        list.sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : b.id.localeCompare(a.id)));
        callbacks.onPayments(list);
      },
      handleErr,
    ),
  );

  unsubs.push(
    onSnapshot(
      collection(db, COLLECTIONS.exams),
      opts,
      (snap) => {
        emitMeta('exams', snap.metadata.hasPendingWrites, snap.metadata.fromCache);
        if (snap.metadata.fromCache) return;
        const list = snap.docs.slice(0, QUERY_LIMIT).map((d) => safeDocData<Exam>({ ...d.data(), id: d.id }));
        callbacks.onExams(list);
      },
      handleErr,
    ),
  );

  unsubs.push(
    onSnapshot(
      collection(db, COLLECTIONS.examMarks),
      opts,
      (snap) => {
        emitMeta('examMarks', snap.metadata.hasPendingWrites, snap.metadata.fromCache);
        if (snap.metadata.fromCache) return;
        const map: ExamMarksMap = {};
        snap.docs.forEach((d) => {
          const val = d.data() as { studentMarks?: Record<string, Record<string, number>> };
          map[d.id] = val.studentMarks ?? {};
        });
        callbacks.onExamMarks(map);
      },
      handleErr,
    ),
  );

  unsubs.push(
    onSnapshot(
      collection(db, COLLECTIONS.staff),
      opts,
      (snap) => {
        emitMeta('staff', snap.metadata.hasPendingWrites, snap.metadata.fromCache);
        if (snap.metadata.fromCache) return;
        const list = snap.docs.slice(0, QUERY_LIMIT).map((d) => safeDocData<StaffMember>({ ...d.data(), id: d.id }));
        callbacks.onStaff(list);
      },
      handleErr,
    ),
  );

  unsubs.push(
    onSnapshot(
      collection(db, COLLECTIONS.staffAttendance),
      opts,
      (snap) => {
        emitMeta('staffAttendance', snap.metadata.hasPendingWrites, snap.metadata.fromCache);
        if (snap.metadata.fromCache) return;
        const map: StaffAttendanceMap = {};
        snap.docs.forEach((d) => {
          const val = d.data() as { records?: Record<string, AttendanceStatus> };
          map[d.id] = val.records ?? {};
        });
        callbacks.onStaffAttendance(map);
      },
      handleErr,
    ),
  );

  unsubs.push(
    onSnapshot(
      collection(db, COLLECTIONS.salaryPayments),
      opts,
      (snap) => {
        emitMeta('salaryPayments', snap.metadata.hasPendingWrites, snap.metadata.fromCache);
        if (snap.metadata.fromCache) return;
        const list = snap.docs.slice(0, QUERY_LIMIT).map((d) => safeDocData<SalaryPayment>({ ...d.data(), id: d.id }));
        list.sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0));
        callbacks.onSalaryPayments(list);
      },
      handleErr,
    ),
  );

  unsubs.push(
    onSnapshot(
      collection(db, COLLECTIONS.accounts),
      opts,
      (snap) => {
        emitMeta('accounts', snap.metadata.hasPendingWrites, snap.metadata.fromCache);
        if (snap.metadata.fromCache) return;
        const list = snap.docs.slice(0, QUERY_LIMIT).map((d) => safeDocData<AccountEntry>({ ...d.data(), id: d.id }));
        list.sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0));
        callbacks.onAccounts(list);
      },
      handleErr,
    ),
  );

  unsubs.push(
    onSnapshot(
      collection(db, COLLECTIONS.notices),
      opts,
      (snap) => {
        emitMeta('notices', snap.metadata.hasPendingWrites, snap.metadata.fromCache);
        if (snap.metadata.fromCache) return;
        const list = snap.docs.slice(0, QUERY_LIMIT).map((d) => safeDocData<Notice>({ ...d.data(), id: d.id }));
        list.sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0));
        callbacks.onNotices(list);
      },
      handleErr,
    ),
  );

  unsubs.push(
    onSnapshot(
      doc(db, COLLECTIONS.settings, 'profile'),
      opts,
      (snap) => {
        emitMeta('profile', snap.metadata.hasPendingWrites, snap.metadata.fromCache);
        if (snap.metadata.fromCache || !snap.exists()) return;
        callbacks.onProfile({ ...INITIAL_PROFILE, ...(snap.data() as Partial<MadrasahProfile>) });
      },
      handleErr,
    ),
  );

  // Real-time listener for salted PBKDF2-SHA256 hashed credentials (never plaintext passwords).
  // Errors here are logged softly so older Firestore rules without settings/auth don't break data sync.
  unsubs.push(
    onSnapshot(
      doc(db, COLLECTIONS.settings, 'auth'),
      opts,
      (snap) => {
        if (snap.metadata.fromCache || !snap.exists()) return;
        const normalized = normalizeHashedCredentials(snap.data());
        if (normalized) {
          callbacks.onAuthCredentials?.(normalized);
        }
      },
      (err) => {
        console.warn('[Firestore Sync] settings/auth listener paused (update Firestore rules if needed):', err);
      },
    ),
  );

  return () => {
    for (const unsub of unsubs) {
      try {
        unsub();
      } catch {
        // Ignore cleanup errors
      }
    }
  };
}

// Complete atomic CRUD helpers for all 11 Madrasah Firestore collections.
// Every mutation bundles the record write/delete with `settings/meta` inside a single
// writeBatch so offline writes queue atomically in IndexedDB and sync cleanly on reconnect.
type ErrorCb = (kind: SyncErrorKind) => void;
type SuccessCb = () => void;

export interface CloudWriteCallbacks {
  onError?: ErrorCb;
  onSuccess?: SuccessCb;
}

function resolveCallbacks(cb?: ErrorCb | CloudWriteCallbacks): CloudWriteCallbacks {
  if (!cb) return {};
  if (typeof cb === 'function') return { onError: cb };
  return cb;
}

async function runAtomicBatch(
  build: (batch: ReturnType<typeof writeBatch>) => void,
  cb?: ErrorCb | CloudWriteCallbacks,
): Promise<boolean> {
  const { onError, onSuccess } = resolveCallbacks(cb);
  try {
    const batch = writeBatch(db);
    build(batch);
    appendMeta(batch);
    await batch.commit();
    if (navigator.onLine) {
      saveLastSyncedAt(nowIso());
      onSuccess?.();
    }
    return true;
  } catch (err) {
    onError?.(classifySyncError(err));
    return false;
  }
}

// 1. Students CRUD
export function cloudSaveStudent(student: Student, cb?: ErrorCb | CloudWriteCallbacks): Promise<boolean> {
  const normalized = normalizeStudent(student);
  return runAtomicBatch((batch) => {
    batch.set(doc(db, COLLECTIONS.students, normalized.id), normalized, { merge: true });
  }, cb);
}

export function cloudUpdateStudent(
  id: string,
  patch: Partial<Student>,
  cb?: ErrorCb | CloudWriteCallbacks,
): Promise<boolean> {
  return runAtomicBatch((batch) => {
    batch.set(doc(db, COLLECTIONS.students, id), stripUndefined({ ...patch, id }), { merge: true });
  }, cb);
}

export function cloudDeleteStudent(id: string, cb?: ErrorCb | CloudWriteCallbacks): Promise<boolean> {
  return runAtomicBatch((batch) => {
    batch.delete(doc(db, COLLECTIONS.students, id));
  }, cb);
}

// 2. Daily Student Attendance CRUD (merge-safe across concurrent offline devices)
export function cloudSaveDayAttendance(
  date: string,
  records: Record<string, AttendanceStatus>,
  cb?: ErrorCb | CloudWriteCallbacks,
): Promise<boolean> {
  return runAtomicBatch((batch) => {
    batch.set(
      doc(db, COLLECTIONS.attendance, date),
      stripUndefined({
        date,
        records,
        updatedAt: nowIso(),
      }),
      { merge: true },
    );
  }, cb);
}

export function cloudDeleteDayAttendance(date: string, cb?: ErrorCb | CloudWriteCallbacks): Promise<boolean> {
  return runAtomicBatch((batch) => {
    batch.delete(doc(db, COLLECTIONS.attendance, date));
  }, cb);
}

// 3. Fee Payments & Receipts CRUD
export function cloudSavePayment(payment: FeePayment, cb?: ErrorCb | CloudWriteCallbacks): Promise<boolean> {
  return runAtomicBatch((batch) => {
    batch.set(doc(db, COLLECTIONS.payments, payment.id), stripUndefined(payment));
  }, cb);
}

export function cloudUpdatePayment(
  id: string,
  patch: Partial<FeePayment>,
  cb?: ErrorCb | CloudWriteCallbacks,
): Promise<boolean> {
  return runAtomicBatch((batch) => {
    batch.set(doc(db, COLLECTIONS.payments, id), stripUndefined({ ...patch, id }), { merge: true });
  }, cb);
}

export function cloudDeletePayment(id: string, cb?: ErrorCb | CloudWriteCallbacks): Promise<boolean> {
  return runAtomicBatch((batch) => {
    batch.delete(doc(db, COLLECTIONS.payments, id));
  }, cb);
}

// 4. Notices CRUD
export function cloudSaveNotice(notice: Notice, cb?: ErrorCb | CloudWriteCallbacks): Promise<boolean> {
  return runAtomicBatch((batch) => {
    batch.set(doc(db, COLLECTIONS.notices, notice.id), stripUndefined(notice));
  }, cb);
}

export function cloudUpdateNotice(
  id: string,
  patch: Partial<Notice>,
  cb?: ErrorCb | CloudWriteCallbacks,
): Promise<boolean> {
  return runAtomicBatch((batch) => {
    batch.set(doc(db, COLLECTIONS.notices, id), stripUndefined({ ...patch, id }), { merge: true });
  }, cb);
}

export function cloudDeleteNotice(id: string, cb?: ErrorCb | CloudWriteCallbacks): Promise<boolean> {
  return runAtomicBatch((batch) => {
    batch.delete(doc(db, COLLECTIONS.notices, id));
  }, cb);
}

// 5. Madrasah Profile / Settings CRUD
export function cloudSaveProfile(profile: MadrasahProfile, cb?: ErrorCb | CloudWriteCallbacks): Promise<boolean> {
  return runAtomicBatch((batch) => {
    batch.set(doc(db, COLLECTIONS.settings, 'profile'), stripUndefined(profile), { merge: true });
  }, cb);
}

// 5b. Cross-device Hashed Auth Credentials (PBKDF2-SHA256 salted hashes only — NEVER plaintext passwords)
export async function cloudSaveAuthCredentials(
  creds: HashedCredentialsMap,
): Promise<{ ok: boolean; errorKind: SyncErrorKind }> {
  if (!navigator.onLine) {
    return { ok: false, errorKind: 'offline' };
  }
  const payload = {
    admin: {
      username: creds.admin.username,
      salt: creds.admin.salt,
      hash: creds.admin.hash,
      iterations: creds.admin.iterations,
      updatedAt: creds.admin.updatedAt,
    },
    accountant: {
      username: creds.accountant.username,
      salt: creds.accountant.salt,
      hash: creds.accountant.hash,
      iterations: creds.accountant.iterations,
      updatedAt: creds.accountant.updatedAt,
    },
    teacher: {
      username: creds.teacher.username,
      salt: creds.teacher.salt,
      hash: creds.teacher.hash,
      iterations: creds.teacher.iterations,
      updatedAt: creds.teacher.updatedAt,
    },
    updatedAt: nowIso().slice(0, 40),
  };
  try {
    await setDoc(doc(db, COLLECTIONS.settings, 'auth'), payload);
    saveLastSyncedAt(nowIso());
    return { ok: true, errorKind: null };
  } catch (err) {
    const errorKind = classifySyncError(err);
    console.warn('[Firestore Sync] Failed to save settings/auth:', err);
    return { ok: false, errorKind };
  }
}

// 6. Exams CRUD (deleting an exam atomically removes its marks document too)
export function cloudSaveExam(exam: Exam, cb?: ErrorCb | CloudWriteCallbacks): Promise<boolean> {
  return runAtomicBatch((batch) => {
    batch.set(doc(db, COLLECTIONS.exams, exam.id), stripUndefined(exam));
  }, cb);
}

export function cloudUpdateExam(
  id: string,
  patch: Partial<Exam>,
  cb?: ErrorCb | CloudWriteCallbacks,
): Promise<boolean> {
  return runAtomicBatch((batch) => {
    batch.set(doc(db, COLLECTIONS.exams, id), stripUndefined({ ...patch, id }), { merge: true });
  }, cb);
}

export function cloudDeleteExam(id: string, cb?: ErrorCb | CloudWriteCallbacks): Promise<boolean> {
  return runAtomicBatch((batch) => {
    batch.delete(doc(db, COLLECTIONS.exams, id));
    batch.delete(doc(db, COLLECTIONS.examMarks, id));
  }, cb);
}

// 7. Exam Marks CRUD (merge-safe per studentId so teachers can enter marks concurrently)
export function cloudSaveExamMarks(
  examId: string,
  studentMarks: Record<string, Record<string, number>>,
  cb?: ErrorCb | CloudWriteCallbacks,
): Promise<boolean> {
  return runAtomicBatch((batch) => {
    batch.set(
      doc(db, COLLECTIONS.examMarks, examId),
      stripUndefined({
        examId,
        studentMarks,
        updatedAt: nowIso(),
      }),
      { merge: true },
    );
  }, cb);
}

export function cloudDeleteExamMarks(examId: string, cb?: ErrorCb | CloudWriteCallbacks): Promise<boolean> {
  return runAtomicBatch((batch) => {
    batch.delete(doc(db, COLLECTIONS.examMarks, examId));
  }, cb);
}

// 8. Accounts (Income / Expense / Donation) CRUD
export function cloudSaveAccountEntry(entry: AccountEntry, cb?: ErrorCb | CloudWriteCallbacks): Promise<boolean> {
  return runAtomicBatch((batch) => {
    batch.set(doc(db, COLLECTIONS.accounts, entry.id), stripUndefined(entry));
  }, cb);
}

export function cloudUpdateAccountEntry(
  id: string,
  patch: Partial<AccountEntry>,
  cb?: ErrorCb | CloudWriteCallbacks,
): Promise<boolean> {
  return runAtomicBatch((batch) => {
    batch.set(doc(db, COLLECTIONS.accounts, id), stripUndefined({ ...patch, id }), { merge: true });
  }, cb);
}

export function cloudDeleteAccountEntry(id: string, cb?: ErrorCb | CloudWriteCallbacks): Promise<boolean> {
  return runAtomicBatch((batch) => {
    batch.delete(doc(db, COLLECTIONS.accounts, id));
  }, cb);
}

// 9. Teachers & Staff CRUD
export function cloudSaveStaffMember(member: StaffMember, cb?: ErrorCb | CloudWriteCallbacks): Promise<boolean> {
  return runAtomicBatch((batch) => {
    batch.set(doc(db, COLLECTIONS.staff, member.id), stripUndefined(member));
  }, cb);
}

export function cloudUpdateStaffMember(
  id: string,
  patch: Partial<StaffMember>,
  cb?: ErrorCb | CloudWriteCallbacks,
): Promise<boolean> {
  return runAtomicBatch((batch) => {
    batch.set(doc(db, COLLECTIONS.staff, id), stripUndefined({ ...patch, id }), { merge: true });
  }, cb);
}

export function cloudDeleteStaffMember(id: string, cb?: ErrorCb | CloudWriteCallbacks): Promise<boolean> {
  return runAtomicBatch((batch) => {
    batch.delete(doc(db, COLLECTIONS.staff, id));
  }, cb);
}

// 10. Staff Daily Attendance CRUD (merge-safe across concurrent offline devices)
export function cloudSaveStaffDayAttendance(
  date: string,
  records: Record<string, AttendanceStatus>,
  cb?: ErrorCb | CloudWriteCallbacks,
): Promise<boolean> {
  return runAtomicBatch((batch) => {
    batch.set(
      doc(db, COLLECTIONS.staffAttendance, date),
      stripUndefined({
        date,
        records,
        updatedAt: nowIso(),
      }),
      { merge: true },
    );
  }, cb);
}

export function cloudDeleteStaffDayAttendance(date: string, cb?: ErrorCb | CloudWriteCallbacks): Promise<boolean> {
  return runAtomicBatch((batch) => {
    batch.delete(doc(db, COLLECTIONS.staffAttendance, date));
  }, cb);
}

// 11. Salary Payments CRUD
export function cloudSaveSalaryPayment(payment: SalaryPayment, cb?: ErrorCb | CloudWriteCallbacks): Promise<boolean> {
  return runAtomicBatch((batch) => {
    batch.set(doc(db, COLLECTIONS.salaryPayments, payment.id), stripUndefined(payment));
  }, cb);
}

export function cloudUpdateSalaryPayment(
  id: string,
  patch: Partial<SalaryPayment>,
  cb?: ErrorCb | CloudWriteCallbacks,
): Promise<boolean> {
  return runAtomicBatch((batch) => {
    batch.set(doc(db, COLLECTIONS.salaryPayments, id), stripUndefined({ ...patch, id }), { merge: true });
  }, cb);
}

export function cloudDeleteSalaryPayment(id: string, cb?: ErrorCb | CloudWriteCallbacks): Promise<boolean> {
  return runAtomicBatch((batch) => {
    batch.delete(doc(db, COLLECTIONS.salaryPayments, id));
  }, cb);
}

// Unified CRUD registry across every Madrasah module
export const firestoreCRUD = {
  students: {
    create: cloudSaveStudent,
    update: cloudUpdateStudent,
    remove: cloudDeleteStudent,
  },
  attendance: {
    saveDay: cloudSaveDayAttendance,
    removeDay: cloudDeleteDayAttendance,
  },
  payments: {
    create: cloudSavePayment,
    update: cloudUpdatePayment,
    remove: cloudDeletePayment,
  },
  notices: {
    create: cloudSaveNotice,
    update: cloudUpdateNotice,
    remove: cloudDeleteNotice,
  },
  settings: {
    saveProfile: cloudSaveProfile,
  },
  exams: {
    create: cloudSaveExam,
    update: cloudUpdateExam,
    remove: cloudDeleteExam,
  },
  examMarks: {
    save: cloudSaveExamMarks,
    remove: cloudDeleteExamMarks,
  },
  accounts: {
    create: cloudSaveAccountEntry,
    update: cloudUpdateAccountEntry,
    remove: cloudDeleteAccountEntry,
  },
  staff: {
    create: cloudSaveStaffMember,
    update: cloudUpdateStaffMember,
    remove: cloudDeleteStaffMember,
  },
  staffAttendance: {
    saveDay: cloudSaveStaffDayAttendance,
    removeDay: cloudDeleteStaffDayAttendance,
  },
  salaryPayments: {
    create: cloudSaveSalaryPayment,
    update: cloudUpdateSalaryPayment,
    remove: cloudDeleteSalaryPayment,
  },
} as const;

export async function cloudReplaceAllData(
  data: MadrasahBackupData,
  onError?: ErrorCb,
): Promise<boolean> {
  try {
    // Delete stale documents from each collection before writing backup/reset dataset
    const collectionsToClear: Array<{ name: string; keepIds: Set<string> }> = [
      { name: COLLECTIONS.students, keepIds: new Set(data.students.map((s) => s.id)) },
      { name: COLLECTIONS.attendance, keepIds: new Set(Object.keys(data.attendance)) },
      { name: COLLECTIONS.payments, keepIds: new Set(data.payments.map((p) => p.id)) },
      { name: COLLECTIONS.exams, keepIds: new Set(data.exams.map((e) => e.id)) },
      { name: COLLECTIONS.examMarks, keepIds: new Set(Object.keys(data.examMarks)) },
      { name: COLLECTIONS.staff, keepIds: new Set(data.staff.map((m) => m.id)) },
      { name: COLLECTIONS.staffAttendance, keepIds: new Set(Object.keys(data.staffAttendance)) },
      { name: COLLECTIONS.salaryPayments, keepIds: new Set(data.salaryPayments.map((p) => p.id)) },
      { name: COLLECTIONS.accounts, keepIds: new Set(data.accounts.map((a) => a.id)) },
      { name: COLLECTIONS.notices, keepIds: new Set(data.notices.map((n) => n.id)) },
    ];

    const deleteRefs: Array<ReturnType<typeof doc>> = [];
    for (const col of collectionsToClear) {
      const snap = await getDocs(collection(db, col.name));
      snap.docs.forEach((d) => {
        if (!col.keepIds.has(d.id)) {
          deleteRefs.push(d.ref);
        }
      });
    }

    if (deleteRefs.length > 0) {
      await commitBatchedDeletes(deleteRefs);
    }

    const writeItems = buildWriteItemsFromBackup(data);
    await commitBatchedWrites(writeItems);
    saveLastSyncedAt(nowIso());
    return true;
  } catch (err) {
    onError?.(classifySyncError(err));
    return false;
  }
}
