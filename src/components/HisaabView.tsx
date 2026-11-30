import {
  Bell,
  CalendarCheck,
  IndianRupee,
  PhoneCall,
  Share2,
  Quote,
  Volume2,
} from 'lucide-react';
import {
  DealLedgerSummary,
  SimulatedReminder,
  SimulatedShareLog,
} from '../types/dihadi';
import { formatINR, formatPhoneDisplay } from '../lib/numbers';
import { buildHisaabSpeech, formatDateTime, formatFriendlyDate } from '../lib/ledger';
import { buildHisaabHindi } from '../lib/hindiSpeech';
import { DealStatusBadge, SimulationBadge, WorkerClaimTag } from './TrustBadges';

interface HisaabViewProps {
  summary: DealLedgerSummary;
  reminders: SimulatedReminder[];
  shares: SimulatedShareLog[];
  onSpeak: (text: string, hindiText?: string) => void;
  onLogDay: (dealId: string) => void;
  onLogPayment: (dealId: string) => void;
  onOpenEmployerCall: (dealId: string) => void;
  onOpenSummaryShare: (dealId: string) => void;
}

export function HisaabView({
  summary,
  reminders,
  shares,
  onSpeak,
  onLogDay,
  onLogPayment,
  onOpenEmployerCall,
  onOpenSummaryShare,
}: HisaabViewProps) {
  const { deal, daysWorked, totalEarned, totalPaid, balanceDue, dayLogs, paymentLogs } = summary;
  const dealReminders = reminders.filter((r) => r.dealId === deal.id);
  const dealShares = shares.filter((s) => s.dealId === deal.id);

  return (
    <section
      data-testid="hisaab-view"
      className="bg-surface rounded-2xl border border-line shadow-sm overflow-hidden"
    >
      <div className="p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <h3 className="text-2xl font-bold text-ink leading-tight truncate">{deal.employerName}</h3>
            <p className="text-base text-ink-2 tabular-nums">
              {deal.workType}, {formatINR(deal.dailyWage)} per din, {deal.expectedDays} din tay
            </p>
            <p className="text-sm text-ink-3 tabular-nums flex flex-wrap gap-x-3">
              <span className="whitespace-nowrap">{formatPhoneDisplay(deal.employerPhone)}</span>
              <span className="whitespace-nowrap">{deal.id}</span>
            </p>
          </div>
          <button
            type="button"
            data-testid="read-hisaab-aloud-btn"
            onClick={() => onSpeak(buildHisaabSpeech(summary), buildHisaabHindi(summary))}
            className="shrink-0 inline-flex items-center gap-2 min-h-11 px-4 rounded-xl bg-surface border border-line-strong text-ink hover:bg-sunken font-semibold text-sm"
          >
            <Volume2 className="w-4 h-4" />
            <span>Sunein</span>
          </button>
        </div>

        <div className="space-y-2">
          <DealStatusBadge status={deal.confirmationStatus} />
          {deal.confirmationStatus === 'employer_confirmed' ? (
            <p className="text-sm text-ink-3 leading-normal">
              Confirmed on a simulated call,{' '}
              {deal.confirmedAt ? formatDateTime(deal.confirmedAt) : 'date not recorded'}.{' '}
              <span className="font-semibold text-ink-2">
                This confirms the deal only, never the days worked.
              </span>
            </p>
          ) : (
            <p className="text-sm text-ink-3 leading-normal">
              Abhi yeh sirf aapka record hai. Employer call poori tarah optional hai.
            </p>
          )}
        </div>
      </div>

      <div className="px-5 sm:px-6 pb-5 sm:pb-6 space-y-4">
        <div
          data-testid="balance-equation-box"
          className="rounded-2xl bg-sunken border border-line p-5 space-y-4 tabular-nums"
        >
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-ink-2">
                {balanceDue >= 0 ? 'Baki hisaab' : 'Zyada mile (advance)'}
              </p>
              <p className="text-xs text-ink-3">Balance due</p>
            </div>
            <span
              data-testid="balance-due-amount"
              className={`text-4xl sm:text-5xl font-bold tracking-tight leading-none whitespace-nowrap ${
                balanceDue > 0 ? 'text-accent-text' : 'text-ok-text'
              }`}
            >
              {formatINR(Math.abs(balanceDue))}
            </span>
          </div>
          <dl className="pt-4 border-t border-dashed border-line-strong space-y-2 text-base">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-ink-2">
                {daysWorked} din × {formatINR(deal.dailyWage)}
              </dt>
              <dd className="font-semibold text-ink whitespace-nowrap">{formatINR(totalEarned)}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-ink-2">Paise mile</dt>
              <dd className="font-semibold text-ok-text whitespace-nowrap">
                − {formatINR(totalPaid)}
              </dd>
            </div>
          </dl>
          <WorkerClaimTag label="Days and payments are worker-recorded" />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            data-testid="quick-log-day-btn"
            onClick={() => onLogDay(deal.id)}
            className="min-h-14 rounded-xl bg-accent hover:bg-accent-strong text-on-solid font-bold text-base whitespace-nowrap flex items-center justify-center gap-1.5 shadow-sm px-2"
          >
            <CalendarCheck className="w-5 h-5 shrink-0" />
            <span>Aaj kaam hua</span>
          </button>
          <button
            type="button"
            data-testid="quick-log-payment-btn"
            onClick={() => onLogPayment(deal.id)}
            className="min-h-14 rounded-xl bg-ok hover:bg-ok-strong text-on-solid font-bold text-base whitespace-nowrap flex items-center justify-center gap-1.5 shadow-sm px-2"
          >
            <IndianRupee className="w-5 h-5 shrink-0" />
            <span>Paisa mila</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            data-testid="open-employer-call-btn"
            onClick={() => onOpenEmployerCall(deal.id)}
            className="min-h-12 rounded-xl border border-line-strong bg-surface hover:bg-sunken text-ink font-semibold text-sm flex items-center justify-center gap-2 px-3"
          >
            <PhoneCall className="w-4 h-4 shrink-0" />
            <span>
              {deal.confirmationStatus === 'employer_confirmed'
                ? 'Call history'
                : 'Employer pushti (optional)'}
            </span>
          </button>
          <button
            type="button"
            data-testid="open-summary-share-btn"
            onClick={() => onOpenSummaryShare(deal.id)}
            className="min-h-12 rounded-xl border border-line-strong bg-surface hover:bg-sunken text-ink font-semibold text-sm flex items-center justify-center gap-2 px-3"
          >
            <Share2 className="w-4 h-4 shrink-0" />
            <span>Summary aur share</span>
          </button>
        </div>
      </div>

      <div className="p-5 sm:p-6 space-y-6 border-t border-line">
        <div className="space-y-3">
          <div className="flex items-baseline justify-between gap-3">
            <h4 className="text-base font-bold text-ink">Kaam ke din</h4>
            <span className="text-sm text-ink-3 tabular-nums">{daysWorked} din</span>
          </div>
          {dayLogs.length === 0 ? (
            <p className="text-sm text-ink-3 leading-normal">
              Abhi koi din darj nahin hai. Shaam ko &ldquo;Aaj kaam ho gaya&rdquo; boliye ya upar
              button dabaiye.
            </p>
          ) : (
            <ul className="rounded-xl border border-line divide-y divide-line tabular-nums">
              {dayLogs.map((log, i) => (
                <li key={log.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">
                      Din {i + 1}
                      <span className="font-normal text-ink-3">, {formatFriendlyDate(log.date)}</span>
                    </p>
                    {log.transcript && (
                      <p className="text-sm text-ink-3 truncate">&ldquo;{log.transcript}&rdquo;</p>
                    )}
                  </div>
                  <span className="font-semibold text-ink shrink-0">{formatINR(deal.dailyWage)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-3">
          <div className="flex items-baseline justify-between gap-3">
            <h4 className="text-base font-bold text-ink">Mile hue paise</h4>
            <span className="text-sm text-ink-3 tabular-nums">{formatINR(totalPaid)}</span>
          </div>
          {paymentLogs.length === 0 ? (
            <p className="text-sm text-ink-3 leading-normal">
              Abhi koi payment darj nahin hai. &ldquo;{deal.employerName} ne 1,000 diye&rdquo; boliye
              ya button dabaiye.
            </p>
          ) : (
            <ul className="rounded-xl border border-line divide-y divide-line tabular-nums">
              {paymentLogs.map((pay) => (
                <li key={pay.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">{formatFriendlyDate(pay.date)}</p>
                    {pay.transcript && (
                      <p className="text-sm text-ink-3 truncate">&ldquo;{pay.transcript}&rdquo;</p>
                    )}
                  </div>
                  <span className="font-semibold text-ok-text shrink-0">− {formatINR(pay.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {(dealReminders.length > 0 || dealShares.length > 0) && (
          <div className="space-y-3">
            <h4 className="text-base font-bold text-ink">Reminders aur shares</h4>
            <ul className="rounded-xl border border-line divide-y divide-line">
              {dealReminders.map((rem) => (
                <li key={rem.id} className="flex items-start gap-3 px-4 py-3">
                  <Bell className="w-4 h-4 text-ink-3 shrink-0 mt-1" />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-ink">{rem.label}</span>
                      <SimulationBadge label="Simulated" />
                    </div>
                    <p className="text-sm text-ink-3">{rem.message}</p>
                  </div>
                </li>
              ))}
              {dealShares.map((sh) => (
                <li key={sh.id} className="flex items-start gap-3 px-4 py-3">
                  <Share2 className="w-4 h-4 text-ink-3 shrink-0 mt-1" />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-ink">Shared with {sh.recipientLabel}</span>
                      {sh.isSimulation && <SimulationBadge label="Simulated" />}
                    </div>
                    <p className="text-sm text-ink-3">Worker consented on {formatDateTime(sh.consentedAt)}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex items-start gap-3 text-sm text-ink-3 leading-normal">
          <Quote className="w-4 h-4 shrink-0 mt-1" />
          <p>
            <span className="font-semibold text-ink-2">Shuruati baat, jaise boli gayi: </span>
            &ldquo;{deal.originalTranscript}&rdquo;
          </p>
        </div>
      </div>
    </section>
  );
}
