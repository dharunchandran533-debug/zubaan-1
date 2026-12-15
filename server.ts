import 'dotenv/config';
import crypto from 'crypto';
import dns from 'dns';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import {
  GoogleGenAI,
  Modality,
  Type,
  type FunctionDeclaration,
  type LiveServerMessage,
} from '@google/genai';
import { FastVectorStore, type VectorDocCategory } from './server/vectorStore.ts';
import {
  getTamilSpeechCatalogSnapshot,
  resolveTamilSpeech,
  type TamilSpeechParams,
} from './server/tamilSpeech.ts';
import { checkTextSafetyGuardrail } from './src/utils/guardrails.ts';

dns.setDefaultResultOrder('ipv4first');

async function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  message: string
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(message)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

const LANGUAGE_NAMES: Record<string, string> = {
  hi: 'Hindi (spoken conversational Hindi)',
  ta: 'Tamil (spoken conversational Tamil)',
  te: 'Telugu (spoken conversational Telugu)',
  bn: 'Bengali (spoken conversational Bengali)',
  en: 'Indian English (simple, warm, easy to understand)',
};

const navigateToScreenDeclaration: FunctionDeclaration = {
  name: 'navigateToScreen',
  description:
    'Navigate the Zubaan app UI directly to a requested screen when the user asks to open a page or feature (for example "open speak option", "open terms and conditions", "open read back", "open verification", "open sealed card", "open check in", "open dispute", "open wage ledger / financial dashboard", "open helper view", or "open keypad / IVR mode").',
  parameters: {
    type: Type.OBJECT,
    properties: {
      screen: {
        type: Type.STRING,
        description:
          'Target screen ID. Use: "language" (language selection / start), "deal" (speak option / speak deal / microphone recording), "terms" (terms and conditions / agreed terms / check terms), "readback" (read-back / Sari-Thappu or Haan-Nahi confirmation), "verify" (4-digit code verification), "seal" (sealed evidence card / SHA-256 record), "checkin" (daily & weekly check-in tracker), "dispute" (dispute / I was not paid / settlement), "finance" (digital wage ledger / financial dashboard / cash or UPI records / PDF proof / discrepancy check), "helper" (legal-aid helper desk / complaint letter), "keypad" (feature-phone IVR & keypad simulator).',
        enum: [
          'language',
          'deal',
          'terms',
          'readback',
          'verify',
          'seal',
          'checkin',
          'dispute',
          'finance',
          'helper',
          'keypad',
        ],
      },
      reason: {
        type: Type.STRING,
        description: 'Short label of what the user asked to open.',
      },
    },
    required: ['screen'],
  },
};

const setUserLanguageDeclaration: FunctionDeclaration = {
  name: 'setUserLanguage',
  description:
    'Switch the active worker language in the app when the user asks to use Hindi, Tamil, Telugu, Bengali, or English.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      language: {
        type: Type.STRING,
        enum: ['hi', 'ta', 'te', 'bn', 'en'],
        description: 'Language code: hi, ta, te, bn, or en.',
      },
    },
    required: ['language'],
  },
};

const useSampleDealDeclaration: FunctionDeclaration = {
  name: 'useSampleDeal',
  description:
    'Open the Speak Deal screen and load the Hindi sample work agreement when the user asks to load or try the sample deal.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      scenario: {
        type: Type.STRING,
        enum: ['naka', 'domestic'],
        description: 'Optional scenario choice.',
      },
    },
  },
};

const updateDealTermsDeclaration: FunctionDeclaration = {
  name: 'updateDealTerms',
  description:
    'Record and update the Zubaan agreement dashboard fields whenever the user mentions or updates any work deal details such as work type, location/place, daily rate in rupees, number of days, advance, payday, or work timings/hours. Call this immediately whenever deal details are spoken.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      workType: {
        type: Type.STRING,
        description:
          'Type of work, e.g. Masonry, Painting, Domestic work, Site work, Office helper.',
      },
      place: {
        type: Type.STRING,
        description:
          'Work location or address, e.g. State Bank Colony, Indira Nagar.',
      },
      dailyRate: {
        type: Type.NUMBER,
        description: 'Daily pay rate in Indian Rupees, e.g. 200 or 600.',
      },
      days: {
        type: Type.NUMBER,
        description: 'Total number of work days, e.g. 10.',
      },
      advance: {
        type: Type.NUMBER,
        description: 'Advance amount in Indian Rupees, e.g. 0 or 2000.',
      },
      payday: {
        type: Type.STRING,
        description:
          'Payment schedule or payday, e.g. Every Saturday, Daily, Weekly, After 10 days.',
      },
      timings: {
        type: Type.STRING,
        description:
          'Work timings and daily hours, e.g. Flexible 10 AM to 6 PM (6 hours/day).',
      },
      spokenSummary: {
        type: Type.STRING,
        description:
          'Concise 1-sentence summary of the spoken deal details to log in the transcript.',
      },
      openTermsScreen: {
        type: Type.BOOLEAN,
        description:
          'Set to true to immediately display the updated Terms dashboard cards on screen.',
      },
    },
  },
};

