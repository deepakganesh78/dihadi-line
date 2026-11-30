import { describe, expect, it } from 'vitest';
import {
  parseHomeUtterance,
  parsePaymentAmountSlot,
  parsePhoneSlot,
  parseWageSlot,
  parseYesNo,
} from '../lib/parser';

describe('Hindi & Hinglish NLU parser', () => {
  it('parses the spec Hinglish deal utterance and preserves original transcript', () => {
    const raw = 'Gupta ji ke yahan chinai, 650 roz, teen din.';
    const res = parseHomeUtterance(raw);
    expect(res.intent).toBe('new_deal');
    expect(res.dealDraft?.employerName).toBe('Gupta ji');
    expect(res.dealDraft?.workType).toBe('chinai');
    expect(res.dealDraft?.dailyWage).toBe(650);
    expect(res.dealDraft?.expectedDays).toBe(3);
    // Phone was not spoken — must remain null (never guessed)
    expect(res.dealDraft?.employerPhone).toBeNull();
    expect(res.dealDraft?.originalTranscript).toBe(raw);
  });

  it('parses Devanagari Hindi deal utterances', () => {
    const raw = 'गुप्ता जी के यहाँ चिनाई, 650 रोज़, तीन दिन';
    const res = parseHomeUtterance(raw);
    expect(res.intent).toBe('new_deal');
    expect(res.dealDraft?.employerName).toBe('गुप्ता जी');
    expect(res.dealDraft?.workType).toBe('चिनाई');
    expect(res.dealDraft?.dailyWage).toBe(650);
    expect(res.dealDraft?.expectedDays).toBe(3);
    expect(res.dealDraft?.employerPhone).toBeNull();
  });

  it('never guesses a missing wage or phone number', () => {
    const res = parseHomeUtterance('Gupta ji ke yahan chinai');
    expect(res.intent).toBe('new_deal');
    expect(res.dealDraft?.employerName).toBe('Gupta ji');
    expect(res.dealDraft?.workType).toBe('chinai');
    expect(res.dealDraft?.dailyWage).toBeNull();
    expect(res.dealDraft?.expectedDays).toBeNull();
    expect(res.dealDraft?.employerPhone).toBeNull();
    expect(parseWageSlot('kuch bhi')).toBeNull();
    expect(parsePhoneSlot('650 rupaye')).toBeNull();
  });

  it('parses evening day logs, payments, and hisaab queries', () => {
    const dayRes = parseHomeUtterance('Aaj kaam ho gaya');
    expect(dayRes.intent).toBe('log_day');

    const payRes = parseHomeUtterance('Gupta ji ne 1,000 diye');
    expect(payRes.intent).toBe('log_payment');
    expect(payRes.employerNameHint).toBe('Gupta ji');
    expect(payRes.paymentAmount).toBe(1000);

    const hisaabRes = parseHomeUtterance('Mera hisaab');
    expect(hisaabRes.intent).toBe('check_hisaab');

    expect(parsePaymentAmountSlot('paanch sau rupaye')).toBe(500);
  });

  it('flags noise or low-confidence speech as unclear', () => {
    expect(parseHomeUtterance('[noise]').intent).toBe('unclear');
    expect(parseHomeUtterance('hmm').intent).toBe('unclear');
    expect(parseHomeUtterance('Gupta ji ke yahan chinai', 0.3).intent).toBe('unclear');
  });

  it('correctly disambiguates haan vs nahin', () => {
    expect(parseYesNo('Haan')).toBe('yes');
    expect(parseYesNo('हाँ sahi hai')).toBe('yes');
    expect(parseYesNo('Nahin')).toBe('no');
    expect(parseYesNo('sahi nahin hai')).toBe('no');
  });
});
