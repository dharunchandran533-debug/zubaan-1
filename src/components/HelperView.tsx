import {
  AlertTriangle,
  Award,
  Check,
  Copy,
  FileText,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import { LANGUAGES } from '../data/samples';
import {
  AgreementTerms,
  CheckInEntry,
  FinancialSummary,
  LanguageCode,
  SealedEvidence,
} from '../types';
import { checkTextSafetyGuardrail } from '../utils/guardrails';
import { SpeakButton } from './SpeakButton';
import { TermsCardGrid } from './TermsCardGrid';

interface HelperViewProps {
  workerName: string;
  employerName: string;
  workerLang: LanguageCode;
  employerLang: LanguageCode;
  terms: AgreementTerms;
  sealed: SealedEvidence | null;
  checkIns: CheckInEntry[];
  financeSummary?: FinancialSummary;
  caseNotes: string;
  onChangeCaseNotes: (notes: string) => void;
}

export function HelperView({
  workerName,
  employerName,
  workerLang,
  employerLang,
  terms,
  sealed,
  checkIns,
  financeSummary,
  caseNotes,
  onChangeCaseNotes,
}: HelperViewProps) {
  const [letterText, setLetterText] = useState('');
  const [copied, setCopied] = useState(false);
  const [safetyError, setSafetyError] = useState<string | null>(null);

  const confirmedDays =
    financeSummary?.confirmedDaysWorked ??
    checkIns.filter((c) => c.type === 'work' && c.confirmed).length;
  const totalPaid =
    financeSummary?.totalSettled ??
    checkIns
      .filter((c) => c.type === 'payment' && c.confirmed)
      .reduce((sum, c) => sum + (c.amount || 0), 0);
  const earned =
    financeSummary?.totalEarned ?? confirmedDays * (terms.dailyRate || 0);
  const unpaidAmount =
    financeSummary?.remainingBalance ?? Math.max(0, earned - totalPaid);

  const draftLetter = () => {
    const safety = checkTextSafetyGuardrail(caseNotes, workerLang);
    if (!safety.safe) {
      setSafetyError(
        safety.reason ||
          'Error: Vulgar, abusive, or harsh language is not allowed.'
      );
      return;
    }
    setSafetyError(null);
    const today = new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    const letter = [
      `Date: ${today}`,
      `To: The Labour Officer / Legal Aid Conciliation Desk`,
      `Subject: Request for wage settlement assistance (${sealed?.agreementId || 'Unsealed Draft'})`,
      ``,
      `1. Parties:`,
      `   Worker: ${workerName} (Language: ${LANGUAGES[workerLang].name})`,
      `   Employer / Contractor: ${employerName} (Language: ${LANGUAGES[employerLang].name})`,
      ``,
      `2. Agreed Spoken Terms (Recorded via Zubaan):`,
      `   - Type of work: ${terms.workType || 'N/A'}`,
      `   - Workplace: ${terms.place || 'N/A'}`,
      ...(terms.timings ? [`   - Work timings / hours: ${terms.timings}`] : []),
      `   - Daily rate: ₹${terms.dailyRate?.toLocaleString('en-IN') || '0'} per day`,
      `   - Agreed duration: ${terms.days || 0} days`,
      `   - Agreed advance: ₹${terms.advance?.toLocaleString('en-IN') || '0'}`,
      `   - Agreed payday: ${terms.payday || 'N/A'}`,
      `   - Total expected pay: ₹${terms.totalExpectedPay?.toLocaleString('en-IN') || '0'}`,
      ``,
      `3. Work & Payment Record:`,
      `   - Confirmed days worked: ${confirmedDays} days (₹${earned.toLocaleString('en-IN')} earned)`,
      ...(financeSummary
        ? [
            `   - Advance recorded: ₹${financeSummary.advancePaid.toLocaleString('en-IN')}`,
            `   - Cash recorded (offline cash, not bank tx): ₹${financeSummary.cashPaid.toLocaleString('en-IN')}`,
            `   - UPI recorded: ₹${financeSummary.upiPaid.toLocaleString('en-IN')}`,
          ]
        : []),
      `   - Total amount settled so far: ₹${totalPaid.toLocaleString('en-IN')}`,
      `   - Amount unpaid: ₹${unpaidAmount.toLocaleString('en-IN')}`,
      ``,
      `4. Case Notes:`,
      `   ${caseNotes.trim() || 'None added.'}`,
      ``,
      `5. Evidence Reference:`,
      `   - Agreement ID: ${sealed?.agreementId || 'Not yet sealed'}`,
      `   - Timestamp: ${sealed?.timestamp || 'Pending'}`,
      `   - Assurance level: ${sealed?.assurance || 'Basic'}`,
      `   - SHA-256 Hash: ${sealed?.sha256Hash || 'Pending'}`,
      ``,
      `Note: This is evidence of what was agreed. It is not a legal judgement.`,
    ].join('\n');

    setLetterText(letter);
  };

  const copyLetter = async () => {
    if (!letterText) return;
    try {
      await navigator.clipboard.writeText(letterText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-stone-900">
            Helper Case Desk
          </h1>
          <p className="text-sm text-stone-600">
            For union reps, NGO paralegals, and legal-aid volunteers
          </p>
        </div>
        <div className="flex items-center gap-2">
          {sealed && (
            <div className="rounded-2xl bg-amber-100 border border-amber-300 px-4 py-2 flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-900" />
              <span className="text-sm font-extrabold text-amber-950">
                {sealed.assurance} Assurance
              </span>
            </div>
          )}
          <SpeakButton
            text={
              workerLang === 'ta'
                ? `${workerName} மற்றும் ${employerName} உதவி மையம். நிலுவைத் தொகை ${unpaidAmount} ரூபாய்.`
                : `Helper case desk for ${workerName} and ${employerName}. Unpaid balance is ${unpaidAmount} rupees.`
            }
            lang={workerLang}
            variant="primary"
            ariaLabel="Read case desk summary aloud"
          />
        </div>
      </div>

      {/* Sealed Record & Check-In Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-3xl border border-stone-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-stone-900">
              Sealed Record
            </h2>
            <div className="flex items-center gap-2">
              <span className="font-mono-tabular text-xs font-bold text-stone-600">
                {sealed?.agreementId || 'Draft Record'}
              </span>
              <SpeakButton
                text={
                  workerLang === 'ta'
                    ? `${workerName} மற்றும் ${employerName} ஒப்பந்தம். தினம் ${terms.dailyRate ?? 0} ரூபாய், ${terms.days ?? 0} நாட்கள்.`
                    : `Sealed record for ${workerName} and ${employerName}. ${terms.workType}, daily rate ${terms.dailyRate ?? 0} rupees.`
                }
                lang={workerLang}
                ariaLabel="Read sealed record summary aloud"
              />
            </div>
          </div>

          <div className="text-xs text-stone-600">
            {workerName} ({LANGUAGES[workerLang].name}) · {employerName} (
            {LANGUAGES[employerLang].name})
          </div>

          <TermsCardGrid terms={terms} voiceLang={workerLang} compact />

          {sealed && (
            <div className="rounded-2xl bg-stone-50 border border-stone-200 p-3 space-y-1">
              <div className="text-xs font-bold text-stone-600 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-700" />
                <span>SHA-256 Evidence Hash</span>
              </div>
              <div className="font-mono-tabular text-[11px] text-stone-700 break-all">
                {sealed.sha256Hash}
              </div>
            </div>
          )}
        </section>

        <section className="rounded-3xl border border-stone-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-stone-900">
                Check-In Timeline &amp; Unpaid Balance
              </h2>
              <span className="text-sm font-extrabold text-red-700 tabular-nums">
                Unpaid: ₹{unpaidAmount.toLocaleString('en-IN')}
              </span>
            </div>
            <SpeakButton
              text={
                workerLang === 'ta'
                  ? `${confirmedDays} நாட்கள் உறுதி செய்யப்பட்டது. ${totalPaid} ரூபாய் வழங்கப்பட்டது. மீதி ${unpaidAmount} ரூபாய்.`
                  : `${confirmedDays} days confirmed worked. ${totalPaid} rupees paid. Unpaid amount is ${unpaidAmount} rupees.`
              }
              lang={workerLang}
              variant="pill"
              ariaLabel="Read unpaid balance summary aloud"
            />
          </div>

          <div className="divide-y divide-stone-100 max-h-[260px] overflow-y-auto">
            {checkIns.map((c) => (
              <div
                key={c.id}
                className="py-2.5 flex items-center justify-between text-sm"
              >
                <span className="font-medium text-stone-800 truncate pr-2">
                  {c.dateLabel} · {c.prompt}
                </span>
                <span
                  className={`font-bold tabular-nums shrink-0 ${
                    c.confirmed ? 'text-emerald-800' : 'text-red-700'
                  }`}
                >
                  {c.confirmed
                    ? c.amount
                      ? `₹${c.amount.toLocaleString('en-IN')}`
                      : LANGUAGES[workerLang].haanWord
                    : LANGUAGES[workerLang].nahiWord}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Case Notes Textarea (Wispr Flow / External Dictation Friendly) */}
      <section className="rounded-3xl border border-stone-200 bg-white p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <label
              htmlFor="helper-case-notes"
              className="text-base font-extrabold text-stone-900 block"
            >
              Case Notes
            </label>
            <span className="text-xs font-medium text-stone-500">
              Designed for voice dictation (for example with Wispr Flow) — tap box and dictate
            </span>
          </div>
          {caseNotes.trim() && (
            <SpeakButton
              text={caseNotes}
              lang={workerLang}
              variant="pill"
              label="Read Notes"
              ariaLabel="Read case notes aloud"
            />
          )}
        </div>
        <textarea
          id="helper-case-notes"
          rows={5}
          value={caseNotes}
          onChange={(e) => {
            setSafetyError(null);
            onChangeCaseNotes(e.target.value);
          }}
          placeholder="Tap here and dictate your case notes with Wispr Flow or your device keyboard..."
          aria-invalid={Boolean(safetyError)}
          className={`w-full rounded-2xl border p-4 text-base text-stone-900 leading-relaxed focus:outline-2 ${
            safetyError
              ? 'border-red-500 bg-red-50/40 focus:outline-red-600'
              : 'border-stone-300 focus:outline-amber-600'
          }`}
        />
        {safetyError && (
          <div
            role="alert"
            className="rounded-xl border-2 border-red-600 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-950 flex items-center justify-between gap-2"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
              <span>{safetyError}</span>
            </div>
            <SpeakButton text={safetyError} lang={workerLang} />
          </div>
        )}
        <button
          type="button"
          onClick={draftLetter}
          className="w-full sm:w-auto min-h-[56px] px-6 rounded-2xl bg-stone-900 hover:bg-stone-800 text-white font-extrabold text-base flex items-center justify-center gap-2.5"
        >
          <FileText className="w-5 h-5" />
          <span>Draft complaint letter</span>
        </button>
      </section>

      {/* Editable One-Page Complaint Letter */}
      {letterText && (
        <section className="rounded-3xl border-2 border-stone-900 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-stone-900">
                One-Page Complaint Letter (Editable)
              </h2>
              <p className="text-xs text-stone-500">
                Edit any line directly before copying or printing.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <SpeakButton
                text={letterText}
                lang={workerLang}
                speechKey={workerLang === 'ta' ? 'helper.letter' : undefined}
                speechParams={{
                  workerName,
                  employerName,
                  place: terms.place,
                  workType: terms.workType,
                  dailyRate: terms.dailyRate,
                  confirmedDays,
                  earned,
                  totalPaid,
                  unpaidAmount,
                }}
                variant="primary"
                label="Read Letter"
                ariaLabel="Read drafted complaint letter aloud"
              />
              <button
                type="button"
                onClick={copyLetter}
                className="min-h-[56px] px-5 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-sm flex items-center gap-2"
              >
                {copied ? (
                  <>
                    <Check className="w-5 h-5" />
                    <span>Copied Letter</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-5 h-5" />
                    <span>Copy Letter</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <textarea
            aria-label="Editable complaint letter"
            rows={20}
            value={letterText}
            onChange={(e) => setLetterText(e.target.value)}
            className="w-full rounded-2xl border border-stone-300 bg-[#FAF8F4] p-4 font-mono text-xs sm:text-sm text-stone-900 leading-relaxed focus:outline-2 focus:outline-amber-600"
          />
        </section>
      )}
    </div>
  );
}
