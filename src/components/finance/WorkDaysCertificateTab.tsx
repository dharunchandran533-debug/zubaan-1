import { Award, Printer } from 'lucide-react';
import { useState } from 'react';
import {
  AgreementTerms,
  FinancialSummary,
  LanguageCode,
} from '../../types';
import { AnimatedCheckmark } from '../AnimatedCheckmark';
import { SpeakButton } from '../SpeakButton';

interface WorkDaysCertificateTabProps {
  agreementId: string;
  workerName: string;
  employerName: string;
  workerLang: LanguageCode;
  terms: AgreementTerms;
  summary: FinancialSummary;
  periodLabel: string;
  requiredDays: string;
  onChangeRequiredDays: (val: string) => void;
  onCertificateGenerated: () => void;
}

const COPY = {
  en: {
    heading: 'Printable Work-Days Certificate',
    subtitle:
      'Draft summary generated from your confirmed wage ledger for welfare board or employer sign-off.',
    requiredDaysLabel: 'Required days (optional, e.g. 90 — leave empty if unknown)',
    progressTitle: 'Progress toward required days',
    worker: 'Worker',
    employer: 'Employer / Contractor',
    workType: 'Work Type',
    location: 'Work Location',
    period: 'Work Period',
    confirmedDays: 'Confirmed Working Days',
    agreementId: 'Agreement ID',
    signatureLabel: 'Employer / Contractor Signature',
    printBtn: 'Generate & Print Certificate',
    generatedMsg: 'Certificate generated and logged to room record.',
    disclaimer:
      'Draft for employer signature. Not an official certificate. Requirements vary by welfare board; confirm with the board.',
  },
  ta: {
    heading: 'வேலை நாட்கள் சான்றிதழ் (அச்சிடக்கூடிய வரைவு)',
    subtitle:
      'உறுதிப்படுத்தப்பட்ட கூலி கணக்கிலிருந்து நல வாரியத்திற்காக உருவாக்கப்பட்ட வரைவுச் சான்றிதழ்.',
    requiredDaysLabel: 'தேவைப்படும் நாட்கள் (விருப்பம், எ.கா. 90 — தெரியாவிட்டால் காலியாக விடவும்)',
    progressTitle: 'தேவைப்படும் நாட்களை நோக்கிய முன்னேற்றம்',
    worker: 'தொழிலாளர்',
    employer: 'ஒப்பந்ததாரர்',
    workType: 'வேலை வகை',
    location: 'வேலை இடம்',
    period: 'வேலை காலம்',
    confirmedDays: 'உறுதியான வேலை நாட்கள்',
    agreementId: 'ஒப்பந்த எண்',
    signatureLabel: 'ஒப்பந்ததாரர் கையொப்பம்',
    printBtn: 'சான்றிதழை உருவாக்கி அச்சிடு',
    generatedMsg: 'சான்றிதழ் உருவாக்கப்பட்டு அறை பதிவில் சேர்க்கப்பட்டது.',
    disclaimer:
      'Draft for employer signature. Not an official certificate. Requirements vary by welfare board; confirm with the board. (இது ஒப்பந்ததாரர் கையொப்பத்திற்கான வரைவு மட்டுமே; அதிகாரப்பூர்வ சான்றிதழ் அல்ல.)',
  },
  hi: {
    heading: 'कार्य-दिवस प्रमाणपत्र (प्रिंट योग्य ड्राफ्ट)',
    subtitle:
      'कल्याण बोर्ड या ठेकेदार के हस्ताक्षर के लिए पक्के खाते से तैयार ड्राफ्ट रिकॉर्ड।',
    requiredDaysLabel: 'आवश्यक दिन (वैकल्पिक, जैसे 90 — खाली भी छोड़ सकते हैं)',
    progressTitle: 'आवश्यक दिनों की ओर प्रगति',
    worker: 'मज़दूर',
    employer: 'ठेकेदार / नियोक्ता',
    workType: 'काम का प्रकार',
    location: 'कार्यस्थल',
    period: 'अवधि',
    confirmedDays: 'पक्के कार्य दिवस',
    agreementId: 'समझौता संख्या',
    signatureLabel: 'ठेकेदार / नियोक्ता के हस्ताक्षर',
    printBtn: 'प्रमाणपत्र बनाएं और प्रिंट करें',
    generatedMsg: 'प्रमाणपत्र तैयार होकर रूम लॉग में दर्ज हो गया है।',
    disclaimer:
      'Draft for employer signature. Not an official certificate. Requirements vary by welfare board; confirm with the board. (यह केवल हस्ताक्षर के लिए ड्राफ्ट है, आधिकारिक प्रमाणपत्र नहीं है।)',
  },
};

