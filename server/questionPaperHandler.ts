import { GoogleGenAI } from '@google/genai';

export interface MinimalQpRequest {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
}

export interface MinimalQpResponse {
  status: (code: number) => MinimalQpResponse;
  json: (data: unknown) => void;
  setHeader?: (name: string, value: string) => void;
}

const ALLOWED_MEDIA_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const MAX_BASE64_CHARS = 18_000_000; // ~13.5 MB binary file safely under server cap
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 25;
const ipBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const bucket = ipBuckets.get(ip);
  if (!bucket || now >= bucket.resetAt) {
    ipBuckets.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    if (ipBuckets.size > 500) {
      for (const [k, v] of ipBuckets.entries()) {
        if (now >= v.resetAt) ipBuckets.delete(k);
      }
    }
    return true;
  }
  if (bucket.count >= RATE_LIMIT_MAX_REQUESTS) return false;
  bucket.count += 1;
  return true;
}

function getClientIp(req: MinimalQpRequest): string {
  const fwd = req.headers?.['x-forwarded-for'];
  const raw = Array.isArray(fwd) ? fwd[0] : fwd;
  if (typeof raw === 'string' && raw.trim()) {
    return raw.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

let cachedAi: GoogleGenAI | null = null;
let cachedKey = '';

function getAiClient(): GoogleGenAI | null {
  const key = (process.env.GEMINI_API_KEY ?? '').trim().replace(/^["']+|["']+$/g, '');
  if (!key) return null;
  if (cachedAi && cachedKey === key) return cachedAi;
  cachedKey = key;
  cachedAi = new GoogleGenAI({
    apiKey: key,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  return cachedAi;
}

function sanitizeBase64Payload(raw: string): string {
  const idx = raw.indexOf(',');
  const cleaned = idx >= 0 ? raw.slice(idx + 1) : raw;
  return cleaned.replace(/\s+/g, '');
}

function normalizeMime(raw: string): string {
  const m = raw.trim().toLowerCase();
  if (m === 'image/jpg') return 'image/jpeg';
  return m;
}

function isRetryableStatus(status: number, combined: string): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504 || /UNAVAILABLE|DEADLINE_EXCEEDED/i.test(combined);
}

async function runWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastErr = err;
      const errObj = err as { status?: number; statusCode?: number; body?: unknown; message?: string };
      const status = Number(errObj?.status ?? errObj?.statusCode ?? 0);
      const bodyStr = typeof errObj?.body === 'string' ? errObj.body : '';
      const combined = `${errObj?.message ?? ''}\n${bodyStr}`;
      if (attempt < maxRetries && isRetryableStatus(status, combined)) {
        const waitMs = 900 * Math.pow(2, attempt);
        await new Promise((r) => setTimeout(r, waitMs));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

function extractJsonObject(raw: string | undefined): unknown {
  if (!raw) throw new Error('Empty response from AI model.');
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    const startObj = candidate.indexOf('{');
    const endObj = candidate.lastIndexOf('}');
    if (startObj >= 0 && endObj > startObj) {
      return JSON.parse(candidate.slice(startObj, endObj + 1));
    }
    throw new Error('AI returned malformed JSON. Please retry.');
  }
}

async function handleOcr(ai: GoogleGenAI, body: Record<string, unknown>) {
  const mimeRaw = typeof body.mimeType === 'string' ? body.mimeType : '';
  const mimeType = normalizeMime(mimeRaw);
  const dataRaw = typeof body.dataBase64 === 'string' ? body.dataBase64 : '';
  const base64 = sanitizeBase64Payload(dataRaw);
  const languageHint = typeof body.language === 'string' ? body.language : 'bn';
  const pageLabel = typeof body.pageNo === 'string' ? body.pageNo.slice(0, 40) : '';

  if (!ALLOWED_MEDIA_MIMES.has(mimeType)) {
    throw Object.assign(new Error('Unsupported file format. Upload JPG, PNG, WebP, or PDF.'), { status: 400 });
  }
  if (!base64 || base64.length > MAX_BASE64_CHARS) {
    throw Object.assign(new Error('File is empty or too large (max ~13 MB per file).'), { status: 400 });
  }

  const inputType = mimeType === 'application/pdf' ? 'document' : 'image';
  const prompt = [
    `Perform strictly verbatim OCR extraction on this Madrasah textbook ${mimeType === 'application/pdf' ? 'PDF document' : 'page image'}.`,
    `Language hint: ${languageHint}. ${pageLabel ? `Page hint: ${pageLabel}.` : ''}`,
    `CRITICAL RULES:`,
    `1. Preserve EVERY exact word, spelling, Bengali conjunct (যুক্তাক্ষর), English word, number, math operator/fraction, poem stanza line breaks, definitions, and examples.`,
    `2. For Arabic text: preserve ALL harakat / diacritics (فَتْحَة, كَسْرَة, ضَمَّة, سُكُون, شَدَّة, تَنْوِين) accurately as printed.`,
    `3. NEVER rewrite, summarize, improve, or guess unclear/blurry/cut-off text. Mark unreadable spots verbatim as [অস্পষ্ট] and list them in unclearSegments.`,
    `4. Separate sections cleanly with line breaks.`,
  ].join('\n');

  const interaction = await runWithRetry(() =>
    ai.interactions.create({
      model: 'gemini-helium',
      input: [
        {
          type: inputType,
          mime_type: mimeType,
          data: base64,
        },
        {
          type: 'text',
          text: prompt,
        },
      ],
      system_instruction:
        'You are a precision multilingual OCR engine specialized in Bangladeshi Nurani Madrasah textbooks (Bengali, Arabic with full Harakat, English, Mathematics). Never fabricate unreadable words.',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            extractedText: { type: 'string' },
            unclearSegments: {
              type: 'array',
              items: { type: 'string' },
            },
            detectedLanguage: { type: 'string', enum: ['bn', 'ar', 'en', 'mixed'] },
            confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
            hasHarakat: { type: 'boolean' },
            chapterHint: { type: 'string' },
            pageNumberHint: { type: 'string' },
          },
          required: ['extractedText', 'unclearSegments', 'detectedLanguage', 'confidence', 'hasHarakat'],
        },
      },
      generation_config: { thinking_level: 'low' },
      store: false,
    }),
  );

  return extractJsonObject(interaction.output_text);
}

async function handleAnalyzeReference(ai: GoogleGenAI, body: Record<string, unknown>) {
  const mimeRaw = typeof body.mimeType === 'string' ? body.mimeType : '';
  const mimeType = mimeRaw ? normalizeMime(mimeRaw) : '';
  const dataRaw = typeof body.dataBase64 === 'string' ? body.dataBase64 : '';
  const base64 = dataRaw ? sanitizeBase64Payload(dataRaw) : '';
  const pastedText = typeof body.pastedText === 'string' ? body.pastedText.trim().slice(0, 20000) : '';
  const subject = typeof body.subject === 'string' ? body.subject.slice(0, 100) : '';
  const className = typeof body.className === 'string' ? body.className.slice(0, 80) : '';

  const inputs: Array<
    | { type: 'image' | 'document'; mime_type: string; data: string }
    | { type: 'text'; text: string }
  > = [];

  if (base64 && mimeType) {
    if (!ALLOWED_MEDIA_MIMES.has(mimeType)) {
      throw Object.assign(new Error('Unsupported reference file type. Use JPG, PNG, WebP, or PDF.'), { status: 400 });
    }
    if (base64.length > MAX_BASE64_CHARS) {
      throw Object.assign(new Error('Reference file is too large (max ~13 MB).'), { status: 400 });
    }
    inputs.push({
      type: mimeType === 'application/pdf' ? 'document' : 'image',
      mime_type: mimeType,
      data: base64,
    });
  } else if (!pastedText) {
    throw Object.assign(new Error('Please upload a previous question paper image/PDF or paste its text.'), { status: 400 });
  }

  inputs.push({
    type: 'text',
    text: [
      `Analyze this previous Madrasah exam question paper (${className} ${subject}) to extract a reusable Reference Exam Template.`,
      pastedText ? `\nPasted reference paper text:\n${pastedText}\n` : '',
      `Map each section's questionType strictly to one of:`,
      `mcq, fill_blank, true_false, short, one_word, qa, descriptive, essay, creative, matching, word_meaning, sentence_making, translation, arabic_ibarat, grammar, math_problem, poem_explanation.`,
      `Extract: totalMarks, duration, languageStyle, presentationStyle, difficultyProfile (easy|medium|hard|mixed), sections[] (name, questionType, count, marksPerQuestion, optionalRule, requiredCount), and avoidQuestions[] (brief question prompts so future exams do NOT repeat exact old questions verbatim).`,
    ].join('\n'),
  });

  const interaction = await runWithRetry(() =>
    ai.interactions.create({
      model: 'gemini-helium',
      input: inputs,
      system_instruction:
        'You are an experienced Madrasah examination controller who extracts exact structural patterns and marks distributions from past exam papers without copying them verbatim in future papers.',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            totalMarks: { type: 'number' },
            duration: { type: 'string' },
            languageStyle: { type: 'string' },
            presentationStyle: { type: 'string' },
            difficultyProfile: { type: 'string', enum: ['easy', 'medium', 'hard', 'mixed'] },
            sections: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  questionType: {
                    type: 'string',
                    enum: [
                      'mcq', 'fill_blank', 'true_false', 'short', 'one_word', 'qa',
                      'descriptive', 'essay', 'creative', 'matching', 'word_meaning',
                      'sentence_making', 'translation', 'arabic_ibarat', 'grammar',
                      'math_problem', 'poem_explanation',
                    ],
                  },
                  count: { type: 'integer' },
                  marksPerQuestion: { type: 'number' },
                  requiredCount: { type: 'integer' },
                  optionalRule: { type: 'string' },
                },
                required: ['name', 'questionType', 'count', 'marksPerQuestion'],
              },
            },
            avoidQuestions: {
              type: 'array',
              items: { type: 'string' },
            },
          },
          required: ['title', 'totalMarks', 'duration', 'languageStyle', 'presentationStyle', 'difficultyProfile', 'sections', 'avoidQuestions'],
        },
      },
      generation_config: { thinking_level: 'medium' },
      store: false,
    }),
  );

  return extractJsonObject(interaction.output_text);
}

