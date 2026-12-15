import { GoogleGenAI } from '@google/genai';

export type VectorDocCategory =
  | 'agreement'
  | 'scheme'
  | 'wage_rule'
  | 'ledger';

export interface VectorRecordInput {
  id: string;
  roomId: string;
  category: VectorDocCategory;
  title: string;
  text: string;
  metadata?: Record<string, string | number | boolean>;
}

interface StoredVectorEntry extends VectorRecordInput {
  vector: number[];
  engine: 'gemini-embedding-2' | 'fast-128d';
  updatedAt: string;
}

export interface VectorSearchHit {
  id: string;
  roomId: string;
  category: VectorDocCategory;
  title: string;
  snippet: string;
  score: number;
  metadata?: Record<string, string | number | boolean>;
}

const LOCAL_DIMS = 128;

function fnv1aHash(str: string, seed = 2166136261): number {
  let h = seed >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function normalizeVector(vec: number[]): number[] {
  let normSq = 0;
  for (let i = 0; i < vec.length; i++) {
    normSq += vec[i] * vec[i];
  }
  const norm = Math.sqrt(normSq);
  if (!norm || !Number.isFinite(norm)) return vec;
  const out = new Array<number>(vec.length);
  for (let i = 0; i < vec.length; i++) {
    out[i] = vec[i] / norm;
  }
  return out;
}

export function cosineSimilarityNormalized(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    sum += a[i] * b[i];
  }
  return Math.max(0, Math.min(1, sum));
}

/**
 * Ultra-fast sub-millisecond deterministic 128-d semantic projection using
 * word tokens, bigrams, and character trigrams (works across English, Tamil, Hindi, Telugu, Bengali).
 */
export function computeFastLocalEmbedding(rawText: string): number[] {
  const vec = new Array<number>(LOCAL_DIMS).fill(0);
  const clean = (rawText || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s₹]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!clean) return vec;

  const tokens = clean.split(' ');
  for (let t = 0; t < tokens.length; t++) {
    const tok = tokens[t];
    if (!tok) continue;
    const h1 = fnv1aHash(`w:${tok}`, 0x811c9dc5);
    const h2 = fnv1aHash(`w2:${tok}`, 0x9e3779b9);
    vec[h1 % LOCAL_DIMS] += 2.2;
    vec[h2 % LOCAL_DIMS] += 1.4;

    if (t + 1 < tokens.length) {
      const bg = fnv1aHash(`bg:${tok}_${tokens[t + 1]}`, 0x517cc1b7);
      vec[bg % LOCAL_DIMS] += 1.8;
    }

    const padded = `^${tok}$`;
    for (let i = 0; i <= padded.length - 3; i++) {
      const tri = padded.slice(i, i + 3);
      const ht = fnv1aHash(`tri:${tri}`, 0x27d4eb2f);
      vec[ht % LOCAL_DIMS] += 0.65;
    }
  }

  return normalizeVector(vec);
}

