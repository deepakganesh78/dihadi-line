import { useState } from 'react';
import {
  Bell,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Printer,
  Send,
  ShieldCheck,
  Volume2,
  X,
} from 'lucide-react';
import { DealLedgerSummary } from '../types/dihadi';
import { formatINR, formatPhoneDisplay } from '../lib/numbers';
import {
  buildDatedSummaryText,
  formatDateTime,
  formatFriendlyDate,
} from '../lib/ledger';
import { SPEECH_SCRIPTS } from '../lib/hindiSpeech';
import { DealStatusBadge, SimulationBadge, WorkerClaimTag } from './TrustBadges';

interface SummaryShareModalProps {
  summary: DealLedgerSummary;
  workerName: string;
  onSpeak: (text: string, hindiText?: string) => void;
  onSaveReminder: (payload: {
    dealId: string;
    scheduledFor: string;
    label: string;
    message: string;
  }) => void;
  onRecordShare: (payload: {
    dealId: string;
    recipientType: 'union' | 'helpline' | 'copy' | 'print';
    recipientLabel: string;
    summarySnapshot: string;
    isSimulation: boolean;
  }) => void;
  onClose: () => void;
}

type ModalTab = 'summary' | 'reminder' | 'share';

export function SummaryShareModal({
  summary,
  workerName,
  onSpeak,
  onSaveReminder,
  onRecordShare,
  onClose,
}: SummaryShareModalProps) {
  const { deal, daysWorked, totalEarned, totalPaid, balanceDue, dayLogs, paymentLogs } = summary;
  const [tab, setTab] = useState<ModalTab>('summary');

  // Reminder state
  const [reminderPreset, setReminderPreset] = useState<'tomorrow' | 'three_days' | 'custom'>('tomorrow');
  const [customReminderDate, setCustomReminderDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [reminderSavedMsg, setReminderSavedMsg] = useState<string | null>(null);

  // Consent-gated sharing state
  const [recipientType, setRecipientType] = useState<'union' | 'helpline' | 'copy' | 'print'>('union');
  const [shareConsented, setShareConsented] = useState(false);
  const [shareReceipt, setShareReceipt] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const summaryText = buildDatedSummaryText(summary, workerName);

  const handleSaveReminder = () => {
    const now = new Date();
    let label = '';
    let scheduledFor = '';
    if (reminderPreset === 'tomorrow') {
      const t = new Date(now);
      t.setDate(t.getDate() + 1);
      label = 'Kal shaam 7:00 baje (Tomorrow 7 PM)';
      scheduledFor = `${t.toISOString().slice(0, 10)} 19:00`;
    } else if (reminderPreset === 'three_days') {
      const t = new Date(now);
      t.setDate(t.getDate() + 3);
      label = '3 din baad (After 3 days)';
      scheduledFor = `${t.toISOString().slice(0, 10)} 19:00`;
    } else {
      label = `${formatFriendlyDate(customReminderDate)} shaam 7:00 baje`;
      scheduledFor = `${customReminderDate} 19:00`;
    }

    const message = `${deal.employerName} (${deal.workType}): baki hisaab ${formatINR(
      Math.max(balanceDue, 0)
    )} yaad rakhne ke liye simulated reminder.`;

    onSaveReminder({
      dealId: deal.id,
      scheduledFor,
      label,
      message,
    });
    setReminderSavedMsg(`Simulated reminder set: ${label}`);
    onSpeak(`Simulated reminder set ho gaya hai: ${label}.`);
  };

  const handleExecuteShare = async () => {
    if (!shareConsented) return;

    if (recipientType === 'copy') {
      try {
        await navigator.clipboard.writeText(summaryText);
      } catch {
        // Fallback ignored in restricted contexts
      }
      setCopied(true);
      onRecordShare({
        dealId: deal.id,
        recipientType: 'copy',
        recipientLabel: 'Copied to Clipboard (On Device)',
        summarySnapshot: summaryText,
        isSimulation: false,
      });
      setShareReceipt('Dated summary copied to your device clipboard.');
      onSpeak('Dated summary copy ho gayi hai.');
      return;
    }

    if (recipientType === 'print') {
      onRecordShare({
        dealId: deal.id,
        recipientType: 'print',
        recipientLabel: 'Print / Save PDF (On Device)',
        summarySnapshot: summaryText,
        isSimulation: false,
      });
      setShareReceipt('Print / Save PDF window khul rahi hai.');
      window.print();
      return;
    }

    const recipientLabel =
      recipientType === 'union'
        ? 'Local Construction Workers Union (Simulated)'
        : 'State Labour Helpline 14434 / NGO Partner (Simulated)';

    onRecordShare({
      dealId: deal.id,
      recipientType,
      recipientLabel,
      summarySnapshot: summaryText,
      isSimulation: true,
    });

    setShareReceipt(
      `Simulated share sent to ${recipientLabel}. Nothing was sent over a live network in this prototype.`
    );
    onSpeak(
      `Aapki anumati se dated summary ${
        recipientType === 'union' ? 'local union' : 'labour helpline'
      } ko simulated channel par share ki gayi hai.`
    );
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-scrim backdrop-blur-[2px] animate-fade-in flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Dated Summary, Simulated Reminder, and Consent-Gated Sharing"
    >
      <div className="bg-sunken w-full sm:max-w-xl max-h-[93vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl animate-sheet-in border border-line shadow-2xl">
        {/* Top bar */}
        <div className="no-print sticky top-0 z-10 bg-surface border-b border-line px-5 py-3.5 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-ink">
              Summary aur share
            </h2>
            <p className="text-xs font-semibold text-ink-3">
              Sirf aapki marzi aur consent se share hoga
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close summary modal"
            className="w-10 h-10 rounded-xl bg-sunken flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="no-print px-5 pt-4">
          <div className="grid grid-cols-3 gap-1.5 bg-muted p-1 rounded-2xl">
            <button
              type="button"
              data-testid="tab-dated-summary"
              onClick={() => setTab('summary')}
              className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition ${
                tab === 'summary' ? 'bg-surface text-ink shadow-xs' : 'text-ink-3'
              }`}
            >
              <FileText className="w-4 h-4" />
              Summary
            </button>
            <button
              type="button"
              data-testid="tab-simulated-reminder"
              onClick={() => setTab('reminder')}
              className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition ${
                tab === 'reminder' ? 'bg-surface text-ink shadow-xs' : 'text-ink-3'
              }`}
            >
              <Bell className="w-4 h-4" />
              Reminder
            </button>
            <button
              type="button"
              data-testid="tab-consent-share"
              onClick={() => setTab('share')}
              className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition ${
                tab === 'share' ? 'bg-surface text-ink shadow-xs' : 'text-ink-3'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              Share
            </button>
          </div>
        </div>

        <div className="p-5 space-y-4">
          {/* TAB 1: DATED SUMMARY DOCUMENT */}
          {tab === 'summary' && (
            <div className="space-y-4">
              <div
                data-testid="dated-summary-sheet"
                className="print-only-sheet bg-surface rounded-2xl border border-line-strong p-5 space-y-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2 border-b border-line pb-3">
                  <div>
                    <h3 className="text-lg font-bold text-ink">
                      Dated work summary
                    </h3>
                    <p className="text-xs font-semibold text-ink-3">
                      Generated {formatDateTime(new Date().toISOString())}, record <span className="whitespace-nowrap">{deal.id}</span>
                    </p>
                    {workerName.trim() && (
                      <p className="text-xs font-bold text-ink mt-0.5">
                        Worker: {workerName.trim()}
                      </p>
                    )}
                  </div>
                  <SimulationBadge label="Prototype" />
                </div>

                {/* Section 1: Deal Terms */}
                <div className="space-y-2">
                  <p className="text-xs font-bold text-ink-3">
                    1. Deal terms (tay ki gayi shartein)
                  </p>
                  <DealStatusBadge status={deal.confirmationStatus} />
                  <div className="grid grid-cols-2 gap-2 text-sm bg-sunken rounded-2xl p-3 border border-line">
                    <div>
                      <span className="text-xs text-ink-3 block">Employer</span>
                      <strong className="text-ink">{deal.employerName}</strong>
                    </div>
                    <div>
                      <span className="text-xs text-ink-3 block">Phone</span>
                      <strong className="text-ink">
                        {formatPhoneDisplay(deal.employerPhone)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-xs text-ink-3 block">Work type</span>
                      <strong className="text-ink">{deal.workType}</strong>
                    </div>
                    <div>
                      <span className="text-xs text-ink-3 block">Agreed wage and days</span>
                      <strong className="text-accent-text">
                        {formatINR(deal.dailyWage)}/day × {deal.expectedDays} days
                      </strong>
                    </div>
                  </div>
                </div>

                {/* Section 2: Days Worked */}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <p className="text-xs font-bold text-ink-3">
                      2. Days worked ({daysWorked})
                    </p>
                    <WorkerClaimTag label="Worker-recorded, not employer-confirmed" />
                  </div>
                  {dayLogs.length === 0 ? (
                    <p className="text-xs text-ink-3 italic">No days logged yet.</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {dayLogs.map((d, idx) => (
                        <span
                          key={d.id}
                          className="px-2.5 py-1 rounded-lg bg-sunken border border-line text-xs font-bold"
                        >
                          Day {idx + 1}: {formatFriendlyDate(d.date)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Section 3: Payments Received */}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <p className="text-xs font-bold text-ink-3">
                      3. Payments received ({formatINR(totalPaid)})
                    </p>
                    <WorkerClaimTag label="Worker-recorded" />
                  </div>
                  {paymentLogs.length === 0 ? (
                    <p className="text-xs text-ink-3 italic">No payments logged yet.</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {paymentLogs.map((p) => (
                        <span
                          key={p.id}
                          className="px-2.5 py-1 rounded-lg bg-ok-soft border border-ok-line text-xs font-bold text-ok-text"
                        >
                          {formatFriendlyDate(p.date)}: {formatINR(p.amount)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Section 4: Final Balance */}
                <div className="rounded-xl bg-inverse text-on-inverse p-4 flex items-center justify-between gap-3 tabular-nums">
                  <div className="text-xs sm:text-sm space-y-0.5">
                    <p className="text-on-inverse/75">
                      {daysWorked} days × {formatINR(deal.dailyWage)} = {formatINR(totalEarned)}
                    </p>
                    <p className="text-on-inverse/75">Payments received: − {formatINR(totalPaid)}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-on-inverse/70 block">
                      Balance due
                    </span>
                    <span className="text-2xl font-bold text-on-inverse">
                      {formatINR(balanceDue)}
                    </span>
                  </div>
                </div>

                {/* Mandatory Honest Disclaimer */}
                <div className="rounded-2xl bg-claim-soft/70 border border-claim-line p-3 text-xs text-claim-text leading-normal">
                  <strong>Zaroori soochna:</strong> Yeh mazdoor ka niji dated summary hai. Yeh bhugtan ya welfare board registration ki guarantee nahin deta. Acceptance rajya ke local rules par nirbhar karti hai. Worker-only claims aur employer-confirmed deal terms alag-alag darshaye gaye hain.
                </div>
              </div>

              <button
                type="button"
                data-testid="proceed-to-consent-share-btn"
                onClick={() => {
                  setTab('share');
                  onSpeak(
                    'Share karne se pehle aapki anumati zaroori hai. Chunein ki aap yeh summary kise share karna chahte hain.',
                    'शेयर करने से पहले आपकी अनुमति ज़रूरी है। चुनिए कि आप यह समरी किसे शेयर करना चाहते हैं।'
                  );
                }}
                className="no-print w-full min-h-[56px] rounded-xl bg-accent hover:bg-accent-strong text-on-solid font-bold text-base flex items-center justify-center gap-2 shadow-md"
              >
                <ShieldCheck className="w-5 h-5" />
                <span>Share karne ke liye aage</span>
              </button>
            </div>
          )}

          {/* TAB 2: SIMULATED REMINDER */}
          {tab === 'reminder' && (
            <div data-testid="simulated-reminder-panel" className="bg-surface rounded-2xl border border-line p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-lg font-bold text-ink">
                    Simulated reminder set karein
                  </h3>
                  <p className="text-xs text-ink-3">
                    Baki {formatINR(Math.max(balanceDue, 0))} ya shaam ke hisaab ki yaad dilane ke liye
                  </p>
                </div>
                <SimulationBadge label="Simulated" />
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setReminderPreset('tomorrow')}
                  className={`w-full min-h-[52px] px-4 rounded-xl border text-left font-bold text-sm flex items-center justify-between ${
                    reminderPreset === 'tomorrow'
                      ? 'border-accent bg-sunken text-ink-2'
                      : 'border-line bg-sunken'
                  }`}
                >
                  <span>Kal shaam 7:00 baje (Tomorrow evening)</span>
                  {reminderPreset === 'tomorrow' && <Check className="w-5 h-5" />}
                </button>

                <button
                  type="button"
                  onClick={() => setReminderPreset('three_days')}
                  className={`w-full min-h-[52px] px-4 rounded-xl border text-left font-bold text-sm flex items-center justify-between ${
                    reminderPreset === 'three_days'
                      ? 'border-accent bg-sunken text-ink-2'
                      : 'border-line bg-sunken'
                  }`}
                >
                  <span>3 din baad baki hisaab ke liye</span>
                  {reminderPreset === 'three_days' && <Check className="w-5 h-5" />}
                </button>

                <div
                  className={`p-3.5 rounded-2xl border space-y-2 ${
                    reminderPreset === 'custom'
                      ? 'border-accent bg-sunken'
                      : 'border-line bg-sunken'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setReminderPreset('custom')}
                    className="w-full text-left font-bold text-sm flex items-center justify-between"
                  >
                    <span>Apni tareekh chunein (Custom date)</span>
                    {reminderPreset === 'custom' && <Check className="w-5 h-5 text-ink-2" />}
                  </button>
                  {reminderPreset === 'custom' && (
                    <input
                      type="date"
                      aria-label="Reminder date"
                      value={customReminderDate}
                      onChange={(e) => setCustomReminderDate(e.target.value)}
                      className="w-full h-11 px-3 rounded-xl border border-line bg-surface text-ink font-bold text-sm"
                    />
                  )}
                </div>
              </div>

              <button
                type="button"
                data-testid="save-sim-reminder-btn"
                onClick={handleSaveReminder}
                className="w-full min-h-[56px] rounded-xl bg-accent hover:bg-accent-strong text-on-solid font-bold text-base flex items-center justify-center gap-2"
              >
                <Bell className="w-5 h-5" />
                <span>Reminder save karein</span>
              </button>

              {reminderSavedMsg && (
                <div
                  data-testid="reminder-saved-receipt"
                  className="rounded-2xl bg-ok-soft border border-ok p-3.5 text-sm font-bold text-ok-text flex items-start gap-2"
                >
                  <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                  <div>
                    <p>{reminderSavedMsg}</p>
                    <p className="text-xs font-medium mt-0.5">
                      Simulated SMS or call alert. Live pilot mein yeh SMS/IVR se jayega.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: CONSENT-GATED SHARING */}
          {tab === 'share' && (
            <div data-testid="consent-share-screen" className="bg-surface rounded-2xl border border-ok p-5 space-y-4 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <div className="w-11 h-11 rounded-xl bg-ok-soft text-ok-text flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-ink">
                      Share karne ki anumati
                    </h3>
                    <p className="text-xs text-ink-2">
                      Aapki anumati ke bina yeh summary kisi ko nahin bheji jayegi.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onSpeak(
                      'Share karne se pehle dhyan dein: is summary mein thekedar ka naam, phone, kaam ke din, mile paise aur baki hisaab shamil hai. Agar aap sehmat hain toh neeche tick lagayein aur share dabayein.',
                      SPEECH_SCRIPTS.shareConsentIntro
                    )
                  }
                  aria-label="Read consent aloud"
                  className="w-10 h-10 rounded-xl bg-accent-soft text-accent-text flex items-center justify-center shrink-0"
                >
                  <Volume2 className="w-5 h-5" />
                </button>
              </div>

              {/* Transparent Disclosure of What Will Be Shared */}
              <div className="rounded-2xl bg-sunken border border-line p-3.5 text-xs space-y-1">
                <p className="font-bold text-ink">Kya share hoga</p>
                <ul className="list-disc pl-4 text-ink-2 space-y-0.5">
                  <li>
                    Thekedar: <strong>{deal.employerName}</strong> ({formatPhoneDisplay(deal.employerPhone)})
                  </li>
                  <li>
                    Deal status:{' '}
                    <strong>
                      {deal.confirmationStatus === 'employer_confirmed'
                        ? 'Employer Confirmed (Simulated, Deal Only)'
                        : 'Worker claim only'}
                    </strong>
                  </li>
                  <li>
                    Worker-recorded log: <strong>{daysWorked} days</strong>,{' '}
                    <strong>{formatINR(totalPaid)} paid</strong>,{' '}
                    <strong>{formatINR(balanceDue)} balance</strong>
                  </li>
                </ul>
              </div>

              {/* Recipient Selection */}
              <div className="space-y-2">
                <p className="text-xs font-bold text-ink-3">
                  Kise share karein
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {(
                    [
                      {
                        id: 'union',
                        title: 'Local construction workers union',
                        sub: 'Simulated share with partner union',
                        sim: true,
                      },
                      {
                        id: 'helpline',
                        title: 'Labour helpline (14434) or NGO partner',
                        sub: 'Simulated share for dispute help',
                        sim: true,
                      },
                      {
                        id: 'copy',
                        title: 'Copy summary text',
                        sub: 'On-device clipboard (no network)',
                        sim: false,
                      },
                      {
                        id: 'print',
                        title: 'Print or save as PDF',
                        sub: 'On-device print sheet',
                        sim: false,
                      },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setRecipientType(opt.id);
                        setShareReceipt(null);
                      }}
                      className={`p-3 rounded-2xl border text-left flex items-center justify-between gap-2 transition ${
                        recipientType === opt.id
                          ? 'border-ok bg-ok-soft/60'
                          : 'border-line bg-surface hover:bg-sunken'
                      }`}
                    >
                      <div>
                        <p className="font-bold text-sm text-ink">{opt.title}</p>
                        <p className="text-xs text-ink-3">{opt.sub}</p>
                      </div>
                      {opt.sim && <SimulationBadge label="Simulated" />}
                    </button>
                  ))}
                </div>
              </div>

              {/* Explicit Consent Checkbox */}
              <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-claim-soft/60 border border-claim-line cursor-pointer">
                <input
                  type="checkbox"
                  data-testid="share-consent-checkbox"
                  checked={shareConsented}
                  onChange={(e) => setShareConsented(e.target.checked)}
                  className="w-6 h-6 mt-0.5 rounded accent-ok shrink-0"
                />
                <span className="text-xs sm:text-sm font-bold text-ink leading-snug">
                  Haan, main apni marzi se yeh dated summary share karna chahta/chahti hoon. Mujhe pata hai ki yeh summary bhugtan ya welfare board registration ki guarantee nahin deti.
                </span>
              </label>

              <button
                type="button"
                data-testid="execute-share-btn"
                disabled={!shareConsented}
                onClick={handleExecuteShare}
                className="w-full min-h-[58px] rounded-xl bg-ok hover:bg-ok-strong disabled:opacity-40 text-on-solid font-bold text-base flex items-center justify-center gap-2 shadow-md transition"
              >
                {recipientType === 'copy' ? (
                  <Copy className="w-5 h-5" />
                ) : recipientType === 'print' ? (
                  <Printer className="w-5 h-5" />
                ) : (
                  <Send className="w-5 h-5" />
                )}
                <span>
                  {recipientType === 'copy'
                    ? copied
                      ? 'Copied. Dobara copy karein'
                      : 'Copy karein'
                    : recipientType === 'print'
                    ? 'Print karein'
                    : 'Simulated share bhejein'}
                </span>
              </button>

              {shareReceipt && (
                <div
                  data-testid="share-receipt-banner"
                  className="rounded-2xl bg-ok-soft border border-ok p-3.5 text-sm font-bold text-ok-text flex items-start gap-2"
                >
                  <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                  <span>{shareReceipt}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
