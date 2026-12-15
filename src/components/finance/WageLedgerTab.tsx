import {
  AlertTriangle,
  Banknote,
  Check,
  CheckCircle2,
  Lock,
  Plus,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { UI_COPY, localizePromptSpeech } from '../../data/i18n';
import { LANGUAGES } from '../../data/samples';
import {
  FinancialSummary,
  LanguageCode,
  LedgerEntry,
  LedgerEntryCategory,
  PartyRole,
} from '../../types';
import {
  containsForbiddenSensitiveTerms,
  formatRupees,
  isLedgerEntryConfirmed,
  verifyLedgerChain,
} from '../../utils/finance';
import { checkTextSafetyGuardrail } from '../../utils/guardrails';
import { AnimatedCheckmark } from '../AnimatedCheckmark';
import { SpeakButton } from '../SpeakButton';

interface WageLedgerTabProps {
  agreementId: string;
  workerName: string;
  employerName: string;
  workerLang: LanguageCode;
  sealedHash: string;
  ledger: LedgerEntry[];
  summary: FinancialSummary;
  onAddLedgerEntry: (params: {
    category: LedgerEntryCategory;
    amount: number;
    daysWorked?: number;
    dailyRate?: number;
    txReference: string;
    note: string;
    enteredBy: PartyRole;
  }) => void;
  onConfirmEntry: (entryId: string, role: PartyRole) => void;
  onDisputeEntry: (
    entryId: string,
    reportedAmount: number,
    reason: string
  ) => void;
}

interface ActionFeedback {
  key: string;
  action: 'recorded' | 'confirmed';
  category: LedgerEntryCategory;
  amount: number;
  txReference: string;
  title: string;
  subtitle: string;
}

export function WageLedgerTab({
  workerName,
  employerName,
  workerLang,
  sealedHash,
  ledger,
  summary,
  onAddLedgerEntry,
  onConfirmEntry,
  onDisputeEntry,
}: WageLedgerTabProps) {
  const copy = UI_COPY[workerLang] || UI_COPY.en;

  const [entryType, setEntryType] = useState<LedgerEntryCategory>('cash_payment');
  const [amountInput, setAmountInput] = useState(
    summary.remainingBalance > 0
      ? String(summary.remainingBalance)
      : summary.dailyRate > 0
      ? String(summary.dailyRate)
      : ''
  );
  const [daysInput, setDaysInput] = useState('1');
  const [txRefInput, setTxRefInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [enteredBy, setEnteredBy] = useState<PartyRole>('employer');
  const [formError, setFormError] = useState<string | null>(null);

  const [feedback, setFeedback] = useState<ActionFeedback | null>(null);
  const [recentlyChangedId, setRecentlyChangedId] = useState<string | null>(null);

  // Worker discrepancy form state per pending entry
  const [disputingId, setDisputingId] = useState<string | null>(null);
  const [reportedAmt, setReportedAmt] = useState('');
  const [disputeReason, setDisputeReason] = useState('');
  const [disputeError, setDisputeError] = useState<string | null>(null);

  // SHA-256 chain verification readout
  const [chainResult, setChainResult] = useState<{
    checked: boolean;
    valid: boolean;
    brokenIndex: number | null;
  } | null>(null);

  useEffect(() => {
    if (!feedback) return;
    const t = setTimeout(() => setFeedback(null), 5000);
    return () => clearTimeout(t);
  }, [feedback]);

  useEffect(() => {
    if (!recentlyChangedId) return;
    const t = setTimeout(() => setRecentlyChangedId(null), 3200);
    return () => clearTimeout(t);
  }, [recentlyChangedId]);

  const pendingWorkerConfirmations = ledger.filter(
    (item) => !item.workerConfirmed && !item.disputed
  );
  const pendingEmployerConfirmations = ledger.filter(
    (item) => !item.employerConfirmed && !item.disputed
  );

  const handleSubmitEntry = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const noteSafety = checkTextSafetyGuardrail(
      `${txRefInput} ${noteInput}`,
      workerLang
    );
    if (!noteSafety.safe) {
      setFormError(
        noteSafety.reason ||
          'Error: Vulgar, abusive, or harsh language is not allowed.'
      );
      return;
    }

    if (
      containsForbiddenSensitiveTerms(noteInput) ||
      containsForbiddenSensitiveTerms(txRefInput)
    ) {
      setFormError(
        'Security rule: Never enter bank PINs, UPI PINs, or OTPs. Only enter a non-sensitive reference or note.'
      );
      return;
    }

    if (entryType === 'wage_earned' && (!summary.dailyRate || summary.dailyRate <= 0)) {
      setFormError('Set a valid daily wage rate in Deal Terms first before logging daily wages.');
      return;
    }

    const parsedAmount =
      entryType === 'wage_earned'
        ? Math.max(1, Number(daysInput) || 1) * summary.dailyRate
        : Number(amountInput);

    if (!parsedAmount || Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      setFormError('Enter a valid rupee amount greater than zero.');
      return;
    }

    const prefix =
      entryType === 'cash_payment'
        ? 'ZBN-CASH'
        : entryType === 'upi_payment'
        ? 'UPI-REF'
        : entryType === 'advance'
        ? 'ZBN-ADV'
        : entryType === 'deduction'
        ? 'ZBN-DED'
        : 'ZBN-WAGE';

    const autoRef =
      txRefInput.trim() ||
      `${prefix}-${String(Date.now()).slice(-6)}`;

    const defaultNote =
      entryType === 'cash_payment'
        ? 'Cash payment recorded digitally (offline cash — not a bank transaction)'
        : entryType === 'upi_payment'
        ? 'UPI payment logged with reference (recordkeeping only)'
        : entryType === 'advance'
        ? 'Advance amount recorded for mutual confirmation'
        : entryType === 'deduction'
        ? 'Agreed deduction entry awaiting both-party approval'
        : `${Math.max(1, Number(daysInput) || 1)} day(s) wage earned at ${formatRupees(summary.dailyRate)}/day`;

    onAddLedgerEntry({
      category: entryType,
      amount: parsedAmount,
      daysWorked:
        entryType === 'wage_earned'
          ? Math.max(1, Number(daysInput) || 1)
          : undefined,
      dailyRate:
        entryType === 'wage_earned' ? summary.dailyRate : undefined,
      txReference: autoRef,
      note: noteInput.trim() || defaultNote,
      enteredBy: entryType === 'cash_payment' ? 'employer' : enteredBy,
    });

    setFeedback({
      key: `fb-${Date.now()}`,
      action: 'recorded',
      category: entryType,
      amount: parsedAmount,
      txReference: autoRef,
      title:
        entryType === 'cash_payment'
          ? copy.finTech.cashRequestRecordedMsg
          : copy.finTech.ledgerRecordedMsg,
      subtitle: `${formatRupees(parsedAmount)} · ${autoRef} · ${
        entryType === 'cash_payment'
          ? `Awaiting ${workerName} ${LANGUAGES[workerLang].haanWord}`
          : 'Awaiting both-party approval'
      }`,
    });
    setRecentlyChangedId(autoRef);

    setTxRefInput('');
    setNoteInput('');
    setChainResult(null);
  };

  const handleConfirmClick = (item: LedgerEntry, role: PartyRole) => {
    onConfirmEntry(item.id, role);
    setRecentlyChangedId(item.id);
    setFeedback({
      key: `cfb-${Date.now()}`,
      action: 'confirmed',
      category: item.category,
      amount: item.amount,
      txReference: item.txReference,
      title: copy.finTech.entryConfirmedMsg,
      subtitle: `${formatRupees(item.amount)} · ${item.txReference} · ${
        role === 'worker' ? workerName : employerName
      } confirmed`,
    });
  };

  const runIntegrityCheck = async () => {
    const res = await verifyLedgerChain(ledger, sealedHash);
    setChainResult({
      checked: true,
      valid: res.valid,
      brokenIndex: res.brokenIndex,
    });
  };

  const categoryLabel = (cat: LedgerEntryCategory): string => {
    switch (cat) {
      case 'cash_payment':
        return 'Cash (Offline Record · Not Bank Tx)';
      case 'upi_payment':
        return 'UPI Reference Record';
      case 'advance':
        return 'Advance';
      case 'deduction':
        return 'Deduction';
      case 'wage_earned':
        return 'Wages Earned';
    }
  };

  const categorySpoken = (cat: LedgerEntryCategory): string => {
    if (workerLang === 'ta') {
      switch (cat) {
        case 'cash_payment':
          return 'ரொக்கக் கூலி பதிவு';
        case 'upi_payment':
          return 'யுபிஐ பதிவு';
        case 'advance':
          return 'முன்பணம்';
        case 'deduction':
          return 'பிடித்தம்';
        case 'wage_earned':
          return 'சம்பாதித்த கூலி';
      }
    }
    if (workerLang === 'hi') {
      switch (cat) {
        case 'cash_payment':
          return 'नकद भुगतान';
        case 'upi_payment':
          return 'यूपीआई भुगतान';
        case 'advance':
          return 'एडवांस';
        case 'deduction':
          return 'कटौती';
        case 'wage_earned':
          return 'कमाई हुई मजदूरी';
      }
    }
    return categoryLabel(cat);
  };

  const totalsSpeech =
    workerLang === 'ta'
      ? `மொத்த சம்பாத்தியம் ${summary.totalEarned} ரூபாய். செலுத்தப்பட்டது ${summary.totalSettled} ரூபாய். ரொக்கம் ${summary.cashPaid} ரூபாய், யுபிஐ ${summary.upiPaid} ரூபாய், முன்பணம் ${summary.advancePaid} ரூபாய். மீதி வரவேண்டிய தொகை ${summary.remainingBalance} ரூபாய்.`
      : workerLang === 'hi'
      ? `कुल कमाई ${summary.totalEarned} रुपये। कुल भुगतान ${summary.totalSettled} रुपये। नकद ${summary.cashPaid} रुपये, यूपीआई ${summary.upiPaid} रुपये, एडवांस ${summary.advancePaid} रुपये। बाकी बकाया ${summary.remainingBalance} रुपये।`
      : `Total earned ${summary.totalEarned} rupees. Confirmed settled ${summary.totalSettled} rupees. Cash ${summary.cashPaid} rupees, UPI ${summary.upiPaid} rupees, advance ${summary.advancePaid} rupees. Remaining balance ${summary.remainingBalance} rupees.`;

  const ledgerTimelineSpeech =
    workerLang === 'ta'
      ? `மொத்தம் ${ledger.length} பதிவுகள். மொத்த சம்பாத்தியம் ${summary.totalEarned} ரூபாய். மீதி ${summary.remainingBalance} ரூபாய்.`
      : `Tamper evident ledger has ${ledger.length} entries. Total earned ${summary.totalEarned} rupees, remaining balance ${summary.remainingBalance} rupees.`;

  return (
    <div className="space-y-6">
      {/* Live Totals Bar with Read Aloud */}
      <section className="rounded-3xl border border-stone-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-extrabold text-stone-700">
            {copy.finTech.tabLedger} · {workerName} &amp; {employerName}
          </div>
          <SpeakButton
            text={totalsSpeech}
            lang={workerLang}
            variant="pill"
            label={copy.readSummary}
            ariaLabel="Read live wage ledger totals aloud"
          />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-3.5">
            <div className="text-xs font-medium text-stone-500">
              {copy.finTech.totalEarned}
            </div>
            <div className="text-xl font-extrabold text-stone-900 tabular-nums mt-0.5">
              {formatRupees(summary.totalEarned)}
            </div>
          </div>
          <div className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-3.5">
            <div className="text-xs font-medium text-stone-500">
              {copy.finTech.confirmedSettled}
            </div>
            <div className="text-xl font-extrabold text-emerald-800 tabular-nums mt-0.5">
              {formatRupees(summary.totalSettled)}
            </div>
          </div>
          <div className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-3.5">
            <div className="text-xs font-medium text-stone-500">
              Cash · UPI · Adv
            </div>
            <div className="text-sm font-extrabold text-stone-900 tabular-nums mt-1">
              {formatRupees(summary.cashPaid)} · {formatRupees(summary.upiPaid)} ·{' '}
              {formatRupees(summary.advancePaid)}
            </div>
          </div>
          <div className="rounded-2xl border border-stone-900 bg-stone-900 text-white p-3.5">
            <div className="text-xs font-medium text-stone-300">
              {copy.finTech.remainingBalance}
            </div>
            <div className="text-xl font-extrabold text-amber-400 tabular-nums mt-0.5">
              {formatRupees(summary.remainingBalance)}
            </div>
          </div>
        </div>
      </section>

      {/* Smooth Slide-In Success Feedback Banner with Animated Checkmark */}
      <AnimatePresence mode="wait">
        {feedback && (
          <motion.div
            key={feedback.key}
            initial={{ opacity: 0, y: -16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            role="status"
            aria-live="polite"
            className="rounded-3xl border-2 border-emerald-600 bg-emerald-50 p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm"
          >
            <div className="flex items-center gap-3 min-w-0">
              <AnimatedCheckmark size={22} tone="white" />
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-emerald-950">
                  {feedback.title}
                </div>
                <div className="text-xs font-semibold text-emerald-800 font-mono-tabular">
                  {feedback.subtitle}
                </div>
              </div>
            </div>
            <SpeakButton
              text={`${feedback.title}. ${formatRupees(feedback.amount)}`}
              lang={workerLang}
              variant="pill"
              ariaLabel="Read confirmation status aloud"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Worker Confirmation Request Inbox (Cash Digitisation / Mutual Approval) */}
      {(pendingWorkerConfirmations.length > 0 ||
        pendingEmployerConfirmations.length > 0) && (
        <section className="rounded-3xl border-2 border-amber-500 bg-amber-50 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-stone-900">
                Pending Mutual Confirmation Requests (
                {pendingWorkerConfirmations.length +
                  pendingEmployerConfirmations.length}
                )
              </h2>
              <p className="text-xs text-stone-700">
                Payments become confirmed only after both Contractor and Worker approve.
              </p>
            </div>
            <SpeakButton
              text={
                workerLang === 'ta'
                  ? `${pendingWorkerConfirmations.length + pendingEmployerConfirmations.length} பதிவுகள் இரு தரப்பு சம்மதத்திற்கு காத்திருக்கின்றன.`
                  : `You have ${pendingWorkerConfirmations.length + pendingEmployerConfirmations.length} financial entry waiting for mutual confirmation.`
              }
              lang={workerLang}
              variant="pill"
              ariaLabel="Read pending confirmations aloud"
            />
          </div>

          <div className="space-y-3">
            <AnimatePresence initial={false}>
              {[...pendingWorkerConfirmations, ...pendingEmployerConfirmations]
                .filter(
                  (item, idx, arr) =>
                    arr.findIndex((x) => x.id === item.id) === idx
                )
                .map((item) => {
                  const needsWorker = !item.workerConfirmed;
                  const needsEmployer = !item.employerConfirmed;
                  const promptSpeech =
                    workerLang === 'ta'
                      ? item.category === 'cash_payment'
                        ? `${employerName} ${item.amount} ரூபாய் ரொக்கக் கூலி பதிவிட்டுள்ளார். ${workerName}, உங்களுக்கு ${item.amount} ரூபாய் ரொக்கம் கிடைத்ததா?`
                        : `${categorySpoken(item.category)}, ${item.amount} ரூபாய். சம்மதம் தேவை.`
                      : item.category === 'cash_payment'
                      ? `${employerName} recorded ${item.amount} rupees cash payment. Did ${workerName} receive ${item.amount} rupees in cash?`
                      : `${item.category.replace('_', ' ')} of ${item.amount} rupees awaits confirmation.`;

                  return (
                    <motion.div
                      key={item.id}
                      layout
                      initial={{ opacity: 0, x: -20, y: 8 }}
                      animate={{ opacity: 1, x: 0, y: 0 }}
                      exit={{ opacity: 0, x: 24, scale: 0.97 }}
                      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                      className="rounded-2xl border border-amber-300 bg-white p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="text-xs font-bold text-amber-900">
                            {categoryLabel(item.category)} · {item.txReference}
                          </div>
                          <div className="text-lg font-extrabold text-stone-900 tabular-nums">
                            {formatRupees(item.amount)}
                          </div>
                          <div className="text-xs text-stone-600">{item.note}</div>
                          <div className="text-[11px] font-semibold text-stone-500">
                            Contractor ({employerName}):{' '}
                            {item.employerConfirmed ? 'Confirmed' : 'Pending'} ·{' '}
                            Worker ({workerName}):{' '}
                            {item.workerConfirmed ? 'Confirmed' : 'Pending'}
                          </div>
                        </div>

                        <SpeakButton
                          text={promptSpeech}
                          lang={workerLang}
                          variant="pill"
                          ariaLabel="Listen to payment confirmation request"
                        />
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {needsWorker && (
                          <button
                            type="button"
                            onClick={() => handleConfirmClick(item, 'worker')}
                            className="min-h-[48px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 active:scale-[0.98] text-white font-extrabold text-xs flex items-center gap-1.5 transition-all"
                          >
                            <Check className="w-4 h-4" />
                            <span>
                              {workerName}: {LANGUAGES[workerLang].haanWord}{' '}
                              {workerLang === 'ta'
                                ? `(${LANGUAGES.ta.haanNativeWord} · Confirm Received)`
                                : '(Confirm Received)'}
                            </span>
                          </button>
                        )}
                        {needsEmployer && (
                          <button
                            type="button"
                            onClick={() => handleConfirmClick(item, 'employer')}
                            className="min-h-[48px] px-4 rounded-xl bg-stone-900 hover:bg-stone-800 active:scale-[0.98] text-white font-extrabold text-xs flex items-center gap-1.5 transition-all"
                          >
                            <Check className="w-4 h-4" />
                            <span>{employerName}: Confirm Entry</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setDisputingId(item.id);
                            setDisputeError(null);
                            setReportedAmt(String(Math.max(0, item.amount - 500)));
                            setDisputeReason(
                              `Actual amount received did not match ${formatRupees(item.amount)}.`
                            );
                          }}
                          className="min-h-[48px] px-4 rounded-xl border border-red-400 bg-red-50 hover:bg-red-100 text-red-900 font-extrabold text-xs flex items-center gap-1.5"
                        >
                          <X className="w-4 h-4" />
                          <span>
                            {LANGUAGES[workerLang].nahiWord} /{' '}
                            {workerLang === 'ta'
                              ? `${LANGUAGES.ta.nahiNativeWord} · Flag Mismatch`
                              : 'Flag Mismatch'}
                          </span>
                        </button>
                      </div>

                      {disputingId === item.id && (
                        <div className="rounded-xl border border-red-200 bg-red-50/70 p-3 space-y-2.5">
                          <div className="text-xs font-bold text-red-900">
                            Report Actual Amount Received (Creates Both-Party Conflict Notice)
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              type="number"
                              min={0}
                              value={reportedAmt}
                              onChange={(e) => setReportedAmt(e.target.value)}
                              placeholder="Actual amount received (₹)"
                              className="min-h-[44px] rounded-xl border border-red-300 bg-white px-3 text-sm font-bold text-stone-900 tabular-nums"
                            />
                            <input
                              type="text"
                              value={disputeReason}
                              onChange={(e) => {
                                setDisputeReason(e.target.value);
                                if (disputeError) setDisputeError(null);
                              }}
                              aria-invalid={Boolean(disputeError)}
                              placeholder="Short reason"
                              className={`min-h-[44px] rounded-xl border bg-white px-3 text-sm text-stone-900 ${
                                disputeError
                                  ? 'border-red-600 ring-1 ring-red-500'
                                  : 'border-red-300'
                              }`}
                            />
                          </div>
                          {disputeError && (
                            <div
                              role="alert"
                              className="rounded-xl border-2 border-red-600 bg-red-50 px-3 py-2 text-xs font-bold text-red-950 flex items-center justify-between gap-2"
                            >
                              <div className="flex items-start gap-2">
                                <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                                <span>{disputeError}</span>
                              </div>
                              <SpeakButton text={disputeError} lang={workerLang} />
                            </div>
                          )}
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                const reasonCheck = checkTextSafetyGuardrail(
                                  disputeReason,
                                  workerLang
                                );
                                if (!reasonCheck.safe) {
                                  setDisputeError(
                                    reasonCheck.reason ||
                                      'Error: Vulgar, abusive, or harsh language is not allowed.'
                                  );
                                  return;
                                }
                                setDisputeError(null);
                                onDisputeEntry(
                                  item.id,
                                  Number(reportedAmt) || 0,
                                  disputeReason.trim() || 'Amount mismatch flagged'
                                );
                                setDisputingId(null);
                              }}
                              className="min-h-[44px] px-4 rounded-xl bg-red-700 text-white text-xs font-extrabold"
                            >
                              Submit Conflict Notice
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDisputingId(null);
                                setDisputeError(null);
                              }}
                              className="min-h-[44px] px-3 rounded-xl border border-stone-300 bg-white text-stone-700 text-xs font-bold"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  );
                })}
            </AnimatePresence>
          </div>
        </section>
      )}

      {/* Cash Transaction Digitisation & Ledger Entry Form */}
      <section className="rounded-3xl border border-stone-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-stone-900">
              {copy.finTech.cashFormHeading}
            </h2>
            <p className="text-xs text-stone-600 mt-0.5">
              Cash entries require worker approval and are never misrepresented as bank transactions. Never enter bank PINs, UPI PINs, or OTPs.
            </p>
          </div>
          <SpeakButton
            text={localizePromptSpeech(workerLang, 'cash_rules')}
            lang={workerLang}
            variant="pill"
            ariaLabel="Read cash digitisation rules aloud"
          />
        </div>

        {/* Category Segmented Tabs */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'cash_payment', label: 'Cash Payment (Digitise)', icon: Banknote },
              { id: 'upi_payment', label: 'UPI Reference', icon: Smartphone },
              { id: 'wage_earned', label: 'Daily Wages Earned', icon: Plus },
              { id: 'advance', label: 'Advance', icon: Plus },
              { id: 'deduction', label: 'Deduction', icon: AlertTriangle },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = entryType === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setEntryType(tab.id);
                  setFormError(null);
                  if (tab.id === 'cash_payment') setEnteredBy('employer');
                }}
                className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-extrabold flex items-center gap-1.5 transition-colors ${
                  active
                    ? 'border-stone-900 bg-stone-900 text-white'
                    : 'border-stone-200 bg-[#FAF8F4] text-stone-800 hover:border-stone-400'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmitEntry} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {entryType === 'wage_earned' ? (
              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1">
                  Working Days ({formatRupees(summary.dailyRate)}/day)
                </label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={daysInput}
                  onChange={(e) => setDaysInput(e.target.value)}
                  className="w-full min-h-[48px] rounded-xl border border-stone-300 px-3 text-sm font-bold text-stone-900 tabular-nums"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1">
                  Amount (₹)
                </label>
                <input
                  type="number"
                  min={1}
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  className="w-full min-h-[48px] rounded-xl border border-stone-300 px-3 text-sm font-bold text-stone-900 tabular-nums"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-stone-600 mb-1">
                Transaction / Receipt Ref (No PIN/OTP)
              </label>
              <input
                type="text"
                value={txRefInput}
                onChange={(e) => setTxRefInput(e.target.value)}
                placeholder={
                  entryType === 'upi_payment'
                    ? 'e.g. UPI-REF-552190'
                    : 'Auto-generated if blank'
                }
                className="w-full min-h-[48px] rounded-xl border border-stone-300 px-3 text-sm text-stone-900 font-mono-tabular"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-600 mb-1">
                Entered By
              </label>
              <select
                value={entryType === 'cash_payment' ? 'employer' : enteredBy}
                disabled={entryType === 'cash_payment'}
                onChange={(e) => setEnteredBy(e.target.value as PartyRole)}
                className="w-full min-h-[48px] rounded-xl border border-stone-300 bg-white px-3 text-sm font-bold text-stone-900 disabled:bg-stone-100"
              >
                <option value="employer">Contractor ({employerName})</option>
                <option value="worker">Worker ({workerName})</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder={
                entryType === 'cash_payment'
                  ? 'Note (e.g. Weekly cash paid at site — offline cash)'
                  : 'Short description for both parties...'
              }
              className="flex-1 min-h-[48px] rounded-xl border border-stone-300 px-3.5 text-sm text-stone-900"
            />
            <button
              type="submit"
              className="min-h-[48px] px-5 rounded-xl bg-amber-600 hover:bg-amber-700 active:scale-[0.98] text-white font-extrabold text-sm flex items-center justify-center gap-2 shrink-0 transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>
                {entryType === 'cash_payment'
                  ? copy.finTech.sendCashRequest
                  : copy.finTech.addLedgerEntry}
              </span>
            </button>
          </div>

          {formError && (
            <div
              role="alert"
              className="rounded-xl border-2 border-red-600 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-950 flex items-center justify-between gap-2"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
              <SpeakButton text={formError} lang={workerLang} />
            </div>
          )}
        </form>
      </section>

      {/* Tamper-Evident SHA-256 Hash-Chained Ledger */}
      <section className="rounded-3xl border border-stone-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-stone-900">
              {copy.finTech.ledgerTitle} ({ledger.length})
            </h2>
            <p className="text-xs text-stone-600">
              Every record links via SHA-256 to the previous hash and captures who confirmed and when.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SpeakButton
              text={ledgerTimelineSpeech}
              lang={workerLang}
              variant="pill"
              label={copy.readAll}
              ariaLabel="Read ledger summary aloud"
            />
            <button
              type="button"
              onClick={runIntegrityCheck}
              className="min-h-[44px] px-4 rounded-xl border border-emerald-600 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-extrabold flex items-center gap-1.5"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{copy.finTech.verifyChainBtn}</span>
            </button>
          </div>
        </div>

        <AnimatePresence>
          {chainResult?.checked && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              className={`rounded-2xl border px-4 py-3 text-xs font-bold flex items-center justify-between gap-2 ${
                chainResult.valid
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                  : 'border-red-300 bg-red-50 text-red-900'
              }`}
            >
              <span className="flex items-center gap-2">
                {chainResult.valid ? (
                  <AnimatedCheckmark size={16} tone="emerald" />
                ) : (
                  <Lock className="w-4 h-4 shrink-0" />
                )}
                <span>
                  {chainResult.valid
                    ? `SHA-256 Chain Verified: All ${ledger.length} ledger entries match their sequential hashes cleanly with zero tampering.`
                    : `Hash mismatch detected at entry #${(chainResult.brokenIndex ?? 0) + 1}.`}
                </span>
              </span>
              <SpeakButton
                text={
                  chainResult.valid
                    ? workerLang === 'ta'
                      ? `அனைத்து ${ledger.length} பதிவுகளும் SHA-256 மூலம் சரிபார்க்கப்பட்டன.`
                      : `All ${ledger.length} ledger entries verified cleanly.`
                    : `Hash mismatch detected.`
                }
                lang={workerLang}
              />
            </motion.div>
          )}
        </AnimatePresence>

        <div className="divide-y divide-stone-200">
          <AnimatePresence initial={false}>
            {ledger.map((item) => {
              const confirmed = isLedgerEntryConfirmed(item);
              const isHighlighted =
                recentlyChangedId === item.id ||
                recentlyChangedId === item.txReference;
              const rowSpeech =
                workerLang === 'ta'
                  ? `${item.dateLabel}. ${categorySpoken(item.category)}. தொகை ${item.amount} ரூபாய். நிலை: ${
                      item.disputed
                        ? 'முரண்பாடு உள்ளது'
                        : confirmed
                        ? 'இருவரும் உறுதிப்படுத்தினர்'
                        : 'சம்மதம் நிலுவையில்'
                    }.`
                  : `${item.dateLabel}. ${categorySpoken(item.category)}. Amount ${item.amount} rupees. Status: ${
                      item.disputed
                        ? 'Conflict flagged'
                        : confirmed
                        ? 'Both confirmed'
                        : 'Awaiting mutual approval'
                    }.`;

              return (
                <motion.div
                  key={item.id}
                  layout
                  initial={{ opacity: 0, x: -18, y: 8 }}
                  animate={{ opacity: 1, x: 0, y: 0 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  className={`py-4 px-2 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                    isHighlighted ? 'bg-emerald-50/80' : ''
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                      <span className="text-stone-900">
                        {categoryLabel(item.category)}
                      </span>
                      <span aria-hidden="true" className="text-stone-400">
                        ·
                      </span>
                      <span className="font-mono-tabular text-stone-600">
                        {item.txReference}
                      </span>
                      <span aria-hidden="true" className="text-stone-400">
                        ·
                      </span>
                      <span className="text-stone-500">{item.dateLabel}</span>
                    </div>

                    <p className="text-sm font-medium text-stone-800">
                      {item.note}
                    </p>

                    <div className="text-[11px] text-stone-500 font-mono-tabular space-x-2">
                      <span>
                        Worker: {item.workerConfirmed ? 'Confirmed' : 'Pending'}
                      </span>
                      <span>|</span>
                      <span>
                        Contractor:{' '}
                        {item.employerConfirmed ? 'Confirmed' : 'Pending'}
                      </span>
                      <span>|</span>
                      <span>Hash: {item.entryHash.slice(0, 14)}…</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="flex flex-col items-end gap-1">
                      <div className="text-lg font-extrabold text-stone-900 tabular-nums">
                        {item.category === 'wage_earned' ? '+' : ''}
                        {formatRupees(item.amount)}
                      </div>
                      <div
                        className={`text-xs font-extrabold flex items-center gap-1.5 ${
                          item.disputed
                            ? 'text-red-700'
                            : confirmed
                            ? 'text-emerald-800'
                            : 'text-amber-800'
                        }`}
                      >
                        {item.disputed ? (
                          <>
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>Conflict Flagged</span>
                          </>
                        ) : confirmed ? (
                          isHighlighted ? (
                            <>
                              <AnimatedCheckmark size={14} tone="emerald" />
                              <span>Both Confirmed</span>
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Both Confirmed</span>
                            </>
                          )
                        ) : (
                          <span>Awaiting Mutual Approval</span>
                        )}
                      </div>
                    </div>

                    <SpeakButton
                      text={rowSpeech}
                      lang={workerLang}
                      ariaLabel={`Read ${item.txReference} entry aloud`}
                    />
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      </section>
    </div>
  );
}
