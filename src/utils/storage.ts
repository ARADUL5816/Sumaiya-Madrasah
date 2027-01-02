import type {
  AccountEntry,
  AttendanceAuditLog,
  AttendanceMap,
  AuthSession,
  Exam,
  ExamMarksMap,
  FeePayment,
  HashedCredentialsMap,
  Language,
  MadrasahProfile,
  Notice,
  QrAttendanceRecord,
  QrShiftConfig,
  RoleCredentialsMap,
  SalaryPayment,
  StaffAttendanceMap,
  StaffMember,
  Student,
  StudentQrToken,
  UserRole,
} from '../types';
import {
  createInitialAccounts,
  createInitialAttendance,
  createInitialExamMarks,
  createInitialExams,
  createInitialNotices,
  createInitialPayments,
  createInitialSalaryPayments,
  createInitialStaff,
  createInitialStaffAttendance,
  createInitialStudents,
  INITIAL_PROFILE,
} from '../data/seed';
import { normalizeHashedCredentials } from './passwordHash';
import { DEFAULT_QR_SHIFT_CONFIG } from './qrAttendance';

export const STORAGE_KEYS = {
  lang: 'sumaiya_lang_v1',
  session: 'sumaiya_session_v1',
  students: 'sumaiya_students_v1',
  attendance: 'sumaiya_attendance_v1',
  payments: 'sumaiya_payments_v1',
  notices: 'sumaiya_notices_v1',
  profile: 'sumaiya_profile_v1',
  exams: 'sumaiya_exams_v1',
  examMarks: 'sumaiya_exam_marks_v1',
  accounts: 'sumaiya_accounts_v1',
  staff: 'sumaiya_staff_v1',
  staffAttendance: 'sumaiya_staff_attendance_v1',
  salaryPayments: 'sumaiya_salary_payments_v1',
  authCreds: 'sumaiya_auth_creds_v1',
  authCredsHashed: 'sumaiya_auth_creds_hashed_v1',
  qrTokens: 'sumaiya_qr_tokens_v1',
  qrRecords: 'sumaiya_qr_records_v1',
  qrAuditLogs: 'sumaiya_qr_audit_logs_v1',
  qrShiftConfig: 'sumaiya_qr_shift_config_v1',
};

export const DEFAULT_CREDENTIALS: RoleCredentialsMap = {
  admin: { username: 'admin', password: '1234' },
  accountant: { username: 'accountant', password: '2222' },
  teacher: { username: 'teacher', password: '3333' },
};

export function loadCredentials(): RoleCredentialsMap {
  const saved = readJSON<Partial<RoleCredentialsMap> | null>(STORAGE_KEYS.authCreds, null);
  return {
    admin: {
      username: saved?.admin?.username?.trim() || DEFAULT_CREDENTIALS.admin.username,
      password:
        typeof saved?.admin?.password === 'string'
          ? saved.admin.password
          : DEFAULT_CREDENTIALS.admin.password,
    },
    accountant: {
      username: saved?.accountant?.username?.trim() || DEFAULT_CREDENTIALS.accountant.username,
      password:
        typeof saved?.accountant?.password === 'string'
          ? saved.accountant.password
          : DEFAULT_CREDENTIALS.accountant.password,
    },
    teacher: {
      username: saved?.teacher?.username?.trim() || DEFAULT_CREDENTIALS.teacher.username,
      password:
        typeof saved?.teacher?.password === 'string'
          ? saved.teacher.password
          : DEFAULT_CREDENTIALS.teacher.password,
    },
  };
}

export function saveCredentials(creds: RoleCredentialsMap): void {
  writeJSON(STORAGE_KEYS.authCreds, creds);
}

export function loadHashedCredentials(): Partial<HashedCredentialsMap> {
  const raw = readJSON<unknown>(STORAGE_KEYS.authCredsHashed, null);
  return normalizeHashedCredentials(raw) ?? {};
}

export function saveHashedCredentials(creds: Partial<HashedCredentialsMap>): void {
  const normalized = normalizeHashedCredentials(creds);
  if (!normalized) return;
  writeJSON(STORAGE_KEYS.authCredsHashed, normalized);
}

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJSON<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage quota or private mode failure — ignore safely
  }
}

export function loadLanguage(): Language {
  const saved = localStorage.getItem(STORAGE_KEYS.lang);
  if (saved === 'bn' || saved === 'ar' || saved === 'en') return saved;
  return 'bn';
}

