import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  Award,
  CheckCircle2,
  Landmark,
  Link2,
  RotateCcw,
  Scale,
  ShieldPlus,
  Wallet,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckInStep } from './components/CheckInStep';
import { DealStep } from './components/DealStep';
import { DisputeStep } from './components/DisputeStep';
import { FinanceHub, FinanceTabId } from './components/FinanceHub';
import { GeminiLivePanel, LiveDealUpdate } from './components/GeminiLivePanel';
import { HelperView } from './components/HelperView';
import { ImpactPage } from './components/ImpactPage';
import { KeypadMode } from './components/KeypadMode';
import { LanguageStep } from './components/LanguageStep';
import {
  ActiveUserRole,
  PreLaunchLanguageGate,
} from './components/PreLaunchLanguageGate';
import { ProgressHeader } from './components/ProgressHeader';
import { ReadBackStep } from './components/ReadBackStep';
import { SealStep } from './components/SealStep';
import { SpeakButton } from './components/SpeakButton';
import { StatementViewerPage } from './components/StatementViewerPage';
import { TermsStep } from './components/TermsStep';
import { VerifyStep } from './components/VerifyStep';
import { VoiceNavigator } from './components/VoiceNavigator';
import { UI_COPY } from './data/i18n';
import {
  LANGUAGES,
  SAMPLE_SCENARIOS,
  STEP_VOICE_GUIDES,
} from './data/samples';
import {
  AgreementTerms,
  AssuranceLevel,
  CheckInEntry,
  ConsentShareRecord,
  DocumentCheck,
  LanguageCode,
  LedgerEntry,
  LedgerEntryCategory,
  LenderShareLinkRecord,
  PartyRole,
  PaydayMode,
  PaydayPaymentRecord,
  ReadBackState,
  RoomEvent,
  RoomEventType,
  SampleScenario,
  SealedEvidence,
  StepId,
  TranscriptEntry,
  VerificationState,
} from './types';
import { computeSha256Hex } from './utils/crypto';
import {
  StoredAgreementRecord,
  deleteAgreementFromDb,
  getAllAgreementsFromDb,
  saveAgreementToDb,
} from './utils/db';
import {
  computeFinancialSummary,
  formatRupees,
  recomputeLedgerChain,
  savedAgreementsToHistoryRecords,
} from './utils/finance';
import { extractTermsFromTranscript, getFirstMissingField } from './utils/parser';
import {
  buildProofOfEarningsPdfBlob,
  triggerPdfDownload,
} from './utils/pdfExport';
import {
  fetchRoomEvents,
  fetchRoomLenderLinks,
  getOrCreateRoomId,
  recordRoomEvent,
} from './utils/roomEvents';
import { speakText, stopSpeaking } from './utils/speech';
import { upsertVectorRecord } from './utils/vectorSearch';

const EMPTY_TERMS: AgreementTerms = {
  workType: '',
  place: '',
  dailyRate: null,
  days: null,
  advance: null,
  payday: '',
  timings: '',
  totalExpectedPay: null,
};

function makeRandomCode(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function makeAgreementId(): string {
  return `ZBN-2026-${Math.floor(1000 + Math.random() * 9000)}`;
}

function parseRouteFromPath(pathname: string): {
  step: StepId;
  statementToken: string | null;
  deepLinked: boolean;
} {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/impact') {
    return { step: 'impact', statementToken: null, deepLinked: true };
  }
  if (clean === '/dispute') {
    return { step: 'dispute', statementToken: null, deepLinked: true };
  }
  if (clean.startsWith('/statement/')) {
    const token = decodeURIComponent(clean.slice('/statement/'.length));
    return { step: 'statement', statementToken: token, deepLinked: true };
  }
  return { step: 'language', statementToken: null, deepLinked: false };
}

