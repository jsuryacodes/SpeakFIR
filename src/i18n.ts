import type { Field } from '../shared/schema.ts';

export type LangId = 'en' | 'hi' | 'hinglish' | 'mr' | 'ta' | 'te' | 'bn' | 'gu' | 'kn' | 'ml' | 'pa' | 'ur';

export interface Lang {
  id: LangId;
  english: string;
  native: string;
  /** BCP 47 tag for `lang` attributes. */
  tag: string;
  /** Speech recognition locales, tried in order. */
  listen: string[];
  /** Language prefix used to find a speaking voice. Hinglish speaks the Hindi text. */
  voice: string;
  rtl?: boolean;
}

export const LANGS: Lang[] = [
  { id: 'en', english: 'English', native: 'English', tag: 'en-IN', listen: ['en-IN'], voice: 'en' },
  { id: 'hi', english: 'Hindi', native: 'हिन्दी', tag: 'hi', listen: ['hi-IN'], voice: 'hi' },
  { id: 'hinglish', english: 'Hinglish', native: 'Hinglish', tag: 'hi-Latn', listen: ['en-IN'], voice: 'hi' },
  { id: 'mr', english: 'Marathi', native: 'मराठी', tag: 'mr', listen: ['mr-IN'], voice: 'mr' },
  { id: 'ta', english: 'Tamil', native: 'தமிழ்', tag: 'ta', listen: ['ta-IN'], voice: 'ta' },
  { id: 'te', english: 'Telugu', native: 'తెలుగు', tag: 'te', listen: ['te-IN'], voice: 'te' },
  { id: 'bn', english: 'Bengali', native: 'বাংলা', tag: 'bn', listen: ['bn-IN'], voice: 'bn' },
  { id: 'gu', english: 'Gujarati', native: 'ગુજરાતી', tag: 'gu', listen: ['gu-IN'], voice: 'gu' },
  { id: 'kn', english: 'Kannada', native: 'ಕನ್ನಡ', tag: 'kn', listen: ['kn-IN'], voice: 'kn' },
  { id: 'ml', english: 'Malayalam', native: 'മലയാളം', tag: 'ml', listen: ['ml-IN'], voice: 'ml' },
  { id: 'pa', english: 'Punjabi', native: 'ਪੰਜਾਬੀ', tag: 'pa', listen: ['pa-Guru-IN', 'pa-IN'], voice: 'pa' },
  { id: 'ur', english: 'Urdu', native: 'اردو', tag: 'ur', listen: ['ur-IN'], voice: 'ur', rtl: true },
];

export const langById = (id: string) => LANGS.find((l) => l.id === id) ?? LANGS[0];

/** First language from the browser's list that SpeakFIR offers. */
export function guessLang(): LangId {
  for (const tag of navigator.languages ?? []) {
    const hit = LANGS.find((l) => l.id !== 'hinglish' && tag.toLowerCase().startsWith(l.tag.split('-')[0]));
    if (hit) return hit.id;
  }
  return 'en';
}

type Words = {
  promise: string;
  tapToSpeak: string;
  listening: string;
  emergency: string;
  storyPrompt: string;
  cantHear: string;
  tooShort: string;
  skip: string;
  next: string;
  clarify: string;
  q: Record<Field, string>;
};

// Draft translations for SpeakFIR's spoken and shown prompts. They need review by native speakers (see README).
const en: Words = {
  promise: 'Speak your complaint. We’ll write it properly.',
  tapToSpeak: 'Tap to speak',
  listening: 'Listening. Tap to stop.',
  emergency: 'In danger right now? Call 112.',
  storyPrompt: 'What happened? Tell it in your own words.',
  cantHear: 'I couldn’t hear that clearly. Please try again, or type it.',
  tooShort: 'Could you tell me a little more? For example: “Yesterday around 9 pm, near the bus stop on MG Road, two men on a bike snatched my phone.”',
  skip: 'Skip this',
  next: 'Next',
  clarify: 'You said {a} and also {b}. Which one is right?',
  q: {
    name: 'What is your name?',
    contact: 'What phone number can the police call you on? You can skip this.',
    when: 'When did this happen? The date and time, even roughly.',
    place: 'Where exactly did it happen? A landmark helps.',
    events: 'Tell me what happened, step by step.',
    accused: 'Who did this? How many people, and what did they look like? If you know them, say their name.',
    witnesses: 'Did anyone see it happen? A name or phone number helps.',
    property: 'Was anything taken or damaged? What was it, and roughly what is it worth?',
    injuries: 'Was anyone hurt? Did anyone need a doctor?',
    evidence: 'Do you have any proof? Photos, videos, messages, or a CCTV camera nearby.',
    urgency: 'Are you safe now? Is the person still threatening or following you?',
  },
};

