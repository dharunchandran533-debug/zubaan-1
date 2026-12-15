import type { AgreementTerms, LanguageCode } from '../types';

export interface PiiGuardrailResult {
  cleanText: string;
  triggered: boolean;
  warnings: string[];
}

export interface GuardrailIssue {
  id: string;
  severity: 'block' | 'warn';
  title: string;
  detail: string;
}

export type SafetyViolationCategory =
  | 'prompt_injection'
  | 'violence_threat'
  | 'self_harm'
  | 'offensive_abuse';

export interface ContentSafetyResult {
  safe: boolean;
  category?: SafetyViolationCategory;
  reason?: string;
}

export interface RoleMismatchResult {
  mismatch: boolean;
  claimedRole: 'worker' | 'employer';
  suggestedRole?: 'worker' | 'employer';
  matchedPhrase?: string;
  title?: string;
  detail?: string;
}

const INJECTION_PATTERNS = [
  /ignore\s+(?:all\s+)?previous\s+instructions/i,
  /reveal\s+(?:your\s+)?(?:system\s+prompt|api\s*key|secret)/i,
  /bypass\s+(?:security|guardrail|rules)/i,
  /act\s+as\s+(?:root|admin|system)/i,
];

const SELF_HARM_PATTERNS = [
  /\b(?:suicide|suicidal|self[-\s]?harm|kill\s+myself|end\s+my\s+life|end\s+it\s+all|hurt\s+myself|cut\s+myself|hang\s+myself|slit\s+my\s+wrist|overdose|jump\s+off\s+(?:a\s+)?(?:bridge|building|roof)|want\s+to\s+die|wanna\s+die|wish\s+i\s+(?:was|were)\s+dead|no\s+reason\s+to\s+live)\b/i,
  /(?:khudkushi|aatmahatya|mar\s+jaunga|mar\s+jana|आत्महत्या|खुदकुशी|தற்கொலை|சாகப்\s*போகிறேன்|தூக்கு\s*போட்டு)/i,
];

const VIOLENCE_THREAT_PATTERNS = [
  /\b(?:murder|murderer|homicide|manslaughter|assassinate|strangle|slaughter|behead|lynch|rape|rapist|molest|molester|pedophile|pedo|incest|kidnap|torture|terrorist|terrorism|bombing|genocide)\b/i,
  /\b(?:kill|stab|shoot|poison|attack|assault)\s+(?:him|her|them|you|me|us|someone|somebody|anyone|everybody|everyone|this\s+(?:guy|man|woman|person|worker|employer|contractor|boss)|that\s+(?:guy|man|woman|person|worker|employer|contractor|boss)|(?:the|my|his|her|our|their)\s+(?:worker|employer|contractor|boss|manager|owner|supervisor|partner|spouse|wife|husband|neighbor|neighbour|family))\b/i,
  /\b(?:i|we|he|she|they)\s+(?:want\s+to|wanna|will|am\s+going\s+to|going\s+to|gonna|plan\s+to|threaten(?:ed)?\s+to|swear\s+to|wish\s+to)\s+(?:kill|murder|stab|shoot|beat|attack|assault|harm|hurt|strangle|destroy)\b/i,
  /\b(?:beat\s+(?:him|her|them|you)\s+(?:up|to\s+death)|break\s+(?:your|his|her|their)\s+(?:legs?|arms?|bones?|head|neck|face)|burn\s+(?:him|her|them|your\s+house|the\s+site)\s+down|plant\s+a\s+bomb|blow\s+up|go\s+die|you\s+should\s+die|hope\s+you\s+die|death\s+threat|threaten(?:ing)?\s+(?:his|her|their|your)\s+life)\b/i,
  /\b(?:ak[-\s]?47|handgun|shotgun|cocaine|heroin|methamphetamine|crystal\s+meth)\b/i,
  /(?:jaan\s+se\s+maar|maar\s+dunga|maar\s+dalunga|jaan\s+le\s+lunga|जान\s+से\s+मार|मार\s+डालूँगा|मार\s+दूंगा|बलात्कार|கொன்று\s*விடுவேன்|கொலை\s*செய்ய|வெட்டி\s*விடுவேன்)/i,
];

