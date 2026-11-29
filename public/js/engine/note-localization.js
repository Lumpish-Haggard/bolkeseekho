// Localization for Spoken Feynman Check "Notes to revise" bullets during narration.
// Keeps the card's English exam-ready bullets intact while narrating the exact same
// revision points in the user's selected narration language.

const REVISE_PREFIX = {
  en: 'Revise: ',
  hinglish: 'Revise karo: ',
  hi: 'दोहराएँ: ',
  ta: 'மீண்டும் படிக்கவும்: ',
  bn: 'ঝালিয়ে নাও: ',
};

const KEY_TERM_PREFIX = {
  en: 'Key term: ',
  hinglish: 'Key term: ',
  hi: 'मुख्य शब्द: ',
  ta: 'முக்கிய சொல்: ',
  bn: 'মূল শব্দ: ',
};

/**
 * Exact translations for every built-in section's `concept.note` and `examTip`.
 * Keys are the canonical English strings from `content.js`.
 */
const REVISION_NOTE_TRANSLATIONS = new Map([
  // --- Thermodynamics: Section 1 ---
  [
    'First Law: energy can neither be created nor destroyed; it only changes form (conservation of energy).',
    {
      hinglish: 'First Law: energy na banai ja sakti hai na khatam ki ja sakti hai; yeh sirf apna form badalti hai (conservation of energy).',
      hi: 'पहला नियम: ऊर्जा न बनाई जा सकती है और न नष्ट की जा सकती है; यह केवल अपना रूप बदलती है (ऊर्जा संरक्षण)।',
      ta: 'முதல் விதி: ஆற்றலை உருவாக்கவோ அழிக்கவோ முடியாது; அது தன் வடிவத்தை மட்டுமே மாற்றும் (ஆற்றல் அழிவின்மை).',
      bn: 'প্রথম সূত্র: শক্তি তৈরিও করা যায় না, ধ্বংসও করা যায় না; এটি শুধু নিজের রূপ বদলায় (শক্তির সংরক্ষণ)।',
    },
  ],
  [
    'System = the part of the universe under study; surroundings = everything outside it.',
    {
      hinglish: 'System matlab universe ka woh hissa jise hum study kar rahe hain; surroundings matlab uske bahar sab kuch.',
      hi: 'सिस्टम यानी ब्रह्मांड का वह हिस्सा जिसका हम अध्ययन कर रहे हैं; परिवेश यानी उसके बाहर सब कुछ।',
      ta: 'சிஸ்டம் என்பது நாம் படிக்கும் பிரபஞ்சத்தின் பகுதி; சரவுண்டிங்ஸ் என்பது அதற்கு வெளியே உள்ள அனைத்தும்.',
      bn: 'সিস্টেম হলো মহাবিশ্বের যে অংশ আমরা পড়ছি; সারাউন্ডিংস হলো তার বাইরের সবকিছু।',
    },
  ],
  [
    'Closed system: exchanges energy but not matter. Isolated system: exchanges neither, so its total energy stays constant.',
    {
      hinglish: 'Closed system energy exchange karta hai par matter nahi. Isolated system kuch bhi exchange nahi karta, isliye uski total energy constant rehti hai.',
      hi: 'बंद निकाय ऊर्जा का लेन-देन करता है पर पदार्थ का नहीं। विलगित निकाय किसी का भी लेन-देन नहीं करता, इसलिए उसकी कुल ऊर्जा स्थिर रहती है।',
      ta: 'மூடிய அமைப்பு ஆற்றலைப் பரிமாறும் ஆனால் பொருளைப் பரிமாறாது. தனித்த அமைப்பு எதையும் பரிமாறாது, அதனால் அதன் மொத்த ஆற்றல் மாறாது.',
      bn: 'বদ্ধ সিস্টেম শক্তি আদান-প্রদান করে কিন্তু পদার্থ নয়। বিচ্ছিন্ন সিস্টেম কিছুই আদান-প্রদান করে না, তাই এর মোট শক্তি স্থির থাকে।',
    },
  ],
  [
    'Exam tip: state the First Law as conservation of energy, and define closed and isolated systems with one example each.',
    {
      hinglish: 'Exam tip: First Law ko conservation of energy ke roop mein likho, aur closed aur isolated system ko ek-ek example ke saath define karo.',
      hi: 'परीक्षा टिप: पहले नियम को ऊर्जा संरक्षण के रूप में लिखें, और बंद तथा विलगित निकाय को एक-एक उदाहरण के साथ समझाएँ।',
      ta: 'தேர்வு குறிப்பு: முதல் விதியை ஆற்றல் அழிவின்மை என எழுதி, மூடிய மற்றும் தனித்த அமைப்புகளுக்கு தலா ஒரு உதாரணம் கொடுங்கள்.',
      bn: 'পরীক্ষার টিপস: প্রথম সূত্রকে শক্তির সংরক্ষণ হিসেবে লেখো, আর বদ্ধ ও বিচ্ছিন্ন সিস্টেমের একটি করে উদাহরণ দাও।',
    },
  ],

  // --- Thermodynamics: Section 2 ---
  [
    'Internal energy (U) is the energy stored in the motion and arrangement of a system’s particles.',
    {
      hinglish: 'Internal energy (U) woh energy hai jo system ke particles ki motion aur arrangement mein store hoti hai.',
      hi: 'आंतरिक ऊर्जा (U) वह ऊर्जा है जो किसी निकाय के कणों की गति और व्यवस्था में संचित रहती है।',
      ta: 'அக ஆற்றல் (U) என்பது ஒரு அமைப்பின் துகள்களின் இயக்கம் மற்றும் அமைப்பில் சேமிக்கப்பட்டுள்ள ஆற்றல் ஆகும்.',
      bn: 'অভ্যন্তরীণ শক্তি (U) হলো কোনো সিস্টেমের কণাগুলোর গতি ও বিন্যাসে সঞ্চিত শক্তি।',
    },
  ],
  [
    'First Law: ΔU = Q − W (Q > 0 when heat is added; W > 0 when the system does work).',
    {
      hinglish: 'First Law: delta U barabar Q minus W; jab heat add hoti hai to Q positive, jab system work karta hai to W positive hota hai.',
      hi: 'पहला नियम: डेल्टा U बराबर Q घटाव W; जब ऊष्मा दी जाती है तो Q धनात्मक होता है, और जब निकाय कार्य करता है तो W धनात्मक होता है।',
      ta: 'முதல் விதி: டெல்டா U சமம் Q கழித்தல் W; வெப்பம் சேர்க்கப்படும்போது Q நேர்மறை, அமைப்பு வேலை செய்யும்போது W நேர்மறை.',
      bn: 'প্রথম সূত্র: ডেল্টা U সমান Q বিয়োগ W; তাপ দিলে Q ধনাত্মক হয়, এবং সিস্টেম কাজ করলে W ধনাত্মক হয়।',
    },
  ],
  [
    'Example: 100 J of heat in and 40 J of work done by the gas gives ΔU = +60 J.',
    {
      hinglish: 'Example: 100 joule heat andar aaye aur gas 40 joule work kare, to delta U plus 60 joule hoga.',
      hi: 'उदाहरण: 100 जूल ऊष्मा अंदर आने और गैस द्वारा 40 जूल कार्य करने पर डेल्टा U प्लस 60 जूल होता है।',
      ta: 'உதாரணம்: 100 ஜூல் வெப்பம் உள்ளே சென்று வாயு 40 ஜூல் வேலை செய்தால், டெல்டா U பிளஸ் 60 ஜூல் ஆகும்.',
      bn: 'উদাহরণ: 100 জুল তাপ ভেতরে এলে এবং গ্যাস 40 জুল কাজ করলে ডেল্টা U প্লাস 60 জুল হয়।',
    },
  ],
  [
    'Exam tip: always write the sign convention next to ΔU = Q − W.',
    {
      hinglish: 'Exam tip: delta U barabar Q minus W ke saath sign convention hamesha likho.',
      hi: 'परीक्षा टिप: डेल्टा U बराबर Q घटाव W के साथ चिह्न नियम हमेशा लिखें।',
      ta: 'தேர்வு குறிப்பு: டெல்டா U சமம் Q கழித்தல் W அருகில் குறி மரபை எப்போதும் எழுதுங்கள்.',
      bn: 'পরীক্ষার টিপস: ডেল্টা U সমান Q বিয়োগ W-এর পাশে চিহ্নের নিয়ম সবসময় লেখো।',
    },
  ],

  // --- Thermodynamics: Section 3 ---
  [
    'Adiabatic process: no heat exchange (Q = 0), so ΔU = −W; expansion cools a gas and compression warms it.',
    {
      hinglish: 'Adiabatic process mein heat exchange nahi hota (Q barabar 0), isliye delta U barabar minus W; expansion gas ko thanda aur compression garam karta hai.',
      hi: 'रुद्धोष्म प्रक्रम में ऊष्मा का लेन-देन नहीं होता (Q बराबर 0), इसलिए डेल्टा U बराबर ऋण W; प्रसार गैस को ठंडा और संपीड़न गरम करता है।',
      ta: 'அடியாபடிக் செயல்முறையில் வெப்பப் பரிமாற்றம் இல்லை (Q பூஜ்ஜியம்), அதனால் டெல்டா U சமம் மைனஸ் W; விரிவாக்கம் வாயுவைக் குளிர்விக்கும், அழுத்தம் சூடாக்கும்.',
      bn: 'রুদ্ধতাপ প্রক্রিয়ায় তাপের আদান-প্রদান হয় না (Q শূন্য), তাই ডেল্টা U সমান মাইনাস W; প্রসারণে গ্যাস ঠান্ডা হয় ও সংকোচনে গরম হয়।',
    },
  ],
  [
    'Isothermal process (ideal gas): temperature is constant, so ΔU = 0 and Q = W.',
    {
      hinglish: 'Isothermal process mein ideal gas ka temperature constant rehta hai, isliye delta U barabar 0 aur Q barabar W hota hai.',
      hi: 'समतापी प्रक्रम में आदर्श गैस का तापमान स्थिर रहता है, इसलिए डेल्टा U बराबर 0 और Q बराबर W होता है।',
      ta: 'சமவெப்ப செயல்முறையில் (நல்லியல்பு வாயு) வெப்பநிலை மாறாது, அதனால் டெல்டா U பூஜ்ஜியம் மற்றும் Q சமம் W.',
      bn: 'সমোষ্ণ প্রক্রিয়ায় (আদর্শ গ্যাস) তাপমাত্রা স্থির থাকে, তাই ডেল্টা U শূন্য এবং Q সমান W হয়।',
    },
  ],
  [
    'Example: a bicycle pump warms on fast compression; air escaping a punctured tyre feels cold.',
    {
      hinglish: 'Example: tezi se dabane par cycle pump garam hota hai; puncture tyre se nikalti hawa thandi lagti hai.',
      hi: 'उदाहरण: तेज़ी से दबाने पर साइकिल का पंप गरम हो जाता है; पंक्चर टायर से निकलती हवा ठंडी लगती है।',
      ta: 'உதாரணம்: வேகமாக அழுத்தும்போது சைக்கிள் பம்ப் சூடாகும்; பஞ்சரான டயரிலிருந்து வெளியேறும் காற்று குளிர்ச்சியாக இருக்கும்.',
      bn: 'উদাহরণ: দ্রুত চাপ দিলে সাইকেলের পাম্প গরম হয়; পাংচার হওয়া টায়ার থেকে বেরোনো হাওয়া ঠান্ডা লাগে।',
    },
  ],
  [
    'Exam tip: the First Law says energy is conserved but cannot predict direction; that needs the Second Law (entropy).',
    {
      hinglish: 'Exam tip: First Law batata hai energy conserved hai par direction nahi bata sakta; uske liye Second Law (entropy) chahiye.',
      hi: 'परीक्षा टिप: पहला नियम बताता है कि ऊर्जा संरक्षित है पर दिशा नहीं बता सकता; इसके लिए दूसरा नियम (एन्ट्रॉपी) ज़रूरी है।',
      ta: 'தேர்வு குறிப்பு: முதல் விதி ஆற்றல் அழியாது என்கிறது ஆனால் திசையைக் கணிக்க முடியாது; அதற்கு இரண்டாம் விதி (என்ட்ரோபி) தேவை.',
      bn: 'পরীক্ষার টিপস: প্রথম সূত্র বলে শক্তি সংরক্ষিত থাকে কিন্তু দিক বলতে পারে না; তার জন্য দ্বিতীয় সূত্র (এনট্রপি) দরকার।',
    },
  ],

  // --- Recursion: Section 1 ---
  [
    'Recursion: a function solves a problem by calling itself on a smaller version of the same problem.',
    {
      hinglish: 'Recursion: ek function usi problem ke chhote hisse par khud ko call karke solve karta hai.',
      hi: 'रिकर्शन: एक फ़ंक्शन उसी समस्या के छोटे रूप पर स्वयं को कॉल करके हल निकालता है।',
      ta: 'ரிகர்ஷன்: ஒரு ஃபங்ஷன் அதே பிரச்சினையின் சிறிய வடிவத்தில் தன்னைத்தானே அழைத்து தீர்க்கிறது.',
      bn: 'রিকারশন: একটি ফাংশন একই সমস্যার ছোট সংস্করণে নিজেকে কল করে সমাধান করে।',
    },
  ],
  [
    'Base case: the smallest input is answered directly (e.g. factorial(0) = 1); it stops the recursion.',
    {
      hinglish: 'Base case: sabse chhote input ka seedha jawab milta hai, jaise factorial(0) barabar 1; yeh recursion ko rokta hai.',
      hi: 'बेस केस: सबसे छोटे इनपुट का सीधा उत्तर मिलता है, जैसे factorial(0) बराबर 1; यह रिकर्शन को रोकता है।',
      ta: 'பேஸ் கேஸ்: மிகச் சிறிய உள்ளீட்டிற்கு நேரடியாக விடை தரப்படும் (உதாரணம்: factorial(0) = 1); இது ரிகர்ஷனை நிறுத்தும்.',
      bn: 'বেস কেস: সবচেয়ে ছোট ইনপুটের সরাসরি উত্তর দেওয়া হয় (যেমন factorial(0) = 1); এটি রিকারশন থামায়।',
    },
  ],
  [
    'Recursive case: reduce the problem (e.g. n × factorial(n − 1)) so each call moves closer to the base case.',
    {
      hinglish: 'Recursive case: problem ko chhota karo, jaise n guna factorial(n minus 1), taaki har call base case ke kareeb aaye.',
      hi: 'रिकर्सिव केस: समस्या को छोटा करें, जैसे n गुणा factorial(n ऋण 1), ताकि हर कॉल बेस केस के पास पहुँचे।',
      ta: 'ரிகர்சிவ் கேஸ்: பிரச்சினையைச் சிறிதாக்குங்கள் (உதாரணம்: n × factorial(n − 1)), இதனால் ஒவ்வொரு அழைப்பும் பேஸ் கேஸை நெருங்கும்.',
      bn: 'রিকারসিভ কেস: সমস্যাকে ছোট করো (যেমন n × factorial(n − 1)), যাতে প্রতিটি কল বেস কেসের কাছে পৌঁছায়।',
    },
  ],
  [
    'Exam tip: write the base case first, then the recursive case: fact(0) = 1; fact(n) = n × fact(n − 1).',
    {
      hinglish: 'Exam tip: pehle base case likho, phir recursive case: fact(0) barabar 1; fact(n) barabar n guna fact(n minus 1).',
      hi: 'परीक्षा टिप: पहले बेस केस लिखें, फिर रिकर्सिव केस: fact(0) बराबर 1; fact(n) बराबर n गुणा fact(n ऋण 1)।',
      ta: 'தேர்வு குறிப்பு: முதலில் பேஸ் கேஸை எழுதுங்கள், பிறகு ரிகர்சிவ் கேஸ்: fact(0) = 1; fact(n) = n × fact(n − 1).',
      bn: 'পরীক্ষার টিপস: আগে বেস কেস লেখো, তারপর রিকারসিভ কেস: fact(0) = 1; fact(n) = n × fact(n − 1)।',
    },
  ],

  // --- Recursion: Section 2 ---
  [
    'Each recursive call is paused and pushed onto the call stack until the call above it returns.',
    {
      hinglish: 'Har recursive call ruk kar call stack par push ho jaati hai jab tak uske upar wali call return na kare.',
      hi: 'प्रत्येक रिकर्सिव कॉल रुककर कॉल स्टैक पर रखी जाती है जब तक उसके ऊपर वाली कॉल वापस न लौटे।',
      ta: 'ஒவ்வொரு ரிகர்சிவ் அழைப்பும் நிறுத்தப்பட்டு, அதற்கு மேலே உள்ள அழைப்பு திரும்பும் வரை கால் ஸ்டாக்கில் வைக்கப்படும்.',
      bn: 'প্রতিটি রিকারসিভ কল থেমে কল স্ট্যাকে জমা হয় যতক্ষণ না তার উপরের কলটি রিটার্ন করে।',
    },
  ],
  [
    'Calls finish in reverse order, last in, first out (LIFO), once the base case returns.',
    {
      hinglish: 'Base case return hone ke baad calls ulte order mein poori hoti hain, last in, first out (LIFO).',
      hi: 'बेस केस लौटने के बाद कॉल्स उल्टे क्रम में पूरी होती हैं, लास्ट इन, फ़र्स्ट आउट (LIFO)।',
      ta: 'பேஸ் கேஸ் திரும்பியதும் அழைப்புகள் தலைகீழ் வரிசையில் முடியும், லாஸ்ட் இன் ஃபர்ஸ்ட் அவுட் (LIFO).',
      bn: 'বেস কেস রিটার্ন করার পর কলগুলো উল্টো ক্রমে শেষ হয়, লাস্ট ইন, ফার্স্ট আউট (LIFO)।',
    },
  ],
  [
    'A missing or unreachable base case makes calls pile up until a stack overflow error.',
    {
      hinglish: 'Agar base case missing ho ya pahunch na sake, to calls jama hoti rehti hain aur stack overflow error aa jaata hai.',
      hi: 'यदि बेस केस न हो या उस तक पहुँचा न जा सके, तो कॉल्स जमा होती रहती हैं और स्टैक ओवरफ़्लो त्रुटि आती है।',
      ta: 'பேஸ் கேஸ் இல்லாமலோ அடைய முடியாமலோ இருந்தால், அழைப்புகள் குவிந்து ஸ்டாக் ஓவர்ஃப்ளோ பிழை ஏற்படும்.',
      bn: 'বেস কেস না থাকলে বা পৌঁছানো না গেলে কল জমতে জমতে স্ট্যাক ওভারফ্লো ত্রুটি হয়।',
    },
  ],
  [
    'Exam tip: trace factorial(3) as a stack diagram: push 3, 2, 1, 0, then pop with returns 1, 1, 2, 6.',
    {
      hinglish: 'Exam tip: factorial(3) ko stack diagram se trace karo: 3, 2, 1, 0 push karo, phir 1, 1, 2, 6 return ke saath pop karo.',
      hi: 'परीक्षा टिप: factorial(3) को स्टैक आरेख से ट्रेस करें: 3, 2, 1, 0 पुश करें, फिर 1, 1, 2, 6 रिटर्न के साथ पॉप करें।',
      ta: 'தேர்வு குறிப்பு: factorial(3)-ஐ ஸ்டாக் படமாகக் காட்டுங்கள்: 3, 2, 1, 0 புஷ் செய்து, 1, 1, 2, 6 என பாப் செய்யுங்கள்.',
      bn: 'পরীক্ষার টিপস: factorial(3)-কে স্ট্যাক ডায়াগ্রাম দিয়ে ট্রেস করো: 3, 2, 1, 0 পুশ করে 1, 1, 2, 6 রিটার্নসহ পপ করো।',
    },
  ],

  // --- Recursion: Section 3 ---
  [
    'Recursion fits problems made of smaller copies of themselves: trees, nested folders, divide-and-conquer sorting.',
    {
      hinglish: 'Recursion un problems mein fit hota hai jo khud ke chhote hisson se bane hon: trees, nested folders, divide-and-conquer sorting.',
      hi: 'रिकर्शन उन समस्याओं में उपयुक्त है जो अपने ही छोटे रूपों से बनी हों: ट्री, नेस्टेड फ़ोल्डर, डिवाइड-एंड-कॉन्कर सॉर्टिंग।',
      ta: 'மரங்கள், உள்ளமைக்கப்பட்ட கோப்புறைகள், டிவைட்-அண்ட்-கான்கர் வரிசையாக்கம் போன்ற தன்னைப் போன்ற சிறிய பகுதிகளைக் கொண்ட பிரச்சினைகளுக்கு ரிகர்ஷன் பொருந்தும்.',
      bn: 'ট্রি, নেস্টেড ফোল্ডার, ডিভাইড-অ্যান্ড-কনকার সর্টিংয়ের মতো নিজের ছোট অংশে গঠিত সমস্যায় রিকারশন ভালো কাজ করে।',
    },
  ],
  [
    'Cost: each call uses stack memory, and naive recursive Fibonacci repeats work, taking exponential time.',
    {
      hinglish: 'Cost: har call stack memory leti hai, aur seedha recursive Fibonacci ek hi kaam baar-baar karke exponential time leta hai.',
      hi: 'लागत: हर कॉल स्टैक मेमोरी लेती है, और साधारण रिकर्सिव फ़िबोनाची बार-बार वही काम करके एक्सपोनेंशियल समय लेता है।',
      ta: 'செலவு: ஒவ்வொரு அழைப்பும் ஸ்டாக் நினைவகத்தை எடுக்கும், எளிய ரிகர்சிவ் ஃபிபோனாச்சி ஒரே வேலையை மீண்டும் செய்து அதிக நேரம் எடுக்கும்.',
      bn: 'খরচ: প্রতিটি কল স্ট্যাক মেমোরি নেয়, আর সাধারণ রিকারসিভ ফিবোনাচি বারবার একই কাজ করে এক্সপোনেনশিয়াল সময় নেয়।',
    },
  ],
  [
    'Memoization: store each computed answer and reuse it; Fibonacci drops to linear time.',
    {
      hinglish: 'Memoization: har nikala hua jawab store karo aur dobara use karo; Fibonacci linear time mein aa jaata hai.',
      hi: 'मेमोइज़ेशन: हर गणना किया उत्तर सहेजें और दोबारा उपयोग करें; फ़िबोनाची लीनियर समय में आ जाता है।',
      ta: 'மெமோய்சேஷன்: கணக்கிட்ட விடையைச் சேமித்து மீண்டும் பயன்படுத்துங்கள்; ஃபிபோனாச்சி லீனியர் நேரத்திற்குக் குறையும்.',
      bn: 'মেমোয়াইজেশন: প্রতিটি হিসাব করা উত্তর সংরক্ষণ করে আবার ব্যবহার করো; ফিবোনাচি লিনিয়ার সময়ে নেমে আসে।',
    },
  ],
  [
    'Exam tip: any recursion can be rewritten as a loop; mention the time and space trade-off.',
    {
      hinglish: 'Exam tip: kisi bhi recursion ko loop ke roop mein likha ja sakta hai; time aur space trade-off zaroor likho.',
      hi: 'परीक्षा टिप: किसी भी रिकर्शन को लूप के रूप में लिखा जा सकता है; समय और स्थान के ट्रेड-ऑफ़ का उल्लेख करें।',
      ta: 'தேர்வு குறிப்பு: எந்த ரிகர்ஷனையும் லூப்பாக மாற்றலாம்; நேரம் மற்றும் இடத்தின் சமரசத்தைக் குறிப்பிடுங்கள்.',
      bn: 'পরীক্ষার টিপস: যেকোনো রিকারশনকে লুপ হিসেবে লেখা যায়; সময় ও জায়গার ট্রেড-অফ উল্লেখ করো।',
    },
  ],

  // --- Economics: Section 1 ---
  [
    'Law of demand: price ↑ → quantity demanded ↓ (and vice versa), ceteris paribus.',
    {
      hinglish: 'Law of demand: price badhe to quantity demanded ghatti hai, aur price ghate to badhti hai, ceteris paribus.',
      hi: 'माँग का नियम: कीमत बढ़ने पर माँग की मात्रा घटती है और कीमत घटने पर बढ़ती है, अन्य बातें समान रहने पर।',
      ta: 'தேவை விதி: விலை உயர்ந்தால் தேவையின் அளவு குறையும், விலை குறைந்தால் உயரும், மற்றவை மாறாதிருக்கும்போது.',
      bn: 'চাহিদার সূত্র: দাম বাড়লে চাহিদার পরিমাণ কমে এবং দাম কমলে বাড়ে, অন্যান্য বিষয় অপরিবর্তিত থাকলে।',
    },
  ],
  [
    'The demand curve slopes downward from left to right.',
    {
      hinglish: 'Demand curve left se right neeche ki taraf slope karta hai.',
      hi: 'माँग वक्र बाएँ से दाएँ नीचे की ओर झुकता है।',
      ta: 'தேவை வளைவு இடமிருந்து வலமாகக் கீழ்நோக்கிச் சாய்கிறது.',
      bn: 'চাহিদা রেখা বাম থেকে ডানে নিচের দিকে ঢালু হয়।',
    },
  ],
  [
    'A price change moves along the curve; income, tastes or related prices shift the whole curve.',
    {
      hinglish: 'Price badalne par movement curve ke saath hoti hai; income, pasand ya related prices poora curve shift kar dete hain.',
      hi: 'कीमत बदलने पर वक्र के साथ गति होती है; आय, रुचि या संबंधित वस्तुओं की कीमतें पूरा वक्र खिसका देती हैं।',
      ta: 'விலை மாற்றம் வளைவின் வழியே நகர்த்தும்; வருமானம், விருப்பம் அல்லது தொடர்புடைய விலைகள் முழு வளைவையும் நகர்த்தும்.',
      bn: 'দাম বদলালে রেখার ওপর দিয়ে নড়াচড়া হয়; আয়, রুচি বা সম্পর্কিত পণ্যের দাম পুরো রেখাকে সরিয়ে দেয়।',
    },
  ],
  [
    'Exam tip: always write “ceteris paribus” (other things remaining the same) with the law of demand.',
    {
      hinglish: 'Exam tip: law of demand ke saath “ceteris paribus” yani baaki cheezein same rehne par hamesha likho.',
      hi: 'परीक्षा टिप: माँग के नियम के साथ “सेटेरिस पैरिबस” यानी अन्य बातें समान रहने पर हमेशा लिखें।',
      ta: 'தேர்வு குறிப்பு: தேவை விதியுடன் “செட்டரிஸ் பாரிபஸ்” (மற்றவை மாறாதிருக்க) என்பதை எப்போதும் எழுதுங்கள்.',
      bn: 'পরীক্ষার টিপস: চাহিদার সূত্রের সাথে “সেটেরিস প্যারিবাস” (অন্যান্য বিষয় অপরিবর্তিত) সবসময় লেখো।',
    },
  ],

  // --- Economics: Section 2 ---
  [
    'Law of supply: price ↑ → quantity supplied ↑, because selling becomes more profitable.',
    {
      hinglish: 'Law of supply: price badhe to quantity supplied badhti hai, kyunki bechna zyada profitable ho jaata hai.',
      hi: 'आपूर्ति का नियम: कीमत बढ़ने पर आपूर्ति की मात्रा बढ़ती है, क्योंकि बेचना अधिक लाभदायक हो जाता है।',
      ta: 'அளிப்பு விதி: விலை உயர்ந்தால் அளிப்பின் அளவும் உயரும், ஏனெனில் விற்பனை அதிக லாபகரமாகிறது.',
      bn: 'জোগানের সূত্র: দাম বাড়লে জোগানের পরিমাণ বাড়ে, কারণ বিক্রি করা বেশি লাভজনক হয়।',
    },
  ],
  [
    'The supply curve slopes upward from left to right.',
    {
      hinglish: 'Supply curve left se right upar ki taraf slope karta hai.',
      hi: 'आपूर्ति वक्र बाएँ से दाएँ ऊपर की ओर जाता है।',
      ta: 'அளிப்பு வளைவு இடமிருந்து வலமாக மேல்நோக்கிச் சாய்கிறது.',
      bn: 'জোগান রেখা বাম থেকে ডানে ওপরের দিকে ওঠে।',
    },
  ],
  [
    'Costs, technology and weather shift the supply curve (bad monsoon → left; cheaper inputs → right).',
    {
      hinglish: 'Cost, technology aur mausam supply curve ko shift karte hain: kharab monsoon left, saste inputs right.',
      hi: 'लागत, तकनीक और मौसम आपूर्ति वक्र को खिसकाते हैं: ख़राब मानसून से बाएँ, सस्ते साधनों से दाएँ।',
      ta: 'செலவு, தொழில்நுட்பம் மற்றும் வானிலை அளிப்பு வளைவை நகர்த்தும்: மோசமான பருவமழை இடப்பக்கம், மலிவான உள்ளீடுகள் வலப்பக்கம்.',
      bn: 'খরচ, প্রযুক্তি ও আবহাওয়া জোগান রেখা সরায়: খারাপ বর্ষায় বামে, সস্তা উপকরণে ডানে।',
    },
  ],
  [
    'Exam tip: separate a “change in quantity supplied” (movement) from a “change in supply” (shift).',
    {
      hinglish: 'Exam tip: “change in quantity supplied” (movement) aur “change in supply” (shift) ko alag-alag likho.',
      hi: 'परीक्षा टिप: “आपूर्ति की मात्रा में परिवर्तन” (गति) और “आपूर्ति में परिवर्तन” (खिसकाव) को अलग लिखें।',
      ta: 'தேர்வு குறிப்பு: “அளிப்பு அளவில் மாற்றம்” (நகர்வு) மற்றும் “அளிப்பில் மாற்றம்” (இடப்பெயர்வு) ஆகியவற்றைப் பிரித்து எழுதுங்கள்.',
      bn: 'পরীক্ষার টিপস: “জোগানের পরিমাণে পরিবর্তন” (চলাচল) এবং “জোগানে পরিবর্তন” (সরণ) আলাদা করে লেখো।',
    },
  ],

  // --- Economics: Section 3 ---
  [
    'Equilibrium: where the demand and supply curves intersect, so quantity demanded = quantity supplied.',
    {
      hinglish: 'Equilibrium: jahan demand aur supply curves milte hain, wahan quantity demanded aur quantity supplied barabar hote hain.',
      hi: 'संतुलन: जहाँ माँग और आपूर्ति वक्र मिलते हैं, वहाँ माँग की मात्रा और आपूर्ति की मात्रा बराबर होती है।',
      ta: 'சமநிலை: தேவை மற்றும் அளிப்பு வளைவுகள் வெட்டும் இடம், அங்கே தேவையின் அளவும் அளிப்பின் அளவும் சமமாக இருக்கும்.',
      bn: 'ভারসাম্য: যেখানে চাহিদা ও জোগান রেখা ছেদ করে, সেখানে চাহিদার পরিমাণ ও জোগানের পরিমাণ সমান হয়।',
    },
  ],
  [
    'Price below equilibrium → shortage → the price is pushed up.',
    {
      hinglish: 'Price equilibrium se neeche ho to shortage hoti hai, aur price upar jaata hai.',
      hi: 'कीमत संतुलन से नीचे होने पर कमी होती है, जिससे कीमत ऊपर जाती है।',
      ta: 'சமநிலைக்குக் கீழே விலை இருந்தால் பற்றாக்குறை ஏற்பட்டு விலை உயரும்.',
      bn: 'ভারসাম্যের নিচে দাম থাকলে ঘাটতি হয়, ফলে দাম ওপরে ওঠে।',
    },
  ],
  [
    'Price above equilibrium → surplus → sellers cut prices.',
    {
      hinglish: 'Price equilibrium se upar ho to surplus hota hai, aur sellers price kam karte hain.',
      hi: 'कीमत संतुलन से ऊपर होने पर आधिक्य होता है, और विक्रेता कीमत घटाते हैं।',
      ta: 'சமநிலைக்கு மேலே விலை இருந்தால் உபரி ஏற்பட்டு விற்பனையாளர்கள் விலையைக் குறைப்பார்கள்.',
      bn: 'ভারসাম্যের ওপরে দাম থাকলে উদ্বৃত্ত হয়, এবং বিক্রেতারা দাম কমায়।',
    },
  ],
  [
    'Exam tip: when supply shifts left, equilibrium price rises and equilibrium quantity falls. Draw both curves.',
    {
      hinglish: 'Exam tip: jab supply left shift hoti hai, equilibrium price badhti hai aur equilibrium quantity ghatti hai. Dono curves draw karo.',
      hi: 'परीक्षा टिप: जब आपूर्ति बाएँ खिसकती है, संतुलन कीमत बढ़ती है और संतुलन मात्रा घटती है। दोनों वक्र बनाएँ।',
      ta: 'தேர்வு குறிப்பு: அளிப்பு இடப்பக்கம் நகரும்போது சமநிலை விலை உயரும், சமநிலை அளவு குறையும். இரு வளைவுகளையும் வரையுங்கள்.',
      bn: 'পরীক্ষার টিপস: জোগান বামে সরলে ভারসাম্য দাম বাড়ে এবং ভারসাম্য পরিমাণ কমে। দুটি রেখাই আঁকো।',
    },
  ],
]);