export default function App() {
  const initialScenario = SAMPLE_SCENARIOS[0];
  const initialRoute = useMemo(
    () =>
      typeof window !== 'undefined'
        ? parseRouteFromPath(window.location.pathname)
        : { step: 'language' as StepId, statementToken: null, deepLinked: false },
    []
  );

  const [hasEnteredApp, setHasEnteredApp] = useState(initialRoute.deepLinked);
  const [currentStep, setCurrentStep] = useState<StepId>(initialRoute.step);
  const [statementToken, setStatementToken] = useState<string | null>(
    initialRoute.statementToken
  );
  const [roomId] = useState<string>(() => getOrCreateRoomId());
  const [roomEvents, setRoomEvents] = useState<RoomEvent[]>([]);
  const [activeFinanceTab, setActiveFinanceTab] =
    useState<FinanceTabId>('dashboard');
  const [paydayRecords, setPaydayRecords] = useState<PaydayPaymentRecord[]>([]);
  const [startingBankBalance, setStartingBankBalance] = useState<number>(0);
  const [contractorClaimedRate, setContractorClaimedRate] = useState<
    number | null
  >(null);
  const [requiredCertDays, setRequiredCertDays] = useState<string>('');
  const [coverChecked, setCoverChecked] = useState<boolean>(false);
  const [lenderLinks, setLenderLinks] = useState<LenderShareLinkRecord[]>([]);
  const [paydayDemoActive, setPaydayDemoActive] = useState<boolean>(false);

  const [agreementId, setAgreementId] = useState<string>(() => makeAgreementId());
  const [activeRole, setActiveRole] = useState<ActiveUserRole>('employer');
  const [workerName, setWorkerName] = useState(initialScenario.workerName);
  const [employerName, setEmployerName] = useState(initialScenario.employerName);
  const [workerLang, setWorkerLang] = useState<LanguageCode>(
    initialScenario.workerLang
  );
  const [employerLang, setEmployerLang] = useState<LanguageCode>(
    initialScenario.employerLang
  );

  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [terms, setTerms] = useState<AgreementTerms>(
    initialScenario.defaultTerms
  );
  const [readBack, setReadBack] = useState<ReadBackState>({
    workerConfirmed: null,
    employerConfirmed: null,
    voidReason: null,
  });

  const [verification, setVerification] = useState<VerificationState>({
    code: makeRandomCode(),
    workerCodeMatched: false,
    employerCodeMatched: false,
    differentVoiceDemo: false,
    voiceMismatchBlocked: false,
  });

  const [documentCheck, setDocumentCheck] = useState<DocumentCheck>({
    fileName: null,
    previewUrl: null,
    documentName: '',
    spokenName: initialScenario.workerName,
    matched: false,
  });

  const [sealed, setSealed] = useState<SealedEvidence | null>(null);
  const [checkIns, setCheckIns] = useState<CheckInEntry[]>(
    initialScenario.initialCheckIns
  );
  const [ledger, setLedger] = useState<LedgerEntry[]>(() =>
    initialScenario.initialLedger.map((item) => ({
      ...item,
      prevHash: 'ZUBAAN-GENESIS',
      entryHash: `PENDING-${item.id}`,
    }))
  );
  const [consentLogs, setConsentLogs] = useState<ConsentShareRecord[]>([]);
  const [caseNotes, setCaseNotes] = useState<string>(
    'Karthik came to the OMR Sholinganallur legal-aid desk reporting ₹4,000 unpaid balance after 20 verified days of construction masonry work at OMR Sholinganallur, Chennai (₹16,000 earned; ₹2,000 advance + ₹8,000 cash + ₹2,000 UPI paid).'
  );
  const [savedAgreements, setSavedAgreements] = useState<StoredAgreementRecord[]>([]);
  const [dbHydrated, setDbHydrated] = useState(false);
  const [autoVoice, setAutoVoice] = useState(true);
  const [showTour, setShowTour] = useState(false);
  const [showLiveVoice, setShowLiveVoice] = useState(false);
  const [liveVoiceActive, setLiveVoiceActive] = useState(false);
  const [liveDealStarted, setLiveDealStarted] = useState(false);
  const isScenarioSeededRef = useRef<boolean>(true);

  const financeSummary = useMemo(
    () => computeFinancialSummary(terms, checkIns, ledger),
    [terms, checkIns, ledger]
  );

  const clearSimulatedWorkHistory = useCallback(() => {
    isScenarioSeededRef.current = false;
    setCheckIns([]);
    setLedger([]);
    setPaydayRecords([]);
    setStartingBankBalance(0);
    setSealed(null);
    setReadBack({
      workerConfirmed: null,
      employerConfirmed: null,
      voidReason: null,
    });
    setContractorClaimedRate(null);
    setPaydayDemoActive(false);
    setCaseNotes('');
  }, []);

  // Ensure initial default ledger gets real SHA-256 chain hashes right after mount
  useEffect(() => {
    let active = true;
    if (!isScenarioSeededRef.current) return;
    const genesis = sealed?.sha256Hash || `ZUBAAN-DRAFT-${agreementId}`;
    recomputeLedgerChain(initialScenario.initialLedger, genesis).then(
      (chained) => {
        if (!active || !isScenarioSeededRef.current) return;
        setLedger((prev) =>
          prev.length > 0 && prev[0].entryHash.startsWith('PENDING-')
            ? chained
            : prev
        );
      }
    );
    return () => {
      active = false;
    };
  }, [agreementId, initialScenario.initialLedger, sealed?.sha256Hash]);

  const isVoid =
    readBack.workerConfirmed === false || readBack.employerConfirmed === false;
  const isConfirmed =
    readBack.workerConfirmed === true && readBack.employerConfirmed === true;

  const emitRoomEvent = useCallback(
    async (type: RoomEventType, targetId?: string) => {
      const updated = await recordRoomEvent(
        roomId,
        type,
        targetId || agreementId
      );
      if (updated.length > 0) {
        setRoomEvents(updated);
      }
    },
    [roomId, agreementId]
  );

  const refreshRoomState = useCallback(async () => {
    const [evs, links] = await Promise.all([
      fetchRoomEvents(roomId),
      fetchRoomLenderLinks(roomId),
    ]);
    setRoomEvents(evs);
    setLenderLinks(links);
  }, [roomId]);

  useEffect(() => {
    refreshRoomState();
  }, [refreshRoomState]);

  useEffect(() => {
    const onPopState = () => {
      const parsed = parseRouteFromPath(window.location.pathname);
      setCurrentStep(parsed.step);
      setStatementToken(parsed.statementToken);
      if (parsed.deepLinked) setHasEnteredApp(true);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const syncUrlForStep = (step: StepId, tokenOverride?: string | null) => {
    if (typeof window === 'undefined') return;
    let targetPath = '/';
    if (step === 'impact') targetPath = '/impact';
    else if (step === 'dispute') targetPath = '/dispute';
    else if (step === 'statement' && (tokenOverride || statementToken)) {
      targetPath = `/statement/${encodeURIComponent(
        tokenOverride || statementToken || ''
      )}`;
    }
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
  };

  const navigateTo = (
    step: StepId,
    nextTerms?: AgreementTerms,
    suppressAutoGuide?: boolean,
    tokenOverride?: string | null
  ) => {
    stopSpeaking();
    if (step !== 'language') {
      setShowTour(false);
    }
    if (tokenOverride !== undefined) {
      setStatementToken(tokenOverride);
    }
    setCurrentStep(step);
    syncUrlForStep(step, tokenOverride);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (autoVoice && !suppressAutoGuide && !liveVoiceActive) {
      const termsToCheck = nextTerms ?? terms;
      const skipForMissingTerms =
        step === 'terms' && Boolean(getFirstMissingField(termsToCheck));
      if (!skipForMissingTerms) {
        const guide = STEP_VOICE_GUIDES[workerLang][step];
        if (guide) {
          speakText(guide, workerLang, {
            speechKey: workerLang === 'ta' ? `step.${step}` : undefined,
          });
        }
      }
    }
  };

  const applySavedRecord = useCallback((rec: StoredAgreementRecord) => {
    stopSpeaking();
    isScenarioSeededRef.current = false;
    setAgreementId(rec.agreementId);
    setWorkerName(rec.workerName);
    setEmployerName(rec.employerName);
    setWorkerLang(rec.workerLang);
    setEmployerLang(rec.employerLang);
    setTranscript(rec.transcript);
    setTerms(rec.terms);
    setReadBack(rec.readBack);
    setVerification(rec.verification);
    setDocumentCheck(rec.documentCheck);
    setSealed(rec.sealed);
    setCheckIns(rec.checkIns);
    setLedger(rec.ledger || []);
    setConsentLogs(rec.consentLogs || []);
    setPaydayRecords([]);
    setPaydayDemoActive(false);
    setCaseNotes(rec.caseNotes || '');
    setShowTour(false);
    setCurrentStep(rec.currentStep || (rec.sealed ? 'seal' : 'verify'));
  }, []);

  // Load saved agreements from IndexedDB on startup (without bypassing pre-launch gate)
  useEffect(() => {
    let active = true;
    getAllAgreementsFromDb().then((records) => {
      if (!active) return;
      setSavedAgreements(records);
      setDbHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleEnterFromGate = (
    chosenLang: LanguageCode,
    targetStep: StepId = 'language',
    roleInfo?: {
      activeRole: ActiveUserRole;
      workerName: string;
      employerName: string;
    }
  ) => {
    stopSpeaking();
    setWorkerLang(chosenLang);
    if (chosenLang === 'en' && employerLang === 'en') {
      setEmployerLang('ta');
    }
    if (roleInfo) {
      setActiveRole(roleInfo.activeRole);
      const customWorker =
        roleInfo.workerName.trim() &&
        roleInfo.workerName.trim().toLowerCase() !==
          initialScenario.workerName.toLowerCase();
      const customEmployer =
        roleInfo.employerName.trim() &&
        roleInfo.employerName.trim().toLowerCase() !==
          initialScenario.employerName.toLowerCase();
      if (roleInfo.workerName) setWorkerName(roleInfo.workerName);
      if (roleInfo.employerName) setEmployerName(roleInfo.employerName);
      if ((customWorker || customEmployer) && isScenarioSeededRef.current) {
        clearSimulatedWorkHistory();
        setTerms({ ...EMPTY_TERMS });
      }
    }
    setHasEnteredApp(true);
    setCurrentStep(targetStep);
    setShowTour(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (autoVoice && !liveVoiceActive) {
      const guide = STEP_VOICE_GUIDES[chosenLang][targetStep];
      if (guide) {
        speakText(guide, chosenLang, {
          speechKey: chosenLang === 'ta' ? `step.${targetStep}` : undefined,
        });
      }
    }
  };

  // Persist to IndexedDB as soon as an agreement is confirmed (both Haan) or sealed
  useEffect(() => {
    if (!dbHydrated) return;
    if (!isConfirmed && !sealed) return;

    const record: StoredAgreementRecord = {
      agreementId,
      updatedAt: Date.now(),
      status: sealed ? 'sealed' : 'confirmed',
      currentStep: currentStep === 'language' ? (sealed ? 'seal' : 'verify') : currentStep,
      workerName,
      employerName,
      workerLang,
      employerLang,
      transcript,
      terms,
      readBack,
      verification,
      documentCheck,
      sealed,
      checkIns,
      ledger,
      consentLogs,
      caseNotes,
    };

    saveAgreementToDb(record).then((ok) => {
      if (!ok) return;
      setSavedAgreements((prev) => {
        const filtered = prev.filter((item) => item.agreementId !== record.agreementId);
        return [record, ...filtered];
      });
    });
  }, [
    dbHydrated,
    isConfirmed,
    sealed,
    agreementId,
    currentStep,
    workerName,
    employerName,
    workerLang,
    employerLang,
    transcript,
    terms,
    readBack,
    verification,
    documentCheck,
    checkIns,
    ledger,
    consentLogs,
    caseNotes,
  ]);

  const handleDeleteSaved = async (idToDelete: string) => {
    await deleteAgreementFromDb(idToDelete);
    setSavedAgreements((prev) =>
      prev.filter((item) => item.agreementId !== idToDelete)
    );
  };

  const applyLedgerUpdate = useCallback(
    async (
      nextRaw: Omit<LedgerEntry, 'prevHash' | 'entryHash'>[],
      targetAgreementId?: string
    ): Promise<LedgerEntry[]> => {
      const genesis =
        sealed?.sha256Hash ||
        `ZUBAAN-DRAFT-${targetAgreementId || agreementId}`;
      const chained = await recomputeLedgerChain(nextRaw, genesis);
      setLedger(chained);
      return chained;
    },
    [agreementId, sealed?.sha256Hash]
  );

  const handleAddLedgerEntry = async (params: {
    id?: string;
    category: LedgerEntryCategory;
    amount: number;
    daysWorked?: number;
    dailyRate?: number;
    txReference: string;
    note: string;
    enteredBy: PartyRole;
  }): Promise<string> => {
    const now = new Date();
    const nowIso = now.toISOString();
    const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}`;
    const dateLabel = now.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const modeMap: Record<LedgerEntryCategory, LedgerEntry['paymentMode']> = {
      wage_earned: 'wage',
      cash_payment: 'cash',
      upi_payment: 'upi',
      advance: 'advance',
      deduction: 'deduction',
    };

    const entryId = params.id || `ldg-${Date.now()}`;
    const newEntry: Omit<LedgerEntry, 'prevHash' | 'entryHash'> = {
      id: entryId,
      agreementId,
      monthKey,
      dateLabel,
      createdAt: nowIso,
      category: params.category,
      paymentMode: modeMap[params.category],
      amount: params.amount,
      daysWorked: params.daysWorked,
      dailyRate: params.dailyRate,
      txReference: params.txReference,
      note: params.note,
      enteredBy: params.enteredBy,
      workerConfirmed: params.enteredBy === 'worker',
      workerConfirmedAt: params.enteredBy === 'worker' ? nowIso : undefined,
      employerConfirmed: params.enteredBy === 'employer',
      employerConfirmedAt: params.enteredBy === 'employer' ? nowIso : undefined,
    };

    await applyLedgerUpdate([...ledger, newEntry]);
    return entryId;
  };

  const handleConfirmLedgerEntry = async (entryId: string, role: PartyRole) => {
    const nowIso = new Date().toISOString();
    let becameBothConfirmed = false;
    const updated = ledger.map((item) => {
      if (item.id !== entryId) return item;
      const nextWorker = role === 'worker' ? true : item.workerConfirmed;
      const nextEmployer = role === 'employer' ? true : item.employerConfirmed;
      if (
        nextWorker &&
        nextEmployer &&
        !(item.workerConfirmed && item.employerConfirmed)
      ) {
        becameBothConfirmed = true;
      }
      return {
        ...item,
        workerConfirmed: nextWorker,
        workerConfirmedAt:
          role === 'worker' ? nowIso : item.workerConfirmedAt,
        employerConfirmed: nextEmployer,
        employerConfirmedAt:
          role === 'employer' ? nowIso : item.employerConfirmedAt,
        disputed: false,
      };
    });
    await applyLedgerUpdate(updated);
    if (becameBothConfirmed) {
      emitRoomEvent('confirmed_by_both', agreementId);
    }
  };

  const handleRecordPaydayPayment = async (params: {
    amountDue: number;
    amountPaid: number;
    mode: PaydayMode;
    referenceNumber: string;
  }) => {
    const nowIso = new Date().toISOString();
    const ledgerEntryId = `ldg-payday-${Date.now()}`;
    const record: PaydayPaymentRecord = {
      id: `pday-${Date.now()}`,
      agreementId,
      ledgerEntryId,
      amountDue: params.amountDue,
      amountPaid: params.amountPaid,
      mode: params.mode,
      referenceNumber: params.referenceNumber,
      referenceLabel: 'recorded, not verified',
      workerConfirmed: false,
      employerConfirmed: true,
      employerConfirmedAt: nowIso,
      difference: params.amountPaid - params.amountDue,
      createdAt: nowIso,
    };
    setPaydayRecords((prev) => [record, ...prev]);

    const category: LedgerEntryCategory =
      params.mode === 'cash' ? 'cash_payment' : 'upi_payment';
    await handleAddLedgerEntry({
      id: ledgerEntryId,
      category,
      amount: params.amountPaid,
      txReference: params.referenceNumber,
      note:
        params.mode === 'cash'
          ? 'Payday cash payment (recorded, not verified)'
          : `Payday ${params.mode.toUpperCase()} payment (recorded, not verified)`,
      enteredBy: 'employer',
    });
  };

  const handleConfirmPaydayRecord = async (recordId: string, role: PartyRole) => {
    const nowIso = new Date().toISOString();
    const targetRecord = paydayRecords.find((r) => r.id === recordId);
    let becameBothConfirmed = false;
    setPaydayRecords((prev) =>
      prev.map((rec) => {
        if (rec.id !== recordId) return rec;
        const nextWorker = role === 'worker' ? true : rec.workerConfirmed;
        const nextEmployer = role === 'employer' ? true : rec.employerConfirmed;
        if (
          nextWorker &&
          nextEmployer &&
          !(rec.workerConfirmed && rec.employerConfirmed)
        ) {
          becameBothConfirmed = true;
        }
        return {
          ...rec,
          workerConfirmed: nextWorker,
          workerConfirmedAt: role === 'worker' ? nowIso : rec.workerConfirmedAt,
          employerConfirmed: nextEmployer,
          employerConfirmedAt:
            role === 'employer' ? nowIso : rec.employerConfirmedAt,
        };
      })
    );

    const linkedLedgerEntry =
      (targetRecord?.ledgerEntryId
        ? ledger.find((l) => l.id === targetRecord.ledgerEntryId)
        : undefined) ||
      (targetRecord
        ? ledger.find(
            (l) =>
              l.txReference === targetRecord.referenceNumber &&
              l.amount === targetRecord.amountPaid
          )
        : undefined);

    if (linkedLedgerEntry) {
      await handleConfirmLedgerEntry(linkedLedgerEntry.id, role);
    } else if (becameBothConfirmed) {
      emitRoomEvent('confirmed_by_both', agreementId);
    }
  };

  const handleDisputeLedgerEntry = async (
    entryId: string,
    reportedAmount: number,
    reason: string
  ) => {
    const updated = ledger.map((item) => {
      if (item.id !== entryId) return item;
      return {
        ...item,
        disputed: true,
        workerConfirmed: false,
        workerReportedAmount: reportedAmount,
        disputeNote: `${reason} Contractor logged ${formatRupees(
          item.amount
        )}; worker reported ${formatRupees(reportedAmount)}.`,
      };
    });
    await applyLedgerUpdate(updated);
  };

  const handleSimulateConflict = async () => {
    if (ledger.some((l) => l.disputed)) return;
    const now = new Date();
    const nowIso = now.toISOString();
    const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}`;
    const claimedAmount =
      financeSummary.remainingBalance > 0
        ? financeSummary.remainingBalance
        : financeSummary.dailyRate > 0
        ? financeSummary.dailyRate * 2
        : 2000;
    const workerAmount = Math.max(0, Math.round(claimedAmount * 0.6));
    const gapAmount = Math.max(0, claimedAmount - workerAmount);
    const conflictEntry: Omit<LedgerEntry, 'prevHash' | 'entryHash'> = {
      id: `ldg-conflict-${Date.now()}`,
      agreementId,
      monthKey,
      dateLabel: 'Today',
      createdAt: nowIso,
      category: 'cash_payment',
      paymentMode: 'cash',
      amount: claimedAmount,
      txReference: `ZBN-CASH-CONF-${String(Date.now()).slice(-4)}`,
      note: 'Final cash settlement (offline cash — not a bank transaction)',
      enteredBy: 'employer',
      workerConfirmed: false,
      employerConfirmed: true,
      employerConfirmedAt: nowIso,
      disputed: true,
      workerReportedAmount: workerAmount,
      disputeNote: `Contractor logged ${formatRupees(claimedAmount)} cash settlement, while ${workerName} reported receiving ${formatRupees(workerAmount)} (${formatRupees(gapAmount)} gap detected).`,
    };
    await applyLedgerUpdate([...ledger, conflictEntry]);
  };

  const handleResolveDisputedEntry = async (
    entryId: string,
    useAmount: number
  ) => {
    const nowIso = new Date().toISOString();
    const updated = ledger.map((item) => {
      if (item.id !== entryId) return item;
      return {
        ...item,
        amount: useAmount,
        disputed: false,
        disputeNote: undefined,
        workerConfirmed: true,
        workerConfirmedAt: nowIso,
        employerConfirmed: true,
        employerConfirmedAt: nowIso,
        note: `${item.note} [Reconciled mutually at ${formatRupees(useAmount)}]`,
      };
    });
    await applyLedgerUpdate(updated);
  };

  const computeAndSeal = useCallback(
    async (docCheckToUse: DocumentCheck) => {
      const timestamp = new Date().toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });

      let assurance: AssuranceLevel = 'Basic';
      if (
        verification.workerCodeMatched &&
        verification.employerCodeMatched &&
        !verification.voiceMismatchBlocked
      ) {
        assurance = docCheckToUse.matched ? 'Strong' : 'Verified';
      } else if (docCheckToUse.matched) {
        assurance = 'Strong';
      }

      const payload = {
        agreementId,
        timestamp,
        parties: {
          worker: { name: workerName, language: workerLang, agreed: true },
          employer: { name: employerName, language: employerLang, agreed: true },
        },
        terms,
        verificationCode: verification.code,
        assurance,
      };

      const sha256Hash = await computeSha256Hex(payload);
      setSealed({
        agreementId,
        timestamp,
        sha256Hash,
        assurance,
        documentCheck: docCheckToUse.fileName ? docCheckToUse : null,
      });

      upsertVectorRecord({
        id: `agr-${agreementId}`,
        roomId,
        category: 'agreement',
        title: `Sealed Agreement ${agreementId}: ${workerName} (Worker) & ${employerName} (Employer)`,
        text: `${terms.workType} at ${terms.place}. Daily wage ${terms.dailyRate || 0} rupees for ${terms.days || 0} days. Total ${terms.totalExpectedPay || 0} rupees, advance ${terms.advance || 0}, payday ${terms.payday}. Sealed assurance ${assurance}.`,
        metadata: { tab: 'dashboard', agreementId },
      });
    },
    [
      agreementId,
      employerLang,
      employerName,
      roomId,
      terms,
      verification,
      workerLang,
      workerName,
    ]
  );

  useEffect(() => {
    if (currentStep === 'seal' && !sealed) {
      computeAndSeal(documentCheck);
    }
  }, [currentStep, sealed, computeAndSeal, documentCheck]);

  const loadScenario = (
    scenario: SampleScenario,
    goToStep: StepId = 'deal',
    suppressAutoGuide?: boolean
  ) => {
    stopSpeaking();
    isScenarioSeededRef.current = true;
    const nextId = `ZBN-2026-${scenario.dealCode}`;
    setAgreementId(nextId);
    setWorkerName(scenario.workerName);
    setEmployerName(scenario.employerName);
    setWorkerLang(scenario.workerLang);
    setEmployerLang(scenario.employerLang);
    setTranscript([
      {
        id: `preset-${Date.now()}`,
        speaker: 'employer',
        speakerName: scenario.employerName,
        language: scenario.workerLang,
        text: scenario.sampleDealHindi,
        timestamp: 'Just now',
      },
    ]);
    setTerms({ ...scenario.defaultTerms });
    setReadBack({
      workerConfirmed: null,
      employerConfirmed: null,
      voidReason: null,
    });
    setVerification({
      code: scenario.dealCode || makeRandomCode(),
      workerCodeMatched: false,
      employerCodeMatched: false,
      differentVoiceDemo: false,
      voiceMismatchBlocked: false,
    });
    setDocumentCheck({
      fileName: null,
      previewUrl: null,
      documentName: '',
      spokenName: scenario.workerName,
      matched: false,
    });
    setSealed(null);
    setCheckIns([...scenario.initialCheckIns]);
    setConsentLogs([]);
    setPaydayRecords([]);
    setPaydayDemoActive(false);
    setContractorClaimedRate(null);
    recomputeLedgerChain(
      scenario.initialLedger.map((l) => ({ ...l, agreementId: nextId })),
      `ZUBAAN-DRAFT-${nextId}`
    ).then(setLedger);
    setCaseNotes(scenario.sampleDealNote);
    emitRoomEvent('agreement_created', nextId);
    upsertVectorRecord({
      id: `agr-${nextId}`,
      roomId,
      category: 'agreement',
      title: `${scenario.title}: ${scenario.workerName} (Worker) & ${scenario.employerName} (Employer)`,
      text: `${scenario.sampleDealNote} ${scenario.defaultTerms.workType} at ${scenario.defaultTerms.place}. Rate ${scenario.defaultTerms.dailyRate} rupees/day for ${scenario.defaultTerms.days} days.`,
      metadata: { tab: 'dashboard', agreementId: nextId },
    });
    navigateTo(goToStep, scenario.defaultTerms, suppressAutoGuide);
  };

  const handleLoadExtendedPaydayDemo = async () => {
    stopSpeaking();
    isScenarioSeededRef.current = true;
    const demoId = 'ZBN-2026-8806';
    const demoTerms: AgreementTerms = {
      workType: 'Construction Masonry',
      place: 'OMR Sholinganallur, Chennai',
      dailyRate: 800,
      days: 6,
      advance: 1000,
      payday: 'Saturday',
      timings: '8:30 AM – 5:30 PM',
      totalExpectedPay: 4800,
    };
    const demoCheckIns: CheckInEntry[] = [
      ...Array.from({ length: 6 }, (_, idx) => ({
        id: `demo-day-${idx + 1}`,
        type: 'work' as const,
        dateLabel: `Day ${idx + 1}`,
        prompt: `Did Karthik work on Day ${idx + 1}?`,
        confirmed: true,
      })),
      {
        id: 'demo-adv-1000',
        type: 'payment' as const,
        dateLabel: 'Advance',
        prompt: 'Was ₹1,000 advance paid?',
        confirmed: true,
        amount: 1000,
      },
    ];
    const demoRawLedger: Omit<LedgerEntry, 'prevHash' | 'entryHash'>[] = [
      {
        id: 'demo-ldg-wage',
        agreementId: demoId,
        monthKey: '2026-12',
        dateLabel: '01–06 Dec 2026',
        createdAt: new Date().toISOString(),
        category: 'wage_earned',
        paymentMode: 'wage',
        amount: 4800,
        daysWorked: 6,
        dailyRate: 800,
        txReference: 'ZBN-WAGE-6D-800',
        note: '6 working days verified × ₹800/day',
        enteredBy: 'worker',
        workerConfirmed: true,
        employerConfirmed: true,
      },
      {
        id: 'demo-ldg-adv',
        agreementId: demoId,
        monthKey: '2026-12',
        dateLabel: '01 Dec 2026',
        createdAt: new Date().toISOString(),
        category: 'advance',
        paymentMode: 'advance',
        amount: 1000,
        txReference: 'ZBN-ADV-8806-01',
        note: 'Advance ₹1,000 confirmed',
        enteredBy: 'employer',
        workerConfirmed: true,
        employerConfirmed: true,
      },
    ];

    setAgreementId(demoId);
    setWorkerName('Karthik');
    setEmployerName('Murugan');
    setTerms(demoTerms);
    setReadBack({
      workerConfirmed: true,
      employerConfirmed: true,
      voidReason: null,
    });
    setSealed(null);
    setCheckIns(demoCheckIns);
    setPaydayRecords([]);
    setStartingBankBalance(1200);
    setContractorClaimedRate(600);
    setRequiredCertDays('90');
    setPaydayDemoActive(true);
    setCaseNotes(
      'Extended Demo: Contractor claimed ₹600/day (₹2,600 due), while record shows ₹800/day × 6 days − ₹1,000 advance = ₹3,800 due.'
    );
    const chained = await recomputeLedgerChain(
      demoRawLedger,
      `ZUBAAN-DRAFT-${demoId}`
    );
    setLedger(chained);
    setActiveFinanceTab('payday');
    await emitRoomEvent('agreement_created', demoId);
    await emitRoomEvent('confirmed_by_both', demoId);
    await emitRoomEvent('drift_caught', demoId);
    upsertVectorRecord({
      id: `agr-${demoId}`,
      roomId,
      category: 'ledger',
      title: `Payday Dispute Demo ${demoId}: Karthik (Worker) vs Murugan (Contractor)`,
      text: `800 rupees per day for 6 days masonry at OMR Sholinganallur minus 1000 advance equals 3800 rupees due vs contractor claimed 2600 rupees. Includes 90-day certificate and UPI receipt.`,
      metadata: { tab: 'payday', agreementId: demoId },
    });
    navigateTo('finance', demoTerms, true);
  };

  const handleRunPaydayDemoWalkthrough = async () => {
    const now = new Date();
    const nowIso = now.toISOString();
    const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}`;
    const upiEntryId = `demo-upi-3800-${Date.now()}`;
    const demoPaydayRecord: PaydayPaymentRecord = {
      id: `pday-demo-${Date.now()}`,
      agreementId,
      ledgerEntryId: upiEntryId,
      amountDue: 3800,
      amountPaid: 3800,
      mode: 'upi',
      referenceNumber: 'UPI-3800-OMR',
      referenceLabel: 'recorded, not verified',
      workerConfirmed: true,
      workerConfirmedAt: nowIso,
      employerConfirmed: true,
      employerConfirmedAt: nowIso,
      difference: 0,
      createdAt: nowIso,
    };
    setPaydayRecords([demoPaydayRecord]);
    setRequiredCertDays('90');

    const upiEntry: Omit<LedgerEntry, 'prevHash' | 'entryHash'> = {
      id: upiEntryId,
      agreementId,
      monthKey,
      dateLabel: 'Today',
      createdAt: nowIso,
      category: 'upi_payment',
      paymentMode: 'upi',
      amount: 3800,
      txReference: 'UPI-3800-OMR',
      note: 'Final ₹3,800 UPI settlement (recorded, not verified)',
      enteredBy: 'employer',
      workerConfirmed: true,
      workerConfirmedAt: nowIso,
      employerConfirmed: true,
      employerConfirmedAt: nowIso,
    };
    const updatedLedger = await applyLedgerUpdate([...ledger, upiEntry], agreementId);

    const updatedSummary = computeFinancialSummary(terms, checkIns, updatedLedger);
    const blob = buildProofOfEarningsPdfBlob({
      agreementId,
      workerName,
      employerName,
      terms,
      summary: updatedSummary,
      ledger: updatedLedger,
      sealed,
      historyRecords: savedAgreementsToHistoryRecords(
        savedAgreements,
        agreementId
      ),
      activeConsent: null,
    });
    triggerPdfDownload(blob, `Zubaan-Earnings-Proof-${agreementId}.pdf`);

    await emitRoomEvent('statement_generated', agreementId);
    await emitRoomEvent('certificate_generated', agreementId);
  };

  const resetFreshDeal = () => {
    stopSpeaking();
    isScenarioSeededRef.current = false;
    setLiveDealStarted(false);
    setAgreementId(makeAgreementId());
    setTranscript([]);
    setTerms({ ...EMPTY_TERMS });
    setReadBack({
      workerConfirmed: null,
      employerConfirmed: null,
      voidReason: null,
    });
    setVerification({
      code: makeRandomCode(),
      workerCodeMatched: false,
      employerCodeMatched: false,
      differentVoiceDemo: false,
      voiceMismatchBlocked: false,
    });
    setDocumentCheck({
      fileName: null,
      previewUrl: null,
      documentName: '',
      spokenName: workerName,
      matched: false,
    });
    setSealed(null);
    setCheckIns([]);
    setLedger([]);
    setConsentLogs([]);
    setPaydayRecords([]);
    setStartingBankBalance(0);
    setContractorClaimedRate(null);
    setPaydayDemoActive(false);
    setCaseNotes('');
    navigateTo('language');
  };

  const handleUpdateTerms = (updated: AgreementTerms) => {
    if (isScenarioSeededRef.current) {
      clearSimulatedWorkHistory();
    } else {
      setSealed(null);
      setReadBack({
        workerConfirmed: null,
        employerConfirmed: null,
        voidReason: null,
      });
    }
    setTerms(updated);
  };

  const handleExtractFromTranscript = () => {
    const combined = transcript.map((t) => t.text).join(' ');
    const parsed = extractTermsFromTranscript(combined);
    clearSimulatedWorkHistory();
    setTerms(parsed);
    setLiveDealStarted(true);
    emitRoomEvent('agreement_created', agreementId);
    upsertVectorRecord({
      id: `agr-${agreementId}`,
      roomId,
      category: 'agreement',
      title: `Spoken Deal ${agreementId}: ${employerName} (Employer) & ${workerName} (Worker)`,
      text: `${parsed.workType || 'Work'} at ${parsed.place || 'site'}. Daily wage ${parsed.dailyRate || 0} rupees for ${parsed.days || 0} days, advance ${parsed.advance || 0}, payday ${parsed.payday || ''}. Spoken: ${combined}`,
      metadata: { route: 'terms', agreementId },
    });
    navigateTo('terms', parsed);
  };

  const handleLiveUpdateDealTerms = (patch: LiveDealUpdate) => {
    const shouldStartFresh =
      !liveDealStarted && transcript.length === 0 && !sealed && !isConfirmed;
    const base: AgreementTerms = shouldStartFresh ? { ...EMPTY_TERMS } : { ...terms };

    if (patch.workType !== undefined) base.workType = patch.workType;
    if (patch.place !== undefined) base.place = patch.place;
    if (patch.dailyRate !== undefined) base.dailyRate = patch.dailyRate;
    if (patch.days !== undefined) base.days = patch.days;
    if (patch.advance !== undefined) base.advance = patch.advance;
    if (patch.payday !== undefined) base.payday = patch.payday;
    if (patch.timings !== undefined) base.timings = patch.timings;

    if (base.dailyRate && base.days) {
      base.totalExpectedPay = base.dailyRate * base.days;
    }

    if (shouldStartFresh) {
      clearSimulatedWorkHistory();
      emitRoomEvent('agreement_created', agreementId);
    } else {
      setSealed(null);
      setReadBack({
        workerConfirmed: null,
        employerConfirmed: null,
        voidReason: null,
      });
    }
    setTerms(base);
    setLiveDealStarted(true);

    if (patch.spokenSummary) {
      setTranscript((prev) => [
        ...prev,
        {
          id: `live-${Date.now()}`,
          speaker: 'employer',
          speakerName: employerName,
          language: workerLang,
          text: patch.spokenSummary as string,
          timestamp: 'Just now (Live)',
        },
      ]);
    }

    if (patch.openTermsScreen !== false) {
      navigateTo('terms', base, true);
    }
  };

  const copy = UI_COPY[workerLang] || UI_COPY.ta;
  const stepHeading = copy.stepTitles;

  const showSidebar =
    currentStep !== 'keypad' &&
    currentStep !== 'helper' &&
    currentStep !== 'finance' &&
    currentStep !== 'lab' &&
    currentStep !== 'impact' &&
    currentStep !== 'statement';

  const sidebarSpeech =
    workerLang === 'ta'
      ? `தொழிலாளர் ${workerName}, ஒப்பந்ததாரர் ${employerName}. இடம் ${terms.place || 'குறிப்பிடப்படவில்லை'}. தினக்கூலி ${terms.dailyRate || 0} ரூபாய், ${terms.days || 0} நாட்கள், மொத்த எதிர்பார்க்கப்படும் தொகை ${terms.totalExpectedPay || 0} ரூபாய்.`
      : workerLang === 'hi'
      ? `मज़दूर ${workerName}, ठेकेदार ${employerName}। जगह ${terms.place || 'नहीं भरी'}। रोज़ाना मजदूरी ${terms.dailyRate || 0} रुपये, ${terms.days || 0} दिन, कुल अनुमानित राशि ${terms.totalExpectedPay || 0} रुपये।`
      : `Worker ${workerName} and Employer ${employerName}. Site ${terms.place || 'not set'}. Daily rate ${terms.dailyRate || 0} rupees for ${terms.days || 0} days, expected total ${terms.totalExpectedPay || 0} rupees.`;

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence mode="wait">
        {!hasEnteredApp ? (
          <motion.div
            key="pre-launch-gate"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
          >
            <PreLaunchLanguageGate
              initialLang={workerLang}
              initialWorkerName={workerName}
              initialEmployerName={employerName}
              initialRole={activeRole}
              onEnterApp={handleEnterFromGate}
            />
          </motion.div>
        ) : (
          <motion.div
            key="main-app-shell"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#1A1D21]"
          >
        <ProgressHeader
          currentStep={currentStep}
          workerLang={workerLang}
          onNavigate={navigateTo}
          agreementId={agreementId}
          isVoid={isVoid}
          isSealed={Boolean(sealed)}
          autoVoice={autoVoice}
          onToggleAutoVoice={() => {
            if (autoVoice) stopSpeaking();
            setAutoVoice((prev) => !prev);
          }}
          showTour={showTour}
          onToggleTour={() => {
            stopSpeaking();
            setShowTour((prev) => !prev);
          }}
          showLiveVoice={showLiveVoice}
          onToggleLiveVoice={() => setShowLiveVoice((prev) => !prev)}
        />

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
          {showLiveVoice && (
            <GeminiLivePanel
              selectedLang={workerLang}
              activeRole={activeRole}
              workerName={workerName}
              employerName={employerName}
              onSwitchRole={(role) => setActiveRole(role)}
              onNavigateToScreen={(screen) => navigateTo(screen, undefined, true)}
              onChangeLanguage={(lang) => setWorkerLang(lang)}
              onUseSampleDeal={() =>
                loadScenario(SAMPLE_SCENARIOS[0], 'deal', true)
              }
              onUpdateDealTerms={handleLiveUpdateDealTerms}
              onConnectionChange={setLiveVoiceActive}
              compact
              onClose={() => {
                setLiveVoiceActive(false);
                setShowLiveVoice(false);
              }}
            />
          )}

          <div
            className={
              showSidebar
                ? 'grid grid-cols-1 lg:grid-cols-12 gap-8 items-start'
                : 'w-full'
            }
          >
            {/* Main Step Canvas */}
            <div className={showSidebar ? 'lg:col-span-8 space-y-6' : 'space-y-6'}>
              {showTour && (
                <VoiceNavigator
                  selectedLang={workerLang}
                  onSelectLang={(lang) => setWorkerLang(lang)}
                  onJumpToStep={(step) => navigateTo(step)}
                  onClose={() => setShowTour(false)}
                />
              )}

              {currentStep !== 'helper' &&
                currentStep !== 'keypad' &&
                currentStep !== 'finance' &&
                currentStep !== 'lab' &&
                currentStep !== 'impact' &&
                currentStep !== 'statement' && (
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    {currentStep === 'language' && (
                      <div className="text-xs font-bold text-amber-800">
                        {copy.positioningTagline}
                      </div>
                    )}
                    <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-stone-900">
                      {stepHeading[currentStep].title}
                    </h1>
                    <p className="text-sm sm:text-base text-stone-600">
                      {stepHeading[currentStep].subtitle}
                    </p>
                  </div>
                  <SpeakButton
                    text={STEP_VOICE_GUIDES[workerLang][currentStep]}
                    lang={workerLang}
                    speechKey={workerLang === 'ta' ? `step.${currentStep}` : undefined}
                    variant="primary"
                    label={copy.listen}
                    ariaLabel="Listen to this screen instructions"
                  />
                </div>
              )}

              <AnimatePresence mode="wait">
                <motion.div
                  key={currentStep}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                >

            {currentStep === 'language' && (
              <LanguageStep
                roomId={roomId}
                activeRole={activeRole}
                workerName={workerName}
                employerName={employerName}
                workerLang={workerLang}
                employerLang={employerLang}
                savedAgreements={savedAgreements}
                activeAgreementId={agreementId}
                onChangeActiveRole={setActiveRole}
                onChangeWorkerLang={setWorkerLang}
                onChangeEmployerLang={setEmployerLang}
                onChangeNames={(w, e) => {
                  setWorkerName(w);
                  setEmployerName(e);
                }}
                onLoadScenario={(sc) => loadScenario(sc, 'deal')}
                onLoadExtendedPaydayDemo={handleLoadExtendedPaydayDemo}
                onOpenFinanceTab={(tab) => {
                  setActiveFinanceTab(tab);
                  navigateTo('finance');
                }}
                onNavigateStep={(step) => navigateTo(step)}
                onLoadSaved={(rec) => applySavedRecord(rec)}
                onDeleteSaved={handleDeleteSaved}
                onNext={() => navigateTo('deal')}
              />
            )}

            {currentStep === 'deal' && (
              <DealStep
                roomId={roomId}
                agreementId={agreementId}
                activeRole={activeRole}
                workerName={workerName}
                employerName={employerName}
                workerLang={workerLang}
                employerLang={employerLang}
                transcript={transcript}
                onChangeActiveRole={setActiveRole}
                onAddEntry={(entry) => setTranscript((prev) => [...prev, entry])}
                onClearTranscript={() => setTranscript([])}
                onExtractTerms={handleExtractFromTranscript}
                onOpenFinanceTab={(tab) => {
                  setActiveFinanceTab(tab);
                  navigateTo('finance');
                }}
                onNavigateStep={(step) => navigateTo(step)}
              />
            )}

            {currentStep === 'terms' && (
              <TermsStep
                roomId={roomId}
                terms={terms}
                workerLang={workerLang}
                onUpdateTerms={handleUpdateTerms}
                onNext={() => navigateTo('readback')}
                onOpenFinanceTab={(tab) => {
                  setActiveFinanceTab(tab);
                  navigateTo('finance');
                }}
                onNavigateStep={(step) => navigateTo(step)}
                suppressAutoSpeak={liveVoiceActive}
              />
            )}

            {currentStep === 'readback' && (
              <ReadBackStep
                workerName={workerName}
                employerName={employerName}
                workerLang={workerLang}
                employerLang={employerLang}
                terms={terms}
                readBack={readBack}
                onUpdateReadBack={(next) => {
                  const wasBoth =
                    readBack.workerConfirmed === true &&
                    readBack.employerConfirmed === true;
                  const nowBoth =
                    next.workerConfirmed === true &&
                    next.employerConfirmed === true;
                  if (!wasBoth && nowBoth) {
                    emitRoomEvent('confirmed_by_both', agreementId);
                  }
                  setReadBack(next);
                }}
                onBackToTerms={() => navigateTo('terms')}
                onNext={() => navigateTo('verify')}
                onDriftCaught={() => emitRoomEvent('drift_caught', agreementId)}
              />
            )}

            {currentStep === 'verify' && (
              <VerifyStep
                workerName={workerName}
                employerName={employerName}
                workerLang={workerLang}
                employerLang={employerLang}
                verification={verification}
                onUpdateVerification={setVerification}
                onNext={() => {
                  setSealed(null);
                  navigateTo('seal');
                }}
              />
            )}

            {currentStep === 'seal' && (
              <SealStep
                workerName={workerName}
                employerName={employerName}
                workerLang={workerLang}
                employerLang={employerLang}
                terms={terms}
                sealed={sealed}
                documentCheck={documentCheck}
                onUpdateDocumentCheck={setDocumentCheck}
                onSealNow={(docCheck) => computeAndSeal(docCheck)}
                onGoToCheckIn={() => navigateTo('checkin')}
                onGoToFinance={() => navigateTo('finance')}
                onOpenFinanceTab={(tab) => {
                  setActiveFinanceTab(tab);
                  navigateTo('finance');
                }}
              />
            )}

            {currentStep === 'checkin' && (
              <CheckInStep
                workerName={workerName}
                workerLang={workerLang}
                terms={terms}
                checkIns={checkIns}
                confirmedDaysOverride={financeSummary.loggedDaysWorked}
                settledTotal={financeSummary.totalSettled}
                onAddCheckIn={(entry) => {
                  isScenarioSeededRef.current = false;
                  setCheckIns((prev) => [...prev, entry]);
                  if (
                    entry.type === 'payment' &&
                    entry.confirmed &&
                    entry.amount &&
                    entry.amount > 0
                  ) {
                    const now = new Date();
                    const nowIso = now.toISOString();
                    const monthKey = `${now.getFullYear()}-${String(
                      now.getMonth() + 1
                    ).padStart(2, '0')}`;
                    const paymentLedgerEntry: Omit<
                      LedgerEntry,
                      'prevHash' | 'entryHash'
                    > = {
                      id: `ldg-chk-${Date.now()}`,
                      agreementId,
                      monthKey,
                      dateLabel: entry.dateLabel,
                      createdAt: nowIso,
                      category: 'cash_payment',
                      paymentMode: 'cash',
                      amount: entry.amount,
                      txReference: `ZBN-CHK-${String(Date.now()).slice(-4)}`,
                      note: entry.prompt,
                      enteredBy: 'worker',
                      workerConfirmed: true,
                      workerConfirmedAt: nowIso,
                      employerConfirmed: true,
                      employerConfirmedAt: nowIso,
                    };
                    applyLedgerUpdate([...ledger, paymentLedgerEntry]);
                  }
                }}
                onGoToDispute={() => navigateTo('dispute')}
                onOpenFinance={() => navigateTo('finance')}
                onOpenFinanceTab={(tab) => {
                  setActiveFinanceTab(tab);
                  navigateTo('finance');
                }}
              />
            )}

            {currentStep === 'dispute' && (
              <DisputeStep
                workerName={workerName}
                employerName={employerName}
                workerLang={workerLang}
                employerLang={employerLang}
                terms={terms}
                checkIns={checkIns}
                settledTotal={financeSummary.totalSettled}
                financeSummary={financeSummary}
                onGoToHelper={() => navigateTo('helper')}
                onOpenFinance={() => navigateTo('finance')}
                onDisputeOpened={() => emitRoomEvent('dispute_opened', agreementId)}
                onResolvedByReplay={() =>
                  emitRoomEvent('dispute_resolved_by_replay', agreementId)
                }
                onEscalateToHelper={() =>
                  emitRoomEvent('dispute_escalated', agreementId)
                }
              />
            )}

            {currentStep === 'finance' && (
              <FinanceHub
                roomId={roomId}
                roomEvents={roomEvents}
                activeTab={activeFinanceTab}
                onChangeActiveTab={setActiveFinanceTab}
                agreementId={agreementId}
                workerName={workerName}
                employerName={employerName}
                workerLang={workerLang}
                terms={terms}
                checkIns={checkIns}
                ledger={ledger}
                sealed={sealed}
                isConfirmed={isConfirmed}
                savedAgreements={savedAgreements}
                consentLogs={consentLogs}
                paydayRecords={paydayRecords}
                startingBankBalance={startingBankBalance}
                onChangeStartingBankBalance={setStartingBankBalance}
                contractorClaimedRate={contractorClaimedRate}
                onChangeContractorClaimedRate={setContractorClaimedRate}
                requiredCertDays={requiredCertDays}
                onChangeRequiredCertDays={setRequiredCertDays}
                coverChecked={coverChecked}
                onMarkCoverChecked={() => setCoverChecked(true)}
                lenderLinks={lenderLinks}
                onLenderLinkCreated={(link) => {
                  setLenderLinks((prev) => [link, ...prev]);
                  refreshRoomState();
                }}
                onRefreshLenderLinks={refreshRoomState}
                onOpenStatementToken={(tok) =>
                  navigateTo('statement', undefined, true, tok)
                }
                paydayDemoActive={paydayDemoActive}
                onLoadExtendedPaydayDemo={handleLoadExtendedPaydayDemo}
                onRunPaydayDemoWalkthrough={handleRunPaydayDemoWalkthrough}
                onAddLedgerEntry={handleAddLedgerEntry}
                onConfirmLedgerEntry={handleConfirmLedgerEntry}
                onDisputeLedgerEntry={handleDisputeLedgerEntry}
                onSimulateConflict={handleSimulateConflict}
                onResolveDisputedEntry={handleResolveDisputedEntry}
                onRecordPaydayPayment={handleRecordPaydayPayment}
                onConfirmPaydayRecord={handleConfirmPaydayRecord}
                onGrantConsent={(rec) =>
                  setConsentLogs((prev) => [rec, ...prev])
                }
                onRevokeConsent={(id) =>
                  setConsentLogs((prev) =>
                    prev.map((c) => (c.id === id ? { ...c, revoked: true } : c))
                  )
                }
                onLoadConstructionDemo={() =>
                  loadScenario(SAMPLE_SCENARIOS[0], 'finance', true)
                }
                onOpenIvrSimulation={() => navigateTo('keypad')}
                onOpenHelperDesk={() => navigateTo('helper')}
                onJumpToDeal={() => navigateTo('deal')}
                onStatementGenerated={() =>
                  emitRoomEvent('statement_generated', agreementId)
                }
                onCertificateGenerated={() =>
                  emitRoomEvent('certificate_generated', agreementId)
                }
              />
            )}

            {currentStep === 'helper' && (
              <HelperView
                workerName={workerName}
                employerName={employerName}
                workerLang={workerLang}
                employerLang={employerLang}
                terms={terms}
                sealed={sealed}
                checkIns={checkIns}
                financeSummary={financeSummary}
                caseNotes={caseNotes}
                onChangeCaseNotes={setCaseNotes}
              />
            )}

            {currentStep === 'keypad' && (
              <KeypadMode
                agreementId={agreementId}
                verificationCode={verification.code}
                workerName={workerName}
                employerName={employerName}
                workerLang={workerLang}
                terms={terms}
                checkIns={checkIns}
                ledger={ledger}
                savedAgreements={savedAgreements}
                onConfirmPendingEntry={(entryId) =>
                  handleConfirmLedgerEntry(entryId, 'worker')
                }
              />
            )}

            {currentStep === 'impact' && (
              <ImpactPage
                roomId={roomId}
                roomEvents={roomEvents}
                workerLang={workerLang}
                onRefreshEvents={refreshRoomState}
              />
            )}

            {currentStep === 'statement' && statementToken && (
              <StatementViewerPage
                token={statementToken}
                workerLang={workerLang}
                onBackToApp={() => navigateTo('finance', undefined, true, null)}
              />
            )}

                </motion.div>
              </AnimatePresence>

              {/* Mobile-accessible mode & reset links */}
              {showSidebar && (
                <div className="lg:hidden pt-4 border-t border-stone-200 grid grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => navigateTo('finance')}
                    className="min-h-[56px] rounded-2xl bg-stone-900 text-white font-bold text-xs flex items-center justify-center gap-1.5 px-2"
                  >
                    <Wallet className="w-4 h-4" />
                    <span>{copy.wageLedgerNav}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('helper')}
                    className="min-h-[56px] rounded-2xl border border-stone-300 bg-white text-stone-900 font-bold text-xs flex items-center justify-center gap-1.5 px-2"
                  >
                    <Scale className="w-4 h-4" />
                    <span>{copy.helperView}</span>
                  </button>
                  <button
                    type="button"
                    onClick={resetFreshDeal}
                    className="min-h-[56px] rounded-2xl border border-stone-300 bg-white text-stone-900 font-bold text-xs flex items-center justify-center gap-1.5 px-2"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>{copy.freshDeal}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Desktop Witness Summary Sidebar */}
            {showSidebar && (
              <aside className="hidden lg:block lg:col-span-4 sticky top-24 space-y-4">
                <div className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)] space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular text-xs font-bold text-stone-500">
                      {agreementId}
                    </span>
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs font-extrabold ${
                          isVoid
                            ? 'text-red-700'
                            : sealed
                            ? 'text-emerald-800'
                            : 'text-amber-800'
                        }`}
                      >
                        {isVoid ? 'Void' : sealed ? 'Sealed' : 'In Progress'}
                      </span>
                      <SpeakButton
                        text={sidebarSpeech}
                        lang={workerLang}
                        speechKey={workerLang === 'ta' ? 'sidebar.summary' : undefined}
                        speechParams={{
                          workerName,
                          employerName,
                          place: terms.place,
                          dailyRate: terms.dailyRate,
                          days: terms.days,
                          totalExpectedPay: terms.totalExpectedPay,
                        }}
                        variant="pill"
                        ariaLabel="Read deal summary sidebar aloud"
                      />
                    </div>
                  </div>

                  <div className="space-y-2 border-t border-stone-100 pt-3 text-sm">
                    <div className="flex justify-between">
                      <span className="text-stone-500">{copy.workerLabel}</span>
                      <span className="font-bold text-stone-900">
                        {workerName} · {LANGUAGES[workerLang].nativeName}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-stone-500">{copy.employerLabel}</span>
                      <span className="font-bold text-stone-900">
                        {employerName} · {LANGUAGES[employerLang].nativeName}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-stone-500">Place</span>
                      <span className="font-bold text-stone-900 text-right truncate">
                        {terms.place || '—'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-stone-500">Rate &amp; Days</span>
                      <span className="font-bold text-stone-900 tabular-nums">
                        {terms.dailyRate ? `₹${terms.dailyRate}/day` : '—'}
                        {terms.days ? ` · ${terms.days}d` : ''}
                      </span>
                    </div>
                    {terms.timings && (
                      <div className="flex justify-between gap-2">
                        <span className="text-stone-500">Timings</span>
                        <span className="font-bold text-stone-900 text-right">
                          {terms.timings}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-stone-500">Expected Total</span>
                      <span className="font-extrabold text-stone-900 tabular-nums">
                        {terms.totalExpectedPay
                          ? `₹${terms.totalExpectedPay.toLocaleString('en-IN')}`
                          : '—'}
                      </span>
                    </div>
                  </div>

                  {currentStep !== 'language' && (
                    <div className="border-t border-stone-100 pt-3 space-y-2">
                      <div className="text-xs font-bold text-stone-500">
                        {copy.demoScenariosHeading}
                      </div>
                      {SAMPLE_SCENARIOS.map((sc) => (
                        <button
                          key={sc.id}
                          type="button"
                          onClick={() => loadScenario(sc, 'deal')}
                          className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-stone-200 hover:border-amber-500 bg-[#FAF8F4] text-left transition-colors"
                        >
                          <div className="text-xs font-extrabold text-stone-900 truncate">
                            {sc.title}
                          </div>
                          <div className="text-[11px] text-stone-600 truncate">
                            {sc.subtitle}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {currentStep !== 'language' && savedAgreements.length > 0 && (
                    <div className="border-t border-stone-100 pt-3 space-y-2">
                      <div className="text-xs font-bold text-emerald-800">
                        {copy.savedOnDevice}
                      </div>
                      <div className="space-y-1.5 max-h-[140px] overflow-y-auto">
                        {savedAgreements.map((rec) => (
                          <button
                            key={rec.agreementId}
                            type="button"
                            onClick={() => applySavedRecord(rec)}
                            className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-left transition-colors ${
                              rec.agreementId === agreementId
                                ? 'border-emerald-600 bg-emerald-50'
                                : 'border-stone-200 hover:border-stone-300 bg-white'
                            }`}
                          >
                            <div className="text-xs font-extrabold text-stone-900 truncate">
                              {rec.workerName} &amp; {rec.employerName}
                            </div>
                            <div className="text-[11px] text-stone-600 truncate">
                              {rec.agreementId} · {rec.status === 'sealed' ? 'Sealed' : 'Confirmed'}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Live FinTech Ledger Position & Downstream Services */}
                  <div className="border-t border-stone-100 pt-3 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-stone-500">
                        {workerLang === 'ta'
                          ? 'FinTech கணக்கு நிலை'
                          : workerLang === 'hi'
                          ? 'फाइनेंस खाता स्थिति'
                          : 'FinTech Ledger Position'}
                      </span>
                      <span className="font-mono-tabular font-bold text-stone-700">
                        {financeSummary.confirmedDaysWorked}d
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 text-center tabular-nums">
                      <div className="rounded-lg bg-[#FAF8F4] border border-stone-200/80 px-2 py-1.5">
                        <div className="text-[10px] text-stone-500">Earned</div>
                        <div className="text-xs font-extrabold text-stone-900">
                          {formatRupees(financeSummary.totalEarned)}
                        </div>
                      </div>
                      <div className="rounded-lg bg-[#FAF8F4] border border-stone-200/80 px-2 py-1.5">
                        <div className="text-[10px] text-stone-500">Paid</div>
                        <div className="text-xs font-extrabold text-emerald-800">
                          {formatRupees(financeSummary.totalSettled)}
                        </div>
                      </div>
                      <div className="rounded-lg bg-[#FAF8F4] border border-stone-200/80 px-2 py-1.5">
                        <div className="text-[10px] text-stone-500">Due</div>
                        <div className="text-xs font-extrabold text-amber-900">
                          {formatRupees(financeSummary.remainingBalance)}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        {
                          tab: 'payday' as FinanceTabId,
                          icon: Landmark,
                          label:
                            workerLang === 'ta'
                              ? 'சம்பளம் & வங்கி'
                              : workerLang === 'hi'
                              ? 'पे-डे / बैंक'
                              : 'Payday / Bank',
                          done: paydayRecords.some(
                            (r) => r.workerConfirmed && r.employerConfirmed
                          ),
                        },
                        {
                          tab: 'lender' as FinanceTabId,
                          icon: Link2,
                          label:
                            workerLang === 'ta'
                              ? 'கடன் (Loans)'
                              : workerLang === 'hi'
                              ? 'ऋण (Loans)'
                              : 'Loan Proof',
                          done:
                            lenderLinks.some((l) => !l.revoked) ||
                            roomEvents.some((e) => e.type === 'lender_link_created'),
                        },
                        {
                          tab: 'certificate' as FinanceTabId,
                          icon: Award,
                          label:
                            workerLang === 'ta'
                              ? 'நல சான்றிதழ்'
                              : workerLang === 'hi'
                              ? 'प्रमाणपत्र'
                              : 'Welfare Cert',
                          done: roomEvents.some(
                            (e) => e.type === 'certificate_generated'
                          ),
                        },
                        {
                          tab: 'cover' as FinanceTabId,
                          icon: ShieldPlus,
                          label:
                            workerLang === 'ta'
                              ? 'காப்பீடு (Cover)'
                              : workerLang === 'hi'
                              ? 'बीमा (PMSBY)'
                              : 'PMSBY Cover',
                          done: coverChecked,
                        },
                      ].map((svc) => {
                        const Icon = svc.icon;
                        return (
                          <button
                            key={svc.tab}
                            type="button"
                            onClick={() => {
                              setActiveFinanceTab(svc.tab);
                              navigateTo('finance');
                            }}
                            className={`min-h-[38px] px-2.5 py-1.5 rounded-lg border text-left flex items-center justify-between gap-1 text-[11px] font-bold transition-colors ${
                              svc.done
                                ? 'border-emerald-300 bg-emerald-50/70 text-emerald-950'
                                : 'border-stone-200 bg-white hover:border-amber-500 text-stone-800'
                            }`}
                          >
                            <span className="flex items-center gap-1.5 min-w-0">
                              <Icon className="w-3.5 h-3.5 text-amber-800 shrink-0" />
                              <span className="truncate">{svc.label}</span>
                            </span>
                            {svc.done && (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => navigateTo('finance')}
                      className="w-full min-h-[46px] px-3.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-extrabold flex items-center justify-between gap-2"
                    >
                      <span className="flex items-center gap-2">
                        <Wallet className="w-4 h-4 text-amber-400" />
                        <span>{copy.wageLedgerNav}</span>
                      </span>
                      <span className="tabular-nums text-amber-400">
                        Due {formatRupees(financeSummary.remainingBalance)}
                      </span>
                    </button>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => navigateTo('helper')}
                        className="min-h-[42px] rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-900 text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        <Scale className="w-3.5 h-3.5" />
                        <span>{copy.helperView}</span>
                      </button>
                      <button
                        type="button"
                        onClick={resetFreshDeal}
                        className="min-h-[42px] rounded-xl border border-stone-200 hover:bg-stone-100 text-stone-700 text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{copy.freshDeal}</span>
                      </button>
                    </div>
                  </div>

                  <p className="text-[11px] text-stone-500 leading-relaxed border-t border-stone-100 pt-3">
                    Zubaan is an evidence layer. Banks, insurers, welfare boards and lenders do the regulated work.
                  </p>
                </div>
              </aside>
            )}
          </div>
        </main>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
