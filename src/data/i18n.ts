import { LanguageCode, StepId } from '../types';

export interface UiCopy {
  positioningTagline: string;
  positioningSubtitle: string;
  openWageLedger: string;
  listen: string;
  stop: string;
  readAll: string;
  readSummary: string;
  readChart: string;
  startSpokenDeal: string;
  demoScenariosHeading: string;
  savedOnDevice: string;
  workerLabel: string;
  employerLabel: string;
  freshDeal: string;
  helperView: string;
  wageLedgerNav: string;
  agreementFlowNav: string;
  voiceTourNav: string;
  ivrKeypadNav: string;
  navSteps: Record<
    | 'language'
    | 'deal'
    | 'terms'
    | 'readback'
    | 'verify'
    | 'seal'
    | 'checkin'
    | 'finance'
    | 'dispute',
    string
  >;
  stepTitles: Record<StepId, { title: string; subtitle: string }>;
  finTech: {
    hubTitle: string;
    hubSubtitle: string;
    tabDashboard: string;
    tabLedger: string;
    tabDiscrepancy: string;
    tabHistory: string;
    totalAgreed: string;
    totalEarned: string;
    cashRecorded: string;
    upiRecorded: string;
    outstandingWages: string;
    verifiedAgreements: string;
    remainingBalance: string;
    confirmedSettled: string;
    monthlyTrends: string;
    cashFormHeading: string;
    sendCashRequest: string;
    addLedgerEntry: string;
    ledgerTitle: string;
    verifyChainBtn: string;
    cashRequestRecordedMsg: string;
    ledgerRecordedMsg: string;
    entryConfirmedMsg: string;
    historyTitle: string;
    downloadPdf: string;
    shareConsent: string;
  };
  preLaunch: {
    eyebrow: string;
    heading: string;
    subheading: string;
    listenAllHint: string;
    enterApp: string;
    enterLedger: string;
    footerNote: string;
  };
}

