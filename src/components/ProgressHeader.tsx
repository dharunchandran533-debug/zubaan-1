import {
  Briefcase,
  CheckCircle2,
  FileText,
  Globe,
  Landmark,
  Mic,
  Phone,
  Radio,
  Scale,
  ShieldCheck,
  TrendingUp,
  Volume2,
  Wallet,
} from 'lucide-react';
import { UI_COPY } from '../data/i18n';
import { LanguageCode, StepId } from '../types';

export interface FlowStepMeta {
  id: StepId;
  label: string;
  shortLabel: string;
  icon: typeof Globe;
}

export const MAIN_STEPS: FlowStepMeta[] = [
  { id: 'language', label: 'Language', shortLabel: 'Lang', icon: Globe },
  { id: 'deal', label: 'Speak Deal', shortLabel: 'Speak', icon: Mic },
  { id: 'terms', label: 'Terms', shortLabel: 'Terms', icon: FileText },
  { id: 'readback', label: 'Read-Back', shortLabel: 'Listen', icon: Volume2 },
  { id: 'verify', label: 'Verify', shortLabel: 'Code', icon: ShieldCheck },
  { id: 'seal', label: 'Seal', shortLabel: 'Seal', icon: CheckCircle2 },
  { id: 'checkin', label: 'Check-In', shortLabel: 'Track', icon: Briefcase },
  { id: 'finance', label: 'FinTech & Pay', shortLabel: 'FinTech', icon: Landmark },
  { id: 'dispute', label: 'Dispute', shortLabel: 'Help', icon: Scale },
];

interface ProgressHeaderProps {
  currentStep: StepId;
  workerLang: LanguageCode;
  onNavigate: (step: StepId) => void;
  agreementId: string;
  isVoid: boolean;
  isSealed: boolean;
  autoVoice: boolean;
  onToggleAutoVoice: () => void;
  showTour: boolean;
  onToggleTour: () => void;
  showLiveVoice: boolean;
  onToggleLiveVoice: () => void;
}

