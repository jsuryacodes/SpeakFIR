import type { LangId } from '../shared/langs.ts';

/** Kind messages for stories SpeakFIR cannot read as an incident, or that are too long to send. */
export const MAX_STORY = 20_000;

export const robust: Record<LangId, { offTopic: string; tooLong: string }> = {
  en: {
    offTopic: 'This doesn’t sound like something that happened to you. SpeakFIR only helps prepare a police complaint. Tell us what happened, where and when, and we’ll write it properly.',
    tooLong: 'Your story has reached 20,000 characters, the most SpeakFIR can take. Please continue: the questions will fill in anything missing.',
  },
  hi: {
    offTopic: 'यह किसी घटना जैसा नहीं लगता। SpeakFIR सिर्फ़ पुलिस शिकायत तैयार करने में मदद करता है। बताइए क्या हुआ, कहाँ और कब, हम उसे ठीक से लिख देंगे।',
    tooLong: 'आपकी कहानी 20,000 अक्षरों तक पहुँच गई है, जितना SpeakFIR ले सकता है। आगे बढ़िए: सवाल बाक़ी बातें पूरी कर देंगे।',
  },
  hinglish: {
    offTopic: 'Yeh kisi ghatna jaisa nahi lagta. SpeakFIR sirf police complaint taiyaar karne mein madad karta hai. Bataiye kya hua, kahan aur kab, hum use theek se likh denge.',
    tooLong: 'Aapki kahani 20,000 akshar tak pahunch gayi hai, jitna SpeakFIR le sakta hai. Aage badhiye: sawaal baaki baatein poori kar denge.',
  },
  mr: {
    offTopic: 'हे एखाद्या घटनेसारखे वाटत नाही. SpeakFIR फक्त पोलीस तक्रार तयार करण्यात मदत करते. काय झाले, कुठे आणि केव्हा ते सांगा, आम्ही ते नीट लिहू.',
    tooLong: 'तुमची हकीकत 20,000 अक्षरांपर्यंत पोहोचली आहे, SpeakFIR इतकीच घेऊ शकते. पुढे चला: प्रश्न उरलेली माहिती भरतील.',
  },
  ta: {
    offTopic: 'இது உங்களுக்கு நடந்த சம்பவம் போல் தெரியவில்லை. SpeakFIR காவல் புகார் தயாரிக்க மட்டுமே உதவுகிறது. என்ன நடந்தது, எங்கே, எப்போது என்று சொல்லுங்கள்; நாங்கள் சரியாக எழுதுவோம்.',
    tooLong: 'உங்கள் விவரம் 20,000 எழுத்துகளை எட்டிவிட்டது, SpeakFIR ஏற்கும் அதிகபட்சம் இதுதான். தொடருங்கள்: கேள்விகள் விடுபட்டதை நிரப்பும்.',
  },
  te: {
    offTopic: 'ఇది మీకు జరిగిన సంఘటనలా అనిపించడం లేదు. SpeakFIR పోలీసు ఫిర్యాదు సిద్ధం చేయడానికి మాత్రమే సహాయపడుతుంది. ఏమి జరిగింది, ఎక్కడ, ఎప్పుడు చెప్పండి; మేము సరిగ్గా రాస్తాము.',
    tooLong: 'మీ కథనం 20,000 అక్షరాలకు చేరింది, SpeakFIR తీసుకోగలిగేది ఇంతే. కొనసాగించండి: ప్రశ్నలు మిగిలినవి పూరిస్తాయి.',
  },
  bn: {
    offTopic: 'এটা আপনার সঙ্গে ঘটে যাওয়া কোনো ঘটনা বলে মনে হচ্ছে না। SpeakFIR শুধু পুলিশে অভিযোগ তৈরি করতে সাহায্য করে। কী হয়েছে, কোথায় আর কখন বলুন, আমরা ঠিকভাবে লিখে দেব।',
    tooLong: 'আপনার বিবরণ 20,000 অক্ষরে পৌঁছেছে, SpeakFIR এর বেশি নিতে পারে না। এগিয়ে চলুন: প্রশ্নগুলো বাকিটা পূরণ করবে।',
  },
  gu: {
    offTopic: 'આ તમારી સાથે બનેલી ઘટના જેવું લાગતું નથી. SpeakFIR ફક્ત પોલીસ ફરિયાદ તૈયાર કરવામાં મદદ કરે છે. શું થયું, ક્યાં અને ક્યારે તે કહો, અમે તેને બરાબર લખીશું.',
    tooLong: 'તમારી વાત 20,000 અક્ષરો સુધી પહોંચી ગઈ છે, SpeakFIR આટલું જ લઈ શકે છે. આગળ વધો: પ્રશ્નો બાકીની વિગતો ભરશે.',
  },
  kn: {
    offTopic: 'ಇದು ನಿಮಗೆ ನಡೆದ ಘಟನೆಯಂತೆ ಕಾಣುತ್ತಿಲ್ಲ. SpeakFIR ಪೊಲೀಸ್ ದೂರು ಸಿದ್ಧಪಡಿಸಲು ಮಾತ್ರ ಸಹಾಯ ಮಾಡುತ್ತದೆ. ಏನಾಯಿತು, ಎಲ್ಲಿ, ಯಾವಾಗ ಎಂದು ಹೇಳಿ; ನಾವು ಸರಿಯಾಗಿ ಬರೆಯುತ್ತೇವೆ.',
    tooLong: 'ನಿಮ್ಮ ವಿವರ 20,000 ಅಕ್ಷರಗಳನ್ನು ತಲುಪಿದೆ, SpeakFIR ಇಷ್ಟೇ ತೆಗೆದುಕೊಳ್ಳಬಲ್ಲದು. ಮುಂದುವರಿಯಿರಿ: ಪ್ರಶ್ನೆಗಳು ಉಳಿದದ್ದನ್ನು ತುಂಬುತ್ತವೆ.',
  },
  ml: {
    offTopic: 'ഇത് നിങ്ങൾക്ക് സംഭവിച്ച ഒരു സംഭവം പോലെ തോന്നുന്നില്ല. പോലീസ് പരാതി തയ്യാറാക്കാൻ മാത്രമാണ് SpeakFIR സഹായിക്കുന്നത്. എന്ത് സംഭവിച്ചു, എവിടെ, എപ്പോൾ എന്ന് പറയൂ; ഞങ്ങൾ ശരിയായി എഴുതാം.',
    tooLong: 'നിങ്ങളുടെ വിവരണം 20,000 അക്ഷരങ്ങളിൽ എത്തി, SpeakFIR-ന് എടുക്കാവുന്ന പരമാവധി ഇതാണ്. തുടരൂ: ബാക്കി ചോദ്യങ്ങൾ പൂരിപ്പിക്കും.',
  },
  pa: {
    offTopic: 'ਇਹ ਤੁਹਾਡੇ ਨਾਲ ਹੋਈ ਕਿਸੇ ਘਟਨਾ ਵਰਗਾ ਨਹੀਂ ਲੱਗਦਾ। SpeakFIR ਸਿਰਫ਼ ਪੁਲਿਸ ਸ਼ਿਕਾਇਤ ਤਿਆਰ ਕਰਨ ਵਿੱਚ ਮਦਦ ਕਰਦਾ ਹੈ। ਦੱਸੋ ਕੀ ਹੋਇਆ, ਕਿੱਥੇ ਅਤੇ ਕਦੋਂ, ਅਸੀਂ ਇਸਨੂੰ ਠੀਕ ਤਰ੍ਹਾਂ ਲਿਖਾਂਗੇ।',
    tooLong: 'ਤੁਹਾਡੀ ਗੱਲ 20,000 ਅੱਖਰਾਂ ਤੱਕ ਪਹੁੰਚ ਗਈ ਹੈ, SpeakFIR ਇੰਨਾ ਹੀ ਲੈ ਸਕਦਾ ਹੈ। ਅੱਗੇ ਵਧੋ: ਸਵਾਲ ਬਾਕੀ ਗੱਲਾਂ ਪੂਰੀਆਂ ਕਰ ਦੇਣਗੇ।',
  },
  ur: {
    offTopic: 'یہ آپ کے ساتھ پیش آنے والا کوئی واقعہ نہیں لگتا۔ SpeakFIR صرف پولیس شکایت تیار کرنے میں مدد کرتا ہے۔ بتائیں کیا ہوا، کہاں اور کب، ہم اسے ٹھیک سے لکھ دیں گے۔',
    tooLong: 'آپ کی بات 20,000 حروف تک پہنچ گئی ہے، SpeakFIR اتنا ہی لے سکتا ہے۔ آگے بڑھیں: سوالات باقی تفصیلات پوری کر دیں گے۔',
  },
};
