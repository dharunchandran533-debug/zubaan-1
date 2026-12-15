import {
  AlertTriangle,
  Banknote,
  Building2,
  Check,
  Landmark,
  Smartphone,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import {
  AgreementTerms,
  FinancialSummary,
  LanguageCode,
  PartyRole,
  PaydayMode,
  PaydayPaymentRecord,
} from '../../types';
import {
  containsForbiddenSensitiveTerms,
  formatRupees,
} from '../../utils/finance';
import { checkTextSafetyGuardrail } from '../../utils/guardrails';
import { AnimatedCheckmark } from '../AnimatedCheckmark';
import { SpeakButton } from '../SpeakButton';

interface PaydayTabProps {
  agreementId: string;
  workerName: string;
  employerName: string;
  workerLang: LanguageCode;
  terms: AgreementTerms;
  summary: FinancialSummary;
  paydayRecords: PaydayPaymentRecord[];
  startingBankBalance: number;
  onChangeStartingBankBalance: (bal: number) => void;
  contractorClaimedRate: number | null;
  onChangeContractorClaimedRate: (rate: number | null) => void;
  onRecordPaydayPayment: (params: {
    amountDue: number;
    amountPaid: number;
    mode: PaydayMode;
    referenceNumber: string;
  }) => void;
  onConfirmPaydayRecord: (recordId: string, role: PartyRole) => void;
  onOpenCertificate?: () => void;
  onGenerateStatement?: () => void;
}

const LABELS = {
  en: {
    heading: 'Payday Settlement & Simulated Mock-Bank',
    subtitle:
      'Compare calculated net wage due against amount paid, capture separate worker and contractor confirmations, and observe simulated bank balance updates.',
    calcTitle: 'Payday Net Calculation (Computed in Code)',
    daysLabel: 'Confirmed Days × Daily Rate',
    advanceDeductionLabel: 'Advance & Prior Settlements',
    netDueLabel: 'Calculated Net Payday Due',
    contractorClaimTitle: 'Contractor Payday Claim Check',
    contractorClaimLabel: 'Contractor claimed daily rate (₹)',
    claimDiffPrefix: 'Difference flagged:',
    recordHeading: 'Record Payday Payment',
    amountLabel: 'Payment Amount (₹)',
    modeLabel: 'Payment Mode',
    refLabel: 'Reference Number (optional — recorded, not verified)',
    refBadge: 'recorded, not verified',
    recordBtn: 'Record Payday Payment',
    confirmWorker: 'Worker Confirm',
    confirmEmployer: 'Contractor Confirm',
    bothConfirmed: 'Both Parties Confirmed',
    diffAlertTitle: 'Amount Difference Flagged',
    bankTitle: 'Worker Simulated Bank Screen',
    bankBadge: 'Simulated. Not bank-verified.',
    bankStartLabel: 'Editable Starting Balance (₹)',
    bankCurrentLabel: 'Current Simulated Balance',
    bankUpiNote:
      'Rises automatically after confirmed UPI or bank transfer payments. Cash payments do not change bank balance.',
    noPayments: 'No payday payments recorded in this session yet.',
  },
  ta: {
    heading: 'சம்பள நாள் கணக்கு & மாதிரி வங்கித் திரை',
    subtitle:
      'கணக்கிடப்பட்ட நிகர கூலியையும் செலுத்திய தொகையையும் ஒப்பிட்டு, தொழிலாளர் மற்றும் ஒப்பந்ததாரர் தனித்தனி சம்மதம் பெறுங்கள்.',
    calcTitle: 'சம்பள நாள் நிகர கணக்கீடு',
    daysLabel: 'உறுதியான நாட்கள் × தினக்கூலி',
    advanceDeductionLabel: 'முன்பணம் & முந்தைய வரவுகள்',
    netDueLabel: 'வழங்க வேண்டிய நிகர சம்பளம்',
    contractorClaimTitle: 'ஒப்பந்ததாரர் கோரிய தொகை சரிபார்ப்பு',
    contractorClaimLabel: 'ஒப்பந்ததாரர் கூறிய தினக்கூலி (₹)',
    claimDiffPrefix: 'வேறுபாடு கண்டறியப்பட்டது:',
    recordHeading: 'சம்பள நாள் பணம் பதிவு செய்க',
    amountLabel: 'செலுத்தும் தொகை (₹)',
    modeLabel: 'பணம் செலுத்தும் முறை',
    refLabel: 'குறிப்பு எண் (விருப்பம் — பதிவு செய்யப்பட்டது, சரிபார்க்கப்படவில்லை)',
    refBadge: 'பதிவு செய்யப்பட்டது, சரிபார்க்கப்படவில்லை',
    recordBtn: 'சம்பளப் பணத்தை பதிவு செய்க',
    confirmWorker: 'தொழிலாளர் சம்மதம்',
    confirmEmployer: 'ஒப்பந்ததாரர் சம்மதம்',
    bothConfirmed: 'இரு தரப்பும் உறுதி செய்தனர்',
    diffAlertTitle: 'தொகை வேறுபாடு எச்சரிக்கை',
    bankTitle: 'தொழிலாளர் மாதிரி வங்கி இருப்பு',
    bankBadge: 'மாதிரி கணக்கு. வங்கி சரிபார்க்கப்பட்டதல்ல.',
    bankStartLabel: 'திருத்தக்கூடிய ஆரம்ப இருப்பு (₹)',
    bankCurrentLabel: 'தற்போதைய மாதிரி இருப்பு',
    bankUpiNote:
      'உறுதியான UPI அல்லது வங்கிப் பரிமாற்றத்திற்குப் பிறகு இருப்பு உயரும். ரொக்கப் பணம் வங்கி இருப்பை மாற்றாது.',
    noPayments: 'இந்த அமர்வில் சம்பளப் பணப் பதிவுகள் இன்னும் இல்லை.',
  },
  hi: {
    heading: 'पे-डे भुगतान और सिम्युलेटेड बैंक स्क्रीन',
    subtitle:
      'गणना की गई शुद्ध मजदूरी की तुलना भुगतान राशि से करें, दोनों पक्षों की अलग पुष्टि लें और सिम्युलेटेड बैंक बैलेंस देखें।',
    calcTitle: 'पे-डे शुद्ध गणना (कोड द्वारा गणना)',
    daysLabel: 'पक्के दिन × रोज़ाना मजदूरी',
    advanceDeductionLabel: 'एडवांस और पिछला भुगतान',
    netDueLabel: 'देय शुद्ध मजदूरी',
    contractorClaimTitle: 'ठेकेदार के दावे की जांच',
    contractorClaimLabel: 'ठेकेदार द्वारा बताई गई रोज़ाना दर (₹)',
    claimDiffPrefix: 'अंतर पकड़ा गया:',
    recordHeading: 'पे-डे भुगतान दर्ज करें',
    amountLabel: 'भुगतान राशि (₹)',
    modeLabel: 'भुगतान का तरीका',
    refLabel: 'रेफरेंस नंबर (वैकल्पिक — दर्ज किया गया, सत्यापित नहीं)',
    refBadge: 'दर्ज किया गया, सत्यापित नहीं',
    recordBtn: 'पे-डे भुगतान दर्ज करें',
    confirmWorker: 'मज़दूर की पुष्टि',
    confirmEmployer: 'ठेकेदार की पुष्टि',
    bothConfirmed: 'दोनों पक्षों ने पुष्टि की',
    diffAlertTitle: 'राशि में अंतर का अलर्ट',
    bankTitle: 'मज़दूर की सिम्युलेटेड बैंक स्क्रीन',
    bankBadge: 'सिम्युलेटेड। बैंक द्वारा सत्यापित नहीं।',
    bankStartLabel: 'शुरुआती बैलेंस बदलें (₹)',
    bankCurrentLabel: 'वर्तमान सिम्युलेटेड बैलेंस',
    bankUpiNote:
      'पुष्ट UPI या बैंक ट्रांसफर से बैलेंस बढ़ता है। नकद भुगतान से बैंक बैलेंस नहीं बदलता।',
    noPayments: 'इस सत्र में अभी तक कोई पे-डे भुगतान दर्ज नहीं हुआ है।',
  },
};

export function PaydayTab({
  agreementId,
  workerName,
  employerName,
  workerLang,
  terms,
  summary,
  paydayRecords,
  startingBankBalance,
  onChangeStartingBankBalance,
  contractorClaimedRate,
  onChangeContractorClaimedRate,
  onRecordPaydayPayment,
  onConfirmPaydayRecord,
  onOpenCertificate,
  onGenerateStatement,
}: PaydayTabProps) {
  const L =
    workerLang === 'ta'
      ? LABELS.ta
      : workerLang === 'hi'
      ? LABELS.hi
      : LABELS.en;

  const calculatedNetDue = summary.remainingBalance;

  const [amountInput, setAmountInput] = useState<string>(
    String(calculatedNetDue || 0)
  );
  const [mode, setMode] = useState<PaydayMode>('upi');
  const [refInput, setRefInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [recordedBanner, setRecordedBanner] = useState<string | null>(null);

  useEffect(() => {
    setAmountInput(String(calculatedNetDue || 0));
  }, [calculatedNetDue]);

  // Contractor claim comparison (e.g. contractor claims ₹600/day vs recorded ₹800/day)
  const claimedGross =
    contractorClaimedRate !== null && contractorClaimedRate > 0
      ? contractorClaimedRate * summary.confirmedDaysWorked
      : null;
  const claimedNet =
    claimedGross !== null
      ? Math.max(0, claimedGross - summary.totalSettled)
      : null;
  const claimDiff =
    claimedNet !== null ? calculatedNetDue - claimedNet : 0;

  // Mock bank rises ONLY after confirmed UPI or bank transfer payments recorded here or in the wage ledger
  const bankCreditedFromPayday = useMemo(() => {
    const paydayBankOrUpi = paydayRecords
      .filter(
        (r) =>
          (r.mode === 'upi' || r.mode === 'bank') &&
          r.workerConfirmed &&
          r.employerConfirmed
      )
      .reduce((sum, r) => sum + r.amountPaid, 0);
    return Math.max(paydayBankOrUpi, summary.upiPaid);
  }, [paydayRecords, summary.upiPaid]);

  const cashRecordedTotal = useMemo(() => {
    const paydayCash = paydayRecords
      .filter((r) => r.mode === 'cash' && r.workerConfirmed && r.employerConfirmed)
      .reduce((sum, r) => sum + r.amountPaid, 0);
    return Math.max(paydayCash, summary.cashPaid);
  }, [paydayRecords, summary.cashPaid]);

  const currentSimulatedBankBalance =
    Math.max(0, startingBankBalance) + bankCreditedFromPayday;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const refSafety = checkTextSafetyGuardrail(refInput, workerLang);
    if (!refSafety.safe) {
      setFormError(
        refSafety.reason ||
          'Error: Vulgar, abusive, or harsh language is not allowed.'
      );
      return;
    }

    if (containsForbiddenSensitiveTerms(refInput)) {
      setFormError(
        'Never enter bank PINs, UPI PINs, or OTPs. Enter only a public reference ID.'
      );
      return;
    }

    const paid = Number(amountInput);
    if (!Number.isFinite(paid) || paid <= 0) {
      setFormError('Enter a valid payment amount above zero.');
      return;
    }

    const fallbackRef =
      mode === 'cash'
        ? `CASH-${String(Date.now()).slice(-5)}`
        : mode === 'upi'
        ? `UPI-${String(Date.now()).slice(-6)}`
        : `NEFT-${String(Date.now()).slice(-6)}`;

    onRecordPaydayPayment({
      amountDue: calculatedNetDue,
      amountPaid: paid,
      mode,
      referenceNumber: refInput.trim() || fallbackRef,
    });

    setRecordedBanner(
      `${formatRupees(paid)} (${mode.toUpperCase()}) logged for ${agreementId}. Confirm by both worker and contractor below.`
    );
    setRefInput('');
  };

  const paydaySpeech =
    workerLang === 'ta'
      ? `${workerName} சம்பள நாள் கணக்கு: ${summary.confirmedDaysWorked} நாட்கள், மொத்தம் ${summary.totalEarned} ரூபாய். கழிவுகளுக்குப் பிறகு மீதி ${calculatedNetDue} ரூபாய். மாதிரி வங்கி இருப்பு ${currentSimulatedBankBalance} ரூபாய்.`
      : workerLang === 'hi'
      ? `${workerName} पे-डे हिसाब: ${summary.confirmedDaysWorked} दिन, कुल कमाई ${summary.totalEarned} रुपये। बाकी देय ${calculatedNetDue} रुपये। सिम्युलेटेड बैंक बैलेंस ${currentSimulatedBankBalance} रुपये।`
      : `Payday summary for ${workerName}. ${summary.confirmedDaysWorked} confirmed days, earned ${summary.totalEarned} rupees, net due ${calculatedNetDue} rupees. Simulated bank balance is ${currentSimulatedBankBalance} rupees.`;

  return (
    <div className="space-y-6">
      {/* Header + SpeakButton */}
      <section className="rounded-3xl border border-stone-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-2xl space-y-1">
            <h2 className="text-xl font-extrabold text-stone-900">
              {L.heading}
            </h2>
            <p className="text-xs sm:text-sm text-stone-600">{L.subtitle}</p>
          </div>
          <SpeakButton
            text={paydaySpeech}
            lang={workerLang}
            variant="primary"
            ariaLabel="Read payday calculation and bank balance aloud"
          />
        </div>

        {/* Calculation Breakdown */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-stone-500">{L.calcTitle}</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-4">
              <div className="text-xs font-semibold text-stone-500">
                {L.daysLabel}
              </div>
              <div className="text-lg font-extrabold text-stone-900 tabular-nums mt-1">
                {summary.confirmedDaysWorked}d × {formatRupees(summary.dailyRate)} ={' '}
                {formatRupees(summary.totalEarned)}
              </div>
              {summary.usingAgreedDaysFallback && summary.confirmedDaysWorked > 0 && (
                <div className="text-[11px] text-stone-500 mt-0.5">
                  {workerLang === 'ta'
                    ? 'ஒப்பந்த நாட்களின் அடிப்படையில்'
                    : workerLang === 'hi'
                    ? 'तय दिनों के आधार पर'
                    : 'Based on agreed contract days'}
                </div>
              )}
            </div>
            <div className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-4">
              <div className="text-xs font-semibold text-stone-500">
                {L.advanceDeductionLabel}
              </div>
              <div className="text-lg font-extrabold text-stone-900 tabular-nums mt-1">
                − {formatRupees(summary.totalSettled)}
              </div>
              <div className="text-[11px] text-stone-500 mt-0.5 tabular-nums">
                Adv {formatRupees(summary.advancePaid)} · Cash{' '}
                {formatRupees(summary.cashPaid)} · UPI{' '}
                {formatRupees(summary.upiPaid)}
              </div>
            </div>
            <div className="rounded-2xl bg-stone-900 text-white p-4">
              <div className="text-xs font-semibold text-amber-300">
                {L.netDueLabel}
              </div>
              <div className="text-2xl font-extrabold tabular-nums mt-1">
                {formatRupees(calculatedNetDue)}
              </div>
              {terms.payday && (
                <div className="text-[11px] text-stone-300 mt-0.5">
                  {workerLang === 'ta'
                    ? `சம்பள நாள்: ${terms.payday}`
                    : workerLang === 'hi'
                    ? `भुगतान दिन: ${terms.payday}`
                    : `Agreed payday: ${terms.payday}`}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Contractor Claim vs Record Comparison */}
        <div className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-extrabold text-stone-900">
              {L.contractorClaimTitle}
            </div>
            <div className="flex items-center gap-2">
              <label
                htmlFor="contractor-claimed-rate"
                className="text-xs font-semibold text-stone-600"
              >
                {L.contractorClaimLabel}
              </label>
              <input
                id="contractor-claimed-rate"
                type="number"
                min={0}
                value={contractorClaimedRate ?? ''}
                placeholder={String(summary.dailyRate || 0)}
                onChange={(e) => {
                  const val = e.target.value.trim();
                  onChangeContractorClaimedRate(val ? Number(val) : null);
                }}
                className="w-28 min-h-[40px] rounded-xl border border-stone-300 bg-white px-3 text-sm font-extrabold text-stone-900 tabular-nums"
              />
            </div>
          </div>

          {claimedNet !== null && claimDiff !== 0 && (
            <div className="rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 flex items-start gap-2.5 text-xs font-bold text-red-900">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="tabular-nums">
                {L.claimDiffPrefix} Contractor claims {formatRupees(contractorClaimedRate || 0)}
                /day ({formatRupees(claimedNet)} net due), whereas confirmed record shows{' '}
                {formatRupees(summary.dailyRate)}/day ({formatRupees(calculatedNetDue)} net due) —{' '}
                <span className="underline">
                  {formatRupees(Math.abs(claimDiff))} difference
                </span>
                .
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Two-Column: Record Payment & Simulated Mock-Bank */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Record Payment Form + Confirmations */}
        <section className="lg:col-span-7 rounded-3xl border border-stone-200 bg-white p-5 space-y-4">
          <h3 className="text-base font-extrabold text-stone-900">
            {L.recordHeading}
          </h3>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  {L.amountLabel}
                </label>
                <input
                  type="number"
                  min={1}
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  className="w-full min-h-[48px] rounded-xl border border-stone-300 px-3.5 text-base font-extrabold text-stone-900 tabular-nums"
                />
              </div>

              <div>
                <div className="text-xs font-bold text-stone-700 mb-1">
                  {L.modeLabel}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'cash', label: 'Cash', icon: Banknote },
                      { id: 'upi', label: 'UPI', icon: Smartphone },
                      { id: 'bank', label: 'Bank', icon: Building2 },
                    ] as const
                  ).map((opt) => {
                    const Icon = opt.icon;
                    const active = mode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setMode(opt.id)}
                        className={`min-h-[48px] px-2 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1 transition-colors ${
                          active
                            ? 'border-stone-900 bg-stone-900 text-white'
                            : 'border-stone-200 bg-[#FAF8F4] text-stone-800 hover:border-stone-400'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                {L.refLabel}
              </label>
              <input
                type="text"
                value={refInput}
                onChange={(e) => setRefInput(e.target.value)}
                placeholder="e.g. UPI ref or receipt note"
                className="w-full min-h-[48px] rounded-xl border border-stone-300 px-3.5 text-sm font-semibold text-stone-900"
              />
            </div>

            {Number(amountInput) > 0 &&
              calculatedNetDue > 0 &&
              Number(amountInput) !== calculatedNetDue && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-950 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                  <span className="tabular-nums">
                    {L.diffAlertTitle}: Payment amount ({formatRupees(Number(amountInput))})
                    differs from calculated net due ({formatRupees(calculatedNetDue)}) by{' '}
                    {formatRupees(Math.abs(Number(amountInput) - calculatedNetDue))}.
                  </span>
                </div>
              )}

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

            <button
              type="submit"
              className="w-full min-h-[52px] rounded-2xl bg-stone-900 hover:bg-stone-800 text-white font-extrabold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <span>{L.recordBtn}</span>
            </button>
          </form>

          <AnimatePresence>
            {recordedBanner && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 flex items-center gap-2.5 text-xs font-bold text-emerald-950"
              >
                <AnimatedCheckmark size={16} tone="emerald" />
                <span>{recordedBanner}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Recorded Payday Payments & Separate Party Confirmations */}
          <div className="border-t border-stone-200 pt-4 space-y-3">
            {paydayRecords.length === 0 ? (
              <div className="text-xs text-stone-500">{L.noPayments}</div>
            ) : (
              paydayRecords.map((rec) => {
                const bothOk = rec.workerConfirmed && rec.employerConfirmed;
                return (
                  <motion.div
                    key={rec.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-extrabold text-stone-900 tabular-nums">
                          {formatRupees(rec.amountPaid)} · {rec.mode.toUpperCase()}
                        </div>
                        <div className="text-xs text-stone-600 font-mono-tabular">
                          Ref: {rec.referenceNumber} ({L.refBadge})
                        </div>
                      </div>
                      {bothOk ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-800">
                          <AnimatedCheckmark size={14} tone="emerald" />
                          <span>{L.bothConfirmed}</span>
                        </span>
                      ) : (
                        <span className="text-xs font-bold text-amber-800">
                          Awaiting separate confirmations
                        </span>
                      )}
                    </div>

                    {rec.difference !== 0 && (
                      <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-950 tabular-nums">
                        {L.diffAlertTitle}: Paid {formatRupees(rec.amountPaid)} vs Due{' '}
                        {formatRupees(rec.amountDue)} (Diff:{' '}
                        {formatRupees(Math.abs(rec.difference))})
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={rec.workerConfirmed}
                        onClick={() => onConfirmPaydayRecord(rec.id, 'worker')}
                        className={`min-h-[44px] px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors ${
                          rec.workerConfirmed
                            ? 'bg-emerald-700 text-white'
                            : 'bg-white border border-stone-300 hover:border-emerald-600 text-stone-900'
                        }`}
                      >
                        <Check className="w-4 h-4" />
                        <span>
                          {rec.workerConfirmed
                            ? `${workerName} Confirmed`
                            : L.confirmWorker}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={rec.employerConfirmed}
                        onClick={() => onConfirmPaydayRecord(rec.id, 'employer')}
                        className={`min-h-[44px] px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors ${
                          rec.employerConfirmed
                            ? 'bg-emerald-700 text-white'
                            : 'bg-white border border-stone-300 hover:border-emerald-600 text-stone-900'
                        }`}
                      >
                        <Check className="w-4 h-4" />
                        <span>
                          {rec.employerConfirmed
                            ? `${employerName} Confirmed`
                            : L.confirmEmployer}
                        </span>
                      </button>
                    </div>
                  </motion.div>
                );
              })
            )}
          </div>
        </section>

        {/* Right: Simulated Mock-Bank Screen */}
        <section className="lg:col-span-5 rounded-3xl border-2 border-stone-900 bg-white p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-stone-900 text-amber-400 flex items-center justify-center shrink-0">
                <Landmark className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-stone-900">
                  {L.bankTitle}
                </h3>
                <p className="text-xs font-bold text-amber-800">{L.bankBadge}</p>
              </div>
            </div>
            <SpeakButton
              text={
                workerLang === 'ta'
                  ? `மாதிரி வங்கி இருப்பு ${currentSimulatedBankBalance} ரூபாய். இது வங்கி சரிபார்க்கப்பட்டதல்ல.`
                  : `Simulated bank balance is ${currentSimulatedBankBalance} rupees. Simulated. Not bank verified.`
              }
              lang={workerLang}
              ariaLabel="Read simulated bank balance aloud"
            />
          </div>

          <div>
            <label
              htmlFor="mock-bank-start"
              className="block text-xs font-bold text-stone-700 mb-1"
            >
              {L.bankStartLabel}
            </label>
            <input
              id="mock-bank-start"
              type="number"
              min={0}
              value={startingBankBalance}
              onChange={(e) =>
                onChangeStartingBankBalance(Math.max(0, Number(e.target.value) || 0))
              }
              className="w-full min-h-[48px] rounded-xl border border-stone-300 px-3.5 text-base font-extrabold text-stone-900 tabular-nums"
            />
          </div>

          <div className="rounded-2xl bg-stone-900 text-white p-4 space-y-2">
            <div className="text-xs font-semibold text-stone-300">
              {L.bankCurrentLabel}
            </div>
            <div className="text-3xl font-extrabold text-emerald-400 tabular-nums">
              {formatRupees(currentSimulatedBankBalance)}
            </div>
            <div className="text-xs text-stone-300 tabular-nums flex flex-wrap gap-x-3 gap-y-1">
              <span>Start: {formatRupees(startingBankBalance)}</span>
              <span>·</span>
              <span>UPI / Bank Added: +{formatRupees(bankCreditedFromPayday)}</span>
              <span>·</span>
              <span>Cash (Offline): {formatRupees(cashRecordedTotal)}</span>
            </div>
          </div>

          <p className="text-xs text-stone-600 leading-relaxed">
            {L.bankUpiNote}
          </p>

          {(onGenerateStatement || onOpenCertificate) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-stone-100">
              {onGenerateStatement && (
                <button
                  type="button"
                  onClick={onGenerateStatement}
                  className="min-h-[44px] px-3 rounded-xl border border-stone-300 bg-[#FAF8F4] hover:bg-stone-100 text-xs font-extrabold text-stone-900"
                >
                  Generate Statement PDF
                </button>
              )}
              {onOpenCertificate && (
                <button
                  type="button"
                  onClick={onOpenCertificate}
                  className="min-h-[44px] px-3 rounded-xl bg-amber-100 hover:bg-amber-200 text-xs font-extrabold text-amber-950"
                >
                  Open Certificate
                </button>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
