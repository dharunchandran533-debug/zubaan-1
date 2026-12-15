import { AgreementTerms } from '../types';

const WORD_NUMBERS: Record<string, number> = {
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
  chhah: 6,
  six: 6,
  saat: 7,
  sat: 7,
  seven: 7,
  aath: 8,
  ath: 8,
  eight: 8,
  nau: 9,
  nine: 9,
  das: 10,
  dus: 10,
  ten: 10,
  gyarah: 11,
  eleven: 11,
  barah: 12,
  twelve: 12,
  fourteen: 14,
  pandrah: 15,
  fifteen: 15,
  eighteen: 18,
  bees: 20,
  bis: 20,
  twenty: 20,
  pachees: 25,
  tees: 30,
  tis: 30,
  thirty: 30,
  pachas: 50,
  fifty: 50,
  // Tamil number words (Unicode & transliterated)
  'இல்லை': 0,
  'பூஜ்ஜியம்': 0,
  'ஒரு': 1,
  'ஒன்று': 1,
  onru: 1,
  'இரண்டு': 2,
  irandu: 2,
  'மூன்று': 3,
  'நான்கு': 4,
  'ஐந்து': 5,
  aindhu: 5,
  'ஆறு': 6,
  'ஏழு': 7,
  'எட்டு': 8,
  'ஒன்பது': 9,
  'பத்து': 10,
  paththu: 10,
  'பன்னிரண்டு': 12,
  'பதினைந்து': 15,
  'இருபது': 20,
  iruvathu: 20,
  iruvadhu: 20,
  'முப்பது': 30,
  muppathu: 30,
  'நானூறு': 400,
  naanooru: 400,
  'ஐந்நூறு': 500,
  ainnooru: 500,
  'ஆறுநூறு': 600,
  aarunooru: 600,
  'எழுநூறு': 700,
  'எண்ணூறு': 800,
  ennooru: 800,
  'தொள்ளாயிரம்': 900,
  'ஆயிரம்': 1000,
  aayiram: 1000,
  'இரண்டாயிரம்': 2000,
  irandayiram: 2000,
  'மூவாயிரம்': 3000,
  // Hindi Devanagari number words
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
  'पचास': 50,
};

function parsePhraseNumber(phrase: string, allowZero = false): number | null {
  const clean = phrase.toLowerCase().replace(/[,₹.]/g, '').trim();
  const digitMatch = clean.match(/\b(\d{1,6})\b/);
  if (digitMatch) {
    const parsed = parseInt(digitMatch[1], 10);
    return allowZero || parsed > 0 ? parsed : null;
  }

  const tokens = clean.split(/\s+/);
  let total = 0;
  let current = 0;
  let matched = false;

  for (const t of tokens) {
    if (WORD_NUMBERS[t] !== undefined) {
      current += WORD_NUMBERS[t];
      matched = true;
    } else if (t === 'sau' || t === 'so' || t === 'सौ' || t === 'hundred' || t === 'நூறு') {
      current = (current || 1) * 100;
      matched = true;
    } else if (
      t === 'hazaar' ||
      t === 'hazar' ||
      t === 'हजार' ||
      t === 'हज़ार' ||
      t === 'thousand' ||
      t === 'ஆயிரம்'
    ) {
      current = (current || 1) * 1000;
      total += current;
      current = 0;
      matched = true;
    }
  }
  total += current;
  if (!matched) return null;
  return allowZero || total > 0 ? total : null;
}

const DAYS_NUMBER_TOKEN =
  '(?:\\b\\d{1,3}\\b|\\b(?:ek|do|teen|chaar|char|paanch|panch|chhe|che|saat|sat|aath|ath|nau|das|dus|gyarah|barah|pandrah|bees|bis|pachees|tees|tis|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fourteen|fifteen|eighteen|twenty|thirty|paththu|iruvathu|iruvadhu|muppathu)\\b|ஒரு|இரண்டு|மூன்று|நான்கு|ஐந்து|ஆறு|ஏழு|எட்டு|ஒன்பது|பத்து|பன்னிரண்டு|பதினைந்து|இருபது|முப்பது|एक|दो|तीन|चार|पांच|पाँच|छह|सात|आठ|नौ|दस|बारह|पंद्रह|बीस|तीस)';

