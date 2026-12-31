import { GoogleGenAI } from '@google/genai';

type SupportedLang = 'bn' | 'ar' | 'en';
type SupportedVoice = 'Charon' | 'Puck' | 'Kore' | 'Fenrir' | 'Zephyr';

const ALLOWED_VOICES = new Set<SupportedVoice>(['Charon', 'Puck', 'Kore', 'Fenrir', 'Zephyr']);

const LANGUAGE_MAP: Record<SupportedLang, { code: string; style: string }> = {
  bn: {
    code: 'bn-BD',
    style:
      'Speak in pure, standard, calm, dignified, and polite Bengali suitable for a respected Islamic Nurani Madrasah announcement to guardians. Use a measured pace, clear pronunciation, natural pauses, and warm respectful tone.',
  },
  ar: {
    code: 'ar-SA',
    style:
      'Speak in clear, classical, calm, dignified, and polite Modern Standard Arabic suitable for an Islamic madrasah announcement to parents. Maintain a measured pace and respectful tone.',
  },
  en: {
    code: 'en-US',
    style:
      'Speak in clear, calm, polite, and dignified English suitable for a school announcement to parents. Maintain a measured pace and warm respectful tone.',
  },
};

const MAX_TEXT_LENGTH = 2500;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;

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
  if (bucket.count >= RATE_LIMIT_MAX_REQUESTS) {
    return false;
  }
  bucket.count += 1;
  return true;
}

// Dedicated module-scope audio client using v1beta as required by Gemini 3.8 TTS models.
let cachedAudioAi: GoogleGenAI | null = null;
let cachedKey = '';