async function handleGenerateQuestions(ai: GoogleGenAI, body: Record<string, unknown>) {
  const syllabus = (body.syllabus && typeof body.syllabus === 'object' ? body.syllabus : {}) as Record<string, unknown>;
  const sources = Array.isArray(body.sources) ? body.sources : [];
  const requestedSections = Array.isArray(body.sections) ? body.sections : [];
  const difficulty = typeof body.difficulty === 'string' ? body.difficulty : 'mixed';
  const referenceMode = typeof body.referenceMode === 'string' ? body.referenceMode : 'custom_structure';
  const referenceTemplate = body.referenceTemplate && typeof body.referenceTemplate === 'object' ? body.referenceTemplate : null;
  const regenerateHint = typeof body.regenerateHint === 'string' ? body.regenerateHint.slice(0, 400) : '';

  if (sources.length === 0) {
    throw Object.assign(new Error('No verified source text provided. Please verify OCR text first.'), { status: 400 });
  }
  if (requestedSections.length === 0) {
    throw Object.assign(new Error('Please specify at least one question section and count.'), { status: 400 });
  }

  const compactSources = sources.slice(0, 30).map((s: unknown, i: number) => {
    const obj = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>;
    return {
      sourceId: typeof obj.id === 'string' ? obj.id : `src-${i + 1}`,
      chapter: typeof obj.chapter === 'string' ? obj.chapter : '',
      pageNo: typeof obj.pageNo === 'string' ? obj.pageNo : '',
      lesson: typeof obj.lesson === 'string' ? obj.lesson : '',
      text: typeof obj.extractedText === 'string' ? obj.extractedText.slice(0, 6000) : '',
    };
  });

  const prompt = [
    `Generate exam questions STRICTLY from the verified textbook source content provided below.`,
    `Madrasah: হযরত সুমাইয়া (রা.) নূরানী মাদরাসা`,
    `Syllabus Metadata: ${JSON.stringify(syllabus)}`,
    `Difficulty Mode: ${difficulty}`,
    `Reference Pattern Mode: ${referenceMode}`,
    referenceTemplate ? `Reference Template (follow section order, tone, and presentation; DO NOT repeat avoidQuestions verbatim!): ${JSON.stringify(referenceTemplate)}` : '',
    `Requested Sections & Exact Counts: ${JSON.stringify(requestedSections)}`,
    regenerateHint ? `Teacher Regeneration Note: ${regenerateHint}` : '',
    `\nVERIFIED TEXTBOOK SOURCES:\n${compactSources.map((s) => `[SOURCE id=${s.sourceId} | Chapter=${s.chapter} | Page=${s.pageNo} | Lesson=${s.lesson}]\n${s.text}`).join('\n\n---\n\n')}`,
    `\nSTRICT GENERATION RULES:`,
    `1. ONLY ask questions whose answers exist in the verified textbook sources above. Never go outside the syllabus!`,
    `2. Match the requested language (${String(syllabus.language || 'bn')}). Preserve Arabic harakat accurately for Arabic words/verses/ibarat.`,
    `3. If the source lacks sufficient distinct material for the requested count, DO NOT pad with repetitive/paraphrased duplicates — generate only what the source genuinely supports and explain clearly in insufficientSourceWarnings[].`,
    `4. For MCQ: provide exactly 4 clear options in options[] and specify the correct option text/letter in answer.`,
    `5. For matching: provide matchingPairs[] with left and right strings (3–5 pairs).`,
    `6. Always populate sourceRef (sourceId, chapter, pageNo, lesson, short excerpt from source text).`,
    `7. Balance knowledge, comprehension, and application appropriate for the class level.`,
    `8. Be conservative on qualityStatus: mark 'needs_review' if ambiguous or partial; 'source_missing' if uncertain.`,
  ].filter(Boolean).join('\n');

  const interaction = await runWithRetry(() =>
    ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction:
        'You are a senior Bangladeshi Nurani Madrasah head examiner and curriculum expert fluent in Bangla, Arabic (with accurate Harakat), English, and Mathematics. Strictly adhere to verified source material and never hallucinate facts outside the syllabus.',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  type: {
                    type: 'string',
                    enum: [
                      'mcq', 'fill_blank', 'true_false', 'short', 'one_word', 'qa',
                      'descriptive', 'essay', 'creative', 'matching', 'word_meaning',
                      'sentence_making', 'translation', 'arabic_ibarat', 'grammar',
                      'math_problem', 'poem_explanation',
                    ],
                  },
                  sectionName: { type: 'string' },
                  questionText: { type: 'string' },
                  options: { type: 'array', items: { type: 'string' } },
                  matchingPairs: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        left: { type: 'string' },
                        right: { type: 'string' },
                      },
                      required: ['left', 'right'],
                    },
                  },
                  answer: { type: 'string' },
                  marks: { type: 'number' },
                  difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'] },
                  sourceRef: {
                    type: 'object',
                    properties: {
                      sourceId: { type: 'string' },
                      chapter: { type: 'string' },
                      pageNo: { type: 'string' },
                      lesson: { type: 'string' },
                      excerpt: { type: 'string' },
                    },
                    required: ['chapter', 'pageNo', 'lesson'],
                  },
                  qualityStatus: { type: 'string', enum: ['verified', 'needs_review', 'source_missing'] },
                  qualityNotes: { type: 'array', items: { type: 'string' } },
                },
                required: ['type', 'sectionName', 'questionText', 'answer', 'marks', 'difficulty', 'sourceRef', 'qualityStatus', 'qualityNotes'],
              },
            },
            insufficientSourceWarnings: { type: 'array', items: { type: 'string' } },
          },
          required: ['questions', 'insufficientSourceWarnings'],
        },
      },
      generation_config: { thinking_level: 'medium' },
      store: false,
    }),
  );

  return extractJsonObject(interaction.output_text);
}

