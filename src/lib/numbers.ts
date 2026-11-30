const DEVANAGARI_DIGITS: Record<string, string> = {
  '०': '0',
  '१': '1',
  '२': '2',
  '३': '3',
  '४': '4',
  '५': '5',
  '६': '6',
  '७': '7',
  '८': '8',
  '९': '9',
};

export function normalizeDigits(input: string): string {
  return input.replace(/[०-९]/g, (ch) => DEVANAGARI_DIGITS[ch] ?? ch);
}

const WORD_NUMBERS: Record<string, number> = {
  // Zero
  zero: 0,
  shunya: 0,
  sifar: 0,
  'शून्य': 0,
  'जीरो': 0,
  // 1 - 19
  one: 1,
  ek: 1,
  ik: 1,
  'एक': 1,
  two: 2,
  do: 2,
  'दो': 2,
  three: 3,
  teen: 3,
  tin: 3,
  'तीन': 3,
  four: 4,
  char: 4,
  chaar: 4,
  'चार': 4,
  five: 5,
  panch: 5,
  paanch: 5,
  'पांच': 5,
  'पाँच': 5,
  six: 6,
  che: 6,
  chhe: 6,
  chhah: 6,
  chah: 6,
  'छह': 6,
  'छे': 6,
  seven: 7,
  sat: 7,
  saat: 7,
  'सात': 7,
  eight: 8,
  ath: 8,
  aath: 8,
  'आठ': 8,
  nine: 9,
  nau: 9,
  nao: 9,
  'नौ': 9,
  ten: 10,
  das: 10,
  dus: 10,
  'दस': 10,
  eleven: 11,
  gyarah: 11,
  gyara: 11,
  'ग्यारह': 11,
  twelve: 12,
  barah: 12,
  bara: 12,
  'बारह': 12,
  thirteen: 13,
  terah: 13,
  tera: 13,
  'तेरह': 13,
  fourteen: 14,
  chaudah: 14,
  chauda: 14,
  'चौदह': 14,
  fifteen: 15,
  pandrah: 15,
  pandra: 15,
  'पंद्रह': 15,
  'पन्द्रह': 15,
  sixteen: 16,
  solah: 16,
  sola: 16,
  'सोलह': 16,
  seventeen: 17,
  satrah: 17,
  satra: 17,
  'सत्रह': 17,
  eighteen: 18,
  atharah: 18,
  athara: 18,
  'अठारह': 18,
  nineteen: 19,
  unnis: 19,
  unees: 19,
  'उन्नीस': 19,
  // Tens & common Hindi values
  twenty: 20,
  bees: 20,
  bis: 20,
  'बीस': 20,
  pachees: 25,
  pachis: 25,
  'पच्चीस': 25,
  thirty: 30,
  tees: 30,
  tis: 30,
  'तीस': 30,
  forty: 40,
  chalis: 40,
  chaalis: 40,
  'चालीस': 40,
  fifty: 50,
  pachas: 50,
  pachaas: 50,
  'पचास': 50,
  sixty: 60,
  sath: 60,
  saath: 60,
  'साठ': 60,
  seventy: 70,
  sattar: 70,
  'सत्तर': 70,
  eighty: 80,
  assi: 80,
  asee: 80,
  'अस्सी': 80,
  ninety: 90,
  nabbe: 90,
  nabbey: 90,
  'नब्बे': 90,
};

const MULTIPLIERS: Record<string, number> = {
  sau: 100,
  so: 100,
  hundred: 100,
  'सौ': 100,
  hazar: 1000,
  hazaar: 1000,
  hajaar: 1000,
  hajar: 1000,
  thousand: 1000,
  'हज़ार': 1000,
  'हजार': 1000,
};

const FRACTION_PREFIXES: Record<string, number> = {
  dedh: 1.5,
  'डेढ़': 1.5,
  'डेढ़': 1.5,
  dhai: 2.5,
  adhaai: 2.5,
  'ढाई': 2.5,
  sava: 1.25,
  sawa: 1.25,
  'सवा': 1.25,
};

const HALF_PLUS_WORDS = new Set(['sade', 'sadhe', 'saadhe', 'साढ़े', 'साढ़े']);

export interface ParsedNumberToken {
  value: number;
  startIndex: number;
  endIndex: number;
  raw: string;
}

/**
 * Extracts all numeric values (digits with optional Indian commas OR Hindi/English number words)
 * in order of appearance, along with their token index range.
 */
