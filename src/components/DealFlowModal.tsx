import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Delete,
  Edit3,
  Keyboard,
  Mic,
  Phone,
  Volume2,
  X,
} from 'lucide-react';
import { DealDraft, DealSlotField } from '../types/dihadi';
import {
  WORK_TYPE_OPTIONS,
  isUnclearOrNoise,
  parseDaysSlot,
  parseEmployerNameSlot,
  parsePhoneSlot,
  parseWageSlot,
  parseWorkTypeSlot,
  parseYesNo,
} from '../lib/parser';
import { formatINR, formatPhoneDisplay } from '../lib/numbers';
import { buildDealReadbackSpeech } from '../lib/ledger';
import {
  buildDealReadbackHindi,
  SLOT_HINDI_SPEECH,
  SPEECH_SCRIPTS,
} from '../lib/hindiSpeech';
import { startListening, stopListening } from '../lib/speech';
import { VoiceMicBar } from './VoiceMicBar';
import { DealStatusBadge } from './TrustBadges';

export interface MockVoiceSignal {
  id: number;
  type: 'utterance' | 'noise';
  text?: string;
}

interface DealFlowModalProps {
  initialDraft: DealDraft;
  recentEmployers: string[];
  voiceInputMode: 'auto' | 'mock';
  mockSignal: MockVoiceSignal | null;
  onSpeak: (text: string, hindiText?: string) => void;
  onConfirmSave: (dealData: {
    employerName: string;
    employerPhone: string | null;
    workType: string;
    dailyWage: number;
    expectedDays: number;
    originalTranscript: string;
  }) => void;
  onClose: () => void;
}

const SLOT_ORDER: DealSlotField[] = [
  'employerName',
  'workType',
  'dailyWage',
  'expectedDays',
  'employerPhone',
];

const WAGE_PRESETS = [400, 500, 550, 600, 650, 700, 800, 1000];
const DAY_PRESETS = [1, 2, 3, 4, 5, 6, 7, 10, 15, 30];

function getNextMissingSlot(draft: DealDraft): DealSlotField | 'confirm' {
  for (const field of SLOT_ORDER) {
    if (field === 'employerPhone') {
      if (!draft.employerPhone && !draft.phoneSkipped) return 'employerPhone';
      continue;
    }
    if (draft[field] === null || draft[field] === '') {
      return field;
    }
  }
  return 'confirm';
}

function getPromptForSlot(slot: DealSlotField): { hindi: string; sub: string } {
  switch (slot) {
    case 'employerName':
      return {
        hindi: 'Thekedar ya malik ka naam kya hai?',
        sub: 'Employer / contractor name (e.g., "Gupta ji")',
      };
    case 'workType':
      return {
        hindi: 'Kaunsa kaam tay hua hai? Jaise chinai, plaster ya beldari.',
        sub: 'Work type (preserves your Hindi/Hinglish words)',
      };
    case 'dailyWage':
      return {
        hindi: 'Roz ki dihadi kitne rupaye tay hui hai?',
        sub: 'Daily wage in rupees. The app never guesses a wage.',
      };
    case 'expectedDays':
      return {
        hindi: 'Yeh kaam kitne din chalega?',
        sub: 'Expected number of days',
      };
    case 'employerPhone':
      return {
        hindi: 'Thekedar ka 10-digit phone number bolein.',
        sub: 'App never guesses a phone number. You may skip if you do not have it right now.',
      };
  }
}

