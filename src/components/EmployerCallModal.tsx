import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Mic,
  Phone,
  PhoneCall,
  PhoneMissed,
  PhoneOff,
  ShieldCheck,
  Volume2,
  X,
} from 'lucide-react';
import { Deal } from '../types/dihadi';
import { formatINR, formatPhoneDisplay } from '../lib/numbers';
import { buildEmployerIvrScript } from '../lib/ledger';
import { buildEmployerIvrHindi } from '../lib/hindiSpeech';
import { parseYesNo } from '../lib/parser';
import { startListening, stopListening } from '../lib/speech';
import { DealStatusBadge, SimulationBadge } from './TrustBadges';

interface EmployerCallModalProps {
  deal: Deal;
  voiceInputMode: 'auto' | 'mock';
  onSpeak: (text: string, hindiText?: string) => void;
  onUpdatePhone: (dealId: string, phone: string) => void;
  onRecordCallOutcome: (
    dealId: string,
    response: 'haan' | 'nahin' | 'no_answer',
    scriptPlayed: string,
    phoneDialed: string
  ) => void;
  onClose: () => void;
}

export function EmployerCallModal({
  deal,
  voiceInputMode,
  onSpeak,
  onUpdatePhone,
  onRecordCallOutcome,
  onClose,
}: EmployerCallModalProps) {
  const [stage, setStage] = useState<'consent' | 'calling' | 'done'>('consent');
  const [phoneInput, setPhoneInput] = useState(deal.employerPhone ?? '');
  const [callSeconds, setCallSeconds] = useState(0);
  const [connected, setConnected] = useState(false);
  const [listening, setListening] = useState(false);
  const [outcome, setOutcome] = useState<'haan' | 'nahin' | 'no_answer' | null>(null);

  const ivrScript = buildEmployerIvrScript(deal);
  const ivrScriptHindi = buildEmployerIvrHindi(deal);
  const validPhone = /^[6-9]\d{9}$/.test(phoneInput.replace(/\D/g, ''));

  useEffect(() => {
    if (stage !== 'calling') return;
    setConnected(false);
    setCallSeconds(0);

    const connectTimer = window.setTimeout(() => {
      setConnected(true);
      onSpeak(ivrScript, ivrScriptHindi);
    }, 900);

    const tick = window.setInterval(() => {
      setCallSeconds((s) => s + 1);
    }, 1000);

    return () => {
      window.clearTimeout(connectTimer);
      window.clearInterval(tick);
      stopListening();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  const handleStartSimulatedCall = () => {
    const cleaned = phoneInput.replace(/\D/g, '');
    if (cleaned !== deal.employerPhone && /^[6-9]\d{9}$/.test(cleaned)) {
      onUpdatePhone(deal.id, cleaned);
    }
    setStage('calling');
  };

  const handleFinishCall = (response: 'haan' | 'nahin' | 'no_answer') => {
    stopListening();
    setListening(false);
    const dialed = phoneInput.replace(/\D/g, '') || deal.employerPhone || 'Not provided';
    setOutcome(response);
    setStage('done');
    onRecordCallOutcome(deal.id, response, ivrScript, dialed);

    if (response === 'haan') {
      onSpeak(
        `Thekedar ${deal.employerName} ne simulated call par kaam ki shartein maani hain. Yaad rakhein, yeh sirf deal ki pushti hai. Kaam ke din aap khud darj karenge.`,
        `ठेकेदार ${deal.employerName} ने सिम्युलेटेड कॉल पर काम की शर्तें मान ली हैं। याद रखें, यह सिर्फ़ डील की पुष्टि है। काम के दिन आप खुद दर्ज करेंगे।`
      );
    } else if (response === 'nahin') {
      onSpeak(
        'Thekedar ne simulated call par asahmati dikhayi. Aapka record phir bhi mazdoor ke dawe ke roop mein surakshit hai.',
        'ठेकेदार ने सिम्युलेटेड कॉल पर असहमति दिखाई। कोई बात नहीं, आपका रिकॉर्ड फिर भी मज़दूर के दावे के रूप में सुरक्षित है।'
      );
    } else {
      onSpeak(
        'Call ka jawab nahin mila. Aapka record Worker Claim Only ke roop mein surakshit hai.',
        'कॉल का जवाब नहीं मिला। आपका रिकॉर्ड अभी भी आपके फ़ोन में सुरक्षित है।'
      );
    }
  };

  const handleVoiceEmployerReply = () => {
    if (listening) {
      stopListening();
      setListening(false);
      return;
    }
    if (voiceInputMode === 'mock') {
      onSpeak('Neeche Haan ya Nahin simulate button dabayein.');
      return;
    }
    setListening(true);
    startListening({
      lang: 'hi-IN',
      onResult: (res) => {
        setListening(false);
        const yn = parseYesNo(res.transcript);
        if (yn === 'yes') handleFinishCall('haan');
        else if (yn === 'no') handleFinishCall('nahin');
        else onSpeak('Employer ka jawab saaf nahin tha. Haan ya Nahin button dabayein.');
      },
      onError: () => setListening(false),
      onEnd: () => setListening(false),
    });
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-scrim backdrop-blur-[2px] animate-fade-in flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Simulated Employer Confirmation Call"
    >
      <div className="bg-surface w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl animate-sheet-in border border-line shadow-2xl overflow-hidden">
        {/* Top bar */}
        <div className="bg-sunken border-b border-line px-5 py-3.5 flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <SimulationBadge label="Simulated employer call" />
            <span className="text-xs font-bold text-ink-2">Real call nahin lagegi</span>
          </div>
          <button
            type="button"
            onClick={() => {
              stopListening();
              onClose();
            }}
            aria-label="Close simulated call"
            className="w-10 h-10 rounded-xl text-ink-2 hover:bg-muted flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5">
          {stage === 'consent' && (
            <div data-testid="employer-call-consent" className="space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-12 h-12 rounded-xl bg-sunken text-ink-2 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-ink">
                    Thekedar ko simulated call karein?
                  </h2>
                  <p className="text-sm text-ink-2 mt-1 leading-normal">
                    Yeh <strong>optional</strong> hai. Call mein sirf tay ki gayi shartein sunai jayengi. Kaam ke din kabhi thekedar ke call se confirm nahin hote.
                  </p>
                </div>
              </div>

              {/* Deal terms to be played */}
              <div className="rounded-2xl bg-sunken border border-line p-4 space-y-1.5">
                <p className="text-xs font-bold text-ink-3">
                  Call par yeh shartein sunai jayengi:
                </p>
                <p className="text-base font-bold text-ink">
                  {deal.employerName}, {deal.workType}
                </p>
                <p className="text-lg font-bold text-accent-text">
                  {formatINR(deal.dailyWage)} per din, {deal.expectedDays} din
                </p>
              </div>

              {/* Phone number input if missing or editable */}
              <div className="space-y-1.5">
                <label htmlFor="sim-call-phone" className="text-xs font-bold text-ink-2">
                  Thekedar ka 10-digit phone number (Simulation ke liye):
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="sim-call-phone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="9876543210"
                    className="w-full h-12 pl-10 pr-4 rounded-xl border border-line-strong text-lg tabular-nums font-bold focus:border-accent focus:outline-none bg-surface text-ink placeholder:text-ink-3"
                  />
                </div>
                {!validPhone && (
                  <p className="text-xs font-semibold text-claim-text">
                    Simulated call ke liye 10-digit mobile number (6, 7, 8 ya 9 se shuru) likhein.
                  </p>
                )}
              </div>

              <div className="rounded-2xl bg-claim-soft/70 border border-claim-line p-3 text-xs font-semibold text-claim-text leading-normal">
                <strong>Suraksha aur Haq:</strong> Agar aapko lagta hai thekedar naaraz ho sakte hain, toh call mat karein. Bina pushti ke bhi aapka personal record surakshit rehta hai.
              </div>

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  data-testid="consent-start-sim-call-btn"
                  disabled={!validPhone}
                  onClick={handleStartSimulatedCall}
                  className="w-full min-h-[58px] rounded-xl bg-accent hover:bg-accent-strong disabled:opacity-40 text-on-solid font-bold text-base flex items-center justify-center gap-2 shadow-md transition"
                >
                  <PhoneCall className="w-5 h-5" />
                  <span>Haan, simulated call karein</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full min-h-[48px] rounded-xl border border-line-strong bg-surface text-ink-2 font-bold text-sm"
                >
                  Nahin, abhi call nahin karni
                </button>
              </div>
            </div>
          )}

          {stage === 'calling' && (
            /* SIMULATED BASIC-PHONE IVR CALL UI */
            <div data-testid="simulated-phone-screen" className="space-y-4">
              <div className="rounded-2xl bg-device text-on-solid border border-line p-5 space-y-5 shadow-inner">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-accent text-xs font-bold">
                    Basic-phone call, simulated
                  </span>
                  <span className="text-sm font-semibold text-on-solid/80 tabular-nums">
                    {connected
                      ? `00:${String(callSeconds).padStart(2, '0')}`
                      : 'Ringing...'}
                  </span>
                </div>

                <div className="text-center py-2">
                  <div className="w-16 h-16 mx-auto rounded-full bg-white/10 border border-white/20 flex items-center justify-center mb-2">
                    <PhoneCall className="w-8 h-8 text-on-solid" />
                  </div>
                  <h3 className="text-2xl font-bold">{deal.employerName}</h3>
                  <p className="tabular-nums text-base text-white/80 mt-0.5">
                    {formatPhoneDisplay(phoneInput || deal.employerPhone)}
                  </p>
                </div>

                <div className="rounded-2xl bg-white/10 border border-white/15 p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-on-solid/70">
                      Employer ko yeh sunaya ja raha hai
                    </span>
                    <button
                      type="button"
                      onClick={() => onSpeak(ivrScript, ivrScriptHindi)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-white/90 hover:text-on-solid bg-white/15 px-2.5 py-1 rounded-full"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      Replay
                    </button>
                  </div>
                  <p className="text-sm sm:text-base leading-normal text-white/95 font-medium">
                    &ldquo;{ivrScript}&rdquo;
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-bold text-ink-3 text-center">
                  Employer ka jawab chunein. Sirf &ldquo;Haan&rdquo; se deal confirm hogi.
                </p>

                <button
                  type="button"
                  data-testid="sim-employer-haan-btn"
                  onClick={() => handleFinishCall('haan')}
                  className="w-full min-h-[58px] rounded-xl bg-ok hover:bg-ok-strong text-on-solid font-bold text-base flex items-center justify-center gap-2 shadow-md px-4"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  <span>Employer says &ldquo;Haan&rdquo;</span>
                </button>

                <button
                  type="button"
                  data-testid="sim-employer-nahin-btn"
                  onClick={() => handleFinishCall('nahin')}
                  className="w-full min-h-[54px] rounded-xl bg-danger hover:bg-danger-strong text-on-solid font-bold text-base flex items-center justify-center gap-2 px-4"
                >
                  <PhoneOff className="w-5 h-5" />
                  <span>Employer says &ldquo;Nahin&rdquo;</span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleFinishCall('no_answer')}
                    className="min-h-[48px] rounded-xl border border-line-strong bg-sunken text-ink-2 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 px-3"
                  >
                    <PhoneMissed className="w-4 h-4" />
                    No answer
                  </button>
                  <button
                    type="button"
                    onClick={handleVoiceEmployerReply}
                    className={`min-h-[48px] rounded-xl border font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 px-3 ${
                      listening
                        ? 'border-danger bg-danger-soft text-danger-text'
                        : 'border-line-strong bg-sunken text-ink-2'
                    }`}
                  >
                    <Mic className="w-4 h-4" />
                    {listening ? 'Sun raha hoon' : 'Bolkar jawab'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {stage === 'done' && outcome && (
            <div data-testid="employer-call-outcome" className="space-y-4">
              <div className="rounded-2xl bg-sunken border border-line p-5 space-y-3 text-center">
                <div className="flex justify-center">
                  <DealStatusBadge
                    status={
                      outcome === 'haan'
                        ? 'employer_confirmed'
                        : outcome === 'nahin'
                        ? 'employer_declined'
                        : 'employer_pending'
                    }
                  />
                </div>

                {outcome === 'haan' ? (
                  <>
                    <h3 className="text-xl font-bold text-ok-text">
                      Thekedar ne deal ki shartein maan li
                    </h3>
                    <p className="text-sm text-ink-2 leading-normal">
                      <strong>Sirf deal ({formatINR(deal.dailyWage)}/din, {deal.expectedDays} din, {deal.workType})</strong> confirm hui hai.{' '}
                      <span className="underline font-bold">
                        Kaam ke din aur payments ab bhi Worker-Recorded rahenge.
                      </span>
                    </p>
                  </>
                ) : outcome === 'nahin' ? (
                  <>
                    <h3 className="text-xl font-bold text-danger-text">
                      Thekedar ne pushti nahin ki
                    </h3>
                    <p className="text-sm text-ink-2 leading-normal">
                      Koi baat nahin, aapka record delete nahin hua hai. Yeh abhi{' '}
                      <strong>worker claim only</strong> ke roop mein surakshit hai.
                    </p>
                  </>
                ) : (
                  <>
                    <h3 className="text-xl font-bold text-claim-text">
                      Call ka jawab nahin mila
                    </h3>
                    <p className="text-sm text-ink-2 leading-normal">
                      Status <strong>employer confirmation pending</strong> par bana rahega.
                    </p>
                  </>
                )}
              </div>

              <button
                type="button"
                data-testid="close-sim-call-outcome-btn"
                onClick={onClose}
                className="w-full min-h-14 rounded-xl bg-inverse hover:bg-ink-2 text-on-inverse font-bold text-base"
              >
                Wapas hisaab par jayein
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