export function WorkDaysCertificateTab({
  agreementId,
  workerName,
  employerName,
  workerLang,
  terms,
  summary,
  periodLabel,
  requiredDays,
  onChangeRequiredDays,
  onCertificateGenerated,
}: WorkDaysCertificateTabProps) {
  const C =
    workerLang === 'ta' ? COPY.ta : workerLang === 'hi' ? COPY.hi : COPY.en;

  const [generated, setGenerated] = useState(false);

  const reqNum = Number(requiredDays);
  const hasValidRequired =
    requiredDays.trim() !== '' && Number.isFinite(reqNum) && reqNum > 0;
  const pct = hasValidRequired
    ? Math.min(100, Math.round((summary.confirmedDaysWorked / reqNum) * 100))
    : 0;

  const spokenCert =
    workerLang === 'ta'
      ? `${workerName} வேலை நாட்கள் சான்றிதழ் வரைவு. ஒப்பந்ததாரர் ${employerName}. உறுதியான நாட்கள் ${summary.confirmedDaysWorked}. ${hasValidRequired ? `இலக்கு ${reqNum} நாட்களில் ${pct} சதவீதம் முடிந்துள்ளது.` : ''}`
      : workerLang === 'hi'
      ? `${workerName} का कार्य-दिवस प्रमाणपत्र ड्राफ्ट। पक्के दिन ${summary.confirmedDaysWorked}।`
      : `Work days certificate draft for ${workerName} with employer ${employerName}. ${summary.confirmedDaysWorked} confirmed days for ${terms.workType || 'work'} at ${terms.place || 'site'}.`;

  const handlePrint = () => {
    setGenerated(true);
    onCertificateGenerated();
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  return (
    <div className="space-y-5">
      {/* Controls */}
      <section className="rounded-3xl border border-stone-200 bg-white p-5 space-y-4 print:hidden">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-stone-900">
              {C.heading}
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 mt-0.5">
              {C.subtitle}
            </p>
          </div>
          <SpeakButton
            text={spokenCert}
            lang={workerLang}
            variant="primary"
            ariaLabel="Read certificate details aloud"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <div>
            <label
              htmlFor="required-days-input"
              className="block text-xs font-bold text-stone-700 mb-1"
            >
              {C.requiredDaysLabel}
            </label>
            <input
              id="required-days-input"
              type="number"
              min={1}
              value={requiredDays}
              onChange={(e) => onChangeRequiredDays(e.target.value)}
              placeholder="Leave empty or enter target days (e.g. 90)"
              className="w-full min-h-[48px] rounded-xl border border-stone-300 px-3.5 text-sm font-extrabold text-stone-900 tabular-nums"
            />
          </div>

          <button
            type="button"
            onClick={handlePrint}
            className="min-h-[48px] px-5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-sm font-extrabold flex items-center justify-center gap-2 transition-colors"
          >
            <Printer className="w-4 h-4" />
            <span>{C.printBtn}</span>
          </button>
        </div>

        {hasValidRequired && (
          <div className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-4 space-y-2">
            <div className="flex items-center justify-between text-xs font-extrabold text-stone-800 tabular-nums">
              <span>{C.progressTitle}</span>
              <span>
                {summary.confirmedDaysWorked} / {reqNum} days ({pct}%)
              </span>
            </div>
            <div className="h-3 w-full rounded-full bg-stone-200 overflow-hidden">
              <div
                className="h-full bg-emerald-700 transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        )}

        {generated && (
          <div className="rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 flex items-center gap-2 text-xs font-bold text-emerald-950">
            <AnimatedCheckmark size={16} tone="emerald" />
            <span>{C.generatedMsg}</span>
          </div>
        )}
      </section>

      {/* Printable Certificate Sheet */}
      <article className="rounded-3xl border-2 border-stone-900 bg-white p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-200 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-900 flex items-center justify-center shrink-0">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-bold text-stone-500">
                Zubaan · Evidence Layer Draft
              </div>
              <h3 className="text-xl font-extrabold text-stone-900">
                Work-Days Summary Certificate (Draft)
              </h3>
            </div>
          </div>
          <div className="font-mono-tabular text-xs font-bold text-stone-700">
            {C.agreementId}: {agreementId}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div className="border-b border-stone-100 pb-2">
            <div className="text-xs text-stone-500">{C.worker}</div>
            <div className="font-extrabold text-stone-900">{workerName}</div>
          </div>
          <div className="border-b border-stone-100 pb-2">
            <div className="text-xs text-stone-500">{C.employer}</div>
            <div className="font-extrabold text-stone-900">{employerName}</div>
          </div>
          <div className="border-b border-stone-100 pb-2">
            <div className="text-xs text-stone-500">{C.workType}</div>
            <div className="font-extrabold text-stone-900">
              {terms.workType || 'General Construction / Labour'}
            </div>
          </div>
          <div className="border-b border-stone-100 pb-2">
            <div className="text-xs text-stone-500">{C.location}</div>
            <div className="font-extrabold text-stone-900">
              {terms.place || 'Worksite'}
            </div>
          </div>
          <div className="border-b border-stone-100 pb-2">
            <div className="text-xs text-stone-500">{C.period}</div>
            <div className="font-extrabold text-stone-900">{periodLabel}</div>
          </div>
          <div className="border-b border-stone-100 pb-2">
            <div className="text-xs text-stone-500">{C.confirmedDays}</div>
            <div className="text-lg font-extrabold text-emerald-800 tabular-nums">
              {summary.confirmedDaysWorked} days
              {hasValidRequired ? ` (target example: ${reqNum} days)` : ''}
            </div>
          </div>
        </div>

        {/* Employer Signature Line */}
        <div className="pt-8 grid grid-cols-1 sm:grid-cols-2 gap-6 items-end">
          <div className="space-y-1 text-xs text-stone-600">
            <div>Generated from mutually confirmed Zubaan wage ledger</div>
            <div className="font-mono-tabular">
              Daily wage agreed: ₹{(terms.dailyRate || summary.dailyRate).toLocaleString('en-IN')}/day
            </div>
          </div>
          <div className="space-y-2">
            <div className="border-b-2 border-stone-800 h-10" />
            <div className="text-xs font-bold text-stone-700">
              {C.signatureLabel} ({employerName})
            </div>
          </div>
        </div>

        <p className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-950 leading-relaxed">
          {C.disclaimer}
        </p>
      </article>
    </div>
  );
}
