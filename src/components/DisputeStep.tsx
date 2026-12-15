import {
  AlertOctagon,
  Check,
  CheckCircle2,
  Handshake,
  LifeBuoy,
  Scale,
  Volume2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { LANGUAGES, buildReadBackScript } from '../data/samples';
import {
  AgreementTerms,
  CheckInEntry,
  FinancialSummary,
  LanguageCode,
} from '../types';
import { speakText } from '../utils/speech';
import { AnimatedCheckmark } from './AnimatedCheckmark';
import { SpeakButton } from './SpeakButton';
import { TermsCardGrid } from './TermsCardGrid';

interface DisputeStepProps {
  workerName: string;
  employerName: string;
  workerLang: LanguageCode;
  employerLang: LanguageCode;
  terms: AgreementTerms;
  checkIns: CheckInEntry[];
  settledTotal?: number;
  financeSummary?: FinancialSummary;
  onGoToHelper: () => void;
  onOpenFinance?: () => void;
  onDisputeOpened?: () => void;
  onResolvedByReplay?: () => void;
  onEscalateToHelper?: () => void;
}

const LABELS = {
  en: {
    notPaidBtn: 'I was not paid',
    resolvedReplayBtn: 'Resolved by replay',
    escalateHelperBtn: 'Escalate to helper',
    resolvedNotice: 'Marked resolved by audio replay and logged to room events.',
  },
  ta: {
    notPaidBtn: 'எனக்குச் சம்பளம் கிடைக்கவில்லை',
    resolvedReplayBtn: 'மீள்ஒலி மூலம் தீர்ந்தது (Resolved by replay)',
    escalateHelperBtn: 'உதவியாளருக்கு அனுப்பு (Escalate to helper)',
    resolvedNotice: 'மீள்ஒலி மூலம் தீர்க்கப்பட்டதாக அறைப் பதிவில் சேர்க்கப்பட்டது.',
  },
  hi: {
    notPaidBtn: 'मुझे पैसे नहीं मिले',
    resolvedReplayBtn: 'रीप्ले से सुलझ गया (Resolved by replay)',
    escalateHelperBtn: 'हेल्पर को भेजें (Escalate to helper)',
    resolvedNotice: 'रीप्ले द्वारा समाधान रूम इवेंट लॉग में दर्ज किया गया।',
  },
};

export function DisputeStep({
  workerName,
  employerName,
  workerLang,
  employerLang,
  terms,
  checkIns,
  settledTotal,
  financeSummary,
  onGoToHelper,
  onOpenFinance,
  onDisputeOpened,
  onResolvedByReplay,
  onEscalateToHelper,
}: DisputeStepProps) {
  const L =
    workerLang === 'ta' ? LABELS.ta : workerLang === 'hi' ? LABELS.hi : LABELS.en;

  const [disputeOpened, setDisputeOpened] = useState(false);
  const [replayingSide, setReplayingSide] = useState<string | null>(null);
  const [showSettlement, setShowSettlement] = useState(false);
  const [settledMarked, setSettledMarked] = useState(false);
  const [resolvedReplayLogged, setResolvedReplayLogged] = useState(false);

  const confirmedDays =
    financeSummary?.confirmedDaysWorked ??
    checkIns.filter((c) => c.type === 'work' && c.confirmed).length;
  const checkInPaid = checkIns
    .filter((c) => c.type === 'payment' && c.confirmed)
    .reduce((sum, c) => sum + (c.amount || 0), 0);
  const totalPaid =
    financeSummary?.totalSettled ??
    (settledTotal !== undefined ? settledTotal : checkInPaid);
  const dailyRate = financeSummary?.dailyRate ?? (terms.dailyRate || 0);
  const earned = financeSummary?.totalEarned ?? confirmedDays * dailyRate;
  const balanceDue =
    financeSummary?.remainingBalance ?? Math.max(0, earned - totalPaid);

  const replayBothSides = () => {
    if (!disputeOpened) {
      onDisputeOpened?.();
    }
    setDisputeOpened(true);
    const workerScript = buildReadBackScript(workerLang, terms);
    const employerScript = buildReadBackScript(employerLang, terms);

    setReplayingSide(
      `Replaying terms to ${workerName} (${LANGUAGES[workerLang].name})...`
    );
    speakText(workerScript, workerLang, {
      onEnd: () => {
        setReplayingSide(
          `Replaying terms to ${employerName} (${LANGUAGES[employerLang].name})...`
        );
        speakText(employerScript, employerLang, {
          onEnd: () => setReplayingSide(null),
        });
      },
    });
  };

  const handleResolvedByReplay = () => {
    setResolvedReplayLogged(true);
    onResolvedByReplay?.();
    speakText(
      workerLang === 'ta'
        ? 'ஒப்பந்தம் மீண்டும் ஒலிபரப்பப்பட்டு தீர்க்கப்பட்டது.'
        : workerLang === 'hi'
        ? 'समझौते के रीप्ले से विवाद सुलझ गया।'
        : 'Dispute marked resolved by replay.',
      workerLang
    );
  };

  const handleEscalateToHelper = () => {
    onEscalateToHelper?.();
    onGoToHelper();
  };

  return (
    <div className="space-y-6">
      {/* Giant Primary Button */}
      <button
        type="button"
        onClick={replayBothSides}
        className="w-full min-h-[84px] rounded-3xl bg-red-700 hover:bg-red-800 active:scale-[0.99] text-white font-extrabold text-2xl flex items-center justify-center gap-3 transition-all"
      >
        <AlertOctagon className="w-8 h-8" />
        <span>{L.notPaidBtn}</span>
      </button>

      {/* Always-accessible Replay Resolution & Helper Escalation Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={handleResolvedByReplay}
          className={`min-h-[56px] rounded-2xl border-2 font-extrabold text-sm sm:text-base flex items-center justify-center gap-2.5 px-4 transition-colors ${
            resolvedReplayLogged
              ? 'border-emerald-700 bg-emerald-700 text-white'
              : 'border-emerald-700 bg-emerald-50 hover:bg-emerald-100 text-emerald-950'
          }`}
        >
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{L.resolvedReplayBtn}</span>
        </button>

        <button
          type="button"
          onClick={handleEscalateToHelper}
          className="min-h-[56px] rounded-2xl bg-stone-900 hover:bg-stone-800 text-white font-extrabold text-sm sm:text-base flex items-center justify-center gap-2.5 px-4 transition-colors"
        >
          <LifeBuoy className="w-5 h-5 shrink-0" />
          <span>{L.escalateHelperBtn}</span>
        </button>
      </div>

      {resolvedReplayLogged && (
        <div className="rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 flex items-center gap-2.5 text-xs font-extrabold text-emerald-950">
          <AnimatedCheckmark size={16} tone="emerald" />
          <span>{L.resolvedNotice}</span>
        </div>
      )}

      {replayingSide && (
        <div className="rounded-2xl bg-stone-900 text-amber-300 px-4 py-3.5 text-sm font-bold flex items-center gap-3">
          <Volume2 className="w-5 h-5 shrink-0" />
          <span>{replayingSide}</span>
        </div>
      )}

      {/* Side-by-side Agreed Terms & Check-in Timeline */}
      {disputeOpened && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {/* Left: Agreed Terms */}
            <section className="rounded-3xl border border-stone-200 bg-white p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-extrabold text-stone-900">
                  What Was Agreed
                </h2>
                <button
                  type="button"
                  onClick={replayBothSides}
                  className="min-h-[44px] px-3 rounded-xl bg-amber-100 text-amber-950 text-xs font-bold flex items-center gap-1.5"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>Replay Both</span>
                </button>
              </div>
              <TermsCardGrid terms={terms} voiceLang={workerLang} compact />
            </section>

            {/* Right: Check-In Timeline */}
            <section className="rounded-3xl border border-stone-200 bg-white p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-stone-900">
                    Check-In Timeline
                  </h2>
                  <span className="text-xs font-bold text-stone-600 tabular-nums">
                    {confirmedDays} days · ₹{totalPaid.toLocaleString('en-IN')} paid
                  </span>
                </div>
                <SpeakButton
                  text={
                    workerLang === 'ta'
                      ? `${confirmedDays} நாட்கள் வேலை. ${totalPaid} ரூபாய் வழங்கப்பட்டது. மீதி ${balanceDue} ரூபாய்.`
                      : `${confirmedDays} days confirmed worked. ${totalPaid} rupees paid so far. Balance due is ${balanceDue} rupees.`
                  }
                  lang={workerLang}
                  variant="pill"
                  ariaLabel="Read check-in timeline summary aloud"
                />
              </div>

              <div className="divide-y divide-stone-100 max-h-[320px] overflow-y-auto">
                {checkIns.length === 0 ? (
                  <div className="text-sm text-stone-500 py-4">
                    No check-ins recorded yet.
                  </div>
                ) : (
                  checkIns.map((item) => (
                    <div
                      key={item.id}
                      className="py-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                            item.confirmed
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {item.confirmed ? (
                            <Check className="w-4 h-4" />
                          ) : (
                            <X className="w-4 h-4" />
                          )}
                        </span>
                        <span className="text-sm font-semibold text-stone-800 truncate">
                          {item.dateLabel} · {item.prompt}
                        </span>
                      </div>
                      <span className="text-xs font-extrabold tabular-nums shrink-0 text-stone-700">
                        {item.confirmed
                          ? item.amount
                            ? `₹${item.amount.toLocaleString('en-IN')}`
                            : LANGUAGES[workerLang].haanWord
                          : LANGUAGES[workerLang].nahiWord}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>

          {/* Two Dispute Resolution Choices */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setShowSettlement(true)}
              className="min-h-[72px] rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-lg flex items-center justify-center gap-3 px-5"
            >
              <Handshake className="w-6 h-6" />
              <span>Settle here</span>
            </button>

            <button
              type="button"
              onClick={handleEscalateToHelper}
              className="min-h-[72px] rounded-2xl bg-stone-900 hover:bg-stone-800 text-white font-extrabold text-lg flex items-center justify-center gap-3 px-5"
            >
              <Scale className="w-6 h-6" />
              <span>Get free legal help</span>
            </button>
          </div>

          {/* Suggested Settlement Panel */}
          {showSettlement && (
            <section className="rounded-3xl border-2 border-emerald-600 bg-emerald-50 p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xl font-extrabold text-stone-900">
                  Suggested Settlement
                </h3>
                <SpeakButton
                  text={
                    workerLang === 'ta'
                      ? `பரிந்துரைக்கப்பட்ட தீர்வு: ${confirmedDays} நாட்கள், மொத்தம் ${earned} ரூபாய். கழித்து ${totalPaid} ரூபாய், மீதி ${balanceDue} ரூபாய்.`
                      : `Suggested settlement: ${confirmedDays} days times ${dailyRate} rupees equals ${earned} rupees. Minus ${totalPaid} rupees already paid. Balance due is ${balanceDue} rupees.`
                  }
                  lang={workerLang}
                  variant="primary"
                  ariaLabel="Read suggested settlement aloud"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-2xl bg-white border border-emerald-200 p-3.5">
                  <div className="text-xs font-medium text-stone-500">
                    Confirmed Days × Rate
                  </div>
                  <div className="text-lg font-extrabold text-stone-900 tabular-nums">
                    {confirmedDays} × ₹{dailyRate.toLocaleString('en-IN')} = ₹
                    {earned.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="rounded-2xl bg-white border border-emerald-200 p-3.5">
                  <div className="text-xs font-medium text-stone-500">
                    Already Paid / Advance
                  </div>
                  <div className="text-lg font-extrabold text-stone-900 tabular-nums">
                    − ₹{totalPaid.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="rounded-2xl bg-emerald-800 text-white p-3.5">
                  <div className="text-xs font-medium text-emerald-100">
                    Suggested Balance Due
                  </div>
                  <div className="text-2xl font-extrabold tabular-nums">
                    ₹{balanceDue.toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSettledMarked(true);
                  speakText(
                    workerLang === 'ta'
                      ? `மீதித் தொகை ${balanceDue} ரூபாய் தீர்வு உறுதி செய்யப்பட்டது.`
                      : `Suggested settlement is ${balanceDue} rupees.`,
                    workerLang
                  );
                }}
                className="w-full min-h-[56px] rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-base flex items-center justify-center gap-2"
              >
                {settledMarked ? (
                  <AnimatedCheckmark size={18} tone="white" />
                ) : (
                  <Check className="w-5 h-5" />
                )}
                <span>
                  {settledMarked
                    ? `Marked Settled for ₹${balanceDue.toLocaleString('en-IN')}`
                    : `Confirm ₹${balanceDue.toLocaleString('en-IN')} Settlement`}
                </span>
              </button>
            </section>
          )}
        </div>
      )}

      {onOpenFinance && (
        <button
          type="button"
          onClick={onOpenFinance}
          className="w-full min-h-[56px] rounded-2xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-900 font-extrabold text-sm"
        >
          Open Wage Ledger &amp; Discrepancy Analysis
        </button>
      )}
    </div>
  );
}