export const UI_COPY: Record<LanguageCode, UiCopy> = {
  ta: {
    positioningTagline:
      'இந்திய முறைசாரா தொழிலாளர்களுக்கான குரல்-முதல் நிதி பதிவு கட்டமைப்பு · Voice-first Financial Record Infrastructure',
    positioningSubtitle:
      'தமிழ் முதன்மை பேச்சு ஒப்பந்தங்கள், டிஜிட்டல் கூலி கணக்கு, ரொக்கப் பணப் பதிவு மற்றும் பதிவிறக்கக்கூடிய வருமானச் சான்று.',
    openWageLedger: 'டிஜிட்டல் கூலி கணக்கு',
    listen: 'கேள்',
    stop: 'நிறுத்து',
    readAll: 'முழுவதும் கேள்',
    readSummary: 'சுருக்கம் கேள்',
    readChart: 'மாத விவரம் கேள்',
    startSpokenDeal: 'பேச்சு ஒப்பந்தம் தொடங்கு',
    demoScenariosHeading: 'விரைவு மாதிரி காட்சிகள் (OMR சென்னை)',
    savedOnDevice: 'இந்த போனில் சேமிக்கப்பட்டது',
    workerLabel: 'தொழிலாளர்',
    employerLabel: 'ஒப்பந்ததாரர்',
    freshDeal: 'புதிய ஒப்பந்தம்',
    helperView: 'உதவி மையம்',
    wageLedgerNav: 'கூலி கணக்கு',
    agreementFlowNav: 'ஒப்பந்தம்',
    voiceTourNav: 'குரல் வழிகாட்டி',
    ivrKeypadNav: 'IVR / கீபேட்',
    navSteps: {
      language: 'மொழி',
      deal: 'பேச்சு',
      terms: 'விதி',
      readback: 'சரிபார்',
      verify: 'குறியீடு',
      seal: 'முத்திரை',
      checkin: 'கணக்கு',
      finance: 'நிதி & கடன்',
      dispute: 'புகார்',
    },
    stepTitles: {
      language: {
        title: '1. மொழியைத் தேர்வு செய்க (Choose Languages)',
        subtitle:
          'தொழிலாளரும் ஒப்பந்ததாரரும் தங்கள் மொழியைத் தொட்டு வாழ்த்து கேட்கலாம்.',
      },
      deal: {
        title: '2. ஒப்பந்தத்தைப் பேசுங்கள் (Speak the Deal)',
        subtitle:
          'மைக் பட்டனை அழுத்தி தமிழ் அல்லது உங்கள் மொழியில் பேசுங்கள், அல்லது OMR மாதிரியைப் பயன்படுத்துங்கள்.',
      },
      terms: {
        title: '3. விதிமுறைகளைச் சரிபார்க்கவும் (Check Terms)',
        subtitle:
          'ஒவ்வொரு பெட்டியையும் தொட்டுக் கேளுங்கள் அல்லது விடுபட்ட விவரத்தைச் சொல்லுங்கள்.',
      },
      readback: {
        title: '4. திரும்பப் படித்தல் & சரி/தவறு (Read-Back & Sari)',
        subtitle:
          'இருவரும் தங்கள் மொழியில் கேட்டு சரி அல்லது தவறு சொல்லுங்கள்.',
      },
      verify: {
        title: '5. 4 இலக்க குரல் சரிபார்ப்பு (Voice Code Check)',
        subtitle:
          'முத்திரையிடும் முன் இருவரும் 4 இலக்க எண்ணைச் சொல்லுங்கள்.',
      },
      seal: {
        title: '6. முத்திரையிடப்பட்ட ஆதார அட்டை (Sealed Card)',
        subtitle: 'உங்கள் சாதனத்தில் SHA-256 கைரேகையுடன் பாதுகாக்கப்பட்டது.',
      },
      checkin: {
        title: '7. தினசரி & வாராந்திர கணக்கு (Check-In)',
        subtitle: 'வேலை நடந்ததா, கூலி கிடைத்ததா என்பதை சரி / தவறு என அழுத்துங்கள்.',
      },
      dispute: {
        title: '8. கூலி நிலுவை & தீர்வு (Dispute & Settlement)',
        subtitle:
          'ஒப்பந்தத்தைத் திரும்பக் கேட்டு, நிலுவைத் தொகை அல்லது சட்ட உதவியைப் பெறுங்கள்.',
      },
      finance: {
        title: 'டிஜிட்டல் கூலி கணக்கு & நிதி பதிவு மையம்',
        subtitle:
          'தினசரி கூலி, ரொக்கம் / யுபிஐ, முரண்பாடுகள் மற்றும் PDF வருமானச் சான்று.',
      },
      helper: {
        title: 'சட்ட உதவி மையம் (Legal-Aid Helper Desk)',
        subtitle: 'ஆதாரத்தைப் பார்த்து புகார் கடிதம் தயார் செய்யுங்கள்.',
      },
      keypad: {
        title: 'கீபேட் போன் IVR சிமுலேஷன்',
        subtitle: 'தமிழ், ஆங்கிலம், இந்தி கட்டணமில்லா குரல் மெனு.',
      },
      lab: {
        title: 'பின்-மொழிபெயர்ப்பு பிழை சோதனை (/lab)',
        subtitle: '20 மாதிரி ஒப்பந்தங்களில் மொழிபெயர்ப்பு பிழைகளைக் கண்டறியவும்.',
      },
      impact: {
        title: 'நேரடி வேலை & செலவு அறிக்கை',
        subtitle: 'இந்த அறையின் நேரடி பதிவுகள் மற்றும் மாதச் செலவுக் கணக்கு.',
      },
      statement: {
        title: 'கடன் வழங்குநர் வருமானச் சான்று',
        subtitle: 'தொழிலாளர் சம்மதத்துடன் பகிரப்பட்ட read-only சான்று.',
      },
    },
    finTech: {
      hubTitle: 'டிஜிட்டல் கூலி கணக்கு & நிதி பதிவு மையம்',
      hubSubtitle:
        'கூலி வெளிப்படைத்தன்மை, ரொக்கம் மற்றும் யுபிஐ பதிவு, இரு தரப்பு சம்மதம், SHA-256 பாதுகாப்பு. கடன், வங்கி PIN அல்லது UPI PIN கேட்கப்படாது.',
      tabDashboard: 'டாஷ்போர்டு',
      tabLedger: 'கூலி & ரொக்கம்',
      tabDiscrepancy: 'முரண்பாடு',
      tabHistory: 'வரலாறு & PDF',
      totalAgreed: 'ஒப்பந்தக் கூலி',
      totalEarned: 'சம்பாதித்த கூலி',
      cashRecorded: 'ரொக்கப் பதிவு',
      upiRecorded: 'யுபிஐ பதிவு',
      outstandingWages: 'மீதி வரவேண்டிய கூலி',
      verifiedAgreements: 'சரிபார்க்கப்பட்ட ஒப்பந்தம்',
      remainingBalance: 'மீதித் தொகை',
      confirmedSettled: 'செலுத்தப்பட்டது',
      monthlyTrends: 'மாதாந்திர வருமான போக்கு',
      cashFormHeading:
        'ரொக்கம், யுபிஐ, கூலி, முன்பணம் அல்லது கழிவு பதிவு செய்க',
      sendCashRequest: 'ரொக்க சம்மத கோரிக்கை அனுப்பு',
      addLedgerEntry: 'கணக்கில் சேர்க்கவும்',
      ledgerTitle: 'பாதுகாப்பான SHA-256 டிஜிட்டல் கூலி கணக்கு',
      verifyChainBtn: 'SHA-256 சரிபார்',
      cashRequestRecordedMsg:
        'ரொக்கப் பதிவு சேர்க்கப்பட்டது — தொழிலாளர் சம்மதத்திற்கு காத்திருக்கிறது',
      ledgerRecordedMsg: 'புதிய கணக்குப் பதிவு SHA-256 சங்கிலியில் சேர்க்கப்பட்டது',
      entryConfirmedMsg: 'இரு தரப்பு சம்மதம் வெற்றிகரமாகப் பதிவு செய்யப்பட்டது',
      historyTitle: 'வருமான வரலாறு & சம்மதப் பகிர்வு',
      downloadPdf: 'PDF வருமானச் சான்று பதிவிறக்கு',
      shareConsent: 'பகிர்வு சம்மதம் (வெளிப்படையான அனுமதி)',
    },
    preLaunch: {
      eyebrow: 'ஜுபான் · Zubaan',
      heading: 'தொடங்கும் முன் உங்கள் மொழியைத் தேர்வு செய்க',
      subheading:
        'உங்கள் மொழியைத் தொட்டு குரல் வாழ்த்தைக் கேளுங்கள், பிறகு செயலியைத் திறக்கவும்.',
      listenAllHint: 'மொழியைத் தொடும்போது குரல் வழிகாட்டி தானாக ஒலிக்கும்',
      enterApp: 'ஜுபான் செயலியைத் திறக்கவும்',
      enterLedger: 'நேரடியாக கூலி கணக்குக்குச் செல்ல',
      footerNote:
        'கூலி வெளிப்படைத்தன்மை, பேச்சு ஒப்பந்தங்கள் மற்றும் ரொக்கப் பணப் பதிவு · வங்கி PIN அல்லது UPI PIN கேட்கப்படாது',
    },
  },
  en: {
    positioningTagline:
      "Voice-first Financial Record Infrastructure for India's Informal Workforce",
    positioningSubtitle:
      'Tamil-first spoken agreements, digital wage ledgers, offline cash digitisation, and downloadable proof-of-earnings.',
    openWageLedger: 'Open Wage Ledger',
    listen: 'Listen',
    stop: 'Stop',
    readAll: 'Read All',
    readSummary: 'Read Summary',
    readChart: 'Read Trends',
    startSpokenDeal: 'Start Spoken Deal',
    demoScenariosHeading: 'Quick Demo Scenarios (OMR Chennai)',
    savedOnDevice: 'Saved on This Device',
    workerLabel: 'Worker',
    employerLabel: 'Employer',
    freshDeal: 'Fresh Deal',
    helperView: 'Helper View',
    wageLedgerNav: 'Wage Ledger',
    agreementFlowNav: 'Agreement Flow',
    voiceTourNav: 'Voice Tour',
    ivrKeypadNav: 'IVR / Keypad',
    navSteps: {
      language: 'Lang',
      deal: 'Speak',
      terms: 'Terms',
      readback: 'Listen',
      verify: 'Code',
      seal: 'Seal',
      checkin: 'Track',
      finance: 'FinTech',
      dispute: 'Help',
    },
    stepTitles: {
      language: {
        title: '1. Choose Languages',
        subtitle:
          'Worker and Employer each tap their language and hear a greeting.',
      },
      deal: {
        title: '2. Speak the Deal',
        subtitle:
          'Tap a microphone button to speak in Tamil or any language, or use the OMR sample.',
      },
      terms: {
        title: '3. Check Terms',
        subtitle:
          'Review the icons below and answer any short spoken question.',
      },
      readback: {
        title: '4. Read-Back & Confirm',
        subtitle: 'Both listen in their own language and say Yes or No (Sari/Thappu in Tamil).',
      },
      verify: {
        title: '5. Voice Code Check',
        subtitle: 'Both speak the 4-digit code aloud before sealing.',
      },
      seal: {
        title: '6. Sealed Evidence Card',
        subtitle: 'SHA-256 fingerprint computed in your browser.',
      },
      checkin: {
        title: '7. Daily & Weekly Check-In',
        subtitle: 'Tap Yes or No for work days and payments.',
      },
      dispute: {
        title: '8. Dispute & Settlement',
        subtitle:
          'Replay agreed terms, compare timeline, settle or get free help.',
      },
      finance: {
        title: 'Digital Wage Ledger & Dashboard',
        subtitle:
          'Track daily wages, cash/UPI settlements, discrepancies, and PDF proof.',
      },
      helper: {
        title: 'Legal-Aid Helper View',
        subtitle: 'Review evidence, dictate notes, and draft a complaint letter.',
      },
      keypad: {
        title: 'Feature-Phone IVR Mode',
        subtitle: 'Toll-free multilingual IVR & DTMF confirmation simulator.',
      },
      lab: {
        title: 'Back-Translation Drift Lab (/lab)',
        subtitle: 'Run deterministic drift checks across 20 sample deals.',
      },
      impact: {
        title: 'Live Work & Cost Report',
        subtitle: 'Live work deals from this session plus monthly cost calculator.',
      },
      statement: {
        title: 'Read-Only Earnings Statement',
        subtitle: 'Consent-shared statement excluding phone numbers and IDs.',
      },
    },
    finTech: {
      hubTitle: 'Digital Wage Ledger & Financial Record Hub',
      hubSubtitle:
        'Wage transparency, cash & UPI recordkeeping, mutual confirmation, and tamper-evident SHA-256 history. No lending, credit scoring, bank PINs, UPI PINs, or payment processing.',
      tabDashboard: 'Dashboard',
      tabLedger: 'Wage Ledger & Cash',
      tabDiscrepancy: 'Discrepancy',
      tabHistory: 'History & PDF',
      totalAgreed: 'Total Wages Agreed',
      totalEarned: 'Total Wages Earned',
      cashRecorded: 'Cash Payments Recorded',
      upiRecorded: 'UPI Payments Recorded',
      outstandingWages: 'Outstanding Wages',
      verifiedAgreements: 'Verified Agreements',
      remainingBalance: 'Remaining Balance',
      confirmedSettled: 'Confirmed Settled',
      monthlyTrends: 'Monthly Earnings Trends',
      cashFormHeading:
        'Record Cash Payment, UPI Reference, Wage, Advance, or Deduction',
      sendCashRequest: 'Send Cash Confirmation Request',
      addLedgerEntry: 'Add to Mutual Ledger',
      ledgerTitle: 'Tamper-Evident Digital Wage Ledger',
      verifyChainBtn: 'Verify SHA-256 Chain',
      cashRequestRecordedMsg:
        'Cash payment recorded & confirmation request sent to worker',
      ledgerRecordedMsg: 'New ledger entry recorded in SHA-256 chain',
      entryConfirmedMsg: 'Mutual confirmation recorded cleanly',
      historyTitle: 'Worker Proof-of-Earnings Statement & Consent Sharing',
      downloadPdf: 'Download PDF Proof-of-Earnings',
      shareConsent: 'Share Statement (Requires Explicit Consent)',
    },
    preLaunch: {
      eyebrow: 'Zubaan · Voice-first Wage Records',
      heading: 'Choose your language before opening Zubaan',
      subheading:
        'Tap your preferred language to hear a greeting and open the entire app in that language.',
      listenAllHint: 'Tap any language card to hear its spoken greeting',
      enterApp: 'Open Zubaan',
      enterLedger: 'Go Straight to Wage Ledger',
      footerNote:
        'Wage transparency, spoken agreements, and cash recordkeeping · Never asks for bank or UPI PINs',
    },
  },
  hi: {
    positioningTagline:
      'भारत के असंगठित कामगारों के लिए वॉयस-फर्स्ट वित्तीय रिकॉर्ड सिस्टम',
    positioningSubtitle:
      'बोलकर समझौता, डिजिटल मजदूरी खाता, नकद/यूपीआई रिकॉर्ड और डाउनलोड करने योग्य कमाई प्रमाण पत्र।',
    openWageLedger: 'डिजिटल मजदूरी खाता खोलें',
    listen: 'सुनें',
    stop: 'रुकें',
    readAll: 'सब सुनें',
    readSummary: 'सारांश सुनें',
    readChart: 'महीने का हिसाब सुनें',
    startSpokenDeal: 'बोलकर समझौता शुरू करें',
    demoScenariosHeading: 'तुरंत डेमो उदाहरण',
    savedOnDevice: 'इस फ़ोन में सुरक्षित',
    workerLabel: 'मज़दूर',
    employerLabel: 'ठेकेदार / मालिक',
    freshDeal: 'नया समझौता',
    helperView: 'मदद डेस्क',
    wageLedgerNav: 'मजदूरी खाता',
    agreementFlowNav: 'समझौता',
    voiceTourNav: 'आवाज़ गाइड',
    ivrKeypadNav: 'IVR / कीपैड',
    navSteps: {
      language: 'भाषा',
      deal: 'बोलें',
      terms: 'शर्तें',
      readback: 'सुनें',
      verify: 'कोड',
      seal: 'मुहर',
      checkin: 'हिसाब',
      finance: 'फाइनेंस',
      dispute: 'मदद',
    },
    stepTitles: {
      language: {
        title: '1. भाषा चुनें',
        subtitle: 'मज़दूर और मालिक अपनी भाषा चुनें और स्वागत सुनें।',
      },
      deal: {
        title: '2. समझौता बोलें',
        subtitle: 'माइक बटन दबाएं और बोलें, या सैंपल डील चलाएं।',
      },
      terms: {
        title: '3. शर्तें जांचें',
        subtitle: 'हर कार्ड सुनें और कोई छूटा हुआ विवरण बताएं।',
      },
      readback: {
        title: '4. सुनकर हाँ बोलें',
        subtitle: 'दोनों अपनी भाषा में सुनें और हाँ या नहीं दबाएं।',
      },
      verify: {
        title: '5. 4-नंबर कोड जांच',
        subtitle: 'मुहर लगाने से पहले दोनों 4 अंकों का कोड बोलें।',
      },
      seal: {
        title: '6. पक्का सबूत कार्ड',
        subtitle: 'SHA-256 सुरक्षा के साथ आपके फ़ोन में सेव।',
      },
      checkin: {
        title: '7. रोज़ाना व साप्ताहिक हिसाब',
        subtitle: 'काम और पैसे मिलने पर हाँ या नहीं चुनें।',
      },
      dispute: {
        title: '8. बकाया व शिकायत मदद',
        subtitle: 'पुरानी शर्तें सुनें, बाकी पैसा गिनें या मदद लें।',
      },
      finance: {
        title: 'डिजिटल मजदूरी खाता और डैशबोर्ड',
        subtitle: 'रोज़ की मजदूरी, नकद, यूपीआई और पीडीएफ सबूत देखें।',
      },
      helper: {
        title: 'कानूनी सहायता डेस्क',
        subtitle: 'सबूत देखें और शिकायत पत्र बनाएं।',
      },
      keypad: {
        title: 'कीपैड फ़ोन IVR सिमुलेशन',
        subtitle: 'टोल-फ्री बहुभाषी वॉयस मेनू।',
      },
      lab: {
        title: 'बैक-ट्रांसलेशन ड्रिफ्ट लैब (/lab)',
        subtitle: '20 नमूना सौदों पर अनुवाद त्रुटि जांच चलाएं।',
      },
      impact: {
        title: 'लाइव काम और खर्च रिपोर्ट',
        subtitle: 'इस सत्र के लाइव काम के आंकड़े और मासिक खर्च हिसाब।',
      },
      statement: {
        title: 'रीड-ओनली कमाई स्टेटमेंट',
        subtitle: 'बिना फ़ोन नंबर और आईडी के सहमति-साझा स्टेटमेंट।',
      },
    },
    finTech: {
      hubTitle: 'डिजिटल मजदूरी खाता और वित्तीय रिकॉर्ड हब',
      hubSubtitle:
        'पारदर्शी मजदूरी, नकद व यूपीआई रिकॉर्ड, दोनों की सहमति और SHA-256 सुरक्षा। बैंक या यूपीआई पिन कभी नहीं मांगा जाता।',
      tabDashboard: 'डैशबोर्ड',
      tabLedger: 'मजदूरी और नकद',
      tabDiscrepancy: 'अंतर जांच',
      tabHistory: 'इतिहास और PDF',
      totalAgreed: 'कुल तय मजदूरी',
      totalEarned: 'कुल कमाई',
      cashRecorded: 'नकद भुगतान',
      upiRecorded: 'यूपीआई भुगतान',
      outstandingWages: 'बाकी बकाया',
      verifiedAgreements: 'सत्यापित समझौते',
      remainingBalance: 'बाकी पैसा',
      confirmedSettled: 'पुष्ट भुगतान',
      monthlyTrends: 'मासिक कमाई का रुझान',
      cashFormHeading: 'नकद, यूपीआई, मजदूरी या एडवांस दर्ज करें',
      sendCashRequest: 'नकद पुष्टि अनुरोध भेजें',
      addLedgerEntry: 'खाते में जोड़ें',
      ledgerTitle: 'SHA-256 सुरक्षित डिजिटल मजदूरी खाता',
      verifyChainBtn: 'SHA-256 श्रृंखला जांचें',
      cashRequestRecordedMsg:
        'नकद भुगतान दर्ज हो गया — मज़दूर की हाँ की प्रतीक्षा है',
      ledgerRecordedMsg: 'नया खाता विवरण SHA-256 श्रृंखला में जोड़ा गया',
      entryConfirmedMsg: 'दोनों पक्षों की सहमति सफलतापूर्वक दर्ज हुई',
      historyTitle: 'कमाई का पीडीएफ प्रमाण पत्र और सहमति साझाकरण',
      downloadPdf: 'PDF कमाई प्रमाण डाउनलोड करें',
      shareConsent: 'सहमति से साझा करें',
    },
    preLaunch: {
      eyebrow: 'ज़ुबान · Zubaan',
      heading: 'ऐप खोलने से पहले अपनी भाषा चुनें',
      subheading:
        'अपनी भाषा चुनें और आवाज़ में स्वागत सुनकर पूरा ऐप उसी भाषा में खोलें।',
      listenAllHint: 'सुनने के लिए किसी भी भाषा पर टैप करें',
      enterApp: 'ज़ुबान खोलें',
      enterLedger: 'सीधे मजदूरी खाता खोलें',
      footerNote:
        'पारदर्शी मजदूरी और डिजिटल हिसाब · कभी भी बैंक या यूपीआई पिन नहीं मांगा जाता',
    },
  },
  te: {
    positioningTagline:
      'భారతదేశ అసంఘటిత కార్మికుల కోసం వాయిస్-ఫస్ట్ ఆర్థిక రికార్డ్ వ్యవస్థ',
    positioningSubtitle:
      'మాట్లాడి ఒప్పందం, డిజిటల్ కూలి ఖాతా, నగదు/యూపీఐ నమోదు మరియు PDF ఆదాయ పత్రం.',
    openWageLedger: 'కూలి ఖాతా తెరవండి',
    listen: 'వినండి',
    stop: 'ఆపు',
    readAll: 'అన్నీ వినండి',
    readSummary: 'సారాంశం వినండి',
    readChart: 'నెలవారీ వివరాలు వినండి',
    startSpokenDeal: 'మాటల ఒప్పందం ప్రారంభించండి',
    demoScenariosHeading: 'త్వరిత నమూనా ఉదాహరణలు',
    savedOnDevice: 'ఈ ఫోన్‌లో సేవ్ చేయబడింది',
    workerLabel: 'కార్మికుడు',
    employerLabel: 'యజమాని',
    freshDeal: 'కొత్త ఒప్పందం',
    helperView: 'సహాయ కేంద్రం',
    wageLedgerNav: 'కూలి ఖాతా',
    agreementFlowNav: 'ఒప్పందం',
    voiceTourNav: 'వాయిస్ గైడ్',
    ivrKeypadNav: 'IVR / కీప్యాడ్',
    navSteps: {
      language: 'భాష',
      deal: 'మాట్లాడు',
      terms: 'షరతులు',
      readback: 'వినండి',
      verify: 'కోడ్',
      seal: 'సీల్',
      checkin: 'లెక్క',
      finance: 'ఫిన్‌టెక్',
      dispute: 'సహాయం',
    },
    stepTitles: {
      language: {
        title: '1. భాషలను ఎంచుకోండి',
        subtitle: 'కార్మికుడు మరియు యజమాని తమ భాషను ఎంచుకుని వినండి.',
      },
      deal: {
        title: '2. ఒప్పందం చెప్పండి',
        subtitle: 'మైక్ నొక్కి మీ భాషలో చెప్పండి లేదా నమూనా ఎంచుకోండి.',
      },
      terms: {
        title: '3. షరతులు సరిచూడండి',
        subtitle: 'ప్రతి వివరాన్ని వినండి లేదా మార్చండి.',
      },
      readback: {
        title: '4. విని అవును చెప్పండి',
        subtitle: 'ఇద్దరూ విని అవును లేదా కాదు నొక్కండి.',
      },
      verify: {
        title: '5. 4-అంకెల కోడ్ తనిఖీ',
        subtitle: 'సీల్ చేసే ముందు ఇద్దరూ 4 అంకెలు చెప్పండి.',
      },
      seal: {
        title: '6. సీల్ చేసిన సాక్ష్యం కార్డు',
        subtitle: 'SHA-256 భద్రతతో ఫోన్‌లో సేవ్ చేయబడింది.',
      },
      checkin: {
        title: '7. రోజువారీ & వారపు లెక్క',
        subtitle: 'పని మరియు డబ్బు కోసం అవును లేదా కాదు నొక్కండి.',
      },
      dispute: {
        title: '8. బకాయి & సహాయం',
        subtitle: 'పాత ఒప్పందం విని మిగిలిన డబ్బు తెలుసుకోండి.',
      },
      finance: {
        title: 'డిజిటల్ కూలి ఖాతా & ఆర్థిక డాష్‌బోర్డ్',
        subtitle: 'కూలి, నగదు/యూపీఐ మరియు PDF ఆదాయ పత్రం.',
      },
      helper: {
        title: 'న్యాయ సహాయ కేంద్రం',
        subtitle: 'సాక్ష్యాలను చూసి ఫిర్యాదు లేఖ సిద్ధం చేయండి.',
      },
      keypad: {
        title: 'కీప్యాడ్ ఫోన్ IVR మోడ్',
        subtitle: 'బహుభాషా టోల్-ఫ్రీ వాయిస్ మెనూ.',
      },
      lab: {
        title: 'బ్యాక్-ట్రాన్స్‌లేషన్ డ్రిఫ్ట్ ల్యాబ్ (/lab)',
        subtitle: '20 నమూనా ఒప్పందాలపై అనువాద లోపాలను తనిఖీ చేయండి.',
      },
      impact: {
        title: 'లైవ్ పని & ఖర్చు నివేదిక',
        subtitle: 'ఈ సెషన్‌లో నమోదైన పనులు మరియు నెలవారీ ఖర్చు వివరాలు.',
      },
      statement: {
        title: 'రీడ్-ఓన్లీ ఆదాయ పత్రం',
        subtitle: 'ఫోన్ నంబర్లు మరియు ఐడీలు లేకుండా సమ్మతితో పంచిన పత్రం.',
      },
    },
    finTech: {
      hubTitle: 'డిజిటల్ కూలి ఖాతా & ఆర్థిక రికార్డు కేంద్రం',
      hubSubtitle:
        'వేతన పారదర్శకత, నగదు & యూపీఐ నమోదు, పరస్పర అంగీకారం, SHA-256 భద్రత.',
      tabDashboard: 'డాష్‌బోర్డ్',
      tabLedger: 'కూలి & నగదు',
      tabDiscrepancy: 'తేడాలు',
      tabHistory: 'చరిత్ర & PDF',
      totalAgreed: 'ఒప్పుకున్న కూలి',
      totalEarned: 'సంపాదించిన కూలి',
      cashRecorded: 'నగదు చెల్లింపు',
      upiRecorded: 'యూపీఐ చెల్లింపు',
      outstandingWages: 'బాకీ ఉన్న కూలి',
      verifiedAgreements: 'ధృవీకరించిన ఒప్పందాలు',
      remainingBalance: 'మిగిలిన మొత్తం',
      confirmedSettled: 'చెల్లించినది',
      monthlyTrends: 'నెలవారీ ఆదాయ ధోరణి',
      cashFormHeading: 'నగదు, యూపీఐ, కూలి లేదా అడ్వాన్స్ నమోదు చేయండి',
      sendCashRequest: 'నగదు నిర్ధారణ పంపండి',
      addLedgerEntry: 'ఖాతాలో చేర్చండి',
      ledgerTitle: 'SHA-256 డిజిటల్ కూలి ఖాతా',
      verifyChainBtn: 'SHA-256 తనిఖీ చేయండి',
      cashRequestRecordedMsg: 'నగదు నమోదు అయింది — కార్మికుడి అంగీకారం కోసం వేచి ఉంది',
      ledgerRecordedMsg: 'కొత్త ఖాతా నమోదు SHA-256 లో చేర్చబడింది',
      entryConfirmedMsg: 'ఇద్దరి అంగీకారం నమోదు చేయబడింది',
      historyTitle: 'ఆదాయ పత్రం PDF & సమ్మతి భాగస్వామ్యం',
      downloadPdf: 'PDF ఆదాయ పత్రం డౌన్‌లోడ్',
      shareConsent: 'అనుమతితో పంచుకోండి',
    },
    preLaunch: {
      eyebrow: 'జుబాన్ · Zubaan',
      heading: 'యాప్ తెరవడానికి ముందు మీ భాషను ఎంచుకోండి',
      subheading:
        'మీకు ఇష్టమైన భాషను ఎంచుకొని వాయిస్ వినండి, తర్వాత యాప్ తెరవండి.',
      listenAllHint: 'వినడానికి ఏదైనా భాషపై నొక్కండి',
      enterApp: 'జుబాన్ తెరవండి',
      enterLedger: 'నేరుగా కూలి ఖాతా తెరవండి',
      footerNote:
        'వేతన పారదర్శకత మరియు డిజిటల్ నమోదు · బ్యాంక్ లేదా యూపీఐ పిన్ ఎప్పుడూ అడగబడదు',
    },
  },
  bn: {
    positioningTagline:
      'ভারতের অসংগঠিত শ্রমিকদের জন্য ভয়েস-ফার্স্ট আর্থিক নথি পরিকাঠামো',
    positioningSubtitle:
      'কথার মাধ্যমে চুক্তি, ডিজিটাল মজুরি খাতা, নগদ/ইউপিআই হিসাব এবং PDF আয়ের প্রমাণপত্র।',
    openWageLedger: 'মজুরি খাতা খুলুন',
    listen: 'শুনুন',
    stop: 'থামান',
    readAll: 'সব শুনুন',
    readSummary: 'সারাংশ শুনুন',
    readChart: 'মাসের হিসাব শুনুন',
    startSpokenDeal: 'কথার চুক্তি শুরু করুন',
    demoScenariosHeading: 'দ্রুত ডেমো উদাহরণ',
    savedOnDevice: 'এই ফোনে সংরক্ষিত',
    workerLabel: 'শ্রমিক',
    employerLabel: 'ঠিকাদার / মালিক',
    freshDeal: 'নতুন চুক্তি',
    helperView: 'সাহায্য ডেস্ক',
    wageLedgerNav: 'মজুরি খাতা',
    agreementFlowNav: 'চুক্তি',
    voiceTourNav: 'ভয়েস গাইড',
    ivrKeypadNav: 'IVR / কিপ্যাড',
    navSteps: {
      language: 'ভাষা',
      deal: 'বলুন',
      terms: 'শর্ত',
      readback: 'শুনুন',
      verify: 'কোড',
      seal: 'সিল',
      checkin: 'হিসাব',
      finance: 'ফিনটেক',
      dispute: 'সাহায্য',
    },
    stepTitles: {
      language: {
        title: '1. ভাষা বেছে নিন',
        subtitle: 'শ্রমিক ও মালিক নিজেদের ভাষায় ট্যাপ করে শুনুন।',
      },
      deal: {
        title: '2. চুক্তি মুখে বলুন',
        subtitle: 'মাইক চেপে বলুন অথবা নমুনা চুক্তি ব্যবহার করুন।',
      },
      terms: {
        title: '3. শর্তাবলী যাচাই করুন',
        subtitle: 'প্রতিটি ঘর শুনুন ও বাকি তথ্য দিন।',
      },
      readback: {
        title: '4. শুনে হ্যাঁ বলুন',
        subtitle: 'দুজনই শুনে হ্যাঁ বা না চাপুন।',
      },
      verify: {
        title: '5. ৪ সংখ্যার কোড যাচাই',
        subtitle: 'সিল করার আগে দুজনই ৪ সংখ্যার কোড বলুন।',
      },
      seal: {
        title: '6. সিল করা প্রমাণ কার্ড',
        subtitle: 'SHA-256 সুরক্ষাসহ আপনার ফোনে সংরক্ষিত।',
      },
      checkin: {
        title: '7. দৈনিক ও সাপ্তাহিক হিসাব',
        subtitle: 'কাজ ও টাকার জন্য হ্যাঁ বা না চাপুন।',
      },
      dispute: {
        title: '8. বকেয়া ও সমাধান',
        subtitle: 'আগের শর্ত শুনে বাকি পাওনা হিসাব করুন।',
      },
      finance: {
        title: 'ডিজিটাল মজুরি খাতা ও ড্যাশবোর্ড',
        subtitle: 'মজুরি, নগদ/ইউপিআই হিসাব এবং PDF প্রমাণপত্র।',
      },
      helper: {
        title: 'আইনি সাহায্য ডেস্ক',
        subtitle: 'প্রমাণ দেখে অভিযোগের চিঠি তৈরি করুন।',
      },
      keypad: {
        title: 'কিপ্যাড ফোন IVR মোড',
        subtitle: 'টোল-ফ্রি বহুভাষী ভয়েস মেনু।',
      },
      lab: {
        title: 'ব্যাক-ট্রান্সলেশন ড্রিফট ল্যাব (/lab)',
        subtitle: '২০টি নমুনা চুক্তিতে অনুবাদ ত্রুটি যাচাই করুন।',
      },
      impact: {
        title: 'লাইভ কাজ ও খরচ রিপোর্ট',
        subtitle: 'এই সেশনের আসল কাজের হিসাব ও মাসিক খরচ গণনা।',
      },
      statement: {
        title: 'রিড-অনলি আয়ের বিবরণী',
        subtitle: 'ফোন নম্বর ও আইডি বাদে সম্মতিতে শেয়ার করা বিবরণী।',
      },
    },
    finTech: {
      hubTitle: 'ডিজিটাল মজুরি খাতা ও আর্থিক নথি কেন্দ্র',
      hubSubtitle:
        'স্বচ্ছ মজুরি, নগদ ও ইউপিআই নথি, উভয় পক্ষের সম্মতি এবং SHA-256 সুরক্ষা।',
      tabDashboard: 'ড্যাশবোর্ড',
      tabLedger: 'মজুরি ও নগদ',
      tabDiscrepancy: 'অসঙ্গতি',
      tabHistory: 'ইতিহাস ও PDF',
      totalAgreed: 'মোট নির্ধারিত মজুরি',
      totalEarned: 'মোট অর্জিত মজুরি',
      cashRecorded: 'নগদ প্রদান',
      upiRecorded: 'ইউপিআই প্রদান',
      outstandingWages: 'বকেয়া মজুরি',
      verifiedAgreements: 'যাচাইকৃত চুক্তি',
      remainingBalance: 'বাকি পাওনা',
      confirmedSettled: 'পরিশোধিত',
      monthlyTrends: 'মাসিক আয়ের ধারা',
      cashFormHeading: 'নগদ, ইউপিআই, মজুরি বা অ্যাডভান্স যোগ করুন',
      sendCashRequest: 'নগদ সম্মতির অনুরোধ পাঠান',
      addLedgerEntry: 'খাতায় যোগ করুন',
      ledgerTitle: 'SHA-256 সুরক্ষিত ডিজিটাল মজুরি খাতা',
      verifyChainBtn: 'SHA-256 যাচাই করুন',
      cashRequestRecordedMsg: 'নগদ লেনদেন যোগ হয়েছে — শ্রমিকের সম্মতির অপেক্ষায়',
      ledgerRecordedMsg: 'নতুন এন্ট্রি SHA-256 চেইনে যোগ হয়েছে',
      entryConfirmedMsg: 'উভয় পক্ষের সম্মতি সফলভাবে নথিভুক্ত হয়েছে',
      historyTitle: 'আয়ের প্রমাণ PDF ও সম্মতি শেয়ারিং',
      downloadPdf: 'PDF আয়ের প্রমাণ ডাউনলোড',
      shareConsent: 'সম্মতিসহ শেয়ার করুন',
    },
    preLaunch: {
      eyebrow: 'জুবান · Zubaan',
      heading: 'অ্যাপ খোলার আগে আপনার ভাষা বেছে নিন',
      subheading:
        'আপনার পছন্দের ভাষায় ট্যাপ করে স্বাগত শুনুন এবং সেই ভাষায় অ্যাপ খুলুন।',
      listenAllHint: 'শুনতে যেকোনো ভাষায় ট্যাপ করুন',
      enterApp: 'জুবান খুলুন',
      enterLedger: 'সরাসরি মজুরি খাতায় যান',
      footerNote:
        'স্বচ্ছ মজুরি ও ডিজিটাল হিসাব · কখনোই ব্যাংক বা ইউপিআই পিন চাওয়া হয় না',
    },
  },
};

