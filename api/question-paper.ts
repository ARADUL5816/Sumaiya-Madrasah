import { handleQuestionPaperRequest } from '../server/questionPaperHandler.ts';

const ALLOWED_ORIGINS = new Set<string>([
  'https://sumaiya-madrasah.vercel.app',
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
]);

interface VercelReq {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (data: unknown) => void;
  end?: () => void;
  setHeader?: (name: string, value: string) => void;
}

export default async function handler(req: VercelReq, res: VercelRes): Promise<void> {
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

  let parsedBody = req.body;
  if (typeof parsedBody === 'string') {
    try {
      parsedBody = JSON.parse(parsedBody);
    } catch {
      parsedBody = {};
    }
  } else if (typeof Buffer !== 'undefined' && Buffer.isBuffer(parsedBody)) {
    try {
      parsedBody = JSON.parse(parsedBody.toString('utf8'));
    } catch {
      parsedBody = {};
    }
  }

  await handleQuestionPaperRequest(
    {
      method: req.method,
      body: parsedBody,
      headers: req.headers,
      socket: req.socket,
    },
    res,
  );
}
