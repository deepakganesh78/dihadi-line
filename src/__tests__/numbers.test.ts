import { describe, expect, it } from 'vitest';
import {
  extractIndianPhone,
  extractNumbersFromText,
  formatINR,
  formatPhoneDisplay,
  phoneForSpeech,
} from '../lib/numbers';

describe('Hindi, Hinglish, and English number parsing', () => {
  it('parses digits, Indian commas, and Devanagari digits', () => {
    expect(extractNumbersFromText('650 roz, teen din').map((n) => n.value)).toEqual([650, 3]);
    expect(extractNumbersFromText('Gupta ji ne 1,000 diye').map((n) => n.value)).toEqual([1000]);
    expect(extractNumbersFromText('६५० रोज़, तीन दिन').map((n) => n.value)).toEqual([650, 3]);
  });

  it('parses spoken Hindi compound amounts and fractions', () => {
    expect(extractNumbersFromText('chhe sau pachaas rupaye')[0]?.value).toBe(650);
    expect(extractNumbersFromText('sade chhe sau rupaye')[0]?.value).toBe(650);
    expect(extractNumbersFromText('ek hazaar rupaye mile')[0]?.value).toBe(1000);
    expect(extractNumbersFromText('dedh hazaar')[0]?.value).toBe(1500);
    expect(extractNumbersFromText('paanch sau')[0]?.value).toBe(500);
    expect(extractNumbersFromText('एक हज़ार')[0]?.value).toBe(1000);
  });

  it('extracts valid 10-digit Indian phone numbers and refuses invalid/partial ones', () => {
    expect(extractIndianPhone('9876543210')).toBe('9876543210');
    expect(extractIndianPhone('+91 98765 43210')).toBe('9876543210');
    expect(extractIndianPhone('nau aath saat chhe paanch chaar teen do ek zero')).toBe(
      '9876543210'
    );
    expect(extractIndianPhone('९८७६५ ४३२१०')).toBe('9876543210');
    // Must NEVER guess or pad short/invalid numbers
    expect(extractIndianPhone('98765')).toBeNull();
    expect(extractIndianPhone('1234567890')).toBeNull();
    expect(extractIndianPhone('number nahin pata')).toBeNull();
  });

  it('formats INR and phone numbers cleanly for display and TTS', () => {
    expect(formatINR(950)).toBe('₹950');
    expect(formatINR(1950)).toBe('₹1,950');
    expect(formatPhoneDisplay('9876543210')).toBe('98765 43210');
    expect(phoneForSpeech('9876543210')).toBe('9 8 7 6 5, 4 3 2 1 0');
  });
});