const hi: Words = {
  promise: 'अपनी शिकायत बोलिए। हम उसे ठीक से लिखेंगे।',
  tapToSpeak: 'बोलने के लिए दबाएँ',
  listening: 'सुन रहे हैं। रोकने के लिए दबाएँ।',
  emergency: 'अभी खतरे में हैं? 112 पर कॉल करें।',
  storyPrompt: 'क्या हुआ? अपने शब्दों में बताइए।',
  cantHear: 'आवाज़ साफ़ सुनाई नहीं दी। कृपया फिर से बोलिए, या लिख दीजिए।',
  tooShort: 'थोड़ा और बताइए? जैसे: “कल रात करीब 9 बजे, एमजी रोड के बस स्टॉप के पास, बाइक पर आए दो लोगों ने मेरा फ़ोन छीन लिया।”',
  skip: 'छोड़ें',
  next: 'आगे',
  clarify: 'आपने {a} भी कहा और {b} भी। इनमें से सही कौन सा है?',
  q: {
    name: 'आपका नाम क्या है?',
    contact: 'पुलिस आपसे किस फ़ोन नंबर पर बात कर सकती है? चाहें तो छोड़ दें।',
    when: 'यह कब हुआ? तारीख और समय, अंदाज़े से भी चलेगा।',
    place: 'यह ठीक कहाँ हुआ? आसपास की कोई पहचान बताइए।',
    events: 'क्या हुआ, एक-एक करके बताइए।',
    accused: 'यह किसने किया? कितने लोग थे, वे कैसे दिखते थे? अगर आप उन्हें जानते हैं, तो नाम बताइए।',
    witnesses: 'क्या किसी ने यह होते देखा? उनका नाम या फ़ोन नंबर मदद करेगा।',
    property: 'क्या कुछ छीना, चोरी या ख़राब हुआ? क्या, और उसकी कीमत लगभग कितनी है?',
    injuries: 'क्या किसी को चोट लगी? क्या डॉक्टर की ज़रूरत पड़ी?',
    evidence: 'क्या आपके पास कोई सबूत है? फ़ोटो, वीडियो, मैसेज, या पास में कोई सीसीटीवी कैमरा।',
    urgency: 'क्या आप अभी सुरक्षित हैं? क्या वह व्यक्ति अब भी आपको धमका रहा है या आपका पीछा कर रहा है?',
  },
};

const hinglish: Words = {
  promise: 'Apni shikayat boliye. Hum use theek se likhenge.',
  tapToSpeak: 'Bolne ke liye dabaiye',
  listening: 'Sun rahe hain. Rokne ke liye dabaiye.',
  emergency: 'Abhi khatre mein hain? 112 par call karein.',
  storyPrompt: 'Kya hua? Apne shabdon mein bataiye.',
  cantHear: 'Awaaz saaf sunai nahi di. Phir se boliye, ya type kar dijiye.',
  tooShort: 'Thoda aur bataiye? Jaise: “Kal raat kareeb 9 baje, MG Road bus stop ke paas, bike par do ladkon ne mera phone chheen liya.”',
  skip: 'Chhodiye',
  next: 'Aage',
  clarify: 'Aapne {a} bhi kaha aur {b} bhi. Inmein se sahi kaun sa hai?',
  q: {
    name: 'Aapka naam kya hai?',
    contact: 'Police aapse kis phone number par baat kar sakti hai? Chahein to chhod dijiye.',
    when: 'Yeh kab hua? Tareekh aur samay, andaaze se bhi chalega.',
    place: 'Yeh theek kahan hua? Aas-paas ki koi pehchaan bataiye.',
    events: 'Kya hua, ek-ek karke bataiye.',
    accused: 'Yeh kisne kiya? Kitne log the, kaise dikhte the? Agar aap unhe jaante hain, to naam bataiye.',
    witnesses: 'Kya kisi ne yeh hote dekha? Unka naam ya phone number madad karega.',
    property: 'Kya kuch chheena, chori ya kharaab hua? Kya, aur uski keemat lagbhag kitni hai?',
    injuries: 'Kya kisi ko chot lagi? Kya doctor ki zaroorat padi?',
    evidence: 'Kya aapke paas koi saboot hai? Photo, video, message, ya paas mein koi CCTV camera.',
    urgency: 'Kya aap abhi surakshit hain? Kya woh vyakti ab bhi aapko dhamka raha hai ya peecha kar raha hai?',
  },
};