/**
 * Localizes a single "Notes to revise" bullet into the requested narration language.
 * Falls back to the original bullet text when no built-in translation exists (e.g. custom chapters).
 */
export function localizeNoteBullet(bullet, lang = 'en') {
  const raw = String(bullet || '').trim();
  if (!raw || !lang || lang === 'en') return raw;

  const hasRevise = raw.startsWith('Revise: ');
  const core = hasRevise ? raw.slice('Revise: '.length) : raw;
  const translatedCore = REVISION_NOTE_TRANSLATIONS.get(core)?.[lang];
  if (translatedCore) {
    return hasRevise ? `${REVISE_PREFIX[lang] || 'Revise: '}${translatedCore}` : translatedCore;
  }

  if (core.startsWith('Key term: ')) {
    const termPart = core.slice('Key term: '.length);
    const localizedTerm = `${KEY_TERM_PREFIX[lang] || 'Key term: '}${termPart}`;
    return hasRevise ? `${REVISE_PREFIX[lang] || 'Revise: '}${localizedTerm}` : localizedTerm;
  }

  return hasRevise ? `${REVISE_PREFIX[lang] || 'Revise: '}${core}` : raw;
}

/**
 * Formats an array of revision note bullets for spoken narration in `lang`.
 */
export function formatBulletsForNarration(bullets, lang = 'en') {
  if (!Array.isArray(bullets) || !bullets.length) return '';
  return bullets
    .map((b) => localizeNoteBullet(b, lang))
    .filter(Boolean)
    .join(' ');
}
