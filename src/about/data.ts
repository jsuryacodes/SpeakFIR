// The "Why this can't wait" data story on /about. Every figure here comes from finale-deck/05-data-story-timeline.md
// with its source. Do not add, round or invent figures; anything marked `estimate` must say so on the page.

export type Source = { label: string; url: string };

const S = {
  ncrb2023: { label: 'NCRB Crime in India 2023, via ThePrint', url: 'https://theprint.in/india/crime-rate-up-by-7-2-in-2023-thefts-traffic-violations-on-rise-ncrb-report/2754296' },
  chri: { label: 'CHRI, Crime Victimisation and Safety Perception (2015)', url: 'https://www.humanrightsinitiative.org/download/1461662128Crime%20Victimisation_Soft%20File_distribution.pdf' },
  nfhs5: { label: 'NFHS-5, as reported by The Swaddle', url: 'https://theswaddle.com/less-than-2-of-gender-based-violence-survivors-seek-medical-help-finds-nfhs-survey' },
  mhaCyber: { label: 'MHA cyber fraud figures, via Scroll', url: 'https://scroll.in/latest/1084796/indians-lost-rs-22845-crore-to-cyber-fraud-in-2024-a-206-rise-from-previous-year-centre' },
  factly: { label: 'Factly, crimes against women 2014–2022', url: 'https://factly.in/data-the-number-of-reported-crimes-against-women-increased-by-over-30-between-2014-2022' },
  statesman: { label: 'The Statesman, NCRB 2021', url: 'https://www.thestatesman.com/india/significant-rise-crime-women-children-2021-ncrb-data-1503105444.html' },
  drishti2022: { label: 'Drishti IAS, NCRB Crime in India 2022', url: 'https://www.drishtiias.com/daily-updates/daily-news-analysis/ncrbs-crime-in-india-2022-report/print_manually' },
  drishti2024: { label: 'Drishti IAS, NCRB Crime in India 2024', url: 'https://www.drishtiias.com/daily-updates/daily-news-analysis/ncrbs-crime-in-india-2024-report/print_manually' },
  newsMinute: { label: 'The News Minute, NCRB cyber crime cases', url: 'https://www.thenewsminute.com/news/cybercrime-soars-by-31-in-india-karnataka-tops-with-21889-cases' },
  census: { label: 'Census 2011, Multilingualism in India (Wikipedia)', url: 'https://en.wikipedia.org/wiki/Multilingualism_in_India' },
  plfs: { label: 'PLFS 2023-24 literacy, via Millennium Post', url: 'https://www.millenniumpost.in/big-stories/literacy-rate-up-from-74-to-809-in-13-years-626544' },
  iamai: { label: 'IAMAI internet report 2025, via YourStory', url: 'https://yourstory.com/2026/01/indias-internet-user-base-crosses-950-million-2025-iamai-report' },
  tongues: { label: 'Census 2011 mother tongues, via Gulf News', url: 'https://gulfnews.com/amp/story/world%2Fasia%2Findia%2Fcensus-more-than-19500-languages-spoken-in-india-as-mother-tongues-1.2244791' },
  claa2013: { label: 'Criminal Law (Amendment) Act, 2013 (Wikipedia)', url: 'https://en.wikipedia.org/wiki/Criminal_Law_(Amendment)_Act,_2013' },
  zeroFir: { label: 'LawSikho, Zero FIR under BNSS', url: 'https://lawsikho.com/blog/zero-fir-under-bnss/' },
  ipc166a: { label: 'LatestLaws, IPC section 166A', url: 'https://www.latestlaws.com/bare-acts/central-acts-rules/ipc-section-166a-punishment-for-non-recording-of-information-/' },
  lalita: { label: 'Supreme Court of India, Lalita Kumari judgment (2013)', url: 'https://api.sci.gov.in/jonew/judis/39112.pdf' },
  backlog: { label: 'Madhyamam, cases pending in Indian courts', url: 'https://madhyamamonline.com/amp/india/judicial-backlog-mounts-529-crore-cases-pending-indian-courts-1432099' },
  newLaws: { label: 'ThePrint, two years of the new criminal laws', url: 'https://theprint.in/india/2-years-since-new-criminal-laws/2974150/' },
} satisfies Record<string, Source>;

export type Stat = { value: string; text: string; estimate?: boolean; sources: Source[] };

export const STATS: Stat[] = [
  { value: '17,000', text: 'crimes registered every day in India (62.4 lakh in 2023).', sources: [S.ncrb2023] },
  { value: '1 in 4', text: 'crimes in Delhi and Mumbai that ever became an FIR (47% reported × 48% got an FIR).', estimate: true, sources: [S.chri] },
  { value: '77%', text: 'of women facing violence never told anyone (NFHS-5, as reported).', sources: [S.nfhs5] },
  { value: '₹22,845 cr', text: 'lost to cyber fraud in 2024, 3× the year before.', sources: [S.mhaCyber] },
];

/** Chart 1. 2016–2018 are missing on purpose: the chart draws a dashed gap, never a guess. */
export const WOMEN = {
  title: 'More crimes against women are on the record each year',
  unit: 'lakh',
  points: [
    [2014, 3.38], [2015, 3.27], [2019, 4.06], [2020, 3.72], [2021, 4.28], [2022, 4.45], [2023, 4.48], [2024, 4.41],
  ] as [number, number][],
  footnote: '2020: Covid lockdown. 2024: first year under the new BNS. Rising counts also mean more women are reporting.',
  sources: [S.factly, S.statesman, S.drishti2022, S.drishti2024],
};

