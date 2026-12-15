import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  FileUp,
  Loader2,
  Phone,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { DEFAULT_SCHEME_CONSTANTS } from '../../data/fintechConstants';
import { LanguageCode, SchemeConstants } from '../../types';
import { formatRupees } from '../../utils/finance';
import {
  buildSchemeApplicationPdfBlob,
  triggerPdfDownload,
} from '../../utils/pdfExport';
import { AnimatedCheckmark } from '../AnimatedCheckmark';
import { SpeakButton } from '../SpeakButton';

interface CoverReadinessTabProps {
  agreementId?: string;
  workerName: string;
  workerLang: LanguageCode;
  verifiedDays?: number;
  totalEarned?: number;
  bankBalance?: number;
  workPlace?: string;
  hasMarkedChecked: boolean;
  onMarkCoverChecked: () => void;
  onOpenIvrSimulation?: () => void;
}

type SchemeSelection = 'pmsby' | 'pmjjby' | 'both';
type DeliveryChannel = 'office' | 'phone';
type PacketPurpose = 'claim' | 'enrolment';

interface ExtractedDocFields {
  applicantName?: string;
  age?: number;
  dateOfBirth?: string;
  idLast4?: string;
  bankName?: string;
  branchName?: string;
  ifscCode?: string;
  accountLast4?: string;
  nomineeName?: string;
  nomineeRelation?: string;
  addressOrDistrict?: string;
  extractedSummary?: string;
}

interface AttachedDocRecord {
  fileName: string;
  extractedNote: string;
}

function parseLocalTextHints(
  text: string,
  fileName: string
): ExtractedDocFields {
  const result: ExtractedDocFields = {};
  const combined = `${fileName}\n${text}`;

  // Try JSON upload first
  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    if (parsed && typeof parsed === 'object') {
      if (typeof parsed.name === 'string' || typeof parsed.applicantName === 'string') {
        result.applicantName = String(parsed.applicantName || parsed.name).trim();
      }
      if (typeof parsed.dob === 'string' || typeof parsed.dateOfBirth === 'string') {
        result.dateOfBirth = String(parsed.dateOfBirth || parsed.dob).trim();
      }
      if (typeof parsed.age === 'number') result.age = Math.round(parsed.age);
      if (typeof parsed.bankName === 'string') result.bankName = parsed.bankName.trim();
      if (typeof parsed.branchName === 'string' || typeof parsed.branch === 'string') {
        result.branchName = String(parsed.branchName || parsed.branch).trim();
      }
      if (typeof parsed.ifsc === 'string' || typeof parsed.ifscCode === 'string') {
        result.ifscCode = String(parsed.ifscCode || parsed.ifsc).trim().toUpperCase();
      }
      if (typeof parsed.nomineeName === 'string' || typeof parsed.nominee === 'string') {
        result.nomineeName = String(parsed.nomineeName || parsed.nominee).trim();
      }
      if (typeof parsed.nomineeRelation === 'string' || typeof parsed.relation === 'string') {
        result.nomineeRelation = String(parsed.nomineeRelation || parsed.relation).trim();
      }
      if (typeof parsed.address === 'string' || typeof parsed.district === 'string') {
        result.addressOrDistrict = String(parsed.address || parsed.district).trim();
      }
      const rawAcc = String(parsed.accountLast4 || parsed.account || '').replace(/\D/g, '');
      if (rawAcc.length >= 4) result.accountLast4 = rawAcc.slice(-4);
      const rawId = String(parsed.idLast4 || parsed.aadhaar || '').replace(/\D/g, '');
      if (rawId.length >= 4) result.idLast4 = rawId.slice(-4);
    }
  } catch {
    // Plain text / OCR / filename parsing
  }

  const ifscMatch = combined.match(/\b([A-Z]{4}0[A-Z0-9]{6})\b/i);
  if (ifscMatch && !result.ifscCode) {
    result.ifscCode = ifscMatch[1].toUpperCase();
  }

  const dobMatch = combined.match(
    /(?:dob|date of birth|birth)[:\s-]*(\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4}|\d{4})/i
  );
  if (dobMatch && !result.dateOfBirth) {
    result.dateOfBirth = dobMatch[1];
    const yearMatch = dobMatch[1].match(/(19\d{2}|20[01]\d)/);
    if (yearMatch && !result.age) {
      const approxAge = 2026 - Number(yearMatch[1]);
      if (approxAge >= 18 && approxAge <= 95) result.age = approxAge;
    }
  }

  const ageMatch = combined.match(/(?:age)[:\s-]*(\d{2})\b/i);
  if (ageMatch && !result.age) {
    result.age = Number(ageMatch[1]);
  }

  const nameMatch = combined.match(/(?:applicant|name)[:\s-]+([A-Za-z .]{2,40})/i);
  if (nameMatch && !result.applicantName) {
    result.applicantName = nameMatch[1].trim();
  }

  const nomineeMatch = combined.match(/(?:nominee)[:\s-]+([A-Za-z .]{2,40})/i);
  if (nomineeMatch && !result.nomineeName) {
    result.nomineeName = nomineeMatch[1].trim();
  }

  const relMatch = combined.match(/(?:relation|relationship)[:\s-]+([A-Za-z ]{2,25})/i);
  if (relMatch && !result.nomineeRelation) {
    result.nomineeRelation = relMatch[1].trim();
  }

  const bankMatch = combined.match(
    /\b(State Bank of India|SBI|Indian Bank|IOB|Indian Overseas Bank|Canara Bank|HDFC Bank|ICICI Bank|Axis Bank|Bank of Baroda|PNB|Punjab National Bank|Union Bank)\b/i
  );
  if (bankMatch && !result.bankName) {
    result.bankName = bankMatch[1];
  }

  const accMatch = combined.match(/(?:a\/c|acct|account)[^\d]{0,12}[xX*]*(\d{4})\b/i);
  if (accMatch && !result.accountLast4) {
    result.accountLast4 = accMatch[1];
  }

  const aadhaarMatch = combined.match(/(?:aadhaar|uid|id)[^\d]{0,12}[xX*\s-]*(\d{4})\b/i);
  if (aadhaarMatch && !result.idLast4) {
    result.idLast4 = aadhaarMatch[1];
  }

  return result;
}

interface RequiredDocItem {
  id: string;
  schemes: SchemeSelection[];
  title: Record<'en' | 'ta' | 'hi', string>;
  hint: Record<'en' | 'ta' | 'hi', string>;
}

