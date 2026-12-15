import {
  ArrowLeft,
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  Mic,
  Play,
  Scale,
  ShieldCheck,
  Square,
  Volume2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  LANGUAGE_LIST,
  LANGUAGES,
  WALKTHROUGH_SLIDES,
  WALKTHROUGH_UI,
} from '../data/samples';
import { LanguageCode, StepId } from '../types';
import { speakText, stopSpeaking } from '../utils/speech';

interface VoiceNavigatorProps {
  selectedLang: LanguageCode;
  onSelectLang: (lang: LanguageCode) => void;
  onJumpToStep: (step: StepId) => void;
  onClose?: () => void;
}

const SLIDE_ICONS = [Mic, Volume2, ShieldCheck, CalendarCheck, Scale];

export function VoiceNavigator({
  selectedLang,
  onSelectLang,
  onJumpToStep,
  onClose,
}: VoiceNavigatorProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [isAutoTour, setIsAutoTour] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const autoTourRef = useRef(false);
  const cancelSpeechRef = useRef<(() => void) | null>(null);

  const ui = WALKTHROUGH_UI[selectedLang];
  const slide = WALKTHROUGH_SLIDES[activeIdx];
  const SlideIcon = SLIDE_ICONS[activeIdx] || Volume2;

  useEffect(() => {
    autoTourRef.current = isAutoTour;
  }, [isAutoTour]);

  useEffect(() => {
    return () => {
      autoTourRef.current = false;
      cancelSpeechRef.current?.();
      stopSpeaking();
    };
  }, []);

  const speakSlide = (
    idx: number,
    lang: LanguageCode,
    continueAuto: boolean
  ) => {
    cancelSpeechRef.current?.();
    const target = WALKTHROUGH_SLIDES[idx];
    if (!target) return;

    setActiveIdx(idx);
    setIsSpeaking(true);
    cancelSpeechRef.current = speakText(target.spoken[lang], lang, {
      speechKey: lang === 'ta' ? `tour.${target.id}` : undefined,
      onEnd: () => {
        setIsSpeaking(false);
        if (continueAuto && autoTourRef.current) {
          if (idx + 1 < WALKTHROUGH_SLIDES.length) {
            speakSlide(idx + 1, lang, true);
          } else {
            setIsAutoTour(false);
            autoTourRef.current = false;
          }
        }
      },
    });
  };

  const handleLanguagePick = (code: LanguageCode) => {
    onSelectLang(code);
    setIsAutoTour(false);
    autoTourRef.current = false;
    speakSlide(activeIdx, code, false);
  };

  const handleToggleAutoTour = () => {
    if (isAutoTour || isSpeaking) {
      setIsAutoTour(false);
      autoTourRef.current = false;
      cancelSpeechRef.current?.();
      stopSpeaking();
      setIsSpeaking(false);
      return;
    }
    setIsAutoTour(true);
    autoTourRef.current = true;
    speakSlide(activeIdx, selectedLang, true);
  };

  const handleStepChange = (nextIdx: number) => {
    setIsAutoTour(false);
    autoTourRef.current = false;
    speakSlide(nextIdx, selectedLang, false);
  };

  return (
    <section className="rounded-3xl border-2 border-stone-900 bg-white overflow-hidden">
      {/* Top Navigator Bar: Native Language Picker */}
      <div className="bg-stone-900 text-white p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-amber-400">
              Voice Navigator · {LANGUAGES[selectedLang].nativeName}
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-white">
              {ui.heading}
            </h2>
            <p className="text-xs sm:text-sm text-stone-300">{ui.subtitle}</p>
          </div>

          <button
            type="button"
            onClick={handleToggleAutoTour}
            className={`min-h-[56px] px-5 rounded-2xl font-extrabold text-sm flex items-center gap-2 shrink-0 transition-colors ${
              isAutoTour || isSpeaking
                ? 'bg-red-600 hover:bg-red-700 text-white'
                : 'bg-amber-500 hover:bg-amber-400 text-stone-950'
            }`}
          >
            {isAutoTour || isSpeaking ? (
              <>
                <Square className="w-4 h-4 fill-current" />
                <span>{ui.stopTour}</span>
              </>
            ) : (
              <>
                <Play className="w-5 h-5 fill-current" />
                <span>{ui.playAll}</span>
              </>
            )}
          </button>
        </div>

        {/* Native Language Buttons inside Navigator */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {LANGUAGE_LIST.map((lang) => {
            const active = selectedLang === lang.code;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => handleLanguagePick(lang.code)}
                className={`min-h-[52px] rounded-xl px-3 py-2 font-bold text-sm flex items-center justify-center gap-1.5 transition-colors ${
                  active
                    ? 'bg-amber-500 text-stone-950'
                    : 'bg-stone-800 hover:bg-stone-700 text-white'
                }`}
              >
                <Volume2 className="w-4 h-4 shrink-0" />
                <span>{lang.nativeName}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Feature Step Dots / Jump Buttons */}
      <div className="px-4 sm:px-5 pt-4 flex items-center gap-2 overflow-x-auto no-scrollbar">
        {WALKTHROUGH_SLIDES.map((s, idx) => {
          const Icon = SLIDE_ICONS[idx];
          const isCurrent = idx === activeIdx;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => handleStepChange(idx)}
              className={`min-h-[48px] px-3.5 rounded-xl border text-xs font-extrabold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
                isCurrent
                  ? 'border-amber-600 bg-amber-50 text-amber-950'
                  : 'border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{idx + 1}</span>
            </button>
          );
        })}
      </div>

      {/* Active Feature Walkthrough Card */}
      <div className="p-4 sm:p-5 space-y-4">
        <div className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-4 sm:p-5 flex flex-col sm:flex-row items-start gap-4">
          <div className="w-16 h-16 rounded-2xl bg-amber-600 text-white flex items-center justify-center shrink-0">
            <SlideIcon className="w-8 h-8" aria-hidden="true" />
          </div>
          <div className="flex-1 space-y-1.5">
            <h3 className="text-xl font-extrabold text-stone-900">
              {slide.title[selectedLang]}
            </h3>
            <p className="text-sm sm:text-base font-medium text-stone-700 leading-relaxed">
              {slide.summary[selectedLang]}
            </p>
          </div>
          <button
            type="button"
            aria-label="Replay this feature explanation"
            onClick={() => speakSlide(activeIdx, selectedLang, false)}
            className={`min-w-[56px] min-h-[56px] rounded-2xl flex items-center justify-center shrink-0 transition-colors ${
              isSpeaking
                ? 'bg-stone-900 text-amber-400'
                : 'bg-amber-100 hover:bg-amber-200 text-amber-950'
            }`}
          >
            <Volume2 className="w-6 h-6" />
          </button>
        </div>

        {/* Navigation Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={activeIdx === 0}
              onClick={() => handleStepChange(Math.max(0, activeIdx - 1))}
              className="min-h-[56px] px-4 rounded-2xl border border-stone-300 bg-white hover:bg-stone-50 disabled:opacity-40 text-stone-900 font-bold text-sm flex items-center gap-2"
            >
              <ArrowLeft className="w-5 h-5" />
              <span>{ui.prev}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                handleStepChange(
                  activeIdx + 1 < WALKTHROUGH_SLIDES.length ? activeIdx + 1 : 0
                )
              }
              className="min-h-[56px] px-4 rounded-2xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-sm flex items-center gap-2"
            >
              <span>{ui.next}</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                onJumpToStep(slide.targetStep);
                onClose?.();
              }}
              className="min-h-[56px] px-4 rounded-2xl border border-amber-400 bg-amber-50 hover:bg-amber-100 text-amber-950 font-extrabold text-sm flex items-center gap-2"
            >
              <span>{ui.openFeature}</span>
            </button>

            {onClose && (
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  onClose();
                }}
                className="min-h-[56px] px-4 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-sm flex items-center gap-2"
              >
                <CheckCircle2 className="w-5 h-5" />
                <span>{ui.beginApp}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
