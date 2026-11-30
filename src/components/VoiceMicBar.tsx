import { AlertTriangle, Keyboard, Mic, MicOff, Volume2 } from 'lucide-react';
import { isSpeechRecognitionSupported } from '../lib/speech';

interface VoiceMicBarProps {
  promptHindi: string;
  promptSubtext?: string;
  listening: boolean;
  interimTranscript: string;
  lastTranscript: string;
  failureCount: number;
  failureMessage: string | null;
  voiceInputMode: 'auto' | 'mock';
  onStartStopMic: () => void;
  onReplayPrompt: () => void;
  onSwitchToTapFallback?: () => void;
  onSimulateNoise?: () => void;
  compact?: boolean;
}

export function VoiceMicBar({
  promptHindi,
  promptSubtext,
  listening,
  interimTranscript,
  lastTranscript,
  failureCount,
  failureMessage,
  voiceInputMode,
  onStartStopMic,
  onReplayPrompt,
  onSwitchToTapFallback,
  onSimulateNoise,
  compact = false,
}: VoiceMicBarProps) {
  const speechAvailable = isSpeechRecognitionSupported() && voiceInputMode === 'auto';

  return (
    <section className="bg-surface rounded-2xl border border-line shadow-sm p-5 sm:p-6 space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <h2 className="text-xl sm:text-2xl font-bold text-ink leading-snug text-balance">
            {promptHindi}
          </h2>
          {promptSubtext && (
            <p className="text-sm text-ink-3 leading-normal max-w-[60ch]">{promptSubtext}</p>
          )}
        </div>
        <button
          type="button"
          onClick={onReplayPrompt}
          aria-label="Play prompt aloud"
          title="Dobara sunein"
          className="shrink-0 w-11 h-11 rounded-xl bg-sunken border border-line text-ink-2 hover:bg-muted hover:text-ink flex items-center justify-center"
        >
          <Volume2 className="w-5 h-5" />
        </button>
      </div>

      {failureMessage && (
        <div
          role="alert"
          data-testid="voice-failure-banner"
          className="animate-rise-in rounded-xl bg-claim-soft border border-claim-line p-4 flex items-start gap-3"
        >
          <AlertTriangle className="w-5 h-5 text-claim-text shrink-0 mt-0.5" />
          <div className="space-y-1 flex-1">
            <p className="text-base font-bold text-claim-text leading-snug">{failureMessage}</p>
            <p className="text-sm text-claim-text">
              {failureCount === 1
                ? 'Koshish 1 of 2. Dobara saaf bolein. Doosri baar bhi na samjhe toh bade tap button khul jayenge.'
                : 'Koshish 2 of 2. Shor zyada lag raha hai, neeche bade tap button use karein.'}
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-col items-center gap-3 py-2">
        <button
          type="button"
          data-testid="primary-mic-btn"
          onClick={onStartStopMic}
          className={`relative rounded-full flex flex-col items-center justify-center text-on-solid shadow-lg ${
            compact ? 'w-20 h-20' : 'w-28 h-28'
          } ${listening ? 'bg-danger animate-mic-pulse' : 'bg-accent hover:bg-accent-strong'}`}
          aria-label={listening ? 'Stop listening' : 'Tap and speak'}
        >
          {listening ? (
            <MicOff className={compact ? 'w-8 h-8' : 'w-10 h-10'} strokeWidth={2} />
          ) : (
            <Mic className={compact ? 'w-8 h-8' : 'w-10 h-10'} strokeWidth={2} />
          )}
          <span className="text-sm font-semibold mt-0.5">{listening ? 'Rokein' : 'Bolein'}</span>
        </button>

        {listening ? (
          <div className="flex items-center gap-2 text-danger-text font-semibold text-sm" aria-live="polite">
            <span className="flex items-center gap-1 h-5" aria-hidden="true">
              <span className="w-1.5 h-4 bg-danger rounded-full animate-wave-1" />
              <span className="w-1.5 h-5 bg-danger rounded-full animate-wave-2" />
              <span className="w-1.5 h-4 bg-danger rounded-full animate-wave-3" />
              <span className="w-1.5 h-5 bg-danger rounded-full animate-wave-4" />
            </span>
            <span>Sun raha hoon. Hindi ya Hinglish mein bolein.</span>
          </div>
        ) : (
          <p className="text-sm text-ink-3 text-center max-w-[40ch]">
            {speechAvailable
              ? 'Mic dabayein aur bolein. Hindi ya Hinglish dono chalega.'
              : 'Mock voice chalu hai. Demo panel se bolein ya neeche button dabayein.'}
          </p>
        )}
      </div>

      {(interimTranscript || lastTranscript) && (
        <div className="rounded-xl bg-sunken border border-line px-4 py-3">
          <p className="text-xs font-semibold text-ink-3">
            {interimTranscript ? 'Sun raha hoon' : 'Aapne kaha'}
          </p>
          <p
            data-testid="preserved-transcript"
            className="text-lg font-semibold text-ink mt-0.5 break-words leading-snug"
          >
            &ldquo;{interimTranscript || lastTranscript}&rdquo;
          </p>
        </div>
      )}

      {(onSwitchToTapFallback || onSimulateNoise) && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-line">
          {onSwitchToTapFallback && (
            <button
              type="button"
              onClick={onSwitchToTapFallback}
              className="inline-flex items-center gap-2 min-h-11 text-sm font-semibold text-ink-2 hover:text-ink px-3 rounded-xl hover:bg-sunken"
            >
              <Keyboard className="w-4 h-4" />
              Bade button se chunein
            </button>
          )}
          {onSimulateNoise && (
            <button
              type="button"
              data-testid="inline-simulate-noise-btn"
              onClick={onSimulateNoise}
              className="inline-flex items-center gap-2 min-h-11 text-sm font-semibold text-ink-3 hover:text-ink px-3 rounded-xl border border-dashed border-line-strong hover:bg-sunken"
            >
              <AlertTriangle className="w-4 h-4" />
              Test noise failure ({failureCount}/2)
            </button>
          )}
        </div>
      )}
    </section>
  );
}
