import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  PageBreak,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { saveAs } from 'file-saver';
import type { Language, MadrasahProfile } from '../types';
import { toLocaleDigits, type TranslationDict } from '../i18n';
import type { QpQuestion, QpQuestionPaper } from '../types/questionPaper';
import { sanitizeFilename } from './printExport';

function getFontName(lang: Language | 'mixed'): string {
  if (lang === 'ar') return 'Amiri';
  if (lang === 'en') return 'Plus Jakarta Sans';
  return 'Kalpurush';
}

function hasArabicScript(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text);
}

function makeTextRun(
  text: string,
  opts: { size?: number; bold?: boolean; italics?: boolean; color?: string; font?: string } = {},
): TextRun {
  const chosenFont = hasArabicScript(text) ? 'Amiri' : opts.font || 'Kalpurush';
  return new TextRun({
    text,
    size: opts.size ?? 22, // half-points (22 = 11pt)
    bold: opts.bold ?? false,
    italics: opts.italics ?? false,
    color: opts.color ?? '102A2A',
    font: {
      ascii: chosenFont,
      hAnsi: chosenFont,
      cs: hasArabicScript(text) ? 'Amiri' : chosenFont,
      eastAsia: chosenFont,
    },
    rightToLeft: hasArabicScript(text),
  });
}

function groupBySection(questions: QpQuestion[]): Array<{ sectionName: string; items: QpQuestion[] }> {
  const map = new Map<string, QpQuestion[]>();
  const sorted = [...questions].filter((q) => q.selected).sort((a, b) => a.order - b.order);
  for (const q of sorted) {
    const key = q.sectionName || 'General';
    const arr = map.get(key) ?? [];
    arr.push(q);
    map.set(key, arr);
  }
  return Array.from(map.entries()).map(([sectionName, items]) => ({ sectionName, items }));
}

