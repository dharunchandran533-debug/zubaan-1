import {
  AgreementTerms,
  CheckInEntry,
  DiscrepancyItem,
  FinancialSummary,
  HistoricalWorkerRecord,
  LedgerEntry,
  MonthlyTrendPoint,
  SealedEvidence,
} from '../types';
import { computeSha256Hex } from './crypto';
import { StoredAgreementRecord } from './db';

export function formatRupees(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function getMonthKeyFromDate(date: Date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [yr, mo] = monthKey.split('-').map(Number);
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  return months[(mo || 1) - 1] ? `${months[(mo || 1) - 1]} ${yr}` : monthKey;
}

export function buildLedgerPayloadForHash(
  entry: Omit<LedgerEntry, 'prevHash' | 'entryHash'>,
  prevHash: string
) {
  return {
    id: entry.id,
    agreementId: entry.agreementId,
    monthKey: entry.monthKey,
    dateLabel: entry.dateLabel,
    createdAt: entry.createdAt,
    category: entry.category,
    paymentMode: entry.paymentMode,
    amount: entry.amount,
    daysWorked: entry.daysWorked ?? null,
    dailyRate: entry.dailyRate ?? null,
    txReference: entry.txReference,
    note: entry.note,
    enteredBy: entry.enteredBy,
    workerConfirmed: entry.workerConfirmed,
    workerConfirmedAt: entry.workerConfirmedAt ?? null,
    employerConfirmed: entry.employerConfirmed,
    employerConfirmedAt: entry.employerConfirmedAt ?? null,
    disputed: Boolean(entry.disputed),
    disputeNote: entry.disputeNote ?? null,
    workerReportedAmount: entry.workerReportedAmount ?? null,
    prevHash,
  };
}

export async function recomputeLedgerChain(
  entries: Omit<LedgerEntry, 'prevHash' | 'entryHash'>[],
  genesisHash: string
): Promise<LedgerEntry[]> {
  let prev = genesisHash || 'ZUBAAN-GENESIS-HASH';
  const chained: LedgerEntry[] = [];

  for (const item of entries) {
    const payload = buildLedgerPayloadForHash(item, prev);
    const entryHash = await computeSha256Hex(payload);
    chained.push({
      ...item,
      prevHash: prev,
      entryHash,
    });
    prev = entryHash;
  }

  return chained;
}

export async function verifyLedgerChain(
  entries: LedgerEntry[],
  genesisHash: string
): Promise<{ valid: boolean; brokenIndex: number | null }> {
  let expectedPrev = genesisHash || 'ZUBAAN-GENESIS-HASH';

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (entry.prevHash !== expectedPrev) {
      return { valid: false, brokenIndex: i };
    }
    const recomputed = await computeSha256Hex(
      buildLedgerPayloadForHash(entry, expectedPrev)
    );
    if (entry.entryHash !== recomputed) {
      return { valid: false, brokenIndex: i };
    }
    expectedPrev = entry.entryHash;
  }

  return { valid: true, brokenIndex: null };
}

export function isLedgerEntryConfirmed(entry: LedgerEntry): boolean {
  return Boolean(entry.workerConfirmed && entry.employerConfirmed && !entry.disputed);
}

