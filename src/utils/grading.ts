import type { Exam, ExamMarksMap, ExamSubject, Language, Student } from '../types';
import { toLocaleDigits } from '../i18n';

export interface GradeResult {
  grade: string;
  point: number;
  passed: boolean;
}

export interface SubjectMarkResult {
  subject: ExamSubject;
  obtained: number | null;
  percentage: number;
  grade: string;
  point: number;
  passed: boolean;
}

export interface StudentExamSummary {
  student: Student;
  subjects: SubjectMarkResult[];
  hasAnyMarks: boolean;
  totalObtained: number;
  totalFull: number;
  percentage: number;
  gpa: number;
  grade: string;
  passed: boolean;
  meritPosition: number | null; // 1-based rank among students with marks
}

export const GRADING_SCALE: Array<{
  rangeBn: string;
  rangeEn: string;
  rangeAr: string;
  grade: string;
  point: string;
  pointEn: string;
  pointAr: string;
  remarkBn: string;
}> = [
  { rangeBn: '৮০ - ১০০%', rangeEn: '80–100%', rangeAr: '٨٠–١٠٠٪', grade: 'A+', point: '৫.০০', pointEn: '5.00', pointAr: '٥.٠٠', remarkBn: 'অসাধারণ' },
  { rangeBn: '৭০ - ৭৯%', rangeEn: '70–79%', rangeAr: '٧٠–٧٩٪', grade: 'A', point: '৪.০০', pointEn: '4.00', pointAr: '٤.٠٠', remarkBn: 'খুব ভালো' },
  { rangeBn: '৬০ - ৬৯%', rangeEn: '60–69%', rangeAr: '٦٠–٦٩٪', grade: 'A-', point: '৩.৫০', pointEn: '3.50', pointAr: '٣.٥٠', remarkBn: 'ভালো' },
  { rangeBn: '৫০ - ৫৯%', rangeEn: '50–59%', rangeAr: '٥٠–٥٩٪', grade: 'B', point: '৩.০০', pointEn: '3.00', pointAr: '٣.٠٠', remarkBn: 'সন্তোষজনক' },
  { rangeBn: '৪০ - ৪৯%', rangeEn: '40–49%', rangeAr: '٤٠–٤٩٪', grade: 'C', point: '২.০০', pointEn: '2.00', pointAr: '٢.٠٠', remarkBn: 'মোটামুটি' },
  { rangeBn: '৩৩ - ৩৯%', rangeEn: '33–39%', rangeAr: '٣٣–٣٩٪', grade: 'D', point: '১.০০', pointEn: '1.00', pointAr: '١.٠٠', remarkBn: 'পাস' },
  { rangeBn: '০ - ৩২%', rangeEn: '0–32%', rangeAr: '٠–٣٢٪', grade: 'F', point: '০.০০', pointEn: '0.00', pointAr: '٠.٠٠', remarkBn: 'অকৃতকার্য' },
];

export function calculateSubjectGrade(
  obtained: number,
  fullMarks: number,
  passMarks: number,
): GradeResult {
  const safeFull = fullMarks > 0 ? fullMarks : 100;
  const pct = (obtained / safeFull) * 100;

  if (obtained < passMarks || pct < 33) {
    return { grade: 'F', point: 0, passed: false };
  }
  if (pct >= 80) return { grade: 'A+', point: 5.0, passed: true };
  if (pct >= 70) return { grade: 'A', point: 4.0, passed: true };
  if (pct >= 60) return { grade: 'A-', point: 3.5, passed: true };
  if (pct >= 50) return { grade: 'B', point: 3.0, passed: true };
  if (pct >= 40) return { grade: 'C', point: 2.0, passed: true };
  return { grade: 'D', point: 1.0, passed: true };
}

export function gradeFromGPA(gpa: number, passed: boolean): string {
  if (!passed || gpa < 1) return 'F';
  if (gpa >= 5) return 'A+';
  if (gpa >= 4) return 'A';
  if (gpa >= 3.5) return 'A-';
  if (gpa >= 3) return 'B';
  if (gpa >= 2) return 'C';
  return 'D';
}

