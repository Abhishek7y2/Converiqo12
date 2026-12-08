export type ProfanitySeverity = 'MILD' | 'MODERATE' | 'SEVERE';

export interface ProfanityRuleSet {
  mild: readonly string[];
  moderate: readonly string[];
  severe: readonly string[];
}

/**
 * Comprehensive Pan-India Multilingual Profanity & Abuse Dictionary
 * Covers Romanized + Native Scripts + Phonetic STT variants across:
 * Hindi, Hinglish, Punjabi (Gurmukhi), Haryanvi, Bhojpuri, Marathi, Gujarati,
 * Bengali, Tamil, Telugu, Kannada, and Malayalam.
 */
export const INDIAN_PROFANITY_DICTIONARY: ProfanityRuleSet = {
  mild: [
    // Hindi / Hinglish frustration & mild slang (de-escalate calmly, never block)
    'bakwas', 'bakwaas', 'ullu', 'pagal', 'paagal', 'bewakoof', 'bewkoof', 'bevakoof',
    'gadha', 'gadhe', 'nikamma', 'nalayak', 'badtameez', 'behuda', 'wahiyat',
    'ghatiya', 'bekar', 'bekaar', 'dimag kharab', 'bheja fry', 'faltu', 'chatu', 'chamcha',
    'dhakkan', 'chuza', 'pappu', 'fuddu', 'phuddu', 'chomu', 'nalla', 'tuchha',
    // Devanagari mild
    'बकवास', 'उल्लू', 'पागल', 'बेवकूफ', 'गधा', 'निकम्मा', 'नालायक', 'बदतमीज़', 'बेहूदा', 'घटिया', 'फालतू', 'चमचा', 'नल्ला',
    // Regional mild
    'murkh', 'murkha', 'buddhu', 'darpok', 'boka', 'chagol', 'loosu', 'loosupaiyan', 'mokkai', 'pichai', 'thotha',
  ],
  moderate: [
    // Hindi / Hinglish / Bhojpuri / Haryanvi insults (Polite Warning + Redirect)
    'kamina', 'kamine', 'kaminey', 'kamini', 'harami', 'haraami', 'haramzadi',
    'kutta', 'kutte', 'kutti', 'kutiya', 'kuttiya', 'saala', 'sala', 'saale', 'sale', 'saali', 'sali',
    'suar', 'suwar', 'kanjar', 'tatti', 'jhantu', 'jhaantu', 'chirkut', 'chapri', 'chhapri',
    'chinal', 'chinaal', 'randwa', 'hijra', 'chakka', 'bhadwa', 'bhadwe', 'bhadwi', 'dallal', 'dalla',
    'tharki', 'hawasi', 'besharam', 'beghairat', 'kaminaa', 'aukat', 'aukaat', 'bawasir',
    'launda', 'launde', 'chamiya', 'pataka', 'nautanki', 'lafanga', 'goonda', 'mawali', 'tapori',
    // Punjabi / Haryanvi (Romanized + Gurmukhi)
    'khoteya', 'khote', 'pendu', 'saleya', 'kanjra', 'kanjri', 'phuddi', 'gashti', 'luchha', 'luchhe',
    'ਕੁੱਤਾ', 'ਕਮੀਨਾ', 'ਹਰਾਮੀ', 'ਸਾਲਾ', 'ਕੰਜਰ', 'ਭੜਵਾ',
    // Marathi / Gujarati (Romanized + Native)
    'bhikari', 'bhikarchot', 'lavda', 'lavde', 'zavadya', 'aai ghalya', 'aai zavadya', 'yedzava', 'chinalya',
    'gando', 'gandiya', 'bhadvo', 'chodu', 'bhosadpappu', 'dobu', 'gadhedo', 'kutro',
    'ભડવો', 'ગાંડો', 'કૂતરો', 'હરામી', 'લવડે', 'ઝાવાડ્યા', 'ભિકારચોટ',
    // Bengali (Romanized + Bengali script)
    'haramjada', 'haramjadi', 'bokachoda', 'khankir', 'khanki', 'magi', 'shala', 'shalar', 'shuorer bachcha', 'baal',
    'হারামজাদা', 'বোকচোদা', 'খানকি', 'মাগী', 'শালা', 'শুয়োরের বাচ্চা',
    // Tamil (Romanized + Tamil script)
    'naaye', 'panni', 'thevdiya', 'thevidiya', 'koothi', 'punda', 'pundai', 'oombu', 'baadu', 'sunni', 'poolu', 'mairu',
    'நாயே', 'பன்னி', 'தேவடியா', 'கூதி', 'புண்டை', 'ஊம்பு', 'பாடு', 'சுன்னி',
    // Telugu (Romanized + Telugu script)
    'lanjakodaka', 'lanja', 'donga', 'puka', 'modda', 'sulli', 'gudda', 'erripuka', 'pichipuka',
    'లంజకొడకా', 'లంజ', 'పూక', 'మొడ్డ', 'గుద్ద', 'ఎర్రిపూక',
    // Kannada (Romanized + Kannada script)
    'bolimaga', 'soole', 'soolemaga', 'tikka', 'tunne', 'keya', 'bewarsi', 'nakkan',
    'ಬೋಳಿಮಗ', 'ಸೂಳೆ', 'ಸೂಳೆಮಗ', 'ತಿಕ್ಕ', 'ತುಣ್ಣೆ',
    // Malayalam (Romanized + Malayalam script)
    'poli', 'myre', 'myru', 'poori', 'poorimone', 'thendi', 'kundan', 'kunna', 'thayoli',
    'മൈരേ', 'പൂറി', 'തായോളി', 'തെണ്ടി', 'കുണ്ണ',
    // Devanagari moderate
    'कमीना', 'कमीने', 'हरामी', 'कुत्ता', 'कुत्ते', 'कुतिया', 'साला', 'साले', 'साली', 'सुअर',
    'भड़वा', 'ठरकी', 'बेशर्म', 'छपरी', 'झांटू', 'टट्टी', 'लफंगा', 'दल्ला',
  ],
  severe: [
    // Hindi / Hinglish severe slurs & abbreviations
    'madarchod', 'madarchodh', 'maadarchod', 'maderchod', 'madarchot', 'mc',
    'bhenchod', 'behenchod', 'behanchod', 'bhanchod', 'bhenchot', 'bahenchod', 'penchod', 'bhencho', 'behencho', 'bc',
    'bhosdike', 'bhosdi', 'bhosda', 'bhosad', 'bsdk', 'bhosadiwale', 'bhosdiwale',
    'chutiya', 'chutiye', 'chutiyapa', 'chut', 'choot', 'chootiya', 'chutmarike',
    'gandu', 'gaandu', 'gand', 'gaand', 'gandmara', 'gandfat', 'gandfattu', 'gandmari',
    'haramkhor', 'haraamkhor', 'haramzade', 'haramzada',
    'randi', 'raand', 'randikhana', 'raandi', 'randibaaz', 'randibaz',
    'loda', 'lauda', 'lund', 'laude', 'lodu', 'lawde', 'lawda', 'lode', 'lavda', 'lavde',
    'chodu', 'chod', 'chodna', 'chudai', 'chudwa', 'chudwane', 'chudega', 'chudegi',
    'bkl', 'mkc', 'bkm', 'bhadkhau', 'tatte', 'tatto',
    'ma ki chut', 'maa ki chut', 'teri maa ki', 'teri behen ki', 'teri bahan ki',
    'behen ke lode', 'behen ke laude', 'maa ke lode', 'baap ko mat sikha', 'muth', 'muthal', 'muthbaz',
    // Regional severe
    'maaki', 'chutiyapanti', 'behen ke takke', 'maa chuda', 'behen chuda', 'gand mara',
    'khankir chele', 'thevdiya paiya', 'lanja kodaka', 'poori mone', 'soole maga',
    // Devanagari & Regional severe scripts
    'मादरचोद', 'बहनचोद', 'भोसड़ीके', 'भोसड़ी', 'चूतिया', 'चूत', 'गांडू', 'गांड',
    'हरामखोर', 'हरामजादा', 'रंडी', 'लौड़ा', 'लंड', 'लौड़े', 'चोदू', 'चोद', 'चुदाई', 'माँ की चूत', 'तेरी माँ की',
    'ਮਾਦਰਚੋਦ', 'ਭੈਣਚੋਦ', 'ਚੂਤੀਆ', 'ਗਾਂਡੂ', 'ਲੰਡ',
    'માદરચોદ', 'ભેણચોદ', 'ચૂતિયા', 'ગાંડુ',
    'মাদারচোদ', 'বোনচোদ', 'চুতিয়া', 'গান্ডু',
  ],
};