const mr: Words = {
  promise: 'तुमची तक्रार बोला. आम्ही ती नीट लिहू.',
  tapToSpeak: 'बोलण्यासाठी दाबा',
  listening: 'ऐकत आहोत. थांबवण्यासाठी दाबा.',
  emergency: 'आत्ता धोक्यात आहात? 112 वर कॉल करा.',
  storyPrompt: 'काय झालं? तुमच्या शब्दांत सांगा.',
  cantHear: 'आवाज नीट ऐकू आला नाही. कृपया पुन्हा बोला, किंवा लिहा.',
  tooShort: 'थोडं अधिक सांगाल का? उदाहरणार्थ: “काल रात्री सुमारे 9 वाजता, एमजी रोडच्या बस स्टॉपजवळ, बाईकवरून आलेल्या दोघांनी माझा फोन हिसकावला.”',
  skip: 'वगळा',
  next: 'पुढे',
  clarify: 'तुम्ही {a} असंही म्हणालात आणि {b} असंही. यापैकी बरोबर कोणतं?',
  q: {
    name: 'तुमचं नाव काय आहे?',
    contact: 'पोलीस तुम्हाला कोणत्या फोन नंबरवर संपर्क करू शकतात? हवं तर वगळा.',
    when: 'हे कधी घडलं? तारीख आणि वेळ, अंदाजे चालेल.',
    place: 'हे नेमकं कुठे घडलं? जवळची एखादी खूण सांगा.',
    events: 'काय घडलं ते एकेक करून सांगा.',
    accused: 'हे कोणी केलं? किती लोक होते, ते कसे दिसत होते? तुम्ही त्यांना ओळखत असाल तर नाव सांगा.',
    witnesses: 'हे घडताना कोणी पाहिलं का? त्यांचं नाव किंवा फोन नंबर उपयोगी पडेल.',
    property: 'काही चोरीला गेलं, हिसकावलं किंवा खराब झालं का? काय, आणि त्याची अंदाजे किंमत किती?',
    injuries: 'कोणाला दुखापत झाली का? डॉक्टरची गरज पडली का?',
    evidence: 'तुमच्याकडे काही पुरावा आहे का? फोटो, व्हिडिओ, मेसेज, किंवा जवळ एखादा सीसीटीव्ही कॅमेरा.',
    urgency: 'तुम्ही आत्ता सुरक्षित आहात का? ती व्यक्ती अजूनही तुम्हाला धमकावत आहे किंवा तुमचा पाठलाग करत आहे का?',
  },
};

const ta: Words = {
  promise: 'உங்கள் புகாரைச் சொல்லுங்கள். நாங்கள் அதைச் சரியாக எழுதுகிறோம்.',
  tapToSpeak: 'பேச அழுத்தவும்',
  listening: 'கேட்கிறோம். நிறுத்த அழுத்தவும்.',
  emergency: 'இப்போது ஆபத்தில் இருக்கிறீர்களா? 112-ஐ அழையுங்கள்.',
  storyPrompt: 'என்ன நடந்தது? உங்கள் வார்த்தைகளில் சொல்லுங்கள்.',
  cantHear: 'தெளிவாகக் கேட்கவில்லை. மீண்டும் பேசுங்கள், அல்லது தட்டச்சு செய்யுங்கள்.',
  tooShort: 'இன்னும் கொஞ்சம் சொல்ல முடியுமா? உதாரணமாக: “நேற்று இரவு சுமார் 9 மணிக்கு, எம்.ஜி. ரோடு பேருந்து நிறுத்தம் அருகே, பைக்கில் வந்த இருவர் என் போனைப் பறித்தார்கள்.”',
  skip: 'தவிர்',
  next: 'அடுத்து',
  clarify: 'நீங்கள் {a} என்றும் {b} என்றும் சொன்னீர்கள். இவற்றில் எது சரி?',
  q: {
    name: 'உங்கள் பெயர் என்ன?',
    contact: 'காவல்துறை உங்களை எந்த போன் எண்ணில் தொடர்பு கொள்ளலாம்? வேண்டாமெனில் தவிர்க்கலாம்.',
    when: 'இது எப்போது நடந்தது? தேதியும் நேரமும், தோராயமாக இருந்தாலும் பரவாயில்லை.',
    place: 'இது சரியாக எங்கே நடந்தது? அருகிலுள்ள அடையாளம் ஒன்றைச் சொல்லுங்கள்.',
    events: 'என்ன நடந்தது என்பதை ஒவ்வொன்றாகச் சொல்லுங்கள்.',
    accused: 'இதைச் செய்தது யார்? எத்தனை பேர், அவர்கள் எப்படி இருந்தார்கள்? அவர்களைத் தெரிந்தால் பெயரைச் சொல்லுங்கள்.',
    witnesses: 'இது நடந்ததை யாராவது பார்த்தார்களா? அவர்களின் பெயர் அல்லது போன் எண் உதவும்.',
    property: 'ஏதாவது எடுக்கப்பட்டதா அல்லது சேதமடைந்ததா? என்ன, அதன் தோராய மதிப்பு என்ன?',
    injuries: 'யாருக்காவது காயம் ஏற்பட்டதா? மருத்துவர் தேவைப்பட்டதா?',
    evidence: 'உங்களிடம் ஏதாவது ஆதாரம் உள்ளதா? புகைப்படம், வீடியோ, செய்திகள், அல்லது அருகில் சிசிடிவி கேமரா.',
    urgency: 'நீங்கள் இப்போது பாதுகாப்பாக இருக்கிறீர்களா? அந்த நபர் இன்னும் உங்களை மிரட்டுகிறாரா அல்லது பின்தொடர்கிறாரா?',
  },
};

