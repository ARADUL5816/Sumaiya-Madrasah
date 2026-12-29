import type { AccountEntry, AttendanceMap, Exam, ExamMarksMap, FeePayment, MadrasahProfile, Notice, SalaryPayment, StaffAttendanceMap, StaffMember, Student } from '../types';

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function getRelativeDayISO(offsetDays: number): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const INITIAL_PROFILE: MadrasahProfile = {
  nameBn: 'হযরত সুমাইয়া (রা.) নূরানী মাদরাসা',
  nameAr: 'مدرسة السيدة سمية (رضي الله عنها) النورانية',
  nameEn: 'Hazrat Sumaiya (RA) Nurani Madrasah',
  addressBn: 'ব্লক-বি, শান্তিবাগ, ঢাকা-১২১৭',
  addressAr: 'بلوك-ب، شانتي باغ، دكا-١٢١٧',
  addressEn: 'Block-B, Shantibagh, Dhaka-1217',
  phone: '01712-458920',
  email: 'hazratsumaiyarnuranimadrasha@gmail.com',
  established: '২০১৮',
  principalName: 'হাফেজ মাওলানা আব্দুল করিম',
  defaultMonthlyFee: 600,
};

export function createInitialStudents(): Student[] {
  const y = new Date().getFullYear();
  return [
    {
      id: 'st-1',
      admissionNo: `HSN-${y}-001`,
      name: 'আয়েশা সিদ্দিকা',
      classId: 'play',
      roll: 1,
      guardianName: 'মোঃ রফিকুল ইসলাম',
      phone: '01711-234501',
      monthlyFee: 500,
      admissionDate: `${y}-01-08`,
      address: 'শান্তিবাগ, ঢাকা',
    },
    {
      id: 'st-2',
      admissionNo: `HSN-${y}-002`,
      name: 'তাহমিদ হাসান',
      classId: 'play',
      roll: 2,
      guardianName: 'কামরুল হাসান',
      phone: '01819-445502',
      monthlyFee: 500,
      admissionDate: `${y}-01-10`,
      address: 'মালিবাগ, ঢাকা',
    },
    {
      id: 'st-3',
      admissionNo: `HSN-${y}-003`,
      name: 'মারিয়াম আক্তার',
      classId: 'play',
      roll: 3,
      guardianName: 'নুরুল আমিন',
      phone: '01912-667703',
      monthlyFee: 500,
      admissionDate: `${y}-01-14`,
      address: 'খিলগাঁও, ঢাকা',
    },
    {
      id: 'st-4',
      admissionNo: `HSN-${y}-004`,
      name: 'আব্দুল্লাহ আল মামুন',
      classId: 'nurani1',
      roll: 1,
      guardianName: 'মোঃ শহিদুল ইসলাম',
      phone: '01715-889904',
      monthlyFee: 600,
      admissionDate: `${y}-01-05`,
      address: 'শান্তিবাগ, ঢাকা',
    },
    {
      id: 'st-5',
      admissionNo: `HSN-${y}-005`,
      name: 'সুমাইয়া জান্নাত',
      classId: 'nurani1',
      roll: 2,
      guardianName: 'আবু বকর সিদ্দিক',
      phone: '01722-334405',
      monthlyFee: 600,
      admissionDate: `${y}-01-07`,
      address: 'সিদ্ধেশ্বরী, ঢাকা',
    },
    {
      id: 'st-6',
      admissionNo: `HSN-${y}-006`,
      name: 'ইয়াসিন আরাফাত',
      classId: 'nurani1',
      roll: 3,
      guardianName: 'মোঃ জালাল উদ্দিন',
      phone: '01670-556606',
      monthlyFee: 600,
      admissionDate: `${y}-01-12`,
      address: 'শাহজাহানপুর, ঢাকা',
    },
    {
      id: 'st-7',
      admissionNo: `HSN-${y}-007`,
      name: 'ফাতিমা তুজ জোহরা',
      classId: 'nurani2',
      roll: 1,
      guardianName: 'মোঃ নজরুল ইসলাম',
      phone: '01718-778807',
      monthlyFee: 700,
      admissionDate: `${y}-01-04`,
      address: 'শান্তিবাগ, ঢাকা',
    },
    {
      id: 'st-8',
      admissionNo: `HSN-${y}-008`,
      name: 'মুহাম্মদ উমর ফারুক',
      classId: 'nurani2',
      roll: 2,
      guardianName: 'মোঃ হাবিবুর রহমান',
      phone: '01811-990008',
      monthlyFee: 700,
      admissionDate: `${y}-01-06`,
      address: 'রাজারবাগ, ঢাকা',
    },
    {
      id: 'st-9',
      admissionNo: `HSN-${y}-009`,
      name: 'হাফসা নূর',
      classId: 'nurani2',
      roll: 3,
      guardianName: 'তানভীর আহমেদ',
      phone: '01730-112209',
      monthlyFee: 700,
      admissionDate: `${y}-01-11`,
      address: 'মৌচাক, ঢাকা',
    },
    {
      id: 'st-10',
      admissionNo: `HSN-${y}-010`,
      name: 'জুনায়েদ আহমেদ',
      classId: 'nurani3',
      roll: 1,
      guardianName: 'মাহমুদুল হাসান',
      phone: '01915-223310',
      monthlyFee: 800,
      admissionDate: `${y}-01-03`,
      address: 'খিলগাঁও, ঢাকা',
    },
    {
      id: 'st-11',
      admissionNo: `HSN-${y}-011`,
      name: 'নুসরাত জাহান ইমা',
      classId: 'nurani3',
      roll: 2,
      guardianName: 'মোঃ আনোয়ার হোসেন',
      phone: '01719-445511',
      monthlyFee: 800,
      admissionDate: `${y}-01-09`,
      address: 'শান্তিবাগ, ঢাকা',
    },
    {
      id: 'st-12',
      admissionNo: `HSN-${y}-012`,
      name: 'সাঈদ বিন জাবের',
      classId: 'hifz',
      roll: 1,
      guardianName: 'মাওলানা জাবের হোসেন',
      phone: '01713-667712',
      monthlyFee: 1200,
      admissionDate: `${y}-01-02`,
      address: 'আবাসিক (মাদরাসা)',
    },
    {
      id: 'st-13',
      admissionNo: `HSN-${y}-013`,
      name: 'আবু তালহা',
      classId: 'hifz',
      roll: 2,
      guardianName: 'মোঃ ফরহাদ মিয়া',
      phone: '01815-889913',
      monthlyFee: 1200,
      admissionDate: `${y}-01-05`,
      address: 'আবাসিক (মাদরাসা)',
    },
    {
      id: 'st-14',
      admissionNo: `HSN-${y}-014`,
      name: 'খাদিজা আক্তার',
      classId: 'hifz',
      roll: 3,
      guardianName: 'মোঃ ইসমাইল হোসেন',
      phone: '01755-001114',
      monthlyFee: 1000,
      admissionDate: `${y}-01-07`,
      address: 'মালিবাগ, ঢাকা',
    },
  ];
}