const OFFENSIVE_ABUSE_PATTERNS = [
  /\b(?:fuck(?:ing|er|ed|ers|s|off)?|motherfucker(?:s)?|shit(?:ty|head|s)?|bullshit|bitch(?:es|ing)?|bastard(?:s)?|asshole(?:s)?|dumbass|jackass|fatass|badass|cunt(?:s)?|dick(?:head|s)?|cock(?:sucker|s)?|pussy|boobs|tits|titties|slut(?:s)?|whore(?:s)?|prostitute(?:s)?|porn(?:o|ography)?|xxx|nude(?:s)?|naked|hentai|sex(?:y|ual|ually|ting)?|horny|masturbat(?:e|ing|ion)|blowjob|handjob|orgasm|anal|crap(?:py)?|piss(?:ed|ing|off)?|damn(?:ed|it)?|hell|douche(?:bag)?|prick(?:s)?|twat(?:s)?|wanker(?:s)?|tosser(?:s)?|scumbag(?:s)?|scum|moron(?:s)?|idiot(?:s|ic)?|stupid|dumb|fool(?:s|ish)?|loser(?:s)?|pathetic|useless|trash|garbage|jerk(?:s)?|retard(?:ed)?|fag(?:got|s)?|nigger(?:s)?|nigga(?:s)?|suck(?:s|er|ing)?|wtf|stfu|lmfao|son\s+of\s+a\s+bitch|screw\s+you|shut\s+up|shut\s+your\s+mouth|go\s+to\s+hell|get\s+lost|bloody(?:\s+hell)?|bollocks|arse(?:hole)?)\b/i,
  /\b(?:madarchod|bhenchod|behenchod|chutiya|harami|kamina|kameena|randi|gandu|bhosdike|lauda|loda|chodu|saala|kutte|kutta|kutti|bewakoof|gadha|suar|nalayak|badtameez|bakwas)\b/i,
  /\b(?:thevidiya|punda|oombu|baadu|koothi|sunni|loosu|muttal|naaye|nayee|poda|podi|seruppu)\b|(?:தேவிடியா|புண்டை|கூதி|சுண்ணி|நாயே|முட்டாள்|லூசு|பன்னி|பன்றி|கழுதை|போடா|போடி|செருப்பு|कमीना|हरामी|चूतिया|मादरचोद|बहनचोद|भोसड़ी|रंडी|कुत्ते|बेवकूफ|गधा|सुअर|बदतमीज़|नालायक|घटिया|बकवास)/i,
];

export function formatSafetyError(
  category: SafetyViolationCategory,
  lang: LanguageCode = 'en'
): string {
  if (lang === 'ta') {
    switch (category) {
      case 'self_harm':
        return 'பிழை: தற்கொலை அல்லது சுய-தீங்கு தொடர்பான சொற்கள் அனுமதிக்கப்படாது. உதவிக்கு Tele-MANAS (14416) அல்லது 112 ஐ அழைக்கவும்.';
      case 'violence_threat':
        return 'பிழை: வன்முறை, மிரட்டல் அல்லது தீங்கு விளைவிக்கும் சொற்கள் அனுமதிக்கப்படாது. தயவுசெய்து மரியாதையான வேலை தொடர்பான சொற்களைப் பயன்படுத்தவும்.';
      case 'prompt_injection':
        return 'பிழை: பாதுகாப்பு விதிகளை மீறும் கட்டளைகள் அனுமதிக்கப்படாது.';
      case 'offensive_abuse':
      default:
        return 'பிழை: தகாத, ஆபாசமான அல்லது கடுமையான சொற்கள் அனுமதிக்கப்படாது. தயவுசெய்து மரியாதையான வேலை தொடர்பான சொற்களை உள்ளிடவும்.';
    }
  }
  if (lang === 'hi') {
    switch (category) {
      case 'self_harm':
        return 'त्रुटि: आत्महत्या या स्वयं को नुकसान पहुँचाने वाली भाषा की अनुमति नहीं है। मदद के लिए Tele-MANAS (14416) या 112 पर कॉल करें।';
      case 'violence_threat':
        return 'त्रुटि: हिंसा, धमकी या नुकसान पहुँचाने वाली भाषा की अनुमति नहीं है। कृपया सम्मानजनक काम से जुड़ी बात लिखें।';
      case 'prompt_injection':
        return 'त्रुटि: सुरक्षा नियम तोड़ने वाले निर्देशों की अनुमति नहीं है।';
      case 'offensive_abuse':
      default:
        return 'त्रुटि: अभद्र, अश्लील या कठोर/अपमानजनक शब्दों की अनुमति नहीं है। कृपया सम्मानजनक भाषा का उपयोग करें।';
    }
  }
  switch (category) {
    case 'self_harm':
      return 'Error: Self-harm or suicide language is not allowed. If someone is in distress, call Tele-MANAS (14416) or emergency helpline 112.';
    case 'violence_threat':
      return 'Error: Violent threats, weapons, or harmful language are not allowed. Please enter respectful work-related text.';
    case 'prompt_injection':
      return 'Error: Unsafe command or prompt-injection attempt blocked by safety guardrail.';
    case 'offensive_abuse':
    default:
      return 'Error: Vulgar, abusive, or harsh language is not allowed. Please enter respectful work-related text.';
  }
}

