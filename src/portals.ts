/**
 * State and union territory police websites, for online complaints and FIR copies.
 * A small static list: addresses change, so the app marks every link "verify before use".
 * Checked on 30 November 2026; see docs/LEGAL_NOTES.md for which ones answered.
 */
export const PORTALS: [string, string][] = [
  ['Andaman and Nicobar Islands', 'https://police.andaman.gov.in/'],
  ['Andhra Pradesh', 'https://citizen.appolice.gov.in/'],
  ['Arunachal Pradesh', 'https://arunpol.nic.in/'],
  ['Assam', 'https://police.assam.gov.in/'],
  ['Bihar', 'https://biharpolice.bih.nic.in/'],
  ['Chandigarh', 'https://chandigarhpolice.gov.in/'],
  ['Chhattisgarh', 'https://cgpolice.gov.in/'],
  ['Dadra and Nagar Haveli and Daman and Diu', 'https://digitalpolice.gov.in/'],
  ['Delhi', 'https://delhipolice.gov.in/'],
  ['Goa', 'https://citizen.goapolice.gov.in/'],
  ['Gujarat', 'https://gujhome.gujarat.gov.in/'],
  ['Haryana', 'https://haryanapolice.gov.in/'],
  ['Himachal Pradesh', 'https://hppolice.gov.in/'],
  ['Jammu and Kashmir', 'https://jkpolice.gov.in/'],
  ['Jharkhand', 'https://jhpolice.gov.in/'],
  ['Karnataka', 'https://ksp.karnataka.gov.in/'],
  ['Kerala', 'https://thuna.keralapolice.gov.in/'],
  ['Ladakh', 'https://police.ladakh.gov.in/'],
  ['Lakshadweep', 'https://digitalpolice.gov.in/'],
  ['Madhya Pradesh', 'https://citizen.mppolice.gov.in/'],
  ['Maharashtra', 'https://citizen.mahapolice.gov.in/'],
  ['Manipur', 'https://manipurpolice.gov.in/'],
  ['Meghalaya', 'https://megpolice.gov.in/'],
  ['Mizoram', 'https://police.mizoram.gov.in/'],
  ['Nagaland', 'https://police.nagaland.gov.in/'],
  ['Odisha', 'https://citizenportal-op.gov.in/'],
  ['Puducherry', 'https://police.py.gov.in/'],
  ['Punjab', 'https://ppsaanjh.in/'],
  ['Rajasthan', 'https://police.rajasthan.gov.in/'],
  ['Sikkim', 'https://police.sikkim.gov.in/'],
  ['Tamil Nadu', 'https://eservices.tnpolice.gov.in/'],
  ['Telangana', 'https://www.tspolice.gov.in/'],
  ['Tripura', 'https://tripurapolice.gov.in/'],
  ['Uttar Pradesh', 'https://uppolice.gov.in/'],
  ['Uttarakhand', 'https://uttarakhandpolice.uk.gov.in/'],
  ['West Bengal', 'https://wbpolice.gov.in/'],
];

export const NATIONAL_PORTAL = 'https://digitalpolice.gov.in/';
export const CYBER_PORTAL = 'https://cybercrime.gov.in/';

// No official One Stop Centre address is recorded in the docs, so this is a web search for the official page, not a guessed URL.
export const OSC_SEARCH = `https://www.google.com/search?q=${encodeURIComponent('One Stop Centre Sakhi Ministry of Women and Child Development official')}`;