export function DealFlowModal({
  initialDraft,
  recentEmployers,
  voiceInputMode,
  mockSignal,
  onSpeak,
  onConfirmSave,
  onClose,
}: DealFlowModalProps) {
  const [draft, setDraft] = useState<DealDraft>(initialDraft);
  const [editingField, setEditingField] = useState<DealSlotField | null>(null);
  const [inputMode, setInputMode] = useState<'voice' | 'tap'>('voice');
  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [lastSpoken, setLastSpoken] = useState(initialDraft.originalTranscript || '');
  const [failureCount, setFailureCount] = useState(0);
  const [failureMessage, setFailureMessage] = useState<string | null>(null);

  // Manual/tap state for current slot
  const [textInput, setTextInput] = useState('');
  const [dialpadValue, setDialpadValue] = useState(initialDraft.employerPhone ?? '');

  const currentStep: DealSlotField | 'confirm' = editingField ?? getNextMissingSlot(draft);
  const lastProcessedSignalRef = useRef<number>(mockSignal?.id ?? 0);

  // Reset failure counter & speak prompt whenever step changes
  useEffect(() => {
    stopListening();
    setListening(false);
    setInterimText('');
    setFailureCount(0);
    setFailureMessage(null);
    setInputMode('voice');

    if (currentStep === 'confirm') {
      if (
        draft.employerName &&
        draft.workType &&
        draft.dailyWage !== null &&
        draft.expectedDays !== null
      ) {
        const readback = buildDealReadbackSpeech({
          employerName: draft.employerName,
          employerPhone: draft.employerPhone,
          workType: draft.workType,
          dailyWage: draft.dailyWage,
          expectedDays: draft.expectedDays,
        });
        const readbackHindi = buildDealReadbackHindi({
          employerName: draft.employerName,
          employerPhone: draft.employerPhone,
          workType: draft.workType,
          dailyWage: draft.dailyWage,
          expectedDays: draft.expectedDays,
        });
        onSpeak(readback, readbackHindi);
      }
    } else {
      const prompt = getPromptForSlot(currentStep);
      onSpeak(prompt.hindi, SLOT_HINDI_SPEECH[currentStep]);
      if (currentStep === 'employerPhone') {
        setDialpadValue(draft.employerPhone ?? '');
      } else if (currentStep === 'employerName') {
        setTextInput(draft.employerName ?? '');
      } else if (currentStep === 'workType') {
        setTextInput(draft.workType ?? '');
      } else if (currentStep === 'dailyWage') {
        setTextInput(draft.dailyWage ? String(draft.dailyWage) : '');
      } else if (currentStep === 'expectedDays') {
        setTextInput(draft.expectedDays ? String(draft.expectedDays) : '');
      }
    }
    // Only trigger when step changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStep]);

  const recordFailure = useCallback(
    (customReason?: string) => {
      const next = failureCount + 1;
      setFailureCount(next);
      if (next >= 2) {
        const msg =
          'Mujhe theek se sunai nahin diya. Shor zyada lag raha hai, ab neeche bade button se chunein.';
        setFailureMessage(msg);
        setInputMode('tap');
        onSpeak(msg, SPEECH_SCRIPTS.unclearSwitchToTap);
      } else {
        const msg = customReason ?? 'Mujhe theek se sunai nahin diya. Dobara boliye.';
        setFailureMessage(msg);
        onSpeak('Mujhe theek se sunai nahin diya. Dobara boliye.', SPEECH_SCRIPTS.unclearRetry);
      }
    },
    [failureCount, onSpeak]
  );

  const commitSlotValue = useCallback(
    (field: DealSlotField, value: string | number | null, skippedPhone = false) => {
      setFailureCount(0);
      setFailureMessage(null);
      setDraft((prev) => {
        if (field === 'employerPhone') {
          return {
            ...prev,
            employerPhone: skippedPhone ? null : (value as string | null),
            phoneSkipped: skippedPhone,
          };
        }
        return {
          ...prev,
          [field]: value,
        };
      });
      setEditingField(null);
    },
    []
  );

  const handleConfirmDeal = useCallback(() => {
    if (
      !draft.employerName ||
      !draft.workType ||
      draft.dailyWage === null ||
      draft.expectedDays === null
    ) {
      return;
    }
    stopListening();
    const transcript =
      draft.originalTranscript.trim() ||
      `${draft.employerName} ke yahan ${draft.workType}, ${draft.dailyWage} roz, ${draft.expectedDays} din`;
    onConfirmSave({
      employerName: draft.employerName,
      employerPhone: draft.employerPhone,
      workType: draft.workType,
      dailyWage: draft.dailyWage,
      expectedDays: draft.expectedDays,
      originalTranscript: transcript,
    });
  }, [draft, onConfirmSave]);

  const handleVoiceTranscript = useCallback(
    (raw: string, confidence = 0.9) => {
      setLastSpoken(raw);
      if (isUnclearOrNoise(raw, confidence)) {
        recordFailure();
        return;
      }

      if (currentStep === 'confirm') {
        const yn = parseYesNo(raw);
        if (yn === 'yes') {
          handleConfirmDeal();
        } else if (yn === 'no') {
          onSpeak('Theek hai, jo detail badalni ho us par Badlein dabayein.');
          setFailureMessage('Koi detail badalni hai toh upar “Badlein” dabaiye.');
        } else {
          recordFailure();
        }
        return;
      }

      switch (currentStep) {
        case 'employerName': {
          const parsed = parseEmployerNameSlot(raw);
          if (!parsed) {
            recordFailure();
            return;
          }
          commitSlotValue('employerName', parsed);
          break;
        }
        case 'workType': {
          const parsed = parseWorkTypeSlot(raw);
          if (!parsed) {
            recordFailure();
            return;
          }
          commitSlotValue('workType', parsed);
          break;
        }
        case 'dailyWage': {
          const parsed = parseWageSlot(raw);
          if (parsed === null) {
            recordFailure();
            return;
          }
          commitSlotValue('dailyWage', parsed);
          break;
        }
        case 'expectedDays': {
          const parsed = parseDaysSlot(raw);
          if (parsed === null) {
            recordFailure();
            return;
          }
          commitSlotValue('expectedDays', parsed);
          break;
        }
        case 'employerPhone': {
          const lower = raw.toLowerCase();
          if (/\b(skip|nahin pata|nahi pata|baad mein|bad me|nahin hai)\b/.test(lower)) {
            commitSlotValue('employerPhone', null, true);
            return;
          }
          const parsed = parsePhoneSlot(raw);
          if (!parsed) {
            recordFailure();
            return;
          }
          commitSlotValue('employerPhone', parsed, false);
          break;
        }
      }
    },
    [commitSlotValue, currentStep, handleConfirmDeal, onSpeak, recordFailure]
  );

  // React to Demo Simulator mock signals
  useEffect(() => {
    if (!mockSignal || mockSignal.id === lastProcessedSignalRef.current) return;
    lastProcessedSignalRef.current = mockSignal.id;
    if (mockSignal.type === 'noise') {
      setLastSpoken('[site noise, drill sound, unclear]');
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
      onSpeak('Mock Voice mode chalu hai. Demo panel ya neeche tap buttons use karein.');
      return;
    }
    setListening(true);
    setInterimText('');
    startListening({
      lang: 'hi-IN',
      onInterim: (txt) => setInterimText(txt),
      onResult: (res) => {
        setListening(false);
        setInterimText('');
        handleVoiceTranscript(res.transcript, res.confidence);
      },
      onError: (err) => {
        setListening(false);
        setInterimText('');
        if (err.code === 'aborted') return;
        if (err.code === 'not-allowed' || err.code === 'unsupported') {
          setFailureMessage(err.message);
          setInputMode('tap');
          onSpeak(err.message);
        } else {
          recordFailure();
        }
      },
      onEnd: () => setListening(false),
    });
  };

  const completedCount = SLOT_ORDER.filter((f) =>
    f === 'employerPhone' ? Boolean(draft.employerPhone || draft.phoneSkipped) : Boolean(draft[f])
  ).length;

  return (
    <div
      className="fixed inset-0 z-40 bg-scrim backdrop-blur-[2px] animate-fade-in flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Record New Work Deal"
    >
      <div className="bg-sunken w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl animate-sheet-in border border-line shadow-2xl">
        {/* Top bar */}
        <div className="sticky top-0 z-10 bg-surface border-b border-line px-5 py-3.5 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-ink">
              {currentStep === 'confirm' ? 'Sunein aur pakka karein' : 'Naya kaam darj karein'}
            </h2>
            <p className="text-xs font-semibold text-ink-3">
              {currentStep === 'confirm'
                ? 'Check everything before it is saved'
                : `Sawal ${Math.min(completedCount + 1, 5)} of 5`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopListening();
              onClose();
            }}
            aria-label="Cancel new deal"
            className="w-10 h-10 rounded-xl bg-sunken text-ink flex items-center justify-center hover:bg-muted"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Captured summary pills so worker always sees what was understood */}
        <div className="px-5 pt-4">
          <div className="flex flex-wrap gap-1.5">
            {draft.employerName && (
              <span className="px-2.5 py-1 rounded-full bg-surface border border-line-strong text-xs font-bold text-ink">
                Thekedar: {draft.employerName}
              </span>
            )}
            {draft.workType && (
              <span className="px-2.5 py-1 rounded-full bg-surface border border-line-strong text-xs font-bold text-ink">
                Kaam: {draft.workType}
              </span>
            )}
            {draft.dailyWage !== null && (
              <span className="px-2.5 py-1 rounded-full bg-surface border border-line-strong text-xs font-bold text-ink">
                Dihadi: {formatINR(draft.dailyWage)}/din
              </span>
            )}
            {draft.expectedDays !== null && (
              <span className="px-2.5 py-1 rounded-full bg-surface border border-line-strong text-xs font-bold text-ink">
                Din: {draft.expectedDays}
              </span>
            )}
            {draft.employerPhone && (
              <span className="px-2.5 py-1 rounded-full bg-surface border border-line-strong text-xs font-bold text-ink">
                Phone: {formatPhoneDisplay(draft.employerPhone)}
              </span>
            )}
          </div>
        </div>

        <div className="p-5 space-y-4">
          {currentStep === 'confirm' ? (
            /* STEP 2: READ-BACK & EXPLICIT CONFIRMATION */
            <div data-testid="deal-readback-card" className="space-y-4">
              <div className="bg-surface rounded-2xl border border-accent p-4 sm:p-5 space-y-4 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-accent-text">
                    Save se pehle jaanch lijiye
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (
                        draft.employerName &&
                        draft.workType &&
                        draft.dailyWage !== null &&
                        draft.expectedDays !== null
                      ) {
                        onSpeak(
                          buildDealReadbackSpeech({
                            employerName: draft.employerName,
                            employerPhone: draft.employerPhone,
                            workType: draft.workType,
                            dailyWage: draft.dailyWage,
                            expectedDays: draft.expectedDays,
                          }),
                          buildDealReadbackHindi({
                            employerName: draft.employerName,
                            employerPhone: draft.employerPhone,
                            workType: draft.workType,
                            dailyWage: draft.dailyWage,
                            expectedDays: draft.expectedDays,
                          })
                        );
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-accent-soft border border-accent-line text-accent-text text-xs font-bold"
                  >
                    <Volume2 className="w-4 h-4" />
                    Dobara sunein
                  </button>
                </div>

                <div className="divide-y divide-line">
                  <ReadbackRow
                    label="Thekedar ya malik"
                    value={draft.employerName ?? 'Not set'}
                    onEdit={() => setEditingField('employerName')}
                  />
                  <ReadbackRow
                    label="Phone number"
                    value={formatPhoneDisplay(draft.employerPhone)}
                    onEdit={() => setEditingField('employerPhone')}
                  />
                  <ReadbackRow
                    label="Kaam"
                    value={draft.workType ?? 'Not set'}
                    onEdit={() => setEditingField('workType')}
                  />
                  <ReadbackRow
                    label="Roz ki dihadi"
                    value={draft.dailyWage !== null ? `${formatINR(draft.dailyWage)} / din` : 'Not set'}
                    highlight
                    onEdit={() => setEditingField('dailyWage')}
                  />
                  <ReadbackRow
                    label="Kitne din"
                    value={draft.expectedDays !== null ? `${draft.expectedDays} din` : 'Not set'}
                    onEdit={() => setEditingField('expectedDays')}
                  />
                </div>

                {draft.dailyWage !== null && draft.expectedDays !== null && (
                  <div className="rounded-2xl bg-sunken border border-line p-3 flex items-center justify-between">
                    <span className="text-sm font-bold text-ink-2">
                      Andazan kul ({draft.expectedDays} × {formatINR(draft.dailyWage)})
                    </span>
                    <span className="text-xl font-bold text-ink">
                      {formatINR(draft.dailyWage * draft.expectedDays)}
                    </span>
                  </div>
                )}

                {draft.originalTranscript && (
                  <div className="text-xs text-ink-3 bg-sunken rounded-xl px-3 py-2 border border-line">
                    <span className="font-semibold">Aapke shabd:</span> &ldquo;
                    {draft.originalTranscript}&rdquo;
                  </div>
                )}

                <div className="pt-1">
                  <DealStatusBadge status="employer_pending" />
                  <p className="text-xs text-ink-3 mt-1.5">
                    Save hone par yeh abhi <strong>worker claim only</strong> rahega. Baad mein aap chahein toh simulated employer call kar sakte hain.
                  </p>
                </div>
              </div>

              {/* Voice confirm option */}
              <VoiceMicBar
                compact
                promptHindi="Kya yeh sab sahi hai? Save karne ke liye “Haan” boliye."
                promptSubtext="Kuch galat ho toh upar “Badlein” dabaiye."
                listening={listening}
                interimTranscript={interimText}
                lastTranscript={lastSpoken}
                failureCount={failureCount}
                failureMessage={failureMessage}
                voiceInputMode={voiceInputMode}
                onStartStopMic={handleToggleMic}
                onReplayPrompt={() =>
                  onSpeak(
                    'Kya yeh sab sahi hai? Save karne ke liye Haan bolein ya neeche button dabayein.',
                    SPEECH_SCRIPTS.confirmBeforeSave
                  )
                }
              />

              {/* Big Confirm / Save Button */}
              <button
                type="button"
                data-testid="confirm-save-deal-btn"
                onClick={handleConfirmDeal}
                className="w-full min-h-[60px] rounded-xl bg-ok hover:bg-ok-strong text-on-solid font-bold text-lg shadow-md flex items-center justify-center gap-2 transition px-4 py-3"
              >
                <CheckCircle2 className="w-6 h-6" />
                <span>Haan, sahi hai. Save karein</span>
              </button>
            </div>
          ) : (
            /* SLOT-FILLING ONE QUESTION AT A TIME */
            <div className="space-y-4">
              {inputMode === 'voice' ? (
                <VoiceMicBar
                  promptHindi={getPromptForSlot(currentStep).hindi}
                  promptSubtext={getPromptForSlot(currentStep).sub}
                  listening={listening}
                  interimTranscript={interimText}
                  lastTranscript={lastSpoken}
                  failureCount={failureCount}
                  failureMessage={failureMessage}
                  voiceInputMode={voiceInputMode}
                  onStartStopMic={handleToggleMic}
                  onReplayPrompt={() =>
                    onSpeak(getPromptForSlot(currentStep).hindi, SLOT_HINDI_SPEECH[currentStep])
                  }
                  onSwitchToTapFallback={() => setInputMode('tap')}
                  onSimulateNoise={() => {
                    setLastSpoken('[site noise, drill and traffic]');
                    recordFailure();
                  }}
                />
              ) : (
                /* LARGE TAP CONTROLS & MANUAL ENTRY FALLBACK */
                <div
                  data-testid="tap-fallback-panel"
                  className="bg-surface rounded-2xl border border-accent p-4 sm:p-5 space-y-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-accent-text">
                        <Keyboard className="w-4 h-4" />
                        Bade button
                      </span>
                      <h3 className="text-lg font-bold text-ink mt-1">
                        {getPromptForSlot(currentStep).hindi}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setInputMode('voice');
                        setFailureCount(0);
                        setFailureMessage(null);
                      }}
                      className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-sunken border border-line-strong text-xs font-bold text-ink"
                    >
                      <Mic className="w-3.5 h-3.5 text-accent-text" />
                      Voice
                    </button>
                  </div>

                  {failureMessage && (
                    <div className="rounded-xl bg-claim-soft border border-claim-line px-3 py-2 text-xs font-bold text-claim-text">
                      {failureMessage}
                    </div>
                  )}

                  {/* Slot-specific Large Tap Controls */}
                  {currentStep === 'employerName' && (
                    <div className="space-y-3">
                      {recentEmployers.length > 0 && (
                        <div className="space-y-2">
                          <p className="text-sm font-semibold text-ink-2">Purane thekedar</p>
                          <div className="flex flex-wrap gap-2">
                            {recentEmployers.map((name) => (
                              <button
                                key={name}
                                type="button"
                                onClick={() => commitSlotValue('employerName', name)}
                                className="min-h-12 px-4 rounded-xl border border-line-strong bg-sunken hover:border-accent font-semibold text-base text-ink"
                              >
                                {name}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                      <div className="space-y-2">
                        <label htmlFor="tap-employer-name" className="block text-sm font-semibold text-ink-2">
                          Thekedar ka naam
                        </label>
                        <input
                          id="tap-employer-name"
                          type="text"
                          data-testid="tap-employer-name-input"
                          value={textInput}
                          onChange={(e) => setTextInput(e.target.value)}
                          placeholder="Gupta ji"
                          className="w-full h-14 px-4 rounded-xl border border-line-strong bg-surface text-ink placeholder:text-ink-3 text-lg font-semibold focus:border-accent focus:outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={textInput.trim().length < 2}
                        onClick={() => commitSlotValue('employerName', textInput.trim())}
                        className="w-full min-h-14 rounded-xl bg-accent hover:bg-accent-strong disabled:opacity-40 text-on-solid font-bold text-base"
                      >
                        Aage badhein
                      </button>
                    </div>
                  )}

                  {currentStep === 'workType' && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-2">
                        {WORK_TYPE_OPTIONS.slice(0, 8).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => commitSlotValue('workType', opt.hinglish)}
                            className="min-h-[56px] p-3 rounded-xl border border-line bg-sunken hover:border-accent hover:bg-accent-soft text-left transition"
                          >
                            <p className="font-bold text-base text-ink">{opt.hinglish}</p>
                            <p className="text-xs font-semibold text-ink-3">{opt.hindi}</p>
                          </button>
                        ))}
                      </div>
                      <label htmlFor="tap-custom-work" className="block text-sm font-semibold text-ink-2">
                        Koi aur kaam
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="tap-custom-work"
                          type="text"
                          value={textInput}
                          onChange={(e) => setTextInput(e.target.value)}
                          placeholder="Jaise: waterproofing"
                          className="flex-1 min-w-0 h-12 px-4 rounded-xl border border-line-strong bg-surface text-ink placeholder:text-ink-3 text-base font-semibold focus:border-accent focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={textInput.trim().length < 2}
                          onClick={() => commitSlotValue('workType', textInput.trim())}
                          className="px-4 h-12 rounded-xl bg-accent hover:bg-accent-strong disabled:opacity-40 text-on-solid font-bold text-sm"
                        >
                          Chunein
                        </button>
                      </div>
                    </div>
                  )}

                  {currentStep === 'dailyWage' && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {WAGE_PRESETS.map((amt) => (
                          <button
                            key={amt}
                            type="button"
                            onClick={() => commitSlotValue('dailyWage', amt)}
                            className="min-h-[54px] rounded-xl border border-line bg-sunken hover:border-accent hover:bg-accent-soft font-bold text-lg text-ink"
                          >
                            {formatINR(amt)}
                          </button>
                        ))}
                      </div>
                      <label htmlFor="tap-custom-wage" className="block text-sm font-semibold text-ink-2">
                        Koi aur raqam (rupaye per din)
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="tap-custom-wage"
                          type="number"
                          inputMode="numeric"
                          min={50}
                          max={50000}
                          value={textInput}
                          onChange={(e) => setTextInput(e.target.value)}
                          placeholder="650"
                          className="flex-1 min-w-0 h-14 px-4 rounded-xl border border-line-strong bg-surface text-ink placeholder:text-ink-3 text-lg font-semibold tabular-nums focus:border-accent focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={!textInput || Number(textInput) < 50}
                          onClick={() => commitSlotValue('dailyWage', Math.round(Number(textInput)))}
                          className="px-5 h-14 rounded-xl bg-accent hover:bg-accent-strong disabled:opacity-40 text-on-solid font-bold text-base"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  )}

                  {currentStep === 'expectedDays' && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-5 gap-2">
                        {DAY_PRESETS.map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => commitSlotValue('expectedDays', d)}
                            className="min-h-[54px] rounded-xl border border-line bg-sunken hover:border-accent hover:bg-accent-soft font-bold text-lg text-ink"
                          >
                            {d}
                          </button>
                        ))}
                      </div>
                      <label htmlFor="tap-custom-days" className="block text-sm font-semibold text-ink-2">
                        Koi aur ginti (din)
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="tap-custom-days"
                          type="number"
                          inputMode="numeric"
                          min={1}
                          max={365}
                          value={textInput}
                          onChange={(e) => setTextInput(e.target.value)}
                          placeholder="3"
                          className="flex-1 min-w-0 h-14 px-4 rounded-xl border border-line-strong bg-surface text-ink placeholder:text-ink-3 text-lg font-semibold tabular-nums focus:border-accent focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={!textInput || Number(textInput) < 1}
                          onClick={() =>
                            commitSlotValue('expectedDays', Math.round(Number(textInput)))
                          }
                          className="px-5 h-14 rounded-xl bg-accent hover:bg-accent-strong disabled:opacity-40 text-on-solid font-bold text-base"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  )}

                  {currentStep === 'employerPhone' && (
                    <div className="space-y-3">
                      <div className="rounded-2xl bg-sunken border border-line-strong px-4 py-3 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Phone className="w-5 h-5 text-accent-text" />
                          <span
                            data-testid="dialpad-display"
                            className="text-2xl tabular-nums font-bold text-ink"
                          >
                            {dialpadValue
                              ? dialpadValue.length > 5
                                ? `${dialpadValue.slice(0, 5)} ${dialpadValue.slice(5)}`
                                : dialpadValue
                              : '_____ _____'}
                          </span>
                        </div>
                        <span className="text-xs font-bold text-ink-3">
                          {dialpadValue.length}/10
                        </span>
                      </div>

                      {/* Basic-phone style big dialpad */}
                      <div className="grid grid-cols-3 gap-2">
                        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                          <button
                            key={digit}
                            type="button"
                            onClick={() =>
                              setDialpadValue((prev) => (prev.length < 10 ? prev + digit : prev))
                            }
                            className="h-14 rounded-xl border border-line bg-sunken hover:bg-accent-soft hover:border-accent font-bold text-2xl text-ink transition"
                          >
                            {digit}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => setDialpadValue('')}
                          className="h-14 rounded-xl border border-line bg-surface font-bold text-sm text-ink-3"
                        >
                          Clear
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDialpadValue((prev) => (prev.length < 10 ? prev + '0' : prev))
                          }
                          className="h-14 rounded-xl border border-line bg-sunken hover:bg-accent-soft font-bold text-2xl text-ink"
                        >
                          0
                        </button>
                        <button
                          type="button"
                          aria-label="Backspace digit"
                          onClick={() => setDialpadValue((prev) => prev.slice(0, -1))}
                          className="h-14 rounded-xl border border-line bg-surface flex items-center justify-center text-ink"
                        >
                          <Delete className="w-6 h-6" />
                        </button>
                      </div>

                      {dialpadValue.length === 10 && !/^[6-9]\d{9}$/.test(dialpadValue) && (
                        <p className="text-xs font-bold text-danger-text">
                          Indian mobile number 6, 7, 8 ya 9 se shuru hota hai.
                        </p>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          data-testid="dialpad-save-phone-btn"
                          disabled={!/^[6-9]\d{9}$/.test(dialpadValue)}
                          onClick={() => commitSlotValue('employerPhone', dialpadValue, false)}
                          className="min-h-[54px] rounded-xl bg-ok disabled:opacity-40 text-on-solid font-bold text-base px-4"
                        >
                          Number pakka karein
                        </button>
                        <button
                          type="button"
                          onClick={() => commitSlotValue('employerPhone', null, true)}
                          className="min-h-[54px] rounded-xl border border-line-strong bg-surface text-ink-2 font-bold text-sm px-4"
                        >
                          Abhi number nahin hai, skip karein
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Quick skip link for phone even in voice mode */}
              {currentStep === 'employerPhone' && inputMode === 'voice' && (
                <button
                  type="button"
                  onClick={() => commitSlotValue('employerPhone', null, true)}
                  className="w-full py-2.5 text-center text-xs font-bold text-ink-3 hover:text-ink underline"
                >
                  Abhi number nahin hai? Skip karein
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ReadbackRow({
  label,
  value,
  highlight = false,
  onEdit,
}: {
  label: string;
  value: string;
  highlight?: boolean;
  onEdit: () => void;
}) {
  return (
    <div className="py-2.5 flex items-center justify-between gap-2">
      <div>
        <p className="text-xs font-semibold text-ink-3">{label}</p>
        <p
          className={`${
            highlight ? 'text-xl font-bold text-accent-text' : 'text-lg font-bold text-ink'
          }`}
        >
          {value}
        </p>
      </div>
      <button
        type="button"
        onClick={onEdit}
        className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-line-strong bg-sunken hover:bg-muted text-xs font-bold text-ink"
      >
        <Edit3 className="w-3.5 h-3.5" />
        Badlein
      </button>
    </div>
  );
}
