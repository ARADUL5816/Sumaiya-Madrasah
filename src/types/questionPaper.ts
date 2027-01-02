import type { ClassId, Language, UserRole } from '../types';

export type QuestionType =
  | 'mcq'
  | 'fill_blank'
  | 'true_false'
  | 'short'
  | 'one_word'
  | 'qa'
  | 'descriptive'
  | 'essay'
  | 'creative'
  | 'matching'
  | 'word_meaning'
  | 'sentence_making'
  | 'translation'
  | 'arabic_ibarat'
  | 'grammar'
  | 'math_problem'
  | 'poem_explanation';

export type DifficultyLevel = 'easy' | 'medium' | 'hard' | 'mixed';

export type QualityStatus = 'verified' | 'needs_review' | 'source_missing';

export type PaperStatus = 'draft' | 'approved' | 'final';

export type ReferenceMode = 'follow_reference' | 'custom_structure' | 'hybrid';

export type QpLanguage = Language | 'mixed';

export interface QpSourcePage {
  id: string;
  classId: ClassId;
  subject: string;
  chapter: string;
  pageNo: string;
  lesson: string;
  academicYear: string;
  language: QpLanguage;
  fileName: string;
  extractedText: string;
  unclearSegments: string[];
  confidence: 'high' | 'medium' | 'low';
  hasHarakat?: boolean;
  verifiedByTeacher: boolean;
  verifiedAt?: string;
  verifiedBy?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface QpTemplateSection {
  id: string;
  name: string;
  questionType: QuestionType;
  count: number;
  marksPerQuestion: number;
  optionalRule?: string; // e.g., "Answer any 5 of 7"
  requiredCount?: number; // used for exact marks calculation when optionalRule applies
}

export interface QpReferenceTemplate {
  id: string;
  title: string;
  classId: ClassId;
  subject: string;
  academicYear: string;
  examType: string;
  totalMarks: number;
  duration: string;
  languageStyle: string;
  presentationStyle: string;
  difficultyProfile: DifficultyLevel;
  sections: QpTemplateSection[];
  avoidQuestions: string[];
  notes?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface QpSourceRef {
  sourceId?: string;
  chapter: string;
  pageNo: string;
  lesson: string;
  excerpt?: string;
}

export interface QpMatchingPair {
  left: string;
  right: string;
}

export interface QpQuestion {
  id: string;
  type: QuestionType;
  sectionName: string;
  questionText: string;
  options?: string[]; // MCQ 4 options
  matchingPairs?: QpMatchingPair[]; // Matching pairs
  answer: string;
  marks: number;
  difficulty: Exclude<DifficultyLevel, 'mixed'>;
  sourceRef: QpSourceRef;
  qualityStatus: QualityStatus;
  qualityNotes: string[];
  selected: boolean;
  order: number;
  // Metadata for Question Bank reuse
  classId?: ClassId;
  subject?: string;
  academicYear?: string;
  examType?: string;
  usedCount?: number;
  lastUsedAt?: string;
  createdAt?: string;
}

export interface QpPaperRevision {
  at: string;
  by: string;
  role: UserRole;
  action: string;
  status: PaperStatus;
  note?: string;
}

export interface QpSyllabusConfig {
  academicYear: string;
  examType: string;
  classId: ClassId;
  subject: string;
  chapters: string[];
  pageRange: string;
  lessonFocus: string;
  totalMarks: number;
  duration: string;
  language: QpLanguage;
}

export interface QpQuestionPaper {
  id: string;
  title: string;
  syllabus: QpSyllabusConfig;
  referenceMode: ReferenceMode;
  referenceTemplateId?: string;
  sections: QpTemplateSection[];
  questions: QpQuestion[];
  computedTotalMarks: number;
  status: PaperStatus;
  qualitySummary?: string;
  insufficientWarnings?: string[];
  createdBy: string;
  createdByRole: UserRole;
  approvedBy?: string;
  approvedAt?: string;
  revisions: QpPaperRevision[];
  createdAt: string;
  updatedAt: string;
}

export interface QpPermissionsConfig {
  teachersCanApprove: boolean;
  teachersCanDeleteBank: boolean;
  requireOcrApproval: boolean;
}

export interface QpLocalUploadItem {
  id: string;
  fileName: string;
  mimeType: string;
  dataUrl: string; // Kept in client memory only (never stored in Firestore!)
  isPdf: boolean;
  rotation: number;
  zoom: number;
  pageNo: string;
  chapter: string;
  lesson: string;
  status: 'pending' | 'processing' | 'done' | 'error';
  errorMsg?: string;
  sourcePageId?: string;
}

export const ALL_QUESTION_TYPES: QuestionType[] = [
  'mcq',
  'fill_blank',
  'true_false',
  'short',
  'one_word',
  'qa',
  'descriptive',
  'essay',
  'creative',
  'matching',
  'word_meaning',
  'sentence_making',
  'translation',
  'arabic_ibarat',
  'grammar',
  'math_problem',
  'poem_explanation',
];

export const SUBJECT_PRESETS: Record<Language, string[]> = {
  bn: [
    'বাংলা',
    'আরবি ও কোরআন',
    'ইংরেজি',
    'গণিত',
    'ইসলাম শিক্ষা ও আখলাক',
    'তাজবিদ ও কায়দা',
    'সাধারণ জ্ঞান / পরিবেশ',
    'হাদিস ও দোয়া',
  ],
  ar: [
    'اللغة العربية والقرآن',
    'اللغة البنغالية',
    'اللغة الإنجليزية',
    'الرياضيات',
    'التربية الإسلامية والأخلاق',
    'التجويد والقاعدة',
    'الحديث والأدعية',
  ],
  en: [
    'Arabic & Quran',
    'Bengali',
    'English',
    'Mathematics',
    'Islamic Studies & Akhlaq',
    'Tajweed & Qaida',
    'General Knowledge',
    'Hadith & Dua',
  ],
};

/**
 * Automatically returns relevant question types for a given subject so
 * irrelevant types (e.g., math problems in poetry, or Arabic ibarat in math)
 * are automatically excluded while still allowing teacher override.
 */
export function getRecommendedQuestionTypes(subject: string): QuestionType[] {
  const s = subject.toLowerCase();
  if (/গণিত|math|رياضيات|হিসাব/.test(s)) {
    return ['mcq', 'fill_blank', 'true_false', 'short', 'one_word', 'math_problem', 'creative'];
  }
  if (/আরবি|arabic|عرب|কোরআন|quran|قرآن|তাজবিদ|tajweed|تجويد|হাদিস|hadith|حديث/.test(s)) {
    return [
      'mcq',
      'fill_blank',
      'true_false',
      'short',
      'one_word',
      'qa',
      'word_meaning',
      'sentence_making',
      'translation',
      'arabic_ibarat',
      'grammar',
      'matching',
    ];
  }
  if (/ইংরেজি|english|إنجليز/.test(s)) {
    return [
      'mcq',
      'fill_blank',
      'true_false',
      'short',
      'one_word',
      'qa',
      'word_meaning',
      'sentence_making',
      'translation',
      'grammar',
      'matching',
      'essay',
    ];
  }
  if (/বাংলা|bengali|bangla|بنغال/.test(s)) {
    return [
      'mcq',
      'fill_blank',
      'true_false',
      'short',
      'one_word',
      'qa',
      'descriptive',
      'essay',
      'creative',
      'matching',
      'word_meaning',
      'sentence_making',
      'grammar',
      'poem_explanation',
    ];
  }
  if (/ইসলাম|islamic|إسلام|আখলাক|ফিতরা|ফিকহ/.test(s)) {
    return [
      'mcq',
      'fill_blank',
      'true_false',
      'short',
      'one_word',
      'qa',
      'descriptive',
      'essay',
      'matching',
      'word_meaning',
      'translation',
    ];
  }
  return [
    'mcq',
    'fill_blank',
    'true_false',
    'short',
    'one_word',
    'qa',
    'descriptive',
    'matching',
    'word_meaning',
  ];
}