export function computeExamResults(
  exam: Exam,
  students: Student[],
  allMarks: ExamMarksMap,
): StudentExamSummary[] {
  const classStudents = students
    .filter((s) => s.classId === exam.classId)
    .sort((a, b) => a.roll - b.roll);

  const examMarks = allMarks[exam.id] ?? {};

  const summaries: StudentExamSummary[] = classStudents.map((student) => {
    const stMarks = examMarks[student.id] ?? {};
    let totalObtained = 0;
    let totalFull = 0;
    let totalPoints = 0;
    let enteredCount = 0;
    let allEnteredPass = true;

    const subjects: SubjectMarkResult[] = exam.subjects.map((subject) => {
      totalFull += subject.fullMarks;
      const raw = stMarks[subject.id];
      const hasMark = typeof raw === 'number' && !Number.isNaN(raw);

      if (!hasMark) {
        return {
          subject,
          obtained: null,
          percentage: 0,
          grade: '—',
          point: 0,
          passed: false,
        };
      }

      const obtained = Math.min(Math.max(0, raw), subject.fullMarks);
      const pct = subject.fullMarks > 0 ? Math.round((obtained / subject.fullMarks) * 1000) / 10 : 0;
      const gradeRes = calculateSubjectGrade(obtained, subject.fullMarks, subject.passMarks);

      totalObtained += obtained;
      totalPoints += gradeRes.point;
      enteredCount += 1;
      if (!gradeRes.passed) allEnteredPass = false;

      return {
        subject,
        obtained,
        percentage: pct,
        grade: gradeRes.grade,
        point: gradeRes.point,
        passed: gradeRes.passed,
      };
    });

    const hasAnyMarks = enteredCount > 0;
    const isComplete = enteredCount === exam.subjects.length && exam.subjects.length > 0;
    const passed = hasAnyMarks && allEnteredPass && isComplete;
    const rawGpa = hasAnyMarks && allEnteredPass ? totalPoints / enteredCount : 0;
    const gpa = passed ? Math.min(5, Math.round(rawGpa * 100) / 100) : 0;
    const percentage = totalFull > 0 && hasAnyMarks ? Math.round((totalObtained / totalFull) * 1000) / 10 : 0;
    const grade = hasAnyMarks ? (isComplete ? gradeFromGPA(gpa, passed) : allEnteredPass ? gradeFromGPA(rawGpa, true) : 'F') : '—';

    return {
      student,
      subjects,
      hasAnyMarks,
      totalObtained,
      totalFull,
      percentage,
      gpa: hasAnyMarks && allEnteredPass && !isComplete ? Math.min(5, Math.round(rawGpa * 100) / 100) : gpa,
      grade,
      passed,
      meritPosition: null,
    };
  });

  // Compute merit ranking for students who have marks entered
  const ranked = summaries
    .filter((s) => s.hasAnyMarks)
    .sort((a, b) => {
      if (a.passed !== b.passed) return a.passed ? -1 : 1;
      if (b.gpa !== a.gpa) return b.gpa - a.gpa;
      if (b.totalObtained !== a.totalObtained) return b.totalObtained - a.totalObtained;
      return a.student.roll - b.student.roll;
    });

  ranked.forEach((item, index) => {
    item.meritPosition = index + 1;
  });

  return summaries;
}

export function formatOrdinal(position: number | null, lang: Language): string {
  if (!position || position < 1) return '—';
  if (lang === 'bn') {
    const suffixMap: Record<number, string> = {
      1: 'ম',
      2: 'য়',
      3: 'য়',
      4: 'র্থ',
      5: 'ম',
      6: 'ষ্ঠ',
      7: 'ম',
      8: 'ম',
      9: 'ম',
      10: 'ম',
    };
    const suffix = suffixMap[position] ?? 'তম';
    return `${toLocaleDigits(position, 'bn')}${suffix}`;
  }
  if (lang === 'ar') {
    return toLocaleDigits(position, 'ar');
  }
  const mod100 = position % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${position}th`;
  switch (position % 10) {
    case 1:
      return `${position}st`;
    case 2:
      return `${position}nd`;
    case 3:
      return `${position}rd`;
    default:
      return `${position}th`;
  }
}

export function formatGPA(gpa: number, lang: Language): string {
  return toLocaleDigits(gpa.toFixed(2), lang);
}
