import {
  AlertTriangle,
  ArrowRight,
  Check,
  Mic,
  RotateCcw,
  Volume2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  LANGUAGES,
  VOID_EXPLANATIONS,
  buildReadBackScript,
} from '../data/samples';
import {
  AgreementTerms,
  LanguageCode,
  PartyRole,
  ReadBackState,
} from '../types';
import { speakText, startSpeechRecognition, stopSpeaking } from '../utils/speech';
import { checkDealDrift } from '../utils/backTranslation';
import { AnimatedCheckmark } from './AnimatedCheckmark';
import { SpeakButton } from './SpeakButton';
import { TermsCardGrid } from './TermsCardGrid';

interface ReadBackStepProps {
  workerName: string;
  employerName: string;
  workerLang: LanguageCode;
  employerLang: LanguageCode;
  terms: AgreementTerms;
  readBack: ReadBackState;
  onUpdateReadBack: (next: ReadBackState) => void;
  onBackToTerms: () => void;
  onNext: () => void;
  onDriftCaught?: () => void;
}

const HIGHLIGHT_SEQUENCE: (keyof AgreementTerms)[] = [
  'workType',
  'place',
  'days',
  'dailyRate',
  'totalExpectedPay',
  'advance',
  'payday',
];

export function ReadBackStep({
  workerName,
  employerName,
  workerLang,
  employerLang,
  terms,
  readBack,
  onUpdateReadBack,
  onBackToTerms,
  onNext,
  onDriftCaught,
}: ReadBackStepProps) {
  const [driftTestPerMonth, setDriftTestPerMonth] = useState(false);
  const [activeTurn, setActiveTurn] = useState<PartyRole>(
    readBack.employerConfirmed === true ? 'worker' : 'employer'
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [highlightIdx, setHighlightIdx] = useState<number>(-1);
  const [listeningRole, setListeningRole] = useState<PartyRole | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stopSpeechRef = useRef<(() => void) | null>(null);

  const isVoid =
    readBack.workerConfirmed === false || readBack.employerConfirmed === false;
  const bothConfirmed =
    readBack.workerConfirmed === true && readBack.employerConfirmed === true;

  const activeLang = activeTurn === 'worker' ? workerLang : employerLang;
  const activeName = activeTurn === 'worker' ? workerName : employerName;
  const activeScript = buildReadBackScript(activeLang, terms);

  const clearTimers = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    stopSpeechRef.current?.();
    stopSpeechRef.current = null;
  };

  useEffect(() => {
    return () => {
      clearTimers();
      stopSpeaking();
    };
  }, []);

  const playReadBackFor = (role: PartyRole) => {
    clearTimers();
    setActiveTurn(role);
    const lang = role === 'worker' ? workerLang : employerLang;
    const script = buildReadBackScript(lang, terms);

    setIsPlaying(true);
    setElapsedSec(0);
    setHighlightIdx(0);

    const startTime = Date.now();
    timerRef.current = setInterval(() => {
      const sec = Math.min(19, Math.floor((Date.now() - startTime) / 1000));
      setElapsedSec(sec);
      setHighlightIdx((prev) =>
        prev < HIGHLIGHT_SEQUENCE.length - 1 ? prev + 1 : prev
      );
    }, 1400);

    stopSpeechRef.current = speakText(script, lang, {
      rate: 1.0,
      onEnd: () => {
        if (timerRef.current) clearInterval(timerRef.current);
        setIsPlaying(false);
        setHighlightIdx(-1);
      },
    });
  };

  const handleDecision = (role: PartyRole, agreed: boolean) => {
    clearTimers();
    setIsPlaying(false);
    setHighlightIdx(-1);

    const lang = role === 'worker' ? workerLang : employerLang;

    if (!agreed) {
      const reason = VOID_EXPLANATIONS[lang];
      onUpdateReadBack({
        ...readBack,
        workerConfirmed: role === 'worker' ? false : readBack.workerConfirmed,
        employerConfirmed:
          role === 'employer' ? false : readBack.employerConfirmed,
        voidReason: reason,
      });
      speakText(reason, lang);
      return;
    }

    const updated: ReadBackState = {
      ...readBack,
      workerConfirmed: role === 'worker' ? true : readBack.workerConfirmed,
      employerConfirmed:
        role === 'employer' ? true : readBack.employerConfirmed,
      voidReason: null,
    };
    onUpdateReadBack(updated);

    if (role === 'employer' && updated.workerConfirmed !== true) {
      setTimeout(() => {
        playReadBackFor('worker');
      }, 300);
    }
  };

  const listenForHaanNahi = (role: PartyRole) => {
    const lang = role === 'worker' ? workerLang : employerLang;
    setMicError(null);
    setListeningRole(role);
    startSpeechRecognition(lang, {
      onFinal: (spoken) => {
        setMicError(null);
        const lower = spoken.toLowerCase();
        const isHaan = LANGUAGES[lang].haanAliases.some((a) =>
          lower.includes(a)
        );
        const isNahi = LANGUAGES[lang].nahiAliases.some((a) =>
          lower.includes(a)
        );
        if (isNahi) handleDecision(role, false);
        else if (isHaan) handleDecision(role, true);
        else {
          setMicError(
            `Heard "${spoken}", which didn't match ${LANGUAGES[lang].haanWord} or ${LANGUAGES[lang].nahiWord}. Please speak again or tap a button below.`
          );
        }
      },
      onError: (msg) => {
        setMicError(msg);
        setListeningRole(null);
      },
      onEnd: () => setListeningRole(null),
    });
  };

  const resetVoid = () => {
    onUpdateReadBack({
      workerConfirmed: null,
      employerConfirmed: null,
      voidReason: null,
    });
    setActiveTurn('employer');
  };

  const currentHighlight =
    highlightIdx >= 0 ? HIGHLIGHT_SEQUENCE[highlightIdx] : null;

  return (
    <div className="space-y-6">
      {/* Void State Banner */}
      {isVoid && (
        <section className="rounded-3xl border-2 border-red-600 bg-red-50 p-6 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-14 h-14 rounded-2xl bg-red-600 text-white flex items-center justify-center shrink-0">
                <AlertTriangle className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h2 className="text-2xl font-extrabold text-red-900">
                  Record Marked Void
                </h2>
                <p className="text-base font-semibold text-red-800">
                  {readBack.voidReason}
                </p>
              </div>
            </div>
            <SpeakButton
              text={readBack.voidReason || 'Record marked Void.'}
              lang={activeLang}
              ariaLabel="Hear why record is Void"
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={onBackToTerms}
              className="flex-1 min-h-[56px] rounded-2xl bg-stone-900 text-white font-bold text-sm flex items-center justify-center gap-2"
            >
              <span>Change Terms</span>
            </button>
            <button
              type="button"
              onClick={resetVoid}
              className="flex-1 min-h-[56px] rounded-2xl border border-red-300 bg-white text-red-900 font-bold text-sm flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Listen Again</span>
            </button>
          </div>
        </section>
      )}

      {/* Dual Party Turn Switcher & Audio Player */}
      {!isVoid && (
        <section className="rounded-3xl border border-stone-200 bg-white p-5 space-y-5">
          {/* Two separate confirmation turns: Employer first, then Worker */}
          <div className="grid grid-cols-2 gap-3">
            {(['employer', 'worker'] as PartyRole[]).map((role) => {
              const name = role === 'worker' ? workerName : employerName;
              const lang = role === 'worker' ? workerLang : employerLang;
              const status =
                role === 'worker'
                  ? readBack.workerConfirmed
                  : readBack.employerConfirmed;
              const isCurrent = activeTurn === role;

              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => setActiveTurn(role)}
                  className={`min-h-[64px] rounded-2xl border-2 p-3 text-left transition-all flex items-center justify-between gap-2 ${
                    status === true
                      ? 'border-emerald-600 bg-emerald-50'
                      : isCurrent
                      ? 'border-amber-600 bg-amber-50'
                      : 'border-stone-200 bg-stone-50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-stone-500">
                      {role === 'employer' ? '1st · Employer' : '2nd · Worker'}
                    </div>
                    <div className="text-sm font-extrabold text-stone-900 truncate">
                      {name}
                    </div>
                    <div className="text-xs font-medium text-stone-600">
                      {LANGUAGES[lang].nativeName}
                    </div>
                  </div>
                  {status === true ? (
                    <AnimatedCheckmark size={20} tone="white" />
                  ) : (
                    <Volume2
                      className={`w-5 h-5 shrink-0 ${
                        isCurrent ? 'text-amber-700' : 'text-stone-400'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Active Read-Back Speaker Box (< 20s) */}
          <div className="rounded-2xl bg-stone-900 text-white p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-amber-400">
                  Speaking to {activeName} · {LANGUAGES[activeLang].name}
                </div>
                <div className="text-sm font-medium text-stone-300 mt-0.5">
                  Under 20 seconds read-back
                </div>
              </div>
              <span className="font-mono-tabular text-sm font-bold text-amber-300">
                {isPlaying ? `${elapsedSec}s / 20s` : 'Ready'}
              </span>
            </div>

            <p className="text-base sm:text-lg font-bold leading-relaxed text-white">
              &ldquo;{activeScript}&rdquo;
            </p>

            {/* Progress bar under 20s */}
            <div className="h-2 w-full bg-stone-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-500 transition-all duration-300"
                style={{
                  width: isPlaying
                    ? `${Math.min(100, Math.max(12, (elapsedSec / 18) * 100))}%`
                    : '0%',
                }}
              />
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => playReadBackFor(activeTurn)}
                className="flex-1 min-h-[56px] rounded-2xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-extrabold text-base flex items-center justify-center gap-2.5 transition-colors"
              >
                <Volume2 className="w-6 h-6" />
                <span>
                  {isPlaying
                    ? 'Replay Read-Back'
                    : `Play in ${LANGUAGES[activeLang].nativeName}`}
                </span>
              </button>

              <button
                type="button"
                onClick={() => listenForHaanNahi(activeTurn)}
                className={`min-h-[56px] px-4 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-colors ${
                  listeningRole === activeTurn
                    ? 'bg-red-600 text-white'
                    : 'bg-stone-800 hover:bg-stone-700 text-white'
                }`}
              >
                <Mic className="w-5 h-5" />
                <span>
                  {listeningRole === activeTurn
                    ? activeLang === 'ta'
                      ? 'கேட்கிறது...'
                      : 'Listening...'
                    : activeLang === 'ta'
                    ? `${LANGUAGES[activeLang].haanWord} / ${LANGUAGES[activeLang].nahiWord} சொல்லுங்கள்`
                    : `Speak ${LANGUAGES[activeLang].haanWord}/${LANGUAGES[activeLang].nahiWord}`}
                </span>
              </button>
            </div>
          </div>

          {micError && (
            <div
              role="alert"
              className="rounded-2xl border-2 border-red-500 bg-red-50 px-4 py-3 text-xs sm:text-sm font-bold text-red-950 flex items-start justify-between gap-2"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                <span>{micError}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <SpeakButton text={micError} lang={activeLang} />
                <button
                  type="button"
                  onClick={() => setMicError(null)}
                  className="text-xs underline text-red-900"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {/* Giant Localized Confirmation Touch Buttons */}
          <div className="grid grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => handleDecision(activeTurn, true)}
              className="min-h-[76px] rounded-2xl bg-emerald-700 hover:bg-emerald-800 active:scale-[0.98] text-white font-extrabold text-xl flex flex-col items-center justify-center gap-1 transition-all"
            >
              <div className="flex items-center gap-2">
                <Check className="w-7 h-7 stroke-[3]" />
                <span>{LANGUAGES[activeLang].haanWord}</span>
              </div>
              <span className="text-xs font-semibold text-emerald-100">
                {LANGUAGES[activeLang].haanNativeWord !== LANGUAGES[activeLang].haanWord
                  ? `${LANGUAGES[activeLang].haanNativeWord} · `
                  : ''}
                {activeLang === 'ta' ? 'சம்மதம் (Agree)' : 'Agree'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleDecision(activeTurn, false)}
              className="min-h-[76px] rounded-2xl bg-red-700 hover:bg-red-800 active:scale-[0.98] text-white font-extrabold text-xl flex flex-col items-center justify-center gap-1 transition-all"
            >
              <div className="flex items-center gap-2">
                <X className="w-7 h-7 stroke-[3]" />
                <span>{LANGUAGES[activeLang].nahiWord}</span>
              </div>
              <span className="text-xs font-semibold text-red-100">
                {LANGUAGES[activeLang].nahiNativeWord !== LANGUAGES[activeLang].nahiWord
                  ? `${LANGUAGES[activeLang].nahiNativeWord} · `
                  : ''}
                {activeLang === 'ta' ? 'மறுப்பு (Disagree)' : 'Disagree'}
              </span>
            </button>
          </div>
        </section>
      )}

      {/* Back-Translation Safety Check */}
      {(() => {
        const wScript = buildReadBackScript(workerLang, terms);
        const eScriptRaw = buildReadBackScript(employerLang, terms);
        const eScriptToCheck = driftTestPerMonth
          ? eScriptRaw.replace(/per day|रोज़|நாள் ஒன்றுக்கு|రోజుకు|দিনে/i, 'per month')
          : eScriptRaw;
        const driftFindings = checkDealDrift(wScript, eScriptToCheck);
        return (
          <div
            className={`rounded-2xl border p-3.5 text-xs space-y-2 ${
              driftFindings.length > 0
                ? 'border-red-300 bg-red-50 text-red-900'
                : 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-extrabold">
                {driftFindings.length > 0
                  ? `Back-Translation Check Caught Drift (${driftFindings.length})`
                  : 'Back-Translation Check: Worker & Employer scripts match (rate, days, advance, payday).'}
              </span>
              <button
                type="button"
                onClick={() => {
                  const next = !driftTestPerMonth;
                  setDriftTestPerMonth(next);
                  if (next) onDriftCaught?.();
                }}
                className="underline font-bold"
              >
                {driftTestPerMonth
                  ? 'Reset per-month simulation'
                  : 'Simulate per_day -> per_month drift'}
              </button>
            </div>
            {driftFindings.map((f, idx) => (
              <div key={idx} className="font-semibold">
                • {f.reason}
              </div>
            ))}
          </div>
        );
      })()}

      {/* Terms Card on Screen During Read-Back */}
      <TermsCardGrid
        terms={terms}
        voiceLang={activeLang}
        activeHighlight={currentHighlight}
        compact
      />

      {/* Continue when both said Haan */}
      {bothConfirmed && !isVoid && (
        <button
          type="button"
          onClick={onNext}
          className="w-full min-h-[60px] rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white text-lg font-extrabold flex items-center justify-center gap-3 transition-colors"
        >
          <span>
            {workerLang === 'ta'
              ? `இருவரும் ${LANGUAGES.ta.haanWord} (${LANGUAGES.ta.haanNativeWord}) என்றனர் — குறியீடு சரிபார்`
              : `Both Said ${LANGUAGES[workerLang].haanWord} — Verify Code`}
          </span>
          <ArrowRight className="w-6 h-6" />
        </button>
      )}
    </div>
  );
}