const te: Words = {
  promise: 'మీ ఫిర్యాదు చెప్పండి. మేము దాన్ని సరిగ్గా రాస్తాము.',
  tapToSpeak: 'మాట్లాడటానికి నొక్కండి',
  listening: 'వింటున్నాం. ఆపడానికి నొక్కండి.',
  emergency: 'ఇప్పుడు ప్రమాదంలో ఉన్నారా? 112కి కాల్ చేయండి.',
  storyPrompt: 'ఏం జరిగింది? మీ మాటల్లో చెప్పండి.',
  cantHear: 'స్పష్టంగా వినిపించలేదు. దయచేసి మళ్ళీ చెప్పండి, లేదా టైప్ చేయండి.',
  tooShort: 'ఇంకొంచెం చెప్పగలరా? ఉదాహరణకు: “నిన్న రాత్రి దాదాపు 9 గంటలకు, ఎంజీ రోడ్ బస్ స్టాప్ దగ్గర, బైక్ మీద వచ్చిన ఇద్దరు నా ఫోన్ లాక్కెళ్లారు.”',
  skip: 'వదిలేయండి',
  next: 'తర్వాత',
  clarify: 'మీరు {a} అని, {b} అని కూడా చెప్పారు. వీటిలో ఏది సరైనది?',
  q: {
    name: 'మీ పేరు ఏమిటి?',
    contact: 'పోలీసులు మిమ్మల్ని ఏ ఫోన్ నంబర్‌లో సంప్రదించవచ్చు? కావాలంటే వదిలేయవచ్చు.',
    when: 'ఇది ఎప్పుడు జరిగింది? తేదీ, సమయం, సుమారుగా అయినా పర్వాలేదు.',
    place: 'ఇది సరిగ్గా ఎక్కడ జరిగింది? దగ్గరలోని ఏదైనా గుర్తు చెప్పండి.',
    events: 'ఏం జరిగిందో ఒక్కొక్కటిగా చెప్పండి.',
    accused: 'ఇది ఎవరు చేశారు? ఎంతమంది, వారు ఎలా ఉన్నారు? మీకు తెలిసినవారైతే పేరు చెప్పండి.',
    witnesses: 'ఇది జరగడం ఎవరైనా చూశారా? వారి పేరు లేదా ఫోన్ నంబర్ ఉపయోగపడుతుంది.',
    property: 'ఏదైనా పోయిందా లేదా పాడైందా? ఏమిటి, దాని విలువ సుమారు ఎంత?',
    injuries: 'ఎవరికైనా గాయాలయ్యాయా? డాక్టర్ అవసరం పడిందా?',
    evidence: 'మీ దగ్గర ఏదైనా ఆధారం ఉందా? ఫోటోలు, వీడియోలు, మెసేజ్‌లు, లేదా దగ్గర్లో సీసీటీవీ కెమెరా.',
    urgency: 'మీరు ఇప్పుడు సురక్షితంగా ఉన్నారా? ఆ వ్యక్తి ఇంకా మిమ్మల్ని బెదిరిస్తున్నారా లేదా వెంబడిస్తున్నారా?',
  },
};

const bn: Words = {
  promise: 'আপনার অভিযোগ বলুন। আমরা সেটা ঠিকভাবে লিখে দেব।',
  tapToSpeak: 'বলতে চাপুন',
  listening: 'শুনছি। থামাতে চাপুন।',
  emergency: 'এখনই বিপদে আছেন? 112-এ ফোন করুন।',
  storyPrompt: 'কী হয়েছিল? নিজের ভাষায় বলুন।',
  cantHear: 'পরিষ্কার শোনা গেল না। আবার বলুন, অথবা টাইপ করুন।',
  tooShort: 'আর একটু বলবেন? যেমন: “গতকাল রাত প্রায় ৯টায়, এমজি রোডের বাস স্টপের কাছে, বাইকে আসা দুজন আমার ফোন ছিনিয়ে নিয়েছে।”',
  skip: 'বাদ দিন',
  next: 'পরের',
  clarify: 'আপনি {a} বলেছেন, আবার {b}-ও বলেছেন। কোনটা ঠিক?',
  q: {
    name: 'আপনার নাম কী?',
    contact: 'পুলিশ কোন ফোন নম্বরে আপনার সাথে যোগাযোগ করতে পারে? চাইলে বাদ দিতে পারেন।',
    when: 'এটা কবে হয়েছিল? তারিখ আর সময়, আন্দাজে হলেও চলবে।',
    place: 'ঠিক কোথায় হয়েছিল? কাছাকাছি কোনো চিহ্ন বলুন।',
    events: 'কী হয়েছিল, একে একে বলুন।',
    accused: 'এটা কে করেছে? কতজন ছিল, দেখতে কেমন? চিনলে নাম বলুন।',
    witnesses: 'কেউ কি ঘটনাটা দেখেছে? তাদের নাম বা ফোন নম্বর কাজে লাগবে।',
    property: 'কিছু নিয়ে গেছে বা নষ্ট করেছে? কী, আর তার দাম আন্দাজ কত?',
    injuries: 'কেউ আহত হয়েছে? ডাক্তার দেখাতে হয়েছে?',
    evidence: 'আপনার কাছে কোনো প্রমাণ আছে? ছবি, ভিডিও, মেসেজ, বা কাছে কোনো সিসিটিভি ক্যামেরা।',
    urgency: 'আপনি কি এখন নিরাপদ? সেই ব্যক্তি কি এখনও আপনাকে হুমকি দিচ্ছে বা পিছু নিচ্ছে?',
  },
};

