import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  CalendarCheck,
  CheckCircle2,
  IndianRupee,
  PlusCircle,
  Volume2,
} from 'lucide-react';
import { Deal, DealDraft, DihadiStore } from './types/dihadi';
import {
  createEmptyStore,
  createSampleDemoStore,
  loadStore,
  makeId,
  saveStore,
} from './lib/storage';
import {
  buildHisaabSpeech,
  computeDealLedger,
  computeOverallTotals,
  matchDealByEmployer,
} from './lib/ledger';
import { parseHomeUtterance } from './lib/parser';
import { formatINR } from './lib/numbers';
import {
  buildHisaabHindi,
  normalizeToWarmHindiSpeech,
  SPEECH_SCRIPTS,
} from './lib/hindiSpeech';
import { speakText, startListening, stopListening, stopSpeaking } from './lib/speech';
import { Header } from './components/Header';
import { ConsentOnboarding } from './components/ConsentOnboarding';
import { VoiceMicBar } from './components/VoiceMicBar';
import { DealFlowModal, MockVoiceSignal } from './components/DealFlowModal';
import { QuickLogModal } from './components/QuickLogModal';
import { EmployerCallModal } from './components/EmployerCallModal';
import { HisaabView } from './components/HisaabView';
import { SummaryShareModal } from './components/SummaryShareModal';
import { DemoSimulatorDrawer } from './components/DemoSimulatorDrawer';
import { AboutLimitsModal } from './components/AboutLimitsModal';
import { DealStatusBadge } from './components/TrustBadges';

const HOME_GREETING = 'Namaste. Aaj ka kaam darj karein ya purana hisaab sunein?';

type ActiveModal =
  | { type: 'none' }
  | { type: 'deal'; draft: DealDraft }
  | {
      type: 'quick_log';
      mode: 'day' | 'payment';
      dealId: string;
      initialAmount?: number | null;
      initialTranscript?: string;
    }
  | { type: 'employer_call'; dealId: string }
  | { type: 'summary_share'; dealId: string };

