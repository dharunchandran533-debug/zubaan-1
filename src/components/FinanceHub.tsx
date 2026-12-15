import {
  AlertTriangle,
  Award,
  BarChart3,
  BookOpenCheck,
  FileSpreadsheet,
  GitBranch,
  Landmark,
  Link2,
  Phone,
  ShieldCheck,
  ShieldPlus,
  Sparkles,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { UI_COPY } from '../data/i18n';
import {
  AgreementTerms,
  CheckInEntry,
  ConsentShareRecord,
  LanguageCode,
  LedgerEntry,
  LedgerEntryCategory,
  LenderShareLinkRecord,
  PartyRole,
  PaydayMode,
  PaydayPaymentRecord,
  RoomEvent,
  SealedEvidence,
} from '../types';
import { checkDealDrift } from '../utils/backTranslation';
import { StoredAgreementRecord } from '../utils/db';
import {
  buildMonthlyTrends,
  computeFinancialSummary,
  countVerifiedAgreements,
  detectFinancialDiscrepancies,
  savedAgreementsToHistoryRecords,
} from '../utils/finance';
import {
  buildProofOfEarningsPdfBlob,
  triggerPdfDownload,
} from '../utils/pdfExport';
import { SpeakButton } from './SpeakButton';
import { CoverReadinessTab } from './finance/CoverReadinessTab';
import { DiscrepancyTab } from './finance/DiscrepancyTab';
import { EcosystemTab } from './finance/EcosystemTab';
import { FinancialDashboardTab } from './finance/FinancialDashboardTab';
import { FinancialHistoryTab } from './finance/FinancialHistoryTab';
import { PaydayTab } from './finance/PaydayTab';
import { ShareLenderTab } from './finance/ShareLenderTab';
import { WageLedgerTab } from './finance/WageLedgerTab';
import { WorkDaysCertificateTab } from './finance/WorkDaysCertificateTab';
import { useMemo } from 'react';

export type FinanceTabId =
  | 'dashboard'
  | 'ledger'
  | 'payday'
  | 'certificate'
  | 'cover'
  | 'lender'
  | 'ecosystem'
  | 'discrepancy'
  | 'history';

interface FinanceHubProps {
  roomId: string;
  roomEvents: RoomEvent[];
  activeTab: FinanceTabId;
  onChangeActiveTab: (tab: FinanceTabId) => void;
  agreementId: string;
  workerName: string;
  employerName: string;
  workerLang: LanguageCode;
  terms: AgreementTerms;
  checkIns: CheckInEntry[];
  ledger: LedgerEntry[];
  sealed: SealedEvidence | null;
  isConfirmed: boolean;
  savedAgreements: StoredAgreementRecord[];
  consentLogs: ConsentShareRecord[];
  paydayRecords: PaydayPaymentRecord[];
  startingBankBalance: number;
  onChangeStartingBankBalance: (bal: number) => void;
  contractorClaimedRate: number | null;
  onChangeContractorClaimedRate: (rate: number | null) => void;
  requiredCertDays: string;
  onChangeRequiredCertDays: (val: string) => void;
  coverChecked: boolean;
  onMarkCoverChecked: () => void;
  lenderLinks: LenderShareLinkRecord[];
  onLenderLinkCreated: (link: LenderShareLinkRecord) => void;
  onRefreshLenderLinks: () => Promise<void>;
  onOpenStatementToken: (token: string) => void;
  paydayDemoActive: boolean;
  onLoadExtendedPaydayDemo: () => void;
  onRunPaydayDemoWalkthrough: () => void;
  onAddLedgerEntry: (params: {
    category: LedgerEntryCategory;
    amount: number;
    daysWorked?: number;
    dailyRate?: number;
    txReference: string;
    note: string;
    enteredBy: PartyRole;
  }) => void;
  onConfirmLedgerEntry: (entryId: string, role: PartyRole) => void;
  onDisputeLedgerEntry: (
    entryId: string,
    reportedAmount: number,
    reason: string
  ) => void;
  onSimulateConflict: () => void;
  onResolveDisputedEntry: (entryId: string, useAmount: number) => void;
  onRecordPaydayPayment: (params: {
    amountDue: number;
    amountPaid: number;
    mode: PaydayMode;
    referenceNumber: string;
  }) => void;
  onConfirmPaydayRecord: (recordId: string, role: PartyRole) => void;
  onGrantConsent: (record: ConsentShareRecord) => void;
  onRevokeConsent: (id: string) => void;
  onLoadConstructionDemo: () => void;
  onOpenIvrSimulation: () => void;
  onOpenHelperDesk: () => void;
  onJumpToDeal: () => void;
  onStatementGenerated: () => void;
  onCertificateGenerated: () => void;
}

const EXTRA_TAB_LABELS: Record<
  'en' | 'ta' | 'hi',
  {
    payday: string;
    certificate: string;
    cover: string;
    lender: string;
    ecosystem: string;
  }
> = {
  en: {
    payday: 'Payday & Bank',
    certificate: 'Certificate',
    cover: 'Insurance Cover',
    lender: 'Share Lender',
    ecosystem: '7-Step Path',
  },
  ta: {
    payday: 'சம்பள நாள்',
    certificate: 'சான்றிதழ்',
    cover: 'காப்பீடு',
    lender: 'கடன் பகிர்வு',
    ecosystem: '7-படி பயணம்',
  },
  hi: {
    payday: 'पे-डे और बैंक',
    certificate: 'प्रमाणपत्र',
    cover: 'बीमा क्लेम',
    lender: 'ऋणदाता लिंक',
    ecosystem: '7-कदम यात्रा',
  },
};

export function FinanceHub({
  roomId,
  roomEvents,
  activeTab,
  onChangeActiveTab,
  agreementId,
  workerName,
  employerName,
  workerLang,
  terms,
  checkIns,
  ledger,
  sealed,
  isConfirmed,
  savedAgreements,
  consentLogs,
  paydayRecords,
  startingBankBalance,
  onChangeStartingBankBalance,
  contractorClaimedRate,
  onChangeContractorClaimedRate,
  requiredCertDays,
  onChangeRequiredCertDays,
  coverChecked,
  onMarkCoverChecked,
  lenderLinks,
  onLenderLinkCreated,
  onRefreshLenderLinks,
  onOpenStatementToken,
  paydayDemoActive,
  onLoadExtendedPaydayDemo,
  onRunPaydayDemoWalkthrough,
  onAddLedgerEntry,
  onConfirmLedgerEntry,
  onDisputeLedgerEntry,
  onSimulateConflict,
  onResolveDisputedEntry,
  onRecordPaydayPayment,
  onConfirmPaydayRecord,
  onGrantConsent,
  onRevokeConsent,
  onLoadConstructionDemo,
  onOpenIvrSimulation,
  onOpenHelperDesk,
  onJumpToDeal,
  onStatementGenerated,
  onCertificateGenerated,
}: FinanceHubProps) {
  const copy = UI_COPY[workerLang] || UI_COPY.en;
  const extraLabels =
    workerLang === 'ta'
      ? EXTRA_TAB_LABELS.ta
      : workerLang === 'hi'
      ? EXTRA_TAB_LABELS.hi
      : EXTRA_TAB_LABELS.en;

  const summary = useMemo(
    () => computeFinancialSummary(terms, checkIns, ledger),
    [terms, checkIns, ledger]
  );

  const discrepancies = useMemo(
    () => detectFinancialDiscrepancies(terms, checkIns, ledger),
    [terms, checkIns, ledger]
  );

  const trends = useMemo(
    () =>
      buildMonthlyTrends(
        summary,
        ledger,
        savedAgreements,
        agreementId
      ),
    [summary, ledger, savedAgreements, agreementId]
  );

  const currentBankBalance = useMemo(() => {
    const paydayCredited = paydayRecords
      .filter(
        (r) =>
          (r.mode === 'upi' || r.mode === 'bank') &&
          r.workerConfirmed &&
          r.employerConfirmed
      )
      .reduce((sum, r) => sum + r.amountPaid, 0);
    return (
      Math.max(0, startingBankBalance) +
      Math.max(paydayCredited, summary.upiPaid)
    );
  }, [paydayRecords, startingBankBalance, summary.upiPaid]);

  const verifiedCount = useMemo(
    () =>
      countVerifiedAgreements(
        sealed,
        isConfirmed,
        savedAgreements,
        agreementId
      ),
    [sealed, isConfirmed, savedAgreements, agreementId]
  );

  const demoDriftFindings = useMemo(
    () =>
      checkDealDrift(
        '800 per day for 6 days, 1000 advance, paid Saturday',
        '800 per month for 6 days, 1000 advance, paid Saturday'
      ),
    []
  );

  const alertDiscrepancies = discrepancies.filter((d) => d.severity === 'alert');
  const sealedHash =
    sealed?.sha256Hash || `ZUBAAN-DRAFT-${agreementId}`;
  const wageLedgerPeriod = ledger.find(
    (l) => l.category === 'wage_earned' && l.dateLabel
  )?.dateLabel;
  const currentMonthYear = new Date().toLocaleDateString('en-IN', {
    month: 'short',
    year: 'numeric',
  });
  const periodLabel =
    wageLedgerPeriod ||
    (terms.days
      ? `${summary.confirmedDaysWorked}/${terms.days} days · ${currentMonthYear}`
      : `Active · ${currentMonthYear}`);

  const triggerDirectStatementDownload = () => {
    const blob = buildProofOfEarningsPdfBlob({
      agreementId,
      workerName,
      employerName,
      terms,
      summary,
      ledger,
      sealed,
      historyRecords: savedAgreementsToHistoryRecords(
        savedAgreements,
        agreementId
      ),
      activeConsent: consentLogs.find((c) => !c.revoked) || null,
    });
    const safeName = (workerName || 'worker')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    triggerPdfDownload(blob, `Zubaan-Earnings-Proof-${safeName}-${agreementId}.pdf`);
    onStatementGenerated();
  };

  const hasConfirmedPayment =
    paydayRecords.some((r) => r.workerConfirmed && r.employerConfirmed) ||
    ledger.some(
      (l) =>
        (l.category === 'cash_payment' || l.category === 'upi_payment') &&
        l.workerConfirmed &&
        l.employerConfirmed
    );

  const hubOverviewSpeech =
    workerLang === 'ta'
      ? `${workerName} டிஜிட்டல் கூலி கணக்கு. மொத்த சம்பாத்தியம் ${summary.totalEarned} ரூபாய், உறுதிப்படுத்தப்பட்ட தொகை ${summary.totalSettled} ரூபாய், மீதி வரவேண்டிய தொகை ${summary.remainingBalance} ரூபாய்.`
      : workerLang === 'hi'
      ? `${workerName} का डिजिटल मजदूरी खाता। कुल कमाई ${summary.totalEarned} रुपये, कुल भुगतान ${summary.totalSettled} रुपये, बाकी बकाया ${summary.remainingBalance} रुपये।`
      : `Zubaan digital wage ledger for ${workerName}. Total earned ${summary.totalEarned} rupees, confirmed paid ${summary.totalSettled} rupees, remaining balance ${summary.remainingBalance} rupees.`;

  const conflictSpeech =
    workerLang === 'ta'
      ? `${alertDiscrepancies.length} பண முரண்பாடு கண்டறியப்பட்டுள்ளது. ${workerName} மற்றும் ${employerName} இருவருக்கும் அறிவிக்கப்பட்டுள்ளது.`
      : `${alertDiscrepancies.length} payment conflict detected! Both ${workerName} and ${employerName} are notified.`;

  return (
    <div className="space-y-6">
      {/* FinTech Positioning Header */}
      <section className="rounded-2xl border border-stone-200/90 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.03)] space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <div className="text-xs font-extrabold text-amber-800">
              {copy.positioningTagline}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-stone-900">
              {copy.finTech.hubTitle}
            </h1>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              {copy.finTech.hubSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onLoadExtendedPaydayDemo}
              className="min-h-[48px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-extrabold flex items-center gap-1.5"
            >
              <Sparkles className="w-4 h-4" />
              <span>Load Payday Demo (₹3,800)</span>
            </button>
            <button
              type="button"
              onClick={onOpenIvrSimulation}
              className="min-h-[48px] px-4 rounded-xl border border-stone-300 bg-[#FAF8F4] hover:bg-stone-100 text-stone-900 text-xs font-extrabold flex items-center gap-2"
            >
              <Phone className="w-4 h-4 text-amber-700" />
              <span>{copy.ivrKeypadNav}</span>
            </button>
            <SpeakButton
              text={hubOverviewSpeech}
              lang={workerLang}
              variant="primary"
              ariaLabel="Read Finance Hub overview aloud"
            />
          </div>
        </div>

        {/* Extended Payday Demo Banner */}
        {paydayDemoActive && (
          <div className="rounded-2xl border-2 border-amber-500 bg-amber-50 p-4 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-extrabold text-amber-950">
                  Payday Demo Scenario Active: ₹3,800 due instead of contractor claim ₹2,600
                </div>
                <p className="text-xs text-stone-700">
                  Record: ₹800/day × 6 days − ₹1,000 advance = <strong>₹3,800 due</strong>. Contractor claims ₹600/day = ₹2,600. Back-translation check also caught: <em>{demoDriftFindings[0]?.reason}</em>
                </p>
              </div>
              <button
                type="button"
                onClick={onRunPaydayDemoWalkthrough}
                className="min-h-[44px] px-4 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-extrabold shrink-0"
              >
                Complete Full Demo (Pay ₹3,800 UPI → Mock-Bank Rise → Statement → 90d Cert)
              </button>
            </div>
          </div>
        )}

        {/* Shared Conflict Alert if any entry conflicts */}
        {alertDiscrepancies.length > 0 && (
          <div className="rounded-2xl border border-red-400 bg-red-50 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-red-900">
            <span className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                {alertDiscrepancies.length} payment conflict detected! Both{' '}
                {workerName} and {employerName} are notified.
              </span>
            </span>
            <div className="flex items-center gap-2">
              <SpeakButton
                text={conflictSpeech}
                lang={workerLang}
                ariaLabel="Read conflict alert aloud"
              />
              <button
                type="button"
                onClick={() => onChangeActiveTab('discrepancy')}
                className="underline font-extrabold"
              >
                Inspect Conflict
              </button>
            </div>
          </div>
        )}

        {/* Sleek Segmented Tab Switcher */}
        <div
          role="tablist"
          aria-label="Financial module tabs"
          className="grid grid-cols-2 sm:grid-cols-3 lg:flex lg:flex-wrap lg:items-center gap-1.5 rounded-2xl bg-[#FAF8F4] p-1.5 border border-stone-200/90"
        >
          {(
            [
              {
                id: 'dashboard',
                label: copy.finTech.tabDashboard,
                icon: BarChart3,
              },
              {
                id: 'payday',
                label: extraLabels.payday,
                icon: Landmark,
              },
              {
                id: 'ledger',
                label: copy.finTech.tabLedger,
                icon: BookOpenCheck,
              },
              {
                id: 'certificate',
                label: extraLabels.certificate,
                icon: Award,
              },
              {
                id: 'cover',
                label: extraLabels.cover,
                icon: ShieldPlus,
              },
              {
                id: 'lender',
                label: extraLabels.lender,
                icon: Link2,
              },
              {
                id: 'ecosystem',
                label: extraLabels.ecosystem,
                icon: GitBranch,
              },
              {
                id: 'discrepancy',
                label: `${copy.finTech.tabDiscrepancy} (${discrepancies.length})`,
                icon: AlertTriangle,
              },
              {
                id: 'history',
                label: copy.finTech.tabHistory,
                icon: FileSpreadsheet,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeActiveTab(tab.id)}
                className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-all ${
                  active
                    ? 'bg-stone-900 text-white shadow-xs'
                    : 'text-stone-700 hover:bg-white hover:text-stone-950'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Smooth Animated Tab Content */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
          {activeTab === 'dashboard' && (
            <FinancialDashboardTab
              workerName={workerName}
              employerName={employerName}
              workerLang={workerLang}
              terms={terms}
              summary={summary}
              verifiedCount={verifiedCount}
              trends={trends}
              conflictCount={discrepancies.length}
              onOpenTab={(t) => onChangeActiveTab(t)}
              onLoadConstructionDemo={onLoadConstructionDemo}
            />
          )}

          {activeTab === 'payday' && (
            <PaydayTab
              agreementId={agreementId}
              workerName={workerName}
              employerName={employerName}
              workerLang={workerLang}
              terms={terms}
              summary={summary}
              paydayRecords={paydayRecords}
              startingBankBalance={startingBankBalance}
              onChangeStartingBankBalance={onChangeStartingBankBalance}
              contractorClaimedRate={contractorClaimedRate}
              onChangeContractorClaimedRate={onChangeContractorClaimedRate}
              onRecordPaydayPayment={onRecordPaydayPayment}
              onConfirmPaydayRecord={onConfirmPaydayRecord}
              onOpenCertificate={() => onChangeActiveTab('certificate')}
              onGenerateStatement={triggerDirectStatementDownload}
            />
          )}

          {activeTab === 'ledger' && (
            <WageLedgerTab
              agreementId={agreementId}
              workerName={workerName}
              employerName={employerName}
              workerLang={workerLang}
              sealedHash={sealedHash}
              ledger={ledger}
              summary={summary}
              onAddLedgerEntry={onAddLedgerEntry}
              onConfirmEntry={onConfirmLedgerEntry}
              onDisputeEntry={onDisputeLedgerEntry}
            />
          )}

          {activeTab === 'certificate' && (
            <WorkDaysCertificateTab
              agreementId={agreementId}
              workerName={workerName}
              employerName={employerName}
              workerLang={workerLang}
              terms={terms}
              summary={summary}
              periodLabel={periodLabel}
              requiredDays={requiredCertDays}
              onChangeRequiredDays={onChangeRequiredCertDays}
              onCertificateGenerated={onCertificateGenerated}
            />
          )}

          {activeTab === 'cover' && (
            <CoverReadinessTab
              agreementId={agreementId}
              workerName={workerName}
              workerLang={workerLang}
              verifiedDays={summary.confirmedDaysWorked}
              totalEarned={summary.totalEarned}
              bankBalance={currentBankBalance}
              workPlace={terms.place}
              hasMarkedChecked={coverChecked}
              onMarkCoverChecked={onMarkCoverChecked}
              onOpenIvrSimulation={onOpenIvrSimulation}
            />
          )}

          {activeTab === 'lender' && (
            <ShareLenderTab
              roomId={roomId}
              agreementId={agreementId}
              workerName={workerName}
              employerName={employerName}
              workerLang={workerLang}
              terms={terms}
              summary={summary}
              sealed={sealed}
              isConfirmed={isConfirmed}
              periodLabel={periodLabel}
              lenderLinks={lenderLinks}
              onLinkCreated={onLenderLinkCreated}
              onRefreshLinks={onRefreshLenderLinks}
              onOpenStatementToken={onOpenStatementToken}
            />
          )}

          {activeTab === 'ecosystem' && (
            <EcosystemTab
              workerLang={workerLang}
              roomEvents={roomEvents}
              hasDealCreated={Boolean(terms.workType && terms.dailyRate)}
              hasConfirmedRecord={isConfirmed || Boolean(sealed)}
              hasConfirmedPayment={hasConfirmedPayment}
              hasProofGenerated={roomEvents.some(
                (e) => e.type === 'statement_generated'
              )}
              hasCertificateGenerated={roomEvents.some(
                (e) => e.type === 'certificate_generated'
              )}
              hasCoverChecked={coverChecked}
              hasLenderLink={
                lenderLinks.some((l) => !l.revoked) ||
                roomEvents.some((e) => e.type === 'lender_link_created')
              }
              onJumpToFinanceTab={onChangeActiveTab}
              onJumpToDeal={onJumpToDeal}
            />
          )}

          {activeTab === 'discrepancy' && (
            <DiscrepancyTab
              workerName={workerName}
              employerName={employerName}
              workerLang={workerLang}
              summary={summary}
              discrepancies={discrepancies}
              onSimulateConflict={onSimulateConflict}
              onResolveDisputedEntry={onResolveDisputedEntry}
              onOpenHelper={onOpenHelperDesk}
            />
          )}

          {activeTab === 'history' && (
            <FinancialHistoryTab
              agreementId={agreementId}
              workerName={workerName}
              employerName={employerName}
              workerLang={workerLang}
              terms={terms}
              summary={summary}
              ledger={ledger}
              sealed={sealed}
              isConfirmed={isConfirmed}
              savedAgreements={savedAgreements}
              consentLogs={consentLogs}
              onGrantConsent={onGrantConsent}
              onRevokeConsent={onRevokeConsent}
              onStatementGenerated={onStatementGenerated}
            />
          )}
        </motion.div>
      </AnimatePresence>

      {/* Trust & Security Footer Guarantee */}
      <footer className="rounded-2xl border border-stone-200 bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600">
        <span className="flex items-center gap-2 font-semibold text-stone-800">
          <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>
            SHA-256 tamper-evident local records · Both-party timestamps ·
            Explicit consent for sharing
          </span>
        </span>
        <span>
          Recordkeeping infrastructure only — not legal validity, banking, or
          lending.
        </span>
      </footer>
    </div>
  );
}