async function handleQualityCheck(ai: GoogleGenAI, body: Record<string, unknown>) {
  const questions = Array.isArray(body.questions) ? body.questions : [];
  const sources = Array.isArray(body.sources) ? body.sources : [];
  const syllabus = body.syllabus && typeof body.syllabus === 'object' ? body.syllabus : {};
  const targetTotalMarks = Number(body.totalMarks || 0);

  if (questions.length === 0) {
    throw Object.assign(new Error('No questions to check.'), { status: 400 });
  }

  const compactSources = sources.slice(0, 30).map((s: unknown) => {
    const obj = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>;
    return `[Ch=${String(obj.chapter || '')} Pg=${String(obj.pageNo || '')}]\n${String(obj.extractedText || '').slice(0, 4000)}`;
  }).join('\n---\n');

  const compactQuestions = questions.map((q: unknown, i: number) => {
    const obj = (q && typeof q === 'object' ? q : {}) as Record<string, unknown>;
    return {
      index: i,
      id: obj.id,
      type: obj.type,
      marks: obj.marks,
      questionText: obj.questionText,
      options: obj.options,
      answer: obj.answer,
      sourceRef: obj.sourceRef,
    };
  });

  const prompt = [
    `Perform a strict 10-point examination quality audit on these questions against the syllabus and verified source text.`,
    `Syllabus: ${JSON.stringify(syllabus)} | Target Total Marks: ${targetTotalMarks}`,
    `10 CHECKS: (1) spelling, (2) sentence clarity, (3) answer exists in source text, (4) duplicates, (5) question marks valid, (6) total marks consistency, (7) difficulty fits class level, (8) stays inside syllabus, (9) Arabic harakat & wording accuracy, (10) ambiguous/multiple possible answers.`,
    `\nVERIFIED SOURCES:\n${compactSources}`,
    `\nQUESTIONS TO AUDIT:\n${JSON.stringify(compactQuestions)}`,
  ].join('\n');

  const interaction = await runWithRetry(() =>
    ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction:
        'You are a strict exam QA reviewer. Flag every real issue concisely in the paper language (prefer Bengali when Bengali exam). Never claim 100% perfection.',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            results: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  qualityStatus: { type: 'string', enum: ['verified', 'needs_review', 'source_missing'] },
                  qualityNotes: { type: 'array', items: { type: 'string' } },
                },
                required: ['id', 'qualityStatus', 'qualityNotes'],
              },
            },
            summary: { type: 'string' },
          },
          required: ['results', 'summary'],
        },
      },
      generation_config: { thinking_level: 'low' },
      store: false,
    }),
  );

  return extractJsonObject(interaction.output_text);
}