const REQUIRED_DOCS: RequiredDocItem[] = [
  {
    id: 'aadhaar_id',
    schemes: ['pmsby', 'pmjjby', 'both'],
    title: {
      en: 'Aadhaar Card / Government Photo ID',
      ta: 'ஆதார் அட்டை / அரசு அடையாள அட்டை',
      hi: 'आधार कार्ड / सरकारी पहचान पत्र',
    },
    hint: {
      en: 'Reads Name, Age/DOB, District & last 4 ID digits into PDF',
      ta: 'பெயர், வயது/பிறந்த தேதி & கடைசி 4 எண்களை PDF-ல் நிரப்பும்',
      hi: 'नाम, उम्र/जन्मतिथि और अंतिम 4 अंक PDF में भरेगा',
    },
  },
  {
    id: 'bank_passbook',
    schemes: ['pmsby', 'pmjjby', 'both'],
    title: {
      en: 'Savings / Jan Dhan Bank Passbook Front Page',
      ta: 'வங்கி / ஜன் தன் கணக்கு பாஸ்புக் முதல் பக்கம்',
      hi: 'बचत / जन धन बैंक पासबुक का पहला पन्ना',
    },
    hint: {
      en: 'Reads Bank Name, Branch, IFSC & last 4 A/c digits (no PIN/OTP)',
      ta: 'வங்கி பெயர், கிளை, IFSC & கணக்கு கடைசி 4 இலக்கம் (PIN/OTP இல்லை)',
      hi: 'बैंक नाम, शाखा, IFSC और खाते के अंतिम 4 अंक (पिन/ओटीपी नहीं)',
    },
  },
  {
    id: 'nominee_id',
    schemes: ['pmsby', 'pmjjby', 'both'],
    title: {
      en: 'Nominee Details (Spouse / Parent / Child ID)',
      ta: 'வாரிசுதாரர் விவரம் (மனைவி / பெற்றோர் / பிள்ளை)',
      hi: 'नॉमिनी विवरण (जीवनसाथी / माता-पिता / संतान)',
    },
    hint: {
      en: 'Reads Nominee Name & Relationship for fast family claim payout',
      ta: 'குடும்ப இழப்பீடு விரைவாகக் கிடைக்க வாரிசு பெயர் சேர்க்கும்',
      hi: 'परिवार को क्लेम राशि मिलने के लिए नॉमिनी विवरण भरेगा',
    },
  },
  {
    id: 'zubaan_wage_proof',
    schemes: ['pmjjby', 'both'],
    title: {
      en: 'Work / Accident / Wage Proof (Zubaan SHA-256 Record)',
      ta: 'வேலை / விபத்து / கூலி ஆதாரம் (ஜுபான் பதிவு)',
      hi: 'कार्य / दुर्घटना / मज़दूरी प्रमाण (ज़ुबान रिकॉर्ड)',
    },
    hint: {
      en: 'Links verified work days & earnings to support insurance claim',
      ta: 'உறுதிப்படுத்தப்பட்ட வேலை நாட்கள் & வருமானத்தை இணைக்கும்',
      hi: 'सत्यापित कार्य दिवस व कमाई को क्लेम फॉर्म से जोड़ेगा',
    },
  },
];

