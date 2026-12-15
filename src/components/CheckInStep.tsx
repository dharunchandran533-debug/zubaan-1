import {
  AlertTriangle,
  ArrowRight,
  Award,
  CalendarCheck,
  Check,
  FileSpreadsheet,
  IndianRupee,
  Landmark,
  Link2,
  ShieldPlus,
  Volume2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { UI_COPY } from '../data/i18n';
import { LANGUAGES } from '../data/samples';
import { AgreementTerms, CheckInEntry, LanguageCode } from '../types';
import { speakText } from '../utils/speech';
import { AnimatedCheckmark } from './AnimatedCheckmark';
import type { FinanceTabId } from './FinanceHub';
import { SpeakButton } from './SpeakButton';

interface CheckInStepProps {
  workerName: string;
  workerLang: LanguageCode;
  terms: AgreementTerms;
  checkIns: CheckInEntry[];
  onAddCheckIn: (entry: CheckInEntry) => void;
  onGoToDispute: () => void;
  confirmedDaysOverride?: number;
  settledTotal?: number;
  onOpenFinance?: () => void;
  onOpenFinanceTab?: (tab: FinanceTabId) => void;
}

export function CheckInStep({
  workerName,
  workerLang,
  terms,
  checkIns,
  onAddCheckIn,
  onGoToDispute,
  confirmedDaysOverride,
  settledTotal,
  onOpenFinance,
  onOpenFinanceTab,
}: CheckInStepProps) {
  const copy = UI_COPY[workerLang] || UI_COPY.ta;
  const yesWord = LANGUAGES[workerLang].haanWord;
  const noWord = LANGUAGES[workerLang].nahiWord;
  const yesNative = LANGUAGES[workerLang].haanNativeWord;
  const noNative = LANGUAGES[workerLang].nahiNativeWord;
  const yesDisplay =
    yesNative !== yesWord ? `${yesWord} (${yesNative})` : yesWord;
  const noDisplay =
    noNative !== noWord ? `${noWord} (${noNative})` : noWord;
  const checkInWorkDays = checkIns.filter(
    (c) => c.type === 'work' && c.confirmed
  ).length;
  const confirmedDays =
    confirmedDaysOverride !== undefined
      ? Math.max(checkInWorkDays, confirmedDaysOverride)
      : checkInWorkDays;
  const checkInPaid = checkIns
    .filter((c) => c.type === 'payment' && c.confirmed)
    .reduce((sum, c) => sum + (c.amount || 0), 0);
  const totalPaid = settledTotal !== undefined ? settledTotal : checkInPaid;

  const dailyRate = terms.dailyRate ?? 0;
  const earnedSoFar = confirmedDays * dailyRate;
  const weeklyDue = Math.max(0, earnedSoFar - totalPaid);
  const nextDayNum =
    Math.max(checkIns.filter((c) => c.type === 'work').length, confirmedDays) + 1;

  const dailyPrompt = `Did ${workerName} work today?`;
  const dailyPromptSpoken =
    workerLang === 'ta'
      ? `${workerName}, இன்று வேலை நடந்ததா?`
      : dailyPrompt;
  const weeklyPrompt = `Was ₹${weeklyDue.toLocaleString('en-IN')} paid this week?`;
  const weeklyPromptSpoken =
    workerLang === 'ta'
      ? `இந்த வாரம் ${weeklyDue} ரூபாய் கூலி கிடைத்ததா?`
      : `Was ${weeklyDue} rupees paid this week?`;

  const recordDaily = (confirmed: boolean) => {
    onAddCheckIn({
      id: `work-${Date.now()}`,
      type: 'work',
      dateLabel: `Day ${nextDayNum}`,
      prompt: dailyPrompt,
      confirmed,
    });
  };

  const recordWeeklyPayment = (confirmed: boolean) => {
    onAddCheckIn({
      id: `pay-${Date.now()}`,
      type: 'payment',
      dateLabel: `Week Pay`,
      prompt: weeklyPrompt,
      confirmed,
      amount: confirmed ? weeklyDue : 0,
    });
  };

  const summarySpeech =
    workerLang === 'ta'
      ? `${confirmedDays} நாட்கள் வேலை. சம்பாதித்தது ${earnedSoFar} ரூபாய். இதுவரை பெற்றது ${totalPaid} ரூபாய்.`
      : `${confirmedDays} days worked. ${earnedSoFar} rupees earned. ${totalPaid} rupees paid so far.`;

  return (
    <div className="space-y-6">
      {/* Live Summary Numbers */}
      <div className="rounded-3xl border border-stone-200 bg-white p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-stone-500">Work &amp; Pay Summary</span>
          <SpeakButton
            text={summarySpeech}
            lang={workerLang}
            variant="pill"
            label={copy.readSummary}
            ariaLabel="Read work and pay summary aloud"
          />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-3">
            <div className="text-xs font-medium text-stone-500">Days Worked</div>
            <div className="text-2xl font-extrabold text-stone-900 tabular-nums mt-0.5">
              {confirmedDays}
              {terms.days ? ` / ${terms.days}` : ''}
            </div>
          </div>
          <div className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-3">
            <div className="text-xs font-medium text-stone-500">Earned</div>
            <div className="text-2xl font-extrabold text-stone-900 tabular-nums mt-0.5">
              ₹{earnedSoFar.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-3">
            <div className="text-xs font-medium text-stone-500">Paid</div>
            <div className="text-2xl font-extrabold text-emerald-800 tabular-nums mt-0.5">
              ₹{totalPaid.toLocaleString('en-IN')}
            </div>
          </div>
        </div>
      </div>

      {/* Daily Check-In Prompt */}
      <section className="rounded-3xl border border-stone-200 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-900 flex items-center justify-center shrink-0">
              <CalendarCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-bold text-stone-500">
                Daily Check-In · Day {nextDayNum}
              </div>
              <h2 className="text-lg font-extrabold text-stone-900">
                {dailyPrompt}
              </h2>
            </div>
          </div>
          <button
            type="button"
            aria-label="Hear daily prompt"
            onClick={() => speakText(dailyPromptSpoken, workerLang)}
            className="min-w-[56px] min-h-[56px] rounded-2xl bg-stone-100 hover:bg-stone-200 text-stone-800 flex items-center justify-center shrink-0"
          >
            <Volume2 className="w-6 h-6" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => recordDaily(true)}
            className="min-h-[60px] rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-base flex items-center justify-center gap-2"
          >
            <Check className="w-6 h-6 stroke-[3]" />
            <span>{yesDisplay}</span>
          </button>
          <button
            type="button"
            onClick={() => recordDaily(false)}
            className="min-h-[60px] rounded-2xl bg-red-700 hover:bg-red-800 text-white font-extrabold text-base flex items-center justify-center gap-2"
          >
            <X className="w-6 h-6 stroke-[3]" />
            <span>{noDisplay}</span>
          </button>
        </div>
      </section>

      {/* Weekly Payment Prompt */}
      <section className="rounded-3xl border border-stone-200 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-900 flex items-center justify-center shrink-0">
              <IndianRupee className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-bold text-stone-500">
                Weekly Payment Check-In
              </div>
              <h2 className="text-lg font-extrabold text-stone-900">
                {weeklyPrompt}
              </h2>
            </div>
          </div>
          <button
            type="button"
            aria-label="Hear weekly payment prompt"
            onClick={() => speakText(weeklyPromptSpoken, workerLang)}
            className="min-w-[56px] min-h-[56px] rounded-2xl bg-stone-100 hover:bg-stone-200 text-stone-800 flex items-center justify-center shrink-0"
          >
            <Volume2 className="w-6 h-6" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => recordWeeklyPayment(true)}
            className="min-h-[60px] rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-base flex items-center justify-center gap-2"
          >
            <Check className="w-6 h-6 stroke-[3]" />
            <span>{yesDisplay}</span>
          </button>
          <button
            type="button"
            onClick={() => recordWeeklyPayment(false)}
            className="min-h-[60px] rounded-2xl bg-red-700 hover:bg-red-800 text-white font-extrabold text-base flex items-center justify-center gap-2"
          >
            <X className="w-6 h-6 stroke-[3]" />
            <span>{noDisplay}</span>
          </button>
        </div>
      </section>

      {/* Confirmed Days & Payments Timeline */}
      <section className="rounded-3xl border border-stone-200 bg-white p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-extrabold text-stone-900">
            Work &amp; Payment Timeline
          </h3>
          {checkIns.length > 0 && (
            <SpeakButton
              text={checkIns
                .map(
                  (c) =>
                    `${c.dateLabel}: ${c.confirmed ? yesNative : noNative}${
                      c.amount ? `, ${c.amount} rupees` : ''
                    }`
                )
                .join('. ')}
              lang={workerLang}
              variant="pill"
              label="Read Timeline"
              ariaLabel="Read full check-in timeline aloud"
            />
          )}
        </div>
        {checkIns.length === 0 ? (
          <div className="text-sm text-stone-500 py-4 text-center">
            No check-ins recorded yet.
          </div>
        ) : (
          <div className="divide-y divide-stone-100">
            <AnimatePresence initial={false}>
              {checkIns.map((item) => (
                <motion.div
                  key={item.id}
                  layout
                  initial={{ opacity: 0, x: -14 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.22 }}
                  className="py-3 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {item.confirmed ? (
                      <AnimatedCheckmark size={18} tone="emerald" />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-red-100 text-red-800 flex items-center justify-center shrink-0">
                        <X className="w-4 h-4" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-stone-900 truncate">
                        {item.dateLabel} · {item.prompt}
                      </div>
                      <div className="text-xs text-stone-500">
                        {item.type === 'payment' ? 'Payment check' : 'Work day'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div
                      className={`text-sm font-extrabold tabular-nums ${
                        item.confirmed ? 'text-emerald-800' : 'text-red-700'
                      }`}
                    >
                      {item.confirmed
                        ? item.amount
                          ? `${yesWord} · ₹${item.amount.toLocaleString('en-IN')}`
                          : yesWord
                        : noWord}
                    </div>
                    <SpeakButton
                      text={
                        workerLang === 'ta'
                          ? `${item.dateLabel}: ${item.confirmed ? 'சரி' : 'தவறு'}${item.amount ? `, ${item.amount} ரூபாய்` : ''}`
                          : `${item.dateLabel}. ${item.prompt} Answer: ${
                              item.confirmed ? yesNative : noNative
                            }${item.amount ? `, ${item.amount} rupees` : ''}`
                      }
                      lang={workerLang}
                      ariaLabel={`Read ${item.dateLabel} check-in aloud`}
                    />
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </section>

      {/* Integrated FinTech Next Steps (Payday, Loans, Welfare, Insurance) */}
      {(onOpenFinanceTab || onOpenFinance) && (
        <section className="rounded-3xl border border-stone-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-extrabold text-stone-900">
                {workerLang === 'ta'
                  ? 'அடுத்த FinTech படிகள்: சம்பளம், கடன், நல வாரியம் & காப்பீடு'
                  : workerLang === 'hi'
                  ? 'अगले फाइनेंस चरण: पे-डे, ऋण प्रमाण, कल्याण और बीमा'
                  : 'Next in Workflow: Payday, Loans, Welfare & Insurance'}
              </h3>
              <p className="text-xs text-stone-600 mt-0.5">
                {workerLang === 'ta'
                  ? 'பதிவான நாட்கள் மற்றும் சம்பாத்தியத்தை அடுத்தடுத்த நிதி சேவைகளுக்கு நேரடியாகப் பயன்படுத்தவும்.'
                  : workerLang === 'hi'
                  ? 'पक्के कार्य-दिवसों से सीधे पे-डे, ऋण लिंक, कल्याण प्रमाणपत्र और बीमा जांच पर जाएं।'
                  : 'Turn verified work days and earnings directly into payday records, loan proof links, welfare drafts, and cover checks.'}
              </p>
            </div>
            <SpeakButton
              text={
                workerLang === 'ta'
                  ? 'வேலை நாட்கள் பதிவானதும் சம்பள நாள் பணம், கடன் பகிர்வு இணைப்பு, வேலை நாட்கள் சான்றிதழ் மற்றும் காப்பீட்டு தயார்நிலைக்குச் செல்லலாம்.'
                  : 'Next in the workflow: settle payday and bank balance, create a consent-only loan proof link, print a welfare work-days certificate, or check PMSBY and PMJJBY cover.'
              }
              lang={workerLang}
              variant="pill"
              ariaLabel="Read next FinTech workflow steps aloud"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            {[
              {
                tab: 'payday' as FinanceTabId,
                icon: Landmark,
                label:
                  workerLang === 'ta'
                    ? 'சம்பள நாள் & வங்கி'
                    : workerLang === 'hi'
                    ? 'पे-डे और बैंक'
                    : 'Payday & Bank',
              },
              {
                tab: 'lender' as FinanceTabId,
                icon: Link2,
                label:
                  workerLang === 'ta'
                    ? 'கடன் இணைப்பு (Loans)'
                    : workerLang === 'hi'
                    ? 'ऋण लिंक (Loans)'
                    : 'Share Lender (Loans)',
              },
              {
                tab: 'certificate' as FinanceTabId,
                icon: Award,
                label:
                  workerLang === 'ta'
                    ? 'நல சான்றிதழ்'
                    : workerLang === 'hi'
                    ? 'कल्याण प्रमाणपत्र'
                    : 'Welfare Certificate',
              },
              {
                tab: 'cover' as FinanceTabId,
                icon: ShieldPlus,
                label:
                  workerLang === 'ta'
                    ? 'காப்பீடு (PMSBY)'
                    : workerLang === 'hi'
                    ? 'बीमा (PMSBY)'
                    : 'Insurance Cover',
              },
              {
                tab: 'history' as FinanceTabId,
                icon: FileSpreadsheet,
                label:
                  workerLang === 'ta'
                    ? 'PDF சான்று'
                    : workerLang === 'hi'
                    ? 'PDF प्रमाण'
                    : 'Earnings PDF',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.tab}
                  type="button"
                  onClick={() =>
                    onOpenFinanceTab ? onOpenFinanceTab(item.tab) : onOpenFinance?.()
                  }
                  className="min-h-[52px] rounded-2xl border border-stone-200 bg-[#FAF8F4] hover:border-amber-500 hover:bg-amber-50/70 px-3 py-2 text-left flex items-center gap-2 transition-colors"
                >
                  <Icon className="w-4 h-4 text-amber-800 shrink-0" />
                  <span className="text-xs font-extrabold text-stone-900 leading-tight">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Primary Workflow Progression: FinTech Hub & Dispute */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {onOpenFinance && (
          <button
            type="button"
            onClick={onOpenFinance}
            className="w-full min-h-[60px] rounded-2xl bg-stone-900 hover:bg-stone-800 text-white font-extrabold text-sm sm:text-base flex items-center justify-center gap-2.5 transition-colors px-4"
          >
            <span>
              {workerLang === 'ta'
                ? 'அடுத்து: FinTech, சம்பளம் & கடன் மையம்'
                : workerLang === 'hi'
                ? 'अगला कदम: पे-डे, ऋण प्रमाण और बीमा हब'
                : 'Continue to Step 8: Payday, Loans & FinTech'}
            </span>
            <ArrowRight className="w-5 h-5" />
          </button>
        )}
        <button
          type="button"
          onClick={onGoToDispute}
          className="w-full min-h-[60px] rounded-2xl border-2 border-red-600 bg-red-50 hover:bg-red-100 text-red-900 font-extrabold text-sm sm:text-base flex items-center justify-center gap-2.5 transition-colors px-4"
        >
          <AlertTriangle className="w-5 h-5" />
          <span>Payment Problem? Open Dispute Screen</span>
        </button>
      </div>
    </div>
  );
}
