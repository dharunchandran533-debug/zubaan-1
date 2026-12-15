export interface ClientVectorHit {
  id: string;
  roomId: string;
  category: 'agreement' | 'scheme' | 'wage_rule' | 'ledger';
  title: string;
  snippet: string;
  score: number;
  metadata?: Record<string, string | number | boolean>;
}

export interface ClientVectorSearchResult {
  hits: ClientVectorHit[];
  tookMs: number;
  engine: string;
  totalIndexed: number;
  blocked?: boolean;
  error?: string;
}

import type { LanguageCode } from '../types';
import { checkTextSafetyGuardrail } from './guardrails';

export async function upsertVectorRecord(params: {
  id: string;
  roomId: string;
  category: 'agreement' | 'scheme' | 'wage_rule' | 'ledger';
  title: string;
  text: string;
  metadata?: Record<string, string | number | boolean>;
}): Promise<void> {
  const titleSafety = checkTextSafetyGuardrail(params.title);
  const textSafety = checkTextSafetyGuardrail(params.text);
  if (!titleSafety.safe || !textSafety.safe) {
    return;
  }
  try {
    await fetch('/api/vector/upsert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
  } catch {
    // Non-blocking sync
  }
}

export async function searchVectorDb(params: {
  query: string;
  roomId: string;
  topK?: number;
  lang?: LanguageCode;
}): Promise<ClientVectorSearchResult> {
  const start = performance.now();
  const safety = checkTextSafetyGuardrail(params.query, params.lang || 'en');
  if (!safety.safe) {
    return {
      hits: [],
      tookMs: Number((performance.now() - start).toFixed(2)),
      engine: 'guardrail',
      totalIndexed: 0,
      blocked: true,
      error:
        safety.reason ||
        'Error: Vulgar, abusive, or harsh language is not allowed.',
    };
  }

  try {
    const res = await fetch('/api/vector/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (res.ok) {
      return (await res.json()) as ClientVectorSearchResult;
    }
    const errPayload = (await res.json().catch(() => ({}))) as {
      error?: string;
    };
    if (res.status === 400 && errPayload.error) {
      return {
        hits: [],
        tookMs: Number((performance.now() - start).toFixed(2)),
        engine: 'guardrail',
        totalIndexed: 0,
        blocked: true,
        error: errPayload.error,
      };
    }
  } catch {
    // Fallback below if offline
  }

  return {
    hits: [],
    tookMs: Number((performance.now() - start).toFixed(2)),
    engine: 'offline',
    totalIndexed: 0,
  };
}