const COPY = {
  en: {
    heading: 'PM Insurance Mapping & Auto-Filled Claim Packet',
    subtitle:
      'Compare PMSBY (accident cover) and PMJJBY (life cover), upload Aadhaar / Passbook / Nominee docs to auto-read details, and export a pre-filled Claim or Enrolment PDF for your Bank, CSC, or Welfare Office.',
    ageLabel: 'Worker Age (years)',
    hasBankLabel: 'Does the worker have a bank account?',
    yesBank: 'Yes, has bank account',
    noBank: 'No bank account',
    balanceLabel: 'Estimated Bank Balance (₹)',
    cycleNote: 'Enrolment typically runs June to May (annual cycle).',
    autoDebitWarn:
      'Both schemes require auto-debit consent from a bank account with enough balance on the debit date.',
    noAccountWarn:
      'Warning: No bank account recorded. Auto-debit for PMSBY/PMJJBY requires an active bank account.',
    lowBalanceWarn:
      'Warning: Estimated balance is below the annual premium needed on the auto-debit date.',
    walkthroughHeading: 'Document Data Extraction -> Pre-Filled Claim / Enrolment PDF',
    walkthroughSub:
      'Upload Aadhaar, Bank Passbook, or Nominee ID scans (images, PDFs, or text). Zubaan pulls the applicant, bank IFSC, and nominee info straight into the downloadable PDF form.',
    purposeLabel: 'Packet Purpose',
    purposeClaim: 'Insurance Claim Form (Pre-Filled)',
    purposeEnrol: 'New Scheme Enrolment Form',
    schemeSelectLabel: '1. Choose Scheme(s) to Map',
    channelLabel: '2. How will the worker submit / receive this packet?',
    channelOffice: 'Take Filled PDF to Bank / Insurer / CSC / Govt Welfare Office',
    channelPhone: 'Toll-Free IVR Phone Delivery (Press 3 on Keypad) + Office Backup',
    nomineeLabel: '3. Extracted / Verified Applicant, Bank & Nominee Info (Auto-Filled into PDF)',
    docsLabel: '4. Upload / Scan Documents (Info Extracted Automatically)',
    simulateDocsBtn: 'Simulate Scanned Docs + Auto-Fill',
    generatePdfBtn: 'Download Filled Insurance Form (PDF)',
    ivrShortcutBtn: 'Try Toll-Free IVR "Press 3" Walkthrough',
    packetReadyMsg:
      'Filled insurance PDF downloaded with your uploaded document details! Take this packet with your original Aadhaar & Passbook to your Bank Branch, Insurer, or CSC.',
    disclaimer:
      'Information & draft form preparation only. Not insurance advice. Zubaan does not sell insurance, settle claims, or file official government applications. Confirm final claim/enrolment terms directly with your bank or welfare office.',
  },
  ta: {
    heading: 'பிரதம மந்திரி காப்பீட்டுத் திட்டம் & ஆவண நிரப்பப்பட்ட Claim PDF',
    subtitle:
      'PMSBY (விபத்து) மற்றும் PMJJBY (ஆயுள்) தகுதியைச் சரிபார்த்து, ஆதார் / பாஸ்புக் / வாரிசு ஆவணங்களைப் பதிவேற்றி அதிலுள்ள தகவல்களுடன் கூடிய Claim / விண்ணப்ப PDF பெறுங்கள்.',
    ageLabel: 'தொழிலாளர் வயது',
    hasBankLabel: 'தொழிலாளருக்கு வங்கிக் கணக்கு உள்ளதா?',
    yesBank: 'ஆம், வங்கிக் கணக்கு உள்ளது',
    noBank: 'வங்கிக் கணக்கு இல்லை',
    balanceLabel: 'மதிப்பிடப்பட்ட வங்கி இருப்பு (₹)',
    cycleNote: 'சேர்க்கை காலம் பொதுவாக ஜூன் முதல் மே வரை (June to May).',
    autoDebitWarn:
      'இரண்டு திட்டங்களுக்கும் வங்கிக் கணக்கிலிருந்து auto-debit சம்மதமும் போதுமான இருப்பும் தேவை.',
    noAccountWarn:
      'எச்சரிக்கை: வங்கிக் கணக்கு இல்லை. PMSBY / PMJJBY திட்டங்களுக்கு வங்கிக் கணக்கு அவசியம்.',
    lowBalanceWarn:
      'எச்சரிக்கை: மதிப்பிடப்பட்ட இருப்பு வருடாந்திர தொகையை விடக் குறைவாக உள்ளது.',
    walkthroughHeading: 'ஆவணத் தகவல் எடுப்பு -> நிரப்பப்பட்ட Claim / விண்ணப்ப PDF',
    walkthroughSub:
      'ஆதார், வங்கி பாஸ்புக் அல்லது வாரிசு ஆவணத்தைப் பதிவேற்றுங்கள். அதிலுள்ள பெயர், வங்கி IFSC, கணக்கு மற்றும் வாரிசு விவரங்கள் நேரடியாக PDF படிவத்தில் நிரப்பப்படும்.',
    purposeLabel: 'படிவத்தின் நோக்கம்',
    purposeClaim: 'காப்பீட்டு இழப்பீட்டுப் படிவம் (Claim Form)',
    purposeEnrol: 'புதிய திட்டச் சேர்க்கைப் படிவம்',
    schemeSelectLabel: '1. திட்டத்தைத் தேர்வு செய்க',
    channelLabel: '2. விண்ணப்பத்தை எவ்வாறு சமர்ப்பிக்க / பெற விரும்புகிறீர்கள்?',
    channelOffice: 'நிரப்பப்பட்ட PDF நகலை வங்கி / காப்பீட்டு அலுவலகம் / CSC-யில் கொடுக்க',
    channelPhone: 'கட்டணமில்லா IVR தொலைபேசியில் (Press 3) பெற + அலுவலக நகல்',
    nomineeLabel: '3. ஆவணங்களில் இருந்து எடுக்கப்பட்ட விவரங்கள் (PDF-ல் நிரப்பப்படும்)',
    docsLabel: '4. ஆவணங்களை ஸ்கேன் / பதிவேற்றுக (தகவல் தானாக எடுக்கப்படும்)',
    simulateDocsBtn: 'மாதிரி ஸ்கேன் ஆவணங்கள் + தகவல் நிரப்பு',
    generatePdfBtn: 'நிரப்பப்பட்ட காப்பீட்டு Claim / விண்ணப்ப PDF பதிவிறக்கு',
    ivrShortcutBtn: 'கட்டணமில்லா IVR "Press 3" வழிகாட்டியைப் பார்',
    packetReadyMsg:
      'பதிவேற்றிய ஆவணத் தகவல்களுடன் கூடிய காப்பீட்டு PDF பதிவிறக்கப்பட்டது! அசல் ஆதார் & பாஸ்புக்குடன் வங்கி அல்லது நல அலுவலகத்தில் சமர்ப்பிக்கவும்.',
    disclaimer:
      'Information only. Not insurance advice. Zubaan does not sell insurance. (தகவல் மற்றும் வரைவுப் படிவத்திற்கு மட்டுமே; காப்பீட்டு ஆலோசனை அல்லது அதிகாரப்பூர்வ அரசு இணையதளம் அல்ல.)',
  },
  hi: {
    heading: 'पीएम बीमा योजना मैपिंग और दस्तावेज़ से भरा Claim PDF',
    subtitle:
      'PMSBY (दुर्घटना) और PMJJBY (जीवन बीमा) पात्रता जांचें, आधार / पासबुक / नॉमिनी दस्तावेज़ अपलोड करें ताकि उनकी जानकारी सीधे Claim या आवेदन PDF फॉर्म में भर जाए।',
    ageLabel: 'मज़दूर की उम्र (वर्ष)',
    hasBankLabel: 'क्या मज़दूर के पास बैंक खाता है?',
    yesBank: 'हाँ, बैंक खाता है',
    noBank: 'बैंक खाता नहीं है',
    balanceLabel: 'अनुमानित बैंक बैलेंस (₹)',
    cycleNote: 'नामांकन आमतौर पर जून से मई (June to May) चलता है।',
    autoDebitWarn:
      'दोनों योजनाओं के लिए डेबिट तारीख पर पर्याप्त बैलेंस वाले बैंक खाते से auto-debit सहमति जरूरी है।',
    noAccountWarn:
      'चेतावनी: बैंक खाता नहीं है। PMSBY/PMJJBY के लिए सक्रिय बैंक खाता आवश्यक है।',
    lowBalanceWarn:
      'चेतावनी: अनुमानित बैलेंस वार्षिक प्रीमियम से कम है।',
    walkthroughHeading: 'दस्तावेज़ से डेटा निकालना -> भरा हुआ Claim / आवेदन PDF',
    walkthroughSub:
      'आधार, पासबुक या नॉमिनी आईडी अपलोड करें। नाम, बैंक IFSC, खाता अंतिम 4 अंक और नॉमिनी विवरण स्वतः डाउनलोड होने वाले PDF फॉर्म में भर जाएंगे।',
    purposeLabel: 'फॉर्म का उद्देश्य',
    purposeClaim: 'बीमा क्लेम फॉर्म (Claim Packet)',
    purposeEnrol: 'नया बीमा नामांकन फॉर्म',
    schemeSelectLabel: '1. योजना चुनें',
    channelLabel: '2. फॉर्म जमा करने / पाने का तरीका चुनें',
    channelOffice: 'भरा हुआ PDF बैंक / बीमा कार्यालय / CSC केंद्र में जमा करें',
    channelPhone: 'टोल-फ्री IVR (Press 3) से फ़ोन पर प्राप्त करें + कार्यालय बैकअप',
    nomineeLabel: '3. दस्तावेज़ों से निकाली गई जानकारी (PDF में ऑटो-भरी जाएगी)',
    docsLabel: '4. दस्तावेज़ स्कैन / अपलोड करें (जानकारी स्वतः पढ़ी जाएगी)',
    simulateDocsBtn: 'डेमो स्कैन दस्तावेज़ + ऑटो-फ़िल चलाएं',
    generatePdfBtn: 'भरा हुआ बीमा Claim / आवेदन PDF डाउनलोड करें',
    ivrShortcutBtn: 'टोल-फ्री IVR "Press 3" डेमो चलाएं',
    packetReadyMsg:
      'अपलोड किए गए दस्तावेज़ों की जानकारी के साथ बीमा PDF डाउनलोड हो गया! मूल आधार व पासबुक के साथ बैंक या CSC केंद्र ले जाएं।',
    disclaimer:
      'Information only. Not insurance advice. Zubaan does not sell insurance. (केवल जानकारी और ड्राफ्ट फॉर्म सहायता के लिए; ज़ुबान बीमा नहीं बेचता।)',
  },
};

