import {
  AgreementTerms,
  ConsentShareRecord,
  FinancialSummary,
  HistoricalWorkerRecord,
  LedgerEntry,
  SealedEvidence,
} from '../types';

function escapePdfText(input: string): string {
  // Replace Unicode rupee symbol and dashes with clean ASCII for Type1 Helvetica PDF compatibility
  return input
    .replace(/₹/g, 'Rs. ')
    .replace(/[–—]/g, '-')
    .replace(/[·]/g, '|')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function fmtRs(amount: number): string {
  return `Rs. ${Math.round(amount).toLocaleString('en-IN')}`;
}

function wrapLine(text: string, maxLen = 84): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if ((current + ' ' + w).trim().length > maxLen) {
      if (current) lines.push(current);
      current = w;
    } else {
      current = (current ? current + ' ' : '') + w;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

export function buildProofOfEarningsPdfBlob(params: {
  agreementId: string;
  workerName: string;
  employerName: string;
  terms: AgreementTerms;
  summary: FinancialSummary;
  ledger: LedgerEntry[];
  sealed: SealedEvidence | null;
  historyRecords: HistoricalWorkerRecord[];
  activeConsent?: ConsentShareRecord | null;
}): Blob {
  const {
    agreementId,
    workerName,
    employerName,
    terms,
    summary,
    ledger,
    sealed,
    historyRecords,
    activeConsent,
  } = params;

  const generatedAt = new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const rows: { text: string; bold?: boolean; size?: number; gapAfter?: number }[] = [
    {
      text: 'ZUBAAN - PROOF OF EARNINGS & WAGE RECORD',
      bold: true,
      size: 14,
      gapAfter: 4,
    },
    {
      text: "Voice-first Financial Record Infrastructure for India's Informal Workforce",
      size: 9,
      gapAfter: 10,
    },
    {
      text: `Statement Generated: ${generatedAt} | Active Agreement ID: ${agreementId}`,
      size: 9,
    },
    {
      text: `Worker: ${workerName} | Employer / Contractor: ${employerName}`,
      bold: true,
      size: 10,
    },
    {
      text: `Work Type: ${terms.workType || 'General Labour'} | Site: ${terms.place || 'Not specified'} | Schedule: ${terms.timings || terms.payday || 'Agreed'}`,
      size: 9,
    },
    {
      text: `Verification Status: ${
        sealed
          ? `SEALED (${sealed.assurance} Assurance)`
          : 'CONFIRMED IN WORKER LEDGER'
      } | SHA-256 Root: ${
        sealed?.sha256Hash ? sealed.sha256Hash.slice(0, 32) + '...' : 'Pending Seal'
      }`,
      size: 9,
      gapAfter: 10,
    },
    {
      text: '1. ACTIVE AGREEMENT WAGE CALCULATION',
      bold: true,
      size: 11,
      gapAfter: 4,
    },
    {
      text: `Agreed Daily Wage: ${fmtRs(summary.dailyRate)}/day | Agreed Days: ${terms.days ?? 0} | Total Wages Agreed: ${fmtRs(summary.totalAgreed)}`,
      size: 9,
    },
    {
      text: `Verified Working Days: ${summary.confirmedDaysWorked} days | Total Wages Earned (${summary.confirmedDaysWorked} x ${fmtRs(summary.dailyRate)}): ${fmtRs(summary.totalEarned)}`,
      bold: true,
      size: 9,
    },
    {
      text: `Advance Recorded: ${fmtRs(summary.advancePaid)} | Cash Recorded (Offline Cash): ${fmtRs(summary.cashPaid)} | UPI Recorded: ${fmtRs(summary.upiPaid)}`,
      size: 9,
    },
    {
      text: `Deductions: ${fmtRs(summary.deductions)} | Total Confirmed Payments: ${fmtRs(summary.totalSettled)} | Remaining Balance Due: ${fmtRs(summary.remainingBalance)}`,
      bold: true,
      size: 9,
      gapAfter: 10,
    },
    {
      text: '2. MUTUALLY CONFIRMED LEDGER ENTRIES (SHA-256 HASH CHAINED)',
      bold: true,
      size: 11,
      gapAfter: 4,
    },
  ];

  for (const item of ledger.slice(0, 10)) {
    const status =
      item.workerConfirmed && item.employerConfirmed && !item.disputed
        ? 'BOTH CONFIRMED'
        : item.disputed
        ? 'DISPUTED'
        : 'PENDING';
    const modeLabel =
      item.category === 'cash_payment'
        ? 'CASH (Offline Record, Not Bank Tx)'
        : item.category.toUpperCase();
    for (const line of wrapLine(
      `${item.dateLabel} | ${modeLabel} | ${fmtRs(item.amount)} | Ref: ${item.txReference} | ${status} | Hash: ${item.entryHash.slice(0, 12)}`,
      90
    )) {
      rows.push({ text: line, size: 8 });
    }
  }

  rows.push({
    text: '3. WORKER HISTORICAL EARNINGS & VERIFIED AGREEMENTS',
    bold: true,
    size: 11,
    gapAfter: 4,
  });

  if (historyRecords.length === 0) {
    rows.push({
      text: 'No prior saved agreements recorded yet on this device.',
      size: 8,
    });
  } else {
    for (const h of historyRecords.slice(0, 5)) {
      const earned = h.daysWorked * h.dailyRate;
      const settled = h.advance + h.cashPaid + h.upiPaid + h.deductions;
      rows.push({
        text: `${h.monthLabel} | ${h.agreementId} | ${h.workType} (${h.daysWorked}d @ ${fmtRs(h.dailyRate)}) | Earned ${fmtRs(earned)} | Settled ${fmtRs(settled)} | ${h.verifiedStatus} (${h.assurance})`,
        size: 8,
      });
    }
  }

  if (activeConsent && !activeConsent.revoked) {
    rows.push({
      text: `4. EXPLICIT WORKER SHARING CONSENT: Approved by ${activeConsent.consentedBy} for "${activeConsent.recipientLabel}" (${activeConsent.purpose}) at ${activeConsent.consentedAt}. Ref: ${activeConsent.maskedShareCode}`,
      bold: true,
      size: 8,
      gapAfter: 6,
    });
  }

  rows.push({
    text: 'NOTICE: This statement is a tamper-evident mutual wage record created by the worker and employer. It does not represent a bank statement, credit score, loan offer, or legal judgement. Cash entries are offline cash records, not bank transactions.',
    size: 8,
  });

  // Render content stream on 1–2 standard A4 pages (595 x 842 pt)
  const pages: string[][] = [[]];
  let y = 795;
  const minY = 55;

  for (const row of rows) {
    const fontSize = row.size || 9;
    const lineHeight = fontSize + 5;
    if (y - lineHeight < minY) {
      pages.push([]);
      y = 795;
    }
    const fontKey = row.bold ? 'F2' : 'F1';
    pages[pages.length - 1].push(
      `BT /${fontKey} ${fontSize} Tf 42 ${y} Td (${escapePdfText(row.text)}) Tj ET`
    );
    y -= lineHeight + (row.gapAfter || 0);
  }

  // Construct PDF objects cleanly
  const objects: string[] = [];
  const pageObjNums: number[] = [];
  const totalPages = pages.length;

  // 1: Catalog, 2: Pages, 3: F1 Helvetica, 4: F2 Helvetica-Bold
  objects.push('<< /Type /Catalog /Pages 2 0 R >>');
  objects.push(''); // placeholder for Pages object 2
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');

  let nextObjNum = 5;
  for (let i = 0; i < totalPages; i++) {
    const streamBody = pages[i].join('\n');
    const contentObjNum = nextObjNum++;
    const pageObjNum = nextObjNum++;
    pageObjNums.push(pageObjNum);

    objects.push(
      `<< /Length ${streamBody.length} >>\nstream\n${streamBody}\nendstream`
    );
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjNum} 0 R >>`
    );
  }

  objects[1] = `<< /Type /Pages /Kids [${pageObjNums
    .map((n) => `${n} 0 R`)
    .join(' ')}] /Count ${totalPages} >>`;

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return new Blob([pdf], { type: 'application/pdf' });
}

export function buildSchemeApplicationPdfBlob(params: {
  workerName: string;
  age: number;
  dateOfBirth?: string;
  idLast4?: string;
  addressOrDistrict?: string;
  hasBankAccount: boolean;
  bankName?: string;
  branchName?: string;
  ifscCode?: string;
  accountLast4?: string;
  estimatedBalance: number;
  selectedScheme: 'pmsby' | 'pmjjby' | 'both';
  packetPurpose?: 'claim' | 'enrolment';
  claimReason?: string;
  incidentDate?: string;
  nomineeName: string;
  nomineeRelation: string;
  submissionChannel: 'office' | 'phone';
  verifiedDays?: number;
  totalEarned?: number;
  workPlace?: string;
  documents: {
    label: string;
    attachedFileName: string | null;
    extractedNote?: string | null;
  }[];
  agreementId?: string;
}): Blob {
  const {
    workerName,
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
    packetPurpose = 'claim',
    claimReason,
    incidentDate,
    nomineeName,
    nomineeRelation,
    submissionChannel,
    verifiedDays,
    totalEarned,
    workPlace,
    documents,
    agreementId,
  } = params;

  const generatedAt = new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const schemeTitle =
    selectedScheme === 'both'
      ? 'PMSBY (Rs. 20/yr Accident) + PMJJBY (Rs. 436/yr Life)'
      : selectedScheme === 'pmsby'
      ? 'PMSBY - Pradhan Mantri Suraksha Bima Yojana (Rs. 20/yr Accident Cover)'
      : 'PMJJBY - Pradhan Mantri Jeevan Jyoti Bima Yojana (Rs. 436/yr Life Cover)';

  const formHeading =
    packetPurpose === 'claim'
      ? 'ZUBAAN - PM INSURANCE CLAIM & BENEFICIARY FORM PACKET'
      : 'ZUBAAN - PM INSURANCE ENROLMENT & CONSENT FORM PACKET';

  const maskedAadhaar = idLast4 ? `XXXX-XXXX-${idLast4}` : 'To be verified from original ID';
  const maskedAccount = accountLast4
    ? `XXXX-XXXX-${accountLast4}`
    : hasBankAccount
    ? 'Active Account (Passbook attached)'
    : 'No Account Reported';

  const rows: { text: string; bold?: boolean; size?: number; gapAfter?: number }[] = [
    {
      text: formHeading,
      bold: true,
      size: 13,
      gapAfter: 4,
    },
    {
      text: 'Auto-Filled from Uploaded Worker Documents for Bank Branch / Insurer / CSC / Welfare Desk',
      size: 9,
      gapAfter: 10,
    },
    {
      text: `Packet Prepared: ${generatedAt} | Ref ID: ${agreementId || 'ZBN-SCHEME-DRAFT'} | Purpose: ${packetPurpose === 'claim' ? 'INSURANCE CLAIM SUBMISSION' : 'NEW SCHEME ENROLMENT'}`,
      size: 9,
    },
    {
      text: `Scheme(s): ${schemeTitle}`,
      bold: true,
      size: 10,
      gapAfter: 8,
    },
    {
      text: '1. INSURED WORKER / APPLICANT DETAILS (FROM UPLOADED ID)',
      bold: true,
      size: 11,
      gapAfter: 4,
    },
    {
      text: `Applicant Full Name: ${workerName || 'Worker'} | Age: ${age} years | DOB / YOB: ${dateOfBirth || 'Check ID'}`,
      size: 9,
    },
    {
      text: `Masked Govt / Aadhaar ID: ${maskedAadhaar} | District / Address: ${addressOrDistrict || workPlace || 'As per Aadhaar'}`,
      size: 9,
      gapAfter: 8,
    },
    {
      text: '2. BANK PAYOUT / AUTO-DEBIT ACCOUNT DETAILS (FROM PASSBOOK)',
      bold: true,
      size: 11,
      gapAfter: 4,
    },
    {
      text: `Bank Name: ${bankName || (hasBankAccount ? 'Savings / Jan Dhan Bank' : 'Open Jan Dhan Account First')} | Branch: ${branchName || 'Home Branch'}`,
      size: 9,
    },
    {
      text: `IFSC Code: ${ifscCode || 'Verify at Branch'} | Masked A/c No: ${maskedAccount} | Est. Balance: ${fmtRs(estimatedBalance)}`,
      size: 9,
      gapAfter: 8,
    },
    {
      text: '3. NOMINEE / BENEFICIARY & WORK RECORD DETAILS',
      bold: true,
      size: 11,
      gapAfter: 4,
    },
    {
      text: `Nominee Full Name: ${nomineeName || 'To be filled at desk'} | Relationship to Worker: ${nomineeRelation || 'Family'}`,
      bold: true,
      size: 9,
    },
    {
      text: `Zubaan Verified Work Proof: ${verifiedDays ?? 0} verified work days | Total Recorded Earnings: ${fmtRs(totalEarned ?? 0)} | Site: ${workPlace || 'Recorded'}`,
      size: 9,
    },
  ];

  if (packetPurpose === 'claim') {
    rows.push({
      text: `Claim Event / Ground: ${claimReason || 'Accidental Injury / Disability / Death Claim'} | Date of Incident: ${incidentDate || 'To be filled / attached with medical or police report'}`,
      size: 9,
    });
  }

  rows.push({
    text: `Submission Path: ${
      submissionChannel === 'office'
        ? 'Direct Submission at Bank Branch / CSC / Labour Welfare Office'
        : 'Toll-Free IVR Assisted Phone Checklist (Press 3) + Bank/CSC Desk Verification'
    }`,
    size: 9,
    gapAfter: 8,
  });

  rows.push({
    text: '4. UPLOADED DOCUMENTS & EXTRACTED DATA SUMMARY',
    bold: true,
    size: 11,
    gapAfter: 4,
  });

  documents.forEach((doc, idx) => {
    const statusText = doc.attachedFileName
      ? `UPLOADED (${doc.attachedFileName})${doc.extractedNote ? ` -> Extracted: ${doc.extractedNote}` : ''}`
      : 'PENDING - Bring original & photocopy to Bank / CSC desk';
    for (const line of wrapLine(`${idx + 1}. ${doc.label}: ${statusText}`, 88)) {
      rows.push({ text: line, size: 8.5 });
    }
  });

  rows.push({
    text: '5. CLAIM / AUTO-DEBIT DECLARATION & BANK / WELFARE OFFICER VERIFICATION',
    bold: true,
    size: 11,
    gapAfter: 4,
  });
  for (const line of wrapLine(
    '[ ] Applicant / Nominee confirms the above details extracted from uploaded documents match original records. Zubaan NEVER collects bank PINs, UPI PINs, or bank OTPs.',
    88
  )) {
    rows.push({ text: line, size: 8.5 });
  }
  rows.push({
    text: 'Applicant / Nominee Signature or Thumbprint: ___________________   Bank / CSC Officer Stamp & Date: ___________________',
    size: 9,
    gapAfter: 8,
  });
  for (const line of wrapLine(
    'DISCLAIMER: Information & draft preparation only. Not insurance advice. Zubaan does not sell insurance, settle claims, or file official government applications. Confirm final claim/enrolment forms directly with your bank branch, insurer, or CSC.',
    90
  )) {
    rows.push({ text: line, size: 8 });
  }

  const pages: string[][] = [[]];
  let y = 795;
  const minY = 55;

  for (const row of rows) {
    const fontSize = row.size || 9;
    const lineHeight = fontSize + 5;
    if (y - lineHeight < minY) {
      pages.push([]);
      y = 795;
    }
    const fontKey = row.bold ? 'F2' : 'F1';
    pages[pages.length - 1].push(
      `BT /${fontKey} ${fontSize} Tf 42 ${y} Td (${escapePdfText(row.text)}) Tj ET`
    );
    y -= lineHeight + (row.gapAfter || 0);
  }

  const objects: string[] = [];
  const pageObjNums: number[] = [];
  const totalPages = pages.length;

  objects.push('<< /Type /Catalog /Pages 2 0 R >>');
  objects.push('');
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');

  let nextObjNum = 5;
  for (let i = 0; i < totalPages; i++) {
    const streamBody = pages[i].join('\n');
    const contentObjNum = nextObjNum++;
    const pageObjNum = nextObjNum++;
    pageObjNums.push(pageObjNum);

    objects.push(
      `<< /Length ${streamBody.length} >>\nstream\n${streamBody}\nendstream`
    );
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjNum} 0 R >>`
    );
  }

  objects[1] = `<< /Type /Pages /Kids [${pageObjNums
    .map((n) => `${n} 0 R`)
    .join(' ')}] /Count ${totalPages} >>`;

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return new Blob([pdf], { type: 'application/pdf' });
}

export function triggerPdfDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