export function createInitialAttendance(): AttendanceMap {
  const today = getTodayISO();
  const yesterday = getRelativeDayISO(-1);
  return {
    [today]: {
      'st-1': 'present',
      'st-2': 'present',
      'st-3': 'leave',
      'st-4': 'present',
      'st-5': 'present',
      'st-6': 'absent',
      'st-7': 'present',
      'st-8': 'present',
      'st-9': 'present',
      'st-10': 'present',
      'st-11': 'present',
      'st-12': 'present',
      'st-13': 'present',
      'st-14': 'present',
    },
    [yesterday]: {
      'st-1': 'present',
      'st-2': 'absent',
      'st-3': 'present',
      'st-4': 'present',
      'st-5': 'present',
      'st-6': 'present',
      'st-7': 'leave',
      'st-8': 'present',
      'st-9': 'present',
      'st-10': 'present',
      'st-11': 'present',
      'st-12': 'present',
      'st-13': 'present',
      'st-14': 'present',
    },
  };
}

export function createInitialPayments(): FeePayment[] {
  const month = getCurrentMonthISO();
  const year = month.slice(0, 4);
  return [
    {
      id: 'pay-1',
      receiptNo: `RCP-${year}-1001`,
      studentId: 'st-1',
      month,
      feeType: 'monthly',
      amount: 500,
      discount: 0,
      method: 'cash',
      date: getRelativeDayISO(-6),
      collectedBy: 'প্রধান কর্তৃপক্ষ',
    },
    {
      id: 'pay-2',
      receiptNo: `RCP-${year}-1002`,
      studentId: 'st-4',
      month,
      feeType: 'monthly',
      amount: 600,
      discount: 0,
      method: 'bkash',
      date: getRelativeDayISO(-5),
      collectedBy: 'প্রধান কর্তৃপক্ষ',
    },
    {
      id: 'pay-3',
      receiptNo: `RCP-${year}-1003`,
      studentId: 'st-5',
      month,
      feeType: 'monthly',
      amount: 600,
      discount: 0,
      method: 'cash',
      date: getRelativeDayISO(-4),
      collectedBy: 'প্রধান কর্তৃপক্ষ',
    },
    {
      id: 'pay-4',
      receiptNo: `RCP-${year}-1004`,
      studentId: 'st-7',
      month,
      feeType: 'monthly',
      amount: 700,
      discount: 0,
      method: 'nagad',
      date: getRelativeDayISO(-3),
      collectedBy: 'প্রধান কর্তৃপক্ষ',
    },
    {
      id: 'pay-5',
      receiptNo: `RCP-${year}-1005`,
      studentId: 'st-10',
      month,
      feeType: 'monthly',
      amount: 800,
      discount: 0,
      method: 'cash',
      date: getRelativeDayISO(-2),
      collectedBy: 'প্রধান কর্তৃপক্ষ',
    },
    {
      id: 'pay-6',
      receiptNo: `RCP-${year}-1006`,
      studentId: 'st-12',
      month,
      feeType: 'monthly',
      amount: 1200,
      discount: 0,
      method: 'bank',
      date: getRelativeDayISO(-1),
      collectedBy: 'প্রধান কর্তৃপক্ষ',
    },
    {
      id: 'pay-7',
      receiptNo: `RCP-${year}-1007`,
      studentId: 'st-13',
      month,
      feeType: 'monthly',
      amount: 1100,
      discount: 100,
      method: 'bkash',
      date: getTodayISO(),
      note: 'ভাই-বোন বিশেষ ছাড়',
      collectedBy: 'প্রধান কর্তৃপক্ষ',
    },
  ];
}