export function localizePromptSpeech(
  lang: LanguageCode,
  key:
    | 'saved_intro'
    | 'demo_intro'
    | 'terms_intro'
    | 'verify_switch'
    | 'verify_blocked'
    | 'seal_doc_optional'
    | 'seal_disclaimer'
    | 'cash_rules'
    | 'history_intro'
    | 'ivr_intro',
  count = 0
): string {
  const dict: Record<LanguageCode, Record<typeof key, string>> = {
    ta: {
      saved_intro: `இந்த போனில் ${count} சேமிக்கப்பட்ட ஒப்பந்தங்கள் உள்ளன. திறக்க எதையும் தொடவும்.`,
      demo_intro: 'இரு நிமிடங்களில் முழு ஒப்பந்தத்தைக் காண கீழுள்ள OMR மாதிரி காட்சியைத் தொடவும்.',
      terms_intro: 'ஒவ்வொரு ஸ்பீக்கர் பட்டனையும் தொட்டு விவரங்களைக் கேளுங்கள் அல்லது மாற்றுங்கள்.',
      verify_switch: 'வேறு குரல் சோதனை: தவறான நபர் உறுதிப்படுத்த முயல்வதைச் சோதிக்க இதை இயக்கவும்.',
      verify_blocked: 'குரல் முந்தைய பதிவுடன் பொருந்தவில்லை. முத்திரையிடுவது தடுக்கப்பட்டது.',
      seal_doc_optional: 'விருப்பப் படி: வலுவான உறுதிப்பாட்டிற்கு அடையாள அட்டை அல்லது ரசீது சேர்க்கவும்.',
      seal_disclaimer: 'இது ஒப்புக்கொண்டதற்கான ஆதாரம் மட்டுமே; நீதிமன்றத் தீர்ப்பு அல்ல.',
      cash_rules: 'ஒப்பந்ததாரர் ரொக்கம் அல்லது யுபிஐ தொகையைப் பதிவிடுவார். தொழிலாளர் சரி என உறுதிப்படுத்திய பின்னரே கணக்கில் சேரும்.',
      history_intro: 'உங்கள் வருமான PDF சான்றைப் பதிவிறக்கவும் அல்லது வெளிப்படையான அனுமதியுடன் மட்டும் பகிரவும்.',
      ivr_intro: 'கீபேட் போன் கட்டணமில்லா IVR சிமுலேஷன். தமிழ், ஆங்கிலம் அல்லது இந்தி தேர்வு செய்து 4 இலக்க எண்ணை அழுத்தி 1 மூலம் சம்மதிக்கவும்.',
    },
    hi: {
      saved_intro: `इस फ़ोन में ${count} समझौते सेव हैं। खोलने के लिए किसी पर भी टैप करें।`,
      demo_intro: 'पूरा डेमो देखने के लिए नीचे दिए गए उदाहरण पर टैप करें।',
      terms_intro: 'किसी भी स्पीकर आइकन पर टैप करके जानकारी सुनें या बदलें।',
      verify_switch: 'डेमो स्विच: अलग आवाज़ की जांच और ब्लॉक देखने के लिए इसे चालू करें।',
      verify_blocked: 'आवाज़ पहले की रिकॉर्डिंग से मेल नहीं खाती। सील करना रोका गया है।',
      seal_doc_optional: 'वैकल्पिक कदम: मज़बूत प्रमाण के लिए बिल या आईडी फोटो जोड़ें।',
      seal_disclaimer: 'यह सहमति का प्रमाण है, कोई कानूनी फैसला नहीं है।',
      cash_rules: 'ठेकेदार नकद या यूपीआई राशि दर्ज करता है। मज़दूर के हाँ दबाने के बाद ही भुगतान पक्का माना जाता है।',
      history_intro: 'अपना पीडीएफ कमाई प्रमाण डाउनलोड करें या केवल अपनी स्पष्ट सहमति से साझा करें।',
      ivr_intro: 'बटन फ़ोन टोल-फ्री IVR सिमुलेशन। भाषा चुनें, 4 अंकों का कोड डालें और 1 दबाकर हाँ कहें।',
    },
    te: {
      saved_intro: `ఈ ఫోన్‌లో ${count} సేవ్ చేసిన ఒప్పందాలు ఉన్నాయి. తెరవడానికి నొక్కండి.`,
      demo_intro: 'పూర్తి డెమో చూడటానికి క్రింది ఉదాహరణను నొక్కండి.',
      terms_intro: 'ఏదైనా స్పీకర్ నొక్కి వివరాలు వినండి లేదా మార్చండి.',
      verify_switch: 'డెమో స్విచ్: వేరే గొంతును బ్లాక్ చేయడం చూడటానికి ఆన్ చేయండి.',
      verify_blocked: 'గొంతు మునుపటి రికార్డుతో సరిపోలలేదు. సీల్ ఆపబడింది.',
      seal_doc_optional: 'ఐచ్ఛిక దశ: బలమైన సాక్ష్యం కోసం బిల్లు లేదా ఐడి జోడించండి.',
      seal_disclaimer: 'ఇది ఒప్పందానికి సాక్ష్యం మాత్రమే, చట్టపరమైన తీర్పు కాదు.',
      cash_rules: 'యజమాని నగదు లేదా యూపీఐ నమోదు చేస్తారు. కార్మికుడు అవును అన్న తర్వాతే ఖాతాలో చేరుతుంది.',
      history_intro: 'మీ PDF ఆదాయ పత్రాన్ని డౌన్‌లోడ్ చేయండి లేదా స్పష్టమైన అనుమతితో మాత్రమే పంచుకోండి.',
      ivr_intro: 'కీప్యాడ్ ఫోన్ IVR సిమ్యులేషన్. భాష ఎంచుకుని, 4 అంకెల కోడ్ నమోదు చేసి 1 నొక్కండి.',
    },
    bn: {
      saved_intro: `এই ফোনে ${count}টি সংরক্ষিত চুক্তি আছে। খুলতে ট্যাপ করুন।`,
      demo_intro: 'সম্পূর্ণ ডেমো দেখতে নিচের উদাহরণে ট্যাপ করুন।',
      terms_intro: 'যেকোনো স্পিকার আইকনে চাপ দিয়ে শুনুন বা পরিবর্তন করুন।',
      verify_switch: 'ডেমো সুইচ: অন্য কণ্ঠস্বর পরীক্ষা করতে এটি চালু করুন।',
      verify_blocked: 'কণ্ঠস্বর আগের রেকর্ডের সাথে মিলছে না। সিল করা আটকে দেওয়া হয়েছে।',
      seal_doc_optional: 'ঐচ্ছিক ধাপ: শক্তিশালী প্রমাণের জন্য বিল বা আইডি যোগ করুন।',
      seal_disclaimer: 'এটি কেবল সম্মতির প্রমাণ, কোনো আইনি রায় নয়।',
      cash_rules: 'ঠিকাদার নগদ বা ইউপিআই যোগ করবেন। শ্রমিক হ্যাঁ বলার পরেই তা পাকা হিসাবে গণ্য হবে।',
      history_intro: 'আপনার PDF আয়ের প্রমাণ ডাউনলোড করুন বা কেবল স্পষ্ট অনুমতি দিয়ে শেয়ার করুন।',
      ivr_intro: 'কিপ্যাড ফোন টোল-ফ্রি IVR সিমুলেশন। ভাষা বেছে ৪ সংখ্যার কোড দিন এবং ১ চেপে সম্মতি দিন।',
    },
    en: {
      saved_intro: `You have ${count} saved agreement on this device. Tap any card to open it.`,
      demo_intro: 'Tap any sample scenario to try a full agreement in under two minutes.',
      terms_intro: 'Tap any speaker icon to hear a field aloud, or tap the field to change it.',
      verify_switch: 'Demo switch: Turn this on to test blocking a mismatched voice.',
      verify_blocked: 'Voice does not match the earlier recording. Sealing is blocked.',
      seal_doc_optional: 'Optional step. Upload a bill or ID photo to upgrade to Strong assurance.',
      seal_disclaimer: 'This is evidence of what was agreed. It is not a legal judgement.',
      cash_rules: 'Contractor enters cash or UPI amount. Worker receives a confirmation request. Only entries approved by both parties count as settled.',
      history_intro: 'Download your PDF proof of earnings statement, or grant explicit consent before sharing with a third party.',
      ivr_intro: 'Feature phone toll free IVR simulation. Choose Tamil, English, or Hindi voice menu, enter a 4 digit deal code, and press 1 to confirm.',
    },
  };
  return dict[lang]?.[key] || dict.en[key];
}
