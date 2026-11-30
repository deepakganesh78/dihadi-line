import { FlaskConical, Info, Mic, Volume2, VolumeX } from 'lucide-react';

interface HeaderProps {
  voiceOutputEnabled: boolean;
  isSpeaking?: boolean;
  onToggleVoiceOutput: () => void;
  demoOpen: boolean;
  onToggleDemo: () => void;
  onOpenAbout: () => void;
}

export function Header({
  voiceOutputEnabled,
  isSpeaking = false,
  onToggleVoiceOutput,
  demoOpen,
  onToggleDemo,
  onOpenAbout,
}: HeaderProps) {
  return (
    <header className="no-print sticky top-0 z-30 bg-surface/90 backdrop-blur-md border-b border-line">
      <div className="max-w-xl mx-auto px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-accent text-on-solid flex items-center justify-center shadow-sm shrink-0">
            <Mic className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-bold tracking-tight text-ink leading-tight whitespace-nowrap">
              Dihadi Line
            </h1>
            <p className="text-xs font-semibold text-ink-3 leading-tight truncate">दिहाड़ी लाइन</p>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleVoiceOutput}
            aria-label={voiceOutputEnabled ? 'Mute spoken replies' : 'Unmute spoken replies'}
            title={voiceOutputEnabled ? 'Awaaz band karein' : 'Awaaz chalu karein'}
            className={`h-9 sm:h-10 px-2 sm:px-2.5 rounded-xl border flex items-center gap-1 text-sm font-semibold ${
              voiceOutputEnabled
                ? isSpeaking
                  ? 'bg-accent-soft border-accent text-accent-text'
                  : 'bg-surface border-line-strong text-ink hover:bg-sunken'
                : 'bg-sunken border-line-strong text-ink-3'
            }`}
          >
            {voiceOutputEnabled ? (
              <Volume2
                className={`w-4 h-4 text-accent-text ${isSpeaking ? 'animate-pulse' : ''}`}
              />
            ) : (
              <VolumeX className="w-4 h-4" />
            )}
            <span className="hidden sm:inline">
              {!voiceOutputEnabled ? 'Muted' : isSpeaking ? 'Bol raha...' : 'Awaaz ON'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleDemo}
            aria-pressed={demoOpen}
            className={`h-9 sm:h-10 px-2.5 sm:px-3 rounded-xl border flex items-center gap-1.5 text-sm font-semibold ${
              demoOpen
                ? 'bg-inverse border-inverse text-on-inverse'
                : 'bg-surface border-line-strong text-ink-2 hover:bg-sunken'
            }`}
          >
            <FlaskConical className="w-4 h-4 shrink-0" />
            <span>Demo</span>
          </button>

          <button
            type="button"
            onClick={onOpenAbout}
            aria-label="About Dihadi Line and honest limits"
            title="Limits & Privacy"
            className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl border border-line-strong bg-surface text-ink-2 hover:bg-sunken flex items-center justify-center"
          >
            <Info className="w-5 h-5" />
          </button>
        </div>
      </div>
    </header>
  );
}
