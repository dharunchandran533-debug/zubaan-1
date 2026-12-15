export type LanguageCode = 'hi' | 'ta' | 'te' | 'bn' | 'en';

export type StepId =
  | 'language'
  | 'deal'
  | 'terms'
  | 'readback'
  | 'verify'
  | 'seal'
  | 'checkin'
  | 'dispute'
  | 'finance'
  | 'helper'
  | 'keypad'
  | 'lab'
  | 'impact'
  | 'statement';

export type PartyRole = 'worker' | 'employer';

export interface LanguageOption {
  code: LanguageCode;
  name: string;
  nativeName: string;
  bcp47: string;
  greeting: string;
  haanWord: string;
  nahiWord: string;
  haanNativeWord: string;
  nahiNativeWord: string;
  haanAliases: string[];
  nahiAliases: string[];
}

export interface AgreementTerms {
  workType: string;
  place: string;
  dailyRate: number | null;
  days: number | null;
  advance: number | null;
  payday: string;
  timings?: string;
  totalExpectedPay: number | null;
}

export interface TranscriptEntry {
  id: string;
  speaker: PartyRole;
  speakerName: string;
  language: LanguageCode;
  text: string;
  timestamp: string;
}

export interface ReadBackState {
  workerConfirmed: boolean | null; // true = Haan, false = Nahi, null = pending
  employerConfirmed: boolean | null;
  voidReason: string | null;
}

export interface VerificationState {
  code: string;
  workerCodeMatched: boolean;
  employerCodeMatched: boolean;
  differentVoiceDemo: boolean;
  voiceMismatchBlocked: boolean;
}

export type AssuranceLevel = 'Basic' | 'Verified' | 'Strong';

export interface DocumentCheck {
  fileName: string | null;
  previewUrl: string | null;
  documentName: string;
  spokenName: string;
  matched: boolean;
}

export interface CheckInEntry {
  id: string;
  type: 'work' | 'payment';
  dateLabel: string;
  prompt: string;
  confirmed: boolean;
  amount?: number;
}

export interface SealedEvidence {
  agreementId: string;
  timestamp: string;
  sha256Hash: string;
  assurance: AssuranceLevel;
  documentCheck: DocumentCheck | null;
}

export type LedgerEntryCategory =
  | 'wage_earned'
  | 'cash_payment'
  | 'upi_payment'
  | 'advance'
  | 'deduction';

export type LedgerPaymentMode = 'wage' | 'cash' | 'upi' | 'advance' | 'deduction';

export interface LedgerEntry {
  id: string;
  agreementId: string;
  monthKey: string; // YYYY-MM
  dateLabel: string;
  createdAt: string;
  category: LedgerEntryCategory;
  paymentMode: LedgerPaymentMode;
  amount: number;
  daysWorked?: number;
  dailyRate?: number;
  txReference: string;
  note: string;
  enteredBy: PartyRole;
  workerConfirmed: boolean;
  workerConfirmedAt?: string;
  employerConfirmed: boolean;
  employerConfirmedAt?: string;
  disputed?: boolean;
  disputeNote?: string;
  workerReportedAmount?: number;
  prevHash: string;
  entryHash: string;
}

export interface FinancialSummary {
  totalAgreed: number;
  confirmedDaysWorked: number;
  loggedDaysWorked: number;
  usingAgreedDaysFallback: boolean;
  dailyRate: number;
  totalEarned: number;
  advancePaid: number;
  cashPaid: number;
  upiPaid: number;
  deductions: number;
  totalSettled: number;
  pendingCashConfirmation: number;
  pendingUpiConfirmation: number;
  pendingTotalConfirmation: number;
  remainingBalance: number;
}

export interface DiscrepancyItem {
  id: string;
  severity: 'alert' | 'warning' | 'info';
  title: string;
  explanation: string;
  expectedAmount: number;
  recordedAmount: number;
  differenceAmount: number;
  notifyParties: boolean;
  entryId?: string;
}

export interface MonthlyTrendPoint {
  monthKey: string;
  label: string;
  earned: number;
  cash: number;
  upi: number;
  advance: number;
  outstanding: number;
  daysWorked: number;
}

