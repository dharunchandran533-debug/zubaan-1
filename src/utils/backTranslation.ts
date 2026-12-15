import {
  DriftCheckFinding,
  DriftLabCase,
  DriftLabResult,
} from '../types';

type RateUnit = 'per_day' | 'per_month' | 'unknown';

interface ParsedUtteranceFacts {
  rate: number | null;
  rateUnit: RateUnit;
  days: number | null;
  advance: number | null;
  payday: string;
}

const WORD_MAP: Record<string, number> = {
  zero: 0,
  no: 0,
  nil: 0,
  none: 0,
  ek: 1,
  one: 1,
  do: 2,
  two: 2,
  teen: 3,
  three: 3,
  char: 4,
  chaar: 4,
  four: 4,
  panch: 5,
  paanch: 5,
  five: 5,
  chhe: 6,
  che: 6,
  six: 6,
  saat: 7,
  seven: 7,
  aath: 8,
  eight: 8,
  nau: 9,
  nine: 9,
  das: 10,
  ten: 10,
  barah: 12,
  twelve: 12,
  pandrah: 15,
  fifteen: 15,
  bees: 20,
  twenty: 20,
  tees: 30,
  thirty: 30,
  // Tamil words
  'இல்லை': 0,
  'பூஜ்ஜியம்': 0,
  'ஒரு': 1,
  'ஒன்று': 1,
  'இரண்டு': 2,
  'மூன்று': 3,
  'நான்கு': 4,
  'ஐந்து': 5,
  'ஆறு': 6,
  'ஏழு': 7,
  'எட்டு': 8,
  'ஒன்பது': 9,
  'பத்து': 10,
  'பன்னிரண்டு': 12,
  'பதினைந்து': 15,
  'இருபது': 20,
  'முப்பது': 30,
  'நானூறு': 400,
  'ஐந்நூறு': 500,
  'ஆறுநூறு': 600,
  'எழுநூறு': 700,
  'எண்ணூறு': 800,
  'தொள்ளாயிரம்': 900,
  'ஆயிரம்': 1000,
  'இரண்டாயிரம்': 2000,
  'மூவாயிரம்': 3000,
  // Hindi Devanagari words
  'शून्य': 0,
  'नहीं': 0,
  'एक': 1,
  'दो': 2,
  'तीन': 3,
  'चार': 4,
  'पांच': 5,
  'पाँच': 5,
  'छह': 6,
  'सात': 7,
  'आठ': 8,
  'नौ': 9,
  'दस': 10,
  'बारह': 12,
  'पंद्रह': 15,
  'बीस': 20,
  'तीस': 30,
  'चार सौ': 400,
  'पांच सौ': 500,
  'पाँच सौ': 500,
  'छह सौ': 600,
  'सात सौ': 700,
  'आठ सौ': 800,
  'नौ सौ': 900,
  'हज़ार': 1000,
  'हजार': 1000,
  'एक हज़ार': 1000,
  'एक हजार': 1000,
  'दो हज़ार': 2000,
  'दो हजार': 2000,
  'तीन हज़ार': 3000,
  'तीन हजार': 3000,
};

const MULTI_WORD_PHRASES = Object.entries(WORD_MAP)
  .filter(([k]) => k.includes(' '))
  .sort((a, b) => b[0].length - a[0].length);