export function extractNumbersFromText(input: string): ParsedNumberToken[] {
  const normalized = normalizeDigits(input).toLowerCase();
  const tokens = normalized
    .replace(/[₹,]/g, (m) => (m === '₹' ? ' ₹ ' : ','))
    .split(/\s+/)
    .map((t) => t.replace(/^[.,;:!?()[\]"'₹]+|[.,;:!?()[\]"']+$/g, ''))
    .filter(Boolean);

  const results: ParsedNumberToken[] = [];
  let i = 0;

  while (i < tokens.length) {
    const tok = tokens[i];

    // 1. Plain digit number (supports Indian commas like 1,000 or 10,500)
    if (/^\d+(?:,\d+)*$/.test(tok)) {
      const cleaned = tok.replace(/,/g, '');
      const num = parseInt(cleaned, 10);
      // Check if followed by multiplier like "1 hazaar" or "6 sau"
      let val = num;
      let end = i;
      if (i + 1 < tokens.length && MULTIPLIERS[tokens[i + 1]]) {
        val = num * MULTIPLIERS[tokens[i + 1]];
        end = i + 1;
        if (i + 2 < tokens.length && /^\d+$/.test(tokens[i + 2])) {
          val += parseInt(tokens[i + 2], 10);
          end = i + 2;
        } else if (i + 2 < tokens.length && WORD_NUMBERS[tokens[i + 2]] !== undefined) {
          val += WORD_NUMBERS[tokens[i + 2]];
          end = i + 2;
        }
      }
      results.push({
        value: val,
        startIndex: i,
        endIndex: end,
        raw: tokens.slice(i, end + 1).join(' '),
      });
      i = end + 1;
      continue;
    }

    // 2. "sadhe <num> sau/hazaar" e.g. "sade chhe sau" = 650, "sadhe paanch sau" = 550
    if (HALF_PLUS_WORDS.has(tok) && i + 2 < tokens.length) {
      const base =
        WORD_NUMBERS[tokens[i + 1]] ??
        (/^\d+$/.test(tokens[i + 1]) ? parseInt(tokens[i + 1], 10) : undefined);
      const mult = MULTIPLIERS[tokens[i + 2]];
      if (base !== undefined && mult) {
        results.push({
          value: (base + 0.5) * mult,
          startIndex: i,
          endIndex: i + 2,
          raw: tokens.slice(i, i + 3).join(' '),
        });
        i += 3;
        continue;
      }
    }

    // 3. Fraction words like "dedh hazaar" (1500), "dhai sau" (250)
    if (FRACTION_PREFIXES[tok] !== undefined && i + 1 < tokens.length) {
      const mult = MULTIPLIERS[tokens[i + 1]];
      if (mult) {
        results.push({
          value: Math.round(FRACTION_PREFIXES[tok] * mult),
          startIndex: i,
          endIndex: i + 1,
          raw: tokens.slice(i, i + 2).join(' '),
        });
        i += 2;
        continue;
      }
    }

    // 4. Word-based numbers (including compounds like "chhe sau pachaas" -> 650, "ek hazaar" -> 1000)
    if (WORD_NUMBERS[tok] !== undefined || MULTIPLIERS[tok] !== undefined) {
      let total = 0;
      let current = 0;
      let j = i;
      let matchedAny = false;

      while (j < tokens.length) {
        const w = tokens[j];
        if (WORD_NUMBERS[w] !== undefined) {
          // Stop if two unrelated small numbers appear back to back without a multiplier (e.g. phone digits)
          if (current > 0 && current < 20 && WORD_NUMBERS[w] < 20) {
            break;
          }
          current += WORD_NUMBERS[w];
          matchedAny = true;
          j++;
        } else if (MULTIPLIERS[w] !== undefined) {
          const mult = MULTIPLIERS[w];
          if (current === 0) current = 1;
          if (mult === 1000) {
            total += current * 1000;
            current = 0;
          } else {
            current *= mult;
          }
          matchedAny = true;
          j++;
        } else {
          break;
        }
      }

      if (matchedAny) {
        results.push({
          value: total + current,
          startIndex: i,
          endIndex: j - 1,
          raw: tokens.slice(i, j).join(' '),
        });
        i = j;
        continue;
      }
    }

    i++;
  }

  return results;
}

/**
 * Extracts a spoken or typed 10-digit Indian mobile number.
 * Supports Devanagari digits, spaced digits, "+91", leading "0", and spoken digit words.
 * Returns null if the result is not a valid 10-digit Indian mobile number (never guesses).
 */
export function extractIndianPhone(input: string): string | null {
  const normalized = normalizeDigits(input).toLowerCase();

  // First try direct digit sequence (ignoring spaces/hyphens/dots/parentheses)
  const directMatches = normalized.match(/(?:\+?91[\s.-]*)?0?([6-9](?:[\s.-]*\d){9})\b/);
  if (directMatches && directMatches[1]) {
    const digits = directMatches[1].replace(/\D/g, '');
    if (digits.length === 10) return digits;
  }

  // Fallback: assemble spoken single-digit words & digits in sequence
  const tokens = normalized
    .replace(/[-.,]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  let digitStream = '';
  for (const tok of tokens) {
    if (/^\d+$/.test(tok)) {
      digitStream += tok;
    } else if (WORD_NUMBERS[tok] !== undefined && WORD_NUMBERS[tok] >= 0 && WORD_NUMBERS[tok] <= 9) {
      digitStream += String(WORD_NUMBERS[tok]);
    }
  }

  // Strip country code 91 or leading 0 if length matches
  if (digitStream.length === 12 && digitStream.startsWith('91')) {
    digitStream = digitStream.slice(2);
  } else if (digitStream.length === 11 && digitStream.startsWith('0')) {
    digitStream = digitStream.slice(1);
  }

  if (/^[6-9]\d{9}$/.test(digitStream)) {
    return digitStream;
  }

  return null;
}

/** Format rupee amount using Indian comma grouping, e.g. ₹1,950 */
export function formatINR(amount: number): string {
  const isNegative = amount < 0;
  const formatted = Math.abs(Math.round(amount)).toLocaleString('en-IN');
  return `${isNegative ? '−' : ''}₹${formatted}`;
}

/** Format 10-digit phone for large display: 98765 43210 */
export function formatPhoneDisplay(phone: string | null): string {
  if (!phone) return 'Number darj nahin';
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) {
    return `${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  return phone;
}

/** Format phone so TTS speaks digits cleanly instead of as a 10-digit billion number */
export function phoneForSpeech(phone: string | null): string {
  if (!phone) return 'number darj nahin hai';
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) {
    return `${digits.slice(0, 5).split('').join(' ')}, ${digits.slice(5).split('').join(' ')}`;
  }
  return digits.split('').join(' ');
}
