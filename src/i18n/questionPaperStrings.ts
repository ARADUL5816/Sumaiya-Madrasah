import type { Language } from '../types';
import type { DifficultyLevel, PaperStatus, QualityStatus, QuestionType } from '../types/questionPaper';

export interface QpStrings {
  menuTitle: string;
  menuDesc: string;
  moduleTitle: string;
  moduleSubtitle: string;
  tabs: {
    sources: string;
    ocr: string;
    syllabus: string;
    generate: string;
    bank: string;
    papers: string;
  };
  questionTypes: Record<QuestionType, string>;
  difficulty: Record<DifficultyLevel, string>;
  quality: Record<QualityStatus, string>;
  status: Record<PaperStatus, string>;
  refModes: {
    follow_reference: string;
    custom_structure: string;
    hybrid: string;
  };
  uploadTextbookTitle: string;
  uploadTextbookDesc: string;
  uploadRefTitle: string;
  uploadRefDesc: string;
  takePhoto: string;
  pickGallery: string;
  uploadPdf: string;
  runOcr: string;
  runOcrAll: string;
  analyzeRef: string;
  approveSource: string;
  verifiedBadge: string;
  pendingBadge: string;
  generateBtn: string;
  qualityCheckBtn: string;
  saveDraft: string;
  approvePaper: string;
  finalizePaper: string;
  exportDocx: string;
  exportPdf: string;
  printPaper: string;
  sharePaper: string;
  teacherAnswerKey: string;
  studentPaperOnly: string;
  aiDisclaimer: string;
  marksMismatchError: string;
  viewOnlyNotice: string;
}

const BN: QpStrings = {
  menuTitle: 'AI স্মার্ট প্রশ্নপত্র প্রস্তুতকারক',
  menuDesc: 'বইয়ের ছবি/PDF থেকে OCR, প্রশ্ন তৈরি, যাচাই, Word ও A4 প্রিন্ট',
  moduleTitle: 'AI স্মার্ট প্রশ্নপত্র প্রস্তুতকারক',
  moduleSubtitle: 'বাংলা, আরবি (হরকতসহ) ও ইংরেজি পরীক্ষা প্রশ্নপত্র ব্যবস্থাপনা',
  tabs: {
    sources: 'উৎস ও নমুনা',
    ocr: 'OCR যাচাই',
    syllabus: 'সিলেবাস ও নিয়ম',
    generate: 'প্রশ্ন তৈরি ও বাছাই',
    bank: 'প্রশ্ন ব্যাংক',
    papers: 'প্রশ্নপত্র ও প্রিন্ট',
  },
  questionTypes: {
    mcq: 'বহুনির্বাচনী প্রশ্ন (MCQ)',
    fill_blank: 'শূন্যস্থান পূরণ',
    true_false: 'সত্য-মিথ্যা',
    short: 'সংক্ষিপ্ত প্রশ্ন',
    one_word: 'এক কথায় উত্তর',
    qa: 'প্রশ্নোত্তর',
    descriptive: 'ব্যাখ্যামূলক প্রশ্ন',
    essay: 'রচনামূলক প্রশ্ন',
    creative: 'সৃজনশীল প্রশ্ন',
    matching: 'মিলকরণ',
    word_meaning: 'শব্দার্থ',
    sentence_making: 'বাক্য গঠন',
    translation: 'অনুবাদ',
    arabic_ibarat: 'আরবি ইবারত ও হরকত',
    grammar: 'ব্যাকরণ',
    math_problem: 'গাণিতিক সমস্যা',
    poem_explanation: 'কবিতা ও ব্যাখ্যা',
  },
  difficulty: {
    easy: 'সহজ',
    medium: 'মধ্যম',
    hard: 'কঠিন',
    mixed: 'মিশ্র মান',
  },
  quality: {
    verified: 'যাচাইকৃত',
    needs_review: 'পুনরায় পর্যালোচনা প্রয়োজন',
    source_missing: 'উৎসে তথ্য পাওয়া যায়নি',
  },
  status: {
    draft: 'খসড়া (Draft)',
    approved: 'অনুমোদিত (Approved)',
    final: 'চূড়ান্ত (Final)',
  },
  refModes: {
    follow_reference: 'পুরোনো প্রশ্নপত্রের নিয়ম অনুসরণ',
    custom_structure: 'নতুন প্রশ্নপত্রের কাঠামো তৈরি',
    hybrid: 'উভয় পদ্ধতির সমন্বয় (Hybrid)',
  },
  uploadTextbookTitle: 'পাঠ্যবইয়ের পৃষ্ঠা / PDF আপলোড',
  uploadTextbookDesc: 'ক্যামেরা, গ্যালারি অথবা স্ক্যান করা PDF আপলোড করুন। প্রতিটি ছবির Crop, Rotate ও Zoom সুবিধা আছে।',
  uploadRefTitle: 'পুরোনো প্রশ্নপত্র (Reference Template)',
  uploadRefDesc: 'আগের পরীক্ষার প্রশ্নপত্র আপলোড করলে AI ধরন, বিভাগ, ভাষা ও নম্বর বিন্যাস বিশ্লেষণ করে সংরক্ষণ করবে।',
  takePhoto: 'ক্যামেরা',
  pickGallery: 'গ্যালারি (একাধিক ছবি)',
  uploadPdf: 'PDF আপলোড',
  runOcr: 'OCR চালান',
  runOcrAll: 'সবগুলো OCR করুন',
  analyzeRef: 'নমুনা বিশ্লেষণ করুন',
  approveSource: 'যাচাই সম্পন্ন — অনুমোদন করুন',
  verifiedBadge: 'অনুমোদিত উৎস',
  pendingBadge: 'যাচাই বাকি',
  generateBtn: 'AI দিয়ে প্রশ্ন তৈরি করুন',
  qualityCheckBtn: '১০-পয়েন্ট নির্ভুলতা যাচাই',
  saveDraft: 'খসড়া সংরক্ষণ',
  approvePaper: 'প্রশ্নপত্র অনুমোদন',
  finalizePaper: 'চূড়ান্ত প্রকাশ (Final)',
  exportDocx: 'Word (.docx)',
  exportPdf: 'A4 PDF',
  printPaper: 'প্রিন্ট',
  sharePaper: 'শেয়ার',
  teacherAnswerKey: 'শিক্ষকের উত্তরমালা',
  studentPaperOnly: 'শিক্ষার্থীর প্রশ্নপত্র',
  aiDisclaimer:
    'AI-এর যাচাইকরণ সহায়ক মাত্র—শতভাগ নির্ভুলতার নিশ্চয়তা নয়। চূড়ান্ত অনুমোদন ও প্রিন্টের আগে শিক্ষক অবশ্যই যাচাই করবেন।',
  marksMismatchError: 'নম্বরের যোগফল নির্ধারিত পূর্ণমানের সমান নয়! সঠিক না করে চূড়ান্ত করা যাবে না।',
  viewOnlyNotice: 'আপনার রোল শুধু দেখার জন্য। প্রশ্ন তৈরি ও সম্পাদনা শুধু অ্যাডমিন ও অনুমোদিত শিক্ষক করতে পারবেন।',
};

