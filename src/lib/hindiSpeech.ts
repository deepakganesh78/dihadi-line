import { Deal, DealLedgerSummary } from '../types/dihadi';
import { phoneForSpeech } from './numbers';

export const SPEECH_SCRIPTS = {
  homeGreeting: 'नमस्ते जी! आज का काम दर्ज करें, या पुराना हिसाब सुनें?',
  consentIntro:
    'नमस्ते जी! दिहाड़ी लाइन में आपका स्वागत है। शुरू करने से पहले तीन ज़रूरी बातें सुन लीजिए। पहली, आपका सारा रिकॉर्ड सिर्फ़ आपके फ़ोन में सुरक्षित रहता है। दूसरी, आपकी मर्ज़ी के बिना कुछ भी ठेकेदार, यूनियन या हेल्पलाइन के साथ शेयर नहीं होता। तीसरी, ठेकेदार की पुष्टि ज़रूरी नहीं है, आप बिना कॉल किए भी अपना हिसाब रख सकते हैं। आगे बढ़ने के लिए नीचे वाला बटन दबाइए।',
  unclearRetry: 'मुझे ठीक से सुनाई नहीं दिया... कृपया दोबारा बोलिए।',
  unclearSwitchToTap:
    'मुझे ठीक से सुनाई नहीं दिया। शायद आस-पास शोर ज़्यादा है। कोई बात नहीं, नीचे दिए गए बड़े बटन दबाकर चुन लीजिए।',
  homeSwitchToTap:
    'मुझे ठीक से सुनाई नहीं दिया। कोई बात नहीं, नीचे दिए गए बड़े बटन दबाकर चुन लीजिए।',
  shareConsentIntro:
    'शेयर करने से पहले ध्यान दें: इस समरी में ठेकेदार का नाम, फ़ोन नंबर, काम के दिन, मिले पैसे और बाकी हिसाब शामिल है। अगर आप सहमत हैं, तो नीचे टिक लगाइए और शेयर बटन दबाइए।',
  confirmBeforeSave: 'क्या यह सब सही है? सेव करने के लिए हाँ बोलिए, या नीचे बटन दबाइए।',
  editHint: 'ठीक है, जो जानकारी बदलनी हो, उसके सामने बदलें बटन दबाइए।',
} as const;

export const SLOT_HINDI_SPEECH = {
  employerName: 'ठेकेदार या मालिक का नाम क्या है?',
  workType: 'कौन सा काम तय हुआ है? जैसे चिनाई, प्लास्टर, या बेलदारी।',
  dailyWage: 'रोज़ की दिहाड़ी कितने रुपये तय हुई है?',
  expectedDays: 'यह काम कितने दिन चलेगा?',
  employerPhone:
    'ठेकेदार का दस अंकों का फ़ोन नंबर बोलिए। अगर अभी नहीं पता, तो नीचे से स्किप कर सकते हैं।',
} as const;

const WORK_TYPE_DEVANAGARI: Record<string, string> = {
  chinai: 'चिनाई',
  plaster: 'प्लास्टर',
  beldari: 'बेलदारी',
  'beldari / helper': 'बेलदारी',
  sariya: 'सरिया',
  'sariya / bar bending': 'सरिया',
  shuttering: 'शटरिंग',
  painting: 'पुताई',
  'painting / putai': 'पुताई',
  putai: 'पुताई',
  tiles: 'टाइल्स',
  'tiles / flooring': 'टाइल्स',
  khudai: 'खुदाई',
  'khudai / digging': 'खुदाई',
  'bijli / plumbing': 'बिजली या प्लंबिंग',
  badhai: 'बढ़ई',
  'badhai / carpentry': 'बढ़ई',
};

function workTypeForHindiSpeech(workType: string): string {
  return WORK_TYPE_DEVANAGARI[workType.trim().toLowerCase()] ?? workType;
}

export function buildDealReadbackHindi(params: {
  employerName: string;
  employerPhone: string | null;
  workType: string;
  dailyWage: number;
  expectedDays: number;
}): string {
  const phonePart = params.employerPhone
    ? `फ़ोन नंबर: ${phoneForSpeech(params.employerPhone)}।`
    : 'फ़ोन नंबर अभी दर्ज नहीं है।';
  const work = workTypeForHindiSpeech(params.workType);
  return `एक बार सुन लीजिए: ठेकेदार ${params.employerName}। ${phonePart} काम ${work} का है। दिहाड़ी ${params.dailyWage} रुपये रोज़, ${params.expectedDays} दिन के लिए। क्या यह सही है? सेव करने के लिए हाँ बोलिए, या नीचे बटन दबाइए।`;
}

export function buildEmployerIvrHindi(deal: Deal): string {
  const work = workTypeForHindiSpeech(deal.workType);
  return `नमस्ते ${deal.employerName}। यह दिहाड़ी लाइन की सिम्युलेटेड कॉल है। मज़दूर ने काम की शर्तें दर्ज की हैं: ${work} का काम, ${deal.dailyWage} रुपये रोज़, ${deal.expectedDays} दिन के लिए। क्या आप इन शर्तों से सहमत हैं? सहमति के लिए हाँ बोलिए, या एक दबाइए। असहमति के लिए नहीं बोलिए, या दो दबाइए।`;
}

