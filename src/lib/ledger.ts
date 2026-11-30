import {
  Deal,
  DealLedgerSummary,
  DihadiStore,
  PaymentLog,
  WorkDayLog,
} from '../types/dihadi';
import { formatINR, formatPhoneDisplay, phoneForSpeech } from './numbers';

/**
 * Computes the deterministic ledger math for a deal:
 * totalEarned = daysWorked * dailyWage
 * totalPaid   = sum(payments)
 * balanceDue  = totalEarned - totalPaid
 */
export function computeDealLedger(
  deal: Deal,
  allWorkDays: WorkDayLog[],
  allPayments: PaymentLog[]
): DealLedgerSummary {
  const dayLogs = allWorkDays
    .filter((d) => d.dealId === deal.id)
    .sort((a, b) => a.date.localeCompare(b.date) || a.loggedAt.localeCompare(b.loggedAt));

  const paymentLogs = allPayments
    .filter((p) => p.dealId === deal.id)
    .sort((a, b) => a.date.localeCompare(b.date) || a.loggedAt.localeCompare(b.loggedAt));

  const daysWorked = dayLogs.length;
  const totalEarned = daysWorked * deal.dailyWage;
  const totalPaid = paymentLogs.reduce((acc, p) => acc + p.amount, 0);
  const balanceDue = totalEarned - totalPaid;

  return {
    deal,
    daysWorked,
    totalEarned,
    totalPaid,
    balanceDue,
    dayLogs,
    paymentLogs,
  };
}

export function computeOverallTotals(store: DihadiStore): {
  totalDeals: number;
  totalDays: number;
  totalEarned: number;
  totalPaid: number;
  totalBalance: number;
} {
  let totalDays = 0;
  let totalEarned = 0;
  let totalPaid = 0;

  for (const deal of store.deals) {
    const summary = computeDealLedger(deal, store.workDays, store.payments);
    totalDays += summary.daysWorked;
    totalEarned += summary.totalEarned;
    totalPaid += summary.totalPaid;
  }

  return {
    totalDeals: store.deals.length,
    totalDays,
    totalEarned,
    totalPaid,
    totalBalance: totalEarned - totalPaid,
  };
}

/** Find best matching deal by spoken employer name, or most recent deal */
export function matchDealByEmployer(deals: Deal[], employerHint?: string | null): Deal | null {
  if (deals.length === 0) return null;
  if (employerHint) {
    const q = employerHint.toLowerCase().trim();
    const exact = deals.find((d) => d.employerName.toLowerCase() === q);
    if (exact) return exact;
    const partial = deals.find(
      (d) =>
        d.employerName.toLowerCase().includes(q) ||
        q.includes(d.employerName.toLowerCase().split(/\s+/)[0])
    );
    if (partial) return partial;
  }
  return deals[0];
}

