import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Play,
  RefreshCw,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { DRIFT_LAB_CASES } from '../data/driftLabData';
import { LANGUAGES, buildReadBackScript } from '../data/samples';
import { AgreementTerms, LanguageCode, TranscriptEntry } from '../types';
import {
  checkDealDrift,
  evaluateDriftLabDataset,
  parseUtteranceFacts,
} from '../utils/backTranslation';
import { checkTextSafetyGuardrail } from '../utils/guardrails';
import { SpeakButton } from './SpeakButton';

interface DriftLabPageProps {
  workerLang: LanguageCode;
  employerLang: LanguageCode;
  workerName: string;
  employerName: string;
  transcript: TranscriptEntry[];
  terms: AgreementTerms;
  onDriftCaught: () => void;
}

type LiveDriftSimulation =
  | 'none'
  | 'unit_month'
  | 'rate_drop'
  | 'days_shift'
  | 'payday_shift';

const COPY = {
  en: {
    heading: 'Back-Translation Drift Lab',
    subtitle:
      'Live drift check on your currently recorded deal, plus 20 built-in Tamil, Hindi, and English sample deals (15 with 1 planted error, 5 clean) to verify drift detection.',
    runBtn: 'Run Back-Translation Check on All 20 Deals',
    planted: 'Errors Planted',
    caught: 'Caught',
    missed: 'Missed',
    falseAlarms: 'False Alarms',
    cleanPass: 'Clean Passes',
    tryCustom: 'Test Live Phrase Pair',
    sourcePlaceholder: 'Original spoken deal (ta/hi/en)',
    transPlaceholder: 'Translated text',
    checkOneBtn: 'Check Translation Drift',
    notice: 'Small synthetic test, not proof of real-world accuracy.',
  },
  ta: {
    heading: 'பின்-மொழிபெயர்ப்பு பிழை சோதனை (Drift Lab)',
    subtitle:
      'இப்போது பதிவு செய்த ஒப்பந்தத்தின் நேரடி பிழை சோதனை மற்றும் தமிழ், இந்தி, ஆங்கிலத்தில் 20 மாதிரி ஒப்பந்தங்கள் (15 பிழையுடன், 5 சரியானது).',
    runBtn: 'அனைத்து 20 ஒப்பந்தங்களையும் சோதி',
    planted: 'வைக்கப்பட்ட பிழைகள்',
    caught: 'பிடிக்கப்பட்டவை',
    missed: 'தவறியவை',
    falseAlarms: 'தவறான எச்சரிக்கைகள்',
    cleanPass: 'சரியாகக் கடந்தவை',
    tryCustom: 'நேரடி வாக்கிய சோதனை',
    sourcePlaceholder: 'மூலப் பேச்சு ஒப்பந்தம்',
    transPlaceholder: 'மொழிபெயர்ப்பு உரை',
    checkOneBtn: 'பிழை உள்ளதா எனச் சோதி',
    notice: 'Small synthetic test, not proof of real-world accuracy. (சிறிய செயற்கை சோதனை மட்டுமே; நிஜ உலக துல்லியத்திற்கான ஆதாரமல்ல.)',
  },
  hi: {
    heading: 'बैक-ट्रांसलेशन ड्रिफ्ट लैब (Drift Lab)',
    subtitle:
      'आपके अभी रिकॉर्ड किए गए सौदे की लाइव ड्रिफ्ट जांच, साथ ही तमिल, हिंदी और अंग्रेज़ी के 20 बिल्ट-इन सैंपल सौदे (15 में 1 त्रुटि, 5 सही)।',
    runBtn: 'सभी 20 सौदों पर जांच चलाएं',
    planted: 'डाली गई त्रुटियां',
    caught: 'पकड़ी गईं',
    missed: 'छूटीं',
    falseAlarms: 'गलत अलर्ट',
    cleanPass: 'सही पास',
    tryCustom: 'कस्टम वाक्य जांचें',
    sourcePlaceholder: 'मूल बोला गया सौदा',
    transPlaceholder: 'अनुवादित पाठ',
    checkOneBtn: 'ड्रिफ्ट जांचें',
    notice: 'Small synthetic test, not proof of real-world accuracy. (यह एक छोटा सिंथेटिक टेस्ट है, वास्तविक सटीकता का प्रमाण नहीं।)',
  },
};