const gu: Words = {
  promise: 'તમારી ફરિયાદ બોલો. અમે તેને બરાબર લખીશું.',
  tapToSpeak: 'બોલવા માટે દબાવો',
  listening: 'સાંભળી રહ્યા છીએ. રોકવા માટે દબાવો.',
  emergency: 'અત્યારે જોખમમાં છો? 112 પર કૉલ કરો.',
  storyPrompt: 'શું થયું? તમારા શબ્દોમાં કહો.',
  cantHear: 'અવાજ બરાબર સંભળાયો નહીં. ફરીથી બોલો, અથવા લખો.',
  tooShort: 'થોડું વધુ કહેશો? જેમ કે: “ગઈ કાલે રાત્રે આશરે 9 વાગ્યે, એમજી રોડના બસ સ્ટોપ પાસે, બાઇક પર આવેલા બે જણે મારો ફોન છીનવી લીધો.”',
  skip: 'છોડો',
  next: 'આગળ',
  clarify: 'તમે {a} પણ કહ્યું અને {b} પણ. આમાંથી સાચું કયું?',
  q: {
    name: 'તમારું નામ શું છે?',
    contact: 'પોલીસ તમારો કયા ફોન નંબર પર સંપર્ક કરી શકે? ઇચ્છો તો છોડી દો.',
    when: 'આ ક્યારે બન્યું? તારીખ અને સમય, અંદાજે પણ ચાલશે.',
    place: 'આ બરાબર ક્યાં બન્યું? નજીકની કોઈ ઓળખ કહો.',
    events: 'શું થયું, એક પછી એક કહો.',
    accused: 'આ કોણે કર્યું? કેટલા લોકો હતા, તેઓ કેવા દેખાતા હતા? તમે ઓળખતા હો તો નામ કહો.',
    witnesses: 'આ બનતું કોઈએ જોયું? તેમનું નામ કે ફોન નંબર મદદરૂપ થશે.',
    property: 'કંઈ ચોરાયું, છીનવાયું કે નુકસાન થયું? શું, અને તેની આશરે કિંમત કેટલી?',
    injuries: 'કોઈને ઈજા થઈ? ડૉક્ટરની જરૂર પડી?',
    evidence: 'તમારી પાસે કોઈ પુરાવો છે? ફોટા, વીડિયો, મેસેજ, કે નજીકમાં કોઈ સીસીટીવી કેમેરા.',
    urgency: 'શું તમે અત્યારે સુરક્ષિત છો? શું તે વ્યક્તિ હજુ પણ તમને ધમકાવે છે કે તમારો પીછો કરે છે?',
  },
};

const kn: Words = {
  promise: 'ನಿಮ್ಮ ದೂರನ್ನು ಹೇಳಿ. ನಾವು ಅದನ್ನು ಸರಿಯಾಗಿ ಬರೆಯುತ್ತೇವೆ.',
  tapToSpeak: 'ಮಾತನಾಡಲು ಒತ್ತಿ',
  listening: 'ಕೇಳುತ್ತಿದ್ದೇವೆ. ನಿಲ್ಲಿಸಲು ಒತ್ತಿ.',
  emergency: 'ಈಗ ಅಪಾಯದಲ್ಲಿದ್ದೀರಾ? 112ಗೆ ಕರೆ ಮಾಡಿ.',
  storyPrompt: 'ಏನಾಯಿತು? ನಿಮ್ಮ ಮಾತುಗಳಲ್ಲಿ ಹೇಳಿ.',
  cantHear: 'ಸ್ಪಷ್ಟವಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಹೇಳಿ, ಅಥವಾ ಟೈಪ್ ಮಾಡಿ.',
  tooShort: 'ಇನ್ನೂ ಸ್ವಲ್ಪ ಹೇಳಬಹುದೇ? ಉದಾಹರಣೆಗೆ: “ನಿನ್ನೆ ರಾತ್ರಿ ಸುಮಾರು 9 ಗಂಟೆಗೆ, ಎಂಜಿ ರಸ್ತೆಯ ಬಸ್ ನಿಲ್ದಾಣದ ಬಳಿ, ಬೈಕ್‌ನಲ್ಲಿ ಬಂದ ಇಬ್ಬರು ನನ್ನ ಫೋನ್ ಕಸಿದುಕೊಂಡರು.”',
  skip: 'ಬಿಟ್ಟುಬಿಡಿ',
  next: 'ಮುಂದೆ',
  clarify: 'ನೀವು {a} ಎಂದೂ {b} ಎಂದೂ ಹೇಳಿದಿರಿ. ಇವುಗಳಲ್ಲಿ ಯಾವುದು ಸರಿ?',
  q: {
    name: 'ನಿಮ್ಮ ಹೆಸರೇನು?',
    contact: 'ಪೊಲೀಸರು ನಿಮ್ಮನ್ನು ಯಾವ ಫೋನ್ ಸಂಖ್ಯೆಯಲ್ಲಿ ಸಂಪರ್ಕಿಸಬಹುದು? ಬೇಕಿದ್ದರೆ ಬಿಟ್ಟುಬಿಡಿ.',
    when: 'ಇದು ಯಾವಾಗ ನಡೆಯಿತು? ದಿನಾಂಕ ಮತ್ತು ಸಮಯ, ಅಂದಾಜಿನಲ್ಲಾದರೂ ಸರಿ.',
    place: 'ಇದು ನಿಖರವಾಗಿ ಎಲ್ಲಿ ನಡೆಯಿತು? ಹತ್ತಿರದ ಯಾವುದಾದರೂ ಗುರುತು ಹೇಳಿ.',
    events: 'ಏನಾಯಿತು ಎಂದು ಒಂದೊಂದಾಗಿ ಹೇಳಿ.',
    accused: 'ಇದನ್ನು ಯಾರು ಮಾಡಿದರು? ಎಷ್ಟು ಜನ, ಅವರು ಹೇಗಿದ್ದರು? ನಿಮಗೆ ಗೊತ್ತಿದ್ದರೆ ಹೆಸರು ಹೇಳಿ.',
    witnesses: 'ಇದು ನಡೆದದ್ದನ್ನು ಯಾರಾದರೂ ನೋಡಿದರೇ? ಅವರ ಹೆಸರು ಅಥವಾ ಫೋನ್ ಸಂಖ್ಯೆ ಸಹಾಯವಾಗುತ್ತದೆ.',
    property: 'ಏನಾದರೂ ಕಳುವಾಯಿತೇ ಅಥವಾ ಹಾಳಾಯಿತೇ? ಏನು, ಮತ್ತು ಅದರ ಅಂದಾಜು ಬೆಲೆ ಎಷ್ಟು?',
    injuries: 'ಯಾರಿಗಾದರೂ ಗಾಯವಾಯಿತೇ? ವೈದ್ಯರ ಅಗತ್ಯ ಬಿತ್ತೇ?',
    evidence: 'ನಿಮ್ಮ ಬಳಿ ಯಾವುದಾದರೂ ಪುರಾವೆ ಇದೆಯೇ? ಫೋಟೋ, ವೀಡಿಯೊ, ಸಂದೇಶಗಳು, ಅಥವಾ ಹತ್ತಿರದಲ್ಲಿ ಸಿಸಿಟಿವಿ ಕ್ಯಾಮೆರಾ.',
    urgency: 'ನೀವು ಈಗ ಸುರಕ್ಷಿತವಾಗಿದ್ದೀರಾ? ಆ ವ್ಯಕ್ತಿ ಈಗಲೂ ನಿಮ್ಮನ್ನು ಬೆದರಿಸುತ್ತಿದ್ದಾರಾ ಅಥವಾ ಹಿಂಬಾಲಿಸುತ್ತಿದ್ದಾರಾ?',
  },
};

