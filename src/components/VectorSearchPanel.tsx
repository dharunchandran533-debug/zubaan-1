import { AlertTriangle, ArrowRight, Database, Search } from 'lucide-react';
import { useState } from 'react';
import { LanguageCode, StepId } from '../types';
import { ClientVectorSearchResult, searchVectorDb } from '../utils/vectorSearch';
import type { FinanceTabId } from './FinanceHub';

const DEFAULT_VECTOR_QUICK_QUERIES = [
  { label: 'PMSBY ₹20 insurance', query: 'PMSBY accidental insurance 20 rupees bank' },
  { label: '90-day Welfare Cert', query: 'Tamil Nadu construction board 90 days certificate' },
  { label: 'Per day vs per month rule', query: 'per day vs per month translation drift' },
  { label: 'Loan consent link', query: 'lender share verification PDF token' },
  { label: 'Zero PIN/OTP Guardrail', query: 'bank PIN UPI OTP security guardrail' },
];

interface VectorSearchPanelProps {
  roomId: string;
  workerLang?: LanguageCode;
  heading?: string;
  subtitle?: string;
  extraQuickQueries?: Array<{ label: string; query: string }>;
  onOpenFinanceTab: (tab: FinanceTabId) => void;
  onNavigateStep: (step: StepId) => void;
}

export function VectorSearchPanel({
  roomId,
  workerLang = 'en',
  heading = 'Fast Vector Search (Schemes, Deals & Rules)',
  subtitle = 'Sub-millisecond cosine vector lookup across PMSBY/PMJJBY schemes, welfare rules, guardrails & room deals.',
  extraQuickQueries = [],
  onOpenFinanceTab,
  onNavigateStep,
}: VectorSearchPanelProps) {
  const [vectorQuery, setVectorQuery] = useState('');
  const [vectorResult, setVectorResult] =
    useState<ClientVectorSearchResult | null>(null);
  const [searchingVector, setSearchingVector] = useState(false);

  const quickQueries = [...extraQuickQueries, ...DEFAULT_VECTOR_QUICK_QUERIES];

  const runVectorSearch = async (queryText: string) => {
    const trimmed = queryText.trim();
    if (!trimmed) return;
    setVectorQuery(trimmed);
    setSearchingVector(true);
    const res = await searchVectorDb({
      query: trimmed,
      roomId,
      topK: 4,
      lang: workerLang,
    });
    setVectorResult(res);
    setSearchingVector(false);
  };

  return (
    <section className="rounded-2xl border border-stone-200/90 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.03)] space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Database className="w-5 h-5 text-amber-700 shrink-0" />
          <div>
            <h2 className="text-base font-extrabold text-stone-900">
              {heading}
            </h2>
            <p className="text-xs text-stone-600">{subtitle}</p>
          </div>
        </div>
        {vectorResult && (
          <span className="font-mono-tabular text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
            {vectorResult.tookMs} ms · {vectorResult.engine} ·{' '}
            {vectorResult.totalIndexed} docs
          </span>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          runVectorSearch(vectorQuery);
        }}
        className="flex flex-col sm:flex-row gap-2"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={vectorQuery}
            onChange={(e) => {
              setVectorQuery(e.target.value);
              if (vectorResult?.blocked || vectorResult?.error) {
                setVectorResult(null);
              }
            }}
            placeholder="Search e.g. '₹20 insurance claim', '90 days certificate', 'masonry OMR'..."
            aria-invalid={Boolean(vectorResult?.blocked || vectorResult?.error)}
            className={`w-full min-h-[46px] rounded-xl border pl-10 pr-3 text-sm font-medium text-stone-900 focus:outline-2 ${
              vectorResult?.blocked || vectorResult?.error
                ? 'border-red-500 bg-red-50/40 focus:outline-red-600'
                : 'border-stone-300 focus:outline-amber-600'
            }`}
          />
        </div>
        <button
          type="submit"
          disabled={searchingVector || !vectorQuery.trim()}
          className="min-h-[46px] px-5 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:bg-stone-300 text-white text-sm font-bold shrink-0"
        >
          {searchingVector ? 'Searching...' : 'Vector Search'}
        </button>
      </form>

      {(vectorResult?.blocked || vectorResult?.error) && (
        <div
          role="alert"
          className="rounded-xl border-2 border-red-600 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-950 flex items-start gap-2"
        >
          <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
          <span>
            {vectorResult.error ||
              'Error: Vulgar, abusive, or harsh language is not allowed.'}
          </span>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {quickQueries.map((q) => (
          <button
            key={q.label}
            type="button"
            onClick={() => runVectorSearch(q.query)}
            className="min-h-[34px] px-3 py-1 rounded-lg border border-stone-200 bg-[#FAF8F4] hover:border-amber-500 text-xs font-bold text-stone-800 transition-colors"
          >
            {q.label}
          </button>
        ))}
      </div>

      {vectorResult && vectorResult.hits.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          {vectorResult.hits.map((hit) => {
            const rawRouteVal =
              (hit.metadata?.route as string | undefined) ||
              (hit.metadata?.tab as string | undefined) ||
              (hit.metadata?.step as string | undefined);
            const routeVal = rawRouteVal === 'lab' ? undefined : rawRouteVal;
            const isStepRoute =
              routeVal === 'keypad' ||
              routeVal === 'impact' ||
              routeVal === 'dispute' ||
              routeVal === 'deal' ||
              routeVal === 'terms';
            return (
              <div
                key={hit.id}
                className="rounded-xl border border-stone-200 bg-[#FAF8F4] p-3 flex flex-col justify-between gap-2"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-stone-900 truncate">
                      {hit.title}
                    </span>
                    <span className="font-mono-tabular text-[11px] font-bold text-amber-800 shrink-0">
                      {Math.round(hit.score * 100)}% match
                    </span>
                  </div>
                  <p className="text-xs text-stone-600 mt-1 line-clamp-2">
                    {hit.snippet}
                  </p>
                </div>
                {routeVal && (
                  <button
                    type="button"
                    onClick={() => {
                      if (isStepRoute) {
                        onNavigateStep(routeVal as StepId);
                      } else {
                        onOpenFinanceTab(routeVal as FinanceTabId);
                      }
                    }}
                    className="self-start text-[11px] font-extrabold text-amber-800 hover:underline flex items-center gap-1"
                  >
                    <span>Open Screen</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
