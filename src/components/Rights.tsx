import { motion, useReducedMotion } from 'motion/react';
import type { Complaint } from '../../shared/schema.ts';
import { CYBER_PORTAL, NATIONAL_PORTAL, OSC_SEARCH, PORTALS } from '../portals.ts';
import { fill, safe } from '../i18n.ts';
import { helpNumbers } from '../../shared/safe.ts';
import { Icon } from './Icons.tsx';

/** Checked against the Bharatiya Nagarik Suraksha Sanhita, 2023 as published in the Gazette (Act 46 of 2023). */
export const RIGHTS = [
  {
    title: 'Any police station must take it',
    text: 'You can give the information at any police station, whatever area it happened in. This is often called a Zero FIR.',
    law: 'BNSS section 173(1)',
  },
  {
    title: 'Sign within 3 days if you report online',
    text: 'Information sent by email or another electronic way is taken on record once you sign it within 3 days.',
    law: 'BNSS section 173(1)(ii)',
  },
  {
    title: 'A free copy, straight away',
    text: 'You, or the victim, must be given a copy of the recorded information at once, free of cost.',
    law: 'BNSS section 173(2)',
  },
  {
    title: 'A woman officer for women',
    text: 'When a woman reports rape or another sexual offence, sexual harassment, stalking, voyeurism, an assault on her modesty or an acid attack, a woman police officer or woman officer records it.',
    law: 'BNSS section 173(1), first proviso',
  },
  {
    title: 'If the police refuse',
    text: 'Send the substance of your complaint in writing, by post, to the Superintendent of Police. If that does not help, you can apply to the Magistrate, with an affidavit.',
    law: 'BNSS sections 173(4) and 175(3)',
  },
];

export function RightsCard() {
  return (
    <section aria-labelledby="rights" className="print-doc border-t border-ink/10 px-6 py-8 sm:px-12 sm:py-10 print:border-0">
      <h2 id="rights" className="display flex items-center gap-2 text-2xl">
        <Icon name="shield" className="text-link" />
        Your rights
      </h2>
      <ul className="mt-4 flex flex-col gap-4">
        {RIGHTS.map((r) => (
          <li key={r.title} className="break-inside-avoid">
            <p className="font-semibold">{r.title}</p>
            <p className="text-ink-2">{r.text}</p>
            <p className="tabular text-sm text-link">{r.law}</p>
          </li>
        ))}
      </ul>
      <p className="mt-5 border-t border-desk pt-4 text-sm text-ink-2">
        This is general information about the law, not legal advice for your case.
      </p>
    </section>
  );
}

/** Shown when the complaint involves a woman, or was made in discreet mode. */
export function WomenRights() {
  return (
    <section aria-labelledby="women-rights" className="glass rounded-[1.375rem] px-5 py-6 print:hidden">
      <h2 id="women-rights" className="display flex items-center gap-2 text-xl">
        <Icon name="shield" className="shrink-0 text-haldi" />
        {safe.womenTitle}
      </h2>
      <ul className="mt-3 flex flex-col gap-3.5">
        {safe.womenRights.map((r) => (
          <li key={r.title} className="text-base">
            <p className="font-semibold text-chalk">{r.title}</p>
            <p className="text-muted">{r.text}</p>
            {r.law && <p className="tabular text-sm text-haldi">{r.law}</p>}
          </li>
        ))}
      </ul>
      <p className="mt-4 border-t border-chalk/10 pt-3 text-sm text-muted">{safe.womenNote}</p>
    </section>
  );
}

/** One-tap calls for this complaint, and the way to a One Stop Centre. Shown with the women's rights card. */
export function DirectHelp({ cyber }: { cyber: boolean }) {
  return (
    <section aria-labelledby="help-now" className="glass rounded-[1.375rem] px-5 py-6 print:hidden">
      <h2 id="help-now" className="display text-xl">
        {safe.helpTitle}
      </h2>
      <ul className="mt-3 flex flex-col gap-2.5">
        {helpNumbers(true, cyber).map((n) => (
          <li key={n}>
            <a
              href={`tel:${n}`}
              aria-label={`${fill(safe.helpCall, { n })}: ${safe.helpLines[n]}`}
              className={`flex min-h-14 items-center gap-3 rounded-full px-5 py-2 ${n === '112' ? 'bg-sindoor text-white hover:brightness-110' : 'bg-chalk text-neel hover:bg-white'}`}
            >
              <Icon name="phone" size={22} className="shrink-0" />
              <span className="tabular display text-2xl" style={{ fontStretch: '100%' }}>
                {n}
              </span>
              <span className="text-base leading-tight font-medium">{safe.helpLines[n]}</span>
            </a>
          </li>
        ))}
      </ul>
      <a
        href={OSC_SEARCH}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 inline-flex min-h-12 items-center gap-2 font-semibold text-chalk underline underline-offset-4"
      >
        {safe.oscLink}
        <Icon name="external" size={18} className="shrink-0" />
      </a>
      <p className="text-sm text-muted">{safe.oscHint}</p>
    </section>
  );
}

/** What to do next, adjusted to this complaint. */
export function nextSteps(c: Complaint) {
  const ids = new Set(c.offences.map((o) => o.id));
  const hurt = c.injuries.trim() && !/^no injuries/i.test(c.injuries.trim());
  const steps = [
    'Go to the nearest police station, or any police station. Take this complaint, printed or on your phone, and an ID if you have one.',
    'Ask them to register an FIR. Read the FIR, or have it read to you, before you sign it or give your thumb impression.',
    'Collect your free copy of the FIR and write down the FIR number.',
  ];
  if (hurt) steps.push('See a doctor for your injuries and keep the medical papers. Ask the police about a medical examination.');
  if (ids.has('cheating')) steps.push('For online fraud, call 1930 or report at cybercrime.gov.in as soon as you can. A quick report can help stop the money.');
  steps.push(
    'Keep your evidence safe: do not delete messages, photos or call records. Ask nearby shops to keep any CCTV recording, because it is often kept only for a short time.',
    'If you report online or by email, go and sign it at the police station within 3 days.',
    'If the police refuse to register it, write to the Superintendent of Police and keep a copy of your letter.',
  );
  return steps;
}