const RATE_AMOUNT_TOKEN =
  '(?:\\b\\d{2,5}\\b|\\b(?:ek|do|teen|chaar|char|paanch|panch|chhe|che|saat|sat|aath|ath|nau|das|one|two|three|four|five|six|seven|eight|nine|ten)\\s+(?:sau|so|hundred)\\b|(?:एक|दो|तीन|चार|पांच|पाँच|छह|सात|आठ|नौ)\\s+सौ|\\b(?:sau|so|hundred)\\b|நானூறு|ஐந்நூறு|ஆறுநூறு|எழுநூறு|எண்ணூறு|தொள்ளாயிரம்|ஆயிரம்|\\b(?:ennooru|aarunooru|ainnooru|naanooru|aayiram)\\b)';

export function extractTermsFromTranscript(
  rawText: string,
  existing?: Partial<AgreementTerms>
): AgreementTerms {
  const text = rawText.toLowerCase();
  const result: AgreementTerms = {
    workType: existing?.workType || '',
    place: existing?.place || '',
    dailyRate: existing?.dailyRate ?? null,
    days: existing?.days ?? null,
    advance: existing?.advance ?? null,
    payday: existing?.payday || '',
    timings: existing?.timings || '',
    totalExpectedPay: existing?.totalExpectedPay ?? null,
  };

  const timingMatch = rawText.match(
    /\b(\d{1,2}(?::\d{2})?\s*(?:am|pm)\s*(?:-|to|–)\s*\d{1,2}(?::\d{2})?\s*(?:am|pm)(?:\s*\([^)]+\))?)/i
  );
  if (timingMatch) {
    result.timings = timingMatch[1].trim();
  }

  // 1. Days
  const daysRegex = new RegExp(
    `(${DAYS_NUMBER_TOKEN}(?:\\s+${DAYS_NUMBER_TOKEN})?)\\s*(?:din|days?|day|naal|நாள்|நாட்கள்|दिन|rojulu)`,
    'i'
  );
  const daysMatch = text.match(daysRegex);
  if (daysMatch) {
    const val = parsePhraseNumber(daysMatch[1]);
    if (val) result.days = val;
  }

  // 2. Advance (extract before daily rate so advance numbers are excluded from rate matching)
  const zeroAdvRegex =
    /(?:no\s+advance|zero\s+advance|without\s+advance|\b0\s*(?:rupees|rs\.?|₹)?\s*advance|कोई\s+एडवांस\s+नहीं|एडवांस\s+नहीं|முன்பணம்\s+இல்லை)/i;
  const advBeforeRegex =
    /((?:\b\d{1,6}\b|\b(?:ek|do|teen|chaar|char|paanch|panch|chhe|che|saat|aath|nau|das|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:hazaar|hazar|sau|so|thousand|hundred)\b|(?:एक|दो|तीन|चार|पांच|पाँच)\s+(?:हज़ार|हजार|सौ)|\bhazaar\b|\bhazar\b|हज़ार|हजार|ஆயிரம்|இரண்டாயிரம்|மூவாயிரம்|\birandayiram\b|\baayiram\b)\s*)\s*(?:rupaye|rupees|rs\.?|₹|रुपये|ரூபாய்)?\s*(?:advance|peshgi|munpanam|முன்பணம்|एडवांस|पेशगी)/i;
  const advAfterRegex =
    /(?:advance|peshgi|munpanam|முன்பணம்|एडवांस|पेशगी)\s*(?:of|:|is)?\s*(?:rs\.?|₹)?\s*((?:\b\d{1,6}\b|\b(?:ek|do|teen|chaar|char|paanch|panch|one|two|three|four|five)\s+(?:hazaar|hazar|sau|so|thousand|hundred)\b|(?:एक|दो|तीन|चार|पांच|पाँच)\s+(?:हज़ार|हजार|सौ)|இரண்டாயிரம்|ஆயிரம்|மூவாயிரம்|\birandayiram\b|\baayiram\b))/i;

  let textWithoutAdvAndDays = text;
  if (daysMatch) {
    textWithoutAdvAndDays = textWithoutAdvAndDays.replace(daysMatch[0], ' ');
  }

  if (zeroAdvRegex.test(text)) {
    result.advance = 0;
    textWithoutAdvAndDays = textWithoutAdvAndDays.replace(zeroAdvRegex, ' ');
  } else {
    const advMatch = text.match(advBeforeRegex);
    if (advMatch) {
      const val = parsePhraseNumber(advMatch[1], true);
      if (val !== null) result.advance = val;
      textWithoutAdvAndDays = textWithoutAdvAndDays.replace(advMatch[0], ' ');
    } else {
      const advAfter = text.match(advAfterRegex);
      if (advAfter) {
        const parsed = parsePhraseNumber(advAfter[1], true);
        if (parsed !== null) result.advance = parsed;
        textWithoutAdvAndDays = textWithoutAdvAndDays.replace(advAfter[0], ' ');
      }
    }
  }

  // 3. Daily rate (operate on text without matched days/advance phrases)
  const prefixRateRegex = new RegExp(
    `(?:தினம்|நாள்\\s*ஒன்றுக்கு|ஒரு\\s*நாளுக்கு|daily|per\\s*day|rozana|प्रति\\s*दिन|रोज़)\\s*(?:rs\\.?|₹)?\\s*(${RATE_AMOUNT_TOKEN})\\s*(?:rupaye|rupees|rs\\.?|रुपये|ரூபாய்)?`,
    'i'
  );
  const suffixRateRegex = new RegExp(
    `(?:rs\\.?|₹)?\\s*(${RATE_AMOUNT_TOKEN})\\s*(?:rupaye|rupees|rs\\.?|रुपये|ரூபாய்)?\\s*(?:roz|per\\s*day|daily|rozana|dihadi|a\\s*day|\/day|प्रति\\s*दिन|रोज़|रोज|दिहाड़ी|தினம்|நாள்\\s*ஒன்றுக்கு|சம்பளம்)`,
    'i'
  );
  const currencyRateRegex = new RegExp(
    `(?:rs\\.?|₹)\\s*(${RATE_AMOUNT_TOKEN})|(${RATE_AMOUNT_TOKEN})\\s*(?:rupaye|rupees|रुपये|ரூபாய்)`,
    'i'
  );

  const prefixMatch = textWithoutAdvAndDays.match(prefixRateRegex);
  const suffixMatch = textWithoutAdvAndDays.match(suffixRateRegex);
  const currencyMatch = textWithoutAdvAndDays.match(currencyRateRegex);

  if (prefixMatch) {
    const val = parsePhraseNumber(prefixMatch[1]);
    if (val && val > 10) result.dailyRate = val;
  }
  if (!result.dailyRate && suffixMatch) {
    const val = parsePhraseNumber(suffixMatch[1]);
    if (val && val > 10) result.dailyRate = val;
  }
  if (!result.dailyRate && currencyMatch) {
    const val = parsePhraseNumber(currencyMatch[1] || currencyMatch[2] || '');
    if (val && val > 10) result.dailyRate = val;
  }

  // 4. Payday
  if (/shanivar|saturday|sanichar|शनिवार|சனிக்கிழமை|சனி/i.test(text)) result.payday = 'Every Saturday';
  else if (/ravivar|itvar|sunday|रविवार|ஞாயிறு/i.test(text)) result.payday = 'Every Sunday';
  else if (/somvar|monday|सोमवार|திங்கள்/i.test(text)) result.payday = 'Every Monday';
  else if (/mangalvar|tuesday|मंगलवार|செவ்வாய்/i.test(text)) result.payday = 'Every Tuesday';
  else if (/budhvar|wednesday|बुधवार|புதன்/i.test(text)) result.payday = 'Every Wednesday';
  else if (/guruvar|thursday|गुरुवार|வியாழன்/i.test(text)) result.payday = 'Every Thursday';
  else if (/shukravar|friday|शुक्रवार|வெள்ளி/i.test(text)) result.payday = 'Every Friday';
  else if (/pehli tareekh|1st|first of|पहली तारीख|முதல் தேதி/i.test(text)) result.payday = '1st of every month';
  else if (/hafta|weekly|every week|हर हफ्ते|வாரம்|வாரந்தோறும்/i.test(text)) result.payday = 'Weekly';
  else if (/mahine|monthly|every month|महीने|மாதம்/i.test(text)) result.payday = 'Monthly';
  else if (/roz|daily|தினமும்/i.test(text) && /paisa|pay|संप|பணம்|சம்பளம்/i.test(text) && !result.payday) {
    result.payday = 'Daily';
  }

  // 5. Work type
  if (/rajmistri|mason|masonry|brick|cement|construction|building|mistri|மேஸ்திரி|கட்டுமான|मिस्त्री/i.test(text)) {
    result.workType = 'Construction Masonry';
  } else if (/paint|rang|putai|பெயிண்ட்|पेंट/i.test(text)) {
    result.workType = 'Painting';
  } else if (/ghar ka kaam|cooking|clean|jhadoo|pocha|domestic|maid|வீட்டு வேலை|சமையல்|घरेलू/i.test(text)) {
    result.workType = 'Cooking & Cleaning';
  } else if (/plumb|pipe|nal|பிளம்பிங்|प्लंबिंग/i.test(text)) {
    result.workType = 'Plumbing';
  } else if (/electric|bijli|wiring|எலக்ட்ரிக்கல்|बिजली/i.test(text)) {
    result.workType = 'Electrical work';
  } else if (/carpenter|wood|furniture|தச்சர்|बढ़ई/i.test(text)) {
    result.workType = 'Carpentry';
  } else if (/loading|utha|samaan|helper|mazdoor|உதவியாளர்|मजदूर/i.test(text)) {
    result.workType = 'Site Helper / Loading';
  }

  // 6. Place
  if (/சோழிங்கநல்லூர்|sholinganallur|ஓ\.எம்\.ஆர்|omr/i.test(text)) {
    result.place = 'OMR Sholinganallur, Chennai';
  } else if (/taramani|தரமணி/i.test(text)) {
    result.place = 'OMR Taramani, Chennai';
  } else if (/perungudi|பெருங்குடி/i.test(text)) {
    result.place = 'OMR Perungudi, Chennai';
  } else if (/silk board/i.test(text)) {
    result.place = 'Silk Board Naka';
  } else if (/indiranagar|indira nagar/i.test(text)) {
    result.place = 'Indiranagar';
  } else {
    const placeRegex = /(?:at|in|near|jagah|site)\s+([a-z][a-z0-9\s]{2,28})(?:,|\.|$)/i;
    const placeMatch = rawText.match(placeRegex);
    if (placeMatch && !result.place) {
      const candidate = placeMatch[1].trim();
      const looksLikeRateOrDuration =
        /\b(?:rupees?|rs|roz|daily|per\s+day|per\s+month|days?|din|advance|paid|saturday|sunday|monday|tuesday|wednesday|thursday|friday)\b/i.test(
          candidate
        );
      if (candidate && !/^\d+$/.test(candidate) && !looksLikeRateOrDuration) {
        result.place = candidate.replace(/\b\w/g, (c) => c.toUpperCase());
      }
    } else if (/naka/i.test(text) && !result.place) {
      result.place = 'Labour Naka Site';
    }
  }

  // 7. Total expected pay
  if (result.dailyRate && result.days) {
    result.totalExpectedPay = result.dailyRate * result.days;
  }

  return result;
}

export function getFirstMissingField(
  terms: AgreementTerms
): keyof Pick<AgreementTerms, 'workType' | 'place' | 'dailyRate' | 'days' | 'advance' | 'payday'> | null {
  if (!terms.workType.trim()) return 'workType';
  if (!terms.place.trim()) return 'place';
  if (!terms.dailyRate || terms.dailyRate <= 0) return 'dailyRate';
  if (!terms.days || terms.days <= 0) return 'days';
  if (terms.advance === null || terms.advance < 0) return 'advance';
  if (!terms.payday.trim()) return 'payday';
  return null;
}
