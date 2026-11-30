export type EmployerConfirmationStatus =
  | 'employer_pending'
  | 'employer_confirmed'
  | 'employer_declined';

export type RecordOrigin = 'worker_claim';

export interface SimulatedCallLog {
  id: string;
  dealId: string;
  timestamp: string;
  phoneDialed: string;
  response: 'haan' | 'nahin' | 'no_answer';
  scriptPlayed: string;
  isSimulation: true;
}

export interface Deal {
  id: string;
  employerName: string;
  employerPhone: string | null;
  workType: string;
  dailyWage: number;
  expectedDays: number;
  originalTranscript: string;
  createdAt: string;
  confirmationStatus: EmployerConfirmationStatus;
  confirmedAt?: string;
  declinedAt?: string;
  callHistory: SimulatedCallLog[];
}

export interface WorkDayLog {
  id: string;
  dealId: string;
  /** YYYY-MM-DD local date */
  date: string;
  loggedAt: string;
  transcript?: string;
  note?: string;
  /** Always worker_claim — employer confirmation of deal NEVER confirms days worked. */
  recordOrigin: RecordOrigin;
}

export interface PaymentLog {
  id: string;
  dealId: string;
  amount: number;
  /** YYYY-MM-DD local date */
  date: string;
  loggedAt: string;
  transcript?: string;
  /** Always worker_claim */
  recordOrigin: RecordOrigin;
}

export interface SimulatedReminder {
  id: string;
  dealId: string;
  scheduledFor: string;
  label: string;
  message: string;
  createdAt: string;
  isSimulation: true;
}

export interface SimulatedShareLog {
  id: string;
  dealId: string;
  recipientType: 'union' | 'helpline' | 'copy' | 'print';
  recipientLabel: string;
  consentedAt: string;
  summarySnapshot: string;
  isSimulation: boolean;
}

export interface ConsentState {
  accepted: boolean;
  acceptedAt?: string;
}

export type VoicePersona = 'swara' | 'madhur' | 'browser';

export interface AppSettings {
  voiceOutputEnabled: boolean;
  voiceInputMode: 'auto' | 'mock';
  voicePersona: VoicePersona;
  workerName: string;
}

export interface DihadiStore {
  version: 1;
  consent: ConsentState;
  settings: AppSettings;
  deals: Deal[];
  workDays: WorkDayLog[];
  payments: PaymentLog[];
  reminders: SimulatedReminder[];
  shares: SimulatedShareLog[];
}

export interface DealDraft {
  employerName: string | null;
  employerPhone: string | null;
  phoneSkipped?: boolean;
  workType: string | null;
  dailyWage: number | null;
  expectedDays: number | null;
  originalTranscript: string;
}

export type DealSlotField =
  | 'employerName'
  | 'employerPhone'
  | 'workType'
  | 'dailyWage'
  | 'expectedDays';

export interface DealLedgerSummary {
  deal: Deal;
  daysWorked: number;
  totalEarned: number;
  totalPaid: number;
  balanceDue: number;
  dayLogs: WorkDayLog[];
  paymentLogs: PaymentLog[];
}
