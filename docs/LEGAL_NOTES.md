# Legal notes

SpeakFIR **prepares** the information for a police complaint. It does not file anything, it does not give legal advice, and it does not decide which offence applies. The police register the FIR (First Information Report) and decide the sections. These notes record what the app says about the law and where each statement comes from.

Checked on 30 November 2026.

## Sources

| Source | Used for |
|---|---|
| **Bharatiya Nagarik Suraksha Sanhita, 2023 (BNSS)**, Act No. 46 of 2023, *Gazette of India Extraordinary*, Part II Section 1, 25 December 2023 (CG-DL-E-25122023-250884). Read from the Gazette copy hosted by [PRS Legislative Research](https://prsindia.org/files/bills_acts/bills_parliament/2023/The%20Bharatiya%20Nagarik%20Suraksha%20Sanhita,%202023.pdf). The [India Code entry](https://indiacode.nic.in/handle/123456789/20099) is the official repository; its PDF could not be downloaded by script. | Sections 173 and 175 |
| **Bharatiya Nyaya Sanhita, 2023 (BNS)**, Act No. 45 of 2023, *Gazette of India Extraordinary*, 25 December 2023 (CG-DL-E-25122023-250883), [PRS copy](https://prsindia.org/files/bills_acts/bills_parliament/2023/The%20Bharatiya%20Nyaya%20Sanhita,%202023.pdf). Official entry: [India Code](https://www.indiacode.nic.in/handle/123456789/20062). | Offence sections |
| Ministry of Home Affairs notifications S.O. 848(E) (BNSS) and S.O. 850(E) (BNS), 23 February 2024, appointing 1 July 2024 as the commencement date; summarised in the [PIB release](https://pib.gov.in/PressReleasePage.aspx?PRID=2039055). | Start date |
| Ministry of Home Affairs and Department of Telecommunications material on the National Cyber Crime Reporting Portal and helpline 1930 ([DoT notice](https://dot.gov.in/accessservices/switching-over-new-shorter-code-1930-ministry-home-affairs-government-india-national)); Ministry of Women and Child Development material on Women Helpline 181 ([myScheme](https://www.myscheme.gov.in/schemes/whl-181)). | Helplines |

## The points in the brief, checked

| Statement in the brief | What the official text says | Result |
|---|---|---|
| From 1 July 2024 the BNSS replaced the CrPC and the BNS replaced the IPC. | Both came into force on 1 July 2024 by the notifications above. (The Bharatiya Sakshya Adhiniyam replaced the Evidence Act on the same day. One BNS provision, section 106(2), was not brought into force.) | Correct |
| BNSS section 173 (formerly CrPC 154) covers FIRs for cognizable offences. | Section 173 is headed "Information in cognizable cases" and is the successor of CrPC section 154. | Correct |
| Zero FIR: information can be given at any police station, wherever the offence happened. | 173(1): "Every information relating to the commission of a cognizable offence, irrespective of the area where the offence is committed, may be given orally or by electronic communication to an officer in charge of a police station." | Correct |
| Electronic information is taken on record once the informant signs it within three days. | 173(1)(ii): if given "by electronic communication, it shall be taken on record by him on being signed within three days by the person giving it". | Correct |
| The informant gets a free copy of the FIR. | 173(2): a copy of the information as recorded "shall be given forthwith, free of cost, to the informant or the victim". | Correct, with a nuance: the right belongs to the informant **or the victim**, and the copy is due at once ("forthwith"). The app says both. |
| For certain offences against women, a woman police officer records the information. | 173(1), first proviso: when the information is given **by the woman** against whom an offence under BNS sections 64 to 71, 74 to 79 or 124 is alleged, it "shall be recorded, by a woman police officer or any woman officer". | Correct, with a nuance: it applies when the woman herself gives the information, and "any woman officer" also qualifies. Sections 64 to 71 cover rape and related offences, 74 to 79 cover assault on modesty, sexual harassment, disrobing, voyeurism, stalking and insult to modesty, and 124 covers acid attacks. The app lists these in plain words. |
| If the police refuse, go to the Superintendent of Police (173(4)) and the Magistrate (175(3)). | 173(4): a person aggrieved by a refusal to record the information may send its substance, in writing and by post, to the Superintendent of Police, "failing which such aggrieved person may make an application to the Magistrate". 175(3): a Magistrate may order an investigation "after considering the application supported by an affidavit made under sub-section (4) of section 173". | Correct, with a nuance: the application to the Magistrate must be **supported by an affidavit**. The app says so. |

**The "Police refused my FIR?" email** (`shared/spEmail.ts`) cites only 173(4) (the request to the SP), 173(2) (the free copy) and 175(3) (the Magistrate, with an affidavit). 173(4) speaks of sending the substance "in writing and by post", so the app also tells the person to post a printed copy and keep the receipt; the email is the quick first step, not a replacement. The email keeps the complainant's own words for the incident; in AI mode only the reported words of the police are tidied into English, and a rewrite that brings in a legal reference is thrown away.

Also relevant, and mentioned in the README rather than the app: **173(3)**. For offences punishable with three years or more but less than seven years, the officer in charge may, with permission from a Deputy Superintendent of Police, hold a preliminary enquiry of up to 14 days before proceeding. This can explain a delay.

## Offence sections SpeakFIR may suggest

Suggestions come only from this list, at most three, each labelled "Suggested sections – for the police to confirm". Every number below was checked against the BNS Gazette text. The brief did not give section numbers, so there was nothing to correct. The punishment sub-section is shown because FIRs often cite it.

| Offence | BNS section | Definition and punishment in the Act |
|---|---|---|
| Theft | 303 | 303(1) defines theft; 303(2) punishment |
| Snatching | 304 | 304(1) "Theft is snatching if…"; 304(2) punishment |
| Robbery | 309 | 309(1) to (3) define robbery; 309(4) punishment |
| Voluntarily causing hurt | 115 | 115(1) definition; 115(2) punishment (hurt itself is defined in 114) |
| Criminal intimidation | 351 | 351(1) definition; 351(2) punishment; 351(3) threats of death or grievous hurt |
| Cheating, including online fraud | 318 | 318(1) definition; 318(4) cheating and dishonestly inducing delivery of property |
| Sexual harassment | 75 | 75(1) acts; 75(2) and 75(3) punishment |
| Stalking | 78 | 78(1) definition; 78(2) punishment |
| Assault or criminal force on a woman with intent to outrage her modesty | 74 | Single section |
| Cruelty by husband or relatives of husband | 85 | "Cruelty" is defined in section 86 |
| Criminal trespass | 329 | 329(1) and (2) define it; 329(3) criminal trespass, 329(4) house-trespass |
| Mischief (damage to property) | 324 | 324(1) definition; 324(2) onward punishment by loss |

How the suggestions are chosen:
- **Basic mode** matches English, Hinglish and Hindi keywords. Some overlaps are removed: a robbery already includes the theft, and a snatching is a kind of theft. Each suggestion quotes the words that triggered it, so the police can see why.
- **AI mode:** the model may only pick ids from this list. The server maps each id to its section and title, so a section outside the list can never appear.
- **Online fraud** may also fall under the Information Technology Act, 2000 (for example sections 66C and 66D). Those are outside the curated list, so SpeakFIR does not suggest them.

## Helplines

- **112:** the Emergency Response Support System number for police, fire and ambulance.
- **181:** the Women Helpline under the Sambal component of Mission Shakti. It is run by the states; a 2024 Rajya Sabha reply recorded that West Bengal does not run it. The app therefore says "in most states".
- **1930:** the national cyber crime helpline, with the National Cyber Crime Reporting Portal at [cybercrime.gov.in](https://cybercrime.gov.in), run under the Indian Cyber Crime Coordination Centre.

## State police websites

`src/portals.ts` holds a small static list of state and union territory police sites, as the brief asked. Every link in the app is marked "verify before use".

**Answered on 30 November 2026** from the build machine's network:

| States and union territories | Site |
|---|---|
| Andhra Pradesh | citizen.appolice.gov.in |
| Arunachal Pradesh | arunpol.nic.in |
| Assam | police.assam.gov.in |
| Chandigarh | redirected to portal.chandigarhpolice.gov.in |
| Chhattisgarh | cgpolice.gov.in |
| Delhi | delhipolice.gov.in |
| Goa | citizen.goapolice.gov.in |
| Gujarat | gujhome.gujarat.gov.in |
| Haryana | haryanapolice.gov.in |
| Jammu and Kashmir | jkpolice.gov.in |
| Jharkhand | jhpolice.gov.in |
| Karnataka | ksp.karnataka.gov.in |
| Kerala | thuna.keralapolice.gov.in |
| Ladakh | police.ladakh.gov.in |
| Madhya Pradesh | citizen.mppolice.gov.in |
| Maharashtra | citizen.mahapolice.gov.in |
| Meghalaya | megpolice.gov.in |
| Mizoram | police.mizoram.gov.in |
| Odisha | citizenportal-op.gov.in |
| Puducherry | police.py.gov.in |
| Punjab | redirected to saanjh.punjabpolice.gov.in |
| Sikkim | police.sikkim.gov.in |
| Telangana | tspolice.gov.in |
| Uttarakhand | uttarakhandpolice.uk.gov.in |
| West Bengal | wbpolice.gov.in |
| National | digitalpolice.gov.in |
| National | cybercrime.gov.in |

**Did not answer** from that network: Andaman and Nicobar Islands, Bihar, Himachal Pradesh, Manipur, Nagaland, Rajasthan, Tamil Nadu, Tripura and Uttar Pradesh. Some Indian government sites block traffic from outside India, so this does not mean the addresses are wrong, but check them first.

Lakshadweep, and Dadra and Nagar Haveli and Daman and Diu, point to the national Digital Police portal.

## What the app says about itself

The disclaimer appears on the start screen, at the foot of every printed complaint and in the README. The rights card adds that it is general information about the law, not legal advice for your case.

> SpeakFIR prepares your complaint. It does not file it and it is not legal advice. The police register the FIR.
