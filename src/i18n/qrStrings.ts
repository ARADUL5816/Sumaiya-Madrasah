import type { Language } from '../types';

export interface QrStrings {
  menuTitle: string;
  menuDesc: string;
  pageTitle: string;
  pageSubtitle: string;
  tabDashboard: string;
  tabScanner: string;
  tabCards: string;
  tabReports: string;
  tabHistory: string;
  shift1: string;
  shift2: string;
  allShifts: string;
  shift1Hint: string;
  shift2Hint: string;
  hifzShiftSetting: string;
  academicYearLabel: string;
  sectionLabel: string;
  shiftTimeLabel: string;
  saveConfig: string;
  configSaved: string;
  totalStudents: string;
  present: string;
  absent: string;
  leave: string;
  unmarked: string;
  rateLabel: string;
  shiftBreakdown: string;
  classBreakdown: string;
  scannedTodayList: string;
  noScansYet: string;
  offlinePendingTitle: string;
  syncNow: string;
  syncing: string;
  onlineSynced: string;
  offlineModeNote: string;
  rulesNotice: string;
  modeGate: string;
  modeClassroom: string;
  selectClass: string;
  selectShift: string;
  selectDate: string;
  startCamera: string;
  stopCamera: string;
  switchCamera: string;
  torchToggle: string;
  scannerIdle: string;
  scannerActiveHint: string;
  cameraPermissionError: string;
  cameraUnavailableError: string;
  unauthorizedScanner: string;
  manualTokenLabel: string;
  manualTokenPlaceholder: string;
  manualScanBtn: string;
  scanSuccessTitle: string;
  scanDuplicateTitle: string;
  scanInvalidTitle: string;
  scanRevokedTitle: string;
  wrongClassTitle: string;
  wrongClassConfirm: string;
  previousScanAt: string;
  deviceLabel: string;
  sourceGate: string;
  sourceClassroom: string;
  sourceManual: string;
  quickMarkTitle: string;
  quickMarkHint: string;
  generateMissingTokens: string;
  tokensGeneratedMsg: string;
  searchStudentPlaceholder: string;
  revokeReissue: string;
  revokeConfirmTitle: string;
  revokeConfirmBody: string;
  activeBadge: string;
  versionLabel: string;
  uploadPhoto: string;
  removePhoto: string;
  photoHint: string;
  printCardsA4: string;
  downloadCardsPdf: string;
  generatingPdf: string;
  cardsPerPageHint: string;
  idCardTitle: string;
  fatherNameLabel: string;
  classSectionLabel: string;
  rollLabel: string;
  studentIdLabel: string;
  yearLabel: string;
  scanVerifyNote: string;
  reportDaily: string;
  reportMonthly: string;
  reportStudent: string;
  reportClass: string;
  reportShift: string;
  selectMonth: string;
  selectStudent: string;
  printReport: string;
  downloadPdf: string;
  auditTitle: string;
  auditEmpty: string;
  actionScanCreate: string;
  actionManualUpdate: string;
  actionTokenIssue: string;
  actionTokenRevoke: string;
  adminOnlyHistory: string;
  openQrBtn: string;
  qrCardBtn: string;
}

