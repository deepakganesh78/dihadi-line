import { useCallback, useEffect, useRef, useState } from 'react';
import { Calendar, CheckCircle2, Edit3, IndianRupee, Keyboard, Mic, Volume2, X } from 'lucide-react';
import { Deal, WorkDayLog } from '../types/dihadi';
import { formatINR } from '../lib/numbers';
import { formatFriendlyDate, suggestNextWorkDate, todayDateString } from '../lib/ledger';
import { SPEECH_SCRIPTS } from '../lib/hindiSpeech';
import { isUnclearOrNoise, parsePaymentAmountSlot, parseYesNo } from '../lib/parser';
import { startListening, stopListening } from '../lib/speech';
import { VoiceMicBar } from './VoiceMicBar';
import { WorkerClaimTag } from './TrustBadges';
import { MockVoiceSignal } from './DealFlowModal';

interface QuickLogModalProps {
  mode: 'day' | 'payment';
  deals: Deal[];
  initialDealId: string;
  workDays: WorkDayLog[];
  initialAmount?: number | null;
  initialTranscript?: string;
  voiceInputMode: 'auto' | 'mock';
  mockSignal: MockVoiceSignal | null;
  onSpeak: (text: string, hindiText?: string) => void;
  onSaveDay: (payload: { dealId: string; date: string; transcript?: string }) => void;
  onSavePayment: (payload: {
    dealId: string;
    amount: number;
    date: string;
    transcript?: string;
  }) => void;
  onClose: () => void;
}

const PAYMENT_PRESETS = [200, 500, 1000, 1500, 2000, 3000];

