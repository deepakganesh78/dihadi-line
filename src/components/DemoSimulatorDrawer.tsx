import { useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { SimulationBadge } from './TrustBadges';

interface DemoSimulatorDrawerProps {
  onSendMockUtterance: (text: string) => void;
  onTriggerNoiseFailure: () => void;
  onShowConsentScreen: () => void;
  onOpenEmployerCall: () => void;
  onOpenSummaryShare: () => void;
  onLoadSampleCase: () => void;
  onResetDemo: () => void;
  hasActiveDeal: boolean;
  onClose: () => void;
}

export function DemoSimulatorDrawer({
  onSendMockUtterance,
  onTriggerNoiseFailure,
  onShowConsentScreen,
  onOpenEmployerCall,
  onOpenSummaryShare,
  onLoadSampleCase,
  onResetDemo,
  hasActiveDeal,
  onClose,
}: DemoSimulatorDrawerProps) {
  const [customPhrase, setCustomPhrase] = useState('');
  const [compact, setCompact] = useState(false);

  const handleSubmitCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customPhrase.trim()) return;
    onSendMockUtterance(customPhrase.trim());
    setCustomPhrase('');
  };

  const steps: Array<{ label: string; needsDeal?: boolean; run: () => void }> = [
    { label: 'Greeting and consent screen', run: onShowConsentScreen },
    {
      label: 'Say the deal: "Gupta ji ke yahan chinai, 650 roz, teen din"',
      run: () => onSendMockUtterance('Gupta ji ke yahan chinai, 650 roz, teen din'),
    },
    { label: 'Noisy failure (press twice for tap fallback)', run: onTriggerNoiseFailure },
    { label: 'Worker confirms with "Haan"', run: () => onSendMockUtterance('Haan') },
    { label: 'Simulated employer call', needsDeal: true, run: onOpenEmployerCall },
    { label: 'Log a day: "Aaj kaam ho gaya"', needsDeal: true, run: () => onSendMockUtterance('Aaj kaam ho gaya') },
    {
      label: 'Log a payment: "Gupta ji ne 1,000 diye"',
      needsDeal: true,
      run: () => onSendMockUtterance('Gupta ji ne 1,000 diye'),
    },
    { label: 'Ask "Mera hisaab"', needsDeal: true, run: () => onSendMockUtterance('Mera hisaab') },
    { label: 'Dated summary and share consent', needsDeal: true, run: onOpenSummaryShare },
  ];

  return (
    <aside
      data-testid="demo-simulator-drawer"
      aria-label="3-Minute Demo Script and Mock Voice Simulator"
      className={`no-print animate-sheet-in fixed bottom-0 inset-x-0 z-50 bg-surface border-t border-line shadow-2xl rounded-t-3xl overflow-y-auto ${
        compact ? 'max-h-[180px]' : 'max-h-[60dvh]'
      }`}
    >
      <div className="max-w-xl mx-auto px-4 pt-3 pb-5 space-y-4">
        <div className="mx-auto h-1 w-10 rounded-full bg-line-strong" aria-hidden="true" />
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-base font-bold text-ink truncate">Demo runner</h2>
            <SimulationBadge label="Mock voice, no API keys" />
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setCompact((c) => !c)}
              aria-label={compact ? 'Expand demo steps' : 'Minimize demo panel'}
              className="h-10 w-10 rounded-xl text-ink-2 hover:bg-sunken flex items-center justify-center"
            >
              {compact ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close demo panel"
              className="h-10 w-10 rounded-xl text-ink-2 hover:bg-sunken flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmitCustom} className="space-y-2">
          <label htmlFor="mock-voice-input" className="block text-sm font-semibold text-ink-2">
            Type what the worker says
          </label>
          <div className="flex gap-2">
            <input
              id="mock-voice-input"
              type="text"
              data-testid="mock-voice-input"
              value={customPhrase}
              onChange={(e) => setCustomPhrase(e.target.value)}
              placeholder="Gupta ji ke yahan chinai, 650 roz, teen din"
              className="flex-1 min-w-0 h-12 px-4 rounded-xl bg-sunken border border-line-strong text-ink text-base placeholder:text-ink-3 focus:border-accent focus:outline-none"
            />
            <button
              type="submit"
              data-testid="mock-voice-send-btn"
              className="h-12 px-4 rounded-xl bg-accent hover:bg-accent-strong text-on-solid font-semibold text-sm flex items-center gap-2 shrink-0"
            >
              <Send className="w-4 h-4" />
              Speak
            </button>
          </div>
        </form>

        {!compact && (
          <>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                data-testid="demo-trigger-noise-btn"
                onClick={onTriggerNoiseFailure}
                className="min-h-10 px-3 rounded-xl bg-claim-soft border border-claim-line text-claim-text font-semibold text-sm flex items-center gap-1.5"
              >
                <AlertTriangle className="w-4 h-4" />
                Simulate noisy failure
              </button>
              <button
                type="button"
                onClick={() => onSendMockUtterance('Haan')}
                className="min-h-10 px-3 rounded-xl bg-surface border border-line-strong text-ink font-semibold text-sm hover:bg-sunken"
              >
                Say &ldquo;Haan&rdquo;
              </button>
              <button
                type="button"
                onClick={() => onSendMockUtterance('9876543210')}
                className="min-h-10 px-3 rounded-xl bg-surface border border-line-strong text-ink font-semibold text-sm hover:bg-sunken tabular-nums"
              >
                Say phone 98765 43210
              </button>
              <button
                type="button"
                onClick={onLoadSampleCase}
                className="min-h-10 px-3 rounded-xl bg-surface border border-line-strong text-ink font-semibold text-sm hover:bg-sunken flex items-center gap-1.5"
              >
                <RefreshCw className="w-4 h-4" />
                Load ₹950 sample
              </button>
              <button
                type="button"
                onClick={onResetDemo}
                className="min-h-10 px-3 rounded-xl bg-surface border border-danger-line text-danger-text font-semibold text-sm hover:bg-danger-soft flex items-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" />
                Reset
              </button>
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-ink-2">3-minute demo script, in order</h3>
              <ol className="rounded-2xl border border-line divide-y divide-line overflow-hidden">
                {steps.map((step, i) => (
                  <li key={step.label}>
                    <button
                      type="button"
                      disabled={step.needsDeal && !hasActiveDeal}
                      onClick={step.run}
                      className="w-full min-h-12 px-4 py-2.5 text-left text-sm text-ink flex items-center gap-3 hover:bg-sunken disabled:opacity-40 disabled:hover:bg-transparent"
                    >
                      <span className="w-5 shrink-0 text-ink-3 font-semibold tabular-nums">{i + 1}</span>
                      <span className="flex-1 leading-snug">{step.label}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
