import { Calculator, RefreshCw, TrendingUp } from 'lucide-react';
import { useState } from 'react';
import { DEFAULT_IMPACT_ASSUMPTIONS } from '../data/fintechConstants';
import { ImpactAssumptions, LanguageCode, RoomEvent } from '../types';
import { formatRupees } from '../utils/finance';
import { SpeakButton } from './SpeakButton';

interface ImpactPageProps {
  roomId: string;
  roomEvents: RoomEvent[];
  workerLang: LanguageCode;
  onRefreshEvents: () => void;
}

const COPY = {
  en: {
    heading: 'Live Work & Cost Report',
    subtitle:
      'Live count of work deals, disputes solved, and certificates created in this session, plus a simple monthly cost & savings calculator.',
    eventsHeading: 'Live Session Activity Counter',
    agreementsCreated: 'Work Deals Created',
    shareConfirmed: 'Agreed by Both Sides',
    driftsCaught: 'Translation Mistakes Caught',
    disputesReplay: 'Disputes Solved by Voice Replay',
    certsGenerated: 'Certificates Created',
    assumptionsHeading: 'Monthly Running Cost Inputs (Editable)',
    revenueHeading: 'Monthly Cost vs. Partner / Sponsor Fee',
    costPerAgreementLabel: 'Running Cost per Work Deal',
    costPerWorkerMonthLabel: 'Total App Cost per Worker / Month',
    marginLabel: 'Net Savings / Margin per Worker / Month',
    notice: 'Demo numbers and cost estimates for planning only.',
    resetBtn: 'Reset Defaults',
  },
  ta: {
    heading: 'நேரடி வேலை & செலவு அறிக்கை',
    subtitle:
      'இந்த அறையில் உருவாக்கப்பட்ட ஒப்பந்தங்கள், தீர்க்கப்பட்ட புகார்கள் மற்றும் சான்றிதழ்களின் நேரடி எண்ணிக்கை மற்றும் மாதச் செலவுக் கணக்கீடு.',
    eventsHeading: 'இந்த அறையின் நேரடி செயல்பாடுகள்',
    agreementsCreated: 'உருவாக்கப்பட்ட ஒப்பந்தங்கள்',
    shareConfirmed: 'இருவரும் சரி சொன்ன ஒப்பந்தம்',
    driftsCaught: 'பிடிக்கப்பட்ட மொழிபெயர்ப்பு பிழைகள்',
    disputesReplay: 'குரல் மீள்ஒலி மூலம் தீர்ந்த புகார்கள்',
    certsGenerated: 'உருவாக்கப்பட்ட சான்றிதழ்கள்',
    assumptionsHeading: 'மாதாந்திர செலவு கணிப்பு (மாற்றலாம்)',
    revenueHeading: 'மாதச் செலவு vs வங்கி / கூட்டாளர் கட்டணம்',
    costPerAgreementLabel: 'ஒரு ஒப்பந்தத்திற்கான செலவு',
    costPerWorkerMonthLabel: 'ஒரு தொழிலாளருக்கான மாதச் செலவு',
    marginLabel: 'ஒரு தொழிலாளருக்கான மாத நிகர மீதம்',
    notice: 'Demo data and assumptions. Not real results. (திட்டமிடலுக்கான மாதிரித் தரவு மற்றும் மதிப்பீடு மட்டுமே.)',
    resetBtn: 'இயல்புநிலைக்கு மீட்டமை',
  },
  hi: {
    heading: 'लाइव काम और खर्च रिपोर्ट',
    subtitle:
      'इस सत्र में बने काम के समझौते, सुलझे विवाद और प्रमाणपत्रों की लाइव गिनती, साथ ही सरल मासिक खर्च व बचत हिसाब।',
    eventsHeading: 'इस सत्र की लाइव गतिविधियाँ',
    agreementsCreated: 'बने काम के समझौते',
    shareConfirmed: 'दोनों की सहमति से पक्के',
    driftsCaught: 'पकड़ी गई अनुवाद गलतियाँ',
    disputesReplay: 'आवाज़ रीप्ले से सुलझे विवाद',
    certsGenerated: 'बने प्रमाणपत्र',
    assumptionsHeading: 'मासिक चलाने का खर्च (बदल सकते हैं)',
    revenueHeading: 'मासिक खर्च बनाम बैंक / पार्टनर शुल्क',
    costPerAgreementLabel: 'प्रति समझौता चलाने का खर्च',
    costPerWorkerMonthLabel: 'प्रति मज़दूर मासिक ऐप खर्च',
    marginLabel: 'प्रति मज़दूर मासिक शुद्ध बचत',
    notice: 'Demo data and assumptions. Not real results. (योजना बनाने के लिए डेमो डेटा और अनुमान मात्र।)',
    resetBtn: 'डिफ़ॉल्ट रीसेट करें',
  },
};

