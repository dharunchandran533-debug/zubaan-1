import { Volume2, VolumeX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { UI_COPY } from '../data/i18n';
import { LanguageCode } from '../types';
import { SpeechParams, speakText, stopSpeaking } from '../utils/speech';

interface SpeakButtonProps {
  text: string;
  lang: LanguageCode;
  speechKey?: string;
  speechParams?: SpeechParams;
  label?: string;
  ariaLabel?: string;
  variant?: 'icon' | 'pill' | 'dark' | 'primary';
  className?: string;
}

export function SpeakButton({
  text,
  lang,
  speechKey,
  speechParams,
  label,
  ariaLabel = 'Read aloud',
  variant = 'icon',
  className = '',
}: SpeakButtonProps) {
  const [speaking, setSpeaking] = useState(false);
  const copy = UI_COPY[lang] || UI_COPY.en;
  const listenText = label || copy.listen;
  const stopText = copy.stop;

  useEffect(() => {
    return () => {
      // Do not cancel globally on unmount unless this button was speaking
    };
  }, []);

  const handleToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    speakText(text, lang, {
      speechKey,
      speechParams,
      onEnd: () => setSpeaking(false),
    });
  };

  if (variant === 'primary') {
    return (
      <button
        type="button"
        aria-label={ariaLabel}
        onClick={handleToggle}
        className={`min-h-[56px] px-4 py-2.5 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 shrink-0 transition-colors ${
          speaking
            ? 'bg-stone-900 text-amber-300'
            : 'bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300'
        } ${className}`}
      >
        {speaking ? (
          <VolumeX className="w-5 h-5 shrink-0" aria-hidden="true" />
        ) : (
          <Volume2 className="w-5 h-5 shrink-0" aria-hidden="true" />
        )}
        <span>{speaking ? stopText : listenText}</span>
      </button>
    );
  }

  if (variant === 'dark') {
    return (
      <button
        type="button"
        aria-label={ariaLabel}
        onClick={handleToggle}
        className={`min-h-[48px] min-w-[48px] px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 shrink-0 transition-colors ${
          speaking
            ? 'bg-amber-500 text-stone-950'
            : 'bg-stone-800 hover:bg-stone-700 text-white'
        } ${className}`}
      >
        <Volume2 className="w-5 h-5 shrink-0" aria-hidden="true" />
        {(label || speaking) && <span>{speaking ? stopText : listenText}</span>}
      </button>
    );
  }

  if (variant === 'pill') {
    return (
      <button
        type="button"
        aria-label={ariaLabel}
        onClick={handleToggle}
        className={`min-h-[44px] px-3 py-1.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 shrink-0 transition-colors ${
          speaking
            ? 'bg-amber-600 text-white'
            : 'bg-stone-100 hover:bg-amber-100 text-stone-800'
        } ${className}`}
      >
        <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{speaking ? stopText : listenText}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      aria-label={ariaLabel}
      onClick={handleToggle}
      className={`min-w-[48px] min-h-[48px] rounded-xl flex items-center justify-center shrink-0 transition-colors ${
        speaking
          ? 'bg-amber-600 text-white'
          : 'bg-stone-100 hover:bg-amber-100 text-stone-800'
      } ${className}`}
    >
      <Volume2 className="w-5 h-5" aria-hidden="true" />
    </button>
  );
}