export function CoverReadinessTab({
  agreementId,
  workerName,
  workerLang,
  verifiedDays = 0,
  totalEarned = 0,
  bankBalance = 0,
  workPlace = '',
  hasMarkedChecked,
  onMarkCoverChecked,
  onOpenIvrSimulation,
}: CoverReadinessTabProps) {
  const C =
    workerLang === 'ta' ? COPY.ta : workerLang === 'hi' ? COPY.hi : COPY.en;
  const langBucket: 'en' | 'ta' | 'hi' =
    workerLang === 'ta' ? 'ta' : workerLang === 'hi' ? 'hi' : 'en';

  const [age, setAge] = useState<number>(32);
  const [hasBankAccount, setHasBankAccount] = useState<boolean>(true);
  const [estimatedBalance, setEstimatedBalance] = useState<number>(bankBalance);
  const [constants, setConstants] = useState<SchemeConstants>(
    DEFAULT_SCHEME_CONSTANTS
  );
  const [showEditConstants, setShowEditConstants] = useState(false);

  // Scheme mapping & extracted document form state
  const [selectedScheme, setSelectedScheme] = useState<SchemeSelection>('both');
  const [packetPurpose, setPacketPurpose] = useState<PacketPurpose>('claim');
  const [submissionChannel, setSubmissionChannel] =
    useState<DeliveryChannel>('office');

  const [applicantName, setApplicantName] = useState<string>(workerName || 'Worker');
  const [dateOfBirth, setDateOfBirth] = useState<string>('');
  const [idLast4, setIdLast4] = useState<string>('');
  const [addressOrDistrict, setAddressOrDistrict] = useState<string>(workPlace || '');
  const [bankName, setBankName] = useState<string>('');
  const [branchName, setBranchName] = useState<string>('');
  const [ifscCode, setIfscCode] = useState<string>('');
  const [accountLast4, setAccountLast4] = useState<string>('');
  const [nomineeName, setNomineeName] = useState<string>('');
  const [nomineeRelation, setNomineeRelation] = useState<string>('Spouse');
  const [claimReason, setClaimReason] = useState<string>(
    'Worksite accident / disability / life benefit claim'
  );
  const [incidentDate, setIncidentDate] = useState<string>('');

  const [attachedDocs, setAttachedDocs] = useState<
    Record<string, AttachedDocRecord>
  >({});
  const [extractingDocId, setExtractingDocId] = useState<string | null>(null);
  const [extractNotice, setExtractNotice] = useState<string | null>(null);
  const [autoFilledFields, setAutoFilledFields] = useState<Set<string>>(
    () => new Set()
  );
  const [packetGenerated, setPacketGenerated] = useState(false);

  useEffect(() => {
    setApplicantName(workerName || 'Worker');
    setAddressOrDistrict(workPlace || '');
  }, [agreementId, workerName, workPlace]);

  useEffect(() => {
    setEstimatedBalance(bankBalance);
  }, [bankBalance]);

  const pmsbyAgeOk =
    age >= constants.pmsby.minAge && age <= constants.pmsby.maxAge;
  const pmsbyBalanceOk =
    hasBankAccount && estimatedBalance >= constants.pmsby.annualPremium;

  const pmjjbyAgeOk =
    age >= constants.pmjjby.minAge && age <= constants.pmjjby.maxAge;
  const pmjjbyBalanceOk =
    hasBankAccount && estimatedBalance >= constants.pmjjby.annualPremium;

  const belowAnyPremium =
    estimatedBalance < constants.pmsby.annualPremium ||
    estimatedBalance < constants.pmjjby.annualPremium;

  const filteredDocs = REQUIRED_DOCS.filter((d) =>
    d.schemes.includes(selectedScheme)
  );
  const attachedCount = filteredDocs.filter(
    (d) => Boolean(attachedDocs[d.id])
  ).length;

  const applyExtractedFields = (fields: ExtractedDocFields): string[] => {
    const filledKeys: string[] = [];
    if (fields.applicantName) {
      setApplicantName(fields.applicantName);
      filledKeys.push('applicantName');
    }
    if (fields.age && fields.age >= 1 && fields.age <= 110) {
      setAge(fields.age);
      filledKeys.push('age');
    }
    if (fields.dateOfBirth) {
      setDateOfBirth(fields.dateOfBirth);
      filledKeys.push('dateOfBirth');
    }
    if (fields.idLast4) {
      setIdLast4(fields.idLast4);
      filledKeys.push('idLast4');
    }
    if (fields.addressOrDistrict) {
      setAddressOrDistrict(fields.addressOrDistrict);
      filledKeys.push('addressOrDistrict');
    }
    if (fields.bankName) {
      setBankName(fields.bankName);
      setHasBankAccount(true);
      filledKeys.push('bankName');
    }
    if (fields.branchName) {
      setBranchName(fields.branchName);
      filledKeys.push('branchName');
    }
    if (fields.ifscCode) {
      setIfscCode(fields.ifscCode);
      setHasBankAccount(true);
      filledKeys.push('ifscCode');
    }
    if (fields.accountLast4) {
      setAccountLast4(fields.accountLast4);
      setHasBankAccount(true);
      filledKeys.push('accountLast4');
    }
    if (fields.nomineeName) {
      setNomineeName(fields.nomineeName);
      filledKeys.push('nomineeName');
    }
    if (fields.nomineeRelation) {
      setNomineeRelation(fields.nomineeRelation);
      filledKeys.push('nomineeRelation');
    }
    if (filledKeys.length > 0) {
      setAutoFilledFields((prev) => {
        const next = new Set(prev);
        filledKeys.forEach((k) => next.add(k));
        return next;
      });
    }
    return filledKeys;
  };

  const handleAttachDoc = async (docId: string, file: File | undefined) => {
    if (!file) return;
    setExtractingDocId(docId);
    setExtractNotice(null);

    let localHints: ExtractedDocFields = {};
    let textContent = '';
    let base64Data = '';

    try {
      const isTextLike =
        file.type.startsWith('text/') ||
        /\.(txt|json|csv|md)$/i.test(file.name);

      if (isTextLike) {
        textContent = await file.text();
        localHints = parseLocalTextHints(textContent, file.name);
      } else {
        localHints = parseLocalTextHints('', file.name);
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Could not read file.'));
          reader.readAsDataURL(file);
        });
        const commaIdx = dataUrl.indexOf(',');
        base64Data = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '';
      }

      const locallyFilled = applyExtractedFields(localHints);
      let serverFields: ExtractedDocFields = {};
      let serverWarning = '';

      if (base64Data || textContent) {
        try {
          const res = await fetch('/api/extract-scheme-doc', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              docType: docId,
              fileName: file.name,
              mimeType: file.type || (textContent ? 'text/plain' : 'image/jpeg'),
              base64Data: base64Data || undefined,
              textContent: textContent || undefined,
            }),
          });
          const payload = (await res.json().catch(() => ({}))) as {
            extracted?: ExtractedDocFields;
            error?: string;
            errorCode?: string;
          };
          if (res.ok && payload.extracted) {
            serverFields = payload.extracted;
          } else if (payload.errorCode === 'NO_API_KEY') {
            serverWarning =
              'Uploaded file attached. Add a server GEMINI_API_KEY for automatic OCR of photo/PDF scans, or edit/verify fields below before downloading PDF.';
          } else if (payload.error) {
            serverWarning = payload.error;
          }
        } catch {
          serverWarning =
            'Document attached locally. Verify the extracted fields below before downloading PDF.';
        }
      }

      const merged: ExtractedDocFields = { ...localHints };
      for (const [k, v] of Object.entries(serverFields)) {
        if (v !== undefined && v !== null && v !== '') {
          (merged as Record<string, unknown>)[k] = v;
        }
      }
      const allFilled = Array.from(
        new Set([...locallyFilled, ...applyExtractedFields(serverFields)])
      );

      const noteParts: string[] = [];
      if (merged.applicantName) noteParts.push(`Name: ${merged.applicantName}`);
      if (merged.age) noteParts.push(`Age: ${merged.age}`);
      if (merged.idLast4) noteParts.push(`ID ••••${merged.idLast4}`);
      if (merged.bankName) noteParts.push(merged.bankName);
      if (merged.ifscCode) noteParts.push(`IFSC ${merged.ifscCode}`);
      if (merged.accountLast4) noteParts.push(`A/c ••••${merged.accountLast4}`);
      if (merged.nomineeName) noteParts.push(`Nominee: ${merged.nomineeName}`);

      const summaryNote =
        merged.extractedSummary ||
        (noteParts.length > 0
          ? noteParts.join(' · ')
          : allFilled.length > 0
          ? `${allFilled.length} fields auto-filled`
          : 'File attached (verify details below)');

      setAttachedDocs((prev) => ({
        ...prev,
        [docId]: { fileName: file.name, extractedNote: summaryNote },
      }));

      if (noteParts.length > 0) {
        setExtractNotice(`Auto-filled from "${file.name}": ${noteParts.join(' · ')}`);
      } else if (serverWarning) {
        setExtractNotice(serverWarning);
      }
    } finally {
      setExtractingDocId(null);
      onMarkCoverChecked();
    }
  };

  const handleSimulateAllDocs = () => {
    const cleanWorker = workerName || 'Selvam M';
    const demoFields: ExtractedDocFields = {
      applicantName: cleanWorker,
      age: 34,
      dateOfBirth: '14-06-1992',
      idLast4: '7391',
      addressOrDistrict: workPlace || 'Thiruvanmiyur, Chennai, Tamil Nadu',
      bankName: 'Indian Bank',
      branchName: 'Thiruvanmiyur Branch',
      ifscCode: 'IDIB000T024',
      accountLast4: '4821',
      nomineeName: nomineeName || 'Lakshmi',
      nomineeRelation: nomineeRelation || 'Spouse',
    };
    applyExtractedFields(demoFields);

    setAttachedDocs({
      aadhaar_id: {
        fileName: `${cleanWorker.toLowerCase().replace(/\s+/g, '-')}-aadhaar-scan.jpg`,
        extractedNote: `Name: ${cleanWorker} · Age 34 · ID ••••7391`,
      },
      bank_passbook: {
        fileName: 'indian-bank-passbook-front.jpg',
        extractedNote: 'Indian Bank · IFSC IDIB000T024 · A/c ••••4821',
      },
      nominee_id: {
        fileName: `${(nomineeName || 'lakshmi').toLowerCase().replace(/\s+/g, '-')}-nominee-id.jpg`,
        extractedNote: `Nominee: ${nomineeName || 'Lakshmi'} (${nomineeRelation || 'Spouse'})`,
      },
      zubaan_wage_proof: {
        fileName: `${agreementId || 'ZBN-2026'}-sha256-record.pdf`,
        extractedNote: `${verifiedDays} verified days · ₹${totalEarned} earned`,
      },
    });
    setExtractNotice(
      `Demo scan data extracted into form: ${cleanWorker}, Age 34, ID ••••7391, Indian Bank (IDIB000T024 · ••••4821), Nominee ${nomineeName || 'Lakshmi'}.`
    );
    onMarkCoverChecked();
  };

  const handleDownloadSchemePdf = () => {
    const blob = buildSchemeApplicationPdfBlob({
      workerName: applicantName || workerName,
      age,
      dateOfBirth,
      idLast4,
      addressOrDistrict,
      hasBankAccount,
      bankName,
      branchName,
      ifscCode,
      accountLast4,
      estimatedBalance,
      selectedScheme,
      packetPurpose,
      claimReason,
      incidentDate,
      nomineeName,
      nomineeRelation,
      submissionChannel,
      verifiedDays,
      totalEarned,
      workPlace,
      documents: filteredDocs.map((d) => ({
        label: d.title.en,
        attachedFileName: attachedDocs[d.id]?.fileName || null,
        extractedNote: attachedDocs[d.id]?.extractedNote || null,
      })),
      agreementId,
    });
    const safeName = (applicantName || workerName || 'worker')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    triggerPdfDownload(
      blob,
      `Zubaan-${selectedScheme.toUpperCase()}-${packetPurpose === 'claim' ? 'Claim' : 'Application'}-${safeName}.pdf`
    );
    setPacketGenerated(true);
    onMarkCoverChecked();
  };

  const spokenSummary =
    workerLang === 'ta'
      ? `${workerName} காப்பீடு வழிகாட்டி. PMSBY ஆண்டு ₹${constants.pmsby.annualPremium} விபத்து காப்பீடு, PMJJBY ஆண்டு ₹${constants.pmjjby.annualPremium} ஆயுள் காப்பீடு. ஆதார், வங்கி பாஸ்புக் மற்றும் வாரிசு பெயர் இணைத்து வங்கி அல்லது அரசு அலுவலக வரைவு PDF பெறலாம்.`
      : workerLang === 'hi'
      ? `${workerName} पीएम बीमा गाइड। PMSBY ${constants.pmsby.annualPremium} रुपये दुर्घटना बीमा और PMJJBY ${constants.pmjjby.annualPremium} रुपये जीवन बीमा। आधार, पासबुक और नॉमिनी जोड़कर ड्राफ्ट आवेदन PDF बनाएं।`
      : `PM insurance mapping for ${workerName}, age ${age}. PMSBY is ${constants.pmsby.annualPremium} rupees per year accident cover for ages ${constants.pmsby.minAge} to ${constants.pmsby.maxAge}. PMJJBY is ${constants.pmjjby.annualPremium} rupees per year life cover for ages ${constants.pmjjby.minAge} to ${constants.pmjjby.maxAge}. Attach Aadhaar, Bank Passbook, and Nominee details to export a draft application PDF.`;

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-stone-200 bg-white p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-2xl space-y-1">
            <h2 className="text-xl font-extrabold text-stone-900">
              {C.heading}
            </h2>
            <p className="text-xs sm:text-sm text-stone-600">{C.subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onOpenIvrSimulation && (
              <button
                type="button"
                onClick={onOpenIvrSimulation}
                className="min-h-[44px] px-3.5 rounded-xl border border-amber-400 bg-amber-50 hover:bg-amber-100 text-amber-950 text-xs font-extrabold flex items-center gap-1.5"
              >
                <Phone className="w-4 h-4" />
                <span>{C.ivrShortcutBtn}</span>
              </button>
            )}
            <SpeakButton
              text={spokenSummary}
              lang={workerLang}
              variant="primary"
              ariaLabel="Read cover readiness information aloud"
            />
          </div>
        </div>

        {/* Worker Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="cover-age"
              className="block text-xs font-bold text-stone-700 mb-1"
            >
              {C.ageLabel}
            </label>
            <input
              id="cover-age"
              type="number"
              min={1}
              max={100}
              value={age}
              onChange={(e) => {
                setAge(Number(e.target.value) || 0);
                onMarkCoverChecked();
              }}
              className="w-full min-h-[48px] rounded-xl border border-stone-300 px-3.5 text-base font-extrabold text-stone-900 tabular-nums"
            />
          </div>

          <div>
            <div className="text-xs font-bold text-stone-700 mb-1">
              {C.hasBankLabel}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setHasBankAccount(true);
                  onMarkCoverChecked();
                }}
                className={`min-h-[48px] px-2 rounded-xl border text-xs font-extrabold transition-colors ${
                  hasBankAccount
                    ? 'border-emerald-700 bg-emerald-700 text-white'
                    : 'border-stone-200 bg-[#FAF8F4] text-stone-800'
                }`}
              >
                {C.yesBank}
              </button>
              <button
                type="button"
                onClick={() => {
                  setHasBankAccount(false);
                  onMarkCoverChecked();
                }}
                className={`min-h-[48px] px-2 rounded-xl border text-xs font-extrabold transition-colors ${
                  !hasBankAccount
                    ? 'border-red-700 bg-red-700 text-white'
                    : 'border-stone-200 bg-[#FAF8F4] text-stone-800'
                }`}
              >
                {C.noBank}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="cover-balance"
              className="block text-xs font-bold text-stone-700 mb-1"
            >
              {C.balanceLabel}
            </label>
            <input
              id="cover-balance"
              type="number"
              min={0}
              value={estimatedBalance}
              onChange={(e) => {
                setEstimatedBalance(Math.max(0, Number(e.target.value) || 0));
                onMarkCoverChecked();
              }}
              className="w-full min-h-[48px] rounded-xl border border-stone-300 px-3.5 text-base font-extrabold text-stone-900 tabular-nums"
            />
          </div>
        </div>

        {/* Auto-Debit & Balance / Account Warnings */}
        <div className="space-y-2">
          <div className="rounded-2xl border border-stone-200 bg-[#FAF8F4] px-4 py-3 text-xs font-semibold text-stone-800 flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <div>{C.autoDebitWarn}</div>
              <div className="text-stone-600 mt-0.5">{C.cycleNote}</div>
            </div>
          </div>

          {!hasBankAccount && (
            <div className="rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-extrabold text-red-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{C.noAccountWarn}</span>
            </div>
          )}

          {hasBankAccount && belowAnyPremium && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-extrabold text-amber-950 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700" />
              <span>
                {C.lowBalanceWarn} (Estimated: {formatRupees(estimatedBalance)})
              </span>
            </div>
          )}
        </div>

        {/* PMSBY & PMJJBY Scheme Mapping Readout Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* PMSBY */}
          <div className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-4 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-sm font-extrabold text-stone-900">
                  {constants.pmsby.name}
                </div>
                <div className="text-xs text-stone-600">
                  {constants.pmsby.description} · Up to ₹2,00,000 cover
                </div>
              </div>
              {pmsbyAgeOk && pmsbyBalanceOk && (
                <AnimatedCheckmark size={16} tone="emerald" />
              )}
            </div>

            <div className="text-xs space-y-1 text-stone-800 tabular-nums">
              <div>
                Annual premium:{' '}
                <strong>Rs {constants.pmsby.annualPremium} a year</strong>
              </div>
              <div>
                Eligible age range:{' '}
                <strong>
                  {constants.pmsby.minAge} to {constants.pmsby.maxAge} years
                </strong>{' '}
                ({pmsbyAgeOk ? 'Age matches' : 'Outside age band'})
              </div>
              <div>
                Required docs:{' '}
                <strong>Aadhaar/ID, Bank Passbook, Nominee Name</strong>
              </div>
              <div>
                Balance readiness:{' '}
                <strong
                  className={
                    pmsbyBalanceOk ? 'text-emerald-800' : 'text-red-700'
                  }
                >
                  {pmsbyBalanceOk
                    ? 'Account & balance ready for auto-debit'
                    : !hasBankAccount
                    ? 'Needs bank account'
                    : `Needs at least ₹${constants.pmsby.annualPremium}`}
                </strong>
              </div>
            </div>
            <div className="text-[11px] font-semibold text-stone-500">
              {constants.checkedLabel}
            </div>
          </div>

          {/* PMJJBY */}
          <div className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-4 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-sm font-extrabold text-stone-900">
                  {constants.pmjjby.name}
                </div>
                <div className="text-xs text-stone-600">
                  {constants.pmjjby.description} · ₹2,00,000 life cover
                </div>
              </div>
              {pmjjbyAgeOk && pmjjbyBalanceOk && (
                <AnimatedCheckmark size={16} tone="emerald" />
              )}
            </div>

            <div className="text-xs space-y-1 text-stone-800 tabular-nums">
              <div>
                Annual premium:{' '}
                <strong>Rs {constants.pmjjby.annualPremium} a year</strong>
              </div>
              <div>
                Eligible age range:{' '}
                <strong>
                  {constants.pmjjby.minAge} to {constants.pmjjby.maxAge} years
                </strong>{' '}
                ({pmjjbyAgeOk ? 'Age matches' : 'Outside age band'})
              </div>
              <div>
                Required docs:{' '}
                <strong>Aadhaar/ID, Bank Passbook, Nominee, Age/Work Proof</strong>
              </div>
              <div>
                Balance readiness:{' '}
                <strong
                  className={
                    pmjjbyBalanceOk ? 'text-emerald-800' : 'text-red-700'
                  }
                >
                  {pmjjbyBalanceOk
                    ? 'Account & balance ready for auto-debit'
                    : !hasBankAccount
                    ? 'Needs bank account'
                    : `Needs at least ₹${constants.pmjjby.annualPremium}`}
                </strong>
              </div>
            </div>
            <div className="text-[11px] font-semibold text-stone-500">
              {constants.checkedLabel}
            </div>
          </div>
        </div>

        {/* Guided Application Walkthrough & Document Scan -> Draft PDF */}
        <div className="border-t border-stone-200 pt-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold text-stone-900">
                {C.walkthroughHeading}
              </h3>
              <p className="text-xs text-stone-600 mt-0.5">
                {C.walkthroughSub}
              </p>
            </div>
            <button
              type="button"
              onClick={handleSimulateAllDocs}
              className="min-h-[40px] px-3.5 rounded-xl border border-amber-400 bg-amber-50 hover:bg-amber-100 text-amber-950 text-xs font-extrabold flex items-center gap-1.5 shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{C.simulateDocsBtn}</span>
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-bold text-stone-700">
              {C.purposeLabel}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPacketPurpose('claim')}
                className={`min-h-[44px] px-3 rounded-xl border text-xs font-extrabold transition-colors ${
                  packetPurpose === 'claim'
                    ? 'border-amber-700 bg-amber-600 text-white'
                    : 'border-stone-200 bg-[#FAF8F4] text-stone-800 hover:border-stone-400'
                }`}
              >
                {C.purposeClaim}
              </button>
              <button
                type="button"
                onClick={() => setPacketPurpose('enrolment')}
                className={`min-h-[44px] px-3 rounded-xl border text-xs font-extrabold transition-colors ${
                  packetPurpose === 'enrolment'
                    ? 'border-stone-900 bg-stone-900 text-white'
                    : 'border-stone-200 bg-[#FAF8F4] text-stone-800 hover:border-stone-400'
                }`}
              >
                {C.purposeEnrol}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Step 1: Scheme Selection */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-stone-700">
                {C.schemeSelectLabel}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'pmsby', label: 'PMSBY (₹20/yr)' },
                    { id: 'pmjjby', label: 'PMJJBY (₹436/yr)' },
                    { id: 'both', label: 'Both Schemes' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSelectedScheme(opt.id)}
                    className={`min-h-[44px] px-2.5 rounded-xl border text-xs font-extrabold transition-colors ${
                      selectedScheme === opt.id
                        ? 'border-stone-900 bg-stone-900 text-white'
                        : 'border-stone-200 bg-[#FAF8F4] text-stone-800 hover:border-stone-400'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Step 2: Submission / Delivery Channel */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-stone-700">
                {C.channelLabel}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSubmissionChannel('office')}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-left text-xs font-bold transition-colors ${
                    submissionChannel === 'office'
                      ? 'border-emerald-700 bg-emerald-50 text-emerald-950'
                      : 'border-stone-200 bg-[#FAF8F4] text-stone-800'
                  }`}
                >
                  {C.channelOffice}
                </button>
                <button
                  type="button"
                  onClick={() => setSubmissionChannel('phone')}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-left text-xs font-bold transition-colors ${
                    submissionChannel === 'phone'
                      ? 'border-emerald-700 bg-emerald-50 text-emerald-950'
                      : 'border-stone-200 bg-[#FAF8F4] text-stone-800'
                  }`}
                >
                  {C.channelPhone}
                </button>
              </div>
            </div>
          </div>

          {/* Step 3: Upload Documents First or Review Extracted Info */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-stone-700">
                {C.docsLabel}
              </span>
              <span className="text-xs font-extrabold tabular-nums text-emerald-800">
                {attachedCount} / {filteredDocs.length} uploaded
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredDocs.map((doc) => {
                const record = attachedDocs[doc.id];
                const isReading = extractingDocId === doc.id;
                return (
                  <div
                    key={doc.id}
                    className={`rounded-2xl border p-3.5 flex items-center justify-between gap-3 transition-colors ${
                      record
                        ? 'border-emerald-300 bg-emerald-50/50'
                        : 'border-stone-200 bg-[#FAF8F4]'
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-stone-900">
                        {isReading ? (
                          <Loader2 className="w-4 h-4 text-amber-700 animate-spin shrink-0" />
                        ) : record ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                        ) : (
                          <FileText className="w-4 h-4 text-stone-500 shrink-0" />
                        )}
                        <span className="truncate">{doc.title[langBucket]}</span>
                      </div>
                      <div className="text-[11px] text-stone-700 line-clamp-2">
                        {isReading
                          ? 'Reading info from uploaded document...'
                          : record
                          ? `${record.fileName} · ${record.extractedNote}`
                          : doc.hint[langBucket]}
                      </div>
                    </div>

                    <label className="min-h-[40px] px-3 rounded-xl border border-stone-300 bg-white hover:border-amber-600 text-xs font-extrabold text-stone-900 flex items-center gap-1.5 cursor-pointer shrink-0">
                      <FileUp className="w-3.5 h-3.5 text-amber-800" />
                      <span>{record ? 'Replace' : 'Scan'}</span>
                      <input
                        type="file"
                        accept="image/*,.pdf,.txt,.json,.csv"
                        onChange={(e) => {
                          void handleAttachDoc(doc.id, e.target.files?.[0]);
                        }}
                        className="sr-only"
                      />
                    </label>
                  </div>
                );
              })}
            </div>

            {extractNotice && (
              <div className="rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-950">
                {extractNotice}
              </div>
            )}
          </div>

          {/* Extracted / Auto-Filled Fields Placed Straight into the PDF */}
          <div className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-extrabold text-stone-900">
                {C.nomineeLabel}
              </div>
              {autoFilledFields.size > 0 && (
                <span className="text-[11px] font-extrabold text-emerald-800">
                  {autoFilledFields.size} fields auto-filled from uploads
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  Applicant Name {autoFilledFields.has('applicantName') ? '✓' : ''}
                </label>
                <input
                  type="text"
                  value={applicantName}
                  onChange={(e) => setApplicantName(e.target.value)}
                  placeholder="Full Name"
                  className="w-full min-h-[42px] rounded-xl border border-stone-300 bg-white px-3 font-bold text-stone-900"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  DOB / Year {autoFilledFields.has('dateOfBirth') ? '✓' : ''}
                </label>
                <input
                  type="text"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  placeholder="DD-MM-YYYY"
                  className="w-full min-h-[42px] rounded-xl border border-stone-300 bg-white px-3 font-bold text-stone-900 tabular-nums"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  ID Last 4 Digits {autoFilledFields.has('idLast4') ? '✓' : ''}
                </label>
                <input
                  type="text"
                  maxLength={4}
                  value={idLast4}
                  onChange={(e) => setIdLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="e.g. 7391"
                  className="w-full min-h-[42px] rounded-xl border border-stone-300 bg-white px-3 font-bold text-stone-900 tabular-nums"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  District / Address {autoFilledFields.has('addressOrDistrict') ? '✓' : ''}
                </label>
                <input
                  type="text"
                  value={addressOrDistrict}
                  onChange={(e) => setAddressOrDistrict(e.target.value)}
                  placeholder="District / Place"
                  className="w-full min-h-[42px] rounded-xl border border-stone-300 bg-white px-3 font-bold text-stone-900"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  Bank Name {autoFilledFields.has('bankName') ? '✓' : ''}
                </label>
                <input
                  type="text"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="e.g. Indian Bank"
                  className="w-full min-h-[42px] rounded-xl border border-stone-300 bg-white px-3 font-bold text-stone-900"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  IFSC Code {autoFilledFields.has('ifscCode') ? '✓' : ''}
                </label>
                <input
                  type="text"
                  value={ifscCode}
                  onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                  placeholder="e.g. IDIB000T024"
                  className="w-full min-h-[42px] rounded-xl border border-stone-300 bg-white px-3 font-bold text-stone-900 font-mono-tabular"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  Bank Branch {autoFilledFields.has('branchName') ? '✓' : ''}
                </label>
                <input
                  type="text"
                  value={branchName}
                  onChange={(e) => setBranchName(e.target.value)}
                  placeholder="Branch Name"
                  className="w-full min-h-[42px] rounded-xl border border-stone-300 bg-white px-3 font-bold text-stone-900"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  A/c Last 4 Digits {autoFilledFields.has('accountLast4') ? '✓' : ''}
                </label>
                <input
                  type="text"
                  maxLength={4}
                  value={accountLast4}
                  onChange={(e) => setAccountLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="e.g. 4821"
                  className="w-full min-h-[42px] rounded-xl border border-stone-300 bg-white px-3 font-bold text-stone-900 tabular-nums"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-bold text-stone-700 mb-1">
                  Nominee Name {autoFilledFields.has('nomineeName') ? '✓' : ''}
                </label>
                <input
                  type="text"
                  aria-label="Nominee Name"
                  value={nomineeName}
                  onChange={(e) => setNomineeName(e.target.value)}
                  placeholder="Nominee Full Name"
                  className="w-full min-h-[42px] rounded-xl border border-stone-300 bg-white px-3 font-bold text-stone-900"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-bold text-stone-700 mb-1">
                  Nominee Relationship {autoFilledFields.has('nomineeRelation') ? '✓' : ''}
                </label>
                <input
                  type="text"
                  aria-label="Nominee Relationship"
                  value={nomineeRelation}
                  onChange={(e) => setNomineeRelation(e.target.value)}
                  placeholder="Relationship (e.g. Spouse, Mother)"
                  className="w-full min-h-[42px] rounded-xl border border-stone-300 bg-white px-3 font-bold text-stone-900"
                />
              </div>

              {packetPurpose === 'claim' && (
                <>
                  <div className="sm:col-span-2 lg:col-span-3">
                    <label className="block font-bold text-stone-700 mb-1">
                      Claim Reason (Injury / Disability / Death Benefit)
                    </label>
                    <input
                      type="text"
                      value={claimReason}
                      onChange={(e) => setClaimReason(e.target.value)}
                      placeholder="Describe claim type"
                      className="w-full min-h-[42px] rounded-xl border border-stone-300 bg-white px-3 font-bold text-stone-900"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-stone-700 mb-1">
                      Incident Date
                    </label>
                    <input
                      type="text"
                      value={incidentDate}
                      onChange={(e) => setIncidentDate(e.target.value)}
                      placeholder="DD-MM-YYYY"
                      className="w-full min-h-[42px] rounded-xl border border-stone-300 bg-white px-3 font-bold text-stone-900 tabular-nums"
                    />
                  </div>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleDownloadSchemePdf}
            className="w-full min-h-[54px] rounded-2xl bg-stone-900 hover:bg-stone-800 text-white font-extrabold text-sm flex items-center justify-center gap-2.5 transition-colors px-4"
          >
            <Download className="w-5 h-5" />
            <span>{C.generatePdfBtn}</span>
          </button>

          {packetGenerated && (
            <div className="rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 flex items-center justify-between gap-3 text-xs font-bold text-emerald-950">
              <div className="flex items-center gap-2">
                <AnimatedCheckmark size={16} tone="emerald" />
                <span>{C.packetReadyMsg}</span>
              </div>
              <SpeakButton
                text={C.packetReadyMsg}
                lang={workerLang}
                ariaLabel="Read packet download confirmation aloud"
              />
            </div>
          )}
        </div>

        {/* Editable Constants Panel */}
        <div className="border-t border-stone-200 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowEditConstants((v) => !v)}
              className="min-h-[40px] px-3 rounded-xl border border-stone-200 bg-white text-xs font-bold text-stone-700 flex items-center gap-1.5"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Edit scheme constants ({constants.checkedLabel})</span>
            </button>

            <button
              type="button"
              onClick={onMarkCoverChecked}
              className={`min-h-[40px] px-4 rounded-xl text-xs font-extrabold flex items-center gap-1.5 ${
                hasMarkedChecked
                  ? 'bg-emerald-700 text-white'
                  : 'bg-stone-900 text-white hover:bg-stone-800'
              }`}
            >
              {hasMarkedChecked && <AnimatedCheckmark size={14} tone="white" />}
              <span>
                {hasMarkedChecked
                  ? 'Readiness Checked for Room'
                  : 'Save Readiness Check'}
              </span>
            </button>
          </div>

          {showEditConstants && (
            <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-3 rounded-2xl border border-stone-200 bg-[#FAF8F4] p-4 text-xs">
              <div>
                <label className="block font-bold text-stone-600 mb-1">
                  PMSBY Premium (₹)
                </label>
                <input
                  type="number"
                  value={constants.pmsby.annualPremium}
                  onChange={(e) =>
                    setConstants((c) => ({
                      ...c,
                      pmsby: {
                        ...c.pmsby,
                        annualPremium: Number(e.target.value) || 0,
                      },
                    }))
                  }
                  className="w-full min-h-[40px] rounded-lg border border-stone-300 bg-white px-2.5 font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block font-bold text-stone-600 mb-1">
                  PMSBY Age Max
                </label>
                <input
                  type="number"
                  value={constants.pmsby.maxAge}
                  onChange={(e) =>
                    setConstants((c) => ({
                      ...c,
                      pmsby: {
                        ...c.pmsby,
                        maxAge: Number(e.target.value) || 70,
                      },
                    }))
                  }
                  className="w-full min-h-[40px] rounded-lg border border-stone-300 bg-white px-2.5 font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block font-bold text-stone-600 mb-1">
                  PMJJBY Premium (₹)
                </label>
                <input
                  type="number"
                  value={constants.pmjjby.annualPremium}
                  onChange={(e) =>
                    setConstants((c) => ({
                      ...c,
                      pmjjby: {
                        ...c.pmjjby,
                        annualPremium: Number(e.target.value) || 0,
                      },
                    }))
                  }
                  className="w-full min-h-[40px] rounded-lg border border-stone-300 bg-white px-2.5 font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block font-bold text-stone-600 mb-1">
                  PMJJBY Age Max
                </label>
                <input
                  type="number"
                  value={constants.pmjjby.maxAge}
                  onChange={(e) =>
                    setConstants((c) => ({
                      ...c,
                      pmjjby: {
                        ...c.pmjjby,
                        maxAge: Number(e.target.value) || 50,
                      },
                    }))
                  }
                  className="w-full min-h-[40px] rounded-lg border border-stone-300 bg-white px-2.5 font-bold tabular-nums"
                />
              </div>
              <div className="col-span-2">
                <label className="block font-bold text-stone-600 mb-1">
                  Reference Label
                </label>
                <input
                  type="text"
                  value={constants.checkedLabel}
                  onChange={(e) =>
                    setConstants((c) => ({ ...c, checkedLabel: e.target.value }))
                  }
                  className="w-full min-h-[40px] rounded-lg border border-stone-300 bg-white px-2.5 font-bold"
                />
              </div>
            </div>
          )}
        </div>

        <p className="rounded-2xl border border-stone-200 bg-[#FAF8F4] px-4 py-3 text-xs font-extrabold text-stone-800">
          {C.disclaimer}
        </p>
      </section>
    </div>
  );
}