export function saveLanguage(lang: Language): void {
  try {
    localStorage.setItem(STORAGE_KEYS.lang, lang);
  } catch {
    // Ignore storage error
  }
}

export function loadSession(): AuthSession | null {
  const raw = readJSON<{ username?: string; role?: string; loggedInAt?: string } | null>(
    STORAGE_KEYS.session,
    null,
  );
  if (!raw || !raw.username) return null;
  const normalizedRole: UserRole =
    raw.role === 'accountant' || raw.role === 'teacher' || raw.role === 'admin'
      ? raw.role
      : 'admin';
  return {
    username: raw.username,
    role: normalizedRole,
    loggedInAt: raw.loggedInAt || new Date().toISOString(),
  };
}

export function saveSession(session: AuthSession | null): void {
  if (!session) {
    try {
      localStorage.removeItem(STORAGE_KEYS.session);
    } catch {
      // Ignore
    }
    return;
  }
  writeJSON(STORAGE_KEYS.session, session);
}

export function loadStudents(): Student[] {
  const existing = readJSON<Student[] | null>(STORAGE_KEYS.students, null);
  if (existing && Array.isArray(existing)) return existing;
  const seeded = createInitialStudents();
  writeJSON(STORAGE_KEYS.students, seeded);
  return seeded;
}

export function saveStudents(students: Student[]): void {
  writeJSON(STORAGE_KEYS.students, students);
}

export function loadAttendance(): AttendanceMap {
  const existing = readJSON<AttendanceMap | null>(STORAGE_KEYS.attendance, null);
  if (existing && typeof existing === 'object') return existing;
  const seeded = createInitialAttendance();
  writeJSON(STORAGE_KEYS.attendance, seeded);
  return seeded;
}

export function saveAttendance(attendance: AttendanceMap): void {
  writeJSON(STORAGE_KEYS.attendance, attendance);
}

export function loadPayments(): FeePayment[] {
  const existing = readJSON<FeePayment[] | null>(STORAGE_KEYS.payments, null);
  if (existing && Array.isArray(existing)) return existing;
  const seeded = createInitialPayments();
  writeJSON(STORAGE_KEYS.payments, seeded);
  return seeded;
}

export function savePayments(payments: FeePayment[]): void {
  writeJSON(STORAGE_KEYS.payments, payments);
}

export function loadNotices(): Notice[] {
  const existing = readJSON<Notice[] | null>(STORAGE_KEYS.notices, null);
  if (existing && Array.isArray(existing)) return existing;
  const seeded = createInitialNotices();
  writeJSON(STORAGE_KEYS.notices, seeded);
  return seeded;
}

export function saveNotices(notices: Notice[]): void {
  writeJSON(STORAGE_KEYS.notices, notices);
}

export function loadProfile(): MadrasahProfile {
  const existing = readJSON<MadrasahProfile | null>(STORAGE_KEYS.profile, null);
  if (existing && typeof existing === 'object') return existing;
  writeJSON(STORAGE_KEYS.profile, INITIAL_PROFILE);
  return INITIAL_PROFILE;
}

export function saveProfile(profile: MadrasahProfile): void {
  writeJSON(STORAGE_KEYS.profile, profile);
}

export function loadExams(): Exam[] {
  const existing = readJSON<Exam[] | null>(STORAGE_KEYS.exams, null);
  if (existing && Array.isArray(existing)) return existing;
  const seeded = createInitialExams();
  writeJSON(STORAGE_KEYS.exams, seeded);
  return seeded;
}

export function saveExams(exams: Exam[]): void {
  writeJSON(STORAGE_KEYS.exams, exams);
}

export function loadExamMarks(): ExamMarksMap {
  const existing = readJSON<ExamMarksMap | null>(STORAGE_KEYS.examMarks, null);
  if (existing && typeof existing === 'object') return existing;
  const seeded = createInitialExamMarks();
  writeJSON(STORAGE_KEYS.examMarks, seeded);
  return seeded;
}

export function saveExamMarks(marks: ExamMarksMap): void {
  writeJSON(STORAGE_KEYS.examMarks, marks);
}

export function loadAccounts(): AccountEntry[] {
  const existing = readJSON<AccountEntry[] | null>(STORAGE_KEYS.accounts, null);
  if (existing && Array.isArray(existing)) return existing;
  const seeded = createInitialAccounts();
  writeJSON(STORAGE_KEYS.accounts, seeded);
  return seeded;
}