export interface ConsentShareRecord {
  id: string;
  agreementId: string;
  recipientLabel: string;
  purpose: string;
  consentedBy: string;
  consentedAt: string;
  revoked: boolean;
  maskedShareCode: string;
}

export interface HistoricalWorkerRecord {
  agreementId: string;
  monthKey: string;
  monthLabel: string;
  workerName: string;
  employerName: string;
  workType: string;
  place: string;
  dailyRate: number;
  daysAgreed: number;
  daysWorked: number;
  advance: number;
  cashPaid: number;
  upiPaid: number;
  deductions: number;
  assurance: AssuranceLevel;
  verifiedStatus: 'Sealed' | 'Confirmed';
  sha256Hash: string;
}

export interface SampleScenario {
  id: string;
  title: string;
  subtitle: string;
  dealCode: string;
  workerName: string;
  employerName: string;
  workerLang: LanguageCode;
  employerLang: LanguageCode;
  sampleDealHindi: string;
  sampleDealNote: string;
  defaultTerms: AgreementTerms;
  initialCheckIns: CheckInEntry[];
  initialLedger: Omit<LedgerEntry, 'prevHash' | 'entryHash'>[];
}

export type RoomEventType =
  | 'agreement_created'
  | 'confirmed_by_both'
  | 'drift_caught'
  | 'dispute_opened'
  | 'dispute_resolved_by_replay'
  | 'dispute_escalated'
  | 'statement_generated'
  | 'certificate_generated'
  | 'lender_link_created';

export interface RoomEvent {
  type: RoomEventType;
  timestamp: string;
  agreementId: string;
}

export type PaydayMode = 'cash' | 'upi' | 'bank';

export interface PaydayPaymentRecord {
  id: string;
  agreementId: string;
  ledgerEntryId?: string;
  amountDue: number;
  amountPaid: number;
  mode: PaydayMode;
  referenceNumber: string;
  referenceLabel: 'recorded, not verified';
  workerConfirmed: boolean;
  workerConfirmedAt?: string;
  employerConfirmed: boolean;
  employerConfirmedAt?: string;
  difference: number;
  createdAt: string;
  note?: string;
}

export interface SchemeConstants {
  checkedLabel: string;
  enrolmentCycle: string;
  pmsby: {
    name: string;
    annualPremium: number;
    minAge: number;
    maxAge: number;
    description: string;
  };
  pmjjby: {
    name: string;
    annualPremium: number;
    minAge: number;
    maxAge: number;
    description: string;
  };
}

export interface LenderReadOnlyStatement {
  agreementId: string;
  workerName: string;
  employerName: string;
  workType: string;
  place: string;
  periodLabel: string;
  confirmedDays: number;
  dailyRate: number;
  totalEarned: number;
  totalPaid: number;
  remainingBalance: number;
  verifiedStatus: string;
  sha256Short: string;
  purpose: string;
  recipientLabel: string;
  notice: string;
}

export interface LenderShareLinkRecord {
  token: string;
  roomId: string;
  agreementId: string;
  createdAt: string;
  expiresAt: string;
  revoked: boolean;
  viewCount: number;
  statement: LenderReadOnlyStatement;
}

export type DriftErrorKind =
  | 'none'
  | 'unit_per_day_to_month'
  | 'rate_number'
  | 'wrong_payday'
  | 'wrong_advance'
  | 'wrong_days';

export interface DriftLabCase {
  id: string;
  sourceLang: 'ta' | 'hi' | 'en';
  targetLang: 'en' | 'ta' | 'hi';
  sourceText: string;
  handTranslation: string;
  plantedError: DriftErrorKind;
  plantedDescription: string;
}

export interface DriftCheckFinding {
  field: string;
  sourceValue: string;
  translatedValue: string;
  reason: string;
}

export interface DriftLabResult {
  caseItem: DriftLabCase;
  caught: boolean;
  findings: DriftCheckFinding[];
  outcome: 'caught' | 'missed' | 'clean_pass' | 'false_alarm';
}

export interface ImpactAssumptions {
  telephonyRsPerMinute: number;
  aiCostRsPerCall: number;
  aiCallsPerAgreement: number;
  minutesPerAgreement: number;
  agreementsPerWorkerPerMonth: number;
  checkInMinutesPerWorkerPerMonth: number;
  contractorPricePerWorkerPerMonth: number;
}

