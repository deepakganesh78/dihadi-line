import { describe, expect, it } from 'vitest';
import {
  buildDatedSummaryText,
  buildHisaabSpeech,
  computeDealLedger,
} from '../lib/ledger';
import { createSampleDemoStore } from '../lib/storage';

describe('Ledger balance math and trust invariants', () => {
  it('computes 3 days x ₹650 - ₹1,000 = ₹950 accurately', () => {
    const sample = createSampleDemoStore(new Date('2026-11-29T18:00:00Z'));
    const summary = computeDealLedger(sample.deals[0], sample.workDays, sample.payments);

    expect(summary.daysWorked).toBe(3);
    expect(summary.totalEarned).toBe(1950);
    expect(summary.totalPaid).toBe(1000);
    expect(summary.balanceDue).toBe(950);
  });

  it('keeps days worked and payments tagged as worker_claim even when deal is employer_confirmed', () => {
    const sample = createSampleDemoStore();
    expect(sample.deals[0].confirmationStatus).toBe('employer_confirmed');
    for (const day of sample.workDays) {
      expect(day.recordOrigin).toBe('worker_claim');
    }
    for (const pay of sample.payments) {
      expect(pay.recordOrigin).toBe('worker_claim');
    }
  });

  it('includes explicit confirmation distinctions and honest limits in dated summary text', () => {
    const sample = createSampleDemoStore();
    const summary = computeDealLedger(sample.deals[0], sample.workDays, sample.payments);
    const text = buildDatedSummaryText(summary, 'Ramesh Kumar');

    expect(text).toContain('EMPLOYER CONFIRMED (SIMULATED CALL)');
    expect(text).toContain('Deal terms ONLY. Never confirms days worked.');
    expect(text).toContain('[WORKER-RECORDED ONLY]');
    expect(text).toContain('BALANCE DUE: ₹950');
    expect(text).toContain('does NOT guarantee payment');
    expect(text).toContain('Hindi and mixed Hindi-English only');

    const speech = buildHisaabSpeech(summary);
    expect(speech).toContain('3 din');
    expect(speech).toContain('1950');
    expect(speech).toContain('1000');
    expect(speech).toContain('950');
  });
});