const PRE_SEEDED_KNOWLEDGE: VectorRecordInput[] = [
  {
    id: 'scheme-pmsby',
    roomId: 'global',
    category: 'scheme',
    title: 'PMSBY — Pradhan Mantri Suraksha Bima Yojana (₹20/yr)',
    text: 'PMSBY accident insurance scheme Rs 20 annual premium age 18 to 70 Rs 2 lakh accidental death disability cover Aadhaar Bank Passbook Nominee June May auto debit Tamil Nadu காப்பீடு விபத்து பாதுகாப்பு बीमा दुर्घटना',
    metadata: { route: 'cover', annualPremium: 20, coverAmount: 200000 },
  },
  {
    id: 'scheme-pmjjby',
    roomId: 'global',
    category: 'scheme',
    title: 'PMJJBY — Pradhan Mantri Jeevan Jyoti Bima Yojana (₹436/yr)',
    text: 'PMJJBY life cover insurance scheme Rs 436 annual premium age 18 to 50 Rs 2 lakh life cover Aadhaar Bank Passbook Nominee Work Proof claim form ஆயுள் காப்பீடு வாழ்க்கை जीवन बीमा क्लेम',
    metadata: { route: 'cover', annualPremium: 436, coverAmount: 200000 },
  },
  {
    id: 'scheme-tn-welfare-90d',
    roomId: 'global',
    category: 'scheme',
    title: '90-Day Construction Welfare Board Certificate (TN / State BOCW)',
    text: '90 days construction worker welfare board registration certificate maternity tool kit pension education benefit verified working days PDF கட்டுமான நல வாரிய சான்றிதழ் 90 நாட்கள் வேலை कल्याण बोर्ड प्रमाणपत्र निर्माण मजदूर',
    metadata: { route: 'certificate', requiredDays: 90 },
  },
  {
    id: 'rule-per-day-drift',
    roomId: 'global',
    category: 'wage_rule',
    title: 'Drift Guardrail: Per-Day vs Per-Month Rate Check',
    text: 'per day daily wage rate vs monthly salary discrepancy back translation drift check Rs 800 per day vs Rs 600 disputed pay தினக்கூலி மாத சம்பளம் பிழை சோதனை रोजाना मजदूरी अंतर',
    metadata: { route: 'lab' },
  },
  {
    id: 'rule-loan-consent-link',
    roomId: 'global',
    category: 'wage_rule',
    title: 'Bank / NBFC Loan Proof (Read-Only Consent Share Link)',
    text: 'bank loan microfinance MFI NBFC income proof verified earnings PDF share lender consent revocable no credit score கடன் வங்கி சான்று பகிர்வு ऋण बैंक प्रमाण लिंक',
    metadata: { route: 'lender' },
  },
  {
    id: 'rule-ivr-press-3',
    roomId: 'global',
    category: 'scheme',
    title: 'Toll-Free IVR 1800-ZUBAAN (Keypad Press 1/2/3/4)',
    text: 'keypad button phone toll free IVR call Tamil Hindi English press 1 confirm sari haan press 2 thappu nahi press 3 PM insurance schemes press 4 earnings கீபேட் தொலைபேசி அழைப்பு कीपैड टोल फ्री',
    metadata: { route: 'keypad' },
  },
  {
    id: 'rule-no-pin-guardrail',
    roomId: 'global',
    category: 'wage_rule',
    title: 'Privacy & Fraud Guardrail: Zero PIN / OTP Policy',
    text: 'safety privacy guardrail never share ATM PIN UPI PIN OTP Aadhaar masked last 4 digits bank account masked anti fraud பாதுகாப்பு ரகசிய எண் OTP PIN வேண்டாம் सुरक्षा पिन ओटीपी नियम',
    metadata: { route: 'cover' },
  },
];

const MAX_CUSTOM_VECTORS = 1000;
const MAX_UPGRADES_PER_SEARCH = 5;

export class FastVectorStore {
  private entries = new Map<string, StoredVectorEntry>();
  private protectedIds = new Set<string>();
  private geminiVectorCache = new Map<string, number[]>();
  private lastQueryMs = 0;

  constructor() {
    for (const seed of PRE_SEEDED_KNOWLEDGE) {
      this.protectedIds.add(seed.id);
      this.entries.set(seed.id, {
        ...seed,
        vector: computeFastLocalEmbedding(`${seed.title} ${seed.text}`),
        engine: 'fast-128d',
        updatedAt: new Date().toISOString(),
      });
    }
  }

  isProtectedId(id: string): boolean {
    return this.protectedIds.has(id);
  }

  private async getEmbedding(
    text: string,
    useGemini: boolean
  ): Promise<{ vector: number[]; engine: 'gemini-embedding-2' | 'fast-128d' }> {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    const keyValid = Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');

    if (useGemini && keyValid) {
      const cached = this.geminiVectorCache.get(text);
      if (cached) {
        return { vector: cached, engine: 'gemini-embedding-2' };
      }
      try {
        const ai = new GoogleGenAI({
          apiKey,
          httpOptions: {
            headers: {
              'User-Agent': 'aistudio-build',
            },
          },
        });
        const res = await Promise.race([
          ai.models.embedContent({
            model: 'gemini-embedding-2',
            contents: text.slice(0, 2000),
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('Embedding timeout')), 3000)
          ),
        ]);
        const values = res.embeddings?.[0]?.values;
        if (Array.isArray(values) && values.length > 0) {
          const normalized = normalizeVector(values);
          if (this.geminiVectorCache.size >= 300) {
            const oldest = this.geminiVectorCache.keys().next().value;
            if (oldest) this.geminiVectorCache.delete(oldest);
          }
          this.geminiVectorCache.set(text, normalized);
          return { vector: normalized, engine: 'gemini-embedding-2' };
        }
      } catch {
        // Fall through cleanly to deterministic local vector index for resilience & speed
      }
    }