export function NextSteps({ steps, done, onToggle }: { steps: string[]; done: string[]; onToggle: (id: string) => void }) {
  return (
    <section aria-labelledby="next" className="glass rounded-[1.375rem] px-5 py-6 print:hidden">
      <h2 id="next" className="display text-xl">
        Next steps
      </h2>
      <p className="mt-1 text-base text-muted">Tick each one off as you go. This list stays on this device.</p>
      <ul className="mt-3 flex flex-col">
        {steps.map((s, i) => {
          const id = String(i);
          return (
            <li key={id}>
              <label className="-mx-2 flex min-h-12 cursor-pointer gap-3 rounded-lg px-2 py-2.5 text-base hover:bg-neel-hover/50 has-focus-visible:outline-3 has-focus-visible:outline-haldi">
                <input type="checkbox" checked={done.includes(id)} onChange={() => onToggle(id)} className="sr-only" />
                <Tick on={done.includes(id)} />
                <span className={done.includes(id) ? 'text-muted line-through decoration-muted/60' : ''}>{s}</span>
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * A tick drawn the way the threshold line is: it loops round a turmeric dot, then lifts into a tick (450 ms).
 * Unticked, it is a quiet ring. With reduced motion the tick is simply there.
 */
function Tick({ on }: { on: boolean }) {
  const reduce = useReducedMotion();
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="mt-0.5 shrink-0">
      <rect x="1.5" y="1.5" width="21" height="21" rx="7" stroke="var(--color-muted)" strokeOpacity={on ? 0.25 : 0.7} strokeWidth="1.5" />
      {on && (
        <>
          <motion.path
            d="M4.5 13.5c2.2 0 3.6-1 3.6-2.6a1.8 1.8 0 0 0-3.6 0c0 2.4 2.6 4.6 4.6 6.6L19.5 6"
            stroke="var(--color-haldi)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={reduce ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          />
          <motion.circle cx="6.3" cy="10.9" r="1.1" fill="var(--color-haldi)" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15 }} />
        </>
      )}
    </svg>
  );
}

export function Helplines({ cyber }: { cyber: boolean }) {
  const lines = [
    { n: '112', what: 'Emergency: police, fire, ambulance' },
    { n: '181', what: 'Women Helpline, in most states' },
    { n: '1930', what: 'Cyber fraud helpline' },
  ];
  return (
    <section aria-labelledby="help" className="glass rounded-[1.375rem] px-5 py-6 print:hidden">
      <h2 id="help" className="display text-xl">
        Helplines
      </h2>
      {/* One tap calls. The number leads, set large; 112 keeps its emergency red. */}
      <ul className="mt-2 flex flex-col">
        {lines.map((l) => (
          <li key={l.n} className="border-t border-chalk/10 first:border-t-0">
            <a
              href={`tel:${l.n}`}
              className={`-mx-2 flex min-h-14 items-center gap-4 rounded-lg px-2 py-2 hover:bg-neel-hover/50 ${l.n === '1930' && cyber ? 'bg-haldi/15' : ''}`}
            >
              {/* 112 keeps its sindoor, as a solid chip: sindoor text would not read on indigo. */}
              <span className="w-16 shrink-0">
                <span
                  className={`tabular display text-2xl ${l.n === '112' ? '-ms-2 rounded-lg bg-sindoor px-2 text-white' : 'text-chalk'}`}
                  style={{ fontStretch: '100%' }}
                >
                  {l.n}
                </span>
              </span>
              <span className="text-base text-muted">{l.what}</span>
              <Icon name="phone" size={20} className="ml-auto shrink-0 text-chalk" />
            </a>
          </li>
        ))}
      </ul>
      {cyber && (
        <p className="mt-3 text-base">
          Report online fraud at{' '}
          <a href={CYBER_PORTAL} target="_blank" rel="noopener noreferrer" className="font-medium text-chalk underline underline-offset-4">
            cybercrime.gov.in
          </a>
          .
        </p>
      )}
    </section>
  );
}

export function StatePortal({ state, onState }: { state?: string; onState: (s: string) => void }) {
  const url = PORTALS.find(([s]) => s === state)?.[1];
  return (
    <section aria-labelledby="portal" className="glass rounded-[1.375rem] px-5 py-6 print:hidden">
      <h2 id="portal" className="display text-xl">
        Your state’s police website
      </h2>
      <p className="mt-1 text-base text-muted">
        Many states let you report some offences online and download your FIR copy. Addresses change: verify before use.
      </p>
      <label className="mt-4 flex flex-col gap-1 text-base text-muted">
        State or union territory
        <select
          name="state"
          value={state ?? ''}
          onChange={(e) => onState(e.target.value)}
          className="min-h-12 rounded-[var(--radius-field)] bg-neel-deep/45 px-3 text-lg text-chalk ring-1 ring-chalk/15"
        >
          <option value="">Choose…</option>
          {PORTALS.map(([s]) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      {url && (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-full px-1 font-semibold text-chalk underline underline-offset-4"
        >
          Open {state} police website
          <Icon name="external" size={18} />
        </a>
      )}
      <p className="mt-3 text-sm text-muted">
        Not sure? Try the national{' '}
        <a href={NATIONAL_PORTAL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center text-chalk underline underline-offset-4">
          Digital Police portal
        </a>
        .
      </p>
    </section>
  );
}
