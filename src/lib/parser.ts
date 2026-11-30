import { DealDraft } from '../types/dihadi';
import { extractIndianPhone, extractNumbersFromText, normalizeDigits } from './numbers';

export type VoiceIntent =
  | 'new_deal'
  | 'log_day'
  | 'log_payment'
  | 'check_hisaab'
  | 'confirm_yes'
  | 'confirm_no'
  | 'employer_call'
  | 'share_summary'
  | 'unclear';

export interface ParsedUtterance {
  intent: VoiceIntent;
  rawTranscript: string;
  dealDraft?: DealDraft;
  paymentAmount?: number | null;
  employerNameHint?: string | null;
}

export interface WorkTypeOption {
  id: string;
  hinglish: string;
  hindi: string;
  keywords: string[];
}

export const WORK_TYPE_OPTIONS: WorkTypeOption[] = [
  {
    id: 'chinai',
    hinglish: 'Chinai',
    hindi: 'चिनाई',
    keywords: ['chinai', 'chunaai', 'chunai', 'masonry', 'brick', 'eent', 'चिनाई', 'चुनाई', 'ईंट'],
  },
  {
    id: 'plaster',
    hinglish: 'Plaster',
    hindi: 'प्लास्टर',
    keywords: ['plaster', 'plastering', 'palastar', 'प्लास्टर'],
  },
  {
    id: 'beldari',
    hinglish: 'Beldari / Helper',
    hindi: 'बेलदारी',
    keywords: ['beldari', 'helper', 'mazdoori', 'majduri', 'labour', 'labor', 'बेलदारी', 'मजदूरी', 'हेल्पर'],
  },
  {
    id: 'sariya',
    hinglish: 'Sariya / Bar Bending',
    hindi: 'सरिया',
    keywords: ['sariya', 'saria', 'bar bending', 'steel', 'rod', 'सरिया'],
  },
  {
    id: 'shuttering',
    hinglish: 'Shuttering',
    hindi: 'शटरिंग',
    keywords: ['shuttering', 'satering', 'centring', 'centering', 'शटरिंग', 'सेंटरिंग'],
  },
  {
    id: 'painting',
    hinglish: 'Painting / Putai',
    hindi: 'पुताई',
    keywords: ['painting', 'paint', 'putai', 'rang', 'पेंटिंग', 'पुताई', 'रंग'],
  },
  {
    id: 'tiles',
    hinglish: 'Tiles / Flooring',
    hindi: 'टाइल्स',
    keywords: ['tiles', 'tile', 'farsh', 'flooring', 'marble', 'टाइल्स', 'टाइल', 'फर्श'],
  },
  {
    id: 'khudai',
    hinglish: 'Khudai / Digging',
    hindi: 'खुदाई',
    keywords: ['khudai', 'digging', 'mitti', 'खुदाई', 'मिट्टी'],
  },
  {
    id: 'bijli_plumbing',
    hinglish: 'Bijli / Plumbing',
    hindi: 'बिजली / प्लंबिंग',
    keywords: ['bijli', 'electric', 'electrical', 'wiring', 'plumbing', 'plumber', 'pipe', 'बिजली', 'प्लंबिंग'],
  },
  {
    id: 'badhai',
    hinglish: 'Badhai / Carpentry',
    hindi: 'बढ़ई',
    keywords: ['badhai', 'carpenter', 'carpentry', 'lakdi', 'wood', 'बढ़ई', 'लकड़ी'],
  },
];

const NOISE_ONLY_PATTERNS = [
  /^\s*$/,
  /^\[.*noise.*\]$/i,
  /^\[.*unclear.*\]$/i,
  /^\[.*shor.*\]$/i,
  /^[\W_]+$/,
  /^(uh+|um+|hmm+|aaa+|err+|shh+|krr+|bzz+)[\s.,!?]*$/i,
];

export function isUnclearOrNoise(raw: string, confidence?: number): boolean {
  if (typeof confidence === 'number' && confidence > 0 && confidence < 0.55) {
    return true;
  }
  const trimmed = raw.trim();
  if (trimmed.length < 2) return true;
  return NOISE_ONLY_PATTERNS.some((re) => re.test(trimmed));
}

