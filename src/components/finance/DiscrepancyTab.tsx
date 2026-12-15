import {
  AlertOctagon,
  AlertTriangle,
  BellRing,
  Scale,
  ShieldAlert,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { UI_COPY } from '../../data/i18n';
import {
  DiscrepancyItem,
  FinancialSummary,
  LanguageCode,
} from '../../types';
import { formatRupees } from '../../utils/finance';
import { AnimatedCheckmark } from '../AnimatedCheckmark';
import { SpeakButton } from '../SpeakButton';

interface DiscrepancyTabProps {
  workerName: string;
  employerName: string;
  workerLang: LanguageCode;
  summary: FinancialSummary;
  discrepancies: DiscrepancyItem[];
  onSimulateConflict: () => void;
  onResolveDisputedEntry: (entryId: string, useAmount: number) => void;
  onOpenHelper: () => void;
}

export function DiscrepancyTab({
  workerName,
  employerName,
  workerLang,
  summary,
  discrepancies,
  onSimulateConflict,
  onResolveDisputedEntry,
  onOpenHelper,
}: DiscrepancyTabProps) {
  const copy = UI_COPY[workerLang] || UI_COPY.en;
  const alertItems = discrepancies.filter((d) => d.severity === 'alert');
  const notifyPartiesCount = discrepancies.filter((d) => d.notifyParties).length;

  const spokenSummary =
    workerLang === 'ta'
      ? discrepancies.length === 0
        ? `முரண்பாடு எதுவும் இல்லை. எதிர்பார்க்கப்படும் கூலி ${summary.totalEarned} ரூபாய் முழுமையாகச் செலுத்தப்பட்டது.`
        : `${discrepancies.length} கணக்கு வேறுபாடுகள் கண்டறியப்பட்டுள்ளன. எதிர்பார்க்கப்படும் கூலி ${summary.totalEarned} ரூபாய், செலுத்தப்பட்டது ${summary.totalSettled} ரூபாய், மீதி நிலுவை ${summary.remainingBalance} ரூபாய்.`
      : discrepancies.length === 0
      ? `No discrepancies detected. Expected wages ${summary.totalEarned} rupees match confirmed payments.`
      : `${discrepancies.length} discrepancy check items found. Expected wages ${summary.totalEarned} rupees, confirmed paid ${summary.totalSettled} rupees, remaining balance ${summary.remainingBalance} rupees.`;

  const bannerSpeech =
    workerLang === 'ta'
      ? `${workerName} மற்றும் ${employerName} இருவருக்கும் அறிவிப்பு: ${formatRupees(summary.remainingBalance)} மீதி அல்லது முரண்பாடு உள்ளது.`
      : `Both ${workerName} and ${employerName} notified of ${summary.remainingBalance} rupees gap or conflict.`;

  return (
    <div className="space-y-6">
      {/* Automated Comparison Header */}
      <section className="rounded-3xl border border-stone-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-stone-900">
              Automated Wage vs. Payment Discrepancy Engine
            </h2>
            <p className="text-xs text-stone-600 mt-0.5">
              Compares spoken agreed terms &amp; verified work days against mutually confirmed cash, UPI, and advance records.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onSimulateConflict}
              className="min-h-[44px] px-3.5 rounded-xl border border-red-400 bg-red-50 hover:bg-red-100 text-red-900 text-xs font-extrabold"
            >
              Simulate Conflict Demo
            </button>
            <SpeakButton
              text={spokenSummary}
              lang={workerLang}
              variant="primary"
              label={copy.readSummary}
              ariaLabel="Read discrepancy analysis aloud"
            />
          </div>
        </div>

        {/* Comparison Math Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
          <div className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-4">
            <div className="text-xs font-medium text-stone-500">
              Expected Wages Earned
            </div>
            <div className="text-2xl font-extrabold text-stone-900 tabular-nums mt-1">
              {formatRupees(summary.totalEarned)}
            </div>
            <div className="text-xs text-stone-600 tabular-nums">
              {summary.confirmedDaysWorked} days × {formatRupees(summary.dailyRate)}/day
            </div>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-4">
            <div className="text-xs font-medium text-stone-500">
              Confirmed Settlements Recorded
            </div>
            <div className="text-2xl font-extrabold text-emerald-800 tabular-nums mt-1">
              {formatRupees(summary.totalSettled)}
            </div>
            <div className="text-xs text-stone-600 tabular-nums">
              Adv {formatRupees(summary.advancePaid)} + Cash{' '}
              {formatRupees(summary.cashPaid)} + UPI {formatRupees(summary.upiPaid)}
            </div>
          </div>

          <div
            className={`rounded-2xl border p-4 ${
              summary.remainingBalance > 0 || alertItems.length > 0
                ? 'border-amber-400 bg-amber-50'
                : 'border-emerald-400 bg-emerald-50'
            }`}
          >
            <div className="text-xs font-bold text-stone-700">
              Expected vs. Settled Gap
            </div>
            <div className="text-2xl font-extrabold text-stone-900 tabular-nums mt-1">
              {formatRupees(summary.remainingBalance)}
            </div>
            <div className="text-xs font-semibold text-stone-700">
              {notifyPartiesCount > 0
                ? `Both ${workerName} & ${employerName} notified`
                : 'Fully reconciled'}
            </div>
          </div>
        </div>
      </section>

      {/* Both-Party Conflict Notification Banner */}
      {notifyPartiesCount > 0 && (
        <section className="rounded-3xl border-2 border-red-600 bg-red-50 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <BellRing className="w-6 h-6 text-red-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="text-sm font-extrabold text-red-950">
                Both-Party Notification Active ({workerName} &amp; {employerName})
              </div>
              <p className="text-xs text-red-900 leading-relaxed">
                {alertItems.length > 0
                  ? `${alertItems.length} conflicting ledger entry detected alongside ${formatRupees(summary.remainingBalance)} unpaid wage balance. Both parties receive spoken/screen alerts before sealing final settlement.`
                  : `Outstanding balance of ${formatRupees(summary.remainingBalance)} detected between expected wages and confirmed settlements. Both parties are notified.`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <SpeakButton
              text={bannerSpeech}
              lang={workerLang}
              variant="pill"
              ariaLabel="Read both-party notification aloud"
            />
            <button
              type="button"
              onClick={onOpenHelper}
              className="min-h-[48px] px-4 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-extrabold flex items-center gap-2 shrink-0"
            >
              <Scale className="w-4 h-4" />
              <span>Open Legal-Aid Desk</span>
            </button>
          </div>
        </section>
      )}

      {/* Breakdown List */}
      <section className="space-y-3">
        {discrepancies.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl border border-emerald-300 bg-emerald-50 p-6 flex items-center justify-between gap-3 text-emerald-950"
          >
            <div className="flex items-center gap-3">
              <AnimatedCheckmark size={22} tone="white" />
              <div>
                <div className="text-base font-extrabold">
                  Zero Discrepancies Detected
                </div>
                <div className="text-xs text-emerald-900">
                  All agreed terms, daily wages, advances, cash, and UPI records reconcile cleanly.
                </div>
              </div>
            </div>
            <SpeakButton
              text={spokenSummary}
              lang={workerLang}
              variant="pill"
              ariaLabel="Read zero discrepancy confirmation aloud"
            />
          </motion.div>
        ) : (
          <AnimatePresence initial={false}>
            {discrepancies.map((item) => {
              const isAlert = item.severity === 'alert';
              const isWarning = item.severity === 'warning';
              const itemSpeech =
                workerLang === 'ta'
                  ? `${item.title}. எதிர்பார்க்கப்படும் தொகை ${item.expectedAmount} ரூபாய். பதிவானது ${item.recordedAmount} ரூபாய். வித்தியாசம் ${item.differenceAmount} ரூபாய்.`
                  : `${item.title}. ${item.explanation}`;

              return (
                <motion.div
                  key={item.id}
                  layout
                  initial={{ opacity: 0, x: -16, y: 8 }}
                  animate={{ opacity: 1, x: 0, y: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                  className={`rounded-3xl border p-5 space-y-3 bg-white ${
                    isAlert
                      ? 'border-red-500'
                      : isWarning
                      ? 'border-amber-400'
                      : 'border-stone-200'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          isAlert
                            ? 'bg-red-100 text-red-800'
                            : isWarning
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-stone-100 text-stone-700'
                        }`}
                      >
                        {isAlert ? (
                          <AlertOctagon className="w-5 h-5" />
                        ) : isWarning ? (
                          <AlertTriangle className="w-5 h-5" />
                        ) : (
                          <ShieldAlert className="w-5 h-5" />
                        )}
                      </div>
                      <div className="space-y-1">
                        <h3 className="text-base font-extrabold text-stone-900">
                          {item.title}
                        </h3>
                        <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">
                          {item.explanation}
                        </p>
                        <div className="text-xs font-mono-tabular font-bold text-stone-600 pt-1">
                          Expected: {formatRupees(item.expectedAmount)} · Recorded:{' '}
                          {formatRupees(item.recordedAmount)} · Difference:{' '}
                          {formatRupees(item.differenceAmount)}
                        </div>
                      </div>
                    </div>

                    <SpeakButton
                      text={itemSpeech}
                      lang={workerLang}
                      variant="pill"
                      ariaLabel="Read discrepancy item aloud"
                    />
                  </div>

                  {isAlert && item.entryId && (
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-stone-100">
                      <button
                        type="button"
                        onClick={() =>
                          onResolveDisputedEntry(
                            item.entryId!,
                            item.recordedAmount
                          )
                        }
                        className="min-h-[44px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold"
                      >
                        Reconcile at Worker-Confirmed{' '}
                        {formatRupees(item.recordedAmount)}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onResolveDisputedEntry(
                            item.entryId!,
                            item.expectedAmount
                          )
                        }
                        className="min-h-[44px] px-4 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-900 text-xs font-bold"
                      >
                        Accept Contractor Amount{' '}
                        {formatRupees(item.expectedAmount)}
                      </button>
                    </div>
                  )}
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
      </section>
    </div>
  );
}