const BN: QrStrings = {
  menuTitle: 'QR হাজিরা ও আইডি কার্ড',
  menuDesc: 'স্ক্যানার, শিফট হাজিরা, প্রিন্টযোগ্য আইডি কার্ড ও রিপোর্ট',
  pageTitle: 'QR ভিত্তিক শিক্ষার্থী হাজিরা',
  pageSubtitle: 'নিরাপদ টোকেন, দুই শিফট ব্যবস্থাপনা, অফলাইন সিঙ্ক ও A4 আইডি কার্ড',
  tabDashboard: 'ড্যাশবোর্ড',
  tabScanner: 'QR স্ক্যানার',
  tabCards: 'আইডি কার্ড',
  tabReports: 'রিপোর্ট',
  tabHistory: 'ইতিহাস ও শিফট',
  shift1: 'প্রথম শিফট',
  shift2: 'দ্বিতীয় শিফট',
  allShifts: 'সব শিফট',
  shift1Hint: 'প্লে, নার্সারি, প্রথম শ্রেণি (নূরানী ১)',
  shift2Hint: 'দ্বিতীয়, তৃতীয়, চতুর্থ, পঞ্চম শ্রেণি',
  hifzShiftSetting: 'হিফজ বিভাগের শিফট নির্ধারণ',
  academicYearLabel: 'শিক্ষাবর্ষ',
  sectionLabel: 'শাখা',
  shiftTimeLabel: 'শিফটের সময়',
  saveConfig: 'শিফট সেটিংস সংরক্ষণ',
  configSaved: 'শিফট সেটিংস সংরক্ষিত হয়েছে',
  totalStudents: 'মোট শিক্ষার্থী',
  present: 'উপস্থিত',
  absent: 'অনুপস্থিত',
  leave: 'ছুটি',
  unmarked: 'বাকি',
  rateLabel: 'উপস্থিতির হার',
  shiftBreakdown: 'শিফট-ভিত্তিক সারসংক্ষেপ',
  classBreakdown: 'শ্রেণি-ভিত্তিক সারসংক্ষেপ',
  scannedTodayList: 'স্ক্যানকৃত শিক্ষার্থীদের তালিকা',
  noScansYet: 'এই তারিখে এখনো কোনো QR হাজিরা রেকর্ড হয়নি।',
  offlinePendingTitle: 'অফলাইনে সংরক্ষিত হাজিরা সিঙ্কের অপেক্ষায়',
  syncNow: 'এখন সিঙ্ক করুন',
  syncing: 'সিঙ্ক হচ্ছে...',
  onlineSynced: 'সকল QR হাজিরা সিঙ্ক হয়েছে',
  offlineModeNote: 'ইন্টারনেট নেই — স্ক্যান নিরাপদভাবে ফোনে সেভ হবে এবং নেট এলে অটো সিঙ্ক হবে।',
  rulesNotice: 'দ্রষ্টব্য: নতুন QR কালেকশন ক্লাউডে চালু করতে Firebase Console-এ আপডেট করা firestore.rules পেস্ট করুন। এখন সব ডেটা ফোনে নিরাপদভাবে সংরক্ষিত হচ্ছে।',
  modeGate: 'মাদরাসার প্রবেশপথ',
  modeClassroom: 'শ্রেণিকক্ষে হাজিরা',
  selectClass: 'শ্রেণি নির্বাচন',
  selectShift: 'শিফট নির্বাচন',
  selectDate: 'তারিখ',
  startCamera: 'ক্যামেরা চালু করুন',
  stopCamera: 'ক্যামেরা বন্ধ করুন',
  switchCamera: 'ক্যামেরা বদলান',
  torchToggle: 'ফ্ল্যাশ',
  scannerIdle: 'QR কোড স্ক্যান করতে নিচের বাটনে ট্যাপ করে ক্যামেরা চালু করুন',
  scannerActiveHint: 'আইডি কার্ডের QR কোড ফ্রেমের ভেতরে রাখুন',
  cameraPermissionError: 'ক্যামেরার অনুমতি দেওয়া হয়নি। ব্রাউজার বা ফোনের সেটিংস থেকে Camera অনুমতি চালু করুন।',
  cameraUnavailableError: 'এই ডিভাইসে ক্যামেরা চালু করা যায়নি। নিচে টোকেন লিখেও হাজিরা নিতে পারবেন।',
  unauthorizedScanner: 'শুধুমাত্র অনুমোদিত শিক্ষক বা অ্যাডমিন QR স্ক্যানার ব্যবহার করতে পারবেন।',
  manualTokenLabel: 'ম্যানুয়াল QR টোকেন এন্ট্রি',
  manualTokenPlaceholder: 'যেমন: SMQ-XXXX...',
  manualScanBtn: 'যাচাই ও সংরক্ষণ',
  scanSuccessTitle: 'হাজিরা সফলভাবে সংরক্ষিত হয়েছে!',
  scanDuplicateTitle: 'ইতিমধ্যেই এই শিফটে হাজিরা নেওয়া হয়েছে',
  scanInvalidTitle: 'অবৈধ QR কোড! এটি মাদরাসার অনুমোদিত কার্ড নয়।',
  scanRevokedTitle: 'এই পুরোনো QR কার্ডটি বাতিল করা হয়েছে! নতুন কার্ড ব্যবহার করুন।',
  wrongClassTitle: 'সতর্কতা: ভুল শ্রেণির শিক্ষার্থী!',
  wrongClassConfirm: 'তবুও নিজ শ্রেণির শিফটে উপস্থিত করুন',
  previousScanAt: 'পূর্ববর্তী স্ক্যান সময়',
  deviceLabel: 'ডিভাইস',
  sourceGate: 'প্রবেশপথ',
  sourceClassroom: 'শ্রেণিকক্ষ',
  sourceManual: 'ম্যানুয়াল',
  quickMarkTitle: 'শ্রেণিকক্ষের দ্রুত হাজিরা সংশোধন',
  quickMarkHint: 'যে কোনো শিক্ষার্থীর উপস্থিত, অনুপস্থিত বা ছুটি সরাসরি পরিবর্তন করুন',
  generateMissingTokens: 'সবার ইউনিক QR তৈরি করুন',
  tokensGeneratedMsg: 'নতুন ইউনিক QR টোকেন তৈরি হয়েছে',
  searchStudentPlaceholder: 'নাম, রোল বা Student ID দিয়ে খুঁজুন...',
  revokeReissue: 'বাতিল ও নতুন ইস্যু',
  revokeConfirmTitle: 'পুরোনো QR কার্ড বাতিল করবেন?',
  revokeConfirmBody: 'নতুন QR টোকেন তৈরি করলে পুরোনো ছাপা কার্ডটি আর কাজ করবে না।',
  activeBadge: 'সক্রিয়',
  versionLabel: 'কার্ড ভার্সন',
  uploadPhoto: 'ছবি যোগ',
  removePhoto: 'ছবি মুছুন',
  photoHint: 'ছোট পাসপোর্ট ছবি নির্বাচন করুন',
  printCardsA4: 'A4 প্রিন্ট',
  downloadCardsPdf: 'A4 PDF ডাউনলোড',
  generatingPdf: 'PDF তৈরি হচ্ছে...',
  cardsPerPageHint: 'প্রতি A4 পৃষ্ঠায় সর্বোচ্চ ৮টি আইডি কার্ড সুন্দরভাবে সাজানো থাকে',
  idCardTitle: 'শিক্ষার্থী পরিচয়পত্র',
  fatherNameLabel: 'পিতার নাম',
  classSectionLabel: 'শ্রেণি ও শাখা',
  rollLabel: 'রোল',
  studentIdLabel: 'Student ID',
  yearLabel: 'শিক্ষাবর্ষ',
  scanVerifyNote: 'নিরাপদ QR যাচাইকৃত কার্ড',
  reportDaily: 'দৈনিক',
  reportMonthly: 'মাসিক',
  reportStudent: 'শিক্ষার্থী-ভিত্তিক',
  reportClass: 'শ্রেণি-ভিত্তিক',
  reportShift: 'শিফট-ভিত্তিক',
  selectMonth: 'মাস নির্বাচন',
  selectStudent: 'শিক্ষার্থী নির্বাচন',
  printReport: 'প্রিন্ট',
  downloadPdf: 'A4 PDF',
  auditTitle: 'হাজিরা সংশোধন ও QR টোকেন অডিট লগ',
  auditEmpty: 'এখনো কোনো অডিট লগ রেকর্ড হয়নি।',
  actionScanCreate: 'QR স্ক্যান হাজিরা',
  actionManualUpdate: 'ম্যানুয়াল সংশোধন',
  actionTokenIssue: 'QR টোকেন ইস্যু',
  actionTokenRevoke: 'QR টোকেন বাতিল',
  adminOnlyHistory: 'সম্পূর্ণ অডিট ইতিহাস ও শিফট সেটিংস শুধুমাত্র অ্যাডমিনের জন্য দৃশ্যমান।',
  openQrBtn: 'QR স্ক্যান ও কার্ড',
  qrCardBtn: 'QR কার্ড',
};