export function saveAccounts(entries: AccountEntry[]): void {
  writeJSON(STORAGE_KEYS.accounts, entries);
}

export function loadStaff(): StaffMember[] {
  const existing = readJSON<StaffMember[] | null>(STORAGE_KEYS.staff, null);
  if (existing && Array.isArray(existing)) return existing;
  const seeded = createInitialStaff();
  writeJSON(STORAGE_KEYS.staff, seeded);
  return seeded;
}

export function saveStaff(staff: StaffMember[]): void {
  writeJSON(STORAGE_KEYS.staff, staff);
}

export function loadStaffAttendance(): StaffAttendanceMap {
  const existing = readJSON<StaffAttendanceMap | null>(STORAGE_KEYS.staffAttendance, null);
  if (existing && typeof existing === 'object') return existing;
  const seeded = createInitialStaffAttendance();
  writeJSON(STORAGE_KEYS.staffAttendance, seeded);
  return seeded;
}

export function saveStaffAttendance(map: StaffAttendanceMap): void {
  writeJSON(STORAGE_KEYS.staffAttendance, map);
}

export function loadSalaryPayments(): SalaryPayment[] {
  const existing = readJSON<SalaryPayment[] | null>(STORAGE_KEYS.salaryPayments, null);
  if (existing && Array.isArray(existing)) return existing;
  const seeded = createInitialSalaryPayments();
  writeJSON(STORAGE_KEYS.salaryPayments, seeded);
  return seeded;
}

export function saveSalaryPayments(payments: SalaryPayment[]): void {
  writeJSON(STORAGE_KEYS.salaryPayments, payments);
}