function getAudioAiClient(): GoogleGenAI | null {
  const key = (process.env.GEMINI_API_KEY ?? '').trim().replace(/^["']+|["']+$/g, '');
  if (!key) return null;
  if (cachedAudioAi && cachedKey === key) return cachedAudioAi;
  cachedKey = key;
  cachedAudioAi = new GoogleGenAI({
    apiKey: key,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  return cachedAudioAi;
}

interface VercelRequestLike {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
}

interface VercelResponseLike {
  status: (code: number) => VercelResponseLike;
  json: (data: unknown) => void;
  end?: () => void;
  setHeader?: (name: string, value: string) => void;
}

function getClientIp(req: VercelRequestLike): string {
  const fwd = req.headers?.['x-forwarded-for'];
  const raw = Array.isArray(fwd) ? fwd[0] : fwd;
  if (typeof raw === 'string' && raw.trim()) {
    return raw.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function parseRequestBody(rawBody: unknown): {
  text?: unknown;
  voice?: unknown;
  language?: unknown;
} {
  if (!rawBody) return {};
  if (typeof rawBody === 'string') {
    try {
      const parsed: unknown = JSON.parse(rawBody);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  if (typeof Buffer !== 'undefined' && Buffer.isBuffer(rawBody)) {
    try {
      const parsed: unknown = JSON.parse(rawBody.toString('utf8'));
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  return typeof rawBody === 'object' ? (rawBody as Record<string, unknown>) : {};
}

const ALLOWED_ORIGINS = new Set<string>([
  'https://sumaiya-madrasah.vercel.app',
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
]);

export default async function handler(
  req: VercelRequestLike,
  res: VercelResponseLike,
): Promise<void> {
  const originHeader = req.headers?.origin;
  const origin = Array.isArray(originHeader) ? originHeader[0] : originHeader;
  if (typeof origin === 'string' && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader?.('Access-Control-Allow-Origin', origin);
    res.setHeader?.('Vary', 'Origin');
    res.setHeader?.('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader?.('Access-Control-Allow-Headers', 'Content-Type');
  }

  if (req.method === 'OPTIONS') {
    res.status(204);
    if (res.end) res.end();
    else res.json({});
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader?.('Allow', 'POST, OPTIONS');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const clientIp = getClientIp(req);
  if (!checkRateLimit(clientIp)) {
    res.status(429).json({
      error: 'Too many voice generation requests. Please wait a minute and try again.',
    });
    return;
  }

  const audioAi = getAudioAiClient();
  if (!audioAi) {
    res.status(503).json({
      error: 'Voice generation service is not configured yet.',
      code: 'MISSING_API_KEY',
    });
    return;
  }

  const body = parseRequestBody(req.body);

  const rawText = typeof body.text === 'string' ? body.text.trim() : '';
  if (!rawText) {
    res.status(400).json({ error: 'Text is required to generate voice audio.' });
    return;
  }
  if (rawText.length > MAX_TEXT_LENGTH) {
    res.status(400).json({
      error: `Text is too long (maximum ${MAX_TEXT_LENGTH} characters).`,
    });
    return;
  }

  const requestedVoice = typeof body.voice === 'string' ? body.voice.trim() : 'Charon';
  const voice: SupportedVoice = ALLOWED_VOICES.has(requestedVoice as SupportedVoice)
    ? (requestedVoice as SupportedVoice)
    : 'Charon';

  const rawLang = typeof body.language === 'string' ? body.language.trim() : 'bn';
  const langKey: SupportedLang = rawLang === 'ar' || rawLang === 'en' ? rawLang : 'bn';
  const langMeta = LANGUAGE_MAP[langKey];

  try {
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text: rawText,
          annotations: [
            {
              type: 'speech_metadata',
              style: langMeta.style,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: langMeta.code,
            voice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({
        error: 'The voice service did not return audio data. Please try again.',
      });
      return;
    }

    res.status(200).json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || 'audio/wav',
      voice,
      language: langKey,
    });
  } catch (err: unknown) {
    const errObj = err as { status?: number; statusCode?: number; body?: unknown; message?: string };
    const statusCandidate = Number(errObj?.status ?? errObj?.statusCode ?? 500);
    const httpStatus =
      Number.isInteger(statusCandidate) && statusCandidate >= 400 && statusCandidate < 600
        ? statusCandidate
        : 500;
    const rawMsg =
      err instanceof Error ? err.message : 'Unable to generate voice audio right now.';
    const bodyText = typeof errObj?.body === 'string' ? errObj.body : '';
    const combined = `${rawMsg}\n${bodyText}`;
    console.error('[TTS API] Generation failed:', httpStatus, rawMsg);

    if (
      /API_KEY_INVALID|API key not valid|API key expired|INVALID_API_KEY/i.test(combined)
    ) {
      res.status(400).json({
        error: 'The configured Gemini API key is invalid. Please update GEMINI_API_KEY and redeploy.',
        code: 'INVALID_API_KEY',
      });
      return;
    }
    if (httpStatus === 401 || httpStatus === 403 || /PERMISSION_DENIED/i.test(combined)) {
      res.status(httpStatus).json({
        error: 'Voice API key permission error. Please check GEMINI_API_KEY settings.',
        code: 'PERMISSION_DENIED',
      });
      return;
    }
    if (httpStatus === 429 || /RESOURCE_EXHAUSTED/i.test(combined)) {
      res.status(429).json({
        error: 'Voice generation quota reached. Please try again shortly.',
        code: 'RESOURCE_EXHAUSTED',
      });
      return;
    }
    if (httpStatus === 404 || /NOT_FOUND/i.test(combined)) {
      res.status(404).json({
        error: 'Voice model is temporarily unavailable.',
        code: 'MODEL_NOT_FOUND',
      });
      return;
    }

    // Safely extract a short upstream reason if it is a 400 argument error (no keys/secrets).
    let safeReason = '';
    if (httpStatus === 400 && bodyText) {
      try {
        const parsed: unknown = JSON.parse(bodyText);
        const first = Array.isArray(parsed) ? parsed[0] : parsed;
        const msg = (first as { error?: { message?: unknown } })?.error?.message;
        if (typeof msg === 'string' && msg.length <= 160 && !/AIza|sk-|key=/i.test(msg)) {
          safeReason = msg;
        }
      } catch {
        // Ignore non-JSON body
      }
    }

    res.status(httpStatus).json({
      error: safeReason || 'Unable to generate voice audio right now. Please try again.',
      code: httpStatus === 400 ? 'INVALID_REQUEST' : 'TTS_ERROR',
    });
  }
}