export function parseYesNo(raw: string): 'yes' | 'no' | null {
  const lower = normalizeDigits(raw).toLowerCase().trim();
  if (!lower) return null;

  const noPatterns = [
    /\b(nahin|nahi|naa?|no|nope|galat|mat|cancel|ruk|ruko|band|decline)\b/i,
    /(नहीं|नही|ना|गलत|मत)/,
  ];
  const yesPatterns = [
    /\b(haan|han|ha|ji\s*haan|ji|yes|yep|yeah|sahi|theek|thik|ok|okay|save|pakka|manzoor|agree|confirm)\b/i,
    /(हाँ|हां|जी\s*हाँ|सही|ठीक|पक्का|मंजूर)/,
  ];

  // Check "no" first so phrases like "haan nahin" or "sahi nahin hai" don't falsely confirm
  if (noPatterns.some((re) => re.test(lower))) {
    return 'no';
  }
  if (yesPatterns.some((re) => re.test(lower))) {
    return 'yes';
  }
  return null;
}

function titleCaseHinglish(name: string): string {
  // Keep Devanagari untouched; nicely capitalize Latin words while keeping 'ji' natural
  if (/[\u0900-\u097F]/.test(name)) return name.trim();
  return name
    .trim()
    .split(/\s+/)
    .map((w, idx) => {
      const lw = w.toLowerCase();
      if (idx > 0 && (lw === 'ji' || lw === 'sahab' || lw === 'bhai')) return lw;
      return lw.charAt(0).toUpperCase() + lw.slice(1);
    })
    .join(' ');
}

function cleanEmployerCandidate(raw: string): string | null {
  let candidate = raw
    .replace(/^(namaste|hello|aaj|kal|mera|humara|hum|main|mein)\s+/i, '')
    .replace(/\s+(ke\s+yahan|ke\s+paas|ke\s+pas|ke\s+sath|ke\s+saath|ne|ka|ki|ko)$/i, '')
    .replace(/^[,.\-:\s]+|[,.\-:\s]+$/g, '')
    .trim();

  if (!candidate || candidate.length < 2) return null;
  if (/^\d+$/.test(candidate)) return null;

  // Reject pure generic command words
  const genericWords = new Set([
    'aaj',
    'kaam',
    'naya',
    'hisaab',
    'hisab',
    'paisa',
    'paise',
    'rupaye',
    'din',
    'roz',
    'today',
    'work',
    'आज',
    'काम',
    'नया',
    'हिसाब',
    'पैसा',
    'पैसे',
  ]);
  if (genericWords.has(candidate.toLowerCase())) return null;

  return titleCaseHinglish(candidate);
}

/** Extract employer name from a full deal or payment sentence */
export function extractEmployerName(raw: string): string | null {
  const cleaned = raw.trim();

  // Pattern 1: "<Name> ke yahan / ke paas / ke sath" (Romanized)
  const locMatch = cleaned.match(
    /(?:^|[,.;]\s*)([A-Za-z][A-Za-z.'-]*(?:\s+[A-Za-z][A-Za-z.'-]*){0,2})\s+(?:ke\s+(?:yahan|yaha|paas|pas|sath|saath|site))/i
  );
  if (locMatch?.[1]) {
    const res = cleanEmployerCandidate(locMatch[1]);
    if (res) return res;
  }

  // Pattern 2: Devanagari "<नाम> के यहाँ / के पास / के साथ / ने"
  const devMatch = cleaned.match(
    /(?:^|[,.;।]\s*)([\u0900-\u097F]+(?:\s+[\u0900-\u097F]+){0,2})\s+(?:के\s+(?:यहाँ|यहां|पास|साथ)|ने)/
  );
  if (devMatch?.[1]) {
    const res = cleanEmployerCandidate(devMatch[1]);
    if (res) return res;
  }

  // Pattern 3: Payment subject "<Name> ne 1,000 diye"
  const neMatch = cleaned.match(
    /(?:^|[,.;]\s*)([A-Za-z][A-Za-z.'-]*(?:\s+[A-Za-z][A-Za-z.'-]*){0,2})\s+ne\b/i
  );
  if (neMatch?.[1]) {
    const res = cleanEmployerCandidate(neMatch[1]);
    if (res) return res;
  }

  // Pattern 4: Explicit title "<Name> ji / contractor / thekedar / sahab / mistri"
  const titleMatch = cleaned.match(
    /\b([A-Za-z][A-Za-z.'-]*(?:\s+[A-Za-z][A-Za-z.'-]*)?\s+(?:ji|contractor|thekedar|sahab|saheb|bhai|mistri))\b/i
  );
  if (titleMatch?.[1]) {
    const res = cleanEmployerCandidate(titleMatch[1]);
    if (res) return res;
  }

  const devTitleMatch = cleaned.match(
    /([\u0900-\u097F]+(?:\s+[\u0900-\u097F]+)?\s+(?:जी|ठेकेदार|साहब|भाई|मिस्त्री))/
  );
  if (devTitleMatch?.[1]) {
    const res = cleanEmployerCandidate(devTitleMatch[1]);
    if (res) return res;
  }

  return null;
}