export function buildHisaabHindi(summary: DealLedgerSummary): string {
  const { deal, daysWorked, totalEarned, totalPaid, balanceDue } = summary;
  const work = workTypeForHindiSpeech(deal.workType);
  const confirmNote =
    deal.confirmationStatus === 'employer_confirmed'
      ? 'काम की शर्तें ठेकेदार ने सिम्युलेटेड कॉल पर मानी हैं। काम के दिन और पैसे आपके द्वारा दर्ज हैं।'
      : 'यह अभी मज़दूर का निजी रिकॉर्ड है, ठेकेदार की पुष्टि बाकी है।';

  if (daysWorked === 0 && totalPaid === 0) {
    return `${deal.employerName} के यहाँ ${work} का काम, ${deal.dailyWage} रुपये रोज़, ${deal.expectedDays} दिन के लिए तय है। अभी कोई दिन या पैसा दर्ज नहीं हुआ है। ${confirmNote}`;
  }

  const balanceSentence =
    balanceDue >= 0
      ? `आपका बाकी हिसाब ${balanceDue} रुपये है।`
      : `आपको ${Math.abs(balanceDue)} रुपये एडवांस या ज़्यादा मिले हैं।`;

  return `${deal.employerName} के यहाँ ${work} का हिसाब सुन लीजिए: ${daysWorked} दिन काम हुआ, ${deal.dailyWage} रुपये रोज़ के हिसाब से कुल ${totalEarned} रुपये बने। ${totalPaid} रुपये मिल चुके हैं। ${balanceSentence} ${confirmNote}`;
}

/**
 * Fallback Hinglish -> Devanagari converter for short dynamic toast/status messages
 * so Swara/Madhur neural voices pronounce them warmly instead of English-spelling them.
 */
export function normalizeToWarmHindiSpeech(input: string): string {
  if (/[\u0900-\u097F]/.test(input)) return input;

  const replacements: Array<[RegExp, string]> = [
    [/\bNamaste\b/gi, 'नमस्ते'],
    [/\bMujhe theek se sunai nahin diya\b/gi, 'मुझे ठीक से सुनाई नहीं दिया'],
    [/\bDobara boliye\b/gi, 'दोबारा बोलिए'],
    [/\bka kaam save ho gaya\b/gi, 'का काम सेव हो गया'],
    [/\bStatus:\s*Employer confirmation pending\b/gi, 'अभी ठेकेदार की पुष्टि बाकी है'],
    [/\bmein 1 din darj ho gaya\b/gi, 'में एक दिन दर्ज हो गया'],
    [/\bpayment darj ho gayi\b/gi, 'पेमेंट दर्ज हो गई'],
    [/\bse\b/gi, 'से'],
    [/\bke yahan\b/gi, 'के यहाँ'],
    [/\brupaye\b/gi, 'रुपये'],
    [/\bdin\b/gi, 'दिन'],
    [/\bHaan\b/gi, 'हाँ'],
    [/\bNahin\b/gi, 'नहीं'],
    [/\bSimulated reminder set ho gaya hai\b/gi, 'सिम्युलेटेड रिमाइंडर सेट हो गया है'],
    [/\bDated summary copy ho gayi hai\b/gi, 'डेटेड समरी कॉपी हो गई है'],
    [/\bPehle koi kaam darj karein, phir din log hoga\b/gi, 'पहले कोई काम दर्ज करें, फिर दिन लॉग होगा'],
    [/\bPehle kaam ki shart darj karein, phir payment likhein\b/gi, 'पहले काम की शर्त दर्ज करें, फिर पेमेंट लिखें'],
    [/\bAbhi koi purana hisaab darj nahin hai\. Naya kaam bolein\b/gi, 'अभी कोई पुराना हिसाब दर्ज नहीं है। नया काम बोलिए'],
    [/\bPehle kaam darj karein\b/gi, 'पहले काम दर्ज करें'],
    [/\bShare karne ke liye pehle koi kaam darj karein\b/gi, 'शेयर करने के लिए पहले कोई काम दर्ज करें'],
    [/\bMock Voice mode chalu hai\b/gi, 'मॉक वॉइस मोड चालू है'],
    [/\bNeeche Demo panel mein bolein ya tap button dabayein\b/gi, 'नीचे डेमो पैनल में बोलिए, या टैप बटन दबाइए'],
    [/\bDemo panel ya neeche tap buttons use karein\b/gi, 'डेमो पैनल या नीचे टैप बटन इस्तेमाल करें'],
    [/\bDemo panel ya neeche tap button use karein\b/gi, 'डेमो पैनल या नीचे टैप बटन इस्तेमाल करें'],
  ];

  let out = input;
  for (const [pattern, replacement] of replacements) {
    out = out.replace(pattern, replacement);
  }
  return out;
}