function parseCompactNumber(raw: string): number | null {
  const clean = raw
    .toLowerCase()
    .replace(/,/g, '')
    .replace(/₹|rs\.?/gi, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return null;

  const numMatch = clean.match(/\b(\d{1,6})\b/);
  if (numMatch) return parseInt(numMatch[1], 10);

  // Check multi-word exact phrases first (e.g. "आठ सौ", "दो हज़ार")
  for (const [phrase, val] of MULTI_WORD_PHRASES) {
    if (clean.includes(phrase)) return val;
  }

  // Tokenize and parse compound hundreds/thousands without substring false positives
  const tokens = clean.split(/\s+/);
  let cur = 0;
  let total = 0;
  let hit = false;
  for (const tok of tokens) {
    if (tok === 'sau' || tok === 'so' || tok === 'सौ' || tok === 'hundred' || tok === 'நூறு') {
      cur = (cur || 1) * 100;
      hit = true;
    } else if (
      tok === 'hazaar' ||
      tok === 'hazar' ||
      tok === 'हजार' ||
      tok === 'हज़ार' ||
      tok === 'thousand' ||
      tok === 'ஆயிரம்'
    ) {
      cur = (cur || 1) * 1000;
      total += cur;
      cur = 0;
      hit = true;
    } else if (Object.prototype.hasOwnProperty.call(WORD_MAP, tok)) {
      const val = WORD_MAP[tok];
      if (val >= 100) {
        total += cur + val;
        cur = 0;
      } else {
        cur += val;
      }
      hit = true;
    }
  }
  total += cur;
  return hit ? total : null;
}

function normalizePayday(text: string): string {
  const lower = text.toLowerCase();
  if (/saturday|shanivar|sanichar|शनिवार|சனிக்கிழமை|சனி/i.test(lower)) {
    return 'Saturday';
  }
  if (/sunday|ravivar|itvar|रविवार|ஞாயிறு|ஞாயிற்றுக்கிழமை/i.test(lower)) {
    return 'Sunday';
  }
  if (/monday|somvar|सोमवार|திங்கள்|திங்கட்கிழமை/i.test(lower)) {
    return 'Monday';
  }
  if (/tuesday|mangalvar|मंगलवार|செவ்வாய்/i.test(lower)) {
    return 'Tuesday';
  }
  if (/wednesday|budhvar|बुधवार|புதன்/i.test(lower)) {
    return 'Wednesday';
  }
  if (/thursday|guruvar|बृहस्पतिवार|गुरुवार|வியாழன்/i.test(lower)) {
    return 'Thursday';
  }
  if (/friday|shukravar|शुक्रवार|வெள்ளி|வெள்ளிக்கிழமை/i.test(lower)) {
    return 'Friday';
  }
  if (/1st|first of|pehli tareekh|पहली तारीख|முதல் தேதி/i.test(lower)) {
    return '1st of month';
  }
  if (/end of work|completion|kaam khatam|काम खत्म|வேலை முடிந்ததும்/i.test(lower)) {
    return 'End of work';
  }
  if (/daily|rozana|हर दिन|தினமும்/i.test(lower)) {
    return 'Daily';
  }
  if (/weekly|every week|हर हफ्ते|வாரந்தோறும்/i.test(lower)) {
    return 'Weekly';
  }
  return '';
}

const DAYS_PHRASE_REGEX =
  /(\b\d{1,3}\b|\b(?:ek|do|teen|chaar|char|paanch|panch|chhe|che|saat|aath|das|barah|pandrah|bees|tees|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|thirty)\b|ஒரு|இரண்டு|மூன்று|நான்கு|ஐந்து|ஆறு|ஏழு|எட்டு|ஒன்பது|பத்து|பன்னிரண்டு|பதினைந்து|இருபது|முப்பது|एक|दो|तीन|चार|पांच|पाँच|छह|सात|आठ|नौ|दस|बारह|पंद्रह|बीस|तीस)\s*(?:days?|din|दिन|நாள்|நாட்கள்)/i;

const ADV_INLINE_BEFORE_REGEX =
  /((?:\b\d{1,6}\b|\b(?:ek|do|teen|chaar|char|paanch|panch|one|two|three|four|five)\s+(?:hazaar|hazar|sau|so|thousand|hundred)\b|(?:एक|दो|तीन|चार|पांच|पाँच)\s+(?:हज़ार|हजार|सौ)|हज़ार|हजार|ஆயிரம்|இரண்டாயிரம்|மூவாயிரம்)\s*(?:rupaye|rupees|rs\.?|₹|रुपये|ரூபாய்)?\s*(?:advance|munpanam|peshgi|முன்பணம்|एडवांस|पेशगी))/i;

const ADV_INLINE_AFTER_REGEX =
  /((?:advance|munpanam|peshgi|முன்பணம்|एडवांस|पेशगी)\s*(?:of|:|is)?\s*(?:rs\.?|₹)?\s*(?:\b\d{1,6}\b|\b(?:ek|do|teen|chaar|char|paanch|panch|one|two|three|four|five)\s+(?:hazaar|hazar|sau|so|thousand|hundred)\b|(?:एक|दो|तीन|चार|पांच|पाँच)\s+(?:हज़ार|हजार|सौ)|இரண்டாயிரம்|ஆயிரம்|மூவாயிரம்))/i;

const ZERO_ADV_REGEX =
  /(?:no\s+advance|zero\s+advance|without\s+advance|\b0\s*(?:rupees|rs\.?|₹)?\s*advance|कोई\s+एडवांस\s+नहीं|एडवांस\s+नहीं|முன்பணம்\s+இல்லை)/i;

export function parseUtteranceFacts(utterance: string): ParsedUtteranceFacts {
  const text = utterance.trim();

  // 1. Days
  let days: number | null = null;
  const daysMatch = text.match(DAYS_PHRASE_REGEX);
  if (daysMatch) {
    days = parseCompactNumber(daysMatch[1]);
  }

  // 2. Advance (extract first so single-clause utterances without commas still parse rate accurately)
  let advance: number | null = null;
  const clauses = text.split(/[,;|।.]/);
  for (const clause of clauses) {
    if (/(?:advance|munpanam|peshgi|முன்பணம்|एडवांस|पेशगी)/i.test(clause)) {
      if (ZERO_ADV_REGEX.test(clause)) {
        advance = 0;
      } else {
        const inlineBefore = clause.match(ADV_INLINE_BEFORE_REGEX);
        const inlineAfter = clause.match(ADV_INLINE_AFTER_REGEX);
        const advSlice = inlineBefore?.[1] || inlineAfter?.[1] || clause;
        const val = parseCompactNumber(advSlice);
        if (val !== null) advance = val;
      }
      break;
    }
  }

  // 3. Rate & Rate Unit (per_day vs per_month)
  let rate: number | null = null;
  let rateUnit: RateUnit = 'unknown';

  const unitPerMonthRegex =
    /(?:per\s+month|a\s+month|monthly|every\s+month|\/month|\/mo|prati\s+maah|mahine\s+ka|mahina|प्रति\s*माह|महीने\s*का|महीना|மாதம்|மாதத்திற்கு)/i;
  const unitPerDayRegex =
    /(?:per\s+day|a\s+day|daily|every\s+day|\/day|roz|rozana|dihadi|प्रति\s*दिन|रोज़|रोज|दिहाड़ी|தினம்|நாள்\s*ஒன்றுக்கு|ஒரு\s*நாளுக்கு|రోజుకు|দিনে)/i;

  for (const clause of clauses) {
    // Strip advance sub-phrase instead of skipping entire clause (handles comma-free sentences)
    const isPureAdvClause =
      /(?:advance|munpanam|peshgi|முன்பணம்|एडवांस|पेशगी)/i.test(clause) &&
      !unitPerDayRegex.test(clause) &&
      !unitPerMonthRegex.test(clause);
    if (isPureAdvClause) continue;

    const strippedClause = clause
      .replace(ZERO_ADV_REGEX, ' ')
      .replace(ADV_INLINE_BEFORE_REGEX, ' ')
      .replace(ADV_INLINE_AFTER_REGEX, ' ')
      .replace(new RegExp(DAYS_PHRASE_REGEX.source, 'gi'), ' ');

    const hasUnitDay = unitPerDayRegex.test(strippedClause);
    const hasUnitMonth = unitPerMonthRegex.test(strippedClause);

    if (
      hasUnitDay ||
      hasUnitMonth ||
      /(?:rs\.?|₹|rupees|rupaye|रुपये|ரூபாய்|రూపాయలు|টাকা)/i.test(strippedClause)
    ) {
      const val = parseCompactNumber(strippedClause);
      if (val !== null && val > 10) {
        rate = val;
        if (hasUnitMonth) rateUnit = 'per_month';
        else if (hasUnitDay) rateUnit = 'per_day';
        break;
      }
    }
  }

  // Fallback global unit check if rate found without unit inside clause
  if (rateUnit === 'unknown') {
    if (unitPerMonthRegex.test(text)) rateUnit = 'per_month';
    else if (unitPerDayRegex.test(text)) rateUnit = 'per_day';
  }

  // 4. Payday
  const payday = normalizePayday(text);

  return { rate, rateUnit, days, advance, payday };
}

export function checkDealDrift(
  sourceText: string,
  translatedText: string
): DriftCheckFinding[] {
  const src = parseUtteranceFacts(sourceText);
  const tr = parseUtteranceFacts(translatedText);
  const findings: DriftCheckFinding[] = [];

  if (
    src.rateUnit !== 'unknown' &&
    tr.rateUnit !== 'unknown' &&
    src.rateUnit !== tr.rateUnit
  ) {
    findings.push({
      field: 'Rate Unit',
      sourceValue: src.rateUnit === 'per_day' ? 'Per day' : 'Per month',
      translatedValue: tr.rateUnit === 'per_day' ? 'Per day' : 'Per month',
      reason: `Unit changed from ${src.rateUnit.replace('_', ' ')} to ${tr.rateUnit.replace('_', ' ')}`,
    });
  }

  if (src.rate !== null && tr.rate !== null && src.rate !== tr.rate) {
    findings.push({
      field: 'Wage Rate',
      sourceValue: `₹${src.rate}`,
      translatedValue: `₹${tr.rate}`,
      reason: `Rate changed from ₹${src.rate} to ₹${tr.rate}`,
    });
  }

  if (src.days !== null && tr.days !== null && src.days !== tr.days) {
    findings.push({
      field: 'Work Days',
      sourceValue: `${src.days} days`,
      translatedValue: `${tr.days} days`,
      reason: `Days changed from ${src.days} to ${tr.days}`,
    });
  }

  if (src.advance !== null && tr.advance !== null && src.advance !== tr.advance) {
    findings.push({
      field: 'Advance',
      sourceValue: `₹${src.advance}`,
      translatedValue: `₹${tr.advance}`,
      reason: `Advance changed from ₹${src.advance} to ₹${tr.advance}`,
    });
  }

  if (src.payday && tr.payday && src.payday !== tr.payday) {
    findings.push({
      field: 'Payday',
      sourceValue: src.payday,
      translatedValue: tr.payday,
      reason: `Payday shifted from ${src.payday} to ${tr.payday}`,
    });
  }

  return findings;
}

export function evaluateDriftLabDataset(
  cases: DriftLabCase[]
): {
  results: DriftLabResult[];
  plantedCount: number;
  caughtCount: number;
  missedCount: number;
  falseAlarmCount: number;
  cleanPassCount: number;
} {
  let plantedCount = 0;
  let caughtCount = 0;
  let missedCount = 0;
  let falseAlarmCount = 0;
  let cleanPassCount = 0;

  const results: DriftLabResult[] = cases.map((caseItem) => {
    const findings = checkDealDrift(caseItem.sourceText, caseItem.handTranslation);
    const caught = findings.length > 0;
    const hasPlanted = caseItem.plantedError !== 'none';

    let outcome: DriftLabResult['outcome'];
    if (hasPlanted) {
      plantedCount += 1;
      if (caught) {
        caughtCount += 1;
        outcome = 'caught';
      } else {
        missedCount += 1;
        outcome = 'missed';
      }
    } else {
      if (caught) {
        falseAlarmCount += 1;
        outcome = 'false_alarm';
      } else {
        cleanPassCount += 1;
        outcome = 'clean_pass';
      }
    }

    return {
      caseItem,
      caught,
      findings,
      outcome,
    };
  });

  return {
    results,
    plantedCount,
    caughtCount,
    missedCount,
    falseAlarmCount,
    cleanPassCount,
  };
}