/** Get today's local YYYY-MM-DD date string */
export function todayDateString(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Suggest next unlogged work date for a deal (helps when logging consecutive workdays cleanly) */
export function suggestNextWorkDate(existingLogs: WorkDayLog[], now: Date = new Date()): string {
  const today = todayDateString(now);
  const loggedSet = new Set(existingLogs.map((l) => l.date));
  if (!loggedSet.has(today)) return today;

  // Walk backwards by 1 day up to 14 days to find an unlogged evening (e.g., logging yesterday & day before)
  for (let offset = 1; offset <= 14; offset++) {
    const d = new Date(now);
    d.setDate(d.getDate() - offset);
    const candidate = todayDateString(d);
    if (!loggedSet.has(candidate)) return candidate;
  }
  return today;
}

export function formatFriendlyDate(dateStr: string): string {
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    if (!y || !m || !d) return dateStr;
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

export function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

/** Spoken Hindi/Hinglish read-back script for a deal before saving */
export function buildDealReadbackSpeech(params: {
  employerName: string;
  employerPhone: string | null;
  workType: string;
  dailyWage: number;
  expectedDays: number;
}): string {
  const phonePart = params.employerPhone
    ? `Phone number ${phoneForSpeech(params.employerPhone)}.`
    : 'Phone number abhi darj nahin hai.';
  return `Sun lijiye: Thekedar ${params.employerName}. ${phonePart} Kaam ${params.workType}. Dihadi ${params.dailyWage} rupaye roz, ${params.expectedDays} din ke liye. Kya yeh sahi hai? Save karne ke liye Haan bolein ya neeche button dabayein.`;
}

/** Spoken Hindi/Hinglish script for simulated employer IVR call */
export function buildEmployerIvrScript(deal: Deal): string {
  return `Namaste ${deal.employerName}. Yeh Dihadi Line ki simulated call hai. Mazdoor ne kaam ki shartein darj ki hain: ${deal.workType} ka kaam, ${deal.dailyWage} rupaye roz, ${deal.expectedDays} din ke liye. Kya aap in sharton se sehmat hain? Sehmati ke liye Haan bolein ya 1 dabayein. Asahmati ke liye Nahin bolein ya 2 dabayein.`;
}

/** Spoken Hindi/Hinglish readout for "Mera hisaab" */
export function buildHisaabSpeech(summary: DealLedgerSummary): string {
  const { deal, daysWorked, totalEarned, totalPaid, balanceDue } = summary;
  const confirmNote =
    deal.confirmationStatus === 'employer_confirmed'
      ? 'Kaam ki shartein thekedar ne simulated call par maani hain. Kaam ke din aur paise aapke dwara darj hain.'
      : 'Yeh abhi mazdoor ka niji record hai, thekedar ki pushti baaki hai.';

  if (daysWorked === 0 && totalPaid === 0) {
    return `${deal.employerName} ke yahan ${deal.workType}, ${deal.dailyWage} rupaye roz, ${deal.expectedDays} din ki baat tay hai. Abhi koi din ya paisa darj nahin hua hai. ${confirmNote}`;
  }

  const balanceSentence =
    balanceDue >= 0
      ? `Aapka baki hisaab ${balanceDue} rupaye hai.`
      : `Aapko ${Math.abs(balanceDue)} rupaye advance ya zyada mile hain.`;

  return `${deal.employerName} ke yahan ${deal.workType} ka hisaab: ${daysWorked} din kaam hua, ${deal.dailyWage} rupaye roz ke hisaab se kul ${totalEarned} rupaye bane. ${totalPaid} rupaye mil chuke hain. ${balanceSentence} ${confirmNote}`;
}

/**
 * Generates a plain-text dated summary clearly distinguishing
 * Employer-Confirmed deal terms vs Worker-Only claims.
 */
export function buildDatedSummaryText(
  summary: DealLedgerSummary,
  workerName?: string,
  generatedAt: Date = new Date()
): string {
  const { deal, daysWorked, totalEarned, totalPaid, balanceDue, dayLogs, paymentLogs } = summary;

  const dealStatusLine =
    deal.confirmationStatus === 'employer_confirmed'
      ? `EMPLOYER CONFIRMED (SIMULATED CALL) on ${deal.confirmedAt ? formatDateTime(deal.confirmedAt) : 'recorded'}. Deal terms ONLY. Never confirms days worked.`
      : deal.confirmationStatus === 'employer_declined'
      ? `WORKER CLAIM ONLY: Employer declined on simulated call (${deal.declinedAt ? formatDateTime(deal.declinedAt) : 'recorded'}).`
      : 'WORKER CLAIM ONLY: Employer confirmation pending.';

  const lines: string[] = [
    '==================================================',
    'DIHADI LINE: DATED WORK & WAGE SUMMARY',
    '==================================================',
    `Generated: ${formatDateTime(generatedAt.toISOString())}`,
    `Record ID: ${deal.id}`,
    ...(workerName?.trim() ? [`Worker: ${workerName.trim()}`] : []),
    '',
    '1. AGREED DEAL TERMS',
    `   Status:        ${dealStatusLine}`,
    `   Employer:      ${deal.employerName}`,
    `   Phone:         ${formatPhoneDisplay(deal.employerPhone)}`,
    `   Work Type:     ${deal.workType}`,
    `   Daily Wage:    ${formatINR(deal.dailyWage)} / day`,
    `   Expected Days: ${deal.expectedDays} days`,
    `   Original Note: "${deal.originalTranscript}"`,
    '',
    `2. DAYS WORKED (${daysWorked} days) [WORKER-RECORDED ONLY]`,
    '   Note: Employer confirmation of deal terms NEVER confirms days worked.',
    ...(dayLogs.length === 0
      ? ['   (No days logged yet)']
      : dayLogs.map(
          (d, idx) =>
            `   Day ${idx + 1}: ${formatFriendlyDate(d.date)}: ${formatINR(deal.dailyWage)} [Worker-Recorded]`
        )),
    '',
    `3. PAYMENTS RECEIVED (${formatINR(totalPaid)}) [WORKER-RECORDED ONLY]`,
    ...(paymentLogs.length === 0
      ? ['   (No payments logged yet)']
      : paymentLogs.map(
          (p, idx) =>
            `   #${idx + 1}: ${formatFriendlyDate(p.date)}: ${formatINR(p.amount)} [Worker-Recorded]${
              p.transcript ? ` ("${p.transcript}")` : ''
            }`
        )),
    '',
    '4. BALANCE CALCULATION',
    `   ${daysWorked} days x ${formatINR(deal.dailyWage)} = ${formatINR(totalEarned)}`,
    `   Minus payments received: - ${formatINR(totalPaid)}`,
    `   BALANCE DUE: ${formatINR(balanceDue)}`,
    '',
    '--------------------------------------------------',
    'HONEST NOTICE & LIMITS:',
    '- Worker-only claims and employer-confirmed deal terms are labelled separately.',
    '- Shared ONLY with worker consent.',
    '- This summary is a personal work log and does NOT guarantee payment',
    '  or acceptance as welfare-board evidence (depends on state/local rules).',
    '- Pilot languages: Hindi and mixed Hindi-English only.',
    '- Prototype note: Employer calls/reminders/helpline shares are simulated.',
    '==================================================',
  ];

  return lines.join('\n');
}
