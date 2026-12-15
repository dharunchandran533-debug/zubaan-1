import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  FileText,
  Lock,
  Share2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { UI_COPY, localizePromptSpeech } from '../../data/i18n';
import {
  AgreementTerms,
  ConsentShareRecord,
  FinancialSummary,
  LanguageCode,
  LedgerEntry,
  SealedEvidence,
} from '../../types';
import { StoredAgreementRecord } from '../../utils/db';
import {
  computeFinancialSummary,
  formatMonthLabel,
  formatRupees,
  getMonthKeyFromDate,
  savedAgreementsToHistoryRecords,
} from '../../utils/finance';
import { checkTextSafetyGuardrail } from '../../utils/guardrails';
import {
  buildProofOfEarningsPdfBlob,
  triggerPdfDownload,
} from '../../utils/pdfExport';
import { AnimatedCheckmark } from '../AnimatedCheckmark';
import { SpeakButton } from '../SpeakButton';

interface FinancialHistoryTabProps {
  agreementId: string;
  workerName: string;
  employerName: string;
  workerLang: LanguageCode;
  terms: AgreementTerms;
  summary: FinancialSummary;
  ledger: LedgerEntry[];
  sealed: SealedEvidence | null;
  isConfirmed: boolean;
  savedAgreements: StoredAgreementRecord[];
  consentLogs: ConsentShareRecord[];
  onGrantConsent: (record: ConsentShareRecord) => void;
  onRevokeConsent: (id: string) => void;
  onStatementGenerated?: () => void;
}