export function createInitialNotices(): Notice[] {
  return [
    {
      id: 'nt-1',
      title: 'অভিভাবক সমাবেশ ও মতবিনিময় সভা',
      body: 'আগামী শনিবার সকাল ৯:৩০ ঘটিকায় মাদরাসা মিলনায়তনে সকল শ্রেণির অভিভাবকদের নিয়ে মাসিক মতবিনিময় ও শিক্ষার্থীদের অগ্রগতি পর্যালোচনা সভা অনুষ্ঠিত হবে। সকল অভিভাবককে যথাসময়ে উপস্থিত থাকার অনুরোধ করা হলো।',
      date: getTodayISO(),
      category: 'meeting',
      priority: 'urgent',
    },
    {
      id: 'nt-2',
      title: 'চলতি মাসের বেতন পরিশোধের শেষ তারিখ',
      body: 'সম্মানিত অভিভাবকবৃন্দ, অনুগ্রহ করে চলতি মাসের ১০ তারিখের মধ্যে শিক্ষার্থীদের মাসিক বেতন অফিসে জমা দিয়ে পাকা রসিদ সংগ্রহ করুন। বিকাশ ও নগদেও বেতন পরিশোধ করা যাবে।',
      date: getRelativeDayISO(-2),
      category: 'general',
      priority: 'important',
    },
    {
      id: 'nt-3',
      title: 'ষাণ্মাসিক ও হিফজ মূল্যায়ন পরীক্ষার সময়সূচি',
      body: 'নূরানী ও হিফজ বিভাগের পরবর্তী মূল্যায়ন পরীক্ষা আগামী মাসের প্রথম সপ্তাহ থেকে শুরু হবে। বিস্তারিত রুটিন শ্রেণি শিক্ষকের কাছ থেকে সংগ্রহ করুন।',
      date: getRelativeDayISO(-5),
      category: 'exam',
      priority: 'important',
    },
    {
      id: 'nt-4',
      title: 'সাপ্তাহিক দোয়া ও কেরাত মাহফিল',
      body: 'প্রতি বৃহস্পতিবার আসরের পর মাদরাসা প্রাঙ্গণে শিক্ষার্থীদের কেরাত ও নাতে রাসূল (সা.) অনুশীলন এবং দোয়া মাহফিল অনুষ্ঠিত হয়।',
      date: getRelativeDayISO(-8),
      category: 'holiday',
      priority: 'normal',
    },
  ];
}

