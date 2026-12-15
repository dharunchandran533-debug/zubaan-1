import {
  AlertTriangle,
  ArrowUpRight,
  Mic,
  MicOff,
  PhoneOff,
  Radio,
  Send,
  Volume2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { LANGUAGES } from '../data/samples';
import { AgreementTerms, LanguageCode, StepId } from '../types';
import { PcmAudioPlayer, float32ToPcm16Base64 } from '../utils/audioPcm';
import {
  RoleMismatchResult,
  checkSpeakerRoleMismatch,
  checkTextSafetyGuardrail,
} from '../utils/guardrails';
import {
  describeMicError,
  registerExternalVoiceStopper,
  stopSpeaking,
} from '../utils/speech';
import { ActiveUserRole } from './PreLaunchLanguageGate';

export interface LiveDealUpdate extends Partial<AgreementTerms> {
  spokenSummary?: string;
  openTermsScreen?: boolean;
}

interface LiveMessageItem {
  id: string;
  role: 'user' | 'assistant' | 'action' | 'error';
  text: string;
}

interface GeminiLivePanelProps {
  selectedLang: LanguageCode;
  activeRole?: ActiveUserRole;
  workerName?: string;
  employerName?: string;
  onSwitchRole?: (role: 'worker' | 'employer') => void;
  onNavigateToScreen: (screen: StepId) => void;
  onChangeLanguage: (lang: LanguageCode) => void;
  onUseSampleDeal: () => void;
  onUpdateDealTerms: (patch: LiveDealUpdate) => void;
  onConnectionChange?: (connected: boolean) => void;
  compact?: boolean;
  onClose?: () => void;
}

const SCREEN_LABELS: Record<StepId, string> = {
  language: 'Choose Languages',
  deal: 'Speak Deal',
  terms: 'Terms & Conditions',
  readback: 'Read-Back & Haan',
  verify: 'Code Verification',
  seal: 'Sealed Evidence Card',
  checkin: 'Daily & Weekly Check-In',
  dispute: 'Dispute & Settlement',
  finance: 'Digital Wage Ledger & Dashboard',
  helper: 'Helper Case Desk',
  keypad: 'Feature-Phone IVR Mode',
  lab: 'Back-Translation Drift Lab',
  impact: 'Live Work & Cost Report',
  statement: 'Read-Only Earnings Statement',
};

const QUICK_COMMANDS = [
  'I want to open speak option',
  'Open terms and conditions',
  'Open dispute screen',
  'Explain Zubaan features',
];

export function GeminiLivePanel({
  selectedLang,
  activeRole = 'both',
  workerName = 'Worker',
  employerName = 'Employer',
  onSwitchRole,
  onNavigateToScreen,
  onChangeLanguage,
  onUseSampleDeal,
  onUpdateDealTerms,
  onConnectionChange,
  compact = false,
  onClose,
}: GeminiLivePanelProps) {
  const [status, setStatus] = useState<
    'idle' | 'connecting' | 'connected' | 'error'
  >('idle');
  const [micActive, setMicActive] = useState(false);
  const [typedInput, setTypedInput] = useState('');
  const [messages, setMessages] = useState<LiveMessageItem[]>([]);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [roleWarning, setRoleWarning] = useState<RoleMismatchResult | null>(null);
  const [keyConfigured, setKeyConfigured] = useState<boolean | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const playerRef = useRef<PcmAudioPlayer | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const micActiveRef = useRef(false);
  const activeRoleRef = useRef<ActiveUserRole>(activeRole);
  activeRoleRef.current = activeRole;

  // Keep latest callbacks in refs to avoid stale closures inside ws.onmessage
  const callbacksRef = useRef({
    onNavigateToScreen,
    onChangeLanguage,
    onUseSampleDeal,
    onUpdateDealTerms,
    onConnectionChange,
  });
  callbacksRef.current = {
    onNavigateToScreen,
    onChangeLanguage,
    onUseSampleDeal,
    onUpdateDealTerms,
    onConnectionChange,
  };

  useEffect(() => {
    micActiveRef.current = micActive;
  }, [micActive]);

  useEffect(() => {
    callbacksRef.current.onConnectionChange?.(status === 'connected');
  }, [status]);

  useEffect(() => {
    registerExternalVoiceStopper(() => {
      playerRef.current?.interrupt();
    });
    return () => {
      registerExternalVoiceStopper(null);
    };
  }, []);

  const stopMic = () => {
    micActiveRef.current = false;
    setMicActive(false);
    try {
      processorRef.current?.disconnect();
    } catch {
      // ignore
    }
    processorRef.current = null;
    if (inputCtxRef.current && inputCtxRef.current.state !== 'closed') {
      inputCtxRef.current.close().catch(() => {});
    }
    inputCtxRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const disconnectLive = () => {
    stopMic();
    playerRef.current?.close();
    playerRef.current = null;
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
    setStatus('idle');
    callbacksRef.current.onConnectionChange?.(false);
  };

  useEffect(() => {
    let active = true;
    fetch('/api/live/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { configured?: boolean } | null) => {
        if (active && data && typeof data.configured === 'boolean') {
          setKeyConfigured(data.configured);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
      disconnectLive();
    };
  }, []);

  const appendMessage = (role: LiveMessageItem['role'], text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setMessages((prev) => {
      const last = prev[prev.length - 1];
      if (
        last &&
        last.role === role &&
        (role === 'user' || role === 'assistant')
      ) {
        return [
          ...prev.slice(0, -1),
          { ...last, text: `${last.text} ${clean}`.trim() },
        ];
      }
      return [
        ...prev.slice(-14),
        { id: `${Date.now()}-${Math.random()}`, role, text: clean },
      ];
    });
  };

  const connectSocket = (): Promise<WebSocket> => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      return Promise.resolve(wsRef.current);
    }

    disconnectLive();
    setErrorText(null);
    setStatus('connecting');

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/api/live?lang=${selectedLang}`;
    const ws = new WebSocket(url);
    wsRef.current = ws;

    if (!playerRef.current) {
      playerRef.current = new PcmAudioPlayer();
    }

    return new Promise((resolve, reject) => {
      let settled = false;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as {
            connected?: boolean;
            audio?: string;
            inputTranscript?: string;
            outputTranscript?: string;
            interrupted?: boolean;
            error?: string;
            closed?: boolean;
            toolCall?: {
              name: string;
              args: Record<string, unknown>;
            };
          };

          if (msg.connected) {
            setStatus('connected');
            if (!settled) {
              settled = true;
              resolve(ws);
            }
          }

          if (msg.error) {
            setErrorText(msg.error);
            setStatus('error');
            appendMessage('error', msg.error);
            if (!settled) {
              settled = true;
              reject(new Error(msg.error));
            }
          }

          if (msg.audio) {
            stopSpeaking();
            playerRef.current?.enqueue(msg.audio);
          }

          if (msg.interrupted) {
            playerRef.current?.interrupt();
          }

          if (msg.inputTranscript) {
            const safety = checkTextSafetyGuardrail(
              msg.inputTranscript,
              selectedLang
            );
            if (!safety.safe) {
              const warning =
                safety.reason ||
                'Safety guardrail: offensive or threatening speech flagged.';
              setErrorText(warning);
              appendMessage('error', warning);
            } else {
              const currentRole = activeRoleRef.current;
              if (currentRole === 'worker' || currentRole === 'employer') {
                const roleCheck = checkSpeakerRoleMismatch(
                  msg.inputTranscript,
                  currentRole
                );
                if (roleCheck.mismatch) {
                  setRoleWarning(roleCheck);
                  appendMessage(
                    'error',
                    `Check the role: ${roleCheck.detail || roleCheck.title}`
                  );
                }
              }
              appendMessage('user', msg.inputTranscript);
            }
          }

          if (msg.outputTranscript) {
            appendMessage('assistant', msg.outputTranscript);
          }

          if (msg.toolCall) {
            const { name, args } = msg.toolCall;
            if (name === 'navigateToScreen' && typeof args.screen === 'string') {
              const target = args.screen as StepId;
              callbacksRef.current.onNavigateToScreen(target);
              appendMessage(
                'action',
                `Opened: ${SCREEN_LABELS[target] || target}`
              );
            } else if (
              name === 'setUserLanguage' &&
              typeof args.language === 'string'
            ) {
              const lang = args.language as LanguageCode;
              callbacksRef.current.onChangeLanguage(lang);
              appendMessage(
                'action',
                `Language switched to ${LANGUAGES[lang]?.name || lang}`
              );
            } else if (name === 'useSampleDeal') {
              callbacksRef.current.onUseSampleDeal();
              appendMessage('action', 'Loaded Hindi Sample Deal');
            } else if (name === 'updateDealTerms') {
              const patch: LiveDealUpdate = {};
              if (typeof args.workType === 'string' && args.workType.trim()) {
                patch.workType = args.workType.trim();
              }
              if (typeof args.place === 'string' && args.place.trim()) {
                patch.place = args.place.trim();
              }
              if (typeof args.dailyRate === 'number' && !Number.isNaN(args.dailyRate)) {
                patch.dailyRate = args.dailyRate;
              }
              if (typeof args.days === 'number' && !Number.isNaN(args.days)) {
                patch.days = args.days;
              }
              if (typeof args.advance === 'number' && !Number.isNaN(args.advance)) {
                patch.advance = args.advance;
              }
              if (typeof args.payday === 'string' && args.payday.trim()) {
                patch.payday = args.payday.trim();
              }
              if (typeof args.timings === 'string' && args.timings.trim()) {
                patch.timings = args.timings.trim();
              }
              if (typeof args.spokenSummary === 'string' && args.spokenSummary.trim()) {
                patch.spokenSummary = args.spokenSummary.trim();
              }
              if (typeof args.openTermsScreen === 'boolean') {
                patch.openTermsScreen = args.openTermsScreen;
              }

              callbacksRef.current.onUpdateDealTerms(patch);

              const summaryBits: string[] = [];
              if (patch.days) summaryBits.push(`${patch.days} days`);
              if (patch.dailyRate) summaryBits.push(`₹${patch.dailyRate}/day`);
              if (patch.place) summaryBits.push(patch.place);
              if (patch.timings) summaryBits.push(patch.timings);
              appendMessage(
                'action',
                `Updated dashboard${
                  summaryBits.length ? `: ${summaryBits.join(' · ')}` : ''
                }`
              );
            }
          }

          if (msg.closed) {
            setStatus('idle');
            stopMic();
          }
        } catch {
          // ignore malformed frame
        }
      };

      ws.onerror = () => {
        const errMsg = 'Could not reach the Live voice server.';
        setErrorText(errMsg);
        setStatus('error');
        if (!settled) {
          settled = true;
          reject(new Error(errMsg));
        }
      };

      ws.onclose = () => {
        stopMic();
        setStatus((prev) => (prev === 'error' ? 'error' : 'idle'));
      };
    });
  };

  const startLiveMic = async () => {
    stopSpeaking();
    setErrorText(null);
    if (window.isSecureContext === false) {
      setErrorText(
        'Microphone requires a secure HTTPS connection. Open this app over HTTPS or use the typed box below.'
      );
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorText(
        'Microphone capture is not supported in this browser tab. Use Chrome or Edge, or type your message below.'
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const ws = await connectSocket();

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      inputCtxRef.current = inputCtx;
      const source = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      source.connect(processor);
      processor.connect(inputCtx.destination);

      micActiveRef.current = true;
      setMicActive(true);

      processor.onaudioprocess = (e) => {
        if (!micActiveRef.current) return;
        if (ws.readyState !== WebSocket.OPEN) return;
        const base64 = float32ToPcm16Base64(e.inputBuffer.getChannelData(0));
        ws.send(JSON.stringify({ audio: base64 }));
      };
    } catch (err) {
      const errName =
        err && typeof err === 'object' && 'name' in err
          ? String((err as { name?: unknown }).name)
          : '';
      const isMicErr =
        /NotAllowedError|NotFoundError|NotReadableError|OverconstrainedError|AbortError|SecurityError/i.test(
          errName
        );
      const msg = isMicErr
        ? describeMicError(err)
        : err instanceof Error
        ? err.message
        : describeMicError(err);
      setErrorText(msg);
      stopMic();
    }
  };

  const sendTextToLive = async (textToSend: string) => {
    const clean = textToSend.trim();
    if (!clean) return;
    const safety = checkTextSafetyGuardrail(clean, selectedLang);
    if (!safety.safe) {
      const warning =
        safety.reason ||
        'Error: Vulgar, abusive, or harsh language is not allowed.';
      setErrorText(warning);
      setRoleWarning(null);
      appendMessage('error', warning);
      return;
    }
    if (activeRole === 'worker' || activeRole === 'employer') {
      const roleCheck = checkSpeakerRoleMismatch(clean, activeRole);
      if (roleCheck.mismatch) {
        setRoleWarning(roleCheck);
        setErrorText(null);
        appendMessage(
          'error',
          `Check the role: ${roleCheck.detail || roleCheck.title}`
        );
        return;
      }
    }
    setRoleWarning(null);
    stopSpeaking();
    setErrorText(null);
    appendMessage('user', clean);
    setTypedInput('');

    try {
      const ws = await connectSocket();
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ text: clean }));
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to send message.';
      setErrorText(msg);
    }
  };

  return (
    <section className="rounded-3xl border-2 border-stone-900 bg-white overflow-hidden">
      {/* Header */}
      <div className="bg-stone-900 text-white p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-amber-500 text-stone-950 flex items-center justify-center shrink-0">
            <Radio className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-extrabold">
              Live Voice Conversation · {LANGUAGES[selectedLang].nativeName}
            </div>
            <div className="text-[11px] text-stone-300">
              Gemini Live API prototype (Wispr Flow API ready)
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {micActive ? (
            <button
              type="button"
              onClick={stopMic}
              className="min-h-[48px] px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs flex items-center gap-2"
            >
              <MicOff className="w-4 h-4" />
              <span>Mute Mic</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={startLiveMic}
              disabled={status === 'connecting'}
              className="min-h-[48px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-extrabold text-xs flex items-center gap-2"
            >
              <Mic className="w-4 h-4" />
              <span>
                {status === 'connecting' ? 'Connecting...' : 'Talk Live'}
              </span>
            </button>
          )}

          {status === 'connected' && (
            <button
              type="button"
              aria-label="End live session"
              onClick={disconnectLive}
              className="min-h-[48px] min-w-[48px] rounded-xl bg-stone-800 hover:bg-stone-700 text-white flex items-center justify-center"
            >
              <PhoneOff className="w-4 h-4" />
            </button>
          )}

          {onClose && (
            <button
              type="button"
              aria-label="Hide Live Voice panel"
              onClick={() => {
                disconnectLive();
                onClose();
              }}
              className="min-h-[48px] min-w-[48px] rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="p-4 space-y-3">
        {/* One-tap Voice Command Examples */}
        <div className="flex flex-wrap gap-2">
          {QUICK_COMMANDS.map((cmd) => (
            <button
              key={cmd}
              type="button"
              onClick={() => sendTextToLive(cmd)}
              className="min-h-[44px] px-3 py-1.5 rounded-xl border border-stone-200 bg-[#FAF8F4] hover:border-amber-500 hover:bg-amber-50 text-xs font-bold text-stone-800 flex items-center gap-1.5 transition-colors"
            >
              <Volume2 className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <span>&ldquo;{cmd}&rdquo;</span>
            </button>
          ))}
        </div>

        {keyConfigured === false && !errorText && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-950">
            GEMINI_API_KEY is not set. Add GEMINI_API_KEY to your environment or .env to use Live AI Voice — all core Zubaan agreement steps still work without a key.
          </div>
        )}

        {roleWarning && (
          <div
            role="alert"
            className="rounded-2xl border-2 border-amber-500 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2"
          >
            <div className="flex items-start gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <div className="font-extrabold">Check the role</div>
                <div className="font-semibold">{roleWarning.detail}</div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {onSwitchRole && roleWarning.suggestedRole && (
                <button
                  type="button"
                  onClick={() => {
                    onSwitchRole(roleWarning.suggestedRole!);
                    setRoleWarning(null);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-extrabold text-[11px]"
                >
                  Switch to{' '}
                  {roleWarning.suggestedRole === 'employer'
                    ? `Employer (${employerName})`
                    : `Worker (${workerName})`}
                </button>
              )}
              <button
                type="button"
                onClick={() => setRoleWarning(null)}
                className="text-[11px] font-bold text-amber-900 underline"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {errorText && (
          <div
            role="alert"
            className="rounded-2xl border-2 border-red-600 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-950 flex items-start gap-2"
          >
            <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
            <span>{errorText}</span>
          </div>
        )}

        {/* Live Transcript Feed */}
        {messages.length > 0 && (
          <div
            className={`space-y-2 overflow-y-auto rounded-2xl border border-stone-200 bg-[#FAF8F4] p-3 ${
              compact ? 'max-h-[160px]' : 'max-h-[220px]'
            }`}
          >
            {messages.map((m) => {
              if (m.role === 'action') {
                return (
                  <div
                    key={m.id}
                    className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-800"
                  >
                    <ArrowUpRight className="w-4 h-4 shrink-0" />
                    <span>{m.text}</span>
                  </div>
                );
              }
              if (m.role === 'error') {
                return (
                  <div
                    key={m.id}
                    className="text-xs font-bold text-red-700"
                  >
                    {m.text}
                  </div>
                );
              }
              return (
                <div
                  key={m.id}
                  className={`rounded-xl px-3 py-2 text-xs sm:text-sm font-medium ${
                    m.role === 'user'
                      ? 'bg-amber-100 text-stone-900 ml-4'
                      : 'bg-white border border-stone-200 text-stone-900 mr-4'
                  }`}
                >
                  <span className="font-extrabold mr-1.5">
                    {m.role === 'user' ? 'You:' : 'Zubaan:'}
                  </span>
                  <span>{m.text}</span>
                </div>
              );
            })}
          </div>
        )}

        {/* Typed Live Fallback */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendTextToLive(typedInput);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={typedInput}
            onChange={(e) => {
              setTypedInput(e.target.value);
              if (errorText) setErrorText(null);
            }}
            aria-invalid={Boolean(errorText)}
            placeholder="Or type to talk live (e.g. Open terms and conditions)"
            className={`flex-1 min-h-[48px] rounded-xl border px-3.5 text-sm font-medium text-stone-900 focus:outline-2 ${
              errorText
                ? 'border-red-500 bg-red-50/40 focus:outline-red-600'
                : 'border-stone-300 focus:outline-amber-600'
            }`}
          />
          <button
            type="submit"
            aria-label="Send to Gemini Live"
            className="min-h-[48px] min-w-[48px] px-4 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-sm flex items-center justify-center gap-1.5"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </section>
  );
}