export function computeFinancialSummary(
  terms: AgreementTerms,
  checkIns: CheckInEntry[],
  ledger: LedgerEntry[]
): FinancialSummary {
  const dailyRate = terms.dailyRate ?? 0;
  const agreedDays = terms.days ?? 0;
  const totalAgreed = terms.totalExpectedPay ?? dailyRate * agreedDays;

  // Count confirmed daily work check-ins or mutually confirmed wage ledger days
  const workCheckInDays = checkIns.filter(
    (c) => c.type === 'work' && c.confirmed
  ).length;
  const confirmedLedgerDays = ledger
    .filter((l) => l.category === 'wage_earned' && isLedgerEntryConfirmed(l))
    .reduce((sum, l) => sum + (l.daysWorked || 0), 0);

  const loggedDaysWorked = Math.max(workCheckInDays, confirmedLedgerDays);
  const usingAgreedDaysFallback = loggedDaysWorked === 0 && agreedDays > 0;
  const confirmedDaysWorked = usingAgreedDaysFallback
    ? agreedDays
    : loggedDaysWorked;

  // Sum mutually confirmed wage entries if explicitly logged; otherwise dailyRate * confirmedDaysWorked
  const confirmedWageEntriesAmount = ledger
    .filter((l) => l.category === 'wage_earned' && isLedgerEntryConfirmed(l))
    .reduce((sum, l) => sum + l.amount, 0);

  const totalEarned =
    !usingAgreedDaysFallback &&
    confirmedWageEntriesAmount > 0 &&
    confirmedLedgerDays >= workCheckInDays
      ? confirmedWageEntriesAmount
      : confirmedDaysWorked * dailyRate;

  let advancePaid = 0;
  let cashPaid = 0;
  let upiPaid = 0;
  let deductions = 0;
  let pendingCashConfirmation = 0;
  let pendingUpiConfirmation = 0;
  let pendingTotalConfirmation = 0;
  let hasExplicitAdvanceEntry = false;
  let hasExplicitCashOrUpiEntry = false;

  for (const item of ledger) {
    if (item.category === 'wage_earned') continue;
    if (item.category === 'advance') hasExplicitAdvanceEntry = true;
    if (item.category === 'cash_payment' || item.category === 'upi_payment') {
      hasExplicitCashOrUpiEntry = true;
    }

    if (isLedgerEntryConfirmed(item)) {
      if (item.category === 'advance') advancePaid += item.amount;
      else if (item.category === 'cash_payment') cashPaid += item.amount;
      else if (item.category === 'upi_payment') upiPaid += item.amount;
      else if (item.category === 'deduction') deductions += item.amount;
    } else if (!item.disputed) {
      pendingTotalConfirmation += item.amount;
      if (item.category === 'cash_payment') pendingCashConfirmation += item.amount;
      if (item.category === 'upi_payment') pendingUpiConfirmation += item.amount;
    }
  }

  // Reflect spoken/entered deal advance until explicit advance ledger entries override it
  if (!hasExplicitAdvanceEntry && (terms.advance ?? 0) > 0) {
    advancePaid = terms.advance ?? 0;
  }

  // Fallback if user tracked check-in payments without ledger payment items
  if (!hasExplicitCashOrUpiEntry) {
    const checkInPaid = checkIns
      .filter((c) => c.type === 'payment' && c.confirmed)
      .reduce((sum, c) => sum + (c.amount || 0), 0);
    cashPaid = checkInPaid;
  }

  const totalSettled = advancePaid + cashPaid + upiPaid + deductions;
  const remainingBalance = Math.max(0, totalEarned - totalSettled);

  return {
    totalAgreed,
    confirmedDaysWorked,
    loggedDaysWorked,
    usingAgreedDaysFallback,
    dailyRate,
    totalEarned,
    advancePaid,
    cashPaid,
    upiPaid,
    deductions,
    totalSettled,
    pendingCashConfirmation,
    pendingUpiConfirmation,
    pendingTotalConfirmation,
    remainingBalance,
  };
}