export function App() {
  const [store, setStore] = useState<DihadiStore>(() => loadStore());
  const [selectedDealId, setSelectedDealId] = useState<string | null>(
    () => loadStore().deals[0]?.id ?? null
  );
  const [activeModal, setActiveModal] = useState<ActiveModal>({ type: 'none' });
  const [demoOpen, setDemoOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);

  // Home voice state
  const [listening, setListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [lastTranscript, setLastTranscript] = useState('');
  const [homeFailureCount, setHomeFailureCount] = useState(0);
  const [homeFailureMessage, setHomeFailureMessage] = useState<string | null>(null);
  const [tapHighlightMode, setTapHighlightMode] = useState(false);

  // Toast message & speaking state
  const [toast, setToast] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Signal passed into active modal when Demo Simulator sends mock voice or noise
  const [modalMockSignal, setModalMockSignal] = useState<MockVoiceSignal | null>(null);

  // Persist every store update to localStorage
  useEffect(() => {
    saveStore(store);
  }, [store]);

  // Keep selectedDealId valid
  useEffect(() => {
    if (store.deals.length === 0) {
      setSelectedDealId(null);
    } else if (!selectedDealId || !store.deals.some((d) => d.id === selectedDealId)) {
      setSelectedDealId(store.deals[0].id);
    }
  }, [store.deals, selectedDealId]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(t);
  }, [toast]);

  const speak = useCallback(
    (text: string, hindiText?: string) => {
      speakText(text, store.settings.voiceOutputEnabled, {
        voicePersona: store.settings.voicePersona,
        hindiText: hindiText ?? normalizeToWarmHindiSpeech(text),
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
      });
    },
    [store.settings.voiceOutputEnabled, store.settings.voicePersona]
  );

  const selectedDeal: Deal | null = useMemo(
    () => store.deals.find((d) => d.id === selectedDealId) ?? store.deals[0] ?? null,
    [store.deals, selectedDealId]
  );

  const selectedSummary = useMemo(
    () =>
      selectedDeal ? computeDealLedger(selectedDeal, store.workDays, store.payments) : null,
    [selectedDeal, store.workDays, store.payments]
  );

  const overallTotals = useMemo(() => computeOverallTotals(store), [store]);

  const recentEmployers = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const d of store.deals) {
      if (!seen.has(d.employerName)) {
        seen.add(d.employerName);
        list.push(d.employerName);
      }
    }
    return list.slice(0, 5);
  }, [store.deals]);

  const triggerHomeFailure = useCallback(() => {
    const next = homeFailureCount + 1;
    setHomeFailureCount(next);
    if (next >= 2) {
      const msg =
        'Mujhe theek se sunai nahin diya. Koi baat nahin, neeche bade button dabayein.';
      setHomeFailureMessage(msg);
      setTapHighlightMode(true);
      speak(msg, SPEECH_SCRIPTS.homeSwitchToTap);
    } else {
      const msg = 'Mujhe theek se sunai nahin diya. Dobara boliye.';
      setHomeFailureMessage(msg);
      speak(msg, SPEECH_SCRIPTS.unclearRetry);
    }
  }, [homeFailureCount, speak]);

  const handleHomeVoiceCommand = useCallback(
    (raw: string, confidence = 0.9) => {
      setLastTranscript(raw);
      const parsed = parseHomeUtterance(raw, confidence);

      if (parsed.intent === 'unclear') {
        triggerHomeFailure();
        return;
      }

      setHomeFailureCount(0);
      setHomeFailureMessage(null);
      setTapHighlightMode(false);

      switch (parsed.intent) {
        case 'new_deal': {
          const draft: DealDraft = parsed.dealDraft ?? {
            employerName: null,
            employerPhone: null,
            workType: null,
            dailyWage: null,
            expectedDays: null,
            originalTranscript: raw.trim(),
          };
          setActiveModal({ type: 'deal', draft });
          break;
        }
        case 'log_day': {
          const target = matchDealByEmployer(store.deals, parsed.employerNameHint);
          if (!target) {
            const msg = 'Pehle koi kaam darj karein, phir din log hoga.';
            showToast(msg);
            speak(msg);
            setActiveModal({
              type: 'deal',
              draft: {
                employerName: parsed.employerNameHint ?? null,
                employerPhone: null,
                workType: null,
                dailyWage: null,
                expectedDays: null,
                originalTranscript: '',
              },
            });
            return;
          }
          setSelectedDealId(target.id);
          setActiveModal({
            type: 'quick_log',
            mode: 'day',
            dealId: target.id,
            initialTranscript: raw.trim(),
          });
          break;
        }
        case 'log_payment': {
          const target = matchDealByEmployer(store.deals, parsed.employerNameHint);
          if (!target) {
            const msg = 'Pehle kaam ki shart darj karein, phir payment likhein.';
            showToast(msg);
            speak(msg);
            return;
          }
          setSelectedDealId(target.id);
          setActiveModal({
            type: 'quick_log',
            mode: 'payment',
            dealId: target.id,
            initialAmount: parsed.paymentAmount ?? null,
            initialTranscript: raw.trim(),
          });
          break;
        }
        case 'check_hisaab': {
          const target = matchDealByEmployer(store.deals, parsed.employerNameHint);
          if (!target) {
            const msg = 'Abhi koi purana hisaab darj nahin hai. Naya kaam bolein.';
            showToast(msg);
            speak(msg);
            return;
          }
          setSelectedDealId(target.id);
          const summary = computeDealLedger(target, store.workDays, store.payments);
          const speech = buildHisaabSpeech(summary);
          speak(speech, buildHisaabHindi(summary));
          showToast(
            `${target.employerName}: ${summary.daysWorked} din × ${formatINR(
              target.dailyWage
            )} − ${formatINR(summary.totalPaid)} = ${formatINR(summary.balanceDue)}`
          );
          break;
        }
        case 'employer_call': {
          const target = matchDealByEmployer(store.deals, parsed.employerNameHint);
          if (!target) {
            speak('Pehle kaam darj karein.');
            return;
          }
          setSelectedDealId(target.id);
          setActiveModal({ type: 'employer_call', dealId: target.id });
          break;
        }
        case 'share_summary': {
          const target = matchDealByEmployer(store.deals, parsed.employerNameHint);
          if (!target) {
            speak('Share karne ke liye pehle koi kaam darj karein.');
            return;
          }
          setSelectedDealId(target.id);
          setActiveModal({ type: 'summary_share', dealId: target.id });
          break;
        }
        default:
          triggerHomeFailure();
      }
    },
    [showToast, speak, store.deals, store.payments, store.workDays, triggerHomeFailure]
  );

  const handleToggleHomeMic = () => {
    if (listening) {
      stopListening();
      setListening(false);
      return;
    }
    if (store.settings.voiceInputMode === 'mock') {
      setDemoOpen(true);
      speak('Mock Voice mode chalu hai. Neeche Demo panel mein bolein ya tap button dabayein.');
      return;
    }
    setListening(true);
    setInterimTranscript('');
    startListening({
      lang: 'hi-IN',
      onInterim: (t) => setInterimTranscript(t),
      onResult: (res) => {
        setListening(false);
        setInterimTranscript('');
        handleHomeVoiceCommand(res.transcript, res.confidence);
      },
      onError: (err) => {
        setListening(false);
        setInterimTranscript('');
        if (err.code === 'aborted') return;
        if (err.code === 'not-allowed' || err.code === 'unsupported') {
          setHomeFailureMessage(err.message);
          setTapHighlightMode(true);
          setDemoOpen(true);
          speak(err.message);
        } else {
          triggerHomeFailure();
        }
      },
      onEnd: () => setListening(false),
    });
  };

  // Store mutation handlers
  const handleAcceptConsent = () => {
    setStore((prev) => ({
      ...prev,
      consent: {
        accepted: true,
        acceptedAt: new Date().toISOString(),
      },
    }));
    speak(HOME_GREETING, SPEECH_SCRIPTS.homeGreeting);
  };

  const handleSaveNewDeal = (dealData: {
    employerName: string;
    employerPhone: string | null;
    workType: string;
    dailyWage: number;
    expectedDays: number;
    originalTranscript: string;
  }) => {
    const newDeal: Deal = {
      id: makeId('DL'),
      employerName: dealData.employerName,
      employerPhone: dealData.employerPhone,
      workType: dealData.workType,
      dailyWage: dealData.dailyWage,
      expectedDays: dealData.expectedDays,
      originalTranscript: dealData.originalTranscript,
      createdAt: new Date().toISOString(),
      confirmationStatus: 'employer_pending',
      callHistory: [],
    };
    setStore((prev) => ({
      ...prev,
      deals: [newDeal, ...prev.deals],
    }));
    setSelectedDealId(newDeal.id);
    setActiveModal({ type: 'none' });
    const msg = `${newDeal.employerName} ka kaam save ho gaya. Status: Employer confirmation pending.`;
    showToast(msg);
    speak(msg);
  };

  const handleSaveDay = (payload: { dealId: string; date: string; transcript?: string }) => {
    const deal = store.deals.find((d) => d.id === payload.dealId);
    setStore((prev) => ({
      ...prev,
      workDays: [
        ...prev.workDays,
        {
          id: makeId('DAY'),
          dealId: payload.dealId,
          date: payload.date,
          loggedAt: new Date().toISOString(),
          transcript: payload.transcript,
          recordOrigin: 'worker_claim',
        },
      ],
    }));
    setActiveModal({ type: 'none' });
    const msg = `${deal?.employerName ?? 'Kaam'} mein 1 din darj ho gaya (Worker-Recorded).`;
    showToast(msg);
    speak(msg);
  };

  const handleSavePayment = (payload: {
    dealId: string;
    amount: number;
    date: string;
    transcript?: string;
  }) => {
    const deal = store.deals.find((d) => d.id === payload.dealId);
    setStore((prev) => ({
      ...prev,
      payments: [
        ...prev.payments,
        {
          id: makeId('PAY'),
          dealId: payload.dealId,
          amount: payload.amount,
          date: payload.date,
          loggedAt: new Date().toISOString(),
          transcript: payload.transcript,
          recordOrigin: 'worker_claim',
        },
      ],
    }));
    setActiveModal({ type: 'none' });
    const msg = `${deal?.employerName ?? 'Thekedar'} se ${formatINR(
      payload.amount
    )} payment darj ho gayi.`;
    showToast(msg);
    speak(msg);
  };

  const handleUpdateDealPhone = (dealId: string, phone: string) => {
    setStore((prev) => ({
      ...prev,
      deals: prev.deals.map((d) => (d.id === dealId ? { ...d, employerPhone: phone } : d)),
    }));
  };

  const handleRecordCallOutcome = (
    dealId: string,
    response: 'haan' | 'nahin' | 'no_answer',
    scriptPlayed: string,
    phoneDialed: string
  ) => {
    const nowIso = new Date().toISOString();
    setStore((prev) => ({
      ...prev,
      deals: prev.deals.map((d) => {
        if (d.id !== dealId) return d;
        const nextStatus =
          response === 'haan'
            ? 'employer_confirmed'
            : response === 'nahin'
            ? 'employer_declined'
            : d.confirmationStatus;
        return {
          ...d,
          confirmationStatus: nextStatus,
          confirmedAt: response === 'haan' ? nowIso : d.confirmedAt,
          declinedAt: response === 'nahin' ? nowIso : d.declinedAt,
          callHistory: [
            {
              id: makeId('CALL'),
              dealId,
              timestamp: nowIso,
              phoneDialed,
              response,
              scriptPlayed,
              isSimulation: true,
            },
            ...d.callHistory,
          ],
        };
      }),
    }));
  };

  const handleSaveReminder = (payload: {
    dealId: string;
    scheduledFor: string;
    label: string;
    message: string;
  }) => {
    setStore((prev) => ({
      ...prev,
      reminders: [
        {
          id: makeId('REM'),
          dealId: payload.dealId,
          scheduledFor: payload.scheduledFor,
          label: payload.label,
          message: payload.message,
          createdAt: new Date().toISOString(),
          isSimulation: true,
        },
        ...prev.reminders,
      ],
    }));
  };

  const handleRecordShare = (payload: {
    dealId: string;
    recipientType: 'union' | 'helpline' | 'copy' | 'print';
    recipientLabel: string;
    summarySnapshot: string;
    isSimulation: boolean;
  }) => {
    setStore((prev) => ({
      ...prev,
      shares: [
        {
          id: makeId('SHR'),
          dealId: payload.dealId,
          recipientType: payload.recipientType,
          recipientLabel: payload.recipientLabel,
          consentedAt: new Date().toISOString(),
          summarySnapshot: payload.summarySnapshot,
          isSimulation: payload.isSimulation,
        },
        ...prev.shares,
      ],
    }));
  };

  // Demo Simulator dispatchers (route to active modal if open, else Home)
  const handleMockUtterance = (text: string) => {
    if (!store.consent.accepted) {
      handleAcceptConsent();
    }
    if (activeModal.type === 'deal' || activeModal.type === 'quick_log') {
      setModalMockSignal({ id: Date.now() + Math.random(), type: 'utterance', text });
    } else {
      handleHomeVoiceCommand(text, 0.96);
    }
  };

  const handleMockNoiseFailure = () => {
    if (!store.consent.accepted) {
      handleAcceptConsent();
    }
    if (activeModal.type === 'deal' || activeModal.type === 'quick_log') {
      setModalMockSignal({ id: Date.now() + Math.random(), type: 'noise' });
    } else {
      setLastTranscript('[site noise, drill sound, unclear]');
      triggerHomeFailure();
    }
  };

  const modalDeal =
    activeModal.type === 'employer_call' || activeModal.type === 'summary_share'
      ? store.deals.find((d) => d.id === activeModal.dealId) ?? null
      : null;

  const modalSummary =
    activeModal.type === 'summary_share' && modalDeal
      ? computeDealLedger(modalDeal, store.workDays, store.payments)
      : null;

  return (
    <div className={`min-h-[100dvh] bg-canvas text-ink ${demoOpen ? 'pb-80' : 'pb-12'}`}>
      <Header
        voiceOutputEnabled={store.settings.voiceOutputEnabled}
        isSpeaking={isSpeaking}
        onToggleVoiceOutput={() => {
          stopSpeaking();
          setIsSpeaking(false);
          setStore((prev) => ({
            ...prev,
            settings: {
              ...prev.settings,
              voiceOutputEnabled: !prev.settings.voiceOutputEnabled,
            },
          }));
        }}
        demoOpen={demoOpen}
        onToggleDemo={() => setDemoOpen((o) => !o)}
        onOpenAbout={() => setAboutOpen(true)}
      />

      {toast && (
        <div
          role="status"
          data-testid="app-toast"
          className="no-print fixed top-[72px] inset-x-0 z-[35] px-4 pointer-events-none"
        >
          <div className="animate-rise-in max-w-xl mx-auto rounded-2xl bg-inverse text-on-inverse px-4 py-3 text-sm font-semibold flex items-center gap-3 shadow-xl tabular-nums">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>{toast}</span>
          </div>
        </div>
      )}

      {!store.consent.accepted ? (
        <main>
          <ConsentOnboarding onAccept={handleAcceptConsent} onSpeak={speak} />
        </main>
      ) : (
        <main className="max-w-xl mx-auto px-4 pt-5 space-y-6">
          <VoiceMicBar
            promptHindi={HOME_GREETING}
            promptSubtext="Jaise: “Gupta ji ke yahan chinai, 650 roz, teen din”, “Aaj kaam ho gaya”, “Gupta ji ne 1,000 diye” ya “Mera hisaab”."
            listening={listening}
            interimTranscript={interimTranscript}
            lastTranscript={lastTranscript}
            failureCount={homeFailureCount}
            failureMessage={homeFailureMessage}
            voiceInputMode={store.settings.voiceInputMode}
            onStartStopMic={handleToggleHomeMic}
            onReplayPrompt={() => speak(HOME_GREETING, SPEECH_SCRIPTS.homeGreeting)}
            onSwitchToTapFallback={() => setTapHighlightMode(true)}
            onSimulateNoise={handleMockNoiseFailure}
          />

          <section
            aria-label="Quick tap actions"
            className={`rounded-2xl ${
              tapHighlightMode ? 'animate-rise-in p-3 bg-accent-soft border border-accent-line' : ''
            }`}
          >
            {tapHighlightMode && (
              <p
                data-testid="home-tap-fallback-banner"
                className="text-sm font-semibold text-accent-text px-1 pb-3"
              >
                Bina bole, yahan bade button dabayein.
              </p>
            )}
            <div className="grid grid-cols-2 gap-3">
              <ActionTile
                testId="home-new-deal-btn"
                icon={<PlusCircle className="w-6 h-6" />}
                tone="accent"
                title="Naya kaam darj"
                subtitle="Record a verbal deal"
                onClick={() =>
                  setActiveModal({
                    type: 'deal',
                    draft: {
                      employerName: null,
                      employerPhone: null,
                      workType: null,
                      dailyWage: null,
                      expectedDays: null,
                      originalTranscript: '',
                    },
                  })
                }
              />
              <ActionTile
                testId="home-log-day-btn"
                icon={<CalendarCheck className="w-6 h-6" />}
                tone="accent"
                title="Aaj kaam ho gaya"
                subtitle={selectedDeal ? "Log today's work" : 'Pehle kaam darj karein'}
                disabled={!selectedDeal}
                onClick={() =>
                  selectedDeal &&
                  setActiveModal({ type: 'quick_log', mode: 'day', dealId: selectedDeal.id })
                }
              />
              <ActionTile
                testId="home-log-payment-btn"
                icon={<IndianRupee className="w-6 h-6" />}
                tone="ok"
                title="Paisa mila"
                subtitle={selectedDeal ? 'Log a payment' : 'Pehle kaam darj karein'}
                disabled={!selectedDeal}
                onClick={() =>
                  selectedDeal &&
                  setActiveModal({ type: 'quick_log', mode: 'payment', dealId: selectedDeal.id })
                }
              />
              <ActionTile
                testId="home-hear-hisaab-btn"
                icon={<Volume2 className="w-6 h-6" />}
                tone="neutral"
                title="Mera hisaab"
                subtitle={
                  selectedSummary
                    ? `Baki ${formatINR(selectedSummary.balanceDue)}`
                    : 'Pehle kaam darj karein'
                }
                disabled={!selectedSummary}
                onClick={() => {
                  if (!selectedSummary) return;
                  speak(buildHisaabSpeech(selectedSummary), buildHisaabHindi(selectedSummary));
                  showToast(
                    `Mera hisaab: ${selectedSummary.daysWorked} din × ${formatINR(
                      selectedSummary.deal.dailyWage
                    )} − ${formatINR(selectedSummary.totalPaid)} = ${formatINR(
                      selectedSummary.balanceDue
                    )}`
                  );
                }}
              />
            </div>
          </section>

          {store.deals.length > 1 && (
            <section className="space-y-3" aria-label="Your deals">
              <div className="flex items-baseline justify-between gap-3 px-1">
                <h2 className="text-base font-bold text-ink">
                  Aapke kaam ({overallTotals.totalDeals})
                </h2>
                <p className="text-sm text-ink-3 tabular-nums">
                  Kul baki{' '}
                  <span className="font-semibold text-ink">
                    {formatINR(overallTotals.totalBalance)}
                  </span>
                </p>
              </div>
              <div className="flex gap-3 overflow-x-auto pb-1 snap-x snap-mandatory -mx-4 px-4">
                {store.deals.map((d) => {
                  const s = computeDealLedger(d, store.workDays, store.payments);
                  const isSelected = d.id === selectedDeal?.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedDealId(d.id)}
                      className={`snap-start shrink-0 p-4 rounded-2xl border text-left w-[220px] space-y-2 ${
                        isSelected
                          ? 'bg-surface border-accent shadow-sm'
                          : 'bg-surface/60 border-line hover:bg-surface'
                      }`}
                    >
                      <div>
                        <p className="font-bold text-base text-ink truncate">{d.employerName}</p>
                        <p className="text-sm text-ink-3 truncate tabular-nums">
                          {d.workType}, baki {formatINR(s.balanceDue)}
                        </p>
                      </div>
                      <DealStatusBadge status={d.confirmationStatus} compact />
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {selectedSummary ? (
            <HisaabView
              summary={selectedSummary}
              reminders={store.reminders}
              shares={store.shares}
              onSpeak={speak}
              onLogDay={(dealId) => setActiveModal({ type: 'quick_log', mode: 'day', dealId })}
              onLogPayment={(dealId) =>
                setActiveModal({ type: 'quick_log', mode: 'payment', dealId })
              }
              onOpenEmployerCall={(dealId) => setActiveModal({ type: 'employer_call', dealId })}
              onOpenSummaryShare={(dealId) => setActiveModal({ type: 'summary_share', dealId })}
            />
          ) : (
            <section className="rounded-2xl border border-dashed border-line-strong px-6 py-10 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-accent-soft text-accent-text flex items-center justify-center">
                <Briefcase className="w-7 h-7" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg font-bold text-ink">Abhi koi kaam darj nahin hai</h3>
                <p className="text-sm text-ink-3 max-w-[38ch] mx-auto leading-normal">
                  Mic dabakar apni deal boliye, jaise &ldquo;Gupta ji ke yahan chinai, 650 roz,
                  teen din&rdquo;.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDemoOpen(true)}
                className="min-h-11 px-5 rounded-xl bg-surface border border-line-strong text-ink font-semibold text-sm hover:bg-sunken"
              >
                Demo kholein
              </button>
            </section>
          )}

          <footer className="no-print text-center text-xs text-ink-3 px-4 pt-2 pb-4 leading-normal max-w-[52ch] mx-auto">
            Prototype for a Hindi and Hinglish pilot. Records stay in this browser. Employer
            calls, reminders and helpline shares are simulated.
          </footer>
        </main>
      )}

      {/* MODALS */}
      {activeModal.type === 'deal' && (
        <DealFlowModal
          initialDraft={activeModal.draft}
          recentEmployers={recentEmployers}
          voiceInputMode={store.settings.voiceInputMode}
          mockSignal={modalMockSignal}
          onSpeak={speak}
          onConfirmSave={handleSaveNewDeal}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      )}

      {activeModal.type === 'quick_log' && store.deals.length > 0 && (
        <QuickLogModal
          mode={activeModal.mode}
          deals={store.deals}
          initialDealId={activeModal.dealId}
          workDays={store.workDays}
          initialAmount={activeModal.initialAmount}
          initialTranscript={activeModal.initialTranscript}
          voiceInputMode={store.settings.voiceInputMode}
          mockSignal={modalMockSignal}
          onSpeak={speak}
          onSaveDay={handleSaveDay}
          onSavePayment={handleSavePayment}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      )}

      {activeModal.type === 'employer_call' && modalDeal && (
        <EmployerCallModal
          deal={modalDeal}
          voiceInputMode={store.settings.voiceInputMode}
          onSpeak={speak}
          onUpdatePhone={handleUpdateDealPhone}
          onRecordCallOutcome={handleRecordCallOutcome}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      )}

      {activeModal.type === 'summary_share' && modalSummary && (
        <SummaryShareModal
          summary={modalSummary}
          workerName={store.settings.workerName}
          onSpeak={speak}
          onSaveReminder={handleSaveReminder}
          onRecordShare={handleRecordShare}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      )}

      {aboutOpen && (
        <AboutLimitsModal
          workerName={store.settings.workerName}
          onChangeWorkerName={(workerName) =>
            setStore((prev) => ({
              ...prev,
              settings: { ...prev.settings, workerName },
            }))
          }
          voiceInputMode={store.settings.voiceInputMode}
          onChangeVoiceInputMode={(voiceInputMode) =>
            setStore((prev) => ({
              ...prev,
              settings: { ...prev.settings, voiceInputMode },
            }))
          }
          voicePersona={store.settings.voicePersona}
          onChangeVoicePersona={(voicePersona) =>
            setStore((prev) => ({
              ...prev,
              settings: { ...prev.settings, voicePersona },
            }))
          }
          onPreviewVoice={(persona) => {
            speakText(HOME_GREETING, true, {
              voicePersona: persona,
              hindiText: SPEECH_SCRIPTS.homeGreeting,
              onStart: () => setIsSpeaking(true),
              onEnd: () => setIsSpeaking(false),
            });
          }}
          onLoadSampleData={() => {
            const sample = createSampleDemoStore();
            setStore(sample);
            setSelectedDealId(sample.deals[0]?.id ?? null);
            setActiveModal({ type: 'none' });
            showToast('Sample case loaded: Gupta ji, 3 days × ₹650 − ₹1,000 = ₹950');
          }}
          onResetAllData={() => {
            const fresh = createEmptyStore();
            setStore(fresh);
            setSelectedDealId(null);
            setActiveModal({ type: 'none' });
            showToast('All records cleared. Starting fresh.');
          }}
          onReviewConsent={() => {
            setStore((prev) => ({
              ...prev,
              consent: { accepted: false },
            }));
            setActiveModal({ type: 'none' });
          }}
          onClose={() => setAboutOpen(false)}
        />
      )}

      {/* 3-Minute Demo & Mock Voice Simulator Drawer */}
      {demoOpen && (
        <DemoSimulatorDrawer
          onSendMockUtterance={handleMockUtterance}
          onTriggerNoiseFailure={handleMockNoiseFailure}
          onShowConsentScreen={() => {
            setActiveModal({ type: 'none' });
            setStore((prev) => ({ ...prev, consent: { accepted: false } }));
          }}
          onOpenEmployerCall={() => {
            if (selectedDeal) {
              setActiveModal({ type: 'employer_call', dealId: selectedDeal.id });
            }
          }}
          onOpenSummaryShare={() => {
            if (selectedDeal) {
              setActiveModal({ type: 'summary_share', dealId: selectedDeal.id });
            }
          }}
          onLoadSampleCase={() => {
            const sample = createSampleDemoStore();
            setStore(sample);
            setSelectedDealId(sample.deals[0]?.id ?? null);
            setActiveModal({ type: 'none' });
            showToast('Loaded ₹950 sample case (3 × ₹650 − ₹1,000 = ₹950)');
          }}
          onResetDemo={() => {
            const fresh = createEmptyStore();
            setStore(fresh);
            setSelectedDealId(null);
            setActiveModal({ type: 'none' });
            showToast('Demo reset to Step 1 (Consent Screen).');
          }}
          hasActiveDeal={Boolean(selectedDeal)}
          onClose={() => setDemoOpen(false)}
        />
      )}
    </div>
  );
}

export default App;

function ActionTile({
  testId,
  icon,
  tone,
  title,
  subtitle,
  disabled = false,
  onClick,
}: {
  testId: string;
  icon: React.ReactNode;
  tone: 'accent' | 'ok' | 'neutral';
  title: string;
  subtitle: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  const toneClass =
    tone === 'accent'
      ? 'bg-accent-soft text-accent-text'
      : tone === 'ok'
      ? 'bg-ok-soft text-ok-text'
      : 'bg-sunken text-ink-2';
  return (
    <button
      type="button"
      data-testid={testId}
      disabled={disabled}
      onClick={onClick}
      className="group min-h-[104px] p-4 rounded-2xl bg-surface border border-line shadow-xs text-left flex flex-col justify-between gap-3 hover:border-line-strong hover:shadow-sm disabled:opacity-50 disabled:shadow-none disabled:hover:border-line"
    >
      <span className={`w-11 h-11 rounded-xl flex items-center justify-center ${toneClass}`}>
        {icon}
      </span>
      <span className="block">
        <span className="block font-bold text-base text-ink leading-tight">{title}</span>
        <span className="block text-sm text-ink-3 leading-snug mt-0.5 tabular-nums">{subtitle}</span>
      </span>
    </button>
  );
}