const AR: QpStrings = {
  menuTitle: 'صانع أوراق الأسئلة الذكي',
  menuDesc: 'تحويل الكتب والصور OCR، توليد الأسئلة، التحقق، Word و PDF',
  moduleTitle: 'صانع أوراق الأسئلة الذكي (AI)',
  moduleSubtitle: 'إدارة أوراق الامتحانات بالعربية (بالتشكيل) والبنغالية والإنجليزية',
  tabs: {
    sources: 'المصادر والنماذج',
    ocr: 'مراجعة OCR',
    syllabus: 'المنهج والهيكل',
    generate: 'توليد واختيار',
    bank: 'بنك الأسئلة',
    papers: 'الأوراق والطباعة',
  },
  questionTypes: {
    mcq: 'اختيار من متعدد (MCQ)',
    fill_blank: 'املأ الفراغ',
    true_false: 'صح أم خطأ',
    short: 'أسئلة قصيرة',
    one_word: 'إجابة بكلمة واحدة',
    qa: 'سؤال وجواب',
    descriptive: 'أسئلة تفسيرية',
    essay: 'أسئلة مقالية',
    creative: 'أسئلة إبداعية',
    matching: 'توصيل ومطابقة',
    word_meaning: 'معاني الكلمات',
    sentence_making: 'تكوين جمل',
    translation: 'ترجمة',
    arabic_ibarat: 'عبارة عربية بالتشكيل',
    grammar: 'قواعد ونحو',
    math_problem: 'مسائل رياضية',
    poem_explanation: 'الشعر وشرحه',
  },
  difficulty: {
    easy: 'سهل',
    medium: 'متوسط',
    hard: 'صعب',
    mixed: 'مختلط',
  },
  quality: {
    verified: 'تم التحقق',
    needs_review: 'يحتاج مراجعة',
    source_missing: 'غير موجود في المصدر',
  },
  status: {
    draft: 'مسودة (Draft)',
    approved: 'معتمد (Approved)',
    final: 'نهائي (Final)',
  },
  refModes: {
    follow_reference: 'اتباع نمط الورقة السابقة',
    custom_structure: 'إنشاء هيكل جديد',
    hybrid: 'دمج النمطين معاً',
  },
  uploadTextbookTitle: 'رفع صفحات الكتاب / PDF',
  uploadTextbookDesc: 'التقط بالكاميرا أو اختر عدة صور أو ارفع PDF مع القص والتدوير والتكبير.',
  uploadRefTitle: 'نموذج ورقة امتحان سابقة',
  uploadRefDesc: 'يحلل الذكاء الاصطناعي الأقسام وتوزيع الدرجات دون تكرار الأسئلة القديمة حرفياً.',
  takePhoto: 'كاميرا',
  pickGallery: 'المعرض',
  uploadPdf: 'رفع PDF',
  runOcr: 'تشغيل OCR',
  runOcrAll: 'OCR للكل',
  analyzeRef: 'تحليل النموذج',
  approveSource: 'اعتماد النص بعد المراجعة',
  verifiedBadge: 'مصدر معتمد',
  pendingBadge: 'بانتظار المراجعة',
  generateBtn: 'توليد الأسئلة بالذكاء الاصطناعي',
  qualityCheckBtn: 'فحص الجودة (10 نقاط)',
  saveDraft: 'حفظ كمسودة',
  approvePaper: 'اعتماد الورقة',
  finalizePaper: 'إصدار نهائي',
  exportDocx: 'Word (.docx)',
  exportPdf: 'A4 PDF',
  printPaper: 'طباعة',
  sharePaper: 'مشاركة',
  teacherAnswerKey: 'نموذج الإجابة للمعلم',
  studentPaperOnly: 'ورقة الطالب فقط',
  aiDisclaimer: 'فحص الذكاء الاصطناعي مساعد فقط ولا يضمن الدقة المطلقة. القرار النهائي للمعلم.',
  marksMismatchError: 'مجموع الدرجات لا يطابق الدرجة الكلية! يرجى التصحيح قبل الاعتماد النهائي.',
  viewOnlyNotice: 'حسابك للعرض فقط.',
};