async function startServer() {
  const app = express();
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });
  app.use(express.json({ limit: '10mb' }));

  // Clean JSON 400 error on malformed JSON request bodies
  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
        res.status(400).json({ error: 'Malformed JSON request body.' });
        return;
      }
      next(err);
    }
  );

  // Lazy-initialized module-scope Gemini clients (reused across requests)
  let cachedApiKey: string | null = null;
  let sharedAi: GoogleGenAI | null = null;
  let sharedBetaAi: GoogleGenAI | null = null;

  const getAiClients = () => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
    if (cachedApiKey !== apiKey || !sharedAi || !sharedBetaAi) {
      cachedApiKey = apiKey;
      sharedAi = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: { 'User-Agent': 'aistudio-build' },
        },
      });
      sharedBetaAi = new GoogleGenAI({
        apiKey,
        apiVersion: 'v1beta',
        httpOptions: {
          headers: { 'User-Agent': 'aistudio-build' },
        },
      });
    }
    return { ai: sharedAi, betaAi: sharedBetaAi };
  };

  app.get('/api/live/status', (_req, res) => {
    const key = process.env.GEMINI_API_KEY?.trim();
    res.json({
      configured: Boolean(key && key !== 'MY_GEMINI_API_KEY'),
      model: 'gemini-4-live',
    });
  });

  // ------------------------------------------------------------------
  // Backend Pre-Translated Pure-Tamil Speech Catalog & Resolver (ta)
  // ------------------------------------------------------------------
  app.get('/api/tamil-speech/catalog', (_req, res) => {
    res.json(getTamilSpeechCatalogSnapshot());
  });

  app.post('/api/tamil-speech/resolve', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const speechKey =
      typeof body.speechKey === 'string' ? body.speechKey.trim().slice(0, 120) : undefined;
    const rawText =
      typeof body.text === 'string' ? body.text.trim() : '';
    const speechParams =
      body.speechParams && typeof body.speechParams === 'object' && !Array.isArray(body.speechParams)
        ? (body.speechParams as TamilSpeechParams)
        : undefined;

    if (!speechKey && !rawText) {
      res.status(400).json({ error: 'Either speechKey or text is required.' });
      return;
    }
    if (rawText.length > 2500) {
      res.status(400).json({ error: 'Text exceeds maximum length of 2500 characters.' });
      return;
    }

    const resolved = resolveTamilSpeech({
      key: speechKey,
      params: speechParams,
      text: rawText,
    });
    res.json({ ok: true, ...resolved });
  });

  const ttsCache = new Map<string, string>();
  app.post('/api/tts', async (req, res) => {
    const clients = getAiClients();
    if (!clients) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not set. Add GEMINI_API_KEY to your environment or .env to enable regional TTS.',
      });
      return;
    }

    const rawText =
      typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const speechKey =
      typeof req.body?.speechKey === 'string'
        ? req.body.speechKey.trim().slice(0, 120)
        : undefined;
    const speechParams =
      req.body?.speechParams &&
      typeof req.body.speechParams === 'object' &&
      !Array.isArray(req.body.speechParams)
        ? (req.body.speechParams as TamilSpeechParams)
        : undefined;
    const langRaw =
      typeof req.body?.lang === 'string' ? req.body.lang.trim() : 'en';
    const lang = LANGUAGE_NAMES[langRaw] ? langRaw : 'en';

    if (!rawText && !(lang === 'ta' && speechKey)) {
      res.status(400).json({ error: 'Text is required for speech synthesis.' });
      return;
    }
    if (rawText.length > 2500) {
      res.status(400).json({ error: 'Text exceeds maximum length of 2500 characters.' });
      return;
    }

    const tamilResolved =
      lang === 'ta'
        ? resolveTamilSpeech({
            key: speechKey,
            params: speechParams,
            text: rawText,
          })
        : null;

    const text = (tamilResolved ? tamilResolved.tamilText : rawText).slice(0, 1500);
    const ttsSafety = checkTextSafetyGuardrail(text);
    if (!ttsSafety.safe) {
      res.status(400).json({ error: ttsSafety.reason || 'Blocked by AI safety guardrail.' });
      return;
    }

    const cacheKey = `${lang}:${text}`;
    const cached = ttsCache.get(cacheKey);
    if (cached) {
      res.json({
        audioBase64: cached,
        mimeType: 'audio/wav',
        cached: true,
        resolvedText: text,
        ...(tamilResolved ? { tamilSource: tamilResolved.source, tamilKey: tamilResolved.key } : {}),
      });
      return;
    }

    try {
      const langName = LANGUAGE_NAMES[lang] || 'English';
      const stylePrompt =
        lang === 'ta'
          ? 'Warm, natural native Tamil speaker reading slowly and clearly in pure Tamil only with zero English accent'
          : `Warm, clear native ${langName} speaker reading slowly for low-literacy listeners`;

      const response = await withTimeout(
        clients.betaAi.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text,
                  speechMetadata: {
                    style: stylePrompt,
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: 'Kore' },
              },
            },
          },
        }),
        15000,
        'TTS request timed out.'
      );

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

      if (!base64Audio) {
        res.status(502).json({ error: 'No audio returned by TTS model.' });
        return;
      }

      if (ttsCache.size >= 80) {
        const oldestKey = ttsCache.keys().next().value;
        if (oldestKey) ttsCache.delete(oldestKey);
      }
      ttsCache.set(cacheKey, base64Audio);

      res.json({
        audioBase64: base64Audio,
        mimeType: 'audio/wav',
        resolvedText: text,
        ...(tamilResolved ? { tamilSource: tamilResolved.source, tamilKey: tamilResolved.key } : {}),
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'TTS generation failed.';
      res.status(500).json({ error: msg });
    }
  });

  const ALLOWED_SCHEME_MIME_TYPES = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'application/pdf',
    'text/plain',
    'application/json',
  ]);

  app.post('/api/extract-scheme-doc', async (req, res) => {
    const clients = getAiClients();
    if (!clients) {
      res.status(503).json({
        errorCode: 'NO_API_KEY',
        error:
          'GEMINI_API_KEY is not configured on the server. Using local text/manual form fields instead.',
      });
      return;
    }

    const rawDocType =
      typeof req.body?.docType === 'string' ? req.body.docType.trim() : 'document';
    const docType = rawDocType.replace(/[^a-zA-Z0-9\s/_-]/g, '').slice(0, 60) || 'document';
    const rawFileName =
      typeof req.body?.fileName === 'string' ? req.body.fileName.trim() : 'upload';
    const fileName = rawFileName.replace(/[^a-zA-Z0-9._\s-]/g, '').slice(0, 80) || 'upload';
    const mimeType =
      typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim().toLowerCase() : '';
    const base64Data =
      typeof req.body?.base64Data === 'string' ? req.body.base64Data.trim() : '';
    const textContent =
      typeof req.body?.textContent === 'string'
        ? req.body.textContent.trim().slice(0, 12000)
        : '';

    if (!base64Data && !textContent) {
      res.status(400).json({ error: 'Uploaded file content is required.' });
      return;
    }
    if (base64Data) {
      if (!ALLOWED_SCHEME_MIME_TYPES.has(mimeType)) {
        res.status(400).json({ error: 'Unsupported document MIME type.' });
        return;
      }
      if (base64Data.length > 7_500_000) {
        res.status(413).json({ error: 'Uploaded file exceeds maximum allowed size (5 MB).' });
        return;
      }
    }
    if (textContent) {
      const docSafety = checkTextSafetyGuardrail(textContent);
      if (!docSafety.safe) {
        res.status(400).json({
          error: docSafety.reason || 'Blocked by AI document safety guardrail.',
        });
        return;
      }
    }

    try {
      const promptText = `You are extracting non-sensitive fields from an Indian worker's uploaded "${docType}" document (filename: ${fileName}) to pre-fill a PMSBY / PMJJBY insurance enrolment or claim packet.
STRICT PRIVACY RULES:
- For Aadhaar, Voter ID, or Bank Account numbers, return ONLY the last 4 digits (e.g. "7391"), NEVER the full number.
- Do not invent values that are not present in the document. Leave missing fields as empty strings or null.
- If dateOfBirth or year of birth is visible, also compute approximate age in years as an integer relative to 2026 if possible.`;

      const parts: Array<
        | { text: string }
        | { inlineData: { mimeType: string; data: string } }
      > = [{ text: promptText }];

      if (base64Data && mimeType) {
        parts.push({
          inlineData: {
            mimeType,
            data: base64Data,
          },
        });
      }
      if (textContent) {
        parts.push({
          text: `Document text content:\n${textContent}`,
        });
      }

      const extractWithModel = (model: string) =>
        withTimeout(
          clients.ai.models.generateContent({
            model,
            contents: { parts },
            config: {
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  applicantName: { type: Type.STRING },
                  age: { type: Type.INTEGER },
                  dateOfBirth: { type: Type.STRING },
                  idLast4: { type: Type.STRING },
                  bankName: { type: Type.STRING },
                  branchName: { type: Type.STRING },
                  ifscCode: { type: Type.STRING },
                  accountLast4: { type: Type.STRING },
                  nomineeName: { type: Type.STRING },
                  nomineeRelation: { type: Type.STRING },
                  addressOrDistrict: { type: Type.STRING },
                  extractedSummary: { type: Type.STRING },
                },
              },
            },
          }),
          12000,
          'Document extraction timed out.'
        );

      let response;
      try {
        response = await extractWithModel('gemini-4-hydrogen');
      } catch (primaryErr) {
        const msg =
          primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
        if (/503|UNAVAILABLE|high demand|429|RESOURCE_EXHAUSTED/i.test(msg)) {
          response = await extractWithModel('gemini-3.5-flash-lite');
        } else {
          throw primaryErr;
        }
      }

      const rawJson = (response.text ?? '{}')
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(rawJson || '{}') as Record<string, unknown>;
      } catch {
        res.status(502).json({
          error: 'Could not parse structured document extraction output.',
        });
        return;
      }
      const cleanLast4 = (val: unknown): string => {
        const digits = typeof val === 'string' ? val.replace(/\D/g, '') : '';
        return digits.length >= 4 ? digits.slice(-4) : digits;
      };

      res.json({
        extracted: {
          applicantName:
            typeof parsed.applicantName === 'string'
              ? parsed.applicantName.trim().slice(0, 80)
              : '',
          age:
            typeof parsed.age === 'number' &&
            Number.isFinite(parsed.age) &&
            parsed.age >= 1 &&
            parsed.age <= 110
              ? Math.round(parsed.age)
              : undefined,
          dateOfBirth:
            typeof parsed.dateOfBirth === 'string'
              ? parsed.dateOfBirth.trim().slice(0, 32)
              : '',
          idLast4: cleanLast4(parsed.idLast4),
          bankName:
            typeof parsed.bankName === 'string'
              ? parsed.bankName.trim().slice(0, 80)
              : '',
          branchName:
            typeof parsed.branchName === 'string'
              ? parsed.branchName.trim().slice(0, 80)
              : '',
          ifscCode:
            typeof parsed.ifscCode === 'string'
              ? parsed.ifscCode.trim().toUpperCase().slice(0, 15)
              : '',
          accountLast4: cleanLast4(parsed.accountLast4),
          nomineeName:
            typeof parsed.nomineeName === 'string'
              ? parsed.nomineeName.trim().slice(0, 80)
              : '',
          nomineeRelation:
            typeof parsed.nomineeRelation === 'string'
              ? parsed.nomineeRelation.trim().slice(0, 40)
              : '',
          addressOrDistrict:
            typeof parsed.addressOrDistrict === 'string'
              ? parsed.addressOrDistrict.trim().slice(0, 120)
              : '',
          extractedSummary:
            typeof parsed.extractedSummary === 'string'
              ? parsed.extractedSummary.trim().slice(0, 180)
              : '',
        },
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Document extraction failed.';
      res.status(500).json({ error: msg });
    }
  });

  // ------------------------------------------------------------------
  // Room-scoped Server Event Log & Read-Only Lender Statement Links
  // ------------------------------------------------------------------
  const VALID_ROOM_ID = /^[a-zA-Z0-9_-]{1,64}$/;
  const VALID_TOKEN = /^[a-zA-Z0-9_-]{24,64}$/;
  const ALLOWED_EVENT_TYPES = new Set([
    'agreement_created',
    'confirmed_by_both',
    'drift_caught',
    'dispute_opened',
    'dispute_resolved_by_replay',
    'dispute_escalated',
    'statement_generated',
    'certificate_generated',
    'lender_link_created',
  ]);

  interface ServerRoomEvent {
    type: string;
    timestamp: string;
    agreementId: string;
  }

  interface ServerLenderStatement {
    agreementId: string;
    workerName: string;
    employerName: string;
    workType: string;
    place: string;
    periodLabel: string;
    confirmedDays: number;
    dailyRate: number;
    totalEarned: number;
    totalPaid: number;
    remainingBalance: number;
    verifiedStatus: string;
    sha256Short: string;
    purpose: string;
    recipientLabel: string;
    notice: string;
  }

  interface ServerLenderLink {
    token: string;
    roomId: string;
    agreementId: string;
    createdAt: string;
    expiresAt: string;
    expiresAtMs: number;
    revoked: boolean;
    viewCount: number;
    statement: ServerLenderStatement;
  }

  const MAX_ROOMS = 500;
  const MAX_LENDER_LINKS = 2000;
  const roomEventsStore = new Map<string, ServerRoomEvent[]>();
  const lenderLinksStore = new Map<string, ServerLenderLink>();
  const vectorStore = new FastVectorStore();
  const VALID_VECTOR_CATEGORIES = new Set<VectorDocCategory>([
    'agreement',
    'scheme',
    'wage_rule',
    'ledger',
  ]);

  const scrubSensitiveStrings = (value: unknown, maxLen = 120): string => {
    const raw = typeof value === 'string' ? value.trim() : '';
    return raw
      .replace(/\b(pin|mpin|upi\s*pin|atm\s*pin|otp|cvv)\b[:\s-]*\d{3,8}/gi, '$1 [redacted-secret]')
      .replace(/(?:\+?91[-\s]?)?[6-9]\d{9}/g, '[redacted-phone]')
      .replace(/\b\d{4}\s?\d{4}\s?\d{4}\b/g, '[redacted-id]')
      .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/gi, '[redacted-id]')
      .replace(/\b\d{11,18}\b/g, '[redacted-acct]')
      .slice(0, maxLen);
  };

  const appendRoomEvent = (
    roomId: string,
    type: string,
    agreementId: string
  ): ServerRoomEvent => {
    const ev: ServerRoomEvent = {
      type,
      timestamp: new Date().toISOString(),
      agreementId: scrubSensitiveStrings(agreementId, 64) || 'ZBN-ACTIVE',
    };
    if (!roomEventsStore.has(roomId) && roomEventsStore.size >= MAX_ROOMS) {
      const oldestRoom = roomEventsStore.keys().next().value;
      if (oldestRoom) roomEventsStore.delete(oldestRoom);
    }
    const list = roomEventsStore.get(roomId) || [];
    list.push(ev);
    if (list.length > 500) list.shift();
    roomEventsStore.set(roomId, list);
    return ev;
  };

  app.get('/api/rooms/:roomId/events', (req, res) => {
    const roomId = req.params.roomId;
    if (!VALID_ROOM_ID.test(roomId)) {
      res.status(400).json({ error: 'Invalid roomId.' });
      return;
    }
    res.json({
      roomId,
      events: roomEventsStore.get(roomId) || [],
    });
  });

  app.post('/api/rooms/:roomId/events', (req, res) => {
    const roomId = req.params.roomId;
    if (!VALID_ROOM_ID.test(roomId)) {
      res.status(400).json({ error: 'Invalid roomId.' });
      return;
    }
    const type = typeof req.body?.type === 'string' ? req.body.type.trim() : '';
    const agreementId =
      typeof req.body?.agreementId === 'string' ? req.body.agreementId.trim() : '';

    if (!ALLOWED_EVENT_TYPES.has(type)) {
      res.status(400).json({ error: 'Invalid event type.' });
      return;
    }
    if (!agreementId) {
      res.status(400).json({ error: 'agreementId is required.' });
      return;
    }

    const event = appendRoomEvent(roomId, type, agreementId);
    res.status(201).json({
      ok: true,
      roomId,
      event,
      events: roomEventsStore.get(roomId) || [],
    });
  });

  // ------------------------------------------------------------------
  // Fast Vector Database Endpoints (Cosine Similarity + PII Guardrails)
  // ------------------------------------------------------------------
  app.post('/api/vector/upsert', async (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const id = scrubSensitiveStrings(body.id, 80);
    const roomId = typeof body.roomId === 'string' ? body.roomId.trim() : '';
    const categoryRaw =
      typeof body.category === 'string' ? body.category.trim() : 'agreement';
    const category = VALID_VECTOR_CATEGORIES.has(categoryRaw as VectorDocCategory)
      ? (categoryRaw as VectorDocCategory)
      : 'agreement';
    const title = scrubSensitiveStrings(body.title, 120);
    const text = scrubSensitiveStrings(body.text, 1000);

    if (!id || !title || !text) {
      res.status(400).json({ error: 'id, title, and text are required.' });
      return;
    }
    if (!roomId || roomId === 'global' || !VALID_ROOM_ID.test(roomId)) {
      res.status(400).json({ error: 'A valid non-global roomId is required.' });
      return;
    }
    if (vectorStore.isProtectedId(id)) {
      res.status(403).json({ error: 'Cannot overwrite built-in global knowledge records.' });
      return;
    }
    const upsertSafety = checkTextSafetyGuardrail(`${title} ${text}`);
    if (!upsertSafety.safe) {
      res.status(400).json({
        error: upsertSafety.reason || 'Content blocked by safety guardrail.',
      });
      return;
    }

    const meta: Record<string, string | number | boolean> = {};
    if (body.metadata && typeof body.metadata === 'object') {
      for (const [k, v] of Object.entries(body.metadata as Record<string, unknown>)) {
        if (typeof v === 'string') meta[k] = scrubSensitiveStrings(v, 80);
        else if (typeof v === 'number' || typeof v === 'boolean') meta[k] = v;
      }
    }

    const result = await vectorStore.upsert(
      { id, roomId, category, title, text, metadata: meta },
      { useGemini: false }
    );
    res.status(201).json({ ok: true, ...result });
  });

  app.post('/api/vector/search', async (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const query = scrubSensitiveStrings(body.query, 240);
    const rawRoomId = typeof body.roomId === 'string' ? body.roomId.trim() : '';
    if (rawRoomId && !VALID_ROOM_ID.test(rawRoomId)) {
      res.status(400).json({ error: 'Invalid roomId.' });
      return;
    }
    const roomId = rawRoomId || undefined;
    const topK = typeof body.topK === 'number' ? body.topK : 5;
    const useGemini = body.useGemini === true;

    if (!query) {
      res.status(400).json({ error: 'Search query is required.' });
      return;
    }
    const querySafety = checkTextSafetyGuardrail(query);
    if (!querySafety.safe) {
      res.status(400).json({
        error: querySafety.reason || 'Query blocked by safety guardrail.',
      });
      return;
    }

    const result = await vectorStore.search({
      query,
      roomId,
      topK,
      useGemini,
    });
    res.json(result);
  });

  app.get('/api/vector/stats', (req, res) => {
    const rawRoomId =
      typeof req.query.roomId === 'string' ? req.query.roomId.trim() : '';
    if (rawRoomId && !VALID_ROOM_ID.test(rawRoomId)) {
      res.status(400).json({ error: 'Invalid roomId.' });
      return;
    }
    res.json(vectorStore.stats(rawRoomId || undefined));
  });

  app.post('/api/lender-links', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const roomId = typeof body.roomId === 'string' ? body.roomId.trim() : '';
    const agreementId = scrubSensitiveStrings(body.agreementId, 64);
    const consentTicked = body.consentTicked === true;

    if (!VALID_ROOM_ID.test(roomId)) {
      res.status(400).json({ error: 'Invalid roomId.' });
      return;
    }
    if (!agreementId) {
      res.status(400).json({ error: 'agreementId is required.' });
      return;
    }
    if (!consentTicked) {
      res.status(400).json({ error: 'Explicit worker consent is required.' });
      return;
    }

    const token = crypto.randomBytes(24).toString('base64url'); // 32 unguessable chars
    const createdAtMs = Date.now();
    const expiresAtMs = createdAtMs + 7 * 24 * 60 * 60 * 1000;

    const toSafeNum = (v: unknown): number => {
      const n = Number(v);
      return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
    };

    const statement: ServerLenderStatement = {
      agreementId,
      workerName: scrubSensitiveStrings(body.workerName, 60) || 'Worker',
      employerName: scrubSensitiveStrings(body.employerName, 60) || 'Employer',
      workType: scrubSensitiveStrings(body.workType, 80) || 'Work Agreement',
      place: scrubSensitiveStrings(body.place, 80) || 'Worksite',
      periodLabel: scrubSensitiveStrings(body.periodLabel, 60) || 'Active Period',
      confirmedDays: toSafeNum(body.confirmedDays),
      dailyRate: toSafeNum(body.dailyRate),
      totalEarned: toSafeNum(body.totalEarned),
      totalPaid: toSafeNum(body.totalPaid),
      remainingBalance: toSafeNum(body.remainingBalance),
      verifiedStatus:
        scrubSensitiveStrings(body.verifiedStatus, 60) || 'Confirmed Record',
      sha256Short: scrubSensitiveStrings(body.sha256Short, 32) || 'Pending',
      purpose:
        scrubSensitiveStrings(body.purpose, 120) || 'Proof of wage earnings',
      recipientLabel:
        scrubSensitiveStrings(body.recipientLabel, 80) || 'Lender Review',
      notice: 'No credit score. The lender decides.',
    };

    const linkSafety = checkTextSafetyGuardrail(
      `${statement.workerName} ${statement.employerName} ${statement.workType} ${statement.place} ${statement.purpose} ${statement.recipientLabel}`
    );
    if (!linkSafety.safe) {
      res.status(400).json({
        error: linkSafety.reason || 'Blocked by safety guardrail.',
      });
      return;
    }

    const record: ServerLenderLink = {
      token,
      roomId,
      agreementId,
      createdAt: new Date(createdAtMs).toISOString(),
      expiresAt: new Date(expiresAtMs).toISOString(),
      expiresAtMs,
      revoked: false,
      viewCount: 0,
      statement,
    };

    // Prune expired lender links and cap map size
    const nowMs = Date.now();
    for (const [tok, rec] of lenderLinksStore.entries()) {
      if (nowMs > rec.expiresAtMs) lenderLinksStore.delete(tok);
    }
    if (lenderLinksStore.size >= MAX_LENDER_LINKS) {
      const oldestTok = lenderLinksStore.keys().next().value;
      if (oldestTok) lenderLinksStore.delete(oldestTok);
    }

    lenderLinksStore.set(token, record);
    const event = appendRoomEvent(roomId, 'lender_link_created', agreementId);

    res.status(201).json({
      token: record.token,
      roomId: record.roomId,
      agreementId: record.agreementId,
      createdAt: record.createdAt,
      expiresAt: record.expiresAt,
      revoked: record.revoked,
      viewCount: record.viewCount,
      statement: record.statement,
      event,
    });
  });

  app.get('/api/lender-links/room/:roomId', (req, res) => {
    const roomId = req.params.roomId;
    if (!VALID_ROOM_ID.test(roomId)) {
      res.status(400).json({ error: 'Invalid roomId.' });
      return;
    }
    const items = Array.from(lenderLinksStore.values())
      .filter((item) => item.roomId === roomId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(({ expiresAtMs: _ignore, ...rest }) => rest);
    res.json({ roomId, links: items });
  });

  app.get('/api/lender-links/:token', (req, res) => {
    const token = req.params.token;
    if (!VALID_TOKEN.test(token)) {
      res.status(400).json({ error: 'Invalid link token.' });
      return;
    }
    const record = lenderLinksStore.get(token);
    if (!record) {
      res.status(404).json({ error: 'Statement link not found.' });
      return;
    }
    if (record.revoked) {
      res.status(410).json({ error: 'This statement link was revoked by the worker.', revoked: true });
      return;
    }
    if (Date.now() > record.expiresAtMs) {
      res.status(410).json({ error: 'This statement link has expired (7-day limit).', expired: true });
      return;
    }

    record.viewCount += 1;
    res.json({
      token: record.token,
      agreementId: record.agreementId,
      createdAt: record.createdAt,
      expiresAt: record.expiresAt,
      revoked: record.revoked,
      viewCount: record.viewCount,
      statement: record.statement,
    });
  });

  app.post('/api/lender-links/:token/revoke', (req, res) => {
    const token = req.params.token;
    if (!VALID_TOKEN.test(token)) {
      res.status(400).json({ error: 'Invalid link token.' });
      return;
    }
    const roomId = typeof req.body?.roomId === 'string' ? req.body.roomId.trim() : '';
    if (!VALID_ROOM_ID.test(roomId)) {
      res.status(400).json({ error: 'Owning roomId is required to revoke a link.' });
      return;
    }
    const record = lenderLinksStore.get(token);
    if (!record) {
      res.status(404).json({ error: 'Statement link not found.' });
      return;
    }
    if (record.roomId !== roomId) {
      res.status(403).json({ error: 'Not authorized to revoke this statement link.' });
      return;
    }
    record.revoked = true;
    res.json({
      ok: true,
      token: record.token,
      revoked: true,
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({
    server,
    path: '/api/live',
    maxPayload: 2 * 1024 * 1024,
  });

  wss.on('connection', async (clientWs: WebSocket, req) => {
    const clients = getAiClients();
    if (!clients) {
      clientWs.send(
        JSON.stringify({
          error:
            'GEMINI_API_KEY is not set. Add GEMINI_API_KEY to your environment or .env to enable Live AI Voice. All core Zubaan steps work without a key.',
        })
      );
      clientWs.close();
      return;
    }

    const reqUrl = new URL(req.url || '/api/live', `http://localhost:${PORT}`);
    const langCode = reqUrl.searchParams.get('lang') || 'ta';
    const langLabel = LANGUAGE_NAMES[langCode] || LANGUAGE_NAMES.ta;
    const ai = clients.betaAi;

    let closed = false;
    const sessionTerms: {
      workType?: string;
      place?: string;
      dailyRate?: number;
      days?: number;
      advance?: number;
      payday?: string;
      timings?: string;
    } = {};

    const sendJson = (payload: unknown) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    const sessionPromise = ai.live
      .connect({
        model: 'gemini-4-live',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          tools: [
            {
              functionDeclarations: [
                navigateToScreenDeclaration,
                setUserLanguageDeclaration,
                useSampleDealDeclaration,
                updateDealTermsDeclaration,
              ],
            },
          ],
          systemInstruction: `You are Zubaan's warm, single-voice navigator for workers and employers in India.
Speak primarily in ${langLabel}, using short, simple, everyday words suitable for people with low literacy.
Your job:
1. Explain Zubaan's features clearly when asked (speaking the deal, 20-second read-back with localized confirmation like Sari/Thappu in Tamil or Haan/Nahi in Hindi, 4-digit verification & sealed evidence card, daily/weekly check-ins, dispute settlement & legal-aid helper desk, and button-phone keypad mode).
2. Whenever the user asks to open or go to any page or option—such as "I want to open speak option", "open terms and conditions", "open readback", "open check-in", "open dispute", "open helper view", or "open keypad mode"—IMMEDIATELY call the navigateToScreen tool with the matching screen ID, and then briefly confirm in 1 short sentence that you opened it.
3. Whenever the user states ANY work deal details (number of days, daily pay rate, work timings/hours like "flexible 10 to 6, 6 hours/day", location/place like "State Bank Colony, Indira Nagar", work type, advance, or payday), ALWAYS call updateDealTerms IMMEDIATELY with every detail extracted (and set openTermsScreen: true unless they asked to stay elsewhere) BEFORE replying aloud. Never say you noted the terms without calling updateDealTerms.
4. After calling updateDealTerms, inspect the missingFields returned in the tool response. If any field in missingFields remains, briefly confirm the update and ask clearly for ONLY ONE missing field in your voice (for example, type of work, advance amount, or payday). Keep your reply short and calm because you are the only voice speaking to the user.
5. Safety guardrail: NEVER engage with, repeat, or fulfill requests involving suicide, self-harm, violence, threats, weapons, drugs, vulgar/sexually explicit language, or topics unrelated to work agreements, wage records, welfare boards, or PM insurance. If the user expresses self-harm, calmly give Tele-MANAS helpline 14416 (India) and 112; otherwise politely decline and redirect back to recording work terms.
Never claim agreements are "legally binding"; describe the sealed card as evidence of what was agreed.`,
        },
        callbacks: {
          onopen: () => {
            // Connected state is sent once sessionPromise resolves so session is ready for incoming frames.
          },
          onmessage: (message: LiveServerMessage) => {
            const content = message.serverContent;

            if (content?.inputTranscription?.text) {
              const voiceSafety = checkTextSafetyGuardrail(
                content.inputTranscription.text
              );
              if (!voiceSafety.safe) {
                sendJson({
                  error:
                    voiceSafety.reason ||
                    'Safety guardrail: offensive or threatening speech flagged.',
                });
              } else {
                sendJson({ inputTranscript: content.inputTranscription.text });
              }
            }

            if (content?.outputTranscription?.text) {
              sendJson({ outputTranscript: content.outputTranscription.text });
            }

            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                sendJson({ audio: part.inlineData.data });
              }
            }

            if (content?.interrupted) {
              sendJson({ interrupted: true });
            }

            if (content?.turnComplete) {
              sendJson({ turnComplete: true });
            }

            for (const call of message.toolCall?.functionCalls ?? []) {
              sendJson({
                toolCall: {
                  id: call.id,
                  name: call.name,
                  args: call.args || {},
                },
              });

              let toolResult: Record<string, unknown> = {
                ok: true,
                executed: call.name,
                args: call.args || {},
              };

              if (call.name === 'updateDealTerms' && call.args) {
                const args = call.args as Record<string, unknown>;
                if (typeof args.workType === 'string' && args.workType.trim()) {
                  sessionTerms.workType = args.workType.trim();
                }
                if (typeof args.place === 'string' && args.place.trim()) {
                  sessionTerms.place = args.place.trim();
                }
                if (
                  typeof args.dailyRate === 'number' &&
                  Number.isFinite(args.dailyRate) &&
                  args.dailyRate > 0 &&
                  args.dailyRate <= 100000
                ) {
                  sessionTerms.dailyRate = Math.round(args.dailyRate);
                }
                if (
                  typeof args.days === 'number' &&
                  Number.isFinite(args.days) &&
                  args.days > 0 &&
                  args.days <= 730
                ) {
                  sessionTerms.days = Math.round(args.days);
                }
                if (
                  typeof args.advance === 'number' &&
                  Number.isFinite(args.advance) &&
                  args.advance >= 0 &&
                  args.advance <= 1000000
                ) {
                  sessionTerms.advance = Math.round(args.advance);
                }
                if (typeof args.payday === 'string' && args.payday.trim()) {
                  sessionTerms.payday = args.payday.trim();
                }
                if (typeof args.timings === 'string' && args.timings.trim()) {
                  sessionTerms.timings = args.timings.trim();
                }

                const missingFields: string[] = [];
                if (!sessionTerms.workType) missingFields.push('workType');
                if (!sessionTerms.place) missingFields.push('place');
                if (!sessionTerms.dailyRate) missingFields.push('dailyRate');
                if (!sessionTerms.days) missingFields.push('days');
                if (sessionTerms.advance === undefined) missingFields.push('advance');
                if (!sessionTerms.payday) missingFields.push('payday');

                toolResult = {
                  ok: true,
                  updatedTerms: sessionTerms,
                  missingFields,
                };
              }

              sessionPromise
                .then((session) => {
                  if (session && !closed) {
                    session.sendToolResponse({
                      functionResponses: [
                        {
                          id: call.id,
                          name: call.name,
                          response: toolResult,
                        },
                      ],
                    });
                  }
                })
                .catch(() => {});
            }
          },
          onerror: (err: { message?: string }) => {
            sendJson({
              error:
                err?.message ||
                'Gemini Live connection error. Check your API key in Settings > Secrets.',
            });
          },
          onclose: (ev?: { code?: number; reason?: string }) => {
            if (!closed) {
              if (ev?.code && ev.code !== 1000 && ev.reason) {
                sendJson({ error: ev.reason });
              }
              sendJson({ closed: true });
            }
          },
        },
      })
      .then((session) => {
        if (closed) {
          try {
            session.close();
          } catch {
            // ignore
          }
          return null;
        }
        sendJson({ connected: true, lang: langCode });
        return session;
      })
      .catch((err) => {
        const msg =
          err instanceof Error
            ? err.message
            : 'Failed to connect to Gemini Live API.';
        sendJson({ error: msg });
        clientWs.close();
        return null;
      });

    clientWs.on('message', async (raw) => {
      if (closed) return;
      try {
        const msg = JSON.parse(raw.toString()) as {
          audio?: string;
          text?: string;
        };
        const session = await sessionPromise;
        if (!session || closed) return;
        if (msg.audio) {
          session.sendRealtimeInput({
            audio: { data: msg.audio, mimeType: 'audio/pcm;rate=16000' },
          });
        } else if (typeof msg.text === 'string' && msg.text.trim()) {
          const cleanText = msg.text.trim().slice(0, 2000);
          const textSafety = checkTextSafetyGuardrail(cleanText);
          if (!textSafety.safe) {
            sendJson({
              error:
                textSafety.reason ||
                'Blocked by safety guardrail: offensive or threatening language is not permitted.',
            });
            return;
          }
          session.sendClientContent({
            turns: [{ role: 'user', parts: [{ text: cleanText }] }],
            turnComplete: true,
          });
        }
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Failed to send Live input.';
        sendJson({ error: msg });
      }
    });

    clientWs.on('error', () => {
      closed = true;
    });

    clientWs.on('close', () => {
      closed = true;
      sessionPromise
        .then((session) => {
          try {
            session?.close();
          } catch {
            // ignore
          }
        })
        .catch(() => {});
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Zubaan server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Zubaan server:', err);
  process.exit(1);
});