export function createInitialExams(): Exam[] {
  const y = new Date().getFullYear();
  return [
    {
      id: 'ex-1',
      title: `ষাণ্মাসিক মূল্যায়ন পরীক্ষা ${y}`,
      classId: 'nurani1',
      term: 'ষাণ্মাসিক',
      date: getRelativeDayISO(-12),
      subjects: [
        { id: 'sub-1', name: 'কুরআন ও তাজবীদ', fullMarks: 100, passMarks: 33 },
        { id: 'sub-2', name: 'হাদিস ও মাসআলা', fullMarks: 100, passMarks: 33 },
        { id: 'sub-3', name: 'বাংলা', fullMarks: 100, passMarks: 33 },
        { id: 'sub-4', name: 'গণিত', fullMarks: 100, passMarks: 33 },
        { id: 'sub-5', name: 'ইংরেজি', fullMarks: 100, passMarks: 33 },
      ],
    },
    {
      id: 'ex-2',
      title: `প্রথম সাময়িক পরীক্ষা ${y}`,
      classId: 'nurani2',
      term: 'প্রথম সাময়িক',
      date: getRelativeDayISO(-20),
      subjects: [
        { id: 'sub-21', name: 'কুরআন মাজীদ (নাযেরা)', fullMarks: 100, passMarks: 33 },
        { id: 'sub-22', name: 'আরবি ও আদব', fullMarks: 100, passMarks: 33 },
        { id: 'sub-23', name: 'বাংলা', fullMarks: 100, passMarks: 33 },
        { id: 'sub-24', name: 'গণিত', fullMarks: 100, passMarks: 33 },
        { id: 'sub-25', name: 'ইংরেজি', fullMarks: 100, passMarks: 33 },
      ],
    },
  ];
}

export function createInitialExamMarks(): ExamMarksMap {
  return {
    'ex-1': {
      'st-4': { 'sub-1': 92, 'sub-2': 86, 'sub-3': 81, 'sub-4': 88, 'sub-5': 76 },
      'st-5': { 'sub-1': 95, 'sub-2': 90, 'sub-3': 85, 'sub-4': 84, 'sub-5': 82 },
      'st-6': { 'sub-1': 78, 'sub-2': 72, 'sub-3': 65, 'sub-4': 68, 'sub-5': 58 },
    },
    'ex-2': {
      'st-7': { 'sub-21': 94, 'sub-22': 88, 'sub-23': 82, 'sub-24': 91, 'sub-25': 84 },
      'st-8': { 'sub-21': 86, 'sub-22': 80, 'sub-23': 74, 'sub-24': 79, 'sub-25': 71 },
      'st-9': { 'sub-21': 90, 'sub-22': 85, 'sub-23': 87, 'sub-24': 82, 'sub-25': 80 },
    },
  };
}

export function createInitialAccounts(): AccountEntry[] {
  return [
    {
      id: 'acc-1',
      type: 'income',
      category: 'student_fee',
      amount: 5500,
      date: getRelativeDayISO(-5),
      method: 'cash',
      partyName: 'নূরানী ও হিফজ বিভাগ',
      note: 'মাসিক বেতন আদায় সারাংশ',
    },
    {
      id: 'acc-2',
      type: 'income',
      category: 'admission_fee',
      amount: 2400,
      date: getRelativeDayISO(-3),
      method: 'bkash',
      partyName: 'নতুন ভর্তি (২ জন)',
    },
    {
      id: 'acc-3',
      type: 'donation',
      category: 'zakat',
      amount: 10000,
      date: getRelativeDayISO(-4),
      method: 'bank',
      partyName: 'আলহাজ্ব মোঃ শফিকুল ইসলাম',
      note: 'এতিম ও অসহায় ছাত্রদের জন্য যাকাত',
    },
    {
      id: 'acc-4',
      type: 'donation',
      category: 'lillah_fund',
      amount: 3500,
      date: getRelativeDayISO(-1),
      method: 'nagad',
      partyName: 'নাম প্রকাশে অনিচ্ছুক দাতা',
      note: 'লিল্লাহ বোর্ডিং খোরাকি',
    },
    {
      id: 'acc-5',
      type: 'expense',
      category: 'salary',
      amount: 9500,
      date: getRelativeDayISO(-2),
      method: 'cash',
      partyName: 'শিক্ষকবৃন্দের আংশিক সম্মানী',
    },
    {
      id: 'acc-6',
      type: 'expense',
      category: 'food_boarding',
      amount: 4200,
      date: getRelativeDayISO(-1),
      method: 'cash',
      partyName: 'শান্তিবাগ বাজার',
      note: 'আবাসিক ছাত্রদের সাপ্তাহিক বাজার',
    },
    {
      id: 'acc-7',
      type: 'expense',
      category: 'rent_utility',
      amount: 1850,
      date: getTodayISO(),
      method: 'bkash',
      partyName: 'ডেসকো বিদ্যুৎ বিল',
    },
    {
      id: 'acc-8',
      type: 'income',
      category: 'books_sale',
      amount: 900,
      date: getTodayISO(),
      method: 'cash',
      partyName: 'নূরানী কায়দা ও আমপারা বিক্রয়',
    },
  ];
}