export async function handleQuestionPaperRequest(
  req: MinimalQpRequest,
  res: MinimalQpResponse,
): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader?.('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const clientIp = getClientIp(req);
  if (!checkRateLimit(clientIp)) {
    res.status(429).json({
      error: 'Too many requests. Please wait a minute and try again.',
      code: 'RATE_LIMITED',
    });
    return;
  }

  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error: 'AI question paper service is not configured yet.',
      code: 'MISSING_API_KEY',
    });
    return;
  }

  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const action = typeof body.action === 'string' ? body.action.trim() : '';

  try {
    let data: unknown;
    if (action === 'ocr') {
      data = await handleOcr(ai, body);
    } else if (action === 'analyze_reference') {
      data = await handleAnalyzeReference(ai, body);
    } else if (action === 'generate_questions') {
      data = await handleGenerateQuestions(ai, body);
    } else if (action === 'quality_check') {
      data = await handleQualityCheck(ai, body);
    } else {
      res.status(400).json({ error: 'Unknown action. Use ocr, analyze_reference, generate_questions, or quality_check.' });
      return;
    }

    res.status(200).json({ ok: true, action, data });
  } catch (err: unknown) {
    const errObj = err as { status?: number; statusCode?: number; body?: unknown; message?: string };
    const statusCandidate = Number(errObj?.status ?? errObj?.statusCode ?? 500);
    const httpStatus =
      Number.isInteger(statusCandidate) && statusCandidate >= 400 && statusCandidate < 600
        ? statusCandidate
        : 500;
    const rawMsg = err instanceof Error ? err.message : 'AI service error.';
    const bodyText = typeof errObj?.body === 'string' ? errObj.body : '';
    const combined = `${rawMsg}\n${bodyText}`;
    console.error(`[QP API:${action}]`, httpStatus, rawMsg);

    if (/API_KEY_INVALID|API key not valid|API key expired|INVALID_API_KEY/i.test(combined)) {
      res.status(400).json({
        error: 'The configured Gemini API key is invalid. Please check Settings > Secrets.',
        code: 'INVALID_API_KEY',
      });
      return;
    }
    if (httpStatus === 401 || httpStatus === 403 || /PERMISSION_DENIED/i.test(combined)) {
      res.status(httpStatus).json({
        error: 'API key permission error. Please check Settings > Secrets.',
        code: 'PERMISSION_DENIED',
      });
      return;
    }
    if (httpStatus === 429 || /RESOURCE_EXHAUSTED/i.test(combined)) {
      res.status(429).json({
        error: 'AI quota limit reached. Please wait briefly or review Settings > Secrets.',
        code: 'RESOURCE_EXHAUSTED',
      });
      return;
    }

    res.status(httpStatus).json({
      error: rawMsg.slice(0, 220),
      code: 'QP_AI_ERROR',
    });
  }
}