export function FinancialHistoryTab({
  agreementId,
  workerName,
  employerName,
  workerLang,
  terms,
  summary,
  ledger,
  sealed,
  isConfirmed,
  savedAgreements,
  consentLogs,
  onGrantConsent,
  onRevokeConsent,
  onStatementGenerated,
}: FinancialHistoryTabProps) {
  const copy = UI_COPY[workerLang] || UI_COPY.en;
  const [showConsentModal, setShowConsentModal] = useState(false);
  const [recipientInput, setRecipientInput] = useState(
    'Rental Housing Verification / Cooperative Desk'
  );
  const [purposeInput, setPurposeInput] = useState(
    'Proof of monthly construction earnings'
  );
  const [consentChecked, setConsentChecked] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const activeConsent = consentLogs.find((c) => !c.revoked) || null;
  const activeMonthLabel = `${formatMonthLabel(getMonthKeyFromDate())} (Active)`;

  const historyRows = [
    {
      agreementId,
      monthLabel: activeMonthLabel,
      employerName,
      workType: terms.workType || 'Spoken Work Agreement',
      place: terms.place || 'Worksite',
      daysWorked: summary.confirmedDaysWorked,
      dailyRate: summary.dailyRate,
      earned: summary.totalEarned,
      advance: summary.advancePaid,
      cash: summary.cashPaid,
      upi: summary.upiPaid,
      remaining: summary.remainingBalance,
      status: sealed
        ? `Sealed (${sealed.assurance})`
        : isConfirmed
        ? 'Confirmed'
        : 'In Progress',
      hash: sealed?.sha256Hash || ledger[ledger.length - 1]?.entryHash || 'Pending',
    },
    ...savedAgreements
      .filter((rec) => rec.agreementId !== agreementId)
      .map((rec) => {
        const recLedger = rec.ledger || [];
        const recSummary = computeFinancialSummary(
          rec.terms,
          rec.checkIns,
          recLedger
        );
        const recMonthKey =
          recLedger[recLedger.length - 1]?.monthKey ||
          getMonthKeyFromDate(new Date(rec.updatedAt));
        return {
          agreementId: rec.agreementId,
          monthLabel: formatMonthLabel(recMonthKey),
          employerName: rec.employerName,
          workType: rec.terms.workType || 'Work Agreement',
          place: rec.terms.place || 'Worksite',
          daysWorked: recSummary.confirmedDaysWorked,
          dailyRate: recSummary.dailyRate,
          earned: recSummary.totalEarned,
          advance: recSummary.advancePaid,
          cash: recSummary.cashPaid,
          upi: recSummary.upiPaid,
          remaining: recSummary.remainingBalance,
          status: rec.sealed
            ? `Sealed (${rec.sealed.assurance})`
            : 'Confirmed',
          hash: rec.sealed?.sha256Hash || 'Local IndexedDB',
        };
      }),
  ];

  const downloadPdf = (withConsent?: ConsentShareRecord | null) => {
    const blob = buildProofOfEarningsPdfBlob({
      agreementId,
      workerName,
      employerName,
      terms,
      summary,
      ledger,
      sealed,
      historyRecords: savedAgreementsToHistoryRecords(
        savedAgreements,
        agreementId
      ),
      activeConsent: withConsent ?? activeConsent,
    });
    const safeName = (workerName || 'worker')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    triggerPdfDownload(blob, `Zubaan-Earnings-Proof-${safeName}-${agreementId}.pdf`);
    onStatementGenerated?.();
  };

  const handleConfirmShareConsent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!consentChecked) return;
    const safety = checkTextSafetyGuardrail(
      `${recipientInput} ${purposeInput}`,
      workerLang
    );
    if (!safety.safe) {
      setConsentError(
        safety.reason ||
          'Error: Vulgar, abusive, or harsh language is not allowed.'
      );
      return;
    }
    setConsentError(null);
    const timestamp = new Date().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    const record: ConsentShareRecord = {
      id: `consent-${Date.now()}`,
      agreementId,
      recipientLabel: recipientInput.trim() || 'Authorized Third Party',
      purpose: purposeInput.trim() || 'Proof of earnings verification',
      consentedBy: workerName,
      consentedAt: timestamp,
      revoked: false,
      maskedShareCode: `ZBN-SHARE-${String(Date.now()).slice(-6)}`,
    };
    onGrantConsent(record);
    setShowConsentModal(false);
    setConsentChecked(false);
  };

  const copyConsentSummary = async () => {
    if (!activeConsent) return;
    const text = [
      `ZUBAAN VERIFIED EARNINGS STATEMENT (CONSENT-SHARED)`,
      `Worker: ${workerName} | Ref: ${activeConsent.maskedShareCode}`,
      `Recipient: ${activeConsent.recipientLabel} (${activeConsent.purpose})`,
      `Consented by ${activeConsent.consentedBy} on ${activeConsent.consentedAt}`,
      `Active Agreement (${agreementId}): ${summary.confirmedDaysWorked} days @ ${formatRupees(summary.dailyRate)}/day = ${formatRupees(summary.totalEarned)} earned`,
      `Settled: Advance ${formatRupees(summary.advancePaid)}, Cash ${formatRupees(summary.cashPaid)} (offline record), UPI ${formatRupees(summary.upiPaid)} | Balance Due: ${formatRupees(summary.remainingBalance)}`,
      `Verification: ${sealed ? `Sealed (${sealed.assurance})` : 'Confirmed'} | SHA-256: ${sealed?.sha256Hash || ledger[ledger.length - 1]?.entryHash || 'Local'}`,
      `Note: This is a mutual wage record only, not a credit score, bank statement, or legal judgement.`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 1800);
    } catch {
      // ignore
    }
  };

  const allHistorySpeech =
    workerLang === 'ta'
      ? `${workerName} வருமான வரலாறு. மொத்தம் ${historyRows.length} பதிவுகள் உள்ளன.`
      : `Financial history for ${workerName}. ${historyRows.length} records shown.`;

  return (
    <div className="space-y-6">
      {/* Proof-of-Earnings PDF & Explicit Consent Actions */}
      <section className="rounded-3xl border border-stone-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-stone-900">
              {copy.finTech.historyTitle}
            </h2>
            <p className="text-xs text-stone-600 mt-0.5">
              Download your PDF earnings record anytime. Third-party sharing is blocked until {workerName} grants explicit consent.
            </p>
          </div>
          <SpeakButton
            text={localizePromptSpeech(workerLang, 'history_intro')}
            lang={workerLang}
            variant="pill"
            ariaLabel="Read financial history instructions aloud"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => downloadPdf()}
            className="min-h-[56px] px-5 rounded-2xl bg-stone-900 hover:bg-stone-800 text-white font-extrabold text-sm flex items-center justify-center gap-2.5"
          >
            <Download className="w-5 h-5" />
            <span>{copy.finTech.downloadPdf}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowConsentModal(true)}
            className="min-h-[56px] px-5 rounded-2xl border-2 border-emerald-700 bg-emerald-50 hover:bg-emerald-100 text-emerald-950 font-extrabold text-sm flex items-center justify-center gap-2.5"
          >
            <Share2 className="w-5 h-5" />
            <span>
              {activeConsent
                ? 'Manage Explicit Share Consent'
                : copy.finTech.shareConsent}
            </span>
          </button>
        </div>

        <AnimatePresence>
          {activeConsent && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.24 }}
              className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-950">
                  <AnimatedCheckmark size={16} tone="white" />
                  <span>
                    Explicit Consent Active · {activeConsent.maskedShareCode}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <SpeakButton
                    text={
                      workerLang === 'ta'
                        ? `${activeConsent.consentedBy} பகிர அனுமதி அளித்துள்ளார்: ${activeConsent.recipientLabel}.`
                        : `Explicit consent active for ${activeConsent.recipientLabel}.`
                    }
                    lang={workerLang}
                    ariaLabel="Read active consent aloud"
                  />
                  <button
                    type="button"
                    onClick={() => onRevokeConsent(activeConsent.id)}
                    className="text-xs font-extrabold text-red-700 hover:underline"
                  >
                    Revoke Consent
                  </button>
                </div>
              </div>
              <div className="text-xs text-stone-700">
                Approved by <strong>{activeConsent.consentedBy}</strong> for{' '}
                <strong>{activeConsent.recipientLabel}</strong> ({activeConsent.purpose}) at{' '}
                {activeConsent.consentedAt}. No bank PINs, UPI PINs, or private ID numbers are exposed.
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={copyConsentSummary}
                  className="min-h-[44px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold flex items-center gap-1.5"
                >
                  {copiedSummary ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Copied Consented Summary</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>Copy Consented Statement</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => downloadPdf(activeConsent)}
                  className="min-h-[44px] px-4 rounded-xl border border-emerald-700 bg-white text-emerald-900 text-xs font-extrabold flex items-center gap-1.5"
                >
                  <FileText className="w-4 h-4" />
                  <span>Download Consent-Stamped PDF</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Explicit Consent Modal */}
      {showConsentModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleConfirmShareConsent}
            className="w-full max-w-lg rounded-3xl border-2 border-stone-900 bg-white p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-extrabold text-amber-800">
                  Worker Privacy &amp; Trust Control
                </div>
                <h3 className="text-xl font-extrabold text-stone-900">
                  Explicit Consent to Share Earnings Record
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <SpeakButton
                  text={
                    workerLang === 'ta'
                      ? 'இங்கு உங்கள் சம்மதத்துடன் மட்டுமே வருமானச் சான்று பகிரப்படும். வங்கி PIN அல்லது OTP ஒருபோதும் பகிரப்படாது.'
                      : 'Only your monthly earnings, verified days, and SHA-256 record will be shared. Bank PINs, UPI PINs, and OTPs are never shared.'
                  }
                  lang={workerLang}
                  ariaLabel="Read consent privacy details aloud"
                />
                <button
                  type="button"
                  aria-label="Close consent dialog"
                  onClick={() => setShowConsentModal(false)}
                  className="min-w-[44px] min-h-[44px] rounded-xl bg-stone-100 flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-3.5 text-xs text-stone-700 space-y-1">
              <div className="font-extrabold text-stone-900">
                What will be shared:
              </div>
              <p>
                Monthly verified days worked, total earnings ({formatRupees(summary.totalEarned)}), confirmed settlements, agreement assurance status, and SHA-256 hash.
              </p>
              <div className="font-extrabold text-stone-900 pt-1">
                What is NEVER shared or requested:
              </div>
              <p>
                No bank account numbers, no bank PINs, no UPI PINs, no bank OTPs, and no credit scores.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Who are you sharing with?
                </label>
                <input
                  type="text"
                  value={recipientInput}
                  onChange={(e) => {
                    setRecipientInput(e.target.value);
                    if (consentError) setConsentError(null);
                  }}
                  aria-invalid={Boolean(consentError)}
                  className={`w-full min-h-[48px] rounded-xl border px-3 text-sm font-semibold text-stone-900 ${
                    consentError ? 'border-red-500 bg-red-50/40' : 'border-stone-300'
                  }`}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Purpose
                </label>
                <input
                  type="text"
                  value={purposeInput}
                  onChange={(e) => {
                    setPurposeInput(e.target.value);
                    if (consentError) setConsentError(null);
                  }}
                  aria-invalid={Boolean(consentError)}
                  className={`w-full min-h-[48px] rounded-xl border px-3 text-sm font-semibold text-stone-900 ${
                    consentError ? 'border-red-500 bg-red-50/40' : 'border-stone-300'
                  }`}
                />
              </div>
              {consentError && (
                <div
                  role="alert"
                  className="rounded-xl border-2 border-red-600 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-950 flex items-center justify-between gap-2"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                    <span>{consentError}</span>
                  </div>
                  <SpeakButton text={consentError} lang={workerLang} />
                </div>
              )}
              <label className="flex items-start gap-3 rounded-2xl border border-stone-200 p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentChecked}
                  onChange={(e) => setConsentChecked(e.target.checked)}
                  className="mt-1 w-5 h-5 accent-emerald-700"
                />
                <span className="text-xs font-bold text-stone-900 leading-relaxed">
                  I ({workerName}) explicitly consent to share this proof-of-earnings summary with the recipient above. I can revoke access anytime.
                </span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowConsentModal(false);
                  setConsentError(null);
                }}
                className="min-h-[48px] px-4 rounded-xl border border-stone-300 text-sm font-bold text-stone-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!consentChecked}
                className="min-h-[48px] px-5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 text-white text-sm font-extrabold"
              >
                Approve &amp; Enable Sharing
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Worker-Specific Monthly & Agreement Financial History */}
      <section className="rounded-3xl border border-stone-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-stone-900">
              {workerName}&rsquo;s Agreement &amp; Monthly Earnings History ({historyRows.length} records)
            </h2>
            <p className="text-xs text-stone-600">
              Covers working days, advances, cash/UPI settlements, verification status, and tamper-evident hashes.
            </p>
          </div>
          <SpeakButton
            text={allHistorySpeech}
            lang={workerLang}
            variant="pill"
            label={copy.readAll}
            ariaLabel="Read financial history overview aloud"
          />
        </div>

        <div className="divide-y divide-stone-200">
          {historyRows.map((row) => {
            const rowSpeech =
              workerLang === 'ta'
                ? `${row.monthLabel}. ${row.workType}, ${row.place}. ${row.daysWorked} நாட்கள், மொத்த சம்பாத்தியம் ${row.earned} ரூபாய், ரொக்கம் ${row.cash} ரூபாய், யுபிஐ ${row.upi} ரூபாய், மீதி ${row.remaining} ரூபாய்.`
                : `${row.monthLabel}, ${row.workType} at ${row.place}. ${row.daysWorked} days worked, earned ${row.earned} rupees, advance ${row.advance} rupees, cash ${row.cash} rupees, UPI ${row.upi} rupees, balance due ${row.remaining} rupees.`;

            return (
              <div
                key={`${row.agreementId}-${row.monthLabel}`}
                className="py-4 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="text-sm font-extrabold text-stone-900">
                      {row.monthLabel} · {row.workType}
                    </div>
                    <div className="text-xs text-stone-600">
                      {row.agreementId} · Contractor: {row.employerName} ·{' '}
                      {row.place}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className="text-xs font-extrabold text-emerald-800 flex items-center justify-end gap-1">
                        <Lock className="w-3.5 h-3.5" />
                        <span>{row.status}</span>
                      </div>
                      <div className="font-mono-tabular text-[11px] text-stone-500">
                        SHA-256: {row.hash.slice(0, 14)}…
                      </div>
                    </div>
                    <SpeakButton
                      text={rowSpeech}
                      lang={workerLang}
                      ariaLabel={`Read ${row.monthLabel} history record aloud`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                  <div className="rounded-xl bg-[#FAF8F4] border border-stone-200 px-3 py-2">
                    <div className="text-stone-500">Days &amp; Rate</div>
                    <div className="font-extrabold text-stone-900 tabular-nums">
                      {row.daysWorked}d × {formatRupees(row.dailyRate)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#FAF8F4] border border-stone-200 px-3 py-2">
                    <div className="text-stone-500">Earned</div>
                    <div className="font-extrabold text-stone-900 tabular-nums">
                      {formatRupees(row.earned)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#FAF8F4] border border-stone-200 px-3 py-2">
                    <div className="text-stone-500">Advance</div>
                    <div className="font-extrabold text-stone-900 tabular-nums">
                      {formatRupees(row.advance)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#FAF8F4] border border-stone-200 px-3 py-2">
                    <div className="text-stone-500">Cash + UPI</div>
                    <div className="font-extrabold text-stone-900 tabular-nums">
                      {formatRupees(row.cash)} + {formatRupees(row.upi)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#FAF8F4] border border-stone-200 px-3 py-2">
                    <div className="text-stone-500">Balance Due</div>
                    <div
                      className={`font-extrabold tabular-nums ${
                        row.remaining > 0 ? 'text-amber-900' : 'text-emerald-800'
                      }`}
                    >
                      {formatRupees(row.remaining)}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
