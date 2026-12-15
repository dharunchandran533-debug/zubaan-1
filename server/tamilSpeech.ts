/**
 * Pure-Tamil Backend Speech Translation & Pre-Translated Audio Catalog.
 *
 * Every hearable Tamil prompt, screen guide, IVR menu, error alert,
 * agreement summary, and dynamic card in Zubaan is resolved exclusively
 * here on the backend so the speaker icon NEVER reads mixed English words
 * when presenting in Tamil.
 */

export type TamilSpeechParams = Record<
  string,
  string | number | boolean | null | undefined
>;

export interface ResolvedTamilSpeech {
  tamilText: string;
  source: 'catalog' | 'exact' | 'pattern' | 'translated';
  key?: string;
}

// ---------------------------------------------------------------------------
// 1. Pure Tamil Number-to-Words Converter (Indian Numbering System)
// ---------------------------------------------------------------------------

const TAMIL_DIGITS = [
  'பூஜ்ஜியம்',
  'ஒன்று',
  'இரண்டு',
  'மூன்று',
  'நான்கு',
  'ஐந்து',
  'ஆறு',
  'ஏழு',
  'எட்டு',
  'ஒன்பது',
];

const TAMIL_TEENS = [
  'பத்து',
  'பதினொன்று',
  'பன்னிரண்டு',
  'பதின்மூன்று',
  'பதினான்கு',
  'பதினைந்து',
  'பதினாறு',
  'பதினேழு',
  'பதினெட்டு',
  'பத்தொன்பது',
];

const TAMIL_TENS_STANDALONE = [
  '',
  'பத்து',
  'இருபது',
  'முப்பது',
  'நாற்பது',
  'ஐம்பது',
  'அறுபது',
  'எழுபது',
  'எண்பது',
  'தொண்ணூறு',
];

const TAMIL_TENS_PREFIX = [
  '',
  '',
  'இருபத்து',
  'முப்பத்து',
  'நாற்பத்து',
  'ஐம்பத்து',
  'அறுபத்து',
  'எழுபத்து',
  'எண்பத்து',
  'தொண்ணூற்று',
];

const TAMIL_HUNDREDS_STANDALONE = [
  '',
  'நூறு',
  'இருநூறு',
  'முன்னூறு',
  'நானூறு',
  'ஐந்நூறு',
  'அறுநூறு',
  'எழுநூறு',
  'எண்ணூறு',
  'தொள்ளாயிரம்',
];

const TAMIL_HUNDREDS_PREFIX = [
  '',
  'நூற்று',
  'இருநூற்று',
  'முன்னூற்று',
  'நானூற்று',
  'ஐந்நூற்று',
  'அறுநூற்று',
  'எழுநூற்று',
  'எண்ணூற்று',
  'தொள்ளாயிரத்து',
];

function belowHundredToTamil(n: number): string {
  if (n < 10) return TAMIL_DIGITS[n] || '';
  if (n < 20) return TAMIL_TEENS[n - 10] || '';
  const t = Math.floor(n / 10);
  const u = n % 10;
  if (u === 0) return TAMIL_TENS_STANDALONE[t];
  return `${TAMIL_TENS_PREFIX[t]} ${TAMIL_DIGITS[u]}`;
}

function belowThousandToTamil(n: number): string {
  if (n < 100) return belowHundredToTamil(n);
  const h = Math.floor(n / 100);
  const rem = n % 100;
  if (rem === 0) return TAMIL_HUNDREDS_STANDALONE[h];
  return `${TAMIL_HUNDREDS_PREFIX[h]} ${belowHundredToTamil(rem)}`;
}

function thousandPhrase(thousands: number, hasRemainder: boolean): string {
  if (thousands === 1) return hasRemainder ? 'ஆயிரத்து' : 'ஆயிரம்';
  if (thousands === 2) return hasRemainder ? 'இரண்டாயிரத்து' : 'இரண்டாயிரம்';
  if (thousands === 3) return hasRemainder ? 'மூவாயிரத்து' : 'மூவாயிரம்';
  if (thousands === 4) return hasRemainder ? 'நான்காயிரத்து' : 'நான்காயிரம்';
  if (thousands === 5) return hasRemainder ? 'ஐந்தாயிரத்து' : 'ஐந்தாயிரம்';
  if (thousands === 6) return hasRemainder ? 'ஆறாயிரத்து' : 'ஆறாயிரம்';
  if (thousands === 7) return hasRemainder ? 'ஏழாயிரத்து' : 'ஏழாயிரம்';
  if (thousands === 8) return hasRemainder ? 'எட்டாயிரத்து' : 'எட்டாயிரம்';
  if (thousands === 9) return hasRemainder ? 'ஒன்பதாயிரத்து' : 'ஒன்பதாயிரம்';
  if (thousands === 10) return hasRemainder ? 'பத்தாயிரத்து' : 'பத்தாயிரம்';
  return `${belowHundredToTamil(thousands)} ${hasRemainder ? 'ஆயிரத்து' : 'ஆயிரம்'}`;
}

export function numberToTamilWords(input: number | string): string {
  const num =
    typeof input === 'number'
      ? input
      : Number(String(input).replace(/,/g, '').trim());
  if (!Number.isFinite(num)) return '';
  if (num < 0) return `கழித்தல் ${numberToTamilWords(Math.abs(num))}`;

  const rounded = Math.round(num * 100) / 100;
  const intPart = Math.floor(rounded);
  const decStr =
    rounded % 1 !== 0 ? rounded.toFixed(2).split('.')[1].replace(/0+$/, '') : '';

  const parts: string[] = [];
  if (intPart === 0) {
    parts.push('பூஜ்ஜியம்');
  } else {
    let rem = intPart;
    const crores = Math.floor(rem / 10_000_000);
    rem %= 10_000_000;
    const lakhs = Math.floor(rem / 100_000);
    rem %= 100_000;
    const thousands = Math.floor(rem / 1_000);
    rem %= 1_000;

    if (crores > 0) {
      parts.push(
        crores === 1
          ? rem > 0 || lakhs > 0 || thousands > 0
            ? 'ஒரு கோடியே'
            : 'ஒரு கோடி'
          : `${numberToTamilWords(crores)} ${
              rem > 0 || lakhs > 0 || thousands > 0 ? 'கோடியே' : 'கோடி'
            }`
      );
    }
    if (lakhs > 0) {
      const more = thousands > 0 || rem > 0;
      parts.push(
        lakhs === 1
          ? more
            ? 'ஒரு லட்சத்து'
            : 'ஒரு லட்சம்'
          : `${belowHundredToTamil(lakhs)} ${more ? 'லட்சத்து' : 'லட்சம்'}`
      );
    }
    if (thousands > 0) {
      parts.push(thousandPhrase(thousands, rem > 0));
    }
    if (rem > 0) {
      parts.push(belowThousandToTamil(rem));
    }
  }

  if (decStr) {
    const decWords = decStr
      .split('')
      .map((d) => TAMIL_DIGITS[Number(d)] || '')
      .filter(Boolean)
      .join(' ');
    return `${parts.join(' ')} புள்ளி ${decWords}`.trim();
  }
  return parts.join(' ').trim();
}

export function digitsToSpokenTamil(code: string): string {
  const digits = String(code || '').replace(/\D/g, '');
  if (!digits) return '';
  return digits
    .split('')
    .map((d) => TAMIL_DIGITS[Number(d)] || '')
    .filter(Boolean)
    .join(', ');
}

// ---------------------------------------------------------------------------
// 2. Domain Phrase, Name, Place, Work-Type & Term Dictionary (Pure Tamil)
// ---------------------------------------------------------------------------