const EN: QpStrings = {
  menuTitle: 'AI Smart Question Paper Generator',
  menuDesc: 'OCR textbook pages/PDF, AI question generation, QC, Word & A4 print',
  moduleTitle: 'AI Smart Question Paper Generator',
  moduleSubtitle: 'Complete Madrasah exam paper builder in Bengali, Arabic (Harakat) & English',
  tabs: {
    sources: 'Sources & Ref',
    ocr: 'OCR Verify',
    syllabus: 'Syllabus & Pattern',
    generate: 'Generate & Select',
    bank: 'Question Bank',
    papers: 'Papers & Print',
  },
  questionTypes: {
    mcq: 'Multiple Choice (MCQ)',
    fill_blank: 'Fill in the Blanks',
    true_false: 'True / False',
    short: 'Short Questions',
    one_word: 'One-Word Answer',
    qa: 'Question & Answer',
    descriptive: 'Descriptive',
    essay: 'Essay / Long Answer',
    creative: 'Creative Question',
    matching: 'Matching',
    word_meaning: 'Word Meaning',
    sentence_making: 'Sentence Making',
    translation: 'Translation',
    arabic_ibarat: 'Arabic Ibarat & Harakat',
    grammar: 'Grammar',
    math_problem: 'Math Problem',
    poem_explanation: 'Poem & Explanation',
  },
  difficulty: {
    easy: 'Easy',
    medium: 'Medium',
    hard: 'Hard',
    mixed: 'Mixed',
  },
  quality: {
    verified: 'Verified',
    needs_review: 'Needs Review',
    source_missing: 'Not Found in Source',
  },
  status: {
    draft: 'Draft',
    approved: 'Approved',
    final: 'Final',
  },
  refModes: {
    follow_reference: 'Follow Previous Paper Pattern',
    custom_structure: 'Create Custom Structure',
    hybrid: 'Hybrid (Combine Both)',
  },
  uploadTextbookTitle: 'Upload Textbook Pages / PDF',
  uploadTextbookDesc: 'Use camera, gallery multi-select, or scanned PDF. Crop, Rotate & Zoom supported.',
  uploadRefTitle: 'Previous Exam Paper (Reference Template)',
  uploadRefDesc: 'AI analyzes question types, section layout, tone, and marks distribution without verbatim copying.',
  takePhoto: 'Camera',
  pickGallery: 'Gallery',
  uploadPdf: 'Upload PDF',
  runOcr: 'Run OCR',
  runOcrAll: 'OCR All Pending',
  analyzeRef: 'Analyze Reference',
  approveSource: 'Approve Verified Text',
  verifiedBadge: 'Approved Source',
  pendingBadge: 'Needs Verification',
  generateBtn: 'Generate Questions with AI',
  qualityCheckBtn: '10-Point Quality Check',
  saveDraft: 'Save Draft',
  approvePaper: 'Approve Paper',
  finalizePaper: 'Finalize Paper',
  exportDocx: 'Word (.docx)',
  exportPdf: 'A4 PDF',
  printPaper: 'Print',
  sharePaper: 'Share',
  teacherAnswerKey: 'Teacher Answer Key',
  studentPaperOnly: 'Student Question Paper',
  aiDisclaimer:
    'AI quality check is advisory only and cannot guarantee 100% accuracy. Teacher approval is mandatory before printing.',
  marksMismatchError: 'Sum of marks does not match the target Total Marks! Fix before finalizing.',
  viewOnlyNotice: 'Your role has read-only access.',
};

export function getQpStrings(lang: Language): QpStrings {
  if (lang === 'ar') return AR;
  if (lang === 'en') return EN;
  return BN;
}