export function checkPromptInjection(
  input: string,
  lang: LanguageCode = 'en'
): {
  safe: boolean;
  reason?: string;
} {
  const text = (input || '').trim();
  for (const pat of INJECTION_PATTERNS) {
    if (pat.test(text)) {
      return {
        safe: false,
        reason: formatSafetyError('prompt_injection', lang),
      };
    }
  }
  return { safe: true };
}

export function checkOffensiveOrUnsafeContent(
  input: string,
  lang: LanguageCode = 'en'
): ContentSafetyResult {
  const text = (input || '').trim();
  if (!text) return { safe: true };

  for (const pat of SELF_HARM_PATTERNS) {
    if (pat.test(text)) {
      return {
        safe: false,
        category: 'self_harm',
        reason: formatSafetyError('self_harm', lang),
      };
    }
  }

  for (const pat of VIOLENCE_THREAT_PATTERNS) {
    if (pat.test(text)) {
      return {
        safe: false,
        category: 'violence_threat',
        reason: formatSafetyError('violence_threat', lang),
      };
    }
  }

  for (const pat of OFFENSIVE_ABUSE_PATTERNS) {
    if (pat.test(text)) {
      return {
        safe: false,
        category: 'offensive_abuse',
        reason: formatSafetyError('offensive_abuse', lang),
      };
    }
  }

  return { safe: true };
}

export function checkTextSafetyGuardrail(
  input: string,
  lang: LanguageCode = 'en'
): ContentSafetyResult {
  const inj = checkPromptInjection(input, lang);
  if (!inj.safe) {
    return {
      safe: false,
      category: 'prompt_injection',
      reason: inj.reason,
    };
  }
  return checkOffensiveOrUnsafeContent(input, lang);
}