export function resetAllDemoData(): MadrasahBackupData {
  const students = createInitialStudents();
  const attendance = createInitialAttendance();
  const payments = createInitialPayments();
  const notices = createInitialNotices();
  const profile = INITIAL_PROFILE;
  const exams = createInitialExams();
  const examMarks = createInitialExamMarks();
  const accounts = createInitialAccounts();
  const staff = createInitialStaff();
  const staffAttendance = createInitialStaffAttendance();
  const salaryPayments = createInitialSalaryPayments();
  saveStudents(students);
  saveAttendance(attendance);
  savePayments(payments);
  saveNotices(notices);
  saveProfile(profile);
  saveExams(exams);
  saveExamMarks(examMarks);
  saveAccounts(accounts);
  saveStaff(staff);
  saveStaffAttendance(staffAttendance);
  saveSalaryPayments(salaryPayments);
  return {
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
}

export interface MadrasahBackupData {
  students: Student[];
  attendance: AttendanceMap;
  payments: FeePayment[];
  notices: Notice[];
  profile: MadrasahProfile;
  exams: Exam[];
  examMarks: ExamMarksMap;
  accounts: AccountEntry[];
  staff: StaffMember[];
  staffAttendance: StaffAttendanceMap;
  salaryPayments: SalaryPayment[];
}

export interface MadrasahBackupPayload {
  app: 'sumaiya-nurani-madrasah';
  version: number;
  exportedAt: string;
  data: MadrasahBackupData;
}

export function createBackupPayload(data: MadrasahBackupData): MadrasahBackupPayload {
  return {
    app: 'sumaiya-nurani-madrasah',
    version: 1,
    exportedAt: new Date().toISOString(),
    data,
  };
}

export function parseBackupJSON(rawText: string): MadrasahBackupPayload | null {
  try {
    const parsed = JSON.parse(rawText) as Partial<MadrasahBackupPayload>;
    if (!parsed || typeof parsed !== 'object' || !parsed.data || typeof parsed.data !== 'object') {
      return null;
    }
    const d = parsed.data as Partial<MadrasahBackupData>;
    if (
      !Array.isArray(d.students) ||
      !Array.isArray(d.payments) ||
      !Array.isArray(d.notices) ||
      typeof d.attendance !== 'object' ||
      d.attendance === null ||
      typeof d.profile !== 'object' ||
      d.profile === null
    ) {
      return null;
    }
    return {
      app: 'sumaiya-nurani-madrasah',
      version: typeof parsed.version === 'number' ? parsed.version : 1,
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
      data: {
        students: d.students,
        attendance: d.attendance,
        payments: d.payments,
        notices: d.notices,
        profile: { ...INITIAL_PROFILE, ...d.profile },
        exams: Array.isArray(d.exams) ? d.exams : [],
        examMarks: d.examMarks && typeof d.examMarks === 'object' ? d.examMarks : {},
        accounts: Array.isArray(d.accounts) ? d.accounts : [],
        staff: Array.isArray(d.staff) ? d.staff : [],
        staffAttendance: d.staffAttendance && typeof d.staffAttendance === 'object' ? d.staffAttendance : {},
        salaryPayments: Array.isArray(d.salaryPayments) ? d.salaryPayments : [],
      },
    };
  } catch {
    return null;
  }
}

export function applyBackupData(data: MadrasahBackupData): void {
  saveStudents(data.students);
  saveAttendance(data.attendance);
  savePayments(data.payments);
  saveNotices(data.notices);
  saveProfile(data.profile);
  saveExams(data.exams);
  saveExamMarks(data.examMarks);
  saveAccounts(data.accounts);
  saveStaff(data.staff);
  saveStaffAttendance(data.staffAttendance);
  saveSalaryPayments(data.salaryPayments);
}

export function loadAllLocalData(): MadrasahBackupData {
  return {
    students: loadStudents(),
    attendance: loadAttendance(),
    payments: loadPayments(),
    notices: loadNotices(),
    profile: loadProfile(),
    exams: loadExams(),
    examMarks: loadExamMarks(),
    accounts: loadAccounts(),
    staff: loadStaff(),
    staffAttendance: loadStaffAttendance(),
    salaryPayments: loadSalaryPayments(),
  };
}

const DELETED_IDS_KEY = 'sumaiya_deleted_ids_v1';

export type DeletedIdsMap = Record<string, string[]>;

export function loadDeletedIds(): DeletedIdsMap {
  const saved = readJSON<DeletedIdsMap | null>(DELETED_IDS_KEY, null);
  return saved && typeof saved === 'object' ? saved : {};
}

export function recordDeletedId(collectionName: string, id: string): void {
  const current = loadDeletedIds();
  const list = new Set(current[collectionName] ?? []);
  list.add(id);
  current[collectionName] = Array.from(list);
  writeJSON(DELETED_IDS_KEY, current);
}

export function clearDeletedIdsFor(collectionName: string, ids?: string[]): void {
  const current = loadDeletedIds();
  if (!ids) {
    delete current[collectionName];
  } else if (current[collectionName]) {
    const removeSet = new Set(ids);
    current[collectionName] = current[collectionName].filter((x) => !removeSet.has(x));
  }
  writeJSON(DELETED_IDS_KEY, current);
}

export function clearAllDeletedIds(): void {
  try {
    localStorage.removeItem(DELETED_IDS_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function loadQrTokens(): Record<string, StudentQrToken> {
  const saved = readJSON<Record<string, StudentQrToken> | null>(STORAGE_KEYS.qrTokens, null);
  return saved && typeof saved === 'object' ? saved : {};
}

export function saveQrTokens(tokens: Record<string, StudentQrToken>): void {
  writeJSON(STORAGE_KEYS.qrTokens, tokens);
}

export function loadQrRecords(): Record<string, QrAttendanceRecord> {
  const saved = readJSON<Record<string, QrAttendanceRecord> | null>(STORAGE_KEYS.qrRecords, null);
  return saved && typeof saved === 'object' ? saved : {};
}

export function saveQrRecords(records: Record<string, QrAttendanceRecord>): void {
  writeJSON(STORAGE_KEYS.qrRecords, records);
}

export function loadQrAuditLogs(): AttendanceAuditLog[] {
  const saved = readJSON<AttendanceAuditLog[] | null>(STORAGE_KEYS.qrAuditLogs, null);
  return Array.isArray(saved) ? saved : [];
}

export function saveQrAuditLogs(logs: AttendanceAuditLog[]): void {
  writeJSON(STORAGE_KEYS.qrAuditLogs, logs.slice(0, 500));
}

export function loadQrShiftConfig(): QrShiftConfig {
  const saved = readJSON<Partial<QrShiftConfig> | null>(STORAGE_KEYS.qrShiftConfig, null);
  return {
    ...DEFAULT_QR_SHIFT_CONFIG,
    ...(saved && typeof saved === 'object' ? saved : {}),
  };
}

export function saveQrShiftConfig(config: QrShiftConfig): void {
  writeJSON(STORAGE_KEYS.qrShiftConfig, config);
}

