import { ArrowLeft, Eye, Lock, ShieldAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { LanguageCode, LenderShareLinkRecord } from '../types';
import { formatRupees } from '../utils/finance';
import { fetchLenderStatementByToken } from '../utils/roomEvents';
import { SpeakButton } from './SpeakButton';

interface StatementViewerPageProps {
  token: string;
  workerLang: LanguageCode;
  onBackToApp: () => void;
}

export function StatementViewerPage({
  token,
  workerLang,
  onBackToApp,
}: StatementViewerPageProps) {
  const [loading, setLoading] = useState(true);
  const [record, setRecord] = useState<LenderShareLinkRecord | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMsg(null);
    fetchLenderStatementByToken(token).then((res) => {
      if (!active) return;
      if (res.ok && res.data) {
        setRecord(res.data);
      } else {
        setErrorMsg(res.error || 'This statement link is unavailable or revoked.');
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [token]);

  const stmt = record?.statement;
  const spokenSummary = stmt
    ? `Read-only Zubaan earnings statement for ${stmt.workerName}. ${stmt.confirmedDays} days confirmed at ${stmt.dailyRate} rupees per day. Total earned ${stmt.totalEarned} rupees. Phone numbers and IDs are excluded. No credit score. The lender decides.`
    : errorMsg || 'Loading statement';

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToApp}
          className="min-h-[44px] px-4 rounded-xl border border-stone-300 bg-white hover:bg-stone-100 text-xs font-extrabold text-stone-900 flex items-center gap-2"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Zubaan</span>
        </button>

        <SpeakButton
          text={spokenSummary}
          lang={workerLang}
          variant="primary"
          ariaLabel="Read shared earnings statement aloud"
        />
      </div>

      {loading ? (
        <div className="rounded-3xl border border-stone-200 bg-white p-8 text-center text-sm font-bold text-stone-600">
          Loading read-only statement...
        </div>
      ) : errorMsg || !record || !stmt ? (
        <div className="rounded-3xl border-2 border-red-300 bg-red-50 p-6 space-y-2">
          <div className="flex items-center gap-2 text-red-900 font-extrabold text-base">
            <ShieldAlert className="w-5 h-5" />
            <span>Statement Link Unavailable</span>
          </div>
          <p className="text-xs font-semibold text-red-800">{errorMsg}</p>
        </div>
      ) : (
        <article className="rounded-3xl border-2 border-stone-900 bg-white p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-200 pb-4">
            <div>
              <div className="text-xs font-extrabold text-amber-800">
                Consent-Shared Read-Only Earnings Statement
              </div>
              <h1 className="text-2xl font-extrabold text-stone-900">
                {stmt.workerName}
              </h1>
              <div className="text-xs text-stone-600 mt-0.5">
                Shared for: <strong>{stmt.recipientLabel}</strong> · {stmt.purpose}
              </div>
            </div>

            <div className="text-right text-xs font-bold tabular-nums text-stone-700 space-y-1">
              <div className="inline-flex items-center gap-1 text-emerald-800">
                <Lock className="w-3.5 h-3.5" />
                <span>{stmt.verifiedStatus}</span>
              </div>
              <div className="inline-flex items-center gap-1 ml-3">
                <Eye className="w-3.5 h-3.5" />
                <span>Views: {record.viewCount}</span>
              </div>
              <div className="text-[11px] text-stone-500">
                Expires {new Date(record.expiresAt).toLocaleDateString('en-IN')}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            <div className="rounded-2xl bg-[#FAF8F4] border border-stone-200 p-3">
              <div className="text-stone-500">Agreement ID</div>
              <div className="font-mono-tabular font-extrabold text-stone-900 mt-0.5">
                {stmt.agreementId}
              </div>
            </div>
            <div className="rounded-2xl bg-[#FAF8F4] border border-stone-200 p-3">
              <div className="text-stone-500">Work &amp; Site</div>
              <div className="font-extrabold text-stone-900 mt-0.5">
                {stmt.workType} · {stmt.place}
              </div>
            </div>
            <div className="rounded-2xl bg-[#FAF8F4] border border-stone-200 p-3">
              <div className="text-stone-500">Contractor</div>
              <div className="font-extrabold text-stone-900 mt-0.5">
                {stmt.employerName}
              </div>
            </div>
            <div className="rounded-2xl bg-[#FAF8F4] border border-stone-200 p-3">
              <div className="text-stone-500">Confirmed Days</div>
              <div className="text-base font-extrabold text-stone-900 tabular-nums mt-0.5">
                {stmt.confirmedDays} days @ {formatRupees(stmt.dailyRate)}
              </div>
            </div>
            <div className="rounded-2xl bg-[#FAF8F4] border border-stone-200 p-3">
              <div className="text-stone-500">Total Earned</div>
              <div className="text-base font-extrabold text-emerald-800 tabular-nums mt-0.5">
                {formatRupees(stmt.totalEarned)}
              </div>
            </div>
            <div className="rounded-2xl bg-[#FAF8F4] border border-stone-200 p-3">
              <div className="text-stone-500">Paid / Remaining</div>
              <div className="text-base font-extrabold text-stone-900 tabular-nums mt-0.5">
                {formatRupees(stmt.totalPaid)} / {formatRupees(stmt.remainingBalance)}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-xs text-stone-600 space-y-1">
            <div className="font-mono-tabular">
              SHA-256 Digest: {stmt.sha256Short}… · Period: {stmt.periodLabel}
            </div>
            <div>
              Privacy safeguard: phone numbers, Aadhaar, PAN, bank account numbers, and PINs are excluded from shared links.
            </div>
          </div>

          <p className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-extrabold text-amber-950">
            No credit score. The lender decides.
          </p>
        </article>
      )}
    </div>
  );
}