/** Chart 2. No money-lost figure for 2022, so that bar is left out. */
export const CYBER = {
  title: 'Cyber fraud complaints more than doubled in two years, and the money lost tripled in one',
  complaints: [[2022, 10.3], [2023, 16], [2024, 22.6]] as [number, number][], // lakh complaints, national cyber portal
  lost: [[2023, 7465], [2024, 22845]] as [number, number][], // ₹ crore
  ncrbCases: [[2021, 52974], [2022, 65893], [2023, 86420]] as [number, number][],
  callout: 'NCRB registered about 1.01 lakh cyber crime cases in 2024 against 22.6 lakh complaints (estimate: most complaints never became a case; the two counts are defined differently).',
  sources: [S.mhaCyber, S.newsMinute],
};

/** Chart 3. Out of 100 crimes in Delhi (CHRI 2015). `fir` of 23 is an estimate. */
export const FUNNEL = {
  title: 'Out of 100 crimes in Delhi, about 23 become an FIR',
  rows: [
    { name: 'All crimes, Delhi', reported: 47, fir: 23, firEstimate: true },
    { name: 'Sexual harassment, Delhi', reported: 7.5, fir: 0, firEstimate: false },
  ],
  sources: [S.chri],
};

/** Chart 4. Shares of people, in percent. Internet users are a count, so they are shown beside the bars. */
export const LANGUAGE = {
  title: 'More of India can speak into a phone than can write a formal complaint in English',
  bars: [
    { label: 'Speak any English', value: 10.6, note: 'Census 2011', sources: [S.census] },
    { label: 'Women who can read', value: 74.6, note: 'PLFS 2023-24', sources: [S.plfs] },
    { label: 'Rural literacy', value: 77.5, note: 'PLFS 2023-24', sources: [S.plfs] },
  ],
  internet: { text: 'Internet users: 958 million, 57% rural', note: 'IAMAI 2025', sources: [S.iamai] },
  tongues: { text: '19,569 mother tongues, 121 languages', note: 'Census 2011', sources: [S.tongues] },
  sources: [S.census, S.plfs, S.iamai, S.tongues],
};

export type Milestone = { when: string; what: string; why: string; sources: Source[]; final?: boolean };

export const TIMELINE: Milestone[] = [
  { when: '2011', what: 'Census: 121 languages, 10.6% speak English, female literacy 65.5%.', why: 'Few people can write a complaint in English.', sources: [S.census, S.tongues] },
  { when: '16 Dec 2012', what: 'Nirbhaya case; Justice Verma Committee formed.', why: 'The country asked why reporting a crime was so hard.', sources: [S.claa2013] },
  { when: '23 Jan 2013', what: 'Verma Committee: police must not refuse to register cases; the idea of Zero FIR.', why: 'Refusal at the station was named as the problem.', sources: [S.zeroFir] },
  { when: 'Apr 2013', what: 'Criminal Law (Amendment) Act: failing to record a complaint of specified crimes against women becomes punishable (IPC 166A).', why: 'Turning a complaint away became an offence in itself.', sources: [S.ipc166a] },
  { when: '12 Nov 2013', what: 'Supreme Court, Lalita Kumari: registering an FIR is mandatory for a cognizable offence.', why: 'The highest court said registration is a duty, not a favour.', sources: [S.lalita] },
  { when: '2015', what: 'CHRI survey of 11,000 homes: only about 1 crime in 4 became an FIR.', why: 'Even after the law changed, most crimes never reached the record.', sources: [S.chri] },
  { when: '2019–21', what: 'NFHS-5: about 77% of women facing violence told no one.', why: 'Most never even start the complaint.', sources: [S.nfhs5] },
  { when: '2023', what: '62.4 lakh crimes; cyber crime up 31%.', why: 'More crimes, and new kinds, for the same paper process.', sources: [S.ncrb2023, S.newsMinute] },
  { when: '1 Jul 2024', what: 'BNSS 173: Zero FIR and e-FIR in law; complaints can start electronically.', why: 'A complaint no longer has to begin on paper at the station.', sources: [S.zeroFir] },
  { when: '2024', what: '₹22,845 crore lost to cyber fraud; 22.6 lakh complaints.', why: 'Every one of those people had to write it all down.', sources: [S.mhaCyber] },
  { when: 'Jul 2025', what: '5.29 crore cases pending in courts.', why: 'A clear complaint from the start saves time later.', sources: [S.backlog] },
  { when: 'Jun 2026', what: '74.41 lakh FIRs under the new laws, police systems in 23 languages.', why: 'The systems now speak more languages. The paper still has to be written.', sources: [S.newLaws] },
  { when: '2026', what: 'SpeakFIR: say it in your language, walk in with a complaint they can’t send back.', why: '', sources: [], final: true },
];

export const CLOSING = 'The law has said ‘register every FIR’ since 2013. What still stands in the way is the paper. SpeakFIR fixes the paper.';

/** Every source once, in the order it first appears on the page; charts and cards cite them by number. */
export const SOURCES: Source[] = [
  ...new Set(
    [...STATS, FUNNEL, WOMEN, CYBER, LANGUAGE, ...TIMELINE].flatMap((x) => x.sources),
  ),
];
export const sourceNo = (s: Source) => SOURCES.indexOf(s) + 1;