const PHRASE_REPLACEMENTS: Array<[RegExp, string]> = [
  // Multi-word domain phrases & sentences first
  [/OMR\s+Sholinganallur,?\s*Chennai/gi, 'சென்னை சோழிங்கநல்லூர் பழைய மகாபலிபுரம் சாலை'],
  [/Sholinganallur,?\s*Chennai/gi, 'சென்னை சோழிங்கநல்லூர்'],
  [/OMR\s+Sholinganallur/gi, 'சோழிங்கநல்லூர் பழைய மகாபலிபுரம் சாலை'],
  [/Sector\s+62,?\s*Noida/gi, 'நொய்டா பகுதி அறுபத்திரண்டு'],
  [/Construction\s+Masonry/gi, 'கட்டுமானக் கொத்தனார் வேலை'],
  [/Construction\s+Helper/gi, 'கட்டுமான உதவி வேலை'],
  [/House\s+Painting/gi, 'வீடு வண்ணம் தீட்டும் வேலை'],
  [/Interior\s+Painting/gi, 'உள் சுவர் வண்ணம் தீட்டும் வேலை'],
  [/Domestic\s+Helper/gi, 'வீட்டு உதவிப் பணி'],
  [/Domestic\s+Work/gi, 'வீட்டுப் பணி'],
  [/Tile\s+Laying/gi, 'தரை ஓடு பதிக்கும் வேலை'],
  [/Plumbing\s+Work/gi, 'குழாய் பழுதுபார்க்கும் வேலை'],
  [/Electrical\s+Work/gi, 'மின்சார வேலை'],
  [/Carpentry\s+Work/gi, 'தச்சு வேலை'],
  [/Daily\s+Wage\s+Work/gi, 'தினக்கூலி வேலை'],
  [/Work\s+Agreement/gi, 'வேலை ஒப்பந்தம்'],
  [/Active\s+Contractor/gi, 'தற்போதைய ஒப்பந்ததாரர்'],
  [/Active\s+Period/gi, 'நடப்பு காலம்'],
  [/Back-?Translation\s+Drift\s+Lab/gi, 'பின் மொழிபெயர்ப்பு பிழை ஆய்வுக்கூடம்'],
  [/Drift\s+Lab/gi, 'பிழை ஆய்வுக்கூடம்'],
  [/Vector\s+DB\s+Search/gi, 'அறிவுத் தேடல்'],
  [/Vector\s+DB/gi, 'அறிவுத் தேடல் தொகுப்பு'],
  [/FinTech\s+Ledger/gi, 'நிதி கூலிப் பதிவேடு'],
  [/Wage\s+Ledger/gi, 'கூலிப் பதிவேடு'],
  [/Proof\s+of\s+Earnings/gi, 'வருமானச் சான்று'],
  [/Work-?Days\s+Certificate/gi, 'வேலை நாட்கள் சான்றிதழ்'],
  [/Legal-?Aid\s+Helper\s+Desk/gi, 'இலவச சட்ட உதவி மையம்'],
  [/Legal-?Aid\s+Desk/gi, 'இலவச சட்ட உதவி மையம்'],
  [/Helper\s+Desk/gi, 'உதவி மையம்'],
  [/Keypad\s+Mode/gi, 'பொத்தான் தொலைபேசி முறை'],
  [/Feature\s+Phone/gi, 'பொத்தான் தொலைபேசி'],
  [/Toll-?Free\s+IVR\s+Simulation/gi, 'கட்டணமில்லா தொலைபேசி குரல் சேவை மாதிரி'],
  [/IVR\s+Simulation/gi, 'தொலைபேசி குரல் சேவை மாதிரி'],
  [/Read-?Only/gi, 'படிக்க மட்டும்'],
  [/No\s+credit\s+score\.?\s*The\s+lender\s+decides\.?/gi, 'கடன் மதிப்பெண் இல்லை. கடன் முடிவை கடன் வழங்குநரே எடுப்பார்.'],
  [/Recorded,?\s*not\s+verified/gi, 'பதிவானது, வங்கி சரிபார்க்கப்படாதது'],
  [/Simulated\.?\s*Not\s+bank\s+verified\.?/gi, 'இது மாதிரி கணக்கு மட்டுமே, வங்கி சரிபார்க்கப்பட்டதல்ல.'],
  [/Offline\s+cash\s*[—–-]\s*not\s+a\s+bank\s+transaction/gi, 'நேரடி ரொக்கப் பணம், வங்கிப் பரிவர்த்தனை அல்ல'],
  [/Confirmed\s+Record/gi, 'உறுதி செய்யப்பட்ட பதிவு'],
  [/Strong\s+assurance/gi, 'வலுவான உறுதிப்பாடு'],
  [/Verified\s+assurance/gi, 'சரிபார்க்கப்பட்ட உறுதிப்பாடு'],
  [/Basic\s+assurance/gi, 'அடிப்படை உறுதிப்பாடு'],
  [/SHA-?256/gi, 'பாதுகாப்பு முத்திரை'],
  [/UPI\s+PINs?/gi, 'மின்னணுப் பணப்பரிமாற்ற இரகசிய எண்'],
  [/Bank\s+PINs?/gi, 'வங்கி இரகசிய எண்'],
  [/Bank\s+Passbook/gi, 'வங்கி கணக்குப் புத்தகம்'],
  [/Voter\s+ID/gi, 'வாக்காளர் அடையாள அட்டை'],
  [/Aadhaar\s+Card/gi, 'ஆதார் அட்டை'],
  [/Aadhaar/gi, 'ஆதார்'],
  [/e-?Shram/gi, 'இ ஷ்ரம்'],
  [/PMSBY/gi, 'பிரதமர் விபத்து காப்பீட்டுத் திட்டம்'],
  [/PMJJBY/gi, 'பிரதமர் ஆயுள் காப்பீட்டுத் திட்டம்'],
  [/CSC/gi, 'பொது சேவை மையம்'],
  [/UPI/gi, 'மின்னணுப் பணப்பரிமாற்றம்'],
  [/PDF/gi, 'ஆவணம்'],
  [/OTP/gi, 'ஒருமுறை கடவுச்சொல்'],
  [/PIN/gi, 'இரகசிய எண்'],
  [/IVR/gi, 'தொலைபேசி குரல் சேவை'],
  [/SMS/gi, 'குறுஞ்செய்தி'],
  [/OMR/gi, 'பழைய மகாபலிபுரம் சாலை'],
  [/FinTech/gi, 'நிதித் தொழில்நுட்பம்'],
  [/Zubaan/gi, 'சுபான்'],
  [/Gemini/gi, 'செயற்கை நுண்ணறிவு'],
  [/WhatsApp/gi, 'செய்திச் செயலி'],

  // Tamil-script English loanwords cleaned into pure Tamil
  [/ஸ்பீக்கர்\s*பட்டனையும்/g, 'ஒலிபெருக்கிப் பொத்தானையும்'],
  [/ஸ்பீக்கர்\s*பட்டனை/g, 'ஒலிபெருக்கிப் பொத்தானை'],
  [/ஸ்பீக்கரை/g, 'ஒலிபெருக்கியை'],
  [/ஸ்பீக்கர்/g, 'ஒலிபெருக்கி'],
  [/மைக்\s*பட்டனை/g, 'ஒலிவாங்கிப் பொத்தானை'],
  [/மைக்கில்/g, 'ஒலிவாங்கியில்'],
  [/மைக்/g, 'ஒலிவாங்கி'],
  [/பட்டனை/g, 'பொத்தானை'],
  [/பட்டன்/g, 'பொத்தான்'],
  [/ஐகானைத்/g, 'சின்னத்தைத்'],
  [/ஐகான்/g, 'சின்னம்'],
  [/கீபேட்\s*போனில்/g, 'பொத்தான் தொலைபேசியில்'],
  [/கீபேட்\s*போன்/g, 'பொத்தான் தொலைபேசி'],
  [/கீபேட்/g, 'பொத்தான் தொலைபேசி'],
  [/போனில்/g, 'தொலைபேசியில்'],
  [/போனுக்கு/g, 'தொலைபேசிக்கு'],
  [/போன்/g, 'தொலைபேசி'],
  [/சிமுலேஷனுக்கு/g, 'மாதிரி இயக்கத்திற்கு'],
  [/சிமுலேஷன்/g, 'மாதிரி இயக்கம்'],
  [/டிஜிட்டல்/g, 'மின்னணு'],
  [/கோட்/g, 'குறியீட்டு எண்'],
  [/பாஸ்புக்குடன்/g, 'வங்கி கணக்குப் புத்தகத்துடன்'],
  [/பாஸ்புக்/g, 'வங்கி கணக்குப் புத்தகம்'],
  [/யுபிஐ/g, 'மின்னணுப் பணப்பரிமாற்றம்'],
  [/ஹாஷ்\s*\(#\)/g, 'சதுரக் குறி பொத்தானை'],
  [/ஹாஷ்/g, 'சதுரக் குறி'],
  [/ஆஃப்லைன்/g, 'இணையமில்லா'],
  [/ரெக்கார்ட்/g, 'பதிவு'],
  [/செக்-?இன்/g, 'வருகைப் பதிவு'],
  [/டெமோ/g, 'மாதிரி'],

  // People names used in scenarios
  [/\bKarthik\b/gi, 'கார்த்திக்'],
  [/\bMurugan\b/gi, 'முருகன்'],
  [/\bRamesh\b/gi, 'ரமேஷ்'],
  [/\bLakshmi\b/gi, 'லட்சுமி'],
  [/\bSuresh\b/gi, 'சுரேஷ்'],
  [/\bSelvam\b/gi, 'செல்வம்'],
  [/\bPriya\b/gi, 'பிரியா'],
  [/\bMeena\b/gi, 'மீனா'],
  [/\bArun\b/gi, 'அருண்'],
  [/\bDeepak\b/gi, 'தீபக்'],
  [/\bAnitha\b/gi, 'அனிதா'],
  [/\bKumar\b/gi, 'குமார்'],
  [/\bRaja\b/gi, 'ராஜா'],
  [/\bVijay\b/gi, 'விஜய்'],
  [/\bDharun\b/gi, 'தருண்'],

  // Places
  [/\bChennai\b/gi, 'சென்னை'],
  [/\bCoimbatore\b/gi, 'கோயம்புத்தூர்'],
  [/\bMadurai\b/gi, 'மதுரை'],
  [/\bTrichy\b/gi, 'திருச்சி'],
  [/\bSalem\b/gi, 'சேலம்'],
  [/\bAdyar\b/gi, 'அடையாறு'],
  [/\bVelachery\b/gi, 'வேளச்சேரி'],
  [/\bTambaram\b/gi, 'தாம்பரம்'],
  [/\bGuindy\b/gi, 'கிண்டி'],
  [/\bNoida\b/gi, 'நொய்டா'],
  [/\bDelhi\b/gi, 'டெல்லி'],
  [/\bMumbai\b/gi, 'மும்பை'],
  [/\bBengaluru\b/gi, 'பெங்களூரு'],
  [/\bBangalore\b/gi, 'பெங்களூரு'],
  [/\bHyderabad\b/gi, 'ஹைதராபாத்'],
  [/\bKolkata\b/gi, 'கொல்கத்தா'],
  [/\bTamil\s+Nadu\b/gi, 'தமிழ்நாடு'],

  // Weekdays
  [/\bEvery\s+Saturday\b/gi, 'ஒவ்வொரு சனிக்கிழமையும்'],
  [/\bEvery\s+Sunday\b/gi, 'ஒவ்வொரு ஞாயிற்றுக்கிழமையும்'],
  [/\bEvery\s+Friday\b/gi, 'ஒவ்வொரு வெள்ளிக்கிழமையும்'],
  [/\bSaturday\b/gi, 'சனிக்கிழமை'],
  [/\bSunday\b/gi, 'ஞாயிற்றுக்கிழமை'],
  [/\bMonday\b/gi, 'திங்கட்கிழமை'],
  [/\bTuesday\b/gi, 'செவ்வாய்க்கிழமை'],
  [/\bWednesday\b/gi, 'புதன்கிழமை'],
  [/\bThursday\b/gi, 'வியாழக்கிழமை'],
  [/\bFriday\b/gi, 'வெள்ளிக்கிழமை'],
  [/\bToday\b/gi, 'இன்று'],
  [/\bYesterday\b/gi, 'நேற்று'],
  [/\bTomorrow\b/gi, 'நாளை'],
  [/\bWeekly\b/gi, 'வாராந்திர'],
  [/\bMonthly\b/gi, 'மாதாந்திர'],
  [/\bDaily\b/gi, 'தினசரி'],

  // Months (full & abbreviated)
  [/\bJanuary\b|\bJan\b/gi, 'ஜனவரி'],
  [/\bFebruary\b|\bFeb\b/gi, 'பிப்ரவரி'],
  [/\bMarch\b|\bMar\b/gi, 'மார்ச்'],
  [/\bApril\b|\bApr\b/gi, 'ஏப்ரல்'],
  [/\bMay\b/gi, 'மே'],
  [/\bJune\b|\bJun\b/gi, 'ஜூன்'],
  [/\bJuly\b|\bJul\b/gi, 'ஜூலை'],
  [/\bAugust\b|\bAug\b/gi, 'ஆகஸ்ட்'],
  [/\bSeptember\b|\bSep\b|\bSept\b/gi, 'செப்டம்பர்'],
  [/\bOctober\b|\bOct\b/gi, 'அக்டோபர்'],
  [/\bNovember\b|\bNov\b/gi, 'நவம்பர்'],
  [/\bDecember\b|\bDec\b/gi, 'டிசம்பர்'],

  // Work & domain single words
  [/\bMasonry\b/gi, 'கொத்தனார் வேலை'],
  [/\bConstruction\b/gi, 'கட்டுமானம்'],
  [/\bPainting\b/gi, 'வண்ணம் தீட்டும் வேலை'],
  [/\bPlumbing\b/gi, 'குழாய் வேலை'],
  [/\bCarpentry\b/gi, 'தச்சு வேலை'],
  [/\bElectrical\b/gi, 'மின்சார வேலை'],
  [/\bDriving\b/gi, 'ஓட்டுநர் பணி'],
  [/\bCleaning\b/gi, 'சுத்தம் செய்யும் பணி'],
  [/\bCooking\b/gi, 'சமையல் பணி'],
  [/\bGardening\b/gi, 'தோட்டப் பணி'],
  [/\bHelper\b/gi, 'உதவியாளர்'],
  [/\bWorker\b/gi, 'தொழிலாளர்'],
  [/\bEmployer\b/gi, 'வேலை வழங்குநர்'],
  [/\bContractor\b/gi, 'ஒப்பந்ததாரர்'],
  [/\bLender\b/gi, 'கடன் வழங்குநர்'],
  [/\bBank\b/gi, 'வங்கி'],
  [/\bRupees\b|\bRupee\b|\bRs\.?/gi, 'ரூபாய்'],
  [/\bPer\s+day\b/gi, 'ஒரு நாளுக்கு'],
  [/\bPer\s+month\b/gi, 'ஒரு மாதத்திற்கு'],
  [/\bPer\s+week\b/gi, 'ஒரு வாரத்திற்கு'],
  [/\bDays\b/gi, 'நாட்கள்'],
  [/\bDay\b/gi, 'நாள்'],
  [/\bAdvance\b/gi, 'முன்பணம்'],
  [/\bCash\b/gi, 'ரொக்கம்'],
  [/\bPayment\b/gi, 'பணம் செலுத்துதல்'],
  [/\bBalance\b/gi, 'மீதித் தொகை'],
  [/\bRemaining\b/gi, 'மீதி'],
  [/\bTotal\b/gi, 'மொத்தம்'],
  [/\bEarned\b/gi, 'சம்பாதித்தது'],
  [/\bPaid\b/gi, 'செலுத்தப்பட்டது'],
  [/\bUnpaid\b/gi, 'நிலுவையில் உள்ள'],
  [/\bDue\b/gi, 'நிலுவை'],
  [/\bAgreement\b/gi, 'ஒப்பந்தம்'],
  [/\bRecord\b/gi, 'பதிவு'],
  [/\bSealed\b/gi, 'முத்திரையிடப்பட்டது'],
  [/\bConfirmed\b/gi, 'உறுதி செய்யப்பட்டது'],
  [/\bPending\b/gi, 'நிலுவையில் உள்ளது'],
  [/\bDisputed\b/gi, 'முரண்பாடு உள்ளது'],
  [/\bVoid\b/gi, 'ரத்து செய்யப்பட்டது'],
  [/\bVerified\b/gi, 'சரிபார்க்கப்பட்டது'],
  [/\bStrong\b/gi, 'வலுவானது'],
  [/\bBasic\b/gi, 'அடிப்படை'],
  [/\bYes\b/gi, 'சரி'],
  [/\bNo\b/gi, 'தவறு'],
  [/\bWorksite\b|\bWorkplace\b|\bSite\b/gi, 'வேலை இடம்'],
  [/\bWork\b/gi, 'வேலை'],
  [/\bPlace\b/gi, 'இடம்'],
  [/\bRate\b/gi, 'கூலி விகிதம்'],
  [/\bPayday\b/gi, 'சம்பள நாள்'],
  [/\bTimings\b/gi, 'வேலை நேரம்'],
  [/\bHours\b/gi, 'மணி நேரம்'],
  [/\bWeek\b/gi, 'வாரம்'],
  [/\bMonth\b/gi, 'மாதம்'],
  [/\bYear\b/gi, 'ஆண்டு'],
  [/\bTamil\b/gi, 'தமிழ்'],
  [/\bEnglish\b/gi, 'ஆங்கிலம்'],
  [/\bHindi\b/gi, 'இந்தி'],
  [/\bTelugu\b/gi, 'தெலுங்கு'],
  [/\bBengali\b/gi, 'வங்காளம்'],
  [/\bCertificate\b/gi, 'சான்றிதழ்'],
  [/\bStatement\b/gi, 'அறிக்கை'],
  [/\bInsurance\b/gi, 'காப்பீடு'],
  [/\bLoan\b/gi, 'கடன்'],
  [/\bConsent\b/gi, 'சம்மதம்'],
  [/\bNotification\b/gi, 'அறிவிப்பு'],
  [/\bWarning\b/gi, 'எச்சரிக்கை'],
  [/\bError\b/gi, 'பிழை'],
  [/\bComplete\b|\bCompleted\b/gi, 'நிறைவடைந்தது'],
  [/\bAmount\b/gi, 'தொகை'],
  [/\bConflict\b/gi, 'முரண்பாடு'],
  [/\bAwaiting\b/gi, 'காத்திருக்கிறது'],
  [/\bConfirmation\b/gi, 'உறுதிப்படுத்தல்'],
  [/\bSettlement\b/gi, 'தீர்வு'],
  [/\bDeduction\b/gi, 'பிடித்தம்'],
  [/\bWage\b|\bWages\b/gi, 'கூலி'],
  [/\bSalary\b/gi, 'சம்பளம்'],
  [/\bNominee\b/gi, 'வாரிசுதாரர்'],
  [/\bAge\b/gi, 'வயது'],
  [/\bScheme\b/gi, 'திட்டம்'],
  [/\bID\b/g, 'அடையாள எண்'],
  [/\band\b/gi, 'மற்றும்'],
  [/\bor\b/gi, 'அல்லது'],
  [/\bfor\b/gi, 'க்காக'],
  [/\bwith\b/gi, 'உடன்'],
  [/\bat\b/gi, 'இடத்தில்'],
  [/\bon\b/gi, 'அன்று'],
  [/\bin\b/gi, 'இல்'],
  [/\bof\b/gi, 'இன்'],
  [/\bto\b/gi, 'க்கு'],
  [/\bfrom\b/gi, 'இருந்து'],
  [/\bis\b/gi, 'ஆகும்'],
  [/\bare\b/gi, 'உள்ளன'],
  [/\bthe\b/gi, ''],
  [/\ba\b/gi, ''],
  [/\ban\b/gi, ''],
];

// ---------------------------------------------------------------------------
// 3. Phonetic Latin-to-Tamil Fallback (Guarantees ZERO English Characters)
// ---------------------------------------------------------------------------

const VOWELS_INDEPENDENT: Record<string, string> = {
  aa: 'ஆ',
  ee: 'ஈ',
  ii: 'ஈ',
  oo: 'ஊ',
  uu: 'ஊ',
  ai: 'ஐ',
  au: 'ஔ',
  ou: 'ஔ',
  a: 'அ',
  e: 'எ',
  i: 'இ',
  o: 'ஒ',
  u: 'உ',
};

const VOWEL_SIGNS: Record<string, string> = {
  aa: 'ா',
  ee: 'ீ',
  ii: 'ீ',
  oo: 'ூ',
  uu: 'ூ',
  ai: 'ை',
  au: 'ௌ',
  ou: 'ௌ',
  a: '',
  e: 'ெ',
  i: 'ி',
  o: 'ொ',
  u: 'ு',
};

const CONSONANTS: Record<string, string> = {
  sh: 'ஷ',
  ch: 'ச',
  th: 'த',
  dh: 'த',
  kh: 'க',
  gh: 'க',
  bh: 'ப',
  ph: 'ப',
  ng: 'ங',
  nj: 'ஞ',
  zh: 'ழ',
  k: 'க',
  c: 'க',
  q: 'க',
  g: 'க',
  s: 'ச',
  z: 'ச',
  j: 'ஜ',
  t: 'ட',
  d: 'ட',
  n: 'ன',
  p: 'ப',
  b: 'ப',
  f: 'ப',
  m: 'ம',
  y: 'ய',
  r: 'ர',
  l: 'ல',
  v: 'வ',
  w: 'வ',
  h: 'ஹ',
  x: 'க்ச',
};

function transliterateWordToTamil(rawWord: string): string {
  const word = rawWord.toLowerCase().replace(/[^a-z]/g, '');
  if (!word) return '';

  let out = '';
  let i = 0;

  while (i < word.length) {
    const two = word.slice(i, i + 2);
    const one = word[i];

    // Check independent vowel at start or after vowel
    if (VOWELS_INDEPENDENT[two]) {
      out += VOWELS_INDEPENDENT[two];
      i += 2;
      continue;
    }
    if (VOWELS_INDEPENDENT[one]) {
      out += VOWELS_INDEPENDENT[one];
      i += 1;
      continue;
    }

    // Consonant
    let cons = '';
    if (CONSONANTS[two]) {
      cons = CONSONANTS[two];
      i += 2;
    } else if (CONSONANTS[one]) {
      cons = CONSONANTS[one];
      i += 1;
    } else {
      i += 1;
      continue;
    }

    // Look ahead for vowel sign
    const nextTwo = word.slice(i, i + 2);
    const nextOne = word[i] || '';
    if (VOWEL_SIGNS[nextTwo] !== undefined) {
      out += cons + VOWEL_SIGNS[nextTwo];
      i += 2;
    } else if (nextOne && VOWEL_SIGNS[nextOne] !== undefined) {
      out += cons + VOWEL_SIGNS[nextOne];
      i += 1;
    } else {
      // Virama (pulli)
      out += `${cons}்`;
    }
  }

  return out;
}

function formatTimingsToTamil(text: string): string {
  return text.replace(
    /(\d{1,2})(?::(\d{2}))?\s*(AM|PM)\s*[–—-]\s*(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/gi,
    (_m, h1, m1, ap1, h2, m2, ap2) => {
      const p1 = ap1.toUpperCase() === 'AM' ? 'காலை' : 'மாலை';
      const p2 = ap2.toUpperCase() === 'AM' ? 'காலை' : 'மாலை';
      const t1 =
        m1 && m1 !== '00'
          ? `${numberToTamilWords(Number(h1))} மணி ${numberToTamilWords(Number(m1))} நிமிடம்`
          : `${numberToTamilWords(Number(h1))} மணி`;
      const t2 =
        m2 && m2 !== '00'
          ? `${numberToTamilWords(Number(h2))} மணி ${numberToTamilWords(Number(m2))} நிமிடம்`
          : `${numberToTamilWords(Number(h2))} மணி`;
      return `${p1} ${t1} முதல் ${p2} ${t2} வரை`;
    }
  );
}

function formatAgreementAndRefCodes(text: string): string {
  // Replace ZBN-2026-4821 or ZBN-CASH-CONF-1234 or UPI-3800-OMR with clean spoken Tamil
  return text
    .replace(/\bZBN-\d{4}-(\d{4})\b/gi, (_m, code) => {
      return `ஒப்பந்த எண் ${digitsToSpokenTamil(code)}`;
    })
    .replace(/\bZBN-[A-Z0-9-]+\b/gi, 'பதிவுக் குறியீட்டு எண்')
    .replace(/\bUPI-[A-Z0-9-]+\b/gi, 'மின்னணுப் பணப்பரிமாற்றக் குறியீட்டு எண்')
    .replace(/\b(\d{4})-INS\b/gi, (_m, code) => {
      return `காப்பீட்டுக் குறியீட்டு எண் ${digitsToSpokenTamil(code)}`;
    })
    .replace(/\bDay\s+(\d+)\b/gi, (_m, n) => `நாள் ${numberToTamilWords(Number(n))}`)
    .replace(/\bWeek\s+(\d+)\b/gi, (_m, n) => `வாரம் ${numberToTamilWords(Number(n))}`);
}

function convertNumbersAndCurrencyToTamil(text: string): string {
  let out = text;

  // ₹16,000 or ₹12.50 -> பதினாறாயிரம் ரூபாய்
  out = out.replace(/₹\s*([\d,]+(?:\.\d+)?)/g, (_m, numStr) => {
    return `${numberToTamilWords(numStr)} ரூபாய்`;
  });

  // Percentages like 75% -> எழுபத்தைந்து சதவீதம்
  out = out.replace(/([\d,]+(?:\.\d+)?)\s*%/g, (_m, numStr) => {
    return `${numberToTamilWords(numStr)} சதவீதம்`;
  });

  // Spaced 4-digit code like "4 8 2 1" -> நான்கு, எட்டு, இரண்டு, ஒன்று
  out = out.replace(/\b(\d)\s+(\d)\s+(\d)\s+(\d)\b/g, (_m, a, b, c, d) => {
    return digitsToSpokenTamil(`${a}${b}${c}${d}`);
  });

  // Standalone numbers (years/amounts/day counts)
  out = out.replace(/\b(\d{1,3}(?:,\d{2,3})+(?:\.\d+)?|\d+(?:\.\d+)?)\b/g, (m) => {
    return numberToTamilWords(m);
  });

  // Replace # symbol if left over
  out = out.replace(/#/g, 'சதுரக் குறி');

  return out;
}

/**
 * Translates any dynamic value (name, place, workType, payday, etc.) into pure Tamil.
 */
export function translateValueToPureTamil(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return numberToTamilWords(value);
  let out = String(value).trim();
  if (!out) return '';

  out = formatTimingsToTamil(out);
  out = formatAgreementAndRefCodes(out);

  for (const [regex, replacement] of PHRASE_REPLACEMENTS) {
    out = out.replace(regex, replacement);
  }

  out = convertNumbersAndCurrencyToTamil(out);

  // Convert any remaining Latin words phonetically into Tamil script
  out = out.replace(/[A-Za-z]+/g, (word) => transliterateWordToTamil(word));

  // Clean stray punctuation & whitespace
  out = out
    .replace(/[|]/g, ', ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,!?])/g, '$1')
    .replace(/\.{2,}/g, '.')
    .trim();

  return out;
}

// ---------------------------------------------------------------------------
// 4. Master Pre-Translated Pure Tamil Catalog (Backend Single Source of Truth)
// ---------------------------------------------------------------------------

type CatalogTemplateFn = (p: TamilSpeechParams) => string;

interface CatalogEntry {
  description: string;
  staticText?: string;
  render?: CatalogTemplateFn;
}

const pStr = (p: TamilSpeechParams, key: string, fallback = ''): string => {
  const val = p[key];
  if (val === undefined || val === null || String(val).trim() === '') {
    return fallback;
  }
  return translateValueToPureTamil(val);
};

const pNum = (p: TamilSpeechParams, key: string, fallback = 0): string => {
  const raw = p[key];
  const n = typeof raw === 'number' ? raw : Number(raw);
  return numberToTamilWords(Number.isFinite(n) ? n : fallback);
};

export const TAMIL_SPEECH_CATALOG: Record<string, CatalogEntry> = {
  // --- Pre-launch & Language greetings ---
  'lang.greeting': {
    description: 'Tamil greeting on language selection cards',
    staticText: 'வணக்கம். சுபான் உங்கள் பேச்சு ஒப்பந்தத்தைத் தெளிவாகப் பதிவு செய்யும்.',
  },
  'gate.welcome': {
    description: 'Pre-launch language and role gate welcome speech',
    staticText:
      'தொடங்குவதற்கு முன் உங்கள் மொழியையும் பொறுப்பையும் தேர்வு செய்யுங்கள். வேலை வழங்குநர் முதலில் வேலை விவரங்களைப் பேசுவார். அதன் பிறகு தொழிலாளர் அவற்றைக் கேட்டு உறுதிப்படுத்துவார்.',
  },

  // --- All 14 Screen Voice Guides ---
  'step.language': {
    description: 'Screen 1 voice guide: Language and role setup',
    staticText:
      'முதலில் உங்கள் மொழியையும் பெயர்களையும் தேர்வு செய்யுங்கள். விவரங்களைக் கேட்க எந்த ஒலிபெருக்கிப் பொத்தானையும் அழுத்தலாம்.',
  },
  'step.deal': {
    description: 'Screen 2 voice guide: Speak the deal',
    staticText:
      'வேலை, நாள் கூலி, மொத்த நாட்கள் மற்றும் முன்பணம் பற்றிப் பேச பெரிய ஒலிவாங்கிப் பொத்தானை அழுத்துங்கள். அல்லது கீழுள்ள மாதிரி ஒப்பந்தத்தைப் பயன்படுத்தலாம்.',
  },
  'step.terms': {
    description: 'Screen 3 voice guide: Structured terms review',
    staticText:
      'இங்கே உங்கள் ஒப்பந்த விவரங்கள் தெளிவாகக் காட்டப்பட்டுள்ளன. எந்தச் சின்னத்தையும் தொட்டு அதைக் கேட்கலாம் அல்லது மாற்றலாம்.',
  },
  'step.readback': {
    description: 'Screen 4 voice guide: Listen and confirm readback',
    staticText:
      'உங்கள் மொழியில் முழு ஒப்பந்தத்தையும் கேட்டு, சரி அல்லது தவறு என்பதை அழுத்துங்கள். இருவரும் சம்மதித்தால் மட்டுமே ஒப்பந்தம் தொடரும்.',
  },
  'step.verify': {
    description: 'Screen 5 voice guide: 4-digit voice code check',
    staticText:
      'திரையில் தெரியும் நான்கு இலக்கக் குறியீட்டு எண்ணை இருவரும் சத்தமாகச் சொல்லி உறுதிப்படுத்துங்கள்.',
  },
  'step.seal': {
    description: 'Screen 6 voice guide: Sealed evidence card',
    staticText:
      'இது உங்கள் முத்திரையிடப்பட்ட ஒப்பந்த ஆதார அட்டை. முழு விவரங்களைக் கேட்க ஒலிபெருக்கிப் பொத்தானை அழுத்துங்கள்.',
  },
  'step.checkin': {
    description: 'Screen 7 voice guide: Daily and weekly check-ins',
    staticText:
      'இன்று வேலை நடந்ததா அல்லது சம்பளம் கிடைத்ததா என்பதைப் பதிவு செய்யுங்கள். சரி அல்லது தவறு பொத்தானை அழுத்துங்கள்.',
  },
  'step.dispute': {
    description: 'Screen 8 voice guide: Unpaid wage dispute and replay',
    staticText:
      'சம்பளம் முழுமையாகக் கிடைக்கவில்லை என்றால் சிவப்புப் பொத்தானை அழுத்தி முன்பு பேசிய ஒப்பந்தத்தை மீண்டும் கேட்கலாம்.',
  },
  'step.finance': {
    description: 'Finance hub voice guide',
    staticText:
      'இது உங்கள் மின்னணுக் கூலிப் பதிவேடு மற்றும் வருமானக் கணக்கு மையம். ரொக்கம், மின்னணுப் பணப்பரிமாற்றம் மற்றும் மீதித் தொகையை இங்கே பார்க்கலாம்.',
  },
  'step.helper': {
    description: 'Legal-aid helper desk voice guide',
    staticText:
      'இது இலவச சட்ட உதவி மையம். வழக்கின் குறிப்புகளையும் புகார் கடிதத்தையும் இங்கே தெளிவாகக் கேட்கலாம்.',
  },
  'step.keypad': {
    description: 'Button phone IVR simulator voice guide',
    staticText:
      'இது பொத்தான் தொலைபேசி குரல் சேவை மாதிரி. சரி என்பதற்கு ஒன்று, தவறு என்பதற்கு இரண்டு அழுத்தவும்.',
  },
  'step.lab': {
    description: 'Back-translation drift lab voice guide',
    staticText:
      'இது பின் மொழிபெயர்ப்பு பிழை ஆய்வுக்கூடம். நீங்கள் பதிவு செய்த ஒப்பந்தத்திலும் இருபது மாதிரி ஒப்பந்தங்களிலும் பொருள் மாற்றம் உள்ளதா என்பதை இங்கே சோதிக்கலாம்.',
  },
  'step.impact': {
    description: 'Impact and cost metrics voice guide',
    staticText:
      'இது நேரடி செயல்பாடு மற்றும் செலவு அறிக்கை. இந்த அறையில் பதிவான ஒப்பந்தங்கள் மற்றும் மாதாந்திர செலவு விவரங்களை இங்கே பார்க்கலாம்.',
  },
  'step.statement': {
    description: 'Shared earnings statement voice guide',
    staticText:
      'இது தொழிலாளரின் வெளிப்படையான சம்மதத்துடன் பகிரப்பட்ட படிக்க மட்டுமே ஆன வருமானச் சான்று. தொலைபேசி எண் மற்றும் அடையாள எண்கள் இதில் சேர்க்கப்படவில்லை.',
  },

  // --- Reusable Prompt Guides (localizePromptSpeech equivalents) ---
  'prompt.saved_intro': {
    description: 'Saved agreements count prompt',
    render: (p) =>
      `இந்தத் தொலைபேசியில் ${pNum(p, 'count', 0)} சேமிக்கப்பட்ட ஒப்பந்தங்கள் உள்ளன. திறக்க எந்த அட்டையையும் தொடவும்.`,
  },
  'prompt.demo_intro': {
    description: 'Demo scenarios introduction',
    staticText:
      'இரண்டு நிமிடங்களில் முழு ஒப்பந்த செயல்முறையைப் பார்க்க கீழுள்ள சென்னை மாதிரி ஒப்பந்தத்தைத் தொடவும்.',
  },
  'prompt.terms_intro': {
    description: 'Terms card instructions',
    staticText:
      'ஒவ்வொரு ஒலிபெருக்கிப் பொத்தானையும் தொட்டு அந்த விவரத்தைக் கேளுங்கள், அல்லது மாற்ற விரும்பும் கட்டத்தைத் தொடவும்.',
  },
  'prompt.verify_switch': {
    description: 'Different voice demo switch explanation',
    staticText:
      'வேறு குரல் சோதனை: தவறான நபர் ஒப்பந்தத்தை உறுதிப்படுத்த முயல்வதைத் தடுக்கும் சோதனையைப் பார்க்க இதை இயக்கவும்.',
  },
  'prompt.verify_blocked': {
    description: 'Voice mismatch blocked alert',
    staticText:
      'இப்போது பேசிய குரல் முந்தைய பதிவுடன் பொருந்தவில்லை. பாதுகாப்புக்காக ஒப்பந்தம் முத்திரையிடுவது தடுக்கப்பட்டுள்ளது.',
  },
  'prompt.seal_doc_optional': {
    description: 'Optional ID/bill upload prompt',
    staticText:
      'இது விருப்பப் படி மட்டுமே. கூடுதல் வலுவான உறுதிப்பாட்டிற்கு அடையாள அட்டை அல்லது ரசீது படத்தைச் சேர்க்கலாம்.',
  },
  'prompt.seal_disclaimer': {
    description: 'Evidence disclaimer',
    staticText:
      'இது இருவரும் ஒப்புக்கொண்டதற்கான ஆதாரப் பதிவு மட்டுமே; இது நீதிமன்றத் தீர்ப்பு அல்ல.',
  },
  'prompt.cash_rules': {
    description: 'Mutual cash confirmation rules',
    staticText:
      'ஒப்பந்ததாரர் ரொக்கம் அல்லது மின்னணுப் பணப்பரிமாற்றத் தொகையைப் பதிவிடுவார். தொழிலாளர் சரி என உறுதிப்படுத்திய பின்னரே அது செலுத்தப்பட்ட கணக்கில் சேரும்.',
  },
  'prompt.history_intro': {
    description: 'Financial history and consent sharing intro',
    staticText:
      'உங்கள் வருமானச் சான்று ஆவணத்தைப் பதிவிறக்கலாம் அல்லது உங்கள் வெளிப்படையான சம்மதத்துடன் மட்டுமே மற்றவர்களுடன் பகிரலாம்.',
  },
  'prompt.ivr_intro': {
    description: 'Button phone IVR introduction',
    staticText:
      'இது பொத்தான் தொலைபேசிக்கான கட்டணமில்லா குரல் சேவை மாதிரி. தமிழைத் தேர்வு செய்து நான்கு இலக்க ஒப்பந்த எண்ணை அழுத்தி, ஒன்று மூலம் சம்மதிக்கவும்.',
  },

  // --- Walkthrough Tour Slides ---
  'tour.speak': {
    description: 'Walkthrough slide 1: Speak deal',
    staticText:
      'முதல் படி: உங்கள் மொழியில் பேசுங்கள். எதுவும் எழுதத் தேவையில்லை. வேலை, நாள் கூலி, மொத்த நாட்கள் மற்றும் முன்பணம் பற்றி ஒலிவாங்கியில் சொல்லுங்கள்.',
  },
  'tour.readback': {
    description: 'Walkthrough slide 2: Listen and confirm',
    staticText:
      'இரண்டாம் படி: சுபான் உங்கள் ஒப்பந்தத்தை உங்கள் மொழியிலேயே திரும்பப் படித்துக் காட்டும். இருவரும் சரி சொன்னால் மட்டுமே ஒப்பந்தம் பதிவு ஆகும்.',
  },
  'tour.seal': {
    description: 'Walkthrough slide 3: Code check and seal',
    staticText:
      'மூன்றாம் படி: இருவரும் நான்கு இலக்கக் குறியீட்டு எண்ணைச் சொல்ல வேண்டும். அதன் பிறகு பாதுகாப்பு முத்திரையுடன் கூடிய ஆதார அட்டை உங்கள் தொலைபேசியில் சேமிக்கப்படும்.',
  },
  'tour.checkin': {
    description: 'Walkthrough slide 4: Daily check-ins',
    staticText:
      'நான்காம் படி: தினசரி வேலை மற்றும் வாராந்திர சம்பளக் கணக்கு. பச்சை நிற சரி பொத்தான் அல்லது சிவப்பு நிற தவறு பொத்தானை அழுத்தினால் போதும்.',
  },
  'tour.dispute': {
    description: 'Walkthrough slide 5: Dispute help and keypad mode',
    staticText:
      'ஐந்தாம் படி: சம்பளம் கிடைக்கவில்லை என்றால் சிவப்புப் பொத்தானை அழுத்துங்கள். மீதித் தொகையைக் கணக்கிட்டு இலவச சட்ட உதவி பெறலாம். சாதாரண பொத்தான் தொலைபேசி முறையும் உள்ளது.',
  },

  // --- Sample Deal & Deal Step ---
  'deal.sample_omr': {
    description: 'Tamil OMR sample deal spoken script',
    staticText:
      'சென்னை சோழிங்கநல்லூர் பழைய மகாபலிபுரம் சாலையில் கட்டுமானக் கொத்தனார் வேலை. இருபது நாட்கள் வேலை, நாள் ஒன்றுக்கு எண்ணூறு ரூபாய், இரண்டாயிரம் ரூபாய் முன்பணம், ஒவ்வொரு சனிக்கிழமையும் சம்பளம்.',
  },
  'deal.mic_inactive': {
    description: 'Browser speech recognition inactive notice',
    staticText:
      'இந்த உலாவியில் ஒலிவாங்கி இயங்கவில்லை. சென்னை மாதிரி ஒப்பந்தப் பொத்தானை அழுத்தவும் அல்லது கீழே உள்ள கட்டத்தில் தட்டச்சு செய்யவும்.',
  },

  // --- Microphone & System Errors (Pure Tamil) ---
  'error.mic_denied': {
    description: 'Microphone permission denied',
    staticText:
      'ஒலிவாங்கி அனுமதி மறுக்கப்பட்டுள்ளது. உங்கள் உலாவி அமைப்புகளில் ஒலிவாங்கி அனுமதியை வழங்கி மீண்டும் முயற்சிக்கவும், அல்லது கீழே தட்டச்சு செய்யவும்.',
  },
  'error.mic_not_found': {
    description: 'No working microphone detected',
    staticText:
      'வேலை செய்யும் ஒலிவாங்கி எதுவும் கண்டறியப்படவில்லை. ஒலிவாங்கியை இணைத்து மீண்டும் முயற்சிக்கவும், அல்லது கீழே தட்டச்சு செய்யவும்.',
  },
  'error.mic_busy': {
    description: 'Microphone busy in another app',
    staticText:
      'ஒலிவாங்கி தற்போது வேறொரு செயலியில் பயன்பாட்டில் உள்ளது. அதை மூடிவிட்டு மீண்டும் முயற்சிக்கவும், அல்லது கீழே தட்டச்சு செய்யவும்.',
  },
  'error.mic_no_speech': {
    description: 'No speech detected',
    staticText:
      'உங்கள் குரல் கேட்கவில்லை. ஒலிவாங்கி அணைக்கப்படாமல் உள்ளதா என்பதைப் பார்த்து தெளிவாகப் பேசுங்கள், அல்லது கீழே தட்டச்சு செய்யவும்.',
  },
  'error.mic_network': {
    description: 'Speech recognition network error',
    staticText:
      'இணைய இணைப்புச் சிக்கலால் குரல் பதிவு தோல்வியடைந்தது. இணையத்தைச் சரிபார்த்து மீண்டும் முயற்சிக்கவும், அல்லது கீழே தட்டச்சு செய்யவும்.',
  },
  'error.mic_unsupported_lang': {
    description: 'Language not supported in browser mic',
    staticText:
      'இந்த உலாவியில் இந்த மொழிக்கான குரல் அங்கீகாரம் கிடைக்கவில்லை. கீழே தட்டச்சு செய்து தொடரலாம்.',
  },
  'error.mic_aborted': {
    description: 'Microphone listening stopped unexpectedly',
    staticText:
      'குரல் பதிவு எதிர்பாராத விதமாக நின்றுவிட்டது. மீண்டும் தொடங்க ஒலிவாங்கிப் பொத்தானை அழுத்தவும்.',
  },
  'error.mic_https': {
    description: 'Microphone requires secure HTTPS',
    staticText:
      'ஒலிவாங்கி செயல்பட பாதுகாப்பான இணைய இணைப்பு தேவை. அல்லது கீழே தட்டச்சு செய்து தொடரலாம்.',
  },
  'error.mic_browser_unsupported': {
    description: 'Speech recognition unsupported in browser',
    staticText:
      'இந்த உலாவியில் குரல் பதிவு வசதி ஆதரிக்கப்படவில்லை. கீழே உள்ள கட்டத்தில் தட்டச்சு செய்து தொடரலாம்.',
  },
  'error.mic_generic': {
    description: 'Generic microphone error',
    staticText:
      'தற்போது ஒலிவாங்கி செயல்படவில்லை. உலாவி அனுமதி மற்றும் இணைப்பைச் சரிபார்க்கவும், அல்லது கீழே தட்டச்சு செய்யவும்.',
  },
  'error.void_record': {
    description: 'Agreement marked void',
    staticText:
      'ஒருவர் சம்மதம் தரவில்லை, அதனால் இந்த ஒப்பந்தம் ரத்து செய்யப்பட்டது. இது முத்திரையிடப்படாது.',
  },
  'error.role_mismatch': {
    description: 'Speaker role mismatch warning',
    staticText:
      'பொறுப்பைச் சரிபார்க்கவும். இப்போது பேசிய வாக்கியம் மற்ற தரப்பினரின் பேச்சைப் போல் உள்ளது.',
  },
  'error.hash_mismatch': {
    description: 'Ledger hash chain mismatch',
    staticText:
      'பதிவேட்டின் பாதுகாப்பு முத்திரைச் சங்கிலியில் மாற்றம் கண்டறியப்பட்டுள்ளது. பதிவுகளை உடனடியாகச் சரிபார்க்கவும்.',
  },

  // --- IVR Static Prompts (Pure Tamil) ---
  'ivr.welcome': {
    description: 'IVR welcome message',
    staticText:
      'சுபான் கட்டணமில்லா தொலைபேசி குரல் சேவைக்கு நல்வரவு. தமிழுக்கு ஒன்று, ஆங்கிலத்திற்கு இரண்டு, இந்திக்கு மூன்று அழுத்தவும்.',
  },
  'ivr.ask_deal_code': {
    description: 'IVR ask 4-digit deal code',
    staticText:
      'உங்கள் நான்கு இலக்க ஒப்பந்த எண்ணை அழுத்தி சதுரக் குறி பொத்தானை அழுத்தவும், அல்லது நேரடியாக சதுரக் குறி பொத்தானை அழுத்தவும்.',
  },
  'ivr.not_found': {
    description: 'IVR deal code not found',
    staticText:
      'இந்த ஒப்பந்த எண் கிடைக்கவில்லை. தற்போதைய ஒப்பந்த விவரத்தைத் திறக்க சதுரக் குறி பொத்தானை அழுத்தவும்.',
  },
  'ivr.scheme_menu': {
    description: 'IVR government insurance schemes menu',
    staticText:
      'பிரதமர் காப்பீட்டுத் திட்டங்கள்: பிரதமர் விபத்து காப்பீட்டுத் திட்டம் ஆண்டுக்கு இருபது ரூபாய், வயது பதினெட்டு முதல் எழுபது வரை. பிரதமர் ஆயுள் காப்பீட்டுத் திட்டம் ஆண்டுக்கு நானூற்று முப்பத்தாறு ரூபாய், வயது பதினெட்டு முதல் ஐம்பது வரை. தேவையான ஆவணங்கள்: ஆதார் அட்டை, வங்கி கணக்குப் புத்தகம் மற்றும் வாரிசுதாரர் பெயர். உங்கள் தொலைபேசிக்கு வரைவுப் படிவம் பெற ஒன்று அழுத்தவும். வங்கி அல்லது அரசு நல அலுவலகத்தில் நேரடியாகப் பெற இரண்டு அழுத்தவும்.',
  },
  'ivr.declined': {
    description: 'IVR declined confirmation',
    staticText:
      'தவறு எனப் பதிவு செய்யப்பட்டது. இது மீண்டும் சரிபார்ப்பதற்காக அனுப்பப்பட்டுள்ளது.',
  },
  'ivr.legend': {
    description: 'IVR keypad legend guide',
    staticText:
      'சரி என சம்மதிக்க ஒன்று அழுத்தவும். தவறு என மறுக்க இரண்டு அழுத்தவும். பிரதமர் காப்பீட்டுத் திட்டங்களுக்கு மூன்று அழுத்தவும். வருமானக் கணக்கு கேட்க நான்கு அழுத்தவும். மீண்டும் கேட்க ஒன்பது அழுத்தவும்.',
  },

  // --- Seal & Check-In Static Next-Step Prompts ---
  'seal.next_steps': {
    description: 'Post-seal financial services prompt',
    staticText:
      'இந்த முத்திரையிடப்பட்ட ஒப்பந்தத்தின் மூலம் சம்பள நாள் கணக்கு, கடன் பகிர்வு இணைப்பு, வேலை நாட்கள் நல வாரியச் சான்றிதழ் மற்றும் காப்பீட்டுத் தயார்நிலை ஆகியவற்றைத் திறக்கலாம்.',
  },
  'checkin.next_steps': {
    description: 'Post-checkin financial services prompt',
    staticText:
      'வேலை நாட்கள் பதிவானதும் சம்பள நாள் பணம், கடன் பகிர்வு இணைப்பு, வேலை நாட்கள் சான்றிதழ் மற்றும் காப்பீட்டுத் தயார்நிலைக்குச் செல்லலாம்.',
  },
  'dispute.resolved': {
    description: 'Dispute resolved by replay confirmation',
    staticText:
      'ஒப்பந்தம் மீண்டும் ஒலிபரப்பப்பட்டு, இரு தரப்புக்கும் இடையே சுமுகமாகத் தீர்க்கப்பட்டது.',
  },
  'history.privacy': {
    description: 'Consent privacy guarantee',
    staticText:
      'இங்கு உங்கள் வெளிப்படையான சம்மதத்துடன் மட்டுமே வருமானச் சான்று பகிரப்படும். வங்கி இரகசிய எண், மின்னணுப் பணப்பரிமாற்ற இரகசிய எண் அல்லது ஒருமுறை கடவுச்சொல் ஒருபோதும் பகிரப்படாது.',
  },

  // --- Dynamic Parameterized Templates ---
  'verify.digits': {
    description: 'Read 4-digit verification code in pure Tamil digits',
    render: (p) =>
      `உறுதிப்படுத்தல் எண்: ${digitsToSpokenTamil(String(p.code || ''))}.`,
  },
  'verify.party_prompt': {
    description: 'Ask a specific party to read the 4-digit code',
    render: (p) =>
      `${pStr(p, 'name', 'பயனர்')}, தயவுசெய்து ${digitsToSpokenTamil(
        String(p.code || '')
      )} என்ற எண்ணைச் சத்தமாகச் சொல்லவும்.`,
  },
  'sidebar.summary': {
    description: 'Witness summary sidebar spoken overview',
    render: (p) =>
      `தொழிலாளர் ${pStr(p, 'workerName', 'தொழிலாளர்')}, வேலை வழங்குநர் ${pStr(
        p,
        'employerName',
        'வேலை வழங்குநர்'
      )}. இடம் ${pStr(p, 'place', 'குறிப்பிடப்படவில்லை')}. தினக்கூலி ${pNum(
        p,
        'dailyRate',
        0
      )} ரூபாய், மொத்தம் ${pNum(
        p,
        'days',
        0
      )} நாட்கள், மொத்த எதிர்பார்க்கப்படும் தொகை ${pNum(
        p,
        'totalExpectedPay',
        0
      )} ரூபாய்.`,
  },
  'helper.letter': {
    description: 'Pure Tamil spoken complaint letter summary for legal aid desk',
    render: (p) =>
      `தொழிலாளர் நல ஆணையர் அவர்களுக்கான ஊதிய நிலுவைப் புகார் கடிதச் சுருக்கம். தொழிலாளர் ${pStr(
        p,
        'workerName',
        'தொழிலாளர்'
      )}, ஒப்பந்ததாரர் ${pStr(
        p,
        'employerName',
        'ஒப்பந்ததாரர்'
      )}. வேலை இடம் ${pStr(p, 'place', 'குறிப்பிடப்படவில்லை')}. வேலை வகை ${pStr(
        p,
        'workType',
        'வேலை'
      )}. ஒப்புக்கொண்ட தினக்கூலி ${pNum(
        p,
        'dailyRate',
        0
      )} ரூபாய். உறுதி செய்யப்பட்ட வேலை நாட்கள் ${pNum(
        p,
        'confirmedDays',
        0
      )}. மொத்தம் சம்பாதித்தது ${pNum(
        p,
        'earned',
        0
      )} ரூபாய். இதுவரை செலுத்தப்பட்டது ${pNum(
        p,
        'totalPaid',
        0
      )} ரூபாய். செலுத்த வேண்டிய மீதி நிலுவைத் தொகை ${pNum(
        p,
        'unpaidAmount',
        0
      )} ரூபாய். இந்தத் தொகையை உடனடியாக வழங்க நடவடிக்கை எடுக்குமாறு பணிவுடன் கேட்டுக்கொள்கிறோம்.`,
  },
};

// ---------------------------------------------------------------------------
// 5. Exact Match Lookup Table (Maps Static Frontend Strings -> Pure Tamil)
// ---------------------------------------------------------------------------

function normalizeLookupKey(text: string): string {
  return text.replace(/\s+/g, ' ').trim().toLowerCase();
}

const EXACT_TEXT_TO_CATALOG_KEY: Record<string, string> = {
  // STEP_VOICE_GUIDES (ta + en)
  [normalizeLookupKey('முதலில் உங்கள் மொழியைத் தேர்வு செய்யுங்கள். ஸ்பீக்கர் பட்டனை அழுத்துங்கள்.')]: 'step.language',
  [normalizeLookupKey('First choose your language. Tap any speaker icon to listen.')]: 'step.language',
  [normalizeLookupKey('உங்கள் வேலை மற்றும் சம்பளம் பேச மைக் பட்டனை அழுத்துங்கள்.')]: 'step.deal',
  [normalizeLookupKey('Tap a big microphone button to speak the deal, or use the sample deal.')]: 'step.deal',
  [normalizeLookupKey('ஒரு ஐகானைத் தொட்டு அதைக் கேட்கலாம் அல்லது மாற்றலாம்.')]: 'step.terms',
  [normalizeLookupKey('Tap any speaker icon to hear each field read aloud.')]: 'step.terms',
  [normalizeLookupKey('உங்கள் மொழியில் ஒப்பந்தத்தைக் கேட்டு சரி அல்லது தவறு அழுத்துங்கள்.')]: 'step.readback',
  [normalizeLookupKey('Listen to the terms in your language and tap Yes or No.')]: 'step.readback',
  [normalizeLookupKey('திரையில் உள்ள 4 இலக்க எண்ணை சத்தமாகச் சொல்லுங்கள்.')]: 'step.verify',
  [normalizeLookupKey('Speak the 4-digit code shown on screen aloud.')]: 'step.verify',
  [normalizeLookupKey('இது உங்கள் ஒப்பந்த ஆதார அட்டை. கேட்க ஸ்பீக்கரை அழுத்துங்கள்.')]: 'step.seal',
  [normalizeLookupKey('This is your sealed evidence card. Tap any speaker to listen.')]: 'step.seal',
  [normalizeLookupKey('இன்று வேலை நடந்ததா, பணம் கிடைத்ததா? சரி அல்லது தவறு அழுத்துங்கள்.')]: 'step.checkin',
  [normalizeLookupKey('Listen to the daily or weekly question and tap Yes or No.')]: 'step.checkin',
  [normalizeLookupKey('பணம் கிடைக்கவில்லை என்றால் சிவப்பு பட்டனை அழுத்துங்கள்.')]: 'step.dispute',
  [normalizeLookupKey('If you were not paid, press the red button to replay your terms.')]: 'step.dispute',
  [normalizeLookupKey('இது உங்கள் டிஜிட்டல் கூலி கணக்கு. ரொக்கம், யுபிஐ மற்றும் மீதித் தொகையை இங்கே பார்க்கலாம்.')]: 'step.finance',
  [normalizeLookupKey('இது உதவி மையம். புகார் கடிதத்தை இங்கே கேட்கலாம்.')]: 'step.helper',
  [normalizeLookupKey('கீபேட் போனில் 1 அழுத்தினால் சரி, 2 அழுத்தினால் தவறு.')]: 'step.keypad',
  [normalizeLookupKey('பின்-மொழிபெயர்ப்பு பிழை சோதனை. 20 மாதிரி ஒப்பந்தங்களைச் சோதிக்கலாம்.')]: 'step.lab',
  [normalizeLookupKey('நேரடி வேலை மற்றும் செலவு அறிக்கை. இந்த அறையின் பதிவுகள் மற்றும் மாதச் செலவைப் பார்க்கலாம்.')]: 'step.impact',
  [normalizeLookupKey('தொழிலாளர் சம்மதத்துடன் பகிரப்பட்ட read-only வருமானச் சான்று.')]: 'step.statement',

  // localizePromptSpeech
  [normalizeLookupKey('இரு நிமிடங்களில் முழு ஒப்பந்தத்தைக் காண கீழுள்ள OMR மாதிரி காட்சியைத் தொடவும்.')]: 'prompt.demo_intro',
  [normalizeLookupKey('ஒவ்வொரு ஸ்பீக்கர் பட்டனையும் தொட்டு விவரங்களைக் கேளுங்கள் அல்லது மாற்றுங்கள்.')]: 'prompt.terms_intro',
  [normalizeLookupKey('வேறு குரல் சோதனை: தவறான நபர் உறுதிப்படுத்த முயல்வதைச் சோதிக்க இதை இயக்கவும்.')]: 'prompt.verify_switch',
  [normalizeLookupKey('குரல் முந்தைய பதிவுடன் பொருந்தவில்லை. முத்திரையிடுவது தடுக்கப்பட்டது.')]: 'prompt.verify_blocked',
  [normalizeLookupKey('Voice does not match the earlier recording. Sealing is blocked.')]: 'prompt.verify_blocked',
  [normalizeLookupKey('விருப்பப் படி: வலுவான உறுதிப்பாட்டிற்கு அடையாள அட்டை அல்லது ரசீது சேர்க்கவும்.')]: 'prompt.seal_doc_optional',
  [normalizeLookupKey('இது ஒப்புக்கொண்டதற்கான ஆதாரம் மட்டுமே; நீதிமன்றத் தீர்ப்பு அல்ல.')]: 'prompt.seal_disclaimer',
  [normalizeLookupKey('ஒப்பந்ததாரர் ரொக்கம் அல்லது யுபிஐ தொகையைப் பதிவிடுவார். தொழிலாளர் சரி என உறுதிப்படுத்திய பின்னரே கணக்கில் சேரும்.')]: 'prompt.cash_rules',
  [normalizeLookupKey('உங்கள் வருமான PDF சான்றைப் பதிவிறக்கவும் அல்லது வெளிப்படையான அனுமதியுடன் மட்டும் பகிரவும்.')]: 'prompt.history_intro',
  [normalizeLookupKey('கீபேட் போன் கட்டணமில்லா IVR சிமுலேஷன். தமிழ், ஆங்கிலம் அல்லது இந்தி தேர்வு செய்து 4 இலக்க எண்ணை அழுத்தி 1 மூலம் சம்மதிக்கவும்.')]: 'prompt.ivr_intro',

  // Walkthrough tour slides
  [normalizeLookupKey('முதல் படி: உங்கள் மொழியில் பேசுங்கள். எழுதத் தேவையில்லை. வேலை, நாள் சம்பளம் மற்றும் முன்பணம் பற்றி மைக்கில் சொல்லுங்கள்.')]: 'tour.speak',
  [normalizeLookupKey('இரண்டாம் படி: ஜுபான் உங்கள் மொழியில் ஒப்பந்தத்தைத் திரும்பப் படித்துக் காட்டும். இருவரும் சரி சொன்னால் மட்டுமே பதிவு ஆகும்.')]: 'tour.readback',
  [normalizeLookupKey('மூன்றாம் படி: இருவரும் 4 இலக்க கோட் சொல்ல வேண்டும். பின்பு உங்கள் ஒப்பந்த ஆதார அட்டை போனில் சேமிக்கப்படும்.')]: 'tour.seal',
  [normalizeLookupKey('நான்காம் படி: தினமும் வேலை மற்றும் வார சம்பளம் கணக்கு. பச்சை சரி அல்லது சிவப்பு தவறு அழுத்துங்கள்.')]: 'tour.checkin',
  [normalizeLookupKey('ஐந்தாம் படி: பணம் கிடைக்கவில்லை என்றால் சிவப்பு பட்டனை அழுத்துங்கள். மீதி சம்பளம் கணக்கு பார்த்து இலவச சட்ட உதவி பெறலாம்.')]: 'tour.dispute',

  // Greetings & IVR
  [normalizeLookupKey('வணக்கம். ஜுபான் உங்கள் ஒப்பந்தத்தை பதிவு செய்யும்.')]: 'lang.greeting',
  [normalizeLookupKey('ஜுபான் கட்டணமில்லா IVR சிமுலேஷனுக்கு நல்வரவு. தமிழுக்கு 1, ஆங்கிலத்திற்கு 2, இந்திக்கு 3 அழுத்தவும்.')]: 'ivr.welcome',
  [normalizeLookupKey('உங்கள் 4 இலக்க ஒப்பந்த எண்ணை அழுத்தி ஹாஷ் (#) அழுத்தவும், அல்லது நேரடியாக # அழுத்தவும்.')]: 'ivr.ask_deal_code',
  [normalizeLookupKey('எண் கிடைக்கவில்லை. தற்போதைய ஒப்பந்த விவரத்தைத் திறக்க # அழுத்தவும்.')]: 'ivr.not_found',
  [normalizeLookupKey('தவறு என பதிவு செய்யப்பட்டது. சரிபார்ப்புக்கு அனுப்பப்பட்டது.')]: 'ivr.declined',
  [normalizeLookupKey('சரி என சம்மதிக்க 1 அழுத்தவும். தவறு என மறுக்க 2 அழுத்தவும். பிரதம மந்திரி காப்பீட்டுத் திட்டங்களுக்கு 3 அழுத்தவும். வருமானக் கணக்கு கேட்க 4 அழுத்தவும். மீண்டும் கேட்க 9 அழுத்தவும்.')]: 'ivr.legend',
  [normalizeLookupKey('இங்கு உங்கள் சம்மதத்துடன் மட்டுமே வருமானச் சான்று பகிரப்படும். வங்கி PIN அல்லது OTP ஒருபோதும் பகிரப்படாது.')]: 'history.privacy',
  [normalizeLookupKey('மைக் செயல்படவில்லை. தமிழ் OMR மாதிரி பொத்தானை அழுத்தவும் அல்லது கீழே தட்டச்சு செய்யவும்.')]: 'deal.mic_inactive',
  [normalizeLookupKey('Record marked Void.')]: 'error.void_record',
  [normalizeLookupKey('ஒருவர் சம்மதம் தரவில்லை, அதனால் இந்த ஒப்பந்தம் ரத்து செய்யப்பட்டது.')]: 'error.void_record',
  [normalizeLookupKey('Hash mismatch detected.')]: 'error.hash_mismatch',
  [normalizeLookupKey('Check the role. The statement matches the other party.')]: 'error.role_mismatch',
  [normalizeLookupKey('ஒப்பந்தம் மீண்டும் ஒலிபரப்பப்பட்டு தீர்க்கப்பட்டது.')]: 'dispute.resolved',
};

// ---------------------------------------------------------------------------
// 6. Dynamic Sentence Pattern Matchers (For Dynamic English/Mixed Alerts)
// ---------------------------------------------------------------------------

function matchDynamicSentencePattern(raw: string): string | null {
  const text = raw.trim();
  const lower = text.toLowerCase();

  // Microphone errors from describeMicError()
  if (lower.includes('microphone permission denied')) {
    return TAMIL_SPEECH_CATALOG['error.mic_denied'].staticText!;
  }
  if (lower.includes('no working microphone was detected')) {
    return TAMIL_SPEECH_CATALOG['error.mic_not_found'].staticText!;
  }
  if (lower.includes('microphone is currently in use')) {
    return TAMIL_SPEECH_CATALOG['error.mic_busy'].staticText!;
  }
  if (lower.includes('no speech was detected') || lower.includes('without picking up any voice')) {
    return TAMIL_SPEECH_CATALOG['error.mic_no_speech'].staticText!;
  }
  if (lower.includes('failed due to a network issue')) {
    return TAMIL_SPEECH_CATALOG['error.mic_network'].staticText!;
  }
  if (lower.includes('voice recognition is not supported for this language')) {
    return TAMIL_SPEECH_CATALOG['error.mic_unsupported_lang'].staticText!;
  }
  if (lower.includes('microphone listening stopped unexpectedly')) {
    return TAMIL_SPEECH_CATALOG['error.mic_aborted'].staticText!;
  }
  if (lower.includes('secure https connection')) {
    return TAMIL_SPEECH_CATALOG['error.mic_https'].staticText!;
  }
  if (lower.includes('speech recognition is not supported in this browser') || lower.includes('speech recognition is not active')) {
    return TAMIL_SPEECH_CATALOG['error.mic_browser_unsupported'].staticText!;
  }
  if (lower.includes('microphone is not working right now')) {
    return TAMIL_SPEECH_CATALOG['error.mic_generic'].staticText!;
  }

  // StatementViewerPage English sentence -> pure Tamil
  const stmtMatch = text.match(
    /^Read-only Zubaan earnings statement for (.+?)\.\s*(\d+)\s*days confirmed at\s*(\d+)\s*rupees per day\.\s*Total earned\s*(\d+)\s*rupees/i
  );
  if (stmtMatch) {
    const [, worker, days, rate, earned] = stmtMatch;
    return `படிக்க மட்டுமே ஆன சுபான் வருமானச் சான்று. தொழிலாளர் ${translateValueToPureTamil(
      worker
    )}. நாள் ஒன்றுக்கு ${numberToTamilWords(
      Number(rate)
    )} ரூபாய் வீதம் ${numberToTamilWords(
      Number(days)
    )} நாட்கள் உறுதி செய்யப்பட்டுள்ளன. மொத்தம் சம்பாதித்தது ${numberToTamilWords(
      Number(earned)
    )} ரூபாய். தொலைபேசி எண்கள் மற்றும் அடையாள எண்கள் சேர்க்கப்படவில்லை. கடன் மதிப்பெண் இல்லை. கடன் முடிவை கடன் வழங்குநரே எடுப்பார்.`;
  }

  // Case notes demo string
  if (lower.includes('came to the omr sholinganallur legal-aid desk')) {
    return 'சென்னை சோழிங்கநல்லூர் பழைய மகாபலிபுரம் சாலை சட்ட உதவி மையத்தில் கார்த்திக் புகார் அளித்துள்ளார். இருபது உறுதி செய்யப்பட்ட வேலை நாட்களுக்கான கட்டுமானக் கொத்தனார் கூலி பதினாறாயிரம் ரூபாயில், இரண்டாயிரம் ரூபாய் முன்பணம், எட்டாயிரம் ரூபாய் ரொக்கம் மற்றும் இரண்டாயிரம் ரூபாய் மின்னணுப் பணப்பரிமாற்றம் வழங்கப்பட்டுள்ளது. மீதி நான்காயிரம் ரூபாய் நிலுவையில் உள்ளது.';
  }

  // Extended demo case note
  if (lower.includes('extended demo: contractor claimed')) {
    return 'விரிவான மாதிரி விவரம்: ஒப்பந்ததாரர் நாள் ஒன்றுக்கு அறுநூறு ரூபாய் என்று கூறினார். ஆனால் பதிவு செய்த ஒப்பந்தப்படி ஆறு நாட்களுக்கு நாள் ஒன்றுக்கு எண்ணூறு ரூபாய் வீதம் ஆயிரம் ரூபாய் முன்பணம் கழித்து மூவாயிரத்து எண்ணூறு ரூபாய் நிலுவையில் உள்ளது.';
  }

  // Saved agreements intro with count
  const savedMatch = text.match(/^இந்த போனில் (\d+) சேமிக்கப்பட்ட ஒப்பந்தங்கள் உள்ளன/);
  if (savedMatch) {
    return TAMIL_SPEECH_CATALOG['prompt.saved_intro'].render!({
      count: Number(savedMatch[1]),
    });
  }

  // IVR scheme menu prompt
  if (text.includes('PMSBY ஆண்டு 20 ரூபாய்') && text.includes('PMJJBY ஆண்டு 436 ரூபாய்')) {
    return TAMIL_SPEECH_CATALOG['ivr.scheme_menu'].staticText!;
  }

  // IVR scheme phone / office confirmation
  const phoneMatch = text.match(/^நன்றி\s+(.+?)\.\s*PMSBY மற்றும் PMJJBY/);
  if (phoneMatch) {
    return `நன்றி ${translateValueToPureTamil(
      phoneMatch[1]
    )}. பிரதமர் விபத்து காப்பீட்டுத் திட்டம் மற்றும் பிரதமர் ஆயுள் காப்பீட்டுத் திட்ட ஆவணப் பட்டியலும் வரைவு விண்ணப்ப இணைப்பும் உங்கள் தொலைபேசிக்கு மாதிரியாக அனுப்பப்பட்டுள்ளன.`;
  }

  // Discrepancy English title inside Tamil itemSpeech
  const conflictMatch = text.match(
    /^Amount Conflict on (.+?)\s*\(([^)]+)\)\.\s*(.*)$/i
  );
  if (conflictMatch) {
    return `தொகை முரண்பாடு, தேதி ${translateValueToPureTamil(
      conflictMatch[1]
    )}. ${translateValueToPureTamil(conflictMatch[3])}`;
  }

  const awaitingMatch = text.match(
    /^Awaiting (Worker|Contractor) Confirmation\s*\(([^)]+)\)\.\s*(.*)$/i
  );
  if (awaitingMatch) {
    const who =
      awaitingMatch[1].toLowerCase() === 'worker' ? 'தொழிலாளர்' : 'ஒப்பந்ததாரர்';
    return `${who} உறுதிப்படுத்தலுக்காகக் காத்திருக்கிறது. ${translateValueToPureTamil(
      awaitingMatch[3]
    )}`;
  }

  // TermsCardGrid totalExpectedPay with English "rupees, balance after advance"
  const totalPayMatch = text.match(
    /^மொத்த சம்பளம்:\s*(\d+)\s*rupees,\s*balance after advance\s*(\d+)\s*rupees\.?$/i
  );
  if (totalPayMatch) {
    return `மொத்த சம்பளம் ${numberToTamilWords(
      Number(totalPayMatch[1])
    )} ரூபாய். முன்பணம் கழித்து மீதித் தொகை ${numberToTamilWords(
      Number(totalPayMatch[2])
    )} ரூபாய்.`;
  }

  // Pure 4-digit spaced verification code
  if (/^\d(\s+\d){3}$/.test(text)) {
    return TAMIL_SPEECH_CATALOG['verify.digits'].render!({ code: text });
  }

  return null;
}

// ---------------------------------------------------------------------------
// 7. Public Resolver & Catalog Export
// ---------------------------------------------------------------------------

/**
 * Resolves any speaker-icon or voice request strictly into backend
 * pre-translated pure Tamil text (guaranteed zero Latin/English words).
 */
export function resolveTamilSpeech(input: {
  key?: string;
  params?: TamilSpeechParams;
  text?: string;
}): ResolvedTamilSpeech {
  const key = typeof input.key === 'string' ? input.key.trim() : '';
  const params = input.params || {};

  // 1. Direct lookup in pre-translated backend catalog
  if (key && TAMIL_SPEECH_CATALOG[key]) {
    const entry = TAMIL_SPEECH_CATALOG[key];
    const rendered = entry.render
      ? entry.render(params)
      : entry.staticText || '';
    return {
      tamilText: enforceZeroLatinGuard(rendered),
      source: 'catalog',
      key,
    };
  }

  const rawText = typeof input.text === 'string' ? input.text.trim() : '';
  if (!rawText) {
    return {
      tamilText: TAMIL_SPEECH_CATALOG['lang.greeting'].staticText!,
      source: 'catalog',
      key: 'lang.greeting',
    };
  }

  // 2. Exact match against known static prompts
  const exactKey = EXACT_TEXT_TO_CATALOG_KEY[normalizeLookupKey(rawText)];
  if (exactKey && TAMIL_SPEECH_CATALOG[exactKey]) {
    const entry = TAMIL_SPEECH_CATALOG[exactKey];
    const rendered = entry.render
      ? entry.render(params)
      : entry.staticText || '';
    return {
      tamilText: enforceZeroLatinGuard(rendered),
      source: 'exact',
      key: exactKey,
    };
  }

  // 3. Pattern-matched dynamic templates
  const patternMatched = matchDynamicSentencePattern(rawText);
  if (patternMatched) {
    return {
      tamilText: enforceZeroLatinGuard(patternMatched),
      source: 'pattern',
    };
  }

  // 4. Full pure-Tamil dictionary + number + phonetic sanitizer
  return {
    tamilText: enforceZeroLatinGuard(translateValueToPureTamil(rawText)),
    source: 'translated',
  };
}

function enforceZeroLatinGuard(text: string): string {
  return text
    .replace(/[A-Za-z]+/g, (word) => transliterateWordToTamil(word))
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,!?])/g, '$1')
    .trim();
}

export function getTamilSpeechCatalogSnapshot(): {
  version: string;
  language: 'ta';
  count: number;
  entries: Array<{ key: string; description: string; sampleTamilText: string }>;
} {
  const entries = Object.entries(TAMIL_SPEECH_CATALOG).map(([key, entry]) => {
    const sample = entry.staticText
      ? entry.staticText
      : entry.render
      ? entry.render({
          count: 2,
          code: '4821',
          name: 'கார்த்திக்',
          workerName: 'கார்த்திக்',
          employerName: 'முருகன்',
          place: 'சென்னை சோழிங்கநல்லூர் பழைய மகாபலிபுரம் சாலை',
          workType: 'கட்டுமானக் கொத்தனார் வேலை',
          dailyRate: 800,
          days: 20,
          totalExpectedPay: 16000,
          confirmedDays: 20,
          earned: 16000,
          totalPaid: 12000,
          unpaidAmount: 4000,
        })
      : '';
    return {
      key,
      description: entry.description,
      sampleTamilText: enforceZeroLatinGuard(sample),
    };
  });

  return {
    version: '1.0.0',
    language: 'ta',
    count: entries.length,
    entries,
  };
}