const ml: Words = {
  promise: 'നിങ്ങളുടെ പരാതി പറയൂ. ഞങ്ങൾ അത് ശരിയായി എഴുതാം.',
  tapToSpeak: 'സംസാരിക്കാൻ അമർത്തുക',
  listening: 'കേൾക്കുന്നു. നിർത്താൻ അമർത്തുക.',
  emergency: 'ഇപ്പോൾ അപകടത്തിലാണോ? 112-ൽ വിളിക്കൂ.',
  storyPrompt: 'എന്താണ് സംഭവിച്ചത്? നിങ്ങളുടെ വാക്കുകളിൽ പറയൂ.',
  cantHear: 'വ്യക്തമായി കേട്ടില്ല. ദയവായി വീണ്ടും പറയൂ, അല്ലെങ്കിൽ ടൈപ്പ് ചെയ്യൂ.',
  tooShort: 'കുറച്ചുകൂടി പറയാമോ? ഉദാഹരണത്തിന്: “ഇന്നലെ രാത്രി ഏകദേശം 9 മണിക്ക്, എംജി റോഡിലെ ബസ് സ്റ്റോപ്പിനടുത്ത്, ബൈക്കിൽ വന്ന രണ്ടുപേർ എന്റെ ഫോൺ തട്ടിയെടുത്തു.”',
  skip: 'ഒഴിവാക്കുക',
  next: 'അടുത്തത്',
  clarify: 'നിങ്ങൾ {a} എന്നും {b} എന്നും പറഞ്ഞു. ഇതിൽ ഏതാണ് ശരി?',
  q: {
    name: 'നിങ്ങളുടെ പേര് എന്താണ്?',
    contact: 'പോലീസിന് നിങ്ങളെ ഏത് ഫോൺ നമ്പറിൽ ബന്ധപ്പെടാം? വേണമെങ്കിൽ ഒഴിവാക്കാം.',
    when: 'ഇത് എപ്പോഴാണ് സംഭവിച്ചത്? തീയതിയും സമയവും, ഏകദേശം മതി.',
    place: 'ഇത് കൃത്യമായി എവിടെയാണ് സംഭവിച്ചത്? അടുത്തുള്ള ഏതെങ്കിലും അടയാളം പറയൂ.',
    events: 'എന്താണ് സംഭവിച്ചതെന്ന് ഓരോന്നായി പറയൂ.',
    accused: 'ഇത് ആരാണ് ചെയ്തത്? എത്ര പേർ, അവർ എങ്ങനെയിരുന്നു? അറിയാമെങ്കിൽ പേര് പറയൂ.',
    witnesses: 'ഇത് നടക്കുന്നത് ആരെങ്കിലും കണ്ടോ? അവരുടെ പേരോ ഫോൺ നമ്പറോ സഹായിക്കും.',
    property: 'എന്തെങ്കിലും നഷ്ടപ്പെട്ടോ കേടായോ? എന്ത്, അതിന് ഏകദേശം എത്ര വിലയുണ്ട്?',
    injuries: 'ആർക്കെങ്കിലും പരിക്കേറ്റോ? ഡോക്ടറെ കാണേണ്ടി വന്നോ?',
    evidence: 'നിങ്ങളുടെ കൈയിൽ എന്തെങ്കിലും തെളിവുണ്ടോ? ഫോട്ടോ, വീഡിയോ, സന്ദേശങ്ങൾ, അല്ലെങ്കിൽ അടുത്ത് സിസിടിവി ക്യാമറ.',
    urgency: 'നിങ്ങൾ ഇപ്പോൾ സുരക്ഷിതരാണോ? ആ വ്യക്തി ഇപ്പോഴും നിങ്ങളെ ഭീഷണിപ്പെടുത്തുകയോ പിന്തുടരുകയോ ചെയ്യുന്നുണ്ടോ?',
  },
};