export async function exportQuestionPaperDocx(params: {
  paper: QpQuestionPaper;
  profile: MadrasahProfile;
  lang: Language;
  t: TranslationDict;
  includeAnswerKey: boolean;
  shareIfSupported?: boolean;
}): Promise<void> {
  const { paper, profile, lang, t, includeAnswerKey, shareIfSupported } = params;
  const paperLang = paper.syllabus.language === 'mixed' ? lang : paper.syllabus.language;
  const font = getFontName(paperLang);
  const isRtl = paperLang === 'ar';
  const madrasahName =
    paperLang === 'ar' ? profile.nameAr : paperLang === 'en' ? profile.nameEn : profile.nameBn;
  const className = t.classes[paper.syllabus.classId];

  const grouped = groupBySection(paper.questions);
  const children: Array<Paragraph | Table> = [];

  // Institutional Exam Header
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      bidirectional: isRtl,
      spacing: { after: 60 },
      children: [makeTextRun(madrasahName, { size: 32, bold: true, color: '0F5C5C', font })],
    }),
  );

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      bidirectional: isRtl,
      spacing: { after: 80 },
      children: [
        makeTextRun(
          includeAnswerKey
            ? `${paper.title} — ${paperLang === 'ar' ? 'نموذج الإجابة للمعلم' : paperLang === 'en' ? 'Teacher Answer Key' : 'শিক্ষকের উত্তরমালা'}`
            : paper.title,
          { size: 26, bold: true, color: '102A2A', font },
        ),
      ],
    }),
  );

  // Exam Metadata Row Table
  const labelYear = paperLang === 'ar' ? 'العام' : paperLang === 'en' ? 'Year' : 'শিক্ষাবর্ষ';
  const labelClass = paperLang === 'ar' ? 'الصف' : paperLang === 'en' ? 'Class' : 'শ্রেণি';
  const labelSubject = paperLang === 'ar' ? 'المادة' : paperLang === 'en' ? 'Subject' : 'বিষয়';
  const labelTime = paperLang === 'ar' ? 'الوقت' : paperLang === 'en' ? 'Time' : 'সময়';
  const labelMarks = paperLang === 'ar' ? 'الدرجة' : paperLang === 'en' ? 'Full Marks' : 'পূর্ণমান';

  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: { style: BorderStyle.SINGLE, size: 8, color: '0F5C5C' },
        bottom: { style: BorderStyle.SINGLE, size: 8, color: '0F5C5C' },
        left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
        right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
        insideHorizontal: { style: BorderStyle.SINGLE, size: 2, color: 'DCEAE7' },
        insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              children: [
                new Paragraph({
                  bidirectional: isRtl,
                  children: [makeTextRun(`${labelClass}: ${className}  |  ${labelSubject}: ${paper.syllabus.subject}`, { size: 20, bold: true, font })],
                }),
              ],
            }),
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              children: [
                new Paragraph({
                  alignment: isRtl ? AlignmentType.LEFT : AlignmentType.RIGHT,
                  bidirectional: isRtl,
                  children: [makeTextRun(`${labelYear}: ${toLocaleDigits(paper.syllabus.academicYear, paperLang)}`, { size: 20, bold: true, font })],
                }),
              ],
            }),
          ],
        }),
        new TableRow({
          children: [
            new TableCell({
              children: [
                new Paragraph({
                  bidirectional: isRtl,
                  children: [makeTextRun(`${labelTime}: ${paper.syllabus.duration}`, { size: 20, font })],
                }),
              ],
            }),
            new TableCell({
              children: [
                new Paragraph({
                  alignment: isRtl ? AlignmentType.LEFT : AlignmentType.RIGHT,
                  bidirectional: isRtl,
                  children: [
                    makeTextRun(`${labelMarks}: ${toLocaleDigits(paper.syllabus.totalMarks, paperLang)}`, { size: 20, bold: true, color: '0F5C5C', font }),
                  ],
                }),
              ],
            }),
          ],
        }),
      ],
    }),
  );

  children.push(new Paragraph({ spacing: { after: 120 }, children: [] }));

  // Sections & Questions
  let runningNum = 1;
  grouped.forEach((group) => {
    const secDef = paper.sections.find((s) => s.name === group.sectionName);
    const secTotal =
      secDef && secDef.requiredCount && secDef.requiredCount < group.items.length
        ? group.items.slice(0, secDef.requiredCount).reduce((sum, q) => sum + q.marks, 0)
        : group.items.reduce((sum, q) => sum + q.marks, 0);

    const optSuffix = secDef?.optionalRule ? ` (${secDef.optionalRule})` : '';

    children.push(
      new Paragraph({
        bidirectional: isRtl,
        spacing: { before: 140, after: 60 },
        border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: '0F5C5C' } },
        children: [
          makeTextRun(`${group.sectionName}${optSuffix}`, { size: 23, bold: true, color: '0F5C5C', font }),
          makeTextRun(`   [${toLocaleDigits(secTotal, paperLang)}]`, { size: 21, bold: true, color: '8F6D2E', font }),
        ],
      }),
    );

    group.items.forEach((q) => {
      const qNum = toLocaleDigits(runningNum, paperLang);
      runningNum += 1;

      children.push(
        new Paragraph({
          bidirectional: isRtl || hasArabicScript(q.questionText),
          spacing: { before: 60, after: 30 },
          children: [
            makeTextRun(`${qNum}. `, { size: 22, bold: true, color: '0F5C5C', font }),
            makeTextRun(q.questionText, { size: 22, font }),
            makeTextRun(`   (${toLocaleDigits(q.marks, paperLang)})`, { size: 20, bold: true, color: '4D6A6A', font }),
          ],
        }),
      );

      // MCQ options
      if (q.type === 'mcq' && q.options && q.options.length > 0) {
        const optionLetters = paperLang === 'bn' ? ['ক', 'খ', 'গ', 'ঘ'] : paperLang === 'ar' ? ['أ', 'ب', 'ج', 'د'] : ['A', 'B', 'C', 'D'];
        children.push(
          new Paragraph({
            bidirectional: isRtl || q.options.some((o) => hasArabicScript(o)),
            indent: { left: isRtl ? 0 : 360, right: isRtl ? 360 : 0 },
            spacing: { after: 30 },
            children: q.options.flatMap((opt, idx) => [
              makeTextRun(`(${optionLetters[idx] || idx + 1}) ${opt}    `, { size: 20, font }),
            ]),
          }),
        );
      }

      // Matching pairs table
      if (q.type === 'matching' && q.matchingPairs && q.matchingPairs.length > 0) {
        children.push(
          new Table({
            width: { size: 90, type: WidthType.PERCENTAGE },
            rows: q.matchingPairs.map(
              (pair, pIdx) =>
                new TableRow({
                  children: [
                    new TableCell({
                      width: { size: 50, type: WidthType.PERCENTAGE },
                      children: [
                        new Paragraph({
                          bidirectional: isRtl,
                          children: [makeTextRun(`${toLocaleDigits(pIdx + 1, paperLang)}. ${pair.left}`, { size: 20, font })],
                        }),
                      ],
                    }),
                    new TableCell({
                      width: { size: 50, type: WidthType.PERCENTAGE },
                      children: [
                        new Paragraph({
                          bidirectional: isRtl,
                          children: [makeTextRun(pair.right, { size: 20, font })],
                        }),
                      ],
                    }),
                  ],
                }),
            ),
          }),
        );
      }

      // Answer ONLY on Teacher Answer Key export (never on student paper!)
      if (includeAnswerKey && q.answer) {
        children.push(
          new Paragraph({
            bidirectional: isRtl || hasArabicScript(q.answer),
            indent: { left: isRtl ? 0 : 360, right: isRtl ? 360 : 0 },
            spacing: { after: 50 },
            children: [
              makeTextRun(
                paperLang === 'ar' ? 'الإجابة: ' : paperLang === 'en' ? 'Answer: ' : 'উত্তর: ',
                { size: 20, bold: true, color: '0F5C5C', font },
              ),
              makeTextRun(q.answer, { size: 20, italics: true, color: '1F4F40', font }),
            ],
          }),
        );
      }
    });
  });

  // Footer note on Teacher Answer Key page
  if (includeAnswerKey) {
    children.push(new Paragraph({ children: [new PageBreak()] }));
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        bidirectional: isRtl,
        children: [
          makeTextRun(
            paperLang === 'ar'
              ? 'ملخص المصادر للمعلم فقط — لا يُرفق مع ورقة الطالب'
              : paperLang === 'en'
                ? 'Source Reference Log (Teachers & Admin Only — Do Not Distribute to Students)'
                : 'উৎস রেফারেন্স তালিকা (শুধু শিক্ষক ও প্রশাসকের জন্য — শিক্ষার্থীদের দেওয়া যাবে না)',
            { size: 22, bold: true, color: '8F6D2E', font },
          ),
        ],
      }),
    );
    paper.questions
      .filter((q) => q.selected)
      .sort((a, b) => a.order - b.order)
      .forEach((q, idx) => {
        children.push(
          new Paragraph({
            bidirectional: isRtl,
            spacing: { before: 30 },
            children: [
              makeTextRun(
                `${toLocaleDigits(idx + 1, paperLang)}. [${q.sourceRef.chapter || '-'} | Pg ${q.sourceRef.pageNo || '-'} | ${q.sourceRef.lesson || '-'}]`,
                { size: 18, color: '4D6A6A', font },
              ),
            ],
          }),
        );
      });
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 }, // A4 portrait in twips
            margin: { top: 720, bottom: 720, left: 720, right: 720 },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const fileName = `${sanitizeFilename(
    `${paper.title}-${includeAnswerKey ? 'answer-key' : 'student-paper'}`,
  )}.docx`;

  if (shareIfSupported && typeof navigator.share === 'function') {
    const file = new File([blob], fileName, {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ title: paper.title, files: [file] });
        return;
      } catch {
        // Fallback to download
      }
    }
  }
  saveAs(blob, fileName);
}
