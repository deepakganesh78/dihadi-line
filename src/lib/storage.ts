import { DihadiStore } from '../types/dihadi';
import { todayDateString } from './ledger';

export const STORAGE_KEY = 'dihadi_line_store_v1';

export function createEmptyStore(): DihadiStore {
  return {
    version: 1,
    consent: {
      accepted: false,
    },
    settings: {
      voiceOutputEnabled: true,
      voiceInputMode: 'auto',
      voicePersona: 'swara',
      workerName: '',
    },
    deals: [],
    workDays: [],
    payments: [],
    reminders: [],
    shares: [],
  };
}

export function createSampleDemoStore(now: Date = new Date()): DihadiStore {
  const dealId = 'DL-GUPTA-01';
  const d3 = new Date(now);
  const d2 = new Date(now);
  d2.setDate(d2.getDate() - 1);
  const d1 = new Date(now);
  d1.setDate(d1.getDate() - 2);

  return {
    version: 1,
    consent: {
      accepted: true,
      acceptedAt: d1.toISOString(),
    },
    settings: {
      voiceOutputEnabled: true,
      voiceInputMode: 'auto',
      voicePersona: 'swara',
      workerName: 'Ramesh Kumar',
    },
    deals: [
      {
        id: dealId,
        employerName: 'Gupta ji',
        employerPhone: '9876543210',
        workType: 'chinai',
        dailyWage: 650,
        expectedDays: 3,
        originalTranscript: 'Gupta ji ke yahan chinai, 650 roz, teen din.',
        createdAt: d1.toISOString(),
        confirmationStatus: 'employer_confirmed',
        confirmedAt: d1.toISOString(),
        callHistory: [
          {
            id: 'CALL-01',
            dealId,
            timestamp: d1.toISOString(),
            phoneDialed: '9876543210',
            response: 'haan',
            scriptPlayed:
              'Namaste Gupta ji. Yeh Dihadi Line ki simulated call hai. Mazdoor ne kaam ki shartein darj ki hain: chinai ka kaam, 650 rupaye roz, 3 din ke liye.',
            isSimulation: true,
          },
        ],
      },
    ],
    workDays: [
      {
        id: 'DAY-01',
        dealId,
        date: todayDateString(d1),
        loggedAt: d1.toISOString(),
        transcript: 'Aaj kaam ho gaya',
        recordOrigin: 'worker_claim',
      },
      {
        id: 'DAY-02',
        dealId,
        date: todayDateString(d2),
        loggedAt: d2.toISOString(),
        transcript: 'Aaj kaam ho gaya',
        recordOrigin: 'worker_claim',
      },
      {
        id: 'DAY-03',
        dealId,
        date: todayDateString(d3),
        loggedAt: d3.toISOString(),
        transcript: 'Aaj kaam ho gaya',
        recordOrigin: 'worker_claim',
      },
    ],
    payments: [
      {
        id: 'PAY-01',
        dealId,
        amount: 1000,
        date: todayDateString(d3),
        loggedAt: d3.toISOString(),
        transcript: 'Gupta ji ne 1,000 diye',
        recordOrigin: 'worker_claim',
      },
    ],
    reminders: [],
    shares: [],
  };
}

export function loadStore(): DihadiStore {
  if (typeof window === 'undefined') return createEmptyStore();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyStore();
    const parsed = JSON.parse(raw) as Partial<DihadiStore>;
    if (parsed.version !== 1) return createEmptyStore();
    return {
      version: 1,
      consent: parsed.consent ?? { accepted: false },
      settings: {
        voiceOutputEnabled: parsed.settings?.voiceOutputEnabled ?? true,
        voiceInputMode: parsed.settings?.voiceInputMode ?? 'auto',
        voicePersona: parsed.settings?.voicePersona ?? 'swara',
        workerName: parsed.settings?.workerName ?? '',
      },
      deals: Array.isArray(parsed.deals) ? parsed.deals : [],
      workDays: Array.isArray(parsed.workDays) ? parsed.workDays : [],
      payments: Array.isArray(parsed.payments) ? parsed.payments : [],
      reminders: Array.isArray(parsed.reminders) ? parsed.reminders : [],
      shares: Array.isArray(parsed.shares) ? parsed.shares : [],
    };
  } catch {
    return createEmptyStore();
  }
}

export function saveStore(store: DihadiStore): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore storage quota errors
  }
}

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  const ts = Date.now().toString(36).slice(-4).toUpperCase();
  return `${prefix}-${ts}${rand}`;
}
