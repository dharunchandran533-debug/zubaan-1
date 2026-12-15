import { AnimatePresence, motion } from 'motion/react';
import { PhoneCall, PhoneOff, Search, Volume2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { localizePromptSpeech } from '../data/i18n';
import { LANGUAGES, SAMPLE_SCENARIOS, buildReadBackScript } from '../data/samples';
import {
  AgreementTerms,
  CheckInEntry,
  FinancialSummary,
  LanguageCode,
  LedgerEntry,
} from '../types';
import { StoredAgreementRecord } from '../utils/db';
import { computeFinancialSummary, formatRupees } from '../utils/finance';
import { playSoftTone, speakText, stopSpeaking } from '../utils/speech';
import { AnimatedCheckmark } from './AnimatedCheckmark';
import { SpeakButton } from './SpeakButton';

interface KeypadModeProps {
  agreementId: string;
  verificationCode: string;
  workerName: string;
  employerName: string;
  workerLang: LanguageCode;
  terms: AgreementTerms;
  checkIns: CheckInEntry[];
  ledger: LedgerEntry[];
  savedAgreements: StoredAgreementRecord[];
  onConfirmPendingEntry?: (entryId: string) => void;
}

type IvrLang = LanguageCode;
type CallStage =
  | 'idle'
  | 'lang_menu'
  | 'deal_code'
  | 'summary_menu'
  | 'scheme_menu'
  | 'scheme_phone'
  | 'scheme_office'
  | 'agreed'
  | 'declined';

interface ResolvedDealData {
  code: string;
  agreementId: string;
  workerName: string;
  employerName: string;
  terms: AgreementTerms;
  summary: FinancialSummary;
  pendingEntry: LedgerEntry | null;
}

const IVR_PROMPTS: Record<
  IvrLang,
  {
    langLabel: string;
    welcome: string;
    askDealCode: string;
    notFound: string;
    menuInstruction: (d: ResolvedDealData) => string;
    schemeMenuPrompt: string;
    schemePhoneConfirm: (d: ResolvedDealData) => string;
    schemeOfficeConfirm: (d: ResolvedDealData) => string;
    confirmedMsg: (d: ResolvedDealData) => string;
    declinedMsg: string;
    legendSpeech: string;
  }
> = {
  ta: {
    langLabel: 'தமிழ் (Tamil)',
    welcome:
      'ஜுபான் கட்டணமில்லா IVR சிமுலேஷனுக்கு நல்வரவு. தமிழுக்கு 1, ஆங்கிலத்திற்கு 2, இந்திக்கு 3 அழுத்தவும்.',
    askDealCode:
      'உங்கள் 4 இலக்க ஒப்பந்த எண்ணை அழுத்தி ஹாஷ் (#) அழுத்தவும், அல்லது நேரடியாக # அழுத்தவும்.',
    notFound:
      'எண் கிடைக்கவில்லை. தற்போதைய ஒப்பந்த விவரத்தைத் திறக்க # அழுத்தவும்.',
    menuInstruction: (d) =>
      `ஒப்பந்த எண் ${d.code}. ${d.workerName}. ${d.terms.workType}. சம்பாதித்தது ${d.summary.totalEarned} ரூபாய், பெற்றது ${d.summary.totalSettled} ரூபாய், மீதி ${d.summary.remainingBalance} ரூபாய். ${
        d.pendingEntry
          ? `${d.pendingEntry.amount} ரூபாய் நிலுவை கட்டண சம்மதம் காத்திருக்கிறது. `
          : ''
      }சரி என சம்மதிக்க 1 அழுத்தவும். தவறு என மறுக்க 2 அழுத்தவும். பிரதம மந்திரி காப்பீட்டுத் திட்டம் மற்றும் ஆவண வழிகாட்டிக்கு 3 அழுத்தவும். முழு கணக்கு கேட்க 4 அழுத்தவும். மீண்டும் கேட்க 9 அழுத்தவும்.`,
    schemeMenuPrompt:
      'பிரதம மந்திரி காப்பீட்டுத் திட்டங்கள்: PMSBY ஆண்டு 20 ரூபாய் விபத்து காப்பீடு (வயது 18 முதல் 70), PMJJBY ஆண்டு 436 ரூபாய் ஆயுள் காப்பீடு (வயது 18 முதல் 50). தேவையான ஆவணங்கள்: ஆதார் அட்டை, வங்கி பாஸ்புக் மற்றும் வாரிசுதாரர் பெயர். உங்கள் போனுக்கு வரைவுப் படிவம் மற்றும் பட்டியல் பெற 1 அழுத்தவும். வங்கி, CSC அல்லது அரசு நல அலுவலகத்தில் நேரடியாகப் பெற 2 அழுத்தவும்.',
    schemePhoneConfirm: (d) =>
      `நன்றி ${d.workerName}. PMSBY மற்றும் PMJJBY ஆவணப் பட்டியல் மற்றும் வரைவு விண்ணப்ப இணைப்பு உங்கள் போனுக்கு (சிமுலேஷன்) அனுப்பப்பட்டது.`,
    schemeOfficeConfirm: (d) =>
      `குறியீட்டு எண் ${d.code}-INS பதிவு செய்யப்பட்டது. ஆதார் மற்றும் வங்கி பாஸ்புக்குடன் அருகிலுள்ள வங்கி, CSC அல்லது தொழிலாளர் நல அலுவலகத்தில் பெறலாம்.`,
    confirmedMsg: (d) =>
      d.pendingEntry
        ? `நன்றி ${d.workerName}. ${d.pendingEntry.amount} ரூபாய் கட்டணம் கீபேட் வழியாக உறுதி செய்யப்பட்டது.`
        : `நன்றி ${d.workerName}. கீபேட் வழியாக சரி பதிவு செய்யப்பட்டது.`,
    declinedMsg: 'தவறு என பதிவு செய்யப்பட்டது. சரிபார்ப்புக்கு அனுப்பப்பட்டது.',
    legendSpeech:
      'சரி என சம்மதிக்க 1 அழுத்தவும். தவறு என மறுக்க 2 அழுத்தவும். பிரதம மந்திரி காப்பீட்டுத் திட்டங்களுக்கு 3 அழுத்தவும். வருமானக் கணக்கு கேட்க 4 அழுத்தவும். மீண்டும் கேட்க 9 அழுத்தவும்.',
  },
  en: {
    langLabel: 'English',
    welcome:
      'Welcome to Zubaan Toll-Free IVR Simulation. Press 1 for Tamil, Press 2 for English, Press 3 for Hindi.',
    askDealCode:
      'Enter your 4-digit Deal Code on the keypad and press Hash, or press Hash to open your active deal.',
    notFound:
      'Deal code not found. Loading your active agreement summary. Please press Hash or try 4821.',
    menuInstruction: (d) =>
      `Deal ${d.code} found for ${d.workerName}. ${d.terms.workType}. Earned ${d.summary.totalEarned} rupees for ${d.summary.confirmedDaysWorked} days. Paid ${d.summary.totalSettled} rupees. Remaining balance ${d.summary.remainingBalance} rupees. ${
        d.pendingEntry
          ? `Pending payment ${d.pendingEntry.amount} rupees awaits confirmation.`
          : ''
      } Press 1 for Yes to confirm. Press 2 for No. Press 3 for PM Insurance Schemes and document checklist. Press 4 to hear earnings again. Press 9 to repeat.`,
    schemeMenuPrompt:
      'PM Insurance Scheme Mapping: PMSBY is 20 rupees per year for accident cover, ages 18 to 70. PMJJBY is 436 rupees per year for life cover, ages 18 to 50. Required documents: Aadhaar Card, Savings Bank Passbook, and Nominee Name. Press 1 to receive the draft packet on your phone. Press 2 for a reference number to collect and submit at your nearest Bank, CSC, or Welfare Office.',
    schemePhoneConfirm: (d) =>
      `Thank you ${d.workerName}. Your PMSBY and PMJJBY document checklist and draft packet link have been queued for your phone (IVR simulation).`,
    schemeOfficeConfirm: (d) =>
      `Office reference ${d.code}-INS ready. Take your Aadhaar and Bank Passbook to your Bank branch, CSC, or Welfare Office to submit your draft packet.`,
    confirmedMsg: (d) =>
      d.pendingEntry
        ? `Thank you ${d.workerName}. Pending ${d.pendingEntry.amount} rupees payment confirmed via keypad.`
        : `Thank you ${d.workerName}. Yes recorded on phone keypad.`,
    declinedMsg: 'No recorded on keypad. Entry flagged for review.',
    legendSpeech:
      'Press 1 to confirm payment or agreement. Press 2 to flag discrepancy. Press 3 for PM insurance scheme mapping and documents. Press 4 to hear earnings and balance summary. Press 9 to repeat menu.',
  },
  hi: {
    langLabel: 'हिन्दी (Hindi)',
    welcome:
      'ज़ुबान टोल-फ्री आईवीआर सिमुलेशन में आपका स्वागत है। तमिल के लिए 1, अंग्रेज़ी के लिए 2, हिन्दी के लिए 3 दबाएं।',
    askDealCode:
      'अपना 4 अंकों का डील कोड दबाएं और हैश (#) दबाएं, या चालू डील सुनने के लिए # दबाएं।',
    notFound:
      'डील कोड नहीं मिला। चालू डील या 4821 सुनने के लिए हैश (#) दबाएं।',
    menuInstruction: (d) =>
      `डील कोड ${d.code}, ${d.workerName}। ${d.terms.workType}। ${d.summary.confirmedDaysWorked} दिन की कमाई ${d.summary.totalEarned} रुपये, कुल मिला ${d.summary.totalSettled} रुपये, बाकी पैसा ${d.summary.remainingBalance} रुपये। ${
        d.pendingEntry
          ? `${d.pendingEntry.amount} रुपये का भुगतान पुष्टि के लिए बाकी है। `
          : ''
      }हाँ के लिए 1 दबाएं। नहीं के लिए 2 दबाएं। पीएम बीमा योजना और दस्तावेज़ गाइड के लिए 3 दबाएं। कमाई सुनने के लिए 4 दबाएं। दोहराने के लिए 9 दबाएं।`,
    schemeMenuPrompt:
      'पीएम बीमा योजनाएं: PMSBY 20 रुपये वार्षिक दुर्घटना बीमा (उम्र 18 से 70) और PMJJBY 436 रुपये वार्षिक जीवन बीमा (उम्र 18 से 50)। जरूरी दस्तावेज़: आधार कार्ड, बैंक पासबुक और नॉमिनी नाम। फ़ोन पर ड्राफ्ट पैकेट पाने के लिए 1 दबाएं। बैंक, CSC या सरकारी कल्याण कार्यालय से प्राप्त करने के लिए 2 दबाएं।',
    schemePhoneConfirm: (d) =>
      `धन्यवाद ${d.workerName}। PMSBY और PMJJBY दस्तावेज़ सूची व ड्राफ्ट लिंक आपके फ़ोन (सिमुलेशन) पर भेज दिया गया है।`,
    schemeOfficeConfirm: (d) =>
      `कार्यालय संदर्भ ${d.code}-INS तैयार है। आधार और बैंक पासबुक लेकर बैंक शाखा, CSC या कल्याण केंद्र जाएं।`,
    confirmedMsg: (d) =>
      d.pendingEntry
        ? `धन्यवाद ${d.workerName}। ${d.pendingEntry.amount} रुपये का भुगतान कीपैड से पक्का हो गया।`
        : `धन्यवाद ${d.workerName}। कीपैड से हाँ दर्ज हो गया है।`,
    declinedMsg: 'नहीं दर्ज हुआ। यह एंट्री जांच के लिए भेजी गई है।',
    legendSpeech:
      'पुष्टि के लिए 1 दबाएं। गड़बड़ी बताने के लिए 2 दबाएं। पीएम बीमा योजना गाइड के लिए 3 दबाएं। कमाई सुनने के लिए 4 और दोहराने के लिए 9 दबाएं।',
  },
  te: {
    langLabel: 'తెలుగు (Telugu)',
    welcome:
      'జుబాన్ టోల్-ఫ్రీ IVR కు స్వాగతం. తమిళం కోసం 1, ఇంగ్లీష్ కోసం 2, హిందీ కోసం 3, తెలుగు కోసం 4 నొక్కండి.',
    askDealCode:
      'మీ 4 అంకెల డీల్ కోడ్ నమోదు చేసి హ్యాష్ (#) నొక్కండి, లేదా ప్రస్తుత డీల్ కోసం # నొక్కండి.',
    notFound: 'కోడ్ కనపడలేదు. ప్రస్తుత ఒప్పందం కోసం # నొక్కండి.',
    menuInstruction: (d) =>
      `డీల్ ${d.code}, ${d.workerName}. సంపాదన ${d.summary.totalEarned} రూపాయలు, చెల్లింపు ${d.summary.totalSettled} రూపాయలు, మిగిలిన మొత్తం ${d.summary.remainingBalance} రూపాయలు. అవును కోసం 1, కాదు కోసం 2, పీఎం బీమా పథకాల కోసం 3, లెక్క కోసం 4, మళ్ళీ వినడానికి 9 నొక్కండి.`,
    schemeMenuPrompt:
      'పీఎం బీమా పథకాలు: PMSBY సంవత్సరానికి 20 రూపాయలు, PMJJBY సంవత్సరానికి 436 రూపాయలు. కావాల్సిన పత్రాలు: ఆధార్, బ్యాంక్ పాస్‌బుక్, నామినీ పేరు. ఫోన్‌లో పొందడానికి 1, బ్యాంక్ లేదా ప్రభుత్వ కార్యాలయ రిఫరెన్స్ కోసం 2 నొక్కండి.',
    schemePhoneConfirm: (d) =>
      `ధన్యవాదాలు ${d.workerName}. బీమా పత్రాల జాబితా మీ ఫోన్‌కు పంపబడింది (సిమ్యులేషన్).`,
    schemeOfficeConfirm: (d) =>
      `రిఫరెన్స్ ${d.code}-INS సిద్ధంగా ఉంది. ఆధార్ మరియు పాస్‌బుక్‌తో బ్యాంక్ లేదా సంక్షేమ కార్యాలయానికి వెళ్ళండి.`,
    confirmedMsg: (d) =>
      `ధన్యవాదాలు ${d.workerName}. కీప్యాడ్ ద్వారా అవును నమోదు అయింది.`,
    declinedMsg: 'కాదు నమోదు అయింది. సమీక్షకు పంపబడింది.',
    legendSpeech:
      'నిర్ధారించడానికి 1, తేడాకు 2, పీఎం బీమా పథకాలకు 3, ఆదాయం వినడానికి 4, మళ్ళీ వినడానికి 9 నొక్కండి.',
  },
  bn: {
    langLabel: 'বাংলা (Bengali)',
    welcome:
      'জুবান টোল-ফ্রি IVR-এ স্বাগতম। তামিলের জন্য ১, ইংরেজির জন্য ২, হিন্দির জন্য ৩, বাংলার জন্য ৫ চাপুন।',
    askDealCode:
      'আপনার ৪ সংখ্যার ডিল কোড লিখে হ্যাশ (#) চাপুন, অথবা চালু ডিল শুনতে # চাপুন।',
    notFound: 'কোড পাওয়া যায়নি। চালু চুক্তি শুনতে # চাপুন।',
    menuInstruction: (d) =>
      `ডিল ${d.code}, ${d.workerName}। আয় ${d.summary.totalEarned} টাকা, পাওয়া গেছে ${d.summary.totalSettled} টাকা, বাকি ${d.summary.remainingBalance} টাকা। হ্যাঁ বলতে ১, না বলতে ২, পিএম বীমা প্রকল্পের জন্য ৩, হিসাব শুনতে ৪, আবার শুনতে ৯ চাপুন।`,
    schemeMenuPrompt:
      'পিএম বীমা প্রকল্প: PMSBY বছরে ২০ টাকা দুর্ঘটনা বীমা, PMJJBY বছরে ৪৩৬ টাকা জীবন বীমা। প্রয়োজনীয় কাগজ: আধার কার্ড, ব্যাঙ্ক পাসবুক ও নমিনির নাম। ফোনে পেতে ১, ব্যাঙ্ক বা সরকারি অফিসে জমা দিতে ২ চাপুন।',
    schemePhoneConfirm: (d) =>
      `ধন্যবাদ ${d.workerName}। বীমা নথির তালিকা আপনার ফোনে পাঠানো হয়েছে (সিমুলেশন)।`,
    schemeOfficeConfirm: (d) =>
      `অফিস রেফারেন্স ${d.code}-INS তৈরি। আধার ও পাসবুক নিয়ে ব্যাঙ্ক বা কল্যাণ কেন্দ্রে যান।`,
    confirmedMsg: (d) =>
      `ধন্যবাদ ${d.workerName}। কিপ্যাডে হ্যাঁ নথিভুক্ত হয়েছে।`,
    declinedMsg: 'না নথিভুক্ত হয়েছে। যাচাইয়ের জন্য পাঠানো হয়েছে।',
    legendSpeech:
      'নিশ্চিত করতে ১, গরমিল জানাতে ২, পিএম বীমা প্রকল্পের জন্য ৩, আয়ের হিসাব শুনতে ৪ এবং আবার শুনতে ৯ চাপুন।',
  },
};

interface IvrUiStrings {
  simBadge: string;
  pageTitle: string;
  pageDesc: string;
  voiceMenuHeading: string;
  retrieveHeading: string;
  loadedDeal: string;
  earned: string;
  paid: string;
  remaining: string;
  guideHeading: string;
  pressPrefix: string;
  confirmDesc: string;
  flagDesc: string;
  hearSummaryDesc: string;
  repeatDesc: string;
  zeroStarDesc: string;
  notFoundErr: (code: string, fallbackCode: string) => string;
  lcdBrand: string;
  lcdReadyTitle: string;
  lcdReadySub: string;
  lcdSelectLang: string;
  lcdEnterCode: string;
  lcdPressHashFor: (code: string) => string;
  lcdDealLabel: string;
  lcdBalanceDue: string;
  lcdPending: string;
  lcdPress1: string;
  lcdSavedSuffix: string;
  lcdFlaggedSuffix: string;
  lcdConfirmFor: (code: string) => string;
  lcdReviewFor: (code: string) => string;
  callBtn: string;
  endBtn: string;
  balShort: string;
  repeatShort: string;
  langShort: string;
  lookupShort: string;
  codeShort: string;
}

const IVR_UI: Record<IvrLang, IvrUiStrings> = {
  ta: {
    simBadge: 'IVR சிமுலேஷன் · கட்டணமில்லா எண் 1800-000-ZUBAAN (தொலைபேசி மாதிரி)',
    pageTitle: 'கீபேட் போன் கட்டணமில்லா IVR முறை',
    pageDesc:
      '₹1,500 கீபேட் போன் தொழிலாளர்கள் கட்டணமில்லா எண்ணில் அழைத்து தமிழ், English அல்லது हिन्दी தேர்வு செய்து 4 இலக்க ஒப்பந்த எண்ணால் சம்பள விவரத்தைக் கேட்டு 1 (சரி) / 2 (தவறு) அழுத்தி உறுதிப்படுத்தலாம்.',
    voiceMenuHeading: 'குரல் மெனு மொழி (அழைப்பில் 1 / 2 / 3 அழுத்தலாம்)',
    retrieveHeading: 'ஒப்பந்த எண்ணால் விவரம் & சம்பளம் கேட்க',
    loadedDeal: 'திறந்த ஒப்பந்தம்',
    earned: 'சம்பாதித்தது',
    paid: 'பெற்றது',
    remaining: 'மீதி',
    guideHeading: 'கீபேட் வழிகாட்டி (DTMF)',
    pressPrefix: 'அழுத்துக',
    confirmDesc: 'சம்மதிக்க / கட்டணம் உறுதிசெய்',
    flagDesc: 'முரண்பாடு / தவறு பதிவுசெய்',
    hearSummaryDesc: 'பிரதம மந்திரி காப்பீடு & ஆவண வழிகாட்டி',
    repeatDesc: 'முழு சம்பளக் கணக்கு கேள் (Press 4) · 9: மீண்டும்',
    zeroStarDesc: '0: மொழி மெனு · *: புதிய ஒப்பந்த எண்',
    notFoundErr: (c, fb) =>
      `"${c}" எண் கிடைக்கவில்லை — ${fb}, 4821, 6104, அல்லது 3095 முயற்சிக்கவும்.`,
    lcdBrand: '1800-ZUBAAN (தமிழ்)',
    lcdReadyTitle: 'கட்டணமில்லா IVR தயார்',
    lcdReadySub: 'அழைக்க பச்சை Call பட்டனை அழுத்தவும்',
    lcdSelectLang: 'குரல் மொழியைத் தேர்வு செய்க',
    lcdEnterCode: '4 இலக்க எண் + # அழுத்தவும்',
    lcdPressHashFor: (c) => `நடப்பு #${c} திறக்க # அழுத்தவும்`,
    lcdDealLabel: 'ஒப்பந்தம்',
    lcdBalanceDue: 'மீதித் தொகை',
    lcdPending: 'நிலுவை',
    lcdPress1: '1 அழுத்துக',
    lcdSavedSuffix: 'பதிவானது',
    lcdFlaggedSuffix: 'குறிக்கப்பட்டது',
    lcdConfirmFor: (c) => `#${c} ஒப்பந்தம் உறுதி செய்யப்பட்டது`,
    lcdReviewFor: (c) => `#${c} சரிபார்ப்புக்கு அனுப்பப்பட்டது`,
    callBtn: 'அழை (Call)',
    endBtn: 'துண்டி (End)',
    balShort: 'காப்பீடு',
    repeatShort: 'மீண்டும்',
    langShort: 'மொழி',
    lookupShort: 'தேடு',
    codeShort: 'எண்',
  },
  hi: {
    simBadge: 'IVR सिमुलेशन · टोल-फ्री 1800-000-ZUBAAN (टेलीफ़ोनी मॉडल)',
    pageTitle: 'कीपैड फ़ोन टोल-फ्री IVR मोड',
    pageDesc:
      '₹1,500 वाले कीपैड फ़ोन पर कामगार टोल-फ्री कॉल करके தமிழ், English या हिन्दी चुनते हैं, 4 अंकों का डील कोड डालकर मजदूरी सुनते हैं और 1 (हाँ) / 2 (नहीं) दबाकर पुष्टि करते हैं।',
    voiceMenuHeading: 'वॉयस मेनू भाषा (कॉल में 1 / 2 / 3 दबाएं)',
    retrieveHeading: 'डील कोड से समझौता व कमाई खोजें',
    loadedDeal: 'खुली डील',
    earned: 'कमाई',
    paid: 'मिला',
    remaining: 'बाकी',
    guideHeading: 'कीपैड गाइड (DTMF)',
    pressPrefix: 'दबाएं',
    confirmDesc: 'भुगतान / समझौता पक्का करें',
    flagDesc: 'गड़बड़ी / अंतर दर्ज करें',
    hearSummaryDesc: 'पीएम बीमा योजना और दस्तावेज़ गाइड',
    repeatDesc: 'कमाई सुनें (Press 4) · 9: दोहराएं',
    zeroStarDesc: '0: भाषा मेनू · *: नया डील कोड डालें',
    notFoundErr: (c, fb) =>
      `कोड "${c}" नहीं मिला — ${fb}, 4821, 6104, या 3095 आज़माएं।`,
    lcdBrand: '1800-ZUBAAN (हिन्दी)',
    lcdReadyTitle: 'टोल-फ्री IVR तैयार',
    lcdReadySub: 'कॉल शुरू करने के लिए हरा बटन दबाएं',
    lcdSelectLang: 'वॉयस भाषा चुनें',
    lcdEnterCode: '4 अंकों का कोड + # दबाएं',
    lcdPressHashFor: (c) => `चालू #${c} के लिए # दबाएं`,
    lcdDealLabel: 'डील',
    lcdBalanceDue: 'बाकी पैसा',
    lcdPending: 'बाकी पुष्टि',
    lcdPress1: '1 दबाएं',
    lcdSavedSuffix: 'दर्ज हुआ',
    lcdFlaggedSuffix: 'चिह्नित',
    lcdConfirmFor: (c) => `#${c} की पुष्टि दर्ज हो गई`,
    lcdReviewFor: (c) => `#${c} जांच के लिए भेजा गया`,
    callBtn: 'कॉल (Call)',
    endBtn: 'बंद (End)',
    balShort: 'बीमा',
    repeatShort: 'दोहराएं',
    langShort: 'भाषा',
    lookupShort: 'खोजें',
    codeShort: 'कोड',
  },
  en: {
    simBadge:
      'IVR Simulation · Toll-Free 1800-000-ZUBAAN (Placeholder until telephony provider integration)',
    pageTitle: 'Feature-Phone Toll-Free IVR Mode',
    pageDesc:
      'Workers on ₹1,500 keypad phones call Zubaan toll-free, select தமிழ் (Tamil), English, or हिन्दी (Hindi), enter a 4-digit Deal Code to hear their wage summary, confirm payments (1/2), or press 3 for PM Insurance Schemes & document packets.',
    voiceMenuHeading: 'Voice Menu Language (or press 1 / 2 / 3 during call)',
    retrieveHeading: 'Retrieve Agreement & Earnings by Deal Code',
    loadedDeal: 'Loaded Deal',
    earned: 'Earned',
    paid: 'Paid',
    remaining: 'Remaining',
    guideHeading: 'Keypad Guide (DTMF)',
    pressPrefix: 'Press',
    confirmDesc: 'Confirm Payment or Agreement',
    flagDesc: 'Flag Discrepancy',
    hearSummaryDesc: 'PM Insurance Schemes (PMSBY/PMJJBY) & Docs',
    repeatDesc: 'Full Earnings (Press 4) · 9: Repeat Menu',
    zeroStarDesc: '0: Language Menu · *: Enter New Deal Code',
    notFoundErr: (c, fb) =>
      `Code "${c}" not found — try ${fb}, 4821, 6104, or 3095.`,
    lcdBrand: '1800-ZUBAAN (SIM)',
    lcdReadyTitle: 'Toll-Free IVR Ready',
    lcdReadySub: 'Press green Call button to begin simulated IVR call',
    lcdSelectLang: 'Select Voice Language',
    lcdEnterCode: 'Enter 4-Digit Deal Code + #',
    lcdPressHashFor: (c) => `Press # for active #${c}`,
    lcdDealLabel: 'Deal',
    lcdBalanceDue: 'Balance Due',
    lcdPending: 'Pending',
    lcdPress1: 'Press 1',
    lcdSavedSuffix: 'SAVED',
    lcdFlaggedSuffix: 'FLAGGED',
    lcdConfirmFor: (c) => `Confirmation recorded for #${c}`,
    lcdReviewFor: (c) => `Marked for review on #${c}`,
    callBtn: 'Call',
    endBtn: 'End',
    balShort: 'Schemes',
    repeatShort: 'Repeat',
    langShort: 'Lang',
    lookupShort: 'Lookup',
    codeShort: 'Code',
  },
  te: {
    simBadge: 'IVR సిమ్యులేషన్ · టోల్-ఫ్రీ 1800-000-ZUBAAN',
    pageTitle: 'కీప్యాడ్ ఫోన్ టోల్-ఫ్రీ IVR మోడ్',
    pageDesc:
      '₹1,500 కీప్యాడ్ ఫోన్ ద్వారా టోల్-ఫ్రీ కాల్ చేసి మీ భాషలో 4 అంకెల డీల్ కోడ్‌తో జీత వివరాలు విని 1 / 2 నొక్కి నిర్ధారించండి లేదా 3 తో పీఎం బీమా గైడ్ పొందండి.',
    voiceMenuHeading: 'వాయిస్ మెనూ భాష (కాల్‌లో 1 / 2 / 3 నొక్కండి)',
    retrieveHeading: 'డీల్ కోడ్ ద్వారా ఒప్పందం & ఆదాయం చూడండి',
    loadedDeal: 'లోడ్ చేసిన డీల్',
    earned: 'సంపాదన',
    paid: 'చెల్లింపు',
    remaining: 'మిగిలినది',
    guideHeading: 'కీప్యాడ్ గైడ్ (DTMF)',
    pressPrefix: 'నొక్కండి',
    confirmDesc: 'చెల్లింపు లేదా ఒప్పందం నిర్ధారించండి',
    flagDesc: 'తేడా తెలపండి',
    hearSummaryDesc: 'పీఎం బీమా పథకాలు (PMSBY/PMJJBY) గైడ్',
    repeatDesc: 'ఆదాయం (Press 4) · 9: మళ్ళీ వినండి',
    zeroStarDesc: '0: భాష మెనూ · *: కొత్త డీల్ కోడ్',
    notFoundErr: (c, fb) =>
      `కోడ్ "${c}" కనపడలేదు — ${fb}, 4821, 6104, లేదా 3095 ప్రయత్నించండి.`,
    lcdBrand: '1800-ZUBAAN (తెలుగు)',
    lcdReadyTitle: 'టోల్-ఫ్రీ IVR సిద్ధం',
    lcdReadySub: 'కాల్ ప్రారంభించడానికి ఆకుపచ్చ Call నొక్కండి',
    lcdSelectLang: 'వాయిస్ భాష ఎంచుకోండి',
    lcdEnterCode: '4 అంకెల కోడ్ + # నొక్కండి',
    lcdPressHashFor: (c) => `ప్రస్తుత #${c} కోసం # నొక్కండి`,
    lcdDealLabel: 'డీల్',
    lcdBalanceDue: 'మిగిలిన మొత్తం',
    lcdPending: 'పెండింగ్',
    lcdPress1: '1 నొక్కండి',
    lcdSavedSuffix: 'నమోదైంది',
    lcdFlaggedSuffix: 'గుర్తించబడింది',
    lcdConfirmFor: (c) => `#${c} నిర్ధారణ నమోదైంది`,
    lcdReviewFor: (c) => `#${c} సమీక్షకు పంపబడింది`,
    callBtn: 'కాల్',
    endBtn: 'ఆపు',
    balShort: 'బీమా',
    repeatShort: 'మళ్ళీ',
    langShort: 'భాష',
    lookupShort: 'వెతుకు',
    codeShort: 'కోడ్',
  },
  bn: {
    simBadge: 'IVR সিমুলেশন · টোল-ফ্রি 1800-000-ZUBAAN',
    pageTitle: 'কিপ্যাড ফোন টোল-ফ্রি IVR মোড',
    pageDesc:
      '₹১,৫০০ কিপ্যাড ফোনে টোল-ফ্রি কল করে ভাষা বেছে ৪ সংখ্যার ডিল কোড দিয়ে মজুরির হিসাব শুনে ১ / ২ চেপে নিশ্চিত করুন অথবা ৩ চেপে পিএম বীমা গাইড শুনুন।',
    voiceMenuHeading: 'ভয়েস মেনু ভাষা (কলে ১ / ২ / ৩ চাপুন)',
    retrieveHeading: 'ডিল কোড দিয়ে চুক্তি ও আয় খুঁজুন',
    loadedDeal: 'খোলা ডিল',
    earned: 'আয়',
    paid: 'পাওয়া',
    remaining: 'বাকি',
    guideHeading: 'কিপ্যাড গাইড (DTMF)',
    pressPrefix: 'চাপুন',
    confirmDesc: 'পেমেন্ট বা চুক্তি নিশ্চিত করুন',
    flagDesc: 'গরমিল জানান',
    hearSummaryDesc: 'পিএম বীমা প্রকল্প (PMSBY/PMJJBY) গাইড',
    repeatDesc: 'আয়ের হিসাব (Press 4) · 9: আবার শুনুন',
    zeroStarDesc: '0: ভাষা মেনু · *: নতুন ডিল কোড',
    notFoundErr: (c, fb) =>
      `কোড "${c}" পাওয়া যায়নি — ${fb}, 4821, 6104, বা 3095 চেষ্টা করুন।`,
    lcdBrand: '1800-ZUBAAN (বাংলা)',
    lcdReadyTitle: 'টোল-ফ্রি IVR প্রস্তুত',
    lcdReadySub: 'কল শুরু করতে সবুজ Call বোতাম চাপুন',
    lcdSelectLang: 'ভয়েস ভাষা বেছে নিন',
    lcdEnterCode: '৪ সংখ্যার কোড + # চাপুন',
    lcdPressHashFor: (c) => `চালু #${c} শুনতে # চাপুন`,
    lcdDealLabel: 'ডিল',
    lcdBalanceDue: 'বাকি পাওনা',
    lcdPending: 'বাকি সম্মতি',
    lcdPress1: '১ চাপুন',
    lcdSavedSuffix: 'সংরক্ষিত',
    lcdFlaggedSuffix: 'চিহ্নিত',
    lcdConfirmFor: (c) => `#${c} নিশ্চিত করা হয়েছে`,
    lcdReviewFor: (c) => `#${c} যাচাইয়ের জন্য পাঠানো হয়েছে`,
    callBtn: 'কল',
    endBtn: 'শেষ',
    balShort: 'বীমা',
    repeatShort: 'আবার',
    langShort: 'ভাষা',
    lookupShort: 'খোঁজ',
    codeShort: 'কোড',
  },
};

export function KeypadMode({
  agreementId,
  verificationCode,
  workerName,
  employerName,
  workerLang,
  terms,
  checkIns,
  ledger,
  savedAgreements,
  onConfirmPendingEntry,
}: KeypadModeProps) {
  const [ivrLang, setIvrLang] = useState<IvrLang>(workerLang);
  useEffect(() => {
    setIvrLang(workerLang);
  }, [workerLang]);

  const activeDealSuffix = agreementId.split('-').pop() || verificationCode || '4821';
  const ui = IVR_UI[ivrLang] || IVR_UI.ta;
  const langMeta = LANGUAGES[ivrLang] || LANGUAGES.ta;
  const [stage, setStage] = useState<CallStage>('idle');
  const [lastKey, setLastKey] = useState<string | null>(null);
  const [dialedCode, setDialedCode] = useState('');
  const [activeDealCode, setActiveDealCode] = useState(activeDealSuffix);
  const [lookupError, setLookupError] = useState<string | null>(null);

  useEffect(() => {
    setActiveDealCode(activeDealSuffix);
  }, [activeDealSuffix]);

  const resolveDealForCode = useCallback(
    (rawCode: string): ResolvedDealData => {
      const cleanCode = rawCode.trim();

      // 1. Match active deal
      if (
        !cleanCode ||
        cleanCode === activeDealSuffix ||
        cleanCode === verificationCode
      ) {
        const summary = computeFinancialSummary(terms, checkIns, ledger);
        const pendingEntry =
          ledger.find((l) => !l.workerConfirmed && !l.disputed) || null;
        return {
          code: activeDealSuffix,
          agreementId,
          workerName,
          employerName: employerName || 'Active Contractor',
          terms,
          summary,
          pendingEntry,
        };
      }

      // 2. Match saved IndexedDB records
      const saved = savedAgreements.find(
        (r) =>
          r.agreementId.endsWith(cleanCode) || r.verification.code === cleanCode
      );
      if (saved) {
        const savedLedger = saved.ledger || [];
        return {
          code: cleanCode,
          agreementId: saved.agreementId,
          workerName: saved.workerName,
          employerName: saved.employerName,
          terms: saved.terms,
          summary: computeFinancialSummary(saved.terms, saved.checkIns, savedLedger),
          pendingEntry:
            savedLedger.find((l) => !l.workerConfirmed && !l.disputed) || null,
        };
      }

      // 3. Match preloaded scenario by dealCode (e.g. 4821, 6104, 3095)
      const sc =
        SAMPLE_SCENARIOS.find((s) => s.dealCode === cleanCode) ||
        SAMPLE_SCENARIOS[0];
      const pseudoLedger = sc.initialLedger.map((l) => ({
        ...l,
        prevHash: '',
        entryHash: '',
      }));
      return {
        code: sc.dealCode,
        agreementId: `ZBN-2026-${sc.dealCode}`,
        workerName: sc.workerName,
        employerName: sc.employerName,
        terms: sc.defaultTerms,
        summary: computeFinancialSummary(
          sc.defaultTerms,
          sc.initialCheckIns,
          pseudoLedger
        ),
        pendingEntry: null,
      };
    },
    [
      activeDealSuffix,
      agreementId,
      checkIns,
      employerName,
      ledger,
      savedAgreements,
      terms,
      verificationCode,
      workerName,
    ]
  );

  const resolvedDeal: ResolvedDealData = useMemo(
    () => resolveDealForCode(activeDealCode),
    [activeDealCode, resolveDealForCode]
  );

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  const speakCurrentMenu = useCallback(
    (targetStage: CallStage, langToUse: IvrLang, deal: ResolvedDealData) => {
      const prompts = IVR_PROMPTS[langToUse];
      if (targetStage === 'lang_menu') {
        speakText(prompts.welcome, langToUse);
      } else if (targetStage === 'deal_code') {
        speakText(prompts.askDealCode, langToUse);
      } else if (targetStage === 'summary_menu') {
        speakText(prompts.menuInstruction(deal), langToUse);
      }
    },
    []
  );

  const startCall = () => {
    playSoftTone(660, 140);
    setLookupError(null);
    setDialedCode('');
    setStage('lang_menu');
    speakText(IVR_PROMPTS[ivrLang].welcome, ivrLang);
  };

  const endCall = () => {
    stopSpeaking();
    playSoftTone(330, 150);
    setStage('idle');
    setDialedCode('');
  };

  const lookupDealByCode = useCallback(
    (codeToLookup: string) => {
      const clean = codeToLookup.trim();
      const known =
        !clean ||
        clean === activeDealSuffix ||
        clean === verificationCode ||
        SAMPLE_SCENARIOS.some((s) => s.dealCode === clean) ||
        savedAgreements.some(
          (r) => r.agreementId.endsWith(clean) || r.verification.code === clean
        );

      if (!known) {
        setLookupError(ui.notFoundErr(clean, activeDealSuffix));
        speakText(IVR_PROMPTS[ivrLang].notFound, ivrLang);
        return;
      }

      const targetCode = clean || activeDealSuffix;
      const nextDeal = resolveDealForCode(targetCode);
      setLookupError(null);
      setActiveDealCode(targetCode);
      setStage('summary_menu');
      setDialedCode('');

      // Speak the newly looked-up deal summary synchronously
      const nextPrompt = IVR_PROMPTS[ivrLang].menuInstruction(nextDeal);
      speakText(nextPrompt, ivrLang);
    },
    [
      activeDealSuffix,
      ivrLang,
      resolveDealForCode,
      savedAgreements,
      ui,
      verificationCode,
    ]
  );

  const handlePress = useCallback(
    (key: string) => {
      setLastKey(key);
      playSoftTone(key === '1' ? 780 : key === '2' ? 390 : 580, 110);

      if (stage === 'idle') {
        if (key === '1' || key === '2' || key === '3') {
          startCall();
        }
        return;
      }

      if (stage === 'lang_menu') {
        if (key === '1') {
          setIvrLang('ta');
          setStage('deal_code');
          speakText(IVR_PROMPTS.ta.askDealCode, 'ta');
        } else if (key === '2') {
          setIvrLang('en');
          setStage('deal_code');
          speakText(IVR_PROMPTS.en.askDealCode, 'en');
        } else if (key === '3') {
          setIvrLang('hi');
          setStage('deal_code');
          speakText(IVR_PROMPTS.hi.askDealCode, 'hi');
        } else if (key === '4') {
          setIvrLang('te');
          setStage('deal_code');
          speakText(IVR_PROMPTS.te.askDealCode, 'te');
        } else if (key === '5') {
          setIvrLang('bn');
          setStage('deal_code');
          speakText(IVR_PROMPTS.bn.askDealCode, 'bn');
        } else if (key === '9') {
          speakText(IVR_PROMPTS[ivrLang].welcome, ivrLang);
        }
        return;
      }

      if (stage === 'deal_code') {
        if (key === '#') {
          lookupDealByCode(dialedCode);
        } else if (key === '*') {
          setDialedCode((prev) => prev.slice(0, -1));
        } else if (/^\d$/.test(key) && dialedCode.length < 4) {
          const next = dialedCode + key;
          setDialedCode(next);
          if (next.length === 4) {
            lookupDealByCode(next);
          }
        }
        return;
      }

      if (
        stage === 'summary_menu' ||
        stage === 'agreed' ||
        stage === 'declined'
      ) {
        if (key === '0') {
          setStage('lang_menu');
          speakText(IVR_PROMPTS[ivrLang].welcome, ivrLang);
        } else if (key === '1') {
          if (resolvedDeal.pendingEntry && onConfirmPendingEntry) {
            onConfirmPendingEntry(resolvedDeal.pendingEntry.id);
          }
          setStage('agreed');
          speakText(IVR_PROMPTS[ivrLang].confirmedMsg(resolvedDeal), ivrLang);
        } else if (key === '2') {
          setStage('declined');
          speakText(IVR_PROMPTS[ivrLang].declinedMsg, ivrLang);
        } else if (key === '3') {
          setStage('scheme_menu');
          speakText(IVR_PROMPTS[ivrLang].schemeMenuPrompt, ivrLang);
        } else if (key === '4') {
          setStage('summary_menu');
          const script = buildReadBackScript(ivrLang, resolvedDeal.terms);
          const earnedPart =
            ivrLang === 'ta'
              ? `சம்பாதித்தது ${resolvedDeal.summary.totalEarned} ரூபாய், பெற்றது ${resolvedDeal.summary.totalSettled} ரூபாய், மீதி ${resolvedDeal.summary.remainingBalance} ரூபாய்.`
              : ivrLang === 'hi'
              ? `कुल कमाई ${resolvedDeal.summary.totalEarned} रुपये, मिला ${resolvedDeal.summary.totalSettled} रुपये, बाकी पैसा ${resolvedDeal.summary.remainingBalance} रुपये।`
              : ivrLang === 'te'
              ? `సంపాదన ${resolvedDeal.summary.totalEarned} రూపాయలు, చెల్లింపు ${resolvedDeal.summary.totalSettled} రూపాయలు, మిగిలినది ${resolvedDeal.summary.remainingBalance} రూపాయలు.`
              : ivrLang === 'bn'
              ? `আয় ${resolvedDeal.summary.totalEarned} টাকা, পাওয়া গেছে ${resolvedDeal.summary.totalSettled} টাকা, বাকি ${resolvedDeal.summary.remainingBalance} টাকা।`
              : `Earned ${resolvedDeal.summary.totalEarned} rupees. Paid ${resolvedDeal.summary.totalSettled} rupees. Balance due ${resolvedDeal.summary.remainingBalance} rupees.`;
          speakText(`${script} ${earnedPart}`, ivrLang);
        } else if (key === '9') {
          setStage('summary_menu');
          speakCurrentMenu('summary_menu', ivrLang, resolvedDeal);
        } else if (key === '*') {
          setStage('deal_code');
          setDialedCode('');
          speakText(IVR_PROMPTS[ivrLang].askDealCode, ivrLang);
        }
        return;
      }

      if (
        stage === 'scheme_menu' ||
        stage === 'scheme_phone' ||
        stage === 'scheme_office'
      ) {
        if (key === '1') {
          setStage('scheme_phone');
          speakText(
            IVR_PROMPTS[ivrLang].schemePhoneConfirm(resolvedDeal),
            ivrLang
          );
        } else if (key === '2') {
          setStage('scheme_office');
          speakText(
            IVR_PROMPTS[ivrLang].schemeOfficeConfirm(resolvedDeal),
            ivrLang
          );
        } else if (key === '9') {
          setStage('scheme_menu');
          speakText(IVR_PROMPTS[ivrLang].schemeMenuPrompt, ivrLang);
        } else if (key === '0' || key === '*') {
          setStage('summary_menu');
          speakCurrentMenu('summary_menu', ivrLang, resolvedDeal);
        }
      }
    },
    [
      dialedCode,
      ivrLang,
      lookupDealByCode,
      onConfirmPendingEntry,
      resolvedDeal,
      speakCurrentMenu,
      stage,
    ]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (/^[0-9*#]$/.test(e.key)) {
        handlePress(e.key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePress]);

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
  const quickCodes = Array.from(
    new Set([activeDealSuffix, '4821', '6104', '3095'])
  );

  return (
    <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
      {/* IVR Accessibility Guide & Controls */}
      <div className="space-y-4">
        <div className="rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-extrabold text-amber-950">
          {ui.simBadge}
        </div>

        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-extrabold text-stone-900">
            {ui.pageTitle}
          </h1>
          <SpeakButton
            text={localizePromptSpeech(ivrLang, 'ivr_intro')}
            lang={ivrLang}
            variant="primary"
            ariaLabel="Read IVR instructions aloud"
          />
        </div>

        <p className="text-sm text-stone-700 leading-relaxed">{ui.pageDesc}</p>

        {/* Direct Voice Menu Language Switcher */}
        <div className="rounded-3xl border border-stone-200 bg-white p-4 space-y-2.5">
          <div className="text-xs font-bold text-stone-500">
            {ui.voiceMenuHeading}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { code: 'ta', label: '1 · தமிழ்' },
                { code: 'en', label: '2 · English' },
                { code: 'hi', label: '3 · हिन्दी' },
                { code: 'te', label: '4 · తెలుగు' },
                { code: 'bn', label: '5 · বাংলা' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.code}
                type="button"
                onClick={() => {
                  setIvrLang(opt.code);
                  if (stage !== 'idle') {
                    speakCurrentMenu(stage, opt.code, resolvedDeal);
                  } else {
                    speakText(IVR_PROMPTS[opt.code].welcome, opt.code);
                  }
                }}
                className={`min-h-[44px] rounded-xl border text-xs font-extrabold transition-colors ${
                  ivrLang === opt.code
                    ? 'border-stone-900 bg-stone-900 text-white'
                    : 'border-stone-200 bg-[#FAF8F4] text-stone-800 hover:border-stone-400'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Deal Code Quick Retrieval */}
        <div className="rounded-3xl border border-stone-200 bg-white p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-stone-500 flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5" />
              <span>{ui.retrieveHeading}</span>
            </span>
            <SpeakButton
              text={IVR_PROMPTS[ivrLang].menuInstruction(resolvedDeal)}
              lang={ivrLang}
              variant="pill"
              ariaLabel="Read loaded deal summary aloud"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {quickCodes.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => {
                  setLookupError(null);
                  setActiveDealCode(code);
                  setStage('summary_menu');
                  setDialedCode('');
                  const sc = SAMPLE_SCENARIOS.find((s) => s.dealCode === code);
                  const title = sc ? sc.title : 'Active Deal';
                  const quickMsg =
                    ivrLang === 'ta'
                      ? `ஒப்பந்த எண் ${code}, ${title} திறக்கப்பட்டது. PM காப்பீட்டுத் திட்டங்களுக்கு 3, முழு விவரம் கேட்க 4 அல்லது உறுதிப்படுத்த 1 அழுத்தவும்.`
                      : ivrLang === 'hi'
                      ? `डील कोड ${code}, ${title} खुल गया। पीएम बीमा योजनाओं के लिए 3, पूरा हिसाब सुनने के लिए 4 या पुष्टि के लिए 1 दबाएं।`
                      : ivrLang === 'te'
                      ? `డీల్ కోడ్ ${code}, ${title} తెరవబడింది. పీఎం బీమా పథకాలకు 3, పూర్తి వివరాలు వినడానికి 4 లేదా నిర్ధారించడానికి 1 నొక్కండి.`
                      : ivrLang === 'bn'
                      ? `ডিল কোড ${code}, ${title} খোলা হয়েছে। পিএম বীমা প্রকল্পের জন্য ৩, পুরো হিসাব শুনতে ৪ অথবা নিশ্চিত করতে ১ চাপুন।`
                      : `Opening deal code ${code}, ${title}. Press 3 for PM Insurance Schemes, 4 for full earnings, or 1 to confirm.`;
                  speakText(quickMsg, ivrLang);
                }}
                className={`min-h-[40px] px-3 rounded-xl font-mono-tabular text-xs font-extrabold border transition-colors ${
                  activeDealCode === code
                    ? 'border-amber-600 bg-amber-100 text-amber-950'
                    : 'border-stone-200 bg-[#FAF8F4] text-stone-800 hover:border-amber-400'
                }`}
              >
                #{code}
              </button>
            ))}
          </div>

          {lookupError && (
            <div className="text-xs font-bold text-red-700">{lookupError}</div>
          )}

          <div className="rounded-2xl bg-[#FAF8F4] border border-stone-200 p-3 text-xs space-y-1">
            <div className="font-extrabold text-stone-900">
              {ui.loadedDeal} #{resolvedDeal.code} · {resolvedDeal.workerName}
            </div>
            <div className="text-stone-700 tabular-nums">
              {ui.earned}: <strong>{formatRupees(resolvedDeal.summary.totalEarned)}</strong> · {ui.paid}:{' '}
              <strong>{formatRupees(resolvedDeal.summary.totalSettled)}</strong> · {ui.remaining}:{' '}
              <strong className="text-amber-900">
                {formatRupees(resolvedDeal.summary.remainingBalance)}
              </strong>
            </div>
          </div>
        </div>

        {/* Keypad Legend */}
        <div className="rounded-3xl border border-stone-200 bg-white p-4 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2 pb-1 border-b border-stone-100">
            <span className="font-bold text-stone-500">{ui.guideHeading}</span>
            <SpeakButton
              text={IVR_PROMPTS[ivrLang].legendSpeech}
              lang={ivrLang}
              variant="pill"
              ariaLabel="Read keypad guide aloud"
            />
          </div>
          <div className="flex justify-between py-1 border-b border-stone-100 gap-2">
            <span className="font-mono-tabular font-extrabold text-emerald-800 shrink-0">
              {ui.pressPrefix} 1
            </span>
            <span className="font-bold text-stone-900 text-right">
              {langMeta.haanWord} ({langMeta.haanNativeWord}) / {ui.confirmDesc}
            </span>
          </div>
          <div className="flex justify-between py-1 border-b border-stone-100 gap-2">
            <span className="font-mono-tabular font-extrabold text-red-700 shrink-0">
              {ui.pressPrefix} 2
            </span>
            <span className="font-bold text-stone-900 text-right">
              {langMeta.nahiWord} ({langMeta.nahiNativeWord}) / {ui.flagDesc}
            </span>
          </div>
          <div className="flex justify-between py-1 border-b border-stone-100 gap-2">
            <span className="font-mono-tabular font-extrabold text-sky-800 shrink-0">
              {ui.pressPrefix} 3
            </span>
            <span className="font-bold text-stone-900 text-right">
              {ui.hearSummaryDesc}
            </span>
          </div>
          <div className="flex justify-between py-1 border-b border-stone-100 gap-2">
            <span className="font-mono-tabular font-extrabold text-amber-800 shrink-0">
              {ui.pressPrefix} 9
            </span>
            <span className="font-bold text-stone-900 text-right">
              {ui.repeatDesc}
            </span>
          </div>
          <div className="flex justify-between py-1 gap-2">
            <span className="font-mono-tabular font-extrabold text-stone-700 shrink-0">
              {ui.pressPrefix} 0 / *
            </span>
            <span className="font-bold text-stone-900 text-right">
              {ui.zeroStarDesc}
            </span>
          </div>
        </div>
      </div>

      {/* Physical Feature-Phone Handset Mockup */}
      <div className="mx-auto w-full max-w-[330px] rounded-[2.5rem] bg-stone-900 p-5 text-white border-4 border-stone-700 space-y-4">
        {/* LCD Screen */}
        <div className="rounded-2xl bg-[#D9E5D6] text-stone-900 p-4 min-h-[196px] flex flex-col justify-between border-2 border-stone-800">
          <div className="flex items-center justify-between text-[11px] font-bold text-stone-700">
            <span>{ui.lcdBrand}</span>
            <span>{langMeta.nativeName}</span>
          </div>

          <div className="my-2">
            <AnimatePresence mode="wait">
              <motion.div
                key={`${stage}-${ivrLang}`}
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: 0.16 }}
              >
                {stage === 'idle' && (
                  <div className="text-center space-y-1.5">
                    <div className="text-base font-extrabold">{ui.lcdReadyTitle}</div>
                    <div className="text-xs text-stone-700">
                      {ui.lcdReadySub}
                    </div>
                  </div>
                )}

                {stage === 'lang_menu' && (
                  <div className="space-y-1 text-xs font-bold">
                    <div className="flex items-center gap-1.5 text-emerald-900 font-extrabold">
                      <Volume2 className="w-4 h-4" />
                      <span>{ui.lcdSelectLang}</span>
                    </div>
                    <div>1: தமிழ் (Tamil)</div>
                    <div>2: English</div>
                    <div>3: हिन्दी (Hindi)</div>
                    <div>4: తెలుగు · 5: বাংলা</div>
                  </div>
                )}

                {stage === 'deal_code' && (
                  <div className="text-center space-y-1.5">
                    <div className="text-xs font-extrabold text-stone-700">
                      {ui.lcdEnterCode}
                    </div>
                    <div className="font-mono-tabular text-2xl font-extrabold tracking-widest bg-white/60 rounded-lg py-1">
                      {dialedCode.padEnd(4, '_')}
                    </div>
                    <div className="text-[11px] text-stone-700">
                      {ui.lcdPressHashFor(activeDealSuffix)}
                    </div>
                  </div>
                )}

                {stage === 'summary_menu' && (
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-900">
                      <Volume2 className="w-4 h-4" />
                      <span>
                        {ui.lcdDealLabel} #{resolvedDeal.code} · {resolvedDeal.workerName}
                      </span>
                    </div>
                    <div className="text-xs font-bold leading-snug tabular-nums">
                      {ui.earned} {formatRupees(resolvedDeal.summary.totalEarned)} · {ui.paid}{' '}
                      {formatRupees(resolvedDeal.summary.totalSettled)}
                    </div>
                    <div className="text-xs font-extrabold text-stone-950 tabular-nums">
                      {ui.lcdBalanceDue}: {formatRupees(resolvedDeal.summary.remainingBalance)}
                    </div>
                    {resolvedDeal.pendingEntry && (
                      <div className="text-[11px] font-bold text-amber-900">
                        {ui.lcdPending}: {formatRupees(resolvedDeal.pendingEntry.amount)} ({ui.lcdPress1})
                      </div>
                    )}
                  </div>
                )}

                {stage === 'agreed' && (
                  <div className="text-center space-y-1.5">
                    <div className="flex items-center justify-center gap-2 text-base font-extrabold text-emerald-900">
                      <AnimatedCheckmark size={18} tone="emerald" />
                      <span>
                        1 = {langMeta.haanWord} ({langMeta.haanNativeWord}) {ui.lcdSavedSuffix}
                      </span>
                    </div>
                    <div className="text-xs font-semibold">
                      {ui.lcdConfirmFor(resolvedDeal.code)}
                    </div>
                  </div>
                )}

                {stage === 'declined' && (
                  <div className="text-center space-y-1">
                    <div className="text-base font-extrabold text-red-800">
                      2 = {langMeta.nahiWord} ({langMeta.nahiNativeWord}) {ui.lcdFlaggedSuffix}
                    </div>
                    <div className="text-xs font-semibold">
                      {ui.lcdReviewFor(resolvedDeal.code)}
                    </div>
                  </div>
                )}

                {stage === 'scheme_menu' && (
                  <div className="space-y-1 text-xs font-bold">
                    <div className="text-emerald-900 font-extrabold">
                      PMSBY ₹20/yr · PMJJBY ₹436/yr
                    </div>
                    <div>Docs: Aadhaar + Passbook + Nominee</div>
                    <div>1: Send Checklist to Phone (SIM)</div>
                    <div>2: Collect at Bank / CSC / Office</div>
                  </div>
                )}

                {stage === 'scheme_phone' && (
                  <div className="text-center space-y-1">
                    <div className="flex items-center justify-center gap-1.5 text-sm font-extrabold text-emerald-900">
                      <AnimatedCheckmark size={16} tone="emerald" />
                      <span>Phone Packet Queued (SIM)</span>
                    </div>
                    <div className="text-[11px] font-semibold">
                      PMSBY/PMJJBY docs list sent · 0: Back
                    </div>
                  </div>
                )}

                {stage === 'scheme_office' && (
                  <div className="text-center space-y-1">
                    <div className="text-sm font-extrabold text-emerald-900">
                      Office Ref: #{resolvedDeal.code}-INS
                    </div>
                    <div className="text-[11px] font-semibold">
                      Bring Aadhaar + Passbook to Bank / CSC · 0: Back
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="flex items-center justify-between text-[10px] font-mono-tabular font-bold border-t border-stone-400/50 pt-1.5">
            <span>1:{langMeta.haanNativeWord}</span>
            <span>2:{langMeta.nahiNativeWord}</span>
            <span>3:{ui.balShort}</span>
            <span>0:{ui.langShort}</span>
          </div>
        </div>

        {/* Call / End Row */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={startCall}
            className="min-h-[56px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5"
          >
            <PhoneCall className="w-4 h-4 shrink-0" />
            <span>{ui.callBtn}</span>
          </button>
          <button
            type="button"
            onClick={endCall}
            className="min-h-[56px] rounded-2xl bg-red-600 hover:bg-red-500 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5"
          >
            <PhoneOff className="w-4 h-4 shrink-0" />
            <span>{ui.endBtn}</span>
          </button>
        </div>

        {/* 3x4 Tactile Keypad */}
        <div className="grid grid-cols-3 gap-2.5">
          {keys.map((k) => {
            const sub =
              k === '1'
                ? langMeta.haanNativeWord
                : k === '2'
                ? langMeta.nahiNativeWord
                : k === '3'
                ? ui.balShort
                : k === '9'
                ? ui.repeatShort
                : k === '0'
                ? ui.langShort
                : k === '#'
                ? ui.lookupShort
                : k === '*'
                ? ui.codeShort
                : '';
            const highlight =
              k === '1'
                ? 'bg-emerald-800 border-emerald-500'
                : k === '2'
                ? 'bg-red-800 border-red-500'
                : k === '3'
                ? 'bg-sky-800 border-sky-500'
                : k === '9'
                ? 'bg-amber-700 border-amber-400'
                : 'bg-stone-800 border-stone-600';

            return (
              <button
                key={k}
                type="button"
                onClick={() => handlePress(k)}
                className={`min-h-[56px] rounded-xl border ${highlight} hover:brightness-110 active:scale-95 flex flex-col items-center justify-center transition-transform ${
                  lastKey === k ? 'ring-2 ring-white' : ''
                }`}
              >
                <span className="font-mono-tabular text-lg font-extrabold leading-none">
                  {k}
                </span>
                {sub && (
                  <span className="text-[10px] font-bold opacity-90 mt-0.5 truncate max-w-full px-1">
                    {sub}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
