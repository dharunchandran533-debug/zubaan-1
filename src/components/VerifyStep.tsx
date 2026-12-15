import {
  AlertOctagon,
  ArrowRight,
  CheckCircle2,
  Mic,
  RefreshCw,
  ShieldAlert,
  Volume2,
} from 'lucide-react';
import { useState } from 'react';
import { localizePromptSpeech } from '../data/i18n';
import { LanguageCode, PartyRole, VerificationState } from '../types';
import { speakText, startSpeechRecognition } from '../utils/speech';
import { AnimatedCheckmark } from './AnimatedCheckmark';
import { SpeakButton } from './SpeakButton';

interface VerifyStepProps {
  workerName: string;
  employerName: string;
  workerLang: LanguageCode;
  employerLang: LanguageCode;
  verification: VerificationState;
  onUpdateVerification: (next: VerificationState) => void;
  onNext: () => void;
}

export function VerifyStep({
  workerName,
  employerName,
  workerLang,
  employerLang,
  verification,
  onUpdateVerification,
  onNext,
}: VerifyStepProps) {
  const [workerInput, setWorkerInput] = useState('');
  const [employerInput, setEmployerInput] = useState('');
  const [listening, setListening] = useState<PartyRole | null>(null);
  const [mismatchMessage, setMismatchMessage] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);

  const normalizeDigits = (val: string) => val.replace(/\D/g, '').slice(0, 4);

  const confirmCode = (role: PartyRole, digitsRaw: string) => {
    const digits = normalizeDigits(digitsRaw);
    setMismatchMessage(null);

    if (digits !== verification.code) {
      setMismatchMessage(
        `Digits "${digits || '—'}" do not match ${verification.code}. Please try again.`
      );
      return;
    }

    if (verification.differentVoiceDemo) {
      onUpdateVerification({
        ...verification,
        voiceMismatchBlocked: true,
      });
      speakText(
        'Voice does not match the earlier recording. Sealing is blocked.',
        role === 'worker' ? workerLang : employerLang
      );
      return;
    }

    onUpdateVerification({
      ...verification,
      workerCodeMatched:
        role === 'worker' ? true : verification.workerCodeMatched,
      employerCodeMatched:
        role === 'employer' ? true : verification.employerCodeMatched,
      voiceMismatchBlocked: false,
    });
  };

  const listenDigits = (role: PartyRole) => {
    const lang = role === 'worker' ? workerLang : employerLang;
    setMicError(null);
    setListening(role);
    startSpeechRecognition(lang, {
      onFinal: (spoken) => {
        setMicError(null);
        const digits = normalizeDigits(spoken);
        if (role === 'worker') setWorkerInput(digits);
        else setEmployerInput(digits);
        confirmCode(role, digits);
      },
      onError: (msg) => {
        setMicError(msg);
        setListening(null);
      },
      onEnd: () => setListening(null),
    });
  };

  const handleRetry = () => {
    onUpdateVerification({
      ...verification,
      differentVoiceDemo: false,
      voiceMismatchBlocked: false,
    });
    setMismatchMessage(null);
  };

  const regenerateCode = () => {
    const nextCode = String(Math.floor(1000 + Math.random() * 9000));
    onUpdateVerification({
      code: nextCode,
      workerCodeMatched: false,
      employerCodeMatched: false,
      differentVoiceDemo: verification.differentVoiceDemo,
      voiceMismatchBlocked: false,
    });
    setWorkerInput('');
    setEmployerInput('');
    setMismatchMessage(null);
  };

  const bothVerified =
    verification.workerCodeMatched &&
    verification.employerCodeMatched &&
    !verification.voiceMismatchBlocked;

  return (
    <div className="space-y-6">
      {/* 4-Digit Random Code Display */}
      <section className="rounded-3xl border border-stone-200 bg-white p-6 text-center space-y-3">
        <div className="text-xs font-bold text-stone-500">
          Speak this 4-digit code aloud · Voice matching is simulated in this prototype
        </div>
        <div className="flex items-center justify-center gap-4">
          <div className="font-mono-tabular text-5xl sm:text-6xl font-extrabold tracking-[0.2em] text-stone-900">
            {verification.code}
          </div>
          <button
            type="button"
            aria-label="Hear 4-digit code"
            onClick={() =>
              speakText(verification.code.split('').join(' '), workerLang, {
                speechKey: workerLang === 'ta' ? 'verify.digits' : undefined,
                speechParams: { code: verification.code },
              })
            }
            className="min-w-[56px] min-h-[56px] rounded-2xl bg-amber-100 hover:bg-amber-200 text-amber-900 flex items-center justify-center"
          >
            <Volume2 className="w-6 h-6" />
          </button>
        </div>
        <div>
          <button
            type="button"
            onClick={regenerateCode}
            className="min-h-[44px] px-3 text-xs font-bold text-stone-600 hover:text-stone-900 inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>New random code</span>
          </button>
        </div>
      </section>

      {/* Demo Switch: Different voice tries to confirm */}
      <section className="rounded-3xl border border-stone-300 bg-stone-100 p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <ShieldAlert className="w-6 h-6 text-amber-700 shrink-0" />
          <div className="min-w-0">
            <div className="text-sm font-extrabold text-stone-900">
              Different voice tries to confirm
            </div>
            <div className="text-xs text-stone-600">
              Demo toggle · Voice matching is simulated in this prototype
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <SpeakButton
            text={localizePromptSpeech(workerLang, 'verify_switch')}
            lang={workerLang}
            ariaLabel="Read demo switch aloud"
          />
          <button
            type="button"
            role="switch"
            aria-checked={verification.differentVoiceDemo}
            onClick={() =>
              onUpdateVerification({
                ...verification,
                differentVoiceDemo: !verification.differentVoiceDemo,
                voiceMismatchBlocked: false,
              })
            }
            className={`min-w-[68px] min-h-[44px] rounded-full p-1 transition-colors flex items-center ${
              verification.differentVoiceDemo
                ? 'bg-red-600 justify-end'
                : 'bg-stone-300 justify-start'
            }`}
          >
            <span className="w-8 h-8 rounded-full bg-white shadow-sm block" />
          </button>
        </div>
      </section>

      {/* Red Voice Mismatch Block Warning */}
      {verification.voiceMismatchBlocked && (
        <section className="rounded-3xl border-2 border-red-600 bg-red-50 p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertOctagon className="w-8 h-8 text-red-700 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-lg font-extrabold text-red-900">
                  Voice does not match the earlier recording
                </h3>
                <p className="text-sm font-medium text-red-800 mt-1">
                  Sealing is blocked because the simulated voice check detected a different speaker.
                </p>
              </div>
            </div>
            <SpeakButton
              text={localizePromptSpeech(workerLang, 'verify_blocked')}
              lang={workerLang}
              ariaLabel="Hear voice mismatch warning"
            />
          </div>
          <button
            type="button"
            onClick={handleRetry}
            className="w-full min-h-[56px] rounded-2xl bg-red-700 hover:bg-red-800 text-white font-extrabold text-base flex items-center justify-center gap-2"
          >
            <RefreshCw className="w-5 h-5" />
            <span>Retry with Original Speaker</span>
          </button>
        </section>
      )}

      {micError && (
        <div
          role="alert"
          className="rounded-2xl border-2 border-red-500 bg-red-50 px-4 py-3 text-xs sm:text-sm font-bold text-red-950 flex items-start justify-between gap-2"
        >
          <div className="flex items-start gap-2">
            <AlertOctagon className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
            <div>
              <div className="font-extrabold text-red-900">Microphone Error</div>
              <div>{micError}</div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <SpeakButton text={micError} lang={workerLang} />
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

      {mismatchMessage && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-950 flex items-center justify-between gap-2">
          <span>{mismatchMessage}</span>
          <SpeakButton text={mismatchMessage} lang={workerLang} />
        </div>
      )}

      {/* Dual Party Code Confirmation */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {(
          [
            {
              role: 'employer' as PartyRole,
              name: employerName,
              matched: verification.employerCodeMatched,
              input: employerInput,
              setInput: setEmployerInput,
            },
            {
              role: 'worker' as PartyRole,
              name: workerName,
              matched: verification.workerCodeMatched,
              input: workerInput,
              setInput: setWorkerInput,
            },
          ] as const
        ).map((party) => {
          const isCurrentTurn =
            (party.role === 'employer' && !verification.employerCodeMatched) ||
            (party.role === 'worker' &&
              verification.employerCodeMatched &&
              !verification.workerCodeMatched);
          return (
          <section
            key={party.role}
            className={`rounded-3xl border-2 p-5 space-y-4 ${
              party.matched
                ? 'border-emerald-600 bg-emerald-50/70'
                : isCurrentTurn
                ? 'border-amber-600 bg-amber-50/30'
                : 'border-stone-200 bg-white'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold text-stone-500">
                  {party.role === 'employer'
                    ? 'Step 1 · Employer First'
                    : 'Step 2 · Then Worker'}
                </div>
                <h3 className="text-lg font-extrabold text-stone-900">
                  {party.name}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                {party.matched && (
                  <span className="text-xs font-extrabold text-emerald-800 flex items-center gap-1.5">
                    <AnimatedCheckmark size={14} tone="emerald" />
                    Matched
                  </span>
                )}
                <SpeakButton
                  text={
                    (party.role === 'worker' ? workerLang : employerLang) === 'ta'
                      ? `${party.name}, தயவுசெய்து ${verification.code.split('').join(' ')} என்ற எண்ணைச் சொல்லவும்.`
                      : `${party.name}, please speak the code ${verification.code.split('').join(' ')}`
                  }
                  lang={party.role === 'worker' ? workerLang : employerLang}
                  speechKey={
                    (party.role === 'worker' ? workerLang : employerLang) === 'ta'
                      ? 'verify.party_prompt'
                      : undefined
                  }
                  speechParams={{
                    name: party.name,
                    code: verification.code,
                  }}
                  ariaLabel={`Speak code prompt for ${party.name}`}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => listenDigits(party.role)}
              className={`w-full min-h-[56px] rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-colors ${
                listening === party.role
                  ? 'bg-red-600 text-white'
                  : 'bg-amber-600 hover:bg-amber-700 text-white'
              }`}
            >
              <Mic className="w-5 h-5" />
              <span>
                {listening === party.role
                  ? 'Listening for 4 digits...'
                  : `Speak Code (${verification.code})`}
              </span>
            </button>

            <div className="flex gap-2">
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={party.input}
                onChange={(e) => party.setInput(normalizeDigits(e.target.value))}
                placeholder="Type 4 digits"
                className="flex-1 min-h-[56px] rounded-2xl border border-stone-300 bg-white px-4 text-center font-mono-tabular text-xl font-bold tracking-widest text-stone-900"
              />
              <button
                type="button"
                onClick={() => confirmCode(party.role, party.input)}
                className="min-h-[56px] px-4 rounded-2xl bg-stone-900 text-white font-bold text-sm"
              >
                Check
              </button>
            </div>

            {!party.matched && (
              <button
                type="button"
                onClick={() => {
                  party.setInput(verification.code);
                  confirmCode(party.role, verification.code);
                }}
                className="w-full min-h-[48px] rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-xs font-bold text-stone-700"
              >
                Simulate {party.name} speaking {verification.code}
              </button>
            )}
          </section>
          );
        })}
      </div>

      <button
        type="button"
        disabled={!bothVerified}
        onClick={onNext}
        className="w-full min-h-[60px] rounded-2xl bg-stone-900 hover:bg-stone-800 disabled:bg-stone-300 disabled:text-stone-500 text-white text-lg font-extrabold flex items-center justify-center gap-3 transition-colors"
      >
        <span>Seal Agreement Record</span>
        <ArrowRight className="w-6 h-6" />
      </button>
    </div>
  );
}