export function detectFinancialDiscrepancies(
  terms: AgreementTerms,
  checkIns: CheckInEntry[],
  ledger: LedgerEntry[]
): DiscrepancyItem[] {
  const summary = computeFinancialSummary(terms, checkIns, ledger);
  const items: DiscrepancyItem[] = [];

  // 1. Conflicting / Disputed entries reported by worker vs contractor
  for (const entry of ledger) {
    if (entry.disputed) {
      const workerAmt = entry.workerReportedAmount ?? 0;
      const diff = Math.abs(entry.amount - workerAmt);
      items.push({
        id: `disc-conflict-${entry.id}`,
        severity: 'alert',
        title: `Amount Conflict on ${entry.dateLabel} (${entry.txReference})`,
        explanation:
          entry.disputeNote ||
          `Contractor logged ${formatRupees(entry.amount)}, whereas worker reported ${formatRupees(workerAmt)}. Both parties notified to review and re-confirm.`,
        expectedAmount: entry.amount,
        recordedAmount: workerAmt,
        differenceAmount: diff,
        notifyParties: true,
        entryId: entry.id,
      });
    } else if (!isLedgerEntryConfirmed(entry)) {
      const waitingFor = !entry.workerConfirmed ? 'Worker' : 'Contractor';
      items.push({
        id: `disc-pending-${entry.id}`,
        severity: 'warning',
        title: `Awaiting ${waitingFor} Confirmation (${entry.txReference})`,
        explanation: `${formatRupees(entry.amount)} (${entry.paymentMode.toUpperCase()}) is excluded from confirmed paid balance until both parties confirm.`,
        expectedAmount: entry.amount,
        recordedAmount: 0,
        differenceAmount: entry.amount,
        notifyParties: true,
        entryId: entry.id,
      });
    }
  }

  // 2. Compare agreed advance vs recorded advance
  const agreedAdvance = terms.advance ?? 0;
  if (summary.advancePaid !== agreedAdvance && (agreedAdvance > 0 || summary.advancePaid > 0)) {
    const diff = summary.advancePaid - agreedAdvance;
    items.push({
      id: 'disc-advance-diff',
      severity: 'warning',
      title: 'Advance Differs from Spoken Agreement',
      explanation: `Agreed advance was ${formatRupees(agreedAdvance)}, while confirmed advance recorded in ledger is ${formatRupees(summary.advancePaid)}.`,
      expectedAmount: agreedAdvance,
      recordedAmount: summary.advancePaid,
      differenceAmount: Math.abs(diff),
      notifyParties: true,
    });
  }

  // 3. Compare worked vs agreed days/wages
  if (summary.totalAgreed > 0 && summary.totalEarned < summary.totalAgreed) {
    const gap = summary.totalAgreed - summary.totalEarned;
    items.push({
      id: 'disc-agreed-vs-earned',
      severity: 'info',
      title: 'Agreed Contract vs. Earned-to-Date Difference',
      explanation: `Agreed contract is ${formatRupees(summary.totalAgreed)} (${terms.days ?? 0} days). Wages earned for ${summary.confirmedDaysWorked} confirmed days equal ${formatRupees(summary.totalEarned)}.`,
      expectedAmount: summary.totalAgreed,
      recordedAmount: summary.totalEarned,
      differenceAmount: gap,
      notifyParties: false,
    });
  }

  // 4. Unpaid / Remaining Wage Balance
  if (summary.remainingBalance > 0) {
    items.push({
      id: 'disc-balance-due',
      severity: 'warning',
      title: `Outstanding Balance Due: ${formatRupees(summary.remainingBalance)}`,
      explanation: `Earned ${formatRupees(summary.totalEarned)} minus confirmed settlements ${formatRupees(summary.totalSettled)} (Advance ${formatRupees(summary.advancePaid)} + Cash ${formatRupees(summary.cashPaid)} + UPI ${formatRupees(summary.upiPaid)}${summary.deductions > 0 ? ` + Deductions ${formatRupees(summary.deductions)}` : ''}) leaves ${formatRupees(summary.remainingBalance)} unpaid.`,
      expectedAmount: summary.totalEarned,
      recordedAmount: summary.totalSettled,
      differenceAmount: summary.remainingBalance,
      notifyParties: true,
    });
  }

  return items;
}

function resolveAgreementMonthKey(
  ledger: LedgerEntry[],
  fallbackTimestamp?: number
): string {
  for (let i = ledger.length - 1; i >= 0; i--) {
    if (ledger[i].monthKey && /^\d{4}-\d{2}$/.test(ledger[i].monthKey)) {
      return ledger[i].monthKey;
    }
  }
  return getMonthKeyFromDate(
    fallbackTimestamp ? new Date(fallbackTimestamp) : new Date()
  );
}