export function ImpactPage({
  roomId,
  roomEvents,
  workerLang,
  onRefreshEvents,
}: ImpactPageProps) {
  const C =
    workerLang === 'ta' ? COPY.ta : workerLang === 'hi' ? COPY.hi : COPY.en;

  const [assumptions, setAssumptions] = useState<ImpactAssumptions>(
    DEFAULT_IMPACT_ASSUMPTIONS
  );

  const countByType = (type: RoomEvent['type']) =>
    roomEvents.filter((e) => e.type === type).length;

  const agreementsCreated = countByType('agreement_created');
  const confirmedBoth = countByType('confirmed_by_both');
  const driftsCaught = countByType('drift_caught');
  const resolvedByReplay = countByType('dispute_resolved_by_replay');
  const certificatesGenerated = countByType('certificate_generated');

  const confirmedSharePct =
    agreementsCreated > 0
      ? Math.min(100, Math.round((confirmedBoth / agreementsCreated) * 100))
      : confirmedBoth > 0
      ? 100
      : 0;

  // Deterministic unit economics calculations
  const costPerAgreement =
    assumptions.telephonyRsPerMinute * assumptions.minutesPerAgreement +
    assumptions.aiCostRsPerCall * assumptions.aiCallsPerAgreement;

  const costPerWorkerPerMonth =
    assumptions.agreementsPerWorkerPerMonth * costPerAgreement +
    assumptions.checkInMinutesPerWorkerPerMonth *
      assumptions.telephonyRsPerMinute;

  const marginPerWorkerPerMonth =
    assumptions.contractorPricePerWorkerPerMonth - costPerWorkerPerMonth;

  const updateField = (key: keyof ImpactAssumptions, raw: string) => {
    const val = Math.max(0, Number(raw) || 0);
    setAssumptions((prev) => ({ ...prev, [key]: val }));
  };

  const spokenSummary =
    workerLang === 'ta'
      ? `இந்த அறையில் ${agreementsCreated} ஒப்பந்தங்கள், ${driftsCaught} பிழைகள், ${certificatesGenerated} சான்றிதழ்கள் பதிவாகியுள்ளன. ஒரு ஒப்பந்தச் செலவு ₹${costPerAgreement.toFixed(2)}, மாத லாபம் ₹${marginPerWorkerPerMonth.toFixed(2)}.`
      : workerLang === 'hi'
      ? `इस रूम में ${agreementsCreated} समझौते, ${driftsCaught} ड्रिफ्ट और ${certificatesGenerated} प्रमाणपत्र दर्ज हैं। प्रति समझौता लागत ${costPerAgreement.toFixed(2)} रुपये और प्रति मज़दूर मासिक मार्जिन ${marginPerWorkerPerMonth.toFixed(2)} रुपये है।`
      : `Current room has ${agreementsCreated} agreements created, ${confirmedBoth} confirmed by both, ${driftsCaught} drifts caught, ${resolvedByReplay} disputes resolved by replay, and ${certificatesGenerated} certificates generated. Estimated cost per agreement is ${costPerAgreement.toFixed(2)} rupees and monthly margin per worker is ${marginPerWorkerPerMonth.toFixed(2)} rupees.`;

  return (
    <div className="space-y-6">
      {/* Room Event Log Metrics */}
      <section className="rounded-3xl border-2 border-stone-900 bg-white p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-2xl space-y-1">
            <div className="flex items-center gap-2 text-xs font-extrabold text-amber-800">
              <TrendingUp className="w-4 h-4" />
              <span className="font-mono-tabular">Live Report · Session {roomId}</span>
            </div>
            <h1 className="text-2xl font-extrabold text-stone-900">
              {C.heading}
            </h1>
            <p className="text-xs sm:text-sm text-stone-600">{C.subtitle}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRefreshEvents}
              className="min-h-[44px] px-3.5 rounded-xl border border-stone-300 bg-[#FAF8F4] text-xs font-extrabold text-stone-800 flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh Log</span>
            </button>
            <SpeakButton
              text={spokenSummary}
              lang={workerLang}
              variant="primary"
              ariaLabel="Read impact metrics aloud"
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-bold text-stone-500">
            {C.eventsHeading} ({roomEvents.length} events total)
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-4">
              <div className="text-xs text-stone-500">{C.agreementsCreated}</div>
              <div className="text-2xl font-extrabold text-stone-900 tabular-nums mt-1">
                {agreementsCreated}
              </div>
            </div>
            <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4">
              <div className="text-xs text-emerald-900 font-semibold">
                {C.shareConfirmed}
              </div>
              <div className="text-2xl font-extrabold text-emerald-900 tabular-nums mt-1">
                {confirmedBoth} ({confirmedSharePct}%)
              </div>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-4">
              <div className="text-xs text-stone-500">{C.driftsCaught}</div>
              <div className="text-2xl font-extrabold text-amber-900 tabular-nums mt-1">
                {driftsCaught}
              </div>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-4">
              <div className="text-xs text-stone-500">{C.disputesReplay}</div>
              <div className="text-2xl font-extrabold text-stone-900 tabular-nums mt-1">
                {resolvedByReplay}
              </div>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-4 col-span-2 sm:col-span-1">
              <div className="text-xs text-stone-500">{C.certsGenerated}</div>
              <div className="text-2xl font-extrabold text-stone-900 tabular-nums mt-1">
                {certificatesGenerated}
              </div>
            </div>
          </div>
        </div>

        {/* Editable Assumptions + Computed Economics */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
          <div className="lg:col-span-7 rounded-2xl border border-stone-200 bg-[#FAF8F4] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-extrabold text-stone-900">
                <Calculator className="w-4 h-4 text-amber-700" />
                <span>{C.assumptionsHeading}</span>
              </div>
              <button
                type="button"
                onClick={() => setAssumptions(DEFAULT_IMPACT_ASSUMPTIONS)}
                className="text-xs font-bold text-stone-600 underline"
              >
                {C.resetBtn}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  Telephony ₹/min (assumption)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={assumptions.telephonyRsPerMinute}
                  onChange={(e) =>
                    updateField('telephonyRsPerMinute', e.target.value)
                  }
                  className="w-full min-h-[44px] rounded-xl border border-stone-300 bg-white px-3 font-extrabold tabular-nums"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  AI cost ₹/call (assumption)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={assumptions.aiCostRsPerCall}
                  onChange={(e) => updateField('aiCostRsPerCall', e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-stone-300 bg-white px-3 font-extrabold tabular-nums"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  AI calls per agreement (assumption)
                </label>
                <input
                  type="number"
                  min={0}
                  value={assumptions.aiCallsPerAgreement}
                  onChange={(e) =>
                    updateField('aiCallsPerAgreement', e.target.value)
                  }
                  className="w-full min-h-[44px] rounded-xl border border-stone-300 bg-white px-3 font-extrabold tabular-nums"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  Minutes per agreement (assumption)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  value={assumptions.minutesPerAgreement}
                  onChange={(e) =>
                    updateField('minutesPerAgreement', e.target.value)
                  }
                  className="w-full min-h-[44px] rounded-xl border border-stone-300 bg-white px-3 font-extrabold tabular-nums"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  Agreements / worker / month (assumption)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  value={assumptions.agreementsPerWorkerPerMonth}
                  onChange={(e) =>
                    updateField('agreementsPerWorkerPerMonth', e.target.value)
                  }
                  className="w-full min-h-[44px] rounded-xl border border-stone-300 bg-white px-3 font-extrabold tabular-nums"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  Check-in mins / worker / month (assumption)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  value={assumptions.checkInMinutesPerWorkerPerMonth}
                  onChange={(e) =>
                    updateField('checkInMinutesPerWorkerPerMonth', e.target.value)
                  }
                  className="w-full min-h-[44px] rounded-xl border border-stone-300 bg-white px-3 font-extrabold tabular-nums"
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl border-2 border-stone-900 bg-white p-5 space-y-4">
            <h2 className="text-base font-extrabold text-stone-900">
              {C.revenueHeading}
            </h2>

            <div className="space-y-3">
              <div className="rounded-xl border border-stone-200 bg-[#FAF8F4] p-3.5">
                <div className="text-xs text-stone-500">
                  {C.costPerAgreementLabel}
                </div>
                <div className="text-2xl font-extrabold text-stone-900 tabular-nums mt-0.5">
                  ₹{costPerAgreement.toFixed(2)}
                </div>
                <div className="text-[11px] text-stone-500 tabular-nums mt-0.5">
                  ({assumptions.telephonyRsPerMinute} × {assumptions.minutesPerAgreement}m) + (
                  {assumptions.aiCostRsPerCall} × {assumptions.aiCallsPerAgreement} calls)
                </div>
              </div>

              <div className="rounded-xl border border-stone-200 bg-[#FAF8F4] p-3.5">
                <div className="text-xs text-stone-500">
                  {C.costPerWorkerMonthLabel}
                </div>
                <div className="text-2xl font-extrabold text-stone-900 tabular-nums mt-0.5">
                  ₹{costPerWorkerPerMonth.toFixed(2)}
                </div>
                <div className="text-[11px] text-stone-500 tabular-nums mt-0.5">
                  ({assumptions.agreementsPerWorkerPerMonth} × ₹{costPerAgreement.toFixed(2)}) + (
                  {assumptions.checkInMinutesPerWorkerPerMonth}m × ₹{assumptions.telephonyRsPerMinute})
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Partner / Sponsor Fee ₹ / worker / month (Bank, CSC or Union)
                </label>
                <input
                  type="number"
                  min={0}
                  value={assumptions.contractorPricePerWorkerPerMonth}
                  onChange={(e) =>
                    updateField(
                      'contractorPricePerWorkerPerMonth',
                      e.target.value
                    )
                  }
                  className="w-full min-h-[48px] rounded-xl border border-stone-300 bg-white px-3.5 text-base font-extrabold text-stone-900 tabular-nums"
                />
              </div>

              <div
                className={`rounded-2xl p-4 text-white ${
                  marginPerWorkerPerMonth >= 0 ? 'bg-emerald-800' : 'bg-red-800'
                }`}
              >
                <div className="text-xs font-semibold text-white/80">
                  {C.marginLabel}
                </div>
                <div className="text-3xl font-extrabold tabular-nums mt-0.5">
                  {marginPerWorkerPerMonth < 0 ? '−' : ''}
                  {formatRupees(Math.abs(Number(marginPerWorkerPerMonth.toFixed(2))))}
                  <span className="text-sm font-bold"> / worker / mo</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <p className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-extrabold text-amber-950">
          {C.notice}
        </p>
      </section>

      {/* Raw Event Log */}
      <section className="rounded-3xl border border-stone-200 bg-white p-5 space-y-3">
        <h2 className="text-base font-extrabold text-stone-900">
          Server Event Stream ({roomEvents.length})
        </h2>
        {roomEvents.length === 0 ? (
          <div className="text-xs text-stone-500">
            No room events recorded yet. Create an agreement, confirm terms, or generate a statement/certificate.
          </div>
        ) : (
          <div className="divide-y divide-stone-100 max-h-60 overflow-y-auto text-xs">
            {[...roomEvents].reverse().map((ev, idx) => (
              <div
                key={`${ev.timestamp}-${idx}`}
                className="py-2 flex flex-wrap items-center justify-between gap-2 font-mono-tabular"
              >
                <span className="font-extrabold text-stone-900">{ev.type}</span>
                <span className="text-stone-600">{ev.agreementId}</span>
                <span className="text-stone-500">
                  {new Date(ev.timestamp).toLocaleTimeString('en-IN')}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