export function createInitialStaff(): StaffMember[] {
  const y = new Date().getFullYear();
  return [
    {
      id: 'stf-1',
      name: 'হাফেজ মাওলানা আব্দুল করিম',
      designation: 'মুহতামিম ও প্রধান শিক্ষক',
      phone: '01712-458920',
      monthlySalary: 14000,
      joiningDate: `${y - 4}-01-10`,
      leaveQuota: 15,
    },
    {
      id: 'stf-2',
      name: 'মাওলানা মাহমুদুল হাসান',
      designation: 'সিনিয়র শিক্ষক (নূরানী)',
      phone: '01718-239411',
      monthlySalary: 10500,
      joiningDate: `${y - 3}-03-01`,
      leaveQuota: 12,
    },
    {
      id: 'stf-3',
      name: 'ক্বারী সাইফুল ইসলাম',
      designation: 'শিক্ষক (হিফজ ও তাজবীদ)',
      phone: '01816-772345',
      monthlySalary: 11000,
      joiningDate: `${y - 2}-07-15`,
      leaveQuota: 12,
    },
    {
      id: 'stf-4',
      name: 'উম্মে হাবিবা আক্তার',
      designation: 'সহকারী শিক্ষিকা (প্লে ও প্রথম)',
      phone: '01914-558210',
      monthlySalary: 8500,
      joiningDate: `${y - 1}-01-05`,
      leaveQuota: 12,
    },
    {
      id: 'stf-5',
      name: 'মোঃ বিল্লাল হোসেন',
      designation: 'খাদেম ও অফিস সহকারী',
      phone: '01725-991044',
      monthlySalary: 6500,
      joiningDate: `${y - 2}-05-01`,
      leaveQuota: 12,
    },
  ];
}

export function createInitialStaffAttendance(): StaffAttendanceMap {
  const today = getTodayISO();
  const yesterday = getRelativeDayISO(-1);
  const twoDaysAgo = getRelativeDayISO(-2);
  const fiveDaysAgo = getRelativeDayISO(-5);
  return {
    [today]: {
      'stf-1': 'present',
      'stf-2': 'present',
      'stf-3': 'present',
      'stf-4': 'leave',
      'stf-5': 'present',
    },
    [yesterday]: {
      'stf-1': 'present',
      'stf-2': 'present',
      'stf-3': 'present',
      'stf-4': 'present',
      'stf-5': 'present',
    },
    [twoDaysAgo]: {
      'stf-1': 'present',
      'stf-2': 'leave',
      'stf-3': 'present',
      'stf-4': 'present',
      'stf-5': 'present',
    },
    [fiveDaysAgo]: {
      'stf-1': 'present',
      'stf-2': 'present',
      'stf-3': 'present',
      'stf-4': 'present',
      'stf-5': 'leave',
    },
  };
}

export function createInitialSalaryPayments(): SalaryPayment[] {
  const month = getCurrentMonthISO();
  return [
    {
      id: 'sal-1',
      staffId: 'stf-1',
      month,
      amount: 14000,
      method: 'bank',
      date: getRelativeDayISO(-4),
      note: 'চলতি মাসের পূর্ণ সম্মানী',
    },
    {
      id: 'sal-2',
      staffId: 'stf-2',
      month,
      amount: 10500,
      method: 'cash',
      date: getRelativeDayISO(-3),
    },
    {
      id: 'sal-3',
      staffId: 'stf-5',
      month,
      amount: 6500,
      method: 'bkash',
      date: getRelativeDayISO(-1),
    },
  ];
}



