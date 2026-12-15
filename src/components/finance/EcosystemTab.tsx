import { ArrowRight, CheckCircle2, Circle } from 'lucide-react';
import { LanguageCode, RoomEvent } from '../../types';
import { SpeakButton } from '../SpeakButton';
import type { FinanceTabId } from '../FinanceHub';

interface EcosystemTabProps {
  workerLang: LanguageCode;
  roomEvents: RoomEvent[];
  hasDealCreated: boolean;
  hasConfirmedRecord: boolean;
  hasConfirmedPayment: boolean;
  hasProofGenerated: boolean;
  hasCertificateGenerated: boolean;
  hasCoverChecked: boolean;
  hasLenderLink: boolean;
  onJumpToFinanceTab: (tab: FinanceTabId) => void;
  onJumpToDeal: () => void;
}

const CHAIN_LABELS = {
  en: {
    heading: '7-Step Worker Money & Benefits Path',
    subtitle:
      'See all 7 easy steps from spoken work agreement to verified pay, government welfare certificate, insurance claim packet, and loan proof.',
    regulatedLine:
      'Zubaan is an evidence layer. Banks, insurers, welfare boards and lenders do the regulated work.',
    steps: [
      { id: 'deal', title: '1. Deal', desc: 'Spoken agreement created', action: 'Speak Deal' },
      { id: 'record', title: '2. Record', desc: 'Both parties confirm terms', action: 'Wage Ledger' },
      { id: 'payment', title: '3. Payment', desc: 'Payday or cash/UPI confirmed', action: 'Payday Screen' },
      { id: 'proof', title: '4. Proof of Earnings', desc: 'PDF statement generated', action: 'History & PDF' },
      { id: 'welfare', title: '5. Welfare Registration', desc: 'Work-days draft certificate', action: 'Certificate' },
      { id: 'cover', title: '6. Cover Readiness', desc: 'PMSBY / PMJJBY info & claim PDF', action: 'Insurance Map' },
      { id: 'lender', title: '7. Optional Lender', desc: 'Consent-based read-only link', action: 'Share Link' },
    ],
  },
  ta: {
    heading: 'தொழிலாளர் 7-படி பணம் & நலப் பயணம்',
    subtitle:
      'பேச்சு ஒப்பந்தம் முதல் கூலிப் பதிவு, அரசு நல வாரிய அட்டை, காப்பீட்டுப் படிவம் மற்றும் கடன் சான்று வரையிலான உங்கள் 7 எளிய படிகள்.',
    regulatedLine:
      'Zubaan is an evidence layer. Banks, insurers, welfare boards and lenders do the regulated work. (ஜுபான் ஒரு ஆதார அடுக்கு மட்டுமே; வங்கிகள், காப்பீட்டு நிறுவனங்கள் மற்றும் நல வாரியங்கள் ஒழுங்குமுறை பணிகளைச் செய்கின்றன.)',
    steps: [
      { id: 'deal', title: '1. ஒப்பந்தம் (Deal)', desc: 'பேச்சு ஒப்பந்தம் உருவாக்கப்பட்டது', action: 'ஒப்பந்தம்' },
      { id: 'record', title: '2. பதிவு (Record)', desc: 'இரு தரப்பும் உறுதி செய்தனர்', action: 'கூலி கணக்கு' },
      { id: 'payment', title: '3. பணம் (Payment)', desc: 'சம்பள நாள் / பணம் உறுதி செய்யப்பட்டது', action: 'சம்பள நாள்' },
      { id: 'proof', title: '4. வருமானச் சான்று', desc: 'PDF அறிக்கை உருவாக்கப்பட்டது', action: 'வரலாறு & PDF' },
      { id: 'welfare', title: '5. நல வாரியப் பதிவு', desc: 'வேலை நாட்கள் சான்றிதழ் வரைவு', action: 'சான்றிதழ்' },
      { id: 'cover', title: '6. காப்பீட்டுத் தயார்நிலை', desc: 'PMSBY / PMJJBY தகவல் சரிபார்ப்பு', action: 'காப்பீடு' },
      { id: 'lender', title: '7. விருப்பக் கடன் இணைப்பு', desc: 'சம்மதத்துடன் read-only இணைப்பு', action: 'பகிர்க' },
    ],
  },
  hi: {
    heading: 'मज़दूर की 7-कदम कमाई और लाभ यात्रा',
    subtitle:
      'बोलकर काम तय करने से लेकर पक्की पगार, सरकारी कार्ड, बीमा क्लेम और लोन सबूत तक के 7 आसान कदम।',
    regulatedLine:
      'Zubaan is an evidence layer. Banks, insurers, welfare boards and lenders do the regulated work. (ज़ुबान केवल प्रमाण परत है; बैंक, बीमाकर्ता, कल्याण बोर्ड और ऋणदाता अपना कार्य करते हैं।)',
    steps: [
      { id: 'deal', title: '1. समझौता (Deal)', desc: 'बोलकर समझौता बना', action: 'समझौता देखें' },
      { id: 'record', title: '2. रिकॉर्ड (Record)', desc: 'दोनों पक्षों ने पुष्टि की', action: 'मजदूरी खाता' },
      { id: 'payment', title: '3. भुगतान (Payment)', desc: 'पे-डे या नकद/यूपीआई पुष्ट हुआ', action: 'पे-डे स्क्रीन' },
      { id: 'proof', title: '4. कमाई का प्रमाण', desc: 'PDF स्टेटमेंट बना', action: 'इतिहास और PDF' },
      { id: 'welfare', title: '5. कल्याण पंजीकरण', desc: 'कार्य-दिवस प्रमाणपत्र ड्राफ्ट', action: 'प्रमाणपत्र' },
      { id: 'cover', title: '6. बीमा तैयारी', desc: 'PMSBY / PMJJBY जानकारी जांच', action: 'बीमा जांच' },
      { id: 'lender', title: '7. वैकल्पिक ऋणदाता लिंक', desc: 'सहमति से रीड-ओनली लिंक', action: 'लिंक साझा करें' },
    ],
  },
};

