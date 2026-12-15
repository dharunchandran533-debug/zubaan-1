import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  CheckCircle2,
  ShieldCheck,
  Smartphone,
  TrendingUp,
} from 'lucide-react';
import { UI_COPY } from '../../data/i18n';
import { LANGUAGES } from '../../data/samples';
import {
  AgreementTerms,
  FinancialSummary,
  LanguageCode,
  MonthlyTrendPoint,
} from '../../types';
import { formatRupees } from '../../utils/finance';
import { SpeakButton } from '../SpeakButton';

interface FinancialDashboardTabProps {
  workerName: string;
  employerName: string;
  workerLang: LanguageCode;
  terms: AgreementTerms;
  summary: FinancialSummary;
  verifiedCount: number;
  trends: MonthlyTrendPoint[];
  conflictCount: number;
  onOpenTab: (tab: 'ledger' | 'discrepancy' | 'history') => void;
  onLoadConstructionDemo: () => void;
}

export function FinancialDashboardTab({
  workerName,
  employerName,
  workerLang,
  terms,
  summary,
  verifiedCount,
  trends,
  conflictCount,
  onOpenTab,
  onLoadConstructionDemo,
}: FinancialDashboardTabProps) {
  const copy = UI_COPY[workerLang] || UI_COPY.en;

  const maxTrendValue = Math.max(
    1,
    ...trends.map((t) => Math.max(t.earned, t.cash + t.upi + t.advance))
  );

  const dashboardSpeech =
    workerLang === 'ta'
      ? `${workerName} மற்றும் ${employerName} நிதிச் சுருக்கம். ஒப்பந்தக் கூலி ${summary.totalAgreed} ரூபாய். ${summary.confirmedDaysWorked} நாட்களுக்கு நாள் ஒன்றுக்கு ${summary.dailyRate} ரூபாய் வீதம் சம்பாதித்தது ${summary.totalEarned} ரூபாய். முன்பணம் ${summary.advancePaid} ரூபாய், ரொக்கம் ${summary.cashPaid} ரூபாய், யுபிஐ ${summary.upiPaid} ரூபாய். மீதி வரவேண்டிய தொகை ${summary.remainingBalance} ரூபாய்.`
      : workerLang === 'hi'
      ? `${workerName} और ${employerName} का वित्तीय सारांश। कुल तय मजदूरी ${summary.totalAgreed} रुपये। ${summary.confirmedDaysWorked} दिन में ${summary.totalEarned} रुपये की कमाई। एडवांस ${summary.advancePaid} रुपये, नकद ${summary.cashPaid} रुपये, यूपीआई ${summary.upiPaid} रुपये। बाकी बकाया ${summary.remainingBalance} रुपये।`
      : `Financial summary for ${workerName} and ${employerName}. Total wages agreed: ${summary.totalAgreed} rupees. Total earned for ${summary.confirmedDaysWorked} days at ${summary.dailyRate} rupees per day: ${summary.totalEarned} rupees. Advance: ${summary.advancePaid} rupees. Cash recorded: ${summary.cashPaid} rupees. U P I recorded: ${summary.upiPaid} rupees. Remaining balance due: ${summary.remainingBalance} rupees. Verified agreements: ${verifiedCount}.`;

  const trendSummarySpeech =
    workerLang === 'ta'
      ? trends
          .map(
            (m) =>
              `${m.label}: ${m.daysWorked} நாட்கள், சம்பாதித்தது ${m.earned} ரூபாய், ரொக்கம் ${m.cash} ரூபாய், யுபிஐ ${m.upi} ரூபாய், மீதி ${m.outstanding} ரூபாய்.`
          )
          .join(' ')
      : trends
          .map(
            (m) =>
              `${m.label}: ${m.daysWorked} days worked, earned ${m.earned} rupees, cash ${m.cash} rupees, UPI ${m.upi} rupees, outstanding ${m.outstanding} rupees.`
          )
          .join(' ');

  const isExactDemoNumbers =
    summary.dailyRate === 800 &&
    summary.confirmedDaysWorked === 20 &&
    summary.totalEarned === 16000 &&
    summary.advancePaid === 2000 &&
    summary.cashPaid === 8000 &&
    summary.upiPaid === 2000 &&
    summary.remainingBalance === 4000;

  return (
    <div className="space-y-6">
      {/* KPI Strip — 6 Core Financial Metrics */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold text-stone-700">
            {copy.finTech.tabDashboard} · {workerName}
          </h2>
          <SpeakButton
            text={dashboardSpeech}
            lang={workerLang}
            variant="pill"
            label={copy.readSummary}
            ariaLabel="Read financial dashboard KPIs aloud"
          />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="rounded-3xl border border-stone-200 bg-white p-4 sm:p-5 space-y-1.5">
            <div className="text-xs font-semibold text-stone-500">
              {copy.finTech.totalAgreed}
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-stone-900 tabular-nums">
              {formatRupees(summary.totalAgreed)}
            </div>
            <div className="text-xs text-stone-600 tabular-nums">
              {terms.days ?? 0} days · {formatRupees(summary.dailyRate)}/day
            </div>
          </div>

          <div className="rounded-3xl border border-stone-200 bg-white p-4 sm:p-5 space-y-1.5">
            <div className="text-xs font-semibold text-stone-500">
              {copy.finTech.totalEarned}
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-stone-900 tabular-nums">
              {formatRupees(summary.totalEarned)}
            </div>
            <div className="text-xs text-stone-600 tabular-nums">
              {summary.confirmedDaysWorked}{' '}
              {summary.usingAgreedDaysFallback ? 'agreed' : 'verified'} days ×{' '}
              {formatRupees(summary.dailyRate)}
            </div>
          </div>

          <div className="rounded-3xl border border-stone-200 bg-white p-4 sm:p-5 space-y-1.5">
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-semibold text-stone-500">
                {copy.finTech.cashRecorded}
              </span>
              <Banknote className="w-4 h-4 text-amber-700 shrink-0" />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-amber-900 tabular-nums">
              {formatRupees(summary.cashPaid)}
            </div>
            <div className="text-xs text-stone-600">
              Offline cash record · Not bank tx
            </div>
          </div>

          <div className="rounded-3xl border border-stone-200 bg-white p-4 sm:p-5 space-y-1.5">
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-semibold text-stone-500">
                {copy.finTech.upiRecorded}
              </span>
              <Smartphone className="w-4 h-4 text-sky-800 shrink-0" />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-sky-900 tabular-nums">
              {formatRupees(summary.upiPaid)}
            </div>
            <div className="text-xs text-stone-600">
              Reference logged · Both confirmed
            </div>
          </div>

          <div className="rounded-3xl border-2 border-stone-900 bg-stone-900 text-white p-4 sm:p-5 space-y-1.5">
            <div className="text-xs font-semibold text-stone-300">
              {copy.finTech.outstandingWages}
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-amber-400 tabular-nums">
              {formatRupees(summary.remainingBalance)}
            </div>
            <div className="text-xs text-stone-300 tabular-nums">
              Advance {formatRupees(summary.advancePaid)} · Deductions{' '}
              {formatRupees(summary.deductions)}
            </div>
          </div>

          <div className="rounded-3xl border border-emerald-300 bg-emerald-50 p-4 sm:p-5 space-y-1.5">
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-semibold text-emerald-900">
                {copy.finTech.verifiedAgreements}
              </span>
              <ShieldCheck className="w-4 h-4 text-emerald-800 shrink-0" />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-emerald-900 tabular-nums">
              {verifiedCount}
            </div>
            <div className="text-xs text-emerald-900">
              SHA-256 sealed &amp; confirmed records
            </div>
          </div>
        </div>
      </section>

      {/* Complete Wage Calculation Walkthrough Card */}
      <section className="rounded-3xl border border-stone-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-stone-900">
              Wage Calculation &amp; Balance Breakdown
            </h2>
            <p className="text-xs text-stone-600 mt-0.5">
              Mutually confirmed calculation for {workerName} (
              {terms.workType || 'Work'}) with {employerName}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {!isExactDemoNumbers && (
              <button
                type="button"
                onClick={onLoadConstructionDemo}
                className="min-h-[44px] px-3.5 rounded-xl border border-amber-400 bg-amber-50 hover:bg-amber-100 text-amber-950 text-xs font-extrabold whitespace-nowrap"
              >
                Load ₹800 × 20d Demo
              </button>
            )}
            <SpeakButton
              text={dashboardSpeech}
              lang={workerLang}
              variant="primary"
              label={copy.readSummary}
              ariaLabel="Read complete financial calculation aloud"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-stretch text-sm">
          <div className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-3.5">
            <div className="text-xs font-medium text-stone-500">
              1. Wages Earned
            </div>
            <div className="text-lg font-extrabold text-stone-900 tabular-nums mt-1">
              {formatRupees(summary.totalEarned)}
            </div>
            <div className="text-[11px] text-stone-600 tabular-nums">
              {summary.confirmedDaysWorked}d × {formatRupees(summary.dailyRate)}
            </div>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-3.5">
            <div className="text-xs font-medium text-stone-500">
              2. Advance Paid
            </div>
            <div className="text-lg font-extrabold text-stone-900 tabular-nums mt-1">
              − {formatRupees(summary.advancePaid)}
            </div>
            <div className="text-[11px] text-stone-600">Confirmed advance</div>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-3.5">
            <div className="text-xs font-medium text-stone-500">
              3. Cash Recorded
            </div>
            <div className="text-lg font-extrabold text-amber-900 tabular-nums mt-1">
              − {formatRupees(summary.cashPaid)}
            </div>
            <div className="text-[11px] text-stone-600">Offline cash entry</div>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-3.5">
            <div className="text-xs font-medium text-stone-500">
              4. UPI Recorded
            </div>
            <div className="text-lg font-extrabold text-sky-900 tabular-nums mt-1">
              − {formatRupees(summary.upiPaid)}
            </div>
            <div className="text-[11px] text-stone-600">UPI ref confirmed</div>
          </div>

          <div className="rounded-2xl border-2 border-emerald-700 bg-emerald-50 p-3.5">
            <div className="text-xs font-bold text-emerald-900">
              5. {copy.finTech.remainingBalance}
            </div>
            <div className="text-xl font-extrabold text-emerald-900 tabular-nums mt-1">
              {formatRupees(summary.remainingBalance)}
            </div>
            <div className="text-[11px] text-emerald-800 tabular-nums">
              Settled: {formatRupees(summary.totalSettled)}
            </div>
          </div>
        </div>

        {summary.pendingTotalConfirmation > 0 && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-amber-950">
            <span>
              Pending mutual confirmation:{' '}
              {formatRupees(summary.pendingTotalConfirmation)} (excluded from
              confirmed balance until both Worker and Contractor tap{' '}
              {LANGUAGES[workerLang].haanWord}).
            </span>
            <button
              type="button"
              onClick={() => onOpenTab('ledger')}
              className="underline font-extrabold hover:text-amber-800"
            >
              Review Pending Entries
            </button>
          </div>
        )}
      </section>

      {/* Monthly Earnings Trends */}
      <section className="rounded-3xl border border-stone-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <TrendingUp className="w-5 h-5 text-amber-700" />
            <div>
              <h2 className="text-lg font-extrabold text-stone-900">
                {copy.finTech.monthlyTrends}
              </h2>
              <p className="text-xs text-stone-600">
                Earned wages vs. Cash, UPI, and Advance settlements across months
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-3 text-xs font-semibold text-stone-600">
              <span>Earned</span>
              <span aria-hidden="true">·</span>
              <span className="text-amber-800">Cash</span>
              <span aria-hidden="true">·</span>
              <span className="text-sky-800">UPI</span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-800">Advance</span>
            </div>
            <SpeakButton
              text={trendSummarySpeech}
              lang={workerLang}
              variant="pill"
              label={copy.readChart}
              ariaLabel="Read monthly earnings trends aloud"
            />
          </div>
        </div>

        <div className="space-y-3">
          {trends.length === 0 ? (
            <div className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-5 text-center text-xs font-semibold text-stone-600">
              {workerLang === 'ta'
                ? 'ஒப்பந்த விவரங்கள் அல்லது கட்டணப் பதிவுகளைச் சேர்த்ததும் மாத வாரியான வருமானப் போக்கு இங்கு தானாகக் காண்பிக்கப்படும்.'
                : workerLang === 'hi'
                ? 'समझौते के विवरण या भुगतान दर्ज करने पर मासिक कमाई का ग्राफ यहाँ अपने आप दिखेगा।'
                : 'Speak or enter your deal terms and payment entries to see your monthly earned wages vs. settlements here.'}
            </div>
          ) : (
            trends.map((m) => {
            const earnedPct =
              m.earned > 0
                ? Math.max(4, Math.round((m.earned / maxTrendValue) * 100))
                : 0;
            const cashPct = Math.round((m.cash / maxTrendValue) * 100);
            const upiPct = Math.round((m.upi / maxTrendValue) * 100);
            const advPct = Math.round((m.advance / maxTrendValue) * 100);

            const rowSpeech =
              workerLang === 'ta'
                ? `${m.label}: ${m.daysWorked} நாட்கள், சம்பாதித்தது ${m.earned} ரூபாய், ரொக்கம் ${m.cash} ரூபாய், யுபிஐ ${m.upi} ரூபாய்.`
                : `${m.label}: ${m.daysWorked} days worked, earned ${m.earned} rupees, cash ${m.cash} rupees, UPI ${m.upi} rupees.`;

            return (
              <div
                key={m.monthKey}
                className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-3.5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                  <div className="font-extrabold text-stone-900">
                    {m.label}{' '}
                    <span className="font-medium text-stone-500 tabular-nums">
                      · {m.daysWorked} days worked
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 font-bold tabular-nums">
                    <span className="text-stone-900">
                      Earned {formatRupees(m.earned)}
                    </span>
                    <span className="text-amber-900">
                      Cash {formatRupees(m.cash)}
                    </span>
                    <span className="text-sky-900">
                      UPI {formatRupees(m.upi)}
                    </span>
                    <span className="text-emerald-800">
                      Adv {formatRupees(m.advance)}
                    </span>
                    {m.outstanding > 0 && (
                      <span className="text-red-700">
                        Due {formatRupees(m.outstanding)}
                      </span>
                    )}
                    <SpeakButton
                      text={rowSpeech}
                      lang={workerLang}
                      ariaLabel={`Read ${m.label} earnings trend aloud`}
                    />
                  </div>
                </div>

                {/* Stacked Bar Visualization */}
                <div className="space-y-1.5">
                  <div className="h-3 w-full rounded-full bg-stone-200 overflow-hidden">
                    <div
                      className="h-full bg-stone-900 rounded-full transition-all"
                      style={{ width: `${earnedPct}%` }}
                      title={`Earned: ${formatRupees(m.earned)}`}
                    />
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-stone-200 overflow-hidden flex">
                    <div
                      className="h-full bg-emerald-600"
                      style={{ width: `${advPct}%` }}
                      title={`Advance: ${formatRupees(m.advance)}`}
                    />
                    <div
                      className="h-full bg-amber-600"
                      style={{ width: `${cashPct}%` }}
                      title={`Cash: ${formatRupees(m.cash)}`}
                    />
                    <div
                      className="h-full bg-sky-600"
                      style={{ width: `${upiPct}%` }}
                      title={`UPI: ${formatRupees(m.upi)}`}
                    />
                  </div>
                </div>
              </div>
            );
          })
          )}
        </div>
      </section>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => onOpenTab('ledger')}
          className="min-h-[56px] px-4 rounded-2xl bg-stone-900 hover:bg-stone-800 text-white font-extrabold text-sm flex items-center justify-between gap-2 transition-colors"
        >
          <span>Record Cash / UPI Entry</span>
          <ArrowRight className="w-4 h-4 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onOpenTab('discrepancy')}
          className={`min-h-[56px] px-4 rounded-2xl border font-extrabold text-sm flex items-center justify-between gap-2 transition-colors ${
            conflictCount > 0
              ? 'border-red-500 bg-red-50 text-red-900 hover:bg-red-100'
              : 'border-stone-300 bg-white text-stone-900 hover:bg-stone-50'
          }`}
        >
          <span className="flex items-center gap-2">
            {conflictCount > 0 ? (
              <AlertTriangle className="w-4 h-4 text-red-700" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
            )}
            <span>Discrepancy Check ({conflictCount})</span>
          </span>
          <ArrowRight className="w-4 h-4 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onOpenTab('history')}
          className="min-h-[56px] px-4 rounded-2xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-900 font-extrabold text-sm flex items-center justify-between gap-2 transition-colors"
        >
          <span>PDF Proof &amp; Financial History</span>
          <ArrowRight className="w-4 h-4 shrink-0" />
        </button>
      </div>
    </div>
  );
}