export function QuickLogModal({
  mode,
  deals,
  initialDealId,
  workDays,
  initialAmount = null,
  initialTranscript = '',
  voiceInputMode,
  mockSignal,
  onSpeak,
  onSaveDay,
  onSavePayment,
  onClose,
}: QuickLogModalProps) {
  const [selectedDealId, setSelectedDealId] = useState(initialDealId || deals[0]?.id || '');
  const selectedDeal = deals.find((d) => d.id === selectedDealId) ?? deals[0];
  const dealDays = workDays.filter((w) => w.dealId === selectedDeal?.id);

  const [date, setDate] = useState(() =>
    mode === 'day' ? suggestNextWorkDate(dealDays) : todayDateString()
  );
  const [amount, setAmount] = useState<number | null>(initialAmount);
  const [customAmount, setCustomAmount] = useState(initialAmount ? String(initialAmount) : '');
  const [transcript, setTranscript] = useState(initialTranscript);

  const [inputMode, setInputMode] = useState<'voice' | 'tap'>('voice');
  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [failureCount, setFailureCount] = useState(0);
  const [failureMessage, setFailureMessage] = useState<string | null>(null);

  const lastProcessedSignalRef = useRef<number>(mockSignal?.id ?? 0);

  const isConfirming = mode === 'day' || amount !== null;

  useEffect(() => {
    if (!selectedDeal) return;
    if (mode === 'day') {
      onSpeak(
        `${selectedDeal.employerName} ke yahan ${selectedDeal.workType} ka 1 din (${selectedDeal.dailyWage} rupaye) darj karein? Save karne ke liye Haan bolein ya neeche button dabayein.`,
        `${selectedDeal.employerName} के यहाँ एक दिन का काम, ${selectedDeal.dailyWage} रुपये दर्ज करें? सेव करने के लिए हाँ बोलिए, या नीचे बटन दबाइए।`
      );
    } else if (amount !== null) {
      onSpeak(
        `${selectedDeal.employerName} ne ${amount} rupaye diye. Kya yeh sahi hai? Save karne ke liye Haan bolein ya neeche button dabayein.`,
        `${selectedDeal.employerName} ने ${amount} रुपये दिए। क्या यह सही है? सेव करने के लिए हाँ बोलिए, या नीचे बटन दबाइए।`
      );
    } else {
      onSpeak(
        `${selectedDeal.employerName} se kitne rupaye mile? Raqam bolein.`,
        `${selectedDeal.employerName} से कितने रुपये मिले? कृपया रकम बोलिए।`
      );
    }
    // Speak on state transition
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, amount, selectedDeal?.id]);

  const recordFailure = useCallback(() => {
    const next = failureCount + 1;
    setFailureCount(next);
    if (next >= 2) {
      const msg =
        'Mujhe theek se sunai nahin diya. Ab neeche bade tap button se chunein.';
      setFailureMessage(msg);
      setInputMode('tap');
      onSpeak(msg, SPEECH_SCRIPTS.unclearSwitchToTap);
    } else {
      const msg = 'Mujhe theek se sunai nahin diya. Dobara boliye.';
      setFailureMessage(msg);
      onSpeak(msg, SPEECH_SCRIPTS.unclearRetry);
    }
  }, [failureCount, onSpeak]);

  const handleConfirm = useCallback(() => {
    if (!selectedDeal) return;
    stopListening();
    if (mode === 'day') {
      onSaveDay({
        dealId: selectedDeal.id,
        date,
        transcript: transcript || 'Aaj kaam ho gaya',
      });
    } else if (amount !== null && amount > 0) {
      onSavePayment({
        dealId: selectedDeal.id,
        amount,
        date,
        transcript: transcript || `${selectedDeal.employerName} ne ${formatINR(amount)} diye`,
      });
    }
  }, [amount, date, mode, onSaveDay, onSavePayment, selectedDeal, transcript]);

  const handleVoiceTranscript = useCallback(
    (raw: string, confidence = 0.9) => {
      setTranscript(raw);
      if (isUnclearOrNoise(raw, confidence)) {
        recordFailure();
        return;
      }

      if (isConfirming) {
        const yn = parseYesNo(raw);
        if (yn === 'yes') {
          handleConfirm();
        } else if (yn === 'no') {
          if (mode === 'payment') {
            setAmount(null);
            setCustomAmount('');
            onSpeak('Theek hai, sahi raqam dobara bolein ya chunein.');
          } else {
            onClose();
          }
        } else {
          recordFailure();
        }
      } else {
        // Asking for payment amount
        const parsed = parsePaymentAmountSlot(raw);
        if (parsed === null) {
          recordFailure();
          return;
        }
        setFailureCount(0);
        setFailureMessage(null);
        setAmount(parsed);
        setCustomAmount(String(parsed));
      }
    },
    [handleConfirm, isConfirming, mode, onClose, onSpeak, recordFailure]
  );

  useEffect(() => {
    if (!mockSignal || mockSignal.id === lastProcessedSignalRef.current) return;
    lastProcessedSignalRef.current = mockSignal.id;
    if (mockSignal.type === 'noise') {
      recordFailure();
    } else if (mockSignal.type === 'utterance' && mockSignal.text) {
      handleVoiceTranscript(mockSignal.text, 0.95);
    }
  }, [mockSignal, handleVoiceTranscript, recordFailure]);

  const handleToggleMic = () => {
    if (listening) {
      stopListening();
      setListening(false);
      return;
    }
    if (voiceInputMode === 'mock') {
      onSpeak('Mock Voice mode chalu hai. Demo panel ya neeche tap button use karein.');
      return;
    }
    setListening(true);
    startListening({
      lang: 'hi-IN',
      onInterim: (t) => setInterimText(t),
      onResult: (r) => {
        setListening(false);
        setInterimText('');
        handleVoiceTranscript(r.transcript, r.confidence);
      },
      onError: (err) => {
        setListening(false);
        setInterimText('');
        if (err.code === 'aborted') return;
        if (err.code === 'not-allowed' || err.code === 'unsupported') {
          setFailureMessage(err.message);
          setInputMode('tap');
        } else {
          recordFailure();
        }
      },
      onEnd: () => setListening(false),
    });
  };

  if (!selectedDeal) return null;

  const sameDateExists = mode === 'day' && dealDays.some((d) => d.date === date);

  return (
    <div
      className="fixed inset-0 z-40 bg-scrim backdrop-blur-[2px] animate-fade-in flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'day' ? 'Log Day Worked' : 'Log Payment Received'}
    >
      <div className="bg-sunken w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl animate-sheet-in border border-line shadow-2xl">
        <div className="sticky top-0 bg-surface border-b border-line px-5 py-3.5 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-ink">
              {mode === 'day' ? 'Aaj kaam ho gaya' : 'Paisa mila'}
            </h2>
            <div className="mt-0.5">
              <WorkerClaimTag label="Worker-Recorded Entry" />
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopListening();
              onClose();
            }}
            aria-label="Close"
            className="w-10 h-10 rounded-xl bg-sunken flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Deal Selector if multiple */}
          {deals.length > 1 && (
            <div className="space-y-1">
              <label className="text-xs font-bold text-ink-3">Kaunsa Kaam / Thekedar:</label>
              <select
                value={selectedDeal.id}
                onChange={(e) => {
                  const newId = e.target.value;
                  setSelectedDealId(newId);
                  if (mode === 'day') {
                    setDate(suggestNextWorkDate(workDays.filter((w) => w.dealId === newId)));
                  }
                }}
                className="w-full h-12 px-3 rounded-xl border border-line-strong bg-surface font-bold text-base"
              >
                {deals.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.employerName}, {d.workType} ({formatINR(d.dailyWage)}/din)
                  </option>
                ))}
              </select>
            </div>
          )}

          {isConfirming ? (
            /* CONFIRMATION CARD */
            <div className="space-y-4">
              <div
                data-testid={mode === 'day' ? 'confirm-day-card' : 'confirm-payment-card'}
                className="bg-surface rounded-2xl border border-accent p-5 space-y-3 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-accent-text">
                    Save se pehle jaanch lijiye
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      mode === 'day'
                        ? onSpeak(
                            `${selectedDeal.employerName} ke yahan 1 din kaam, ${selectedDeal.dailyWage} rupaye. Kya yeh sahi hai?`,
                            `${selectedDeal.employerName} के यहाँ एक दिन का काम, ${selectedDeal.dailyWage} रुपये। क्या यह सही है?`
                          )
                        : onSpeak(
                            `${selectedDeal.employerName} ne ${amount} rupaye diye. Kya yeh sahi hai?`,
                            `${selectedDeal.employerName} ने ${amount} रुपये दिए। क्या यह सही है?`
                          )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-accent-soft text-accent-text text-xs font-bold"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    Sunein
                  </button>
                </div>

                <div className="space-y-1">
                  <p className="text-sm font-bold text-ink-3">
                    {selectedDeal.employerName}, {selectedDeal.workType}
                  </p>
                  {mode === 'day' ? (
                    <p className="text-2xl font-bold text-ink">
                      +1 Din Kaam ({formatINR(selectedDeal.dailyWage)})
                    </p>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-3xl font-bold text-ok-text">
                        {formatINR(amount ?? 0)} mile
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setAmount(null);
                          setInputMode('tap');
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-line-strong bg-sunken text-xs font-bold"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Badlein
                      </button>
                    </div>
                  )}
                </div>

                {/* Date field */}
                <div className="pt-2 border-t border-line flex items-center justify-between gap-2">
                  <label
                    htmlFor="log-date-input"
                    className="text-xs font-bold text-ink-3 flex items-center gap-1.5"
                  >
                    <Calendar className="w-4 h-4 text-accent-text" />
                    Tareekh ({formatFriendlyDate(date)}):
                  </label>
                  <input
                    id="log-date-input"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="h-10 px-2.5 rounded-xl border border-line-strong bg-sunken text-ink text-sm font-bold"
                  />
                </div>

                {sameDateExists && (
                  <p className="text-xs font-bold text-claim-text bg-claim-soft rounded-xl px-3 py-2">
                    Is tareekh ({formatFriendlyDate(date)}) ka ek din pehle se darj hai. Agar doosre din ka darj karna hai toh upar tareekh badal sakte hain.
                  </p>
                )}

                {mode === 'day' && (
                  <p className="text-xs text-ink-3 bg-sunken rounded-xl px-3 py-2 border border-line">
                    Note: Kaam ke din hamesha <strong>Worker-Recorded</strong> rehte hain. Thekedar ki deal confirmation dinon ki pushti nahin karti.
                  </p>
                )}

                {transcript && (
                  <p className="text-xs text-ink-3">
                    <strong>Aapne kaha:</strong> &ldquo;{transcript}&rdquo;
                  </p>
                )}
              </div>

              <VoiceMicBar
                compact
                promptHindi="Kya yeh sahi hai? Save karne ke liye “Haan” boliye."
                listening={listening}
                interimTranscript={interimText}
                lastTranscript={transcript}
                failureCount={failureCount}
                failureMessage={failureMessage}
                voiceInputMode={voiceInputMode}
                onStartStopMic={handleToggleMic}
                onReplayPrompt={() => onSpeak('Save karne ke liye Haan bolein ya neeche button dabayein.')}
              />

              <button
                type="button"
                data-testid={mode === 'day' ? 'confirm-save-day-btn' : 'confirm-save-payment-btn'}
                onClick={handleConfirm}
                className="w-full min-h-[60px] rounded-xl bg-ok hover:bg-ok-strong text-on-solid font-bold text-lg shadow-md flex items-center justify-center gap-2 transition"
              >
                <CheckCircle2 className="w-6 h-6" />
                <span>Haan, save karein</span>
              </button>
            </div>
          ) : (
            /* PAYMENT AMOUNT ENTRY (Voice + 2-fail Tap Fallback) */
            <div className="space-y-4">
              {inputMode === 'voice' ? (
                <VoiceMicBar
                  promptHindi={`${selectedDeal.employerName} se kitne rupaye mile?`}
                  promptSubtext="Jaise: '1,000 rupaye mile'. The app never guesses an amount."
                  listening={listening}
                  interimTranscript={interimText}
                  lastTranscript={transcript}
                  failureCount={failureCount}
                  failureMessage={failureMessage}
                  voiceInputMode={voiceInputMode}
                  onStartStopMic={handleToggleMic}
                  onReplayPrompt={() =>
                    onSpeak(`${selectedDeal.employerName} se kitne rupaye mile?`)
                  }
                  onSwitchToTapFallback={() => setInputMode('tap')}
                  onSimulateNoise={recordFailure}
                />
              ) : (
                <div className="bg-surface rounded-2xl border border-accent p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-accent-text flex items-center gap-1">
                      <Keyboard className="w-4 h-4" />
                      Kitne rupaye mile?
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setInputMode('voice');
                        setFailureCount(0);
                        setFailureMessage(null);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-sunken border border-line-strong text-xs font-bold"
                    >
                      <Mic className="w-3.5 h-3.5 text-accent-text" />
                      Voice
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {PAYMENT_PRESETS.map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => {
                          setAmount(amt);
                          setCustomAmount(String(amt));
                        }}
                        className="min-h-[54px] rounded-xl border border-line bg-sunken hover:border-accent hover:bg-accent-soft font-bold text-lg text-ink"
                      >
                        {formatINR(amt)}
                      </button>
                    ))}
                  </div>

                  <label htmlFor="tap-custom-amount" className="block text-sm font-semibold text-ink-2">
                    Koi aur raqam
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex-1 min-w-0">
                      <IndianRupee className="w-5 h-5 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="tap-custom-amount"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        value={customAmount}
                        onChange={(e) => setCustomAmount(e.target.value)}
                        placeholder="1000"
                        className="w-full h-14 pl-10 pr-4 rounded-xl border border-line-strong bg-surface text-ink placeholder:text-ink-3 text-lg font-semibold tabular-nums focus:border-accent focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={!customAmount || Number(customAmount) < 1}
                      onClick={() => setAmount(Math.round(Number(customAmount)))}
                      className="px-5 h-14 rounded-xl bg-accent hover:bg-accent-strong disabled:opacity-40 text-on-solid font-bold"
                    >
                      Aage
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