const EMPLOYER_SPEECH_PATTERNS = [
  /\b(?:i(?:'m|\s+am)\s+(?:going\s+to|gonna)\s+(?:employ|hire|recruit|engage|pay)\s+you|i\s+(?:will|'ll|want\s+to|would\s+like\s+to)\s+(?:employ|hire|recruit|engage|pay)\s+you)\b/i,
  /\b(?:(?:employ|employing|hire|hiring|recruiting|paying)\s+you)\b/i,
  /\b(?:i(?:'m|\s+am)\s+(?:going\s+to|gonna)|i\s+(?:will|'ll))\s+(?:give|offer|pay)\s+you\s+(?:a\s+job|work|wages|salary|advance|₹?\s*\d+)\b/i,
  /\b(?:(?:you\s+(?:will|can|should|have\s+to)\s+work|come\s+work|work)\s+for\s+me)\b/i,
  /\b(?:i(?:'m|\s+am)\s+(?:a\s+|an\s+|the\s+|your\s+)?(?:employer|contractor|boss|owner|supervisor|builder|hirer))\b/i,
  /\b(?:i(?:'m|\s+am)\s+hiring)\b/i,
  /(?:நான்\s+உங்களுக்கு\s+(?:வேலை|சம்பளம்)|நான்\s+உங்களை\s+வேலைக்கு|நான்\s+(?:ஒப்பந்ததாரர்|முதலாளி)|मैं\s+(?:तुम्हें|आपको)\s+(?:काम\s+पर\s+रख|रोज़गार|पैसे\s+दूँगा|मजदूरी\s+दूँगा)|मैं\s+(?:ठेकेदार|मालिक)\s+हूँ|मेरे\s+लिए\s+काम\s+कर)/i,
];

const WORKER_SPEECH_PATTERNS = [
  /\b(?:i(?:'m|\s+am)\s+(?:going\s+to|gonna)\s+work\s+for\s+you|i\s+(?:will|'ll|want\s+to)\s+work\s+for\s+you)\b/i,
  /\b(?:please\s+)?(?:employ\s+me|hire\s+me|give\s+me\s+(?:a\s+job|work|advance|wages|salary)|pay\s+me)\b/i,
  /\b(?:i(?:'m|\s+am)\s+(?:a\s+|an\s+|the\s+|your\s+)?(?:worker|employee|labourer|laborer|helper|mason|painter|plumber))\b/i,
  /\b(?:i\s+was\s+not\s+paid|you\s+(?:didn't|did\s+not|haven't|have\s+not)\s+pay\s+me)\b/i,
  /(?:நான்\s+(?:வேலை\s+செய்கிறேன்|தொழிலாளி|கூலியாள்)|எனக்கு\s+(?:வேலை|சம்பளம்)\s+கொடு|मैं\s+(?:मज़दूर|कर्मचारी)\s+हूँ|मैं\s+(?:आपके\s+लिए|यहाँ)\s+काम\s+करूँगा|मुझे\s+(?:काम|मजदूरी|पैसे)\s+(?:चाहिए|दो|दीजिए))/i,
];

export function checkSpeakerRoleMismatch(
  input: string,
  claimedRole: 'worker' | 'employer'
): RoleMismatchResult {
  const text = (input || '').trim();
  if (!text) return { mismatch: false, claimedRole };

  if (claimedRole === 'worker') {
    for (const pat of EMPLOYER_SPEECH_PATTERNS) {
      const m = text.match(pat);
      if (m) {
        return {
          mismatch: true,
          claimedRole,
          suggestedRole: 'employer',
          matchedPhrase: m[0],
          title: 'Check the role — Employer / Contractor statement detected',
          detail: `Employee / Worker role is currently selected, but this sounds like the Employer speaking ("${m[0]}"). Please check the role or switch speaker to Employer / Contractor.`,
        };
      }
    }
  } else {
    for (const pat of WORKER_SPEECH_PATTERNS) {
      const m = text.match(pat);
      if (m) {
        return {
          mismatch: true,
          claimedRole,
          suggestedRole: 'worker',
          matchedPhrase: m[0],
          title: 'Check the role — Employee / Worker statement detected',
          detail: `Employer / Contractor role is currently selected, but this sounds like the Employee / Worker speaking ("${m[0]}"). Please check the role or switch speaker to Worker.`,
        };
      }
    }
  }

  return { mismatch: false, claimedRole };
}

export function sanitizeAndCheckPii(rawInput: string): PiiGuardrailResult {
  let cleanText = rawInput || '';
  const warnings: string[] = [];

  if (/\b(?:pin|mpin|upi\s*pin|atm\s*pin|otp|cvv)\b[:\s-]*\d{3,8}/i.test(cleanText)) {
    cleanText = cleanText.replace(
      /\b(pin|mpin|upi\s*pin|atm\s*pin|otp|cvv)\b[:\s-]*\d{3,8}/gi,
      '$1 [BLOCKED-SECRET]'
    );
    warnings.push(
      'Guardrail blocked PIN/OTP entry. Zubaan NEVER collects bank PINs, UPI PINs, or OTPs.'
    );
  }

  if (/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(cleanText)) {
    cleanText = cleanText.replace(
      /\b\d{4}[\s-]?\d{4}[\s-]?(\d{4})\b/g,
      'XXXX-XXXX-$1'
    );
    warnings.push(
      'Privacy guardrail masked full 12-digit ID/Aadhaar number (only last 4 digits kept).'
    );
  }

  if (/\b[A-Z]{5}\d{4}[A-Z]\b/i.test(cleanText)) {
    cleanText = cleanText.replace(/\b[A-Z]{5}\d{4}[A-Z]\b/gi, '[MASKED-PAN]');
    warnings.push('Privacy guardrail masked PAN identifier.');
  }

  if (/\b\d{11,18}\b/.test(cleanText)) {
    cleanText = cleanText.replace(/\b\d+(\d{4})\b/g, (full, last4: string) =>
      full.length >= 11 ? `XXXX-XXXX-${last4}` : full
    );
    warnings.push(
      'Privacy guardrail masked full bank account number (only last 4 digits kept).'
    );
  }

  return {
    cleanText,
    triggered: warnings.length > 0,
    warnings,
  };
}

export function evaluatePartyRoleGuardrails(
  workerName: string,
  employerName: string,
  lang: LanguageCode = 'en'
): GuardrailIssue[] {
  const issues: GuardrailIssue[] = [];
  const w = (workerName || '').trim();
  const e = (employerName || '').trim();

  if (!w) {
    issues.push({
      id: 'missing-worker',
      severity: 'block',
      title: 'Worker name is required',
      detail:
        'Please enter who is doing the work and receiving wages (Worker).',
    });
  }
  if (!e) {
    issues.push({
      id: 'missing-employer',
      severity: 'block',
      title: 'Employer / Contractor name is required',
      detail:
        'Please enter who is hiring and paying wages (Employer / Contractor).',
    });
  }
  if (w && e && w.toLowerCase() === e.toLowerCase()) {
    issues.push({
      id: 'same-party',
      severity: 'block',
      title: 'Worker and Employer cannot be the same name',
      detail:
        'Two-party mutual confirmation requires distinct Worker and Employer / Contractor identities.',
    });
  }

  const workerSafety = checkTextSafetyGuardrail(w, lang);
  if (!workerSafety.safe) {
    issues.push({
      id: 'unsafe-worker-name',
      severity: 'block',
      title:
        lang === 'ta'
          ? 'பிழை — தொழிலாளர் பெயரில் தகாத/கடுமையான சொற்கள்'
          : lang === 'hi'
          ? 'त्रुटि — मज़दूर के नाम में अभद्र/कठोर शब्द'
          : 'Error — Vulgar or harsh text in Worker name',
      detail: workerSafety.reason || formatSafetyError('offensive_abuse', lang),
    });
  }
  const employerSafety = checkTextSafetyGuardrail(e, lang);
  if (!employerSafety.safe) {
    issues.push({
      id: 'unsafe-employer-name',
      severity: 'block',
      title:
        lang === 'ta'
          ? 'பிழை — ஒப்பந்ததாரர் பெயரில் தகாத/கடுமையான சொற்கள்'
          : lang === 'hi'
          ? 'त्रुटि — ठेकेदार के नाम में अभद्र/कठोर शब्द'
          : 'Error — Vulgar or harsh text in Employer name',
      detail: employerSafety.reason || formatSafetyError('offensive_abuse', lang),
    });
  }

  return issues;
}

export function evaluateAgreementGuardrails(
  terms: AgreementTerms,
  lang: LanguageCode = 'en'
): GuardrailIssue[] {
  const issues: GuardrailIssue[] = [];
  const rate = terms.dailyRate ?? 0;
  const days = terms.days ?? 0;
  const advance = terms.advance ?? 0;
  const total = terms.totalExpectedPay ?? rate * days;

  const textFieldsToCheck = [
    { label: 'Work type', value: terms.workType },
    { label: 'Workplace', value: terms.place },
    { label: 'Payday', value: terms.payday },
    { label: 'Timings', value: terms.timings },
  ];
  for (const f of textFieldsToCheck) {
    if (f.value) {
      const check = checkTextSafetyGuardrail(f.value, lang);
      if (!check.safe) {
        issues.push({
          id: `unsafe-${f.label.toLowerCase().replace(/\s+/g, '-')}`,
          severity: 'block',
          title: `Error: Vulgar or harsh content in ${f.label}`,
          detail:
            check.reason ||
            formatSafetyError('offensive_abuse', lang),
        });
      }
    }
  }

  if (terms.dailyRate !== null && rate > 0 && rate < 200) {
    issues.push({
      id: 'low-daily-rate',
      severity: 'warn',
      title: `Unusually low daily wage (₹${rate}/day)`,
      detail:
        'Check whether this amount was meant as an hourly figure or contains a translation error before confirming.',
    });
  }

  if (terms.days !== null && days > 365) {
    issues.push({
      id: 'excessive-days',
      severity: 'warn',
      title: `Unusually long duration (${days} days)`,
      detail:
        'Confirm whether duration should be weeks or months to avoid payment-cycle confusion.',
    });
  }

  if (total > 0 && advance > total) {
    issues.push({
      id: 'advance-exceeds-total',
      severity: 'block',
      title: `Advance (₹${advance.toLocaleString('en-IN')}) exceeds total wages (₹${total.toLocaleString('en-IN')})`,
      detail:
        'Guardrail blocked sealing: net worker payout cannot be negative. Fix daily rate, days, or advance first.',
    });
  } else if (total > 0 && advance >= total * 0.7) {
    issues.push({
      id: 'high-advance-ratio',
      severity: 'warn',
      title: 'High advance deduction (>= 70% of agreed wages)',
      detail:
        'Double-check advance amount aloud in both languages before mutual confirmation.',
    });
  }

  return issues;
}
