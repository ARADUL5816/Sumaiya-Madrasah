export type Language = 'bn' | 'ar' | 'en';

export type TabId = 'home' | 'attendance' | 'fees' | 'menu';

export type MenuView = 'root' | 'qr' | 'questionPaper' | 'students' | 'staff' | 'exams' | 'accounts' | 'reports' | 'notices' | 'settings' | 'backup';

export type ClassId = 'play' | 'nursery' | 'nurani1' | 'nurani2' | 'nurani3' | 'class4' | 'class5' | 'hifz';

export type AttendanceStatus = 'present' | 'absent' | 'leave';

export type FeeType = 'monthly' | 'admission' | 'exam' | 'books';

export type PaymentMethod = 'cash' | 'bkash' | 'nagad' | 'bank';

export interface Student {
  id: string;
  admissionNo: string;
  name: string;
  classId: ClassId;
  roll: number;
  guardianName: string;
  phone: string;
  monthlyFee: number;
  admissionDate: string; // YYYY-MM-DD
  address?: string;
  section?: string;
  academicYear?: string;
  photoDataUrl?: string;
  qrToken?: string;
  qrIssuedAt?: string;
  qrVersion?: number;
}

export type AttendanceMap = Record<string, Record<string, AttendanceStatus>>;
// Key 1: YYYY-MM-DD, Key 2: studentId -> status

export interface FeePayment {
  id: string;
  receiptNo: string;
  studentId: string;
  month: string; // YYYY-MM
  feeType: FeeType;
  amount: number;
  discount: number;
  method: PaymentMethod;
  date: string; // YYYY-MM-DD
  note?: string;
  collectedBy: string;
}

export type NoticeCategory = 'general' | 'exam' | 'meeting' | 'holiday';

export type NoticePriority = 'normal' | 'important' | 'urgent';

export interface Notice {
  id: string;
  title: string;
  body: string;
  date: string; // YYYY-MM-DD
  category: NoticeCategory;
  priority?: NoticePriority;
}

export interface MadrasahProfile {
  nameBn: string;
  nameAr: string;
  nameEn: string;
  addressBn: string;
  addressAr: string;
  addressEn: string;
  phone: string;
  email?: string;
  established: string;
  principalName: string;
  defaultMonthlyFee: number;
}

export type UserRole = 'admin' | 'accountant' | 'teacher';

export interface RoleCredential {
  username: string;
  password: string;
}

export type RoleCredentialsMap = Record<UserRole, RoleCredential>;

export interface HashedRoleCredential {
  username: string;
  salt: string;
  hash: string;
  iterations: number;
  updatedAt: string;
}

export type HashedCredentialsMap = Record<UserRole, HashedRoleCredential>;

export interface AuthSession {
  username: string;
  role: UserRole;
  loggedInAt: string;
}

export interface ExamSubject {
  id: string;
  name: string;
  fullMarks: number;
  passMarks: number;
}

export interface Exam {
  id: string;
  title: string;
  classId: ClassId;
  term: string;
  date: string; // YYYY-MM-DD
  subjects: ExamSubject[];
}

export type ExamMarksMap = Record<string, Record<string, Record<string, number>>>;
// Key 1: examId, Key 2: studentId, Key 3: subjectId -> obtained marks

export type AccountType = 'income' | 'expense' | 'donation';

export interface AccountEntry {
  id: string;
  type: AccountType;
  category: string;
  amount: number;
  date: string; // YYYY-MM-DD
  method: PaymentMethod;
  partyName?: string;
  note?: string;
}

export interface StaffMember {
  id: string;
  name: string;
  designation: string;
  phone: string;
  monthlySalary: number;
  joiningDate: string; // YYYY-MM-DD
  leaveQuota: number; // annual allowed leave days
}

export type StaffAttendanceMap = Record<string, Record<string, AttendanceStatus>>;
// Key 1: YYYY-MM-DD, Key 2: staffId -> status

export interface SalaryPayment {
  id: string;
  staffId: string;
  month: string; // YYYY-MM
  amount: number;
  method: PaymentMethod;
  date: string; // YYYY-MM-DD
  note?: string;
}

export type ShiftId = 'shift1' | 'shift2';

export type QrAttendanceSource = 'gate' | 'classroom' | 'manual';

export interface StudentQrToken {
  token: string;
  studentId: string;
  status: 'active' | 'revoked';
  version: number;
  issuedAt: string;
  issuedBy: string;
  revokedAt?: string;
  revokedBy?: string;
}

export interface QrAttendanceRecord {
  id: string; // Deterministic: YYYY-MM-DD_shift1_studentId
  studentId: string;
  classId: ClassId;
  shift: ShiftId;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  source: QrAttendanceSource;
  scannedAt: string; // ISO timestamp
  recordedBy: string;
  recordedByRole: UserRole;
  deviceInfo: string;
  tokenUsed?: string;
  updatedAt: string;
}

export type AttendanceAuditAction =
  | 'scan_create'
  | 'manual_update'
  | 'token_issue'
  | 'token_revoke';

export interface AttendanceAuditLog {
  id: string;
  recordId: string;
  studentId: string;
  date: string; // YYYY-MM-DD
  shift: ShiftId;
  action: AttendanceAuditAction;
  previousStatus?: AttendanceStatus;
  newStatus?: AttendanceStatus;
  source?: QrAttendanceSource;
  actorUsername: string;
  actorRole: UserRole;
  deviceInfo: string;
  timestamp: string;
  note?: string;
}

export interface OfflineScanQueueItem {
  record: QrAttendanceRecord;
  auditLog: AttendanceAuditLog;
  queuedAt: string;
  attempts: number;
}

export interface QrShiftConfig {
  hifzShift: ShiftId;
  shift1Time: string;
  shift2Time: string;
  academicYear: string;
}