    return {
      vector: computeFastLocalEmbedding(text),
      engine: 'fast-128d',
    };
  }

  async upsert(
    input: VectorRecordInput,
    options?: { useGemini?: boolean }
  ): Promise<{ id: string; engine: string; dimensions: number }> {
    if (this.protectedIds.has(input.id)) {
      throw new Error('Cannot overwrite protected global knowledge entry.');
    }

    // Evict oldest non-global entry if store reaches cap
    if (!this.entries.has(input.id) && this.entries.size >= this.protectedIds.size + MAX_CUSTOM_VECTORS) {
      for (const [existingId, existingEntry] of this.entries.entries()) {
        if (existingEntry.roomId !== 'global' && !this.protectedIds.has(existingId)) {
          this.entries.delete(existingId);
          break;
        }
      }
    }

    const combinedText = `${input.title} ${input.text}`.trim();
    const { vector, engine } = await this.getEmbedding(
      combinedText,
      Boolean(options?.useGemini)
    );
    this.entries.set(input.id, {
      ...input,
      vector,
      engine,
      updatedAt: new Date().toISOString(),
    });
    return {
      id: input.id,
      engine,
      dimensions: vector.length,
    };
  }

  async search(params: {
    query: string;
    roomId?: string;
    topK?: number;
    useGemini?: boolean;
  }): Promise<{
    hits: VectorSearchHit[];
    tookMs: number;
    engine: string;
    totalIndexed: number;
  }> {
    const start = performance.now();
    const topK = Math.max(1, Math.min(20, params.topK ?? 5));
    const { vector: qVec, engine: queryEngine } = await this.getEmbedding(
      params.query,
      Boolean(params.useGemini)
    );

    const localQueryVec = computeFastLocalEmbedding(params.query);
    let usedGeminiMatch = false;
    const scored: VectorSearchHit[] = [];

    // Filter to strictly accessible entries: global + matching roomId only (never leak other rooms)
    const accessible: StoredVectorEntry[] = [];
    for (const entry of this.entries.values()) {
      const isAllowed =
        entry.roomId === 'global' ||
        (Boolean(params.roomId) && entry.roomId === params.roomId);
      if (isAllowed) {
        accessible.push(entry);
      }
    }

    // Parallel, bounded on-demand Gemini embedding upgrades
    if (queryEngine === 'gemini-embedding-2') {
      const toUpgrade = accessible
        .filter((e) => e.engine === 'fast-128d')
        .slice(0, MAX_UPGRADES_PER_SEARCH);
      await Promise.all(
        toUpgrade.map(async (entry) => {
          const upgraded = await this.getEmbedding(
            `${entry.title} ${entry.text}`.trim(),
            true
          );
          if (upgraded.engine === 'gemini-embedding-2') {
            entry.vector = upgraded.vector;
            entry.engine = 'gemini-embedding-2';
          }
        })
      );
    }

    for (const entry of accessible) {
      let sim: number;
      if (
        queryEngine === 'gemini-embedding-2' &&
        entry.engine === 'gemini-embedding-2' &&
        entry.vector.length === qVec.length
      ) {
        sim = cosineSimilarityNormalized(qVec, entry.vector);
        usedGeminiMatch = true;
      } else {
        sim = cosineSimilarityNormalized(
          localQueryVec,
          entry.engine === 'fast-128d' && entry.vector.length === LOCAL_DIMS
            ? entry.vector
            : computeFastLocalEmbedding(`${entry.title} ${entry.text}`)
        );
      }

      scored.push({
        id: entry.id,
        roomId: entry.roomId,
        category: entry.category,
        title: entry.title,
        snippet: entry.text.slice(0, 160),
        score: Number(sim.toFixed(4)),
        metadata: entry.metadata,
      });
    }

    scored.sort((a, b) => b.score - a.score);
    const tookMs = Number((performance.now() - start).toFixed(2));
    this.lastQueryMs = tookMs;

    return {
      hits: scored.slice(0, topK),
      tookMs,
      engine: usedGeminiMatch ? 'gemini-embedding-2' : 'fast-128d',
      totalIndexed: accessible.length,
    };
  }

  stats(roomId?: string) {
    let roomVectors = 0;
    let globalVectors = 0;
    let geminiIndexed = 0;
    for (const entry of this.entries.values()) {
      if (entry.roomId === 'global') globalVectors++;
      if (roomId && entry.roomId === roomId) roomVectors++;
      if (entry.engine === 'gemini-embedding-2') geminiIndexed++;
    }
    return {
      totalVectors: globalVectors + roomVectors,
      globalVectors,
      roomVectors,
      geminiIndexed,
      dimensions: LOCAL_DIMS,
      lastQueryMs: this.lastQueryMs,
    };
  }
}
