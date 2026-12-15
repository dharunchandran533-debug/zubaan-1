import { AlertTriangle, ArrowRight, Check, Mic, ShieldAlert, Volume2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { localizePromptSpeech } from '../data/i18n';
import { MISSING_QUESTIONS } from '../data/samples';
import { AgreementTerms, LanguageCode, StepId } from '../types';
import {
  checkTextSafetyGuardrail,
  evaluateAgreementGuardrails,
} from '../utils/guardrails';
import { getFirstMissingField } from '../utils/parser';
import { speakText, startSpeechRecognition } from '../utils/speech';
import type { FinanceTabId } from './FinanceHub';
import { SpeakButton } from './SpeakButton';
import { TermsCardGrid } from './TermsCardGrid';
import { VectorSearchPanel } from './VectorSearchPanel';

interface TermsStepProps {
  roomId: string;
  terms: AgreementTerms;
  workerLang: LanguageCode;
  onUpdateTerms: (updated: AgreementTerms) => void;
  onNext: () => void;
  onOpenFinanceTab: (tab: FinanceTabId) => void;
  onNavigateStep: (step: StepId) => void;
  suppressAutoSpeak?: boolean;
}

const QUICK_ANSWERS: Record<string, string[]> = {
  workType: [
    'Masonry / Brick work',
    'Painting',
    'Cooking & Cleaning',
    'Site Helper / Loading',
    'Plumbing',
  ],
  place: [
    'OMR Sholinganallur, Chennai',
    'OMR Taramani, Chennai',
    'Silk Board Naka',
    'Indiranagar',
  ],
  dailyRate: ['400', '500', '600', '800'],
  days: ['5', '10', '15', '30'],
  advance: ['0', '1000', '2000', '3000'],
  payday: [
    'Every Saturday',
    'Every Sunday',
    '1st of every month',
    'Daily',
  ],
  timings: [
    'Flexible 10 AM - 6 PM (6 hrs/day)',
    '9 AM - 5 PM (8 hrs/day)',
    '8 AM - 4 PM',
  ],
};

export function TermsStep({
  roomId,
  terms,
  workerLang,
  onUpdateTerms,
  onNext,
  onOpenFinanceTab,
  onNavigateStep,
  suppressAutoSpeak = false,
}: TermsStepProps) {
  const missingField = getFirstMissingField(terms);
  const guardrailIssues = evaluateAgreementGuardrails(terms);
  const hasBlocker = guardrailIssues.some((issue) => issue.severity === 'block');
  const [editingField, setEditingField] = useState<keyof AgreementTerms | null>(
    null
  );
  const [answerInput, setAnswerInput] = useState('');
  const [safetyAlert, setSafetyAlert] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [speakingQuestion, setSpeakingQuestion] = useState(false);

  const activeField =
    editingField && editingField !== 'totalExpectedPay'
      ? editingField
      : missingField;

  const questionText = activeField
    ? activeField === 'timings'
      ? 'What are the work timings and daily hours?'
      : MISSING_QUESTIONS[workerLang][activeField]
    : null;

  useEffect(() => {
    if (suppressAutoSpeak) {
      setSpeakingQuestion(false);
      return;
    }
    if (missingField && questionText) {
      setSpeakingQuestion(true);
      const cancel = speakText(questionText, workerLang, {
        onEnd: () => setSpeakingQuestion(false),
      });
      return cancel;
    }
  }, [missingField, workerLang, questionText, suppressAutoSpeak]);

  const applyAnswer = (field: keyof AgreementTerms, raw: string) => {
    const val = raw.trim();
    if (!val) return;
    const safety = checkTextSafetyGuardrail(val, workerLang);
    if (!safety.safe) {
      setSafetyAlert(
        safety.reason ||
          'Error: Vulgar, abusive, or harsh language is not allowed.'
      );
      return;
    }
    setSafetyAlert(null);
    const next = { ...terms };

    if (field === 'dailyRate' || field === 'days' || field === 'advance') {
      const digits = val.replace(/[^0-9]/g, '');
      const num = digits ? parseInt(digits, 10) : 0;
      next[field] = num;
    } else if (field !== 'totalExpectedPay') {
      next[field] = val;
    }

    if (next.dailyRate && next.days) {
      next.totalExpectedPay = next.dailyRate * next.days;
    }

    onUpdateTerms(next);
    setAnswerInput('');
    setEditingField(null);
  };

  const handleVoiceAnswer = () => {
    if (!activeField) return;
    setMicError(null);
    setListening(true);
    startSpeechRecognition(workerLang, {
      onFinal: (spoken) => {
        setMicError(null);
        applyAnswer(activeField, spoken);
      },
      onError: (msg) => {
        setMicError(msg);
        setListening(false);
      },
      onEnd: () => setListening(false),
    });
  };

  return (
    <div className="space-y-6">
      {/* Missing or Selected Field Spoken Prompt */}
      {activeField && questionText && (
        <section className="rounded-3xl border-2 border-amber-500 bg-amber-50 p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-amber-900">
                {missingField ? 'Missing detail — spoken question' : 'Edit field'}
              </div>
              <h2 className="text-xl font-extrabold text-stone-900 mt-1">
                {questionText}
              </h2>
            </div>
            <button
              type="button"
              aria-label="Repeat spoken question"
              onClick={() => {
                setSpeakingQuestion(true);
                speakText(questionText, workerLang, {
                  onEnd: () => setSpeakingQuestion(false),
                });
              }}
              className={`min-w-[56px] min-h-[56px] rounded-2xl flex items-center justify-center shrink-0 transition-colors ${
                speakingQuestion
                  ? 'bg-amber-600 text-white'
                  : 'bg-white border border-amber-300 text-amber-900 hover:bg-amber-100'
              }`}
            >
              <Volume2 className="w-6 h-6" />
            </button>
          </div>

          {/* Quick Tap Visual Choices */}
          <div className="flex flex-wrap gap-2">
            {(QUICK_ANSWERS[activeField] || []).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => applyAnswer(activeField, option)}
                className="min-h-[56px] px-4 py-2 rounded-2xl border border-amber-300 bg-white hover:bg-amber-100 text-stone-900 font-bold text-sm transition-colors"
              >
                {activeField === 'dailyRate' || activeField === 'advance'
                  ? `₹${option}`
                  : activeField === 'days'
                  ? `${option} days`
                  : option}
              </button>
            ))}
          </div>

          {/* Voice + Typed Fallback */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              applyAnswer(activeField, answerInput);
            }}
            className="flex flex-col sm:flex-row gap-2.5"
          >
            <button
              type="button"
              onClick={handleVoiceAnswer}
              className={`min-h-[56px] px-5 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 shrink-0 ${
                listening
                  ? 'bg-red-600 text-white'
                  : 'bg-amber-600 hover:bg-amber-700 text-white'
              }`}
            >
              <Mic className="w-5 h-5" />
              <span>{listening ? 'Listening...' : 'Speak Answer'}</span>
            </button>
            <input
              type="text"
              value={answerInput}
              onChange={(e) => {
                setAnswerInput(e.target.value);
                if (safetyAlert) setSafetyAlert(null);
              }}
              aria-invalid={Boolean(safetyAlert)}
              placeholder="Or type answer..."
              className={`flex-1 min-h-[56px] rounded-2xl border bg-white px-4 text-sm font-semibold text-stone-900 focus:outline-2 ${
                safetyAlert
                  ? 'border-red-500 focus:outline-red-600'
                  : 'border-stone-300 focus:outline-amber-600'
              }`}
            />
            <button
              type="submit"
              className="min-h-[56px] px-5 rounded-2xl bg-stone-900 text-white font-bold text-sm flex items-center justify-center gap-2 shrink-0"
            >
              <Check className="w-5 h-5" />
              <span>Save</span>
            </button>
          </form>

          {micError && (
            <div
              role="alert"
              className="rounded-xl border-2 border-red-500 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-950 flex items-start justify-between gap-2"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                <span>{micError}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <SpeakButton text={micError} lang={workerLang} />
                <button
                  type="button"
                  onClick={() => setMicError(null)}
                  className="underline text-red-900"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {safetyAlert && (
            <div
              role="alert"
              className="rounded-xl border-2 border-red-600 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-950 flex items-center justify-between gap-2"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                <span>{safetyAlert}</span>
              </div>
              <SpeakButton text={safetyAlert} lang={workerLang} />
            </div>
          )}
        </section>
      )}

      {/* Structured Terms Card */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-stone-900">
            Agreed Terms
          </h2>
          <SpeakButton
            text={localizePromptSpeech(workerLang, 'terms_intro')}
            lang={workerLang}
            variant="pill"
            ariaLabel="Read instructions aloud"
          />
        </div>

        <TermsCardGrid
          terms={terms}
          voiceLang={workerLang}
          activeHighlight={activeField}
          onSelectField={(field) => {
            if (field !== 'totalExpectedPay') setEditingField(field);
          }}
        />
      </section>

      {guardrailIssues.length > 0 && (
        <section className="space-y-2.5">
          {guardrailIssues.map((issue) => {
            const isBlock = issue.severity === 'block';
            return (
              <div
                key={issue.id}
                className={`rounded-2xl border px-4 py-3 text-xs flex items-start justify-between gap-3 ${
                  isBlock
                    ? 'border-red-300 bg-red-50 text-red-950'
                    : 'border-amber-300 bg-amber-50 text-amber-950'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {isBlock ? (
                    <ShieldAlert className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-0.5">
                    <div className="font-extrabold">{issue.title}</div>
                    <div>{issue.detail}</div>
                  </div>
                </div>
                <SpeakButton
                  text={`${issue.title}. ${issue.detail}`}
                  lang={workerLang}
                />
              </div>
            );
          })}
        </section>
      )}

      <button
        type="button"
        disabled={Boolean(missingField) || hasBlocker}
        onClick={onNext}
        className="w-full min-h-[60px] rounded-2xl bg-stone-900 hover:bg-stone-800 disabled:bg-stone-300 disabled:text-stone-500 text-white text-lg font-extrabold flex items-center justify-center gap-3 transition-colors"
      >
        <span>
          {hasBlocker
            ? 'Fix guardrail alert above first'
            : missingField
            ? 'Answer the question above first'
            : 'Read Terms Aloud to Both'}
        </span>
        <ArrowRight className="w-6 h-6" />
      </button>

      <VectorSearchPanel
        roomId={roomId}
        heading="Vector DB Search (After Deal Terms)"
        subtitle="Look up welfare schemes, drift rules, or past agreements related to these deal terms."
        extraQuickQueries={
          terms.workType || terms.place
            ? [
                {
                  label: `Match "${terms.workType || terms.place}"`,
                  query: `${terms.workType} ${terms.place} ${terms.dailyRate || ''} rupees ${terms.days || ''} days`.trim(),
                },
              ]
            : []
        }
        onOpenFinanceTab={onOpenFinanceTab}
        onNavigateStep={onNavigateStep}
      />
    </div>
  );
}