export function EcosystemTab({
  workerLang,
  roomEvents,
  hasDealCreated,
  hasConfirmedRecord,
  hasConfirmedPayment,
  hasProofGenerated,
  hasCertificateGenerated,
  hasCoverChecked,
  hasLenderLink,
  onJumpToFinanceTab,
  onJumpToDeal,
}: EcosystemTabProps) {
  const C =
    workerLang === 'ta'
      ? CHAIN_LABELS.ta
      : workerLang === 'hi'
      ? CHAIN_LABELS.hi
      : CHAIN_LABELS.en;

  const doneMap: Record<string, boolean> = {
    deal: hasDealCreated || roomEvents.some((e) => e.type === 'agreement_created'),
    record: hasConfirmedRecord || roomEvents.some((e) => e.type === 'confirmed_by_both'),
    payment: hasConfirmedPayment,
    proof: hasProofGenerated || roomEvents.some((e) => e.type === 'statement_generated'),
    welfare: hasCertificateGenerated || roomEvents.some((e) => e.type === 'certificate_generated'),
    cover: hasCoverChecked,
    lender: hasLenderLink || roomEvents.some((e) => e.type === 'lender_link_created'),
  };

  const completedCount = Object.values(doneMap).filter(Boolean).length;

  const handleAction = (id: string) => {
    if (id === 'deal') onJumpToDeal();
    else if (id === 'record') onJumpToFinanceTab('ledger');
    else if (id === 'payment') onJumpToFinanceTab('payday');
    else if (id === 'proof') onJumpToFinanceTab('history');
    else if (id === 'welfare') onJumpToFinanceTab('certificate');
    else if (id === 'cover') onJumpToFinanceTab('cover');
    else if (id === 'lender') onJumpToFinanceTab('lender');
  };

  const spokenSummary =
    workerLang === 'ta'
      ? `நிதிச் சூழல் சங்கிலியில் 7 படிகளில் ${completedCount} படிகள் முடிந்துள்ளன. ஜுபான் ஒரு ஆதார அடுக்கு மட்டுமே.`
      : workerLang === 'hi'
      ? `वित्तीय श्रृंखला के 7 चरणों में से ${completedCount} चरण पूरे हो चुके हैं। ज़ुबान केवल प्रमाण परत है।`
      : `${completedCount} of 7 steps completed in this room. Zubaan is an evidence layer. Banks, insurers, welfare boards and lenders do the regulated work.`;

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-stone-200 bg-white p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-2xl space-y-1">
            <h2 className="text-xl font-extrabold text-stone-900">
              {C.heading} ({completedCount}/7)
            </h2>
            <p className="text-xs sm:text-sm text-stone-600">{C.subtitle}</p>
          </div>
          <SpeakButton
            text={spokenSummary}
            lang={workerLang}
            variant="primary"
            ariaLabel="Read financial ecosystem progress aloud"
          />
        </div>

        <div className="space-y-2.5">
          {C.steps.map((step) => {
            const done = doneMap[step.id];
            return (
              <div
                key={step.id}
                className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 transition-colors ${
                  done
                    ? 'border-emerald-400 bg-emerald-50/70'
                    : 'border-stone-200 bg-[#FAF8F4]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {done ? (
                    <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0" />
                  ) : (
                    <Circle className="w-6 h-6 text-stone-400 shrink-0" />
                  )}
                  <div>
                    <div className="text-sm font-extrabold text-stone-900">
                      {step.title}
                    </div>
                    <div className="text-xs text-stone-600">{step.desc}</div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleAction(step.id)}
                  className={`min-h-[40px] px-3.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 ${
                    done
                      ? 'bg-emerald-800 text-white hover:bg-emerald-900'
                      : 'bg-white border border-stone-300 text-stone-900 hover:bg-stone-100'
                  }`}
                >
                  <span>{step.action}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>

        <p className="rounded-2xl border-2 border-stone-900 bg-[#FAF8F4] px-4 py-3 text-xs sm:text-sm font-extrabold text-stone-900">
          {C.regulatedLine}
        </p>
      </section>
    </div>
  );
}
