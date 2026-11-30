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