const AR: QrStrings = {
  menuTitle: 'حضور QR وبطاقات الطلاب',
  menuDesc: 'الماسح الضوئي، الفترتين، بطاقات الهوية والتقارير',
  pageTitle: 'نظام الحضور برمز QR',
  pageSubtitle: 'رمز آمن فريد، فترتان، مزامنة بدون إنترنت وبطاقات A4',
  tabDashboard: 'لوحة المتابعة',
  tabScanner: 'ماسح QR',
  tabCards: 'بطاقات الهوية',
  tabReports: 'التقارير',
  tabHistory: 'السجل والفترات',
  shift1: 'الفترة الأولى',
  shift2: 'الفترة الثانية',
  allShifts: 'جميع الفترات',
  shift1Hint: 'بلاي، الروضة، الأول النوراني',
  shift2Hint: 'الثاني، الثالث، الرابع، الخامس',
  hifzShiftSetting: 'تحديد فترة قسم الحفظ',
  academicYearLabel: 'العام الدراسي',
  sectionLabel: 'الشعبة',
  shiftTimeLabel: 'وقت الفترة',
  saveConfig: 'حفظ إعدادات الفترة',
  configSaved: 'تم حفظ إعدادات الفترة',
  totalStudents: 'إجمالي الطلاب',
  present: 'حاضر',
  absent: 'غائب',
  leave: 'إجازة',
  unmarked: 'غير مسجل',
  rateLabel: 'نسبة الحضور',
  shiftBreakdown: 'ملخص حسب الفترة',
  classBreakdown: 'ملخص حسب الصف',
  scannedTodayList: 'الطلاب المسجلون عبر QR',
  noScansYet: 'لا توجد سجلات حضور QR لهذا التاريخ بعد.',
  offlinePendingTitle: 'سجلات محفوظة بدون إنترنت بانتظار المزامنة',
  syncNow: 'مزامنة الآن',
  syncing: 'جارٍ المزامنة...',
  onlineSynced: 'تمت مزامنة جميع سجلات QR',
  offlineModeNote: 'لا يوجد إنترنت — سيتم الحفظ محلياً والمزامنة تلقائياً عند الاتصال.',
  rulesNotice: 'ملاحظة: لتفعيل مجموعات QR في السحابة، حدّث firestore.rules في Firebase Console. البيانات محفوظة بأمان محلياً.',
  modeGate: 'بوابة المدرسة',
  modeClassroom: 'حضور الصف',
  selectClass: 'اختر الصف',
  selectShift: 'اختر الفترة',
  selectDate: 'التاريخ',
  startCamera: 'تشغيل الكاميرا',
  stopCamera: 'إيقاف الكاميرا',
  switchCamera: 'تبديل الكاميرا',
  torchToggle: 'الفلاش',
  scannerIdle: 'اضغط لتشغيل الكاميرا ومسح بطاقة الطالب',
  scannerActiveHint: 'ضع رمز QR داخل الإطار',
  cameraPermissionError: 'لم يتم منح إذن الكاميرا. يرجى تفعيله من الإعدادات.',
  cameraUnavailableError: 'تعذر تشغيل الكاميرا. يمكنك إدخال الرمز يدوياً أدناه.',
  unauthorizedScanner: 'ماسح QR متاح للمعلمين والمشرفين فقط.',
  manualTokenLabel: 'إدخال رمز QR يدوياً',
  manualTokenPlaceholder: 'مثال: SMQ-XXXX...',
  manualScanBtn: 'تحقق وحفظ',
  scanSuccessTitle: 'تم تسجيل الحضور بنجاح!',
  scanDuplicateTitle: 'تم تسجيل حضور هذا الطالب في هذه الفترة مسبقاً',
  scanInvalidTitle: 'رمز QR غير صالح!',
  scanRevokedTitle: 'تم إلغاء هذه البطاقة القديمة! استخدم البطاقة الجديدة.',
  wrongClassTitle: 'تنبيه: الطالب من صف آخر!',
  wrongClassConfirm: 'تسجيل الحضور رغم اختلاف الصف',
  previousScanAt: 'وقت المسح السابق',
  deviceLabel: 'الجهاز',
  sourceGate: 'البوابة',
  sourceClassroom: 'الصف',
  sourceManual: 'يدوي',
  quickMarkTitle: 'تصحيح سريع لحضور الصف',
  quickMarkHint: 'عدّل حالة الحضور أو الغياب أو الإجازة مباشرة',
  generateMissingTokens: 'إنشاء رموز QR للجميع',
  tokensGeneratedMsg: 'تم إنشاء رموز QR فريدة جديدة',
  searchStudentPlaceholder: 'ابحث بالاسم أو الرقم...',
  revokeReissue: 'إلغاء وإعادة إصدار',
  revokeConfirmTitle: 'هل تريد إلغاء البطاقة القديمة؟',
  revokeConfirmBody: 'بعد إصدار رمز جديد لن تعمل البطاقة القديمة المطبوعة.',
  activeBadge: 'نشط',
  versionLabel: 'الإصدار',
  uploadPhoto: 'إضافة صورة',
  removePhoto: 'حذف الصورة',
  photoHint: 'اختر صورة شخصية صغيرة',
  printCardsA4: 'طباعة A4',
  downloadCardsPdf: 'تنزيل PDF A4',
  generatingPdf: 'جارٍ إنشاء PDF...',
  cardsPerPageHint: 'يتم ترتيب حتى 8 بطاقات في كل صفحة A4',
  idCardTitle: 'بطاقة هوية الطالب',
  fatherNameLabel: 'اسم الأب / ولي الأمر',
  classSectionLabel: 'الصف والشعبة',
  rollLabel: 'الرقم',
  studentIdLabel: 'رقم الطالب',
  yearLabel: 'العام الدراسي',
  scanVerifyNote: 'بطاقة موثقة برمز QR',
  reportDaily: 'يومي',
  reportMonthly: 'شهري',
  reportStudent: 'حسب الطالب',
  reportClass: 'حسب الصف',
  reportShift: 'حسب الفترة',
  selectMonth: 'اختر الشهر',
  selectStudent: 'اختر الطالب',
  printReport: 'طباعة',
  downloadPdf: 'A4 PDF',
  auditTitle: 'سجل تعديلات الحضور ورموز QR',
  auditEmpty: 'لا توجد سجلات مراجعة بعد.',
  actionScanCreate: 'حضور QR',
  actionManualUpdate: 'تعديل يدوي',
  actionTokenIssue: 'إصدار رمز QR',
  actionTokenRevoke: 'إلغاء رمز QR',
  adminOnlyHistory: 'سجل المراجعة وإعدادات الفترات للمشرف فقط.',
  openQrBtn: 'مسح QR وبطاقات',
  qrCardBtn: 'بطاقة QR',
};