/** Extract work type, preserving spoken phrase when matched */
export function extractWorkType(raw: string): string | null {
  const lower = raw.toLowerCase();
  for (const opt of WORK_TYPE_OPTIONS) {
    for (const kw of opt.keywords) {
      if (lower.includes(kw.toLowerCase())) {
        // Preserve the exact spoken word if it's in the text
        const idx = lower.indexOf(kw.toLowerCase());
        const exact = raw.slice(idx, idx + kw.length);
        return exact || opt.hinglish;
      }
    }
  }
  return null;
}

/**
 * Extract daily wage and expected days from a deal utterance.
 * STRICT RULE: Never guesses wage or days if not explicitly stated.
 */
export function extractWageAndDays(raw: string): {
  dailyWage: number | null;
  expectedDays: number | null;
} {
  // Remove phone number first so its digits are never misread as wage/days
  const phone = extractIndianPhone(raw);
  let textWithoutPhone = normalizeDigits(raw);
  if (phone) {
    const pattern = new RegExp(phone.split('').join('[\\s.-]*'));
    textWithoutPhone = textWithoutPhone.replace(pattern, ' ');
  }

  const lower = textWithoutPhone.toLowerCase();
  const tokens = lower
    .replace(/[₹]/g, ' ₹ ')
    .split(/\s+/)
    .map((t) => t.replace(/^[.,;:!?()[\]"']+|[.,;:!?()[\]"']+$/g, ''))
    .filter(Boolean);

  const numbers = extractNumbersFromText(textWithoutPhone);
  if (numbers.length === 0) {
    return { dailyWage: null, expectedDays: null };
  }

  const wageCues = new Set([
    'roz',
    'roj',
    'daily',
    'dihadi',
    'dihari',
    'day',
    'rupaye',
    'rupees',
    'rs',
    '₹',
    'per',
    'rate',
    'bhav',
    'रोज़',
    'रोज',
    'दिहाड़ी',
    'रुपये',
    'रुपए',
    'रुपया',
  ]);
  const dayCues = new Set(['din', 'dino', 'days', 'day', 'दिन', 'दिनों']);

  let dailyWage: number | null = null;
  let expectedDays: number | null = null;

  for (const numTok of numbers) {
    const prev1 = tokens[numTok.startIndex - 1] ?? '';
    const prev2 = tokens[numTok.startIndex - 2] ?? '';
    const next1 = tokens[numTok.endIndex + 1] ?? '';
    const next2 = tokens[numTok.endIndex + 2] ?? '';

    const hasDayCueAfter = dayCues.has(next1) || (next1 === 'ke' && dayCues.has(next2));
    const hasPerDayCue =
      (next1 === 'per' && next2 === 'day') ||
      next1 === 'roz' ||
      next1 === 'roj' ||
      next1 === 'रोज़' ||
      next1 === 'रोज' ||
      next1 === 'daily' ||
      next1 === 'dihadi' ||
      next1 === 'दिहाड़ी';
    const hasRupeeCue =
      prev1 === '₹' ||
      prev1 === 'rs' ||
      prev1 === 'rupaye' ||
      prev2 === 'dihadi' ||
      wageCues.has(next1) ||
      wageCues.has(next2);

    if (hasPerDayCue && dailyWage === null && numTok.value >= 50 && numTok.value <= 50000) {
      dailyWage = numTok.value;
      continue;
    }

    if (hasDayCueAfter && expectedDays === null && numTok.value >= 1 && numTok.value <= 365) {
      // Make sure "650 per day" isn't treated as days
      if (prev1 !== 'per' && numTok.value <= 180) {
        expectedDays = numTok.value;
        continue;
      }
    }

    if (hasRupeeCue && dailyWage === null && numTok.value >= 50 && numTok.value <= 50000) {
      dailyWage = numTok.value;
      continue;
    }
  }

  return { dailyWage, expectedDays };
}

/** Parse a complete utterance from the Home voice prompt */
export function parseHomeUtterance(raw: string, confidence?: number): ParsedUtterance {
  if (isUnclearOrNoise(raw, confidence)) {
    return { intent: 'unclear', rawTranscript: raw };
  }

  const normalized = normalizeDigits(raw);
  const lower = normalized.toLowerCase();

  // 1. Check hisaab / balance
  if (
    /\b(hisaab|hisab|balance|baki|baaki|kitna\s+paisa|kitne\s+paise|purana\s+hisaab|khata)\b/i.test(
      lower
    ) ||
    /(हिसाब|बकाया|बाकी|कितना\s+पैसा|कितने\s+पैसे|खाता)/.test(normalized)
  ) {
    return {
      intent: 'check_hisaab',
      rawTranscript: raw.trim(),
      employerNameHint: extractEmployerName(raw),
    };
  }

  // 2. Log payment ("Gupta ji ne 1,000 diye" / "paise mile" / "payment")
  const hasPaymentVerb =
    /\b(diye|diya|mila|mile|mili|mil\s+gaye|paid|payment|advance|udhar|bheja|bheje|paisa\s+mila|paise\s+mile)\b/i.test(
      lower
    ) || /(दिए|दिया|मिले|मिला|मिली|एडवांस|पैसा\s+मिला|पैसे\s+मिले|भुगतान)/.test(normalized);

  if (hasPaymentVerb) {
    const nums = extractNumbersFromText(normalized);
    // Filter out phone numbers if present
    const phone = extractIndianPhone(normalized);
    const validNums = nums.filter((n) => (!phone || String(n.value) !== phone) && n.value > 0);
    return {
      intent: 'log_payment',
      rawTranscript: raw.trim(),
      employerNameHint: extractEmployerName(raw),
      paymentAmount: validNums.length > 0 ? validNums[0].value : null,
    };
  }

  // 3. Log a day worked ("Aaj kaam ho gaya" / "ek din kaam kiya" / "haziri")
  const hasDayDonePhrase =
    /\b(kaam\s+ho\s+gaya|kam\s+ho\s+gaya|kaam\s+kiya|kam\s+kiya|aaj\s+ka\s+din|haziri|haaziri|attendance|day\s+done|din\s+darj)\b/i.test(
      lower
    ) || /(काम\s+हो\s+गया|काम\s+किया|हाजिरी|हाज़िरी|आज\s+का\s+दिन)/.test(normalized);

  if (hasDayDonePhrase) {
    return {
      intent: 'log_day',
      rawTranscript: raw.trim(),
      employerNameHint: extractEmployerName(raw),
    };
  }

  // 4. Share / Summary command
  if (/\b(share|summary|report|union|helpline|parchi)\b/i.test(lower) || /(शेयर|रिपोर्ट|यूनियन|हेल्पलाइन|पर्ची)/.test(normalized)) {
    return {
      intent: 'share_summary',
      rawTranscript: raw.trim(),
      employerNameHint: extractEmployerName(raw),
    };
  }

  // 5. Simulated employer call command
  if (/\b(call|phone\s+lagao|thekedar\s+ko\s+call|pushti|confirm\s+karwao)\b/i.test(lower) || /(कॉल|पुष्टि)/.test(normalized)) {
    return {
      intent: 'employer_call',
      rawTranscript: raw.trim(),
      employerNameHint: extractEmployerName(raw),
    };
  }

  // 6. New deal — either explicit command ("aaj ka kaam darj karein", "naya kaam")
  //    OR structured deal details (employer, work type, wage, or days)
  const employerName = extractEmployerName(raw);
  const employerPhone = extractIndianPhone(raw);
  const workType = extractWorkType(raw);
  const { dailyWage, expectedDays } = extractWageAndDays(raw);

  const explicitNewDeal =
    /\b(kaam\s+darj|naya\s+kaam|new\s+deal|deal\s+darj|shart|theka|kaam\s+likh|kaam\s+shuru)\b/i.test(
      lower
    ) || /(काम\s+दर्ज|नया\s+काम|शर्त|ठेका|काम\s+लिख)/.test(normalized);

  if (
    explicitNewDeal ||
    employerName !== null ||
    workType !== null ||
    dailyWage !== null ||
    expectedDays !== null
  ) {
    return {
      intent: 'new_deal',
      rawTranscript: raw.trim(),
      dealDraft: {
        employerName,
        employerPhone,
        workType,
        dailyWage,
        expectedDays,
        originalTranscript: raw.trim(),
      },
    };
  }

  // 7. Yes / No fallback
  const yn = parseYesNo(raw);
  if (yn === 'yes') return { intent: 'confirm_yes', rawTranscript: raw.trim() };
  if (yn === 'no') return { intent: 'confirm_no', rawTranscript: raw.trim() };

  return { intent: 'unclear', rawTranscript: raw.trim() };
}

/** Single-slot parsers used when asking one missing question at a time */
export function parseEmployerNameSlot(raw: string): string | null {
  if (isUnclearOrNoise(raw)) return null;
  const fromPattern = extractEmployerName(raw);
  if (fromPattern) return fromPattern;

  const cleaned = raw
    .replace(/^(thekedar|contractor|malik|naam|name)\s*(ka\s+naam|hai|is|:)?\s*/i, '')
    .replace(/\s+(hai|hain|he)$/i, '')
    .trim();

  return cleanEmployerCandidate(cleaned);
}

export function parsePhoneSlot(raw: string): string | null {
  if (isUnclearOrNoise(raw)) return null;
  return extractIndianPhone(raw);
}

export function parseWorkTypeSlot(raw: string): string | null {
  if (isUnclearOrNoise(raw)) return null;
  const matched = extractWorkType(raw);
  if (matched) return matched;

  const cleaned = raw
    .replace(/^(kaam|work|ka)\s*(hai|:)?\s*/i, '')
    .replace(/\s+(ka\s+kaam|kaam\s+hai|hai)$/i, '')
    .trim();

  if (cleaned.length < 2 || /^\d+$/.test(cleaned)) return null;
  return cleaned;
}

export function parseWageSlot(raw: string): number | null {
  if (isUnclearOrNoise(raw)) return null;
  const nums = extractNumbersFromText(raw);
  if (nums.length === 0) return null;
  const candidate = nums[0].value;
  // Never accept absurd values like a 10-digit phone number as daily wage
  if (candidate < 50 || candidate > 50000) return null;
  return Math.round(candidate);
}

export function parseDaysSlot(raw: string): number | null {
  if (isUnclearOrNoise(raw)) return null;
  const nums = extractNumbersFromText(raw);
  if (nums.length === 0) return null;
  const candidate = nums[0].value;
  if (candidate < 1 || candidate > 365) return null;
  return Math.round(candidate);
}

export function parsePaymentAmountSlot(raw: string): number | null {
  if (isUnclearOrNoise(raw)) return null;
  const phone = extractIndianPhone(raw);
  const nums = extractNumbersFromText(raw).filter(
    (n) => (!phone || String(n.value) !== phone) && n.value >= 1 && n.value <= 500000
  );
  if (nums.length === 0) return null;
  return Math.round(nums[0].value);
}