const pa: Words = {
  promise: 'ਆਪਣੀ ਸ਼ਿਕਾਇਤ ਬੋਲੋ। ਅਸੀਂ ਉਸਨੂੰ ਠੀਕ ਤਰ੍ਹਾਂ ਲਿਖਾਂਗੇ।',
  tapToSpeak: 'ਬੋਲਣ ਲਈ ਦਬਾਓ',
  listening: 'ਸੁਣ ਰਹੇ ਹਾਂ। ਰੋਕਣ ਲਈ ਦਬਾਓ।',
  emergency: 'ਹੁਣੇ ਖ਼ਤਰੇ ਵਿੱਚ ਹੋ? 112 ’ਤੇ ਕਾਲ ਕਰੋ।',
  storyPrompt: 'ਕੀ ਹੋਇਆ? ਆਪਣੇ ਸ਼ਬਦਾਂ ਵਿੱਚ ਦੱਸੋ।',
  cantHear: 'ਆਵਾਜ਼ ਸਾਫ਼ ਸੁਣਾਈ ਨਹੀਂ ਦਿੱਤੀ। ਕਿਰਪਾ ਕਰਕੇ ਦੁਬਾਰਾ ਬੋਲੋ, ਜਾਂ ਲਿਖ ਦਿਓ।',
  tooShort: 'ਥੋੜ੍ਹਾ ਹੋਰ ਦੱਸੋਗੇ? ਜਿਵੇਂ: “ਕੱਲ੍ਹ ਰਾਤ ਲਗਭਗ 9 ਵਜੇ, ਐਮਜੀ ਰੋਡ ਦੇ ਬੱਸ ਸਟਾਪ ਕੋਲ, ਬਾਈਕ ’ਤੇ ਆਏ ਦੋ ਜਣਿਆਂ ਨੇ ਮੇਰਾ ਫ਼ੋਨ ਖੋਹ ਲਿਆ।”',
  skip: 'ਛੱਡੋ',
  next: 'ਅੱਗੇ',
  clarify: 'ਤੁਸੀਂ {a} ਵੀ ਕਿਹਾ ਅਤੇ {b} ਵੀ। ਇਨ੍ਹਾਂ ਵਿੱਚੋਂ ਸਹੀ ਕਿਹੜਾ ਹੈ?',
  q: {
    name: 'ਤੁਹਾਡਾ ਨਾਮ ਕੀ ਹੈ?',
    contact: 'ਪੁਲਿਸ ਤੁਹਾਡੇ ਨਾਲ ਕਿਸ ਫ਼ੋਨ ਨੰਬਰ ’ਤੇ ਸੰਪਰਕ ਕਰ ਸਕਦੀ ਹੈ? ਚਾਹੋ ਤਾਂ ਛੱਡ ਦਿਓ।',
    when: 'ਇਹ ਕਦੋਂ ਹੋਇਆ? ਤਾਰੀਖ਼ ਅਤੇ ਸਮਾਂ, ਅੰਦਾਜ਼ੇ ਨਾਲ ਵੀ ਚੱਲੇਗਾ।',
    place: 'ਇਹ ਠੀਕ ਕਿੱਥੇ ਹੋਇਆ? ਨੇੜੇ ਦੀ ਕੋਈ ਪਛਾਣ ਦੱਸੋ।',
    events: 'ਕੀ ਹੋਇਆ, ਇੱਕ-ਇੱਕ ਕਰਕੇ ਦੱਸੋ।',
    accused: 'ਇਹ ਕਿਸਨੇ ਕੀਤਾ? ਕਿੰਨੇ ਲੋਕ ਸਨ, ਉਹ ਕਿਹੋ ਜਿਹੇ ਦਿਖਦੇ ਸਨ? ਜੇ ਤੁਸੀਂ ਉਨ੍ਹਾਂ ਨੂੰ ਜਾਣਦੇ ਹੋ ਤਾਂ ਨਾਮ ਦੱਸੋ।',
    witnesses: 'ਕੀ ਕਿਸੇ ਨੇ ਇਹ ਹੁੰਦਾ ਦੇਖਿਆ? ਉਨ੍ਹਾਂ ਦਾ ਨਾਮ ਜਾਂ ਫ਼ੋਨ ਨੰਬਰ ਮਦਦ ਕਰੇਗਾ।',
    property: 'ਕੀ ਕੁਝ ਚੋਰੀ ਹੋਇਆ, ਖੋਹਿਆ ਗਿਆ ਜਾਂ ਖ਼ਰਾਬ ਹੋਇਆ? ਕੀ, ਅਤੇ ਉਸਦੀ ਲਗਭਗ ਕੀਮਤ ਕਿੰਨੀ ਹੈ?',
    injuries: 'ਕੀ ਕਿਸੇ ਨੂੰ ਸੱਟ ਲੱਗੀ? ਕੀ ਡਾਕਟਰ ਦੀ ਲੋੜ ਪਈ?',
    evidence: 'ਕੀ ਤੁਹਾਡੇ ਕੋਲ ਕੋਈ ਸਬੂਤ ਹੈ? ਫ਼ੋਟੋ, ਵੀਡੀਓ, ਮੈਸੇਜ, ਜਾਂ ਨੇੜੇ ਕੋਈ ਸੀਸੀਟੀਵੀ ਕੈਮਰਾ।',
    urgency: 'ਕੀ ਤੁਸੀਂ ਹੁਣ ਸੁਰੱਖਿਅਤ ਹੋ? ਕੀ ਉਹ ਵਿਅਕਤੀ ਹਾਲੇ ਵੀ ਤੁਹਾਨੂੰ ਧਮਕਾ ਰਿਹਾ ਹੈ ਜਾਂ ਤੁਹਾਡਾ ਪਿੱਛਾ ਕਰ ਰਿਹਾ ਹੈ?',
  },
};

