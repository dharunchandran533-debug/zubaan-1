import {
  Banknote,
  CalendarDays,
  Clock,
  Hammer,
  IndianRupee,
  MapPin,
  Wallet,
} from 'lucide-react';
import { buildTermSpokenText } from '../data/samples';
import { AgreementTerms, LanguageCode } from '../types';
import { SpeakButton } from './SpeakButton';

interface TermsCardGridProps {
  terms: AgreementTerms;
  voiceLang?: LanguageCode;
  activeHighlight?: keyof AgreementTerms | null;
  onSelectField?: (field: keyof AgreementTerms) => void;
  compact?: boolean;
}

export function TermsCardGrid({
  terms,
  voiceLang = 'en',
  activeHighlight = null,
  onSelectField,
  compact = false,
}: TermsCardGridProps) {
  const items: {
    key: keyof AgreementTerms;
    label: string;
    value: string;
    spokenValue: string;
    missing: boolean;
    icon: typeof Hammer;
    tone: string;
  }[] = [
    {
      key: 'workType',
      label: 'Work',
      value: terms.workType || 'Needed',
      spokenValue: terms.workType || 'Needed',
      missing: !terms.workType.trim(),
      icon: Hammer,
      tone: 'bg-amber-50 text-amber-800 border-amber-200',
    },
    {
      key: 'place',
      label: 'Place',
      value: terms.place || 'Needed',
      spokenValue: terms.place || 'Needed',
      missing: !terms.place.trim(),
      icon: MapPin,
      tone: 'bg-sky-50 text-sky-800 border-sky-200',
    },
    {
      key: 'dailyRate',
      label: 'Daily Pay',
      value: terms.dailyRate ? `₹${terms.dailyRate.toLocaleString('en-IN')}` : 'Needed',
      spokenValue: terms.dailyRate ? `${terms.dailyRate} rupees` : 'Needed',
      missing: !terms.dailyRate,
      icon: IndianRupee,
      tone: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    },
    {
      key: 'days',
      label: 'Days',
      value: terms.days ? `${terms.days} days` : 'Needed',
      spokenValue: terms.days ? `${terms.days} days` : 'Needed',
      missing: !terms.days,
      icon: CalendarDays,
      tone: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    },
    {
      key: 'advance',
      label: 'Advance',
      value:
        terms.advance !== null
          ? `₹${terms.advance.toLocaleString('en-IN')}`
          : 'Needed',
      spokenValue:
        terms.advance !== null ? `${terms.advance} rupees` : 'Needed',
      missing: terms.advance === null,
      icon: Banknote,
      tone: 'bg-orange-50 text-orange-800 border-orange-200',
    },
    {
      key: 'payday',
      label: 'Payday',
      value: terms.payday || 'Needed',
      spokenValue: terms.payday || 'Needed',
      missing: !terms.payday.trim(),
      icon: Clock,
      tone: 'bg-slate-100 text-slate-800 border-slate-300',
    },
  ];

  const totalPay =
    terms.totalExpectedPay ??
    (terms.dailyRate && terms.days ? terms.dailyRate * terms.days : null);

  return (
    <div className="space-y-3">
      <div
        className={`grid ${
          compact ? 'grid-cols-1 sm:grid-cols-2 gap-2.5' : 'grid-cols-1 sm:grid-cols-2 gap-3'
        }`}
      >
        {items.map((item) => {
          const Icon = item.icon;
          const isHighlighted = activeHighlight === item.key;
          const spoken = buildTermSpokenText(
            voiceLang,
            item.key,
            item.spokenValue
          );

          return (
            <div
              key={item.key}
              className={`min-h-[76px] w-full rounded-2xl border p-2.5 transition-all flex items-center justify-between gap-2 ${
                isHighlighted
                  ? 'border-amber-600 bg-amber-50 ring-2 ring-amber-500/30'
                  : item.missing
                  ? 'border-dashed border-red-400 bg-red-50/70'
                  : 'border-stone-200 bg-white'
              }`}
            >
              {onSelectField ? (
                <button
                  type="button"
                  onClick={() => onSelectField(item.key)}
                  className="flex-1 min-w-0 text-left flex items-center gap-3 p-1 rounded-xl hover:bg-stone-50"
                >
                  <div
                    className={`w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 ${
                      item.missing
                        ? 'bg-red-100 text-red-700 border-red-200'
                        : item.tone
                    }`}
                  >
                    <Icon className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium text-stone-500 truncate">
                      {item.label}
                    </div>
                    <div
                      className={`text-base font-bold truncate tabular-nums ${
                        item.missing ? 'text-red-700' : 'text-stone-900'
                      }`}
                    >
                      {item.value}
                    </div>
                  </div>
                </button>
              ) : (
                <div className="flex-1 min-w-0 flex items-center gap-3 p-1">
                  <div
                    className={`w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 ${
                      item.missing
                        ? 'bg-red-100 text-red-700 border-red-200'
                        : item.tone
                    }`}
                  >
                    <Icon className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium text-stone-500 truncate">
                      {item.label}
                    </div>
                    <div
                      className={`text-base font-bold truncate tabular-nums ${
                        item.missing ? 'text-red-700' : 'text-stone-900'
                      }`}
                    >
                      {item.value}
                    </div>
                  </div>
                </div>
              )}

              <SpeakButton
                text={spoken}
                lang={voiceLang}
                ariaLabel={`Read ${item.label} aloud`}
              />
            </div>
          );
        })}
      </div>

      {/* Optional Timings & Hours Card */}
      {terms.timings && terms.timings.trim() && (
        <div
          className={`min-h-[72px] w-full rounded-2xl border p-2.5 transition-all flex items-center justify-between gap-2 ${
            activeHighlight === 'timings'
              ? 'border-amber-600 bg-amber-50 ring-2 ring-amber-500/30'
              : 'border-stone-200 bg-white'
          }`}
        >
          {onSelectField ? (
            <button
              type="button"
              onClick={() => onSelectField('timings')}
              className="flex-1 min-w-0 text-left flex items-center gap-3 p-1 rounded-xl hover:bg-stone-50"
            >
              <div className="w-12 h-12 rounded-xl border bg-amber-50 text-amber-800 border-amber-200 flex items-center justify-center shrink-0">
                <Clock className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-medium text-stone-500">
                  Timings &amp; Hours
                </div>
                <div className="text-base font-bold text-stone-900">
                  {terms.timings}
                </div>
              </div>
            </button>
          ) : (
            <div className="flex-1 min-w-0 flex items-center gap-3 p-1">
              <div className="w-12 h-12 rounded-xl border bg-amber-50 text-amber-800 border-amber-200 flex items-center justify-center shrink-0">
                <Clock className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-medium text-stone-500">
                  Timings &amp; Hours
                </div>
                <div className="text-base font-bold text-stone-900">
                  {terms.timings}
                </div>
              </div>
            </div>
          )}

          <SpeakButton
            text={buildTermSpokenText(voiceLang, 'timings', terms.timings)}
            lang={voiceLang}
            ariaLabel="Read timings and hours aloud"
          />
        </div>
      )}

      {/* Total Expected Pay Banner */}
      <div
        className={`rounded-2xl border p-4 flex items-center justify-between gap-3 ${
          activeHighlight === 'totalExpectedPay'
            ? 'border-amber-600 bg-amber-50'
            : 'border-stone-300 bg-stone-900 text-white'
        }`}
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-xl bg-amber-500 text-stone-950 flex items-center justify-center shrink-0">
            <Wallet className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div
              className={`text-xs font-medium ${
                activeHighlight === 'totalExpectedPay'
                  ? 'text-stone-600'
                  : 'text-stone-300'
              }`}
            >
              Total Expected Pay
            </div>
            <div className="text-2xl font-extrabold tabular-nums">
              {totalPay !== null ? `₹${totalPay.toLocaleString('en-IN')}` : '—'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {totalPay !== null && terms.advance !== null && (
            <div className="text-right hidden sm:block">
              <div
                className={`text-xs ${
                  activeHighlight === 'totalExpectedPay'
                    ? 'text-stone-600'
                    : 'text-stone-300'
                }`}
              >
                Balance After Advance
              </div>
              <div className="text-lg font-bold tabular-nums text-amber-400">
                ₹{Math.max(0, totalPay - terms.advance).toLocaleString('en-IN')}
              </div>
            </div>
          )}

          <SpeakButton
            text={buildTermSpokenText(
              voiceLang,
              'totalExpectedPay',
              totalPay !== null
                ? `${totalPay} rupees${
                    terms.advance !== null
                      ? `, balance after advance ${Math.max(
                          0,
                          totalPay - terms.advance
                        )} rupees`
                      : ''
                  }`
                : 'Not set yet'
            )}
            lang={voiceLang}
            variant={activeHighlight === 'totalExpectedPay' ? 'icon' : 'dark'}
            ariaLabel="Read total pay aloud"
          />
        </div>
      </div>
    </div>
  );
}
