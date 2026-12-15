import {
  AlertTriangle,
  ArrowRight,
  Globe,
  HardHat,
  ShieldCheck,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { UI_COPY } from '../data/i18n';
import { LANGUAGE_LIST } from '../data/samples';
import { LanguageCode, StepId } from '../types';
import { evaluatePartyRoleGuardrails } from '../utils/guardrails';
import { speakText, stopSpeaking } from '../utils/speech';
import { AnimatedCheckmark } from './AnimatedCheckmark';
import { SpeakButton } from './SpeakButton';

export type ActiveUserRole = 'worker' | 'employer' | 'both';

interface PreLaunchLanguageGateProps {
  initialLang: LanguageCode;
  initialWorkerName?: string;
  initialEmployerName?: string;
  initialRole?: ActiveUserRole;
  onEnterApp: (
    lang: LanguageCode,
    targetStep?: StepId,
    roleInfo?: {
      activeRole: ActiveUserRole;
      workerName: string;
      employerName: string;
    }
  ) => void;
}

const ROLE_GATE_COPY = {
  ta: {
    sectionTitle: '1. யார் யார்? (முதலில் ஒப்பந்ததாரர், பிறகு தொழிலாளர்)',
    sectionHint:
      'முதலில் ஒப்பந்ததாரர் விதிமுறைகளைக் கூறுவார், பிறகு தொழிலாளருக்கு மாறும்.',
    workerCardTitle: 'படி 2 · தொழிலாளர் (Worker · Next)',
    workerCardDesc: 'வேலை செய்பவர் & கூலி பெறுபவர் (கொத்தனார், பெயிண்டர், உதவியாளர்)',
    employerCardTitle: 'படி 1 · ஒப்பந்ததாரர் / முதலாளி (Employer · Start Here)',
    employerCardDesc: 'வேலை கொடுப்பவர் & தினக்கூலி / சம்பளம் வழங்குபவர்',
    bothLabel: 'இருவரும் ஒன்றாக',
    holdingLabel: 'முதலில் ஒப்பந்ததாரர் தொடங்கி, பிறகு தொழிலாளருக்கு மாறவும்:',
    workerNameLabel: 'தொழிலாளர் பெயர்',
    employerNameLabel: 'ஒப்பந்ததாரர் பெயர்',
    langHeading: '2. உங்கள் மொழியைத் தேர்வுசெய்க',
    guardrailBadge: 'பாதுகாப்பு: OTP / வங்கி PIN / முழு ஆதார் எண் எப்போதும் கேட்கப்படாது',
  },
  hi: {
    sectionTitle: '1. कौन कौन है? (पहले ठेकेदार, फिर मज़दूर)',
    sectionHint:
      'पहले ठेकेदार / मालिक काम की शर्तें बोलेंगे, फिर मज़दूर की बारी आएगी।',
    workerCardTitle: 'कदम 2 · मज़दूर (Worker · Next)',
    workerCardDesc: 'जो काम करता है और मज़दूरी प्राप्त करता है (राजमिस्त्री, पेंटर, हेल्पर)',
    employerCardTitle: 'कदम 1 · ठेकेदार / मालिक (Employer · Start Here)',
    employerCardDesc: 'जो काम देता है और रोज़ाना या साप्ताहिक मज़दूरी चुकाता है',
    bothLabel: 'दोनों साथ में',
    holdingLabel: 'पहले ठेकेदार से शुरू करें, फिर मज़दूर पर जाएँ:',
    workerNameLabel: 'मज़दूर का नाम',
    employerNameLabel: 'ठेकेदार का नाम',
    langHeading: '2. अपनी भाषा चुनें',
    guardrailBadge: 'सुरक्षा नियम: OTP, बैंक PIN या पूरा आधार नंबर कभी नहीं माँगा जाता',
  },
  en: {
    sectionTitle: '1. Who is Who? (Start with Employer, then Worker)',
    sectionHint:
      'Start with the Employer / Contractor speaking the terms first, then move to the Employee / Worker.',
    workerCardTitle: 'Step 2 · Employee / Worker (Next)',
    workerCardDesc: 'Person doing the job and receiving daily/weekly wages (e.g. Mason, Painter, Helper).',
    employerCardTitle: 'Step 1 · Employer / Contractor (Start Here)',
    employerCardDesc: 'Person or contractor hiring for the job, stating the terms, and paying wages.',
    bothLabel: 'Both Together',
    holdingLabel: 'Start with Employer first, then switch to Worker:',
    workerNameLabel: 'Employee / Worker Name (Receives Wages)',
    employerNameLabel: 'Employer / Contractor Name (Pays Wages)',
    langHeading: '2. Choose Your Language',
    guardrailBadge: 'Guardrail Active: Zubaan NEVER asks for bank PINs, UPI PINs, or OTPs',
  },
};

export function PreLaunchLanguageGate({
  initialLang,
  initialWorkerName = 'Karthik',
  initialEmployerName = 'Murugan',
  initialRole = 'employer',
  onEnterApp,
}: PreLaunchLanguageGateProps) {
  const [selectedLang, setSelectedLang] = useState<LanguageCode>(initialLang);
  const [activeRole, setActiveRole] = useState<ActiveUserRole>(initialRole);
  const [workerName, setWorkerName] = useState(initialWorkerName);
  const [employerName, setEmployerName] = useState(initialEmployerName);
  const copy = UI_COPY[selectedLang] || UI_COPY.ta;
  const roleCopy =
    selectedLang === 'ta'
      ? ROLE_GATE_COPY.ta
      : selectedLang === 'hi'
      ? ROLE_GATE_COPY.hi
      : ROLE_GATE_COPY.en;

  const roleIssues = evaluatePartyRoleGuardrails(
    workerName,
    employerName,
    selectedLang
  );
  const hasRoleBlocker = roleIssues.some((i) => i.severity === 'block');

  const handleSelectLanguage = (code: LanguageCode, greeting: string) => {
    setSelectedLang(code);
    stopSpeaking();
    speakText(greeting, code, {
      speechKey: code === 'ta' ? 'lang.greeting' : undefined,
    });
  };

  const fullWelcomeSpeech = `${copy.preLaunch.heading}. ${roleCopy.employerCardTitle}: ${roleCopy.employerCardDesc}. ${roleCopy.workerCardTitle}: ${roleCopy.workerCardDesc}.`;

  const enterWithRole = (targetStep: StepId) => {
    if (hasRoleBlocker) return;
    stopSpeaking();
    onEnterApp(selectedLang, targetStep, {
      activeRole,
      workerName: workerName.trim(),
      employerName: employerName.trim(),
    });
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1A1D21] flex flex-col justify-between px-4 py-6 sm:px-8 lg:px-12 sm:py-10">
      {/* Minimal Top Brand Strip */}
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 text-stone-900">
          <Globe className="w-5 h-5 text-amber-700 shrink-0" aria-hidden="true" />
          <span className="text-lg sm:text-xl font-extrabold tracking-tight">
            {copy.preLaunch.eyebrow}
          </span>
        </div>

        <SpeakButton
          text={fullWelcomeSpeech}
          lang={selectedLang}
          speechKey={selectedLang === 'ta' ? 'gate.welcome' : undefined}
          variant="primary"
          label={copy.listen}
          ariaLabel="Listen to role and language selection instructions"
        />
      </div>

      {/* Center Content */}
      <motion.main
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        className="max-w-5xl w-full mx-auto my-8 space-y-7"
      >
        <div className="space-y-3 max-w-3xl">
          <p className="text-xs font-semibold text-amber-800">
            {copy.positioningTagline}
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-stone-900 text-balance leading-tight">
            {copy.preLaunch.heading}
          </h1>
          <p className="text-base text-stone-600 leading-relaxed">
            {copy.preLaunch.subheading}
          </p>
        </div>

        {/* Module 1 Clear Worker vs Employer Identification */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-stone-900">
                {roleCopy.sectionTitle}
              </h2>
              <p className="text-xs text-stone-600 mt-0.5">{roleCopy.sectionHint}</p>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-bold text-emerald-900">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span>{roleCopy.guardrailBadge}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {/* Employer Card (Step 1) */}
            <div className="rounded-xl border border-sky-300 bg-sky-50/70 p-4 space-y-2.5">
              <div className="flex items-start gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-stone-900 text-white flex items-center justify-center shrink-0">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-extrabold text-stone-900">
                    {roleCopy.employerCardTitle}
                  </div>
                  <p className="text-xs text-stone-700 leading-snug mt-0.5">
                    {roleCopy.employerCardDesc}
                  </p>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-stone-700 mb-1">
                  {roleCopy.employerNameLabel}
                </label>
                <input
                  type="text"
                  value={employerName}
                  onChange={(e) => setEmployerName(e.target.value)}
                  placeholder="e.g. Murugan"
                  className="w-full min-h-[42px] rounded-xl border border-sky-300 bg-white px-3 text-sm font-bold text-stone-900 focus:outline-2 focus:outline-amber-600"
                />
              </div>
            </div>

            {/* Worker Card (Step 2) */}
            <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-4 space-y-2.5">
              <div className="flex items-start gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0">
                  <HardHat className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-extrabold text-stone-900">
                    {roleCopy.workerCardTitle}
                  </div>
                  <p className="text-xs text-stone-700 leading-snug mt-0.5">
                    {roleCopy.workerCardDesc}
                  </p>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-stone-700 mb-1">
                  {roleCopy.workerNameLabel}
                </label>
                <input
                  type="text"
                  value={workerName}
                  onChange={(e) => setWorkerName(e.target.value)}
                  placeholder="e.g. Karthik"
                  className="w-full min-h-[42px] rounded-xl border border-amber-300 bg-white px-3 text-sm font-bold text-stone-900 focus:outline-2 focus:outline-amber-600"
                />
              </div>
            </div>
          </div>

          {/* Who is using this phone right now */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
            <span className="text-xs font-bold text-stone-700">
              {roleCopy.holdingLabel}
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setActiveRole('employer')}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 transition-colors ${
                  activeRole === 'employer'
                    ? 'bg-stone-900 text-white border-stone-900'
                    : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-50'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>{employerName.trim() || 'Employer'} (Employer)</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveRole('worker')}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 transition-colors ${
                  activeRole === 'worker'
                    ? 'bg-amber-600 text-white border-amber-600'
                    : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-50'
                }`}
              >
                <HardHat className="w-3.5 h-3.5" />
                <span>{workerName.trim() || 'Worker'} (Worker)</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveRole('both')}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 transition-colors ${
                  activeRole === 'both'
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-50'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>{roleCopy.bothLabel}</span>
              </button>
            </div>
          </div>

          {roleIssues.length > 0 && (
            <div
              role="alert"
              className="rounded-xl border-2 border-red-600 bg-red-50 px-3.5 py-2.5 text-xs text-red-950 flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                {roleIssues.map((issue) => (
                  <div key={issue.id}>
                    <span className="font-extrabold">{issue.title}: </span>
                    <span className="font-semibold">{issue.detail}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Language Grid */}
        <div className="space-y-3">
          <h2 className="text-base font-extrabold text-stone-900">
            {roleCopy.langHeading}
          </h2>
          <div
            role="radiogroup"
            aria-label="Choose application language"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
          >
            {LANGUAGE_LIST.map((lang) => {
              const isSelected = selectedLang === lang.code;
              return (
                <div
                  key={lang.code}
                  className={`rounded-2xl border transition-all flex items-stretch justify-between gap-2 p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] ${
                    isSelected
                      ? 'border-stone-900 bg-white ring-2 ring-amber-500/25 shadow-sm'
                      : 'border-stone-200/90 bg-white hover:border-stone-400'
                  }`}
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => handleSelectLanguage(lang.code, lang.greeting)}
                    className="flex-1 min-h-[56px] text-left focus-visible:outline-2 focus-visible:outline-amber-600 rounded-xl pr-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xl font-extrabold text-stone-900">
                        {lang.nativeName}
                      </span>
                      {isSelected && <AnimatedCheckmark size={18} tone="emerald" />}
                    </div>
                    <div className="mt-1 text-xs font-semibold text-stone-500">
                      {lang.name} ·{' '}
                      {lang.haanWord === lang.haanNativeWord
                        ? `${lang.haanWord} / ${lang.nahiWord}`
                        : `${lang.haanWord} (${lang.haanNativeWord}) / ${lang.nahiWord} (${lang.nahiNativeWord})`}
                    </div>
                    <div className="mt-2 text-xs text-stone-600 leading-relaxed line-clamp-2">
                      {lang.greeting}
                    </div>
                  </button>

                  <div className="flex items-start pt-0.5 shrink-0">
                    <SpeakButton
                      text={lang.greeting}
                      lang={lang.code}
                      speechKey={lang.code === 'ta' ? 'lang.greeting' : undefined}
                      ariaLabel={`Hear greeting in ${lang.name}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Enter Application Actions */}
        <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <button
            type="button"
            disabled={hasRoleBlocker}
            onClick={() => enterWithRole('language')}
            className="min-h-[52px] px-7 py-3 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:bg-stone-300 disabled:text-stone-500 active:scale-[0.99] text-white font-extrabold text-sm sm:text-base flex items-center justify-center gap-2.5 transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-600"
          >
            <span>{copy.preLaunch.enterApp}</span>
            <ArrowRight className="w-5 h-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            disabled={hasRoleBlocker}
            onClick={() => enterWithRole('finance')}
            className="min-h-[52px] px-6 py-3 rounded-xl border border-stone-300 bg-white hover:border-amber-600 disabled:opacity-50 text-stone-900 font-bold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-600"
          >
            <Wallet className="w-4 h-4 text-amber-700" aria-hidden="true" />
            <span>{copy.preLaunch.enterLedger}</span>
          </button>
        </div>
      </motion.main>

      {/* Quiet Footer */}
      <footer className="max-w-5xl w-full mx-auto pt-4 border-t border-stone-200 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
        <span>{copy.preLaunch.footerNote}</span>
        <span>{copy.preLaunch.listenAllHint}</span>
      </footer>
    </div>
  );
}