export function buildMonthlyTrends(
  activeSummary: FinancialSummary,
  activeLedger: LedgerEntry[],
  savedAgreements: StoredAgreementRecord[],
  activeAgreementId: string
): MonthlyTrendPoint[] {
  const byMonth = new Map<string, MonthlyTrendPoint>();

  const addToMonth = (
    monthKey: string,
    summary: FinancialSummary
  ) => {
    const existing = byMonth.get(monthKey) || {
      monthKey,
      label: formatMonthLabel(monthKey),
      earned: 0,
      cash: 0,
      upi: 0,
      advance: 0,
      outstanding: 0,
      daysWorked: 0,
    };
    existing.earned += summary.totalEarned;
    existing.cash += summary.cashPaid;
    existing.upi += summary.upiPaid;
    existing.advance += summary.advancePaid;
    existing.outstanding += summary.remainingBalance;
    existing.daysWorked += summary.confirmedDaysWorked;
    byMonth.set(monthKey, existing);
  };

  // Merge real saved IndexedDB records (excluding active which is summed directly)
  for (const rec of savedAgreements) {
    if (rec.agreementId === activeAgreementId) continue;
    const recLedger = rec.ledger || [];
    const recSummary = computeFinancialSummary(
      rec.terms,
      rec.checkIns,
      recLedger
    );
    if (
      recSummary.totalEarned === 0 &&
      recSummary.totalSettled === 0 &&
      recSummary.confirmedDaysWorked === 0
    ) {
      continue;
    }
    const mk = resolveAgreementMonthKey(recLedger, rec.updatedAt);
    addToMonth(mk, recSummary);
  }

  // Merge active agreement based on its real ledger entries or current month
  const hasActiveValues =
    activeSummary.totalEarned > 0 ||
    activeSummary.totalSettled > 0 ||
    activeSummary.confirmedDaysWorked > 0 ||
    activeSummary.totalAgreed > 0;

  if (hasActiveValues) {
    const activeMonthKeys = Array.from(
      new Set(
        activeLedger
          .filter((l) => l.monthKey && /^\d{4}-\d{2}$/.test(l.monthKey))
          .map((l) => l.monthKey)
      )
    );

    if (activeMonthKeys.length > 1) {
      // Split across actual months when active ledger spans multiple months
      for (const mk of activeMonthKeys) {
        const monthEntries = activeLedger.filter(
          (l) => l.monthKey === mk && isLedgerEntryConfirmed(l)
        );
        const daysWorked = monthEntries
          .filter((l) => l.category === 'wage_earned')
          .reduce((s, l) => s + (l.daysWorked || 0), 0);
        const earned = monthEntries
          .filter((l) => l.category === 'wage_earned')
          .reduce((s, l) => s + l.amount, 0);
        const cash = monthEntries
          .filter((l) => l.category === 'cash_payment')
          .reduce((s, l) => s + l.amount, 0);
        const upi = monthEntries
          .filter((l) => l.category === 'upi_payment')
          .reduce((s, l) => s + l.amount, 0);
        const advance = monthEntries
          .filter((l) => l.category === 'advance')
          .reduce((s, l) => s + l.amount, 0);
        const deductions = monthEntries
          .filter((l) => l.category === 'deduction')
          .reduce((s, l) => s + l.amount, 0);
        const existing = byMonth.get(mk) || {
          monthKey: mk,
          label: formatMonthLabel(mk),
          earned: 0,
          cash: 0,
          upi: 0,
          advance: 0,
          outstanding: 0,
          daysWorked: 0,
        };
        existing.earned += earned;
        existing.cash += cash;
        existing.upi += upi;
        existing.advance += advance;
        existing.outstanding += Math.max(
          0,
          earned - (cash + upi + advance + deductions)
        );
        existing.daysWorked += daysWorked;
        byMonth.set(mk, existing);
      }
    } else {
      const activeKey = resolveAgreementMonthKey(activeLedger);
      addToMonth(activeKey, activeSummary);
    }
  }

  return Array.from(byMonth.values()).sort((a, b) =>
    a.monthKey.localeCompare(b.monthKey)
  );
}

export function savedAgreementsToHistoryRecords(
  savedAgreements: StoredAgreementRecord[],
  excludeAgreementId?: string
): HistoricalWorkerRecord[] {
  return savedAgreements
    .filter((rec) => rec.agreementId !== excludeAgreementId)
    .map((rec) => {
      const recLedger = rec.ledger || [];
      const recSummary = computeFinancialSummary(
        rec.terms,
        rec.checkIns,
        recLedger
      );
      const monthKey = resolveAgreementMonthKey(recLedger, rec.updatedAt);
      return {
        agreementId: rec.agreementId,
        monthKey,
        monthLabel: formatMonthLabel(monthKey),
        workerName: rec.workerName,
        employerName: rec.employerName,
        workType: rec.terms.workType || 'Work Agreement',
        place: rec.terms.place || 'Worksite',
        dailyRate: recSummary.dailyRate,
        daysAgreed: rec.terms.days ?? recSummary.confirmedDaysWorked,
        daysWorked: recSummary.confirmedDaysWorked,
        advance: recSummary.advancePaid,
        cashPaid: recSummary.cashPaid,
        upiPaid: recSummary.upiPaid,
        deductions: recSummary.deductions,
        assurance: rec.sealed?.assurance || 'Basic',
        verifiedStatus: rec.sealed ? 'Sealed' : 'Confirmed',
        sha256Hash:
          rec.sealed?.sha256Hash ||
          recLedger[recLedger.length - 1]?.entryHash ||
          'Local IndexedDB',
      };
    });
}

export function countVerifiedAgreements(
  sealed: SealedEvidence | null,
  isConfirmed: boolean,
  savedAgreements: StoredAgreementRecord[],
  activeAgreementId: string
): number {
  const uniqueIds = new Set<string>();
  for (const rec of savedAgreements) {
    if (rec.status === 'sealed' || rec.status === 'confirmed') {
      uniqueIds.add(rec.agreementId);
    }
  }
  if (sealed || isConfirmed) {
    uniqueIds.add(activeAgreementId);
  }
  return uniqueIds.size;
}

export function containsForbiddenSensitiveTerms(text: string): boolean {
  return /\b(pin|upi\s*pin|mpin|atm\s*pin|otp|cvv|password)\b/i.test(text);
}