function buildSimulatedTranslationFromTerms(
  terms: AgreementTerms,
  targetLang: LanguageCode,
  simulation: LiveDriftSimulation
): string {
  const mutated: AgreementTerms = { ...terms };

  if (simulation === 'rate_drop' && mutated.dailyRate && mutated.dailyRate > 100) {
    mutated.dailyRate = Math.max(50, Math.round(mutated.dailyRate - 200));
    if (mutated.days) {
      mutated.totalExpectedPay = mutated.dailyRate * mutated.days;
    }
  } else if (simulation === 'days_shift' && mutated.days) {
    mutated.days = mutated.days + 2;
    if (mutated.dailyRate) {
      mutated.totalExpectedPay = mutated.dailyRate * mutated.days;
    }
  } else if (simulation === 'payday_shift') {
    const currentPayday = (mutated.payday || '').toLowerCase();
    mutated.payday = currentPayday.includes('sunday')
      ? 'Every Wednesday'
      : 'Every Sunday';
  }

  let script = buildReadBackScript(targetLang, mutated);
  if (simulation === 'unit_month') {
    script = script.replace(
      /per day|रोज़|நாள் ஒன்றுக்கு|రోజుకు|দিনে/i,
      'per month'
    );
  }
  return script;
}

export function DriftLabPage({
  workerLang,
  employerLang,
  workerName,
  employerName,
  transcript,
  terms,
  onDriftCaught,
}: DriftLabPageProps) {
  const C =
    workerLang === 'ta' ? COPY.ta : workerLang === 'hi' ? COPY.hi : COPY.en;

  const hasRecordedTranscript = transcript.length > 0;
  const recordedSpokenSource = useMemo(() => {
    if (hasRecordedTranscript) {
      return transcript.map((t) => t.text).join(' ').trim();
    }
    return buildReadBackScript(employerLang, terms);
  }, [hasRecordedTranscript, transcript, employerLang, terms]);

  const [liveSimMode, setLiveSimMode] = useState<LiveDriftSimulation>('none');

  const liveTargetLang: LanguageCode =
    workerLang !== employerLang ? workerLang : 'en';

  const liveComparisonTarget = useMemo(
    () => buildSimulatedTranslationFromTerms(terms, liveTargetLang, liveSimMode),
    [terms, liveTargetLang, liveSimMode]
  );

  const liveSourceFacts = useMemo(
    () => parseUtteranceFacts(recordedSpokenSource),
    [recordedSpokenSource]
  );

  const liveTargetFacts = useMemo(
    () => parseUtteranceFacts(liveComparisonTarget),
    [liveComparisonTarget]
  );

  const liveRecordedFindings = useMemo(
    () => checkDealDrift(recordedSpokenSource, liveComparisonTarget),
    [recordedSpokenSource, liveComparisonTarget]
  );

  const [hasRunSuite, setHasRunSuite] = useState(true);
  const [filterMode, setFilterMode] = useState<'all' | 'errors' | 'clean'>('all');
  const [customSource, setCustomSource] = useState<string>(recordedSpokenSource);
  const [customTranslation, setCustomTranslation] = useState<string>(
    liveComparisonTarget
  );

  // Automatically sync the custom phrase tester whenever the recorded deal or active terms change
  useEffect(() => {
    setCustomSource(recordedSpokenSource);
    setCustomTranslation(
      buildSimulatedTranslationFromTerms(terms, liveTargetLang, liveSimMode)
    );
  }, [recordedSpokenSource, terms, liveTargetLang, liveSimMode]);

  const evaluation = useMemo(
    () => evaluateDriftLabDataset(DRIFT_LAB_CASES),
    []
  );

  const customFindings = useMemo(
    () => checkDealDrift(customSource, customTranslation),
    [customSource, customTranslation]
  );

  const customSafety = useMemo(
    () => checkTextSafetyGuardrail(`${customSource} ${customTranslation}`),
    [customSource, customTranslation]
  );

  const filteredResults = evaluation.results.filter((r) => {
    if (filterMode === 'errors') return r.caseItem.plantedError !== 'none';
    if (filterMode === 'clean') return r.caseItem.plantedError === 'none';
    return true;
  });

  const handleRunSuite = () => {
    setHasRunSuite(true);
    if (evaluation.caughtCount > 0) {
      onDriftCaught();
    }
  };

  const handleSelectLiveSim = (mode: LiveDriftSimulation) => {
    setLiveSimMode(mode);
    const nextTranslated = buildSimulatedTranslationFromTerms(
      terms,
      liveTargetLang,
      mode
    );
    const findings = checkDealDrift(recordedSpokenSource, nextTranslated);
    if (mode !== 'none' && findings.length > 0) {
      onDriftCaught();
    }
  };

  const spokenSummary =
    workerLang === 'ta'
      ? `பின்-மொழிபெயர்ப்பு பிழை சோதனை. உங்கள் தற்போதைய ஒப்பந்தத்தில் ${liveRecordedFindings.length} பிழைகள் கண்டறியப்பட்டன. மொத்தம் 20 மாதிரி ஒப்பந்தங்களில் ${evaluation.caughtCount} பிடிக்கப்பட்டன.`
      : workerLang === 'hi'
      ? `ड्रिफ्ट लैब: आपके मौजूदा सौदे में ${liveRecordedFindings.length} अंतर मिले। 20 सैंपल सौदों में से ${evaluation.caughtCount} त्रुटियां पकड़ी गईं।`
      : `Drift Lab checked your active deal (${liveRecordedFindings.length} drift findings) and 20 sample deals (${evaluation.caughtCount} of ${evaluation.plantedCount} planted errors caught, ${evaluation.falseAlarmCount} false alarms).`;

  return (
    <div className="space-y-6">
      {/* Live Recorded Deal Drift Check (Dynamic) */}
      <section className="rounded-3xl border-2 border-amber-600 bg-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-extrabold text-amber-800">
              <FlaskConical className="w-4 h-4" />
              <span>
                Live Active Deal Check · {employerName} ({LANGUAGES[employerLang].name}) → {workerName} ({LANGUAGES[liveTargetLang].name})
              </span>
            </div>
            <h2 className="text-xl font-extrabold text-stone-900">
              {hasRecordedTranscript
                ? 'Your Currently Recorded Deal (Live Output)'
                : 'Active Deal Terms (Live Output)'}
            </h2>
            <p className="text-xs text-stone-600">
              Updates automatically whenever you record a new deal or edit terms. Test real or simulated translation drift directly against your active deal below.
            </p>
          </div>
          <SpeakButton
            text={spokenSummary}
            lang={workerLang}
            variant="primary"
            ariaLabel="Read live Drift Lab summary aloud"
          />
        </div>

        {/* Simulation controls applied dynamically to current recorded deal */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-stone-600">
            Test on current deal:
          </span>
          {(
            [
              { id: 'none', label: 'Actual Read-Back (No Planted Drift)' },
              { id: 'unit_month', label: 'Simulate per day → per month' },
              { id: 'rate_drop', label: 'Simulate Rate Drop (−₹200)' },
              { id: 'days_shift', label: 'Simulate Days Mismatch (+2d)' },
              { id: 'payday_shift', label: 'Simulate Payday Shift' },
            ] as const
          ).map((sim) => (
            <button
              key={sim.id}
              type="button"
              onClick={() => handleSelectLiveSim(sim.id)}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                liveSimMode === sim.id
                  ? 'bg-stone-900 text-white border-stone-900'
                  : 'bg-[#FAF8F4] border-stone-200 text-stone-800 hover:border-amber-500'
              }`}
            >
              {sim.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-3.5 space-y-2">
            <div className="font-extrabold text-stone-700">
              {hasRecordedTranscript
                ? 'Recorded Spoken Transcript (Source)'
                : `Active Deal Script (${LANGUAGES[employerLang].name})`}
            </div>
            <p className="text-sm font-semibold text-stone-900 leading-relaxed">
              &ldquo;{recordedSpokenSource}&rdquo;
            </p>
            <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-bold text-stone-600">
              <span>Rate: {liveSourceFacts.rate !== null ? `₹${liveSourceFacts.rate}` : '—'}</span>
              <span>· Unit: {liveSourceFacts.rateUnit.replace('_', ' ')}</span>
              <span>· Days: {liveSourceFacts.days ?? '—'}</span>
              <span>· Adv: {liveSourceFacts.advance !== null ? `₹${liveSourceFacts.advance}` : '—'}</span>
              <span>· Payday: {liveSourceFacts.payday || '—'}</span>
            </div>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-3.5 space-y-2">
            <div className="font-extrabold text-stone-700">
              Translated Read-Back Output ({LANGUAGES[liveTargetLang].name})
              {liveSimMode !== 'none' && (
                <span className="ml-2 text-amber-800">
                  [Simulated drift active]
                </span>
              )}
            </div>
            <p className="text-sm font-semibold text-stone-900 leading-relaxed">
              &ldquo;{liveComparisonTarget}&rdquo;
            </p>
            <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-bold text-stone-600">
              <span>Rate: {liveTargetFacts.rate !== null ? `₹${liveTargetFacts.rate}` : '—'}</span>
              <span>· Unit: {liveTargetFacts.rateUnit.replace('_', ' ')}</span>
              <span>· Days: {liveTargetFacts.days ?? '—'}</span>
              <span>· Adv: {liveTargetFacts.advance !== null ? `₹${liveTargetFacts.advance}` : '—'}</span>
              <span>· Payday: {liveTargetFacts.payday || '—'}</span>
            </div>
          </div>
        </div>

        {liveRecordedFindings.length > 0 ? (
          <div className="rounded-2xl border-2 border-red-400 bg-red-50 p-3.5 space-y-1.5">
            <div className="text-xs font-extrabold text-red-900 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                Live Drift Detected on Current Deal ({liveRecordedFindings.length}):
              </span>
            </div>
            {liveRecordedFindings.map((f, idx) => (
              <div key={idx} className="text-xs font-semibold text-red-900">
                • <strong>{f.field}:</strong> {f.reason}
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs font-extrabold text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              Your recorded deal and read-back match cleanly (rate, unit, days, advance, and payday).
            </span>
          </div>
        )}
      </section>

      <section className="rounded-3xl border-2 border-stone-900 bg-white p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-2xl space-y-1">
            <div className="flex items-center gap-2 text-xs font-extrabold text-amber-800">
              <FlaskConical className="w-4 h-4" />
              <span>/lab · Translation Safety &amp; Evidence</span>
            </div>
            <h1 className="text-2xl font-extrabold text-stone-900">
              {C.heading}
            </h1>
            <p className="text-xs sm:text-sm text-stone-600">{C.subtitle}</p>
          </div>
          <SpeakButton
            text={spokenSummary}
            lang={workerLang}
            variant="primary"
            ariaLabel="Read Drift Lab summary aloud"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleRunSuite}
            className="min-h-[48px] px-5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-sm font-extrabold flex items-center gap-2"
          >
            <Play className="w-4 h-4" />
            <span>{C.runBtn}</span>
          </button>

          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'All (20)' },
                { id: 'errors', label: 'Planted Errors (15)' },
                { id: 'clean', label: 'Clean (5)' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterMode(f.id)}
                className={`min-h-[40px] px-3 rounded-xl text-xs font-bold border ${
                  filterMode === f.id
                    ? 'bg-amber-100 border-amber-500 text-amber-950'
                    : 'bg-[#FAF8F4] border-stone-200 text-stone-700'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {hasRunSuite && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-4">
              <div className="text-xs text-stone-500">{C.planted}</div>
              <div className="text-2xl font-extrabold text-stone-900 tabular-nums mt-0.5">
                {evaluation.plantedCount}
              </div>
            </div>
            <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4">
              <div className="text-xs text-emerald-800 font-semibold">{C.caught}</div>
              <div className="text-2xl font-extrabold text-emerald-900 tabular-nums mt-0.5">
                {evaluation.caughtCount}
              </div>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-4">
              <div className="text-xs text-stone-500">{C.missed}</div>
              <div className="text-2xl font-extrabold text-stone-900 tabular-nums mt-0.5">
                {evaluation.missedCount}
              </div>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-4">
              <div className="text-xs text-stone-500">{C.falseAlarms}</div>
              <div className="text-2xl font-extrabold text-stone-900 tabular-nums mt-0.5">
                {evaluation.falseAlarmCount}
              </div>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-4 col-span-2 sm:col-span-1">
              <div className="text-xs text-stone-500">{C.cleanPass}</div>
              <div className="text-2xl font-extrabold text-emerald-800 tabular-nums mt-0.5">
                {evaluation.cleanPassCount} / 5
              </div>
            </div>
          </div>
        )}

        <p className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-extrabold text-amber-950">
          {C.notice}
        </p>
      </section>

      {/* Interactive Custom Tester */}
      <section className="rounded-3xl border border-stone-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-stone-900">
            {C.tryCustom}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setCustomSource(recordedSpokenSource);
                setCustomTranslation(
                  buildSimulatedTranslationFromTerms(terms, liveTargetLang, 'none')
                );
              }}
              className="min-h-[36px] px-3 rounded-xl border border-stone-300 bg-[#FAF8F4] hover:bg-stone-100 text-stone-800 text-xs font-bold flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Load My Recorded Deal</span>
            </button>
            {customFindings.length > 0 && (
              <button
                type="button"
                onClick={onDriftCaught}
                className="min-h-[36px] px-3 rounded-xl bg-amber-100 text-amber-950 text-xs font-extrabold"
              >
                Log Drift Catch to Room
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-stone-600 mb-1">
              {C.sourcePlaceholder}
            </label>
            <textarea
              rows={2}
              value={customSource}
              onChange={(e) => setCustomSource(e.target.value)}
              className="w-full rounded-xl border border-stone-300 p-3 text-xs font-semibold text-stone-900"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-stone-600 mb-1">
              {C.transPlaceholder}
            </label>
            <textarea
              rows={2}
              value={customTranslation}
              onChange={(e) => setCustomTranslation(e.target.value)}
              className="w-full rounded-xl border border-stone-300 p-3 text-xs font-semibold text-stone-900"
            />
          </div>
        </div>

        {!customSafety.safe && (
          <div
            role="alert"
            className="rounded-2xl border-2 border-red-500 bg-red-50 p-3.5 text-xs font-bold text-red-950"
          >
            {customSafety.reason ||
              'Flagged by safety guardrail: offensive, violent, or self-harm language is not allowed.'}
          </div>
        )}

        {customFindings.length > 0 ? (
          <div className="rounded-2xl border border-red-300 bg-red-50 p-3.5 space-y-1.5">
            <div className="text-xs font-extrabold text-red-900 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Drift Caught ({customFindings.length}):</span>
            </div>
            {customFindings.map((f, idx) => (
              <div key={idx} className="text-xs text-red-900">
                • <strong>{f.field}:</strong> {f.reason}
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs font-extrabold text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>No numeric, rate-unit, advance, or payday drift detected.</span>
          </div>
        )}
      </section>

      {/* Results Table */}
      <section className="rounded-3xl border border-stone-200 bg-white p-5 space-y-3">
        <h2 className="text-base font-extrabold text-stone-900">
          Synthetic Dataset Results ({filteredResults.length} deals)
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-stone-200 text-stone-500">
                <th className="py-2 pr-3 font-bold">ID / Lang</th>
                <th className="py-2 pr-3 font-bold">Spoken Deal &amp; Hand Translation</th>
                <th className="py-2 pr-3 font-bold">Planted Error</th>
                <th className="py-2 pr-3 font-bold">Check Outcome</th>
                <th className="py-2 font-bold">Findings</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filteredResults.map((row) => (
                <tr key={row.caseItem.id} className="align-top">
                  <td className="py-3 pr-3 font-mono-tabular whitespace-nowrap">
                    <div className="font-extrabold text-stone-900">
                      {row.caseItem.id}
                    </div>
                    <div className="text-[11px] text-stone-500">
                      {row.caseItem.sourceLang} → {row.caseItem.targetLang}
                    </div>
                  </td>
                  <td className="py-3 pr-3 space-y-1 max-w-md">
                    <div className="font-semibold text-stone-900">
                      {row.caseItem.sourceText}
                    </div>
                    <div className="text-stone-600">
                      &ldquo;{row.caseItem.handTranslation}&rdquo;
                    </div>
                  </td>
                  <td className="py-3 pr-3 text-stone-700 max-w-[180px]">
                    {row.caseItem.plantedDescription}
                  </td>
                  <td className="py-3 pr-3 whitespace-nowrap font-extrabold">
                    {row.outcome === 'caught' ? (
                      <span className="text-emerald-800">Caught</span>
                    ) : row.outcome === 'clean_pass' ? (
                      <span className="text-stone-700">Clean Pass</span>
                    ) : row.outcome === 'missed' ? (
                      <span className="text-red-700">Missed</span>
                    ) : (
                      <span className="text-amber-800">False Alarm</span>
                    )}
                  </td>
                  <td className="py-3 text-stone-700 max-w-xs">
                    {row.findings.length === 0 ? (
                      <span className="text-stone-400">Matches source facts</span>
                    ) : (
                      row.findings.map((f, idx) => (
                        <div key={idx}>{f.reason}</div>
                      ))
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