export function ProgressHeader({
  currentStep,
  workerLang,
  onNavigate,
  isVoid,
  autoVoice,
  onToggleAutoVoice,
  showTour,
  onToggleTour,
  showLiveVoice,
  onToggleLiveVoice,
}: ProgressHeaderProps) {
  const copy = UI_COPY[workerLang] || UI_COPY.ta;
  const activeIdx = MAIN_STEPS.findIndex((s) => s.id === currentStep);
  const progressPct =
    activeIdx >= 0 ? Math.round(((activeIdx + 1) / MAIN_STEPS.length) * 100) : 100;

  return (
    <header className="sticky top-0 z-30 bg-[#FAF8F4]/95 backdrop-blur-md border-b border-stone-200/80">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Clean single-line wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('language')}
          className="text-xl font-extrabold tracking-tight text-stone-900 whitespace-nowrap shrink-0 min-h-[44px] flex items-center focus-visible:outline-2 focus-visible:outline-amber-600"
        >
          Zubaan
        </button>

        {/* Zone 2: Clean 5-link single-row desktop nav */}
        <nav className="hidden lg:flex items-center gap-7 text-sm font-semibold text-stone-600">
          <button
            type="button"
            onClick={() => onNavigate('language')}
            className={`whitespace-nowrap shrink-0 py-1.5 hover:text-stone-950 transition-colors ${
              currentStep !== 'keypad' &&
              currentStep !== 'helper' &&
              currentStep !== 'finance' &&
              currentStep !== 'lab' &&
              currentStep !== 'impact' &&
              currentStep !== 'statement'
                ? 'text-stone-950 underline decoration-amber-600 decoration-2 underline-offset-8'
                : ''
            }`}
          >
            {copy.agreementFlowNav}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('finance')}
            className={`whitespace-nowrap shrink-0 py-1.5 hover:text-stone-950 transition-colors flex items-center gap-1.5 ${
              currentStep === 'finance'
                ? 'text-stone-950 underline decoration-amber-600 decoration-2 underline-offset-8'
                : ''
            }`}
          >
            <Wallet className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
            <span>{copy.wageLedgerNav}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('impact')}
            className={`whitespace-nowrap shrink-0 py-1.5 hover:text-stone-950 transition-colors flex items-center gap-1.5 ${
              currentStep === 'impact'
                ? 'text-stone-950 underline decoration-amber-600 decoration-2 underline-offset-8'
                : ''
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5 text-stone-500" aria-hidden="true" />
            <span>
              {workerLang === 'ta'
                ? 'வேலை & செலவு'
                : workerLang === 'hi'
                ? 'काम व खर्च'
                : workerLang === 'te'
                ? 'పని & ఖర్చు'
                : workerLang === 'bn'
                ? 'কাজ ও খরচ'
                : 'Live Report'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('helper')}
            className={`whitespace-nowrap shrink-0 py-1.5 hover:text-stone-950 transition-colors ${
              currentStep === 'helper'
                ? 'text-stone-950 underline decoration-amber-600 decoration-2 underline-offset-8'
                : ''
            }`}
          >
            {copy.helperView}
          </button>
        </nav>

        {/* Zone 3: Streamlined Controls + Primary Action */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('finance')}
            className={`lg:hidden min-h-[44px] px-2.5 rounded-xl text-xs font-bold flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
              currentStep === 'finance'
                ? 'bg-amber-600 text-white'
                : 'bg-amber-50 text-amber-950 border border-amber-300'
            }`}
          >
            <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{copy.wageLedgerNav}</span>
          </button>

          <button
            type="button"
            onClick={onToggleLiveVoice}
            aria-pressed={showLiveVoice}
            title="Live Voice AI"
            className={`min-h-[40px] px-2.5 sm:px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              showLiveVoice
                ? 'bg-stone-900 text-amber-300'
                : 'bg-white text-stone-700 border border-stone-200 hover:border-stone-400'
            }`}
          >
            <Radio className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Live AI</span>
          </button>

          <button
            type="button"
            onClick={onToggleTour}
            aria-pressed={showTour}
            className={`min-h-[40px] px-2.5 sm:px-3 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
              showTour
                ? 'bg-amber-100 text-amber-950 border border-amber-400'
                : 'bg-white text-stone-700 border border-stone-200 hover:border-stone-400'
            }`}
          >
            <span className="hidden sm:inline">{copy.voiceTourNav}</span>
            <span className="sm:hidden">Tour</span>
          </button>

          <button
            type="button"
            onClick={onToggleAutoVoice}
            aria-pressed={autoVoice}
            aria-label={autoVoice ? 'Mute automatic voice' : 'Enable automatic voice'}
            className={`min-h-[40px] px-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              autoVoice
                ? 'bg-amber-100 text-amber-950 border border-amber-300'
                : 'bg-white text-stone-500 border border-stone-200'
            }`}
          >
            <Volume2 className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() =>
              onNavigate(currentStep === 'keypad' ? 'language' : 'keypad')
            }
            className={`min-h-[40px] px-3 sm:px-4 rounded-xl text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              currentStep === 'keypad'
                ? 'bg-amber-600 text-white'
                : 'bg-stone-900 text-white hover:bg-stone-800'
            }`}
          >
            <Phone className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">
              {currentStep === 'keypad' ? 'App View' : copy.ivrKeypadNav}
            </span>
            <span className="sm:hidden">
              {currentStep === 'keypad' ? 'App' : 'IVR'}
            </span>
          </button>
        </div>
      </div>

      {/* Compact step progress strip on Agreement + FinTech Flow steps */}
      {currentStep !== 'keypad' &&
        currentStep !== 'helper' &&
        currentStep !== 'lab' &&
        currentStep !== 'impact' &&
        currentStep !== 'statement' && (
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pb-2">
          <div className="h-1 w-full bg-stone-200/80 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                isVoid ? 'bg-red-600' : 'bg-amber-600'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between gap-1 mt-1.5 overflow-x-auto no-scrollbar">
            {MAIN_STEPS.map((step, index) => {
              const Icon = step.icon;
              const isCurrent = step.id === currentStep;
              const isDone = activeIdx > index;
              const localizedLabel =
                copy.navSteps[step.id as keyof typeof copy.navSteps] ||
                step.shortLabel;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => onNavigate(step.id)}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    isCurrent
                      ? 'bg-amber-100 text-amber-950 font-bold'
                      : isDone
                      ? 'text-emerald-800 hover:bg-stone-100'
                      : 'text-stone-500 hover:bg-stone-100 hover:text-stone-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{localizedLabel}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
}