const ur: Words = {
  promise: 'اپنی شکایت بولیے۔ ہم اسے ٹھیک سے لکھیں گے۔',
  tapToSpeak: 'بولنے کے لیے دبائیں',
  listening: 'سن رہے ہیں۔ روکنے کے لیے دبائیں۔',
  emergency: 'ابھی خطرے میں ہیں؟ 112 پر کال کریں۔',
  storyPrompt: 'کیا ہوا؟ اپنے الفاظ میں بتائیے۔',
  cantHear: 'آواز صاف سنائی نہیں دی۔ براہ کرم دوبارہ بولیے، یا لکھ دیجیے۔',
  tooShort: 'تھوڑا اور بتائیں گے؟ جیسے: “کل رات تقریباً 9 بجے، ایم جی روڈ کے بس اسٹاپ کے پاس، بائیک پر آئے دو لوگوں نے میرا فون چھین لیا۔”',
  skip: 'چھوڑیں',
  next: 'آگے',
  clarify: 'آپ نے {a} بھی کہا اور {b} بھی۔ ان میں سے صحیح کون سا ہے؟',
  q: {
    name: 'آپ کا نام کیا ہے؟',
    contact: 'پولیس آپ سے کس فون نمبر پر رابطہ کر سکتی ہے؟ چاہیں تو چھوڑ دیں۔',
    when: 'یہ کب ہوا؟ تاریخ اور وقت، اندازے سے بھی چلے گا۔',
    place: 'یہ ٹھیک کہاں ہوا؟ آس پاس کی کوئی پہچان بتائیے۔',
    events: 'کیا ہوا، ایک ایک کر کے بتائیے۔',
    accused: 'یہ کس نے کیا؟ کتنے لوگ تھے، وہ کیسے دکھتے تھے؟ اگر آپ انہیں جانتے ہیں تو نام بتائیے۔',
    witnesses: 'کیا کسی نے یہ ہوتے دیکھا؟ ان کا نام یا فون نمبر مدد کرے گا۔',
    property: 'کیا کچھ چھینا، چوری یا خراب ہوا؟ کیا، اور اس کی قیمت تقریباً کتنی ہے؟',
    injuries: 'کیا کسی کو چوٹ لگی؟ کیا ڈاکٹر کی ضرورت پڑی؟',
    evidence: 'کیا آپ کے پاس کوئی ثبوت ہے؟ تصویریں، ویڈیو، میسج، یا پاس میں کوئی سی سی ٹی وی کیمرہ۔',
    urgency: 'کیا آپ ابھی محفوظ ہیں؟ کیا وہ شخص اب بھی آپ کو دھمکا رہا ہے یا آپ کا پیچھا کر رہا ہے؟',
  },
};

const WORDS: Record<LangId, Words> = { en, hi, hinglish, mr, ta, te, bn, gu, kn, ml, pa, ur };

export const words = (id: LangId) => WORDS[id];

/** Text to speak aloud: Hinglish is shown in Latin letters but spoken from the Hindi text. */
export const spoken = (id: LangId) => WORDS[id === 'hinglish' ? 'hi' : id];

export const fill = (template: string, vars: Record<string, string>) =>
  template.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? '');