const EN: QrStrings = {
  menuTitle: 'QR Attendance & ID Cards',
  menuDesc: 'Scanner, shift attendance, printable ID cards & reports',
  pageTitle: 'QR Student Attendance',
  pageSubtitle: 'Secure opaque tokens, dual shifts, offline sync & A4 ID cards',
  tabDashboard: 'Dashboard',
  tabScanner: 'QR Scanner',
  tabCards: 'ID Cards',
  tabReports: 'Reports',
  tabHistory: 'Audit & Shifts',
  shift1: 'First Shift',
  shift2: 'Second Shift',
  allShifts: 'All Shifts',
  shift1Hint: 'Play, Nursery, Class 1 (Nurani One)',
  shift2Hint: 'Class 2, Class 3, Class 4, Class 5',
  hifzShiftSetting: 'Hifz Section Shift Assignment',
  academicYearLabel: 'Academic Year',
  sectionLabel: 'Section',
  shiftTimeLabel: 'Shift Time',
  saveConfig: 'Save Shift Settings',
  configSaved: 'Shift settings saved',
  totalStudents: 'Total Students',
  present: 'Present',
  absent: 'Absent',
  leave: 'Leave',
  unmarked: 'Unmarked',
  rateLabel: 'Attendance Rate',
  shiftBreakdown: 'Shift-wise Breakdown',
  classBreakdown: 'Class-wise Breakdown',
  scannedTodayList: 'Scanned Students List',
  noScansYet: 'No QR attendance recorded for this date yet.',
  offlinePendingTitle: 'Offline scans queued for sync',
  syncNow: 'Sync Now',
  syncing: 'Syncing...',
  onlineSynced: 'All QR attendance synced',
  offlineModeNote: 'Offline — scans are queued safely on this device and auto-sync when online.',
  rulesNotice: 'Note: Paste the updated firestore.rules in Firebase Console to enable cloud sync for QR collections. All data stays safely stored locally.',
  modeGate: 'Madrasah Gate',
  modeClassroom: 'Classroom Mode',
  selectClass: 'Select Class',
  selectShift: 'Select Shift',
  selectDate: 'Date',
  startCamera: 'Start Camera',
  stopCamera: 'Stop Camera',
  switchCamera: 'Switch Camera',
  torchToggle: 'Flash',
  scannerIdle: 'Tap below to open camera and scan a student ID card',
  scannerActiveHint: 'Align the QR code inside the frame',
  cameraPermissionError: 'Camera permission denied. Enable Camera access in browser/phone settings.',
  cameraUnavailableError: 'Camera could not start on this device. You can enter a token manually below.',
  unauthorizedScanner: 'Only authorized teachers or admins can use the QR scanner.',
  manualTokenLabel: 'Manual QR Token Entry',
  manualTokenPlaceholder: 'e.g. SMQ-XXXX...',
  manualScanBtn: 'Verify & Save',
  scanSuccessTitle: 'Attendance recorded successfully!',
  scanDuplicateTitle: 'Already marked in this shift today',
  scanInvalidTitle: 'Invalid QR code! Not a valid Madrasah card.',
  scanRevokedTitle: 'This old QR card has been revoked! Use the newly issued card.',
  wrongClassTitle: 'Warning: Wrong class student!',
  wrongClassConfirm: 'Mark present in student’s own shift anyway',
  previousScanAt: 'Previous scan time',
  deviceLabel: 'Device',
  sourceGate: 'Gate',
  sourceClassroom: 'Classroom',
  sourceManual: 'Manual',
  quickMarkTitle: 'Quick Classroom Correction',
  quickMarkHint: 'Manually update present, absent, or leave status',
  generateMissingTokens: 'Generate Missing QR Tokens',
  tokensGeneratedMsg: 'New unique QR tokens generated',
  searchStudentPlaceholder: 'Search by name, roll, or Student ID...',
  revokeReissue: 'Revoke & Re-issue',
  revokeConfirmTitle: 'Revoke old QR card?',
  revokeConfirmBody: 'Re-issuing creates a new secure token and invalidates the old printed card.',
  activeBadge: 'Active',
  versionLabel: 'Card Version',
  uploadPhoto: 'Add Photo',
  removePhoto: 'Remove',
  photoHint: 'Choose a small portrait photo',
  printCardsA4: 'Print A4',
  downloadCardsPdf: 'Download A4 PDF',
  generatingPdf: 'Generating PDF...',
  cardsPerPageHint: 'Up to 8 ID cards neatly arranged per A4 page',
  idCardTitle: 'Student ID Card',
  fatherNameLabel: "Father's Name",
  classSectionLabel: 'Class & Section',
  rollLabel: 'Roll',
  studentIdLabel: 'Student ID',
  yearLabel: 'Academic Year',
  scanVerifyNote: 'Secure QR Verified Card',
  reportDaily: 'Daily',
  reportMonthly: 'Monthly',
  reportStudent: 'Student-wise',
  reportClass: 'Class-wise',
  reportShift: 'Shift-wise',
  selectMonth: 'Select Month',
  selectStudent: 'Select Student',
  printReport: 'Print',
  downloadPdf: 'A4 PDF',
  auditTitle: 'Attendance Correction & Token Audit Log',
  auditEmpty: 'No audit events recorded yet.',
  actionScanCreate: 'QR Scan Attendance',
  actionManualUpdate: 'Manual Update',
  actionTokenIssue: 'QR Token Issued',
  actionTokenRevoke: 'QR Token Revoked',
  adminOnlyHistory: 'Full audit history and shift settings are visible to admins only.',
  openQrBtn: 'QR Scan & Cards',
  qrCardBtn: 'QR Card',
};

export function getQrStrings(lang: Language): QrStrings {
  if (lang === 'ar') return AR;
  if (lang === 'en') return EN;
  return BN;
}
