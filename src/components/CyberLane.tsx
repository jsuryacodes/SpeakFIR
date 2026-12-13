import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ASK_KEYS, cyberPack, declined, packText, type AskKey, type Cyber, type CyberExtra } from '../../shared/cyber.ts';
import type { Complaint } from '../../shared/schema.ts';
import { cyberUi } from '../i18n-cyber.ts';
import { langById, ui, type LangId } from '../i18n.ts';
import { CYBER_PORTAL } from '../portals.ts';
import { appendText } from '../screens/Story.tsx';
import { canListen, type Listener } from '../speech.ts';
import { voiceOf, type HandsFree } from '../useHandsFree.ts';
import { Icon } from './Icons.tsx';

const PLACEHOLDER: Record<AskKey, string> = { txn: 'UTR or reference number', bank: 'Bank or wallet name', upi: 'UPI ID or phone number' };

/**
 * The cyber-crime fast lane: a "Cyber crime detected" card, and behind it the cyber complaint pack. The pack leads with
 * "Call 1930 now", then lists the details in the order cybercrime.gov.in asks for them, each with its own Copy button.
 * Everything is read from the person's words on this device. SpeakFIR opens the portal; it does not file anything.
 */
export function CyberLane({
  lang,
  cyber,
  complaint,
  story,
  said,
  extra,
  onExtra,
  listener,
  hf,
  open,
  onOpen,
  refNo,
  dark = false,
}: {
  lang: LangId;
  cyber: Cyber;
  complaint: Complaint;
  story: string;
  /** The person's answers to the follow-up questions. */
  said?: string[];
  /** Details added here: transaction ID, bank, UPI ID. */
  extra: CyberExtra;
  onExtra: (next: CyberExtra) => void;
  listener: Listener;
  hf: HandsFree;
  open: boolean;
  onOpen: (open: boolean) => void;
  refNo?: string;
  /** On the indigo ground (the letter screen) instead of the desk. */
  dark?: boolean;
}) {
  const L = langById(lang);
  const u = ui(lang);
  const c = cyberUi(lang);
  const t = { lang: L.tag, dir: L.rtl ? ('rtl' as const) : undefined };
  const dialog = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [voiceFor, setVoiceFor] = useState<AskKey | null>(null);
  const fields = cyberPack({ cyber, complaint, story, said, extra });
  // The voice loop and the microphone callbacks outlive renders, so they read the latest values from here.
  const now = useRef({ fields, extra, onExtra });
  now.current = { fields, extra, onExtra };

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  useEffect(() => {
    if (!listener.listening) setVoiceFor(null);
  }, [listener.listening]);

  const close = () => {
    listener.stop();
    onOpen(false);
  };

  const copy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      setTimeout(() => setCopied((was) => (was === id ? null : was)), 2500);
    } catch {
      /* Clipboard blocked: the text is on screen to select by hand. */
    }
  };

  const say = (k: AskKey) => {
    if (listener.listening) {
      const same = voiceFor === k;
      listener.stop();
      if (same) return;
    }
    setVoiceFor(k);
    void listener.start((heard) => now.current.onExtra({ ...now.current.extra, [k]: appendText(now.current.extra[k] ?? '', heard) }));
  };

  // Hands-free: once the pack is open, ask for each missing detail in turn (transaction ID, bank, UPI ID). "Skip",
  // "I don't know" or silence leaves it marked missing. Then point to 1930 and hand over to the buttons.
  useEffect(() => {
    if (!open || !hf.active) return;
    let alive = true;
    const live = () => alive && hf.isOn();
    const own = voiceOf(lang);
    const question: Record<AskKey, string> = { txn: c.qTxn, bank: c.qBank, upi: c.qUpi };
    void (async () => {
      const missing = new Set(now.current.fields.filter((f) => f.ask && f.missing).map((f) => f.ask));
      for (const k of ASK_KEYS.filter((x) => missing.has(x))) {
        await hf.say(question[k], own);
        if (!live()) return;
        let got = '';
        await hf.listen((heard) => (got = appendText(got, heard)), 1800);
        if (!live()) return;
        if (!declined(got)) now.current.onExtra({ ...now.current.extra, [k]: got });
      }
      await hf.say(c.ready, own);
      if (live()) hf.pause();
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, hf.active]);

  const primary = dark ? 'sheen relative bg-chalk text-neel hover:bg-white' : 'bg-link text-paper hover:bg-ink';
  const quiet = dark ? 'glass-pill text-chalk hover:bg-neel-hover' : 'text-link ring-1 ring-link/40 hover:bg-desk';
  const pill = 'glass-pill inline-flex min-h-14 items-center gap-2 rounded-full px-5 text-lg text-chalk hover:bg-neel-hover';

  return (
    <>
      <section
        aria-labelledby="cyber-title"
        className={`w-full text-left print:hidden ${dark ? 'glass rounded-[1.375rem] px-5 py-5' : 'rounded-[var(--radius-field)] bg-paper p-5 ring-1 ring-sindoor/35'}`}
      >
        <h2 id="cyber-title" {...t} className="display flex items-center gap-2 text-xl">
          <Icon name="shield" className={`shrink-0 ${dark ? 'text-haldi' : 'text-sindoor'}`} />
          {c.title}
        </h2>
        <p {...t} className={`mt-1 ${dark ? 'text-muted' : 'text-ink-2'}`}>
          {cyber.money ? c.fraud : c.other}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" onClick={() => onOpen(true)} {...t} className={`min-h-12 rounded-full px-5 font-semibold ${primary}`}>
            {c.prepare}
          </button>
          <a href="tel:1930" {...t} className={`inline-flex min-h-12 items-center gap-2 rounded-full px-4 font-semibold ${quiet}`}>
            <Icon name="phone" size={20} />
            {c.call}
          </a>
        </div>
      </section>

      {createPortal(
        // `sp-email`: while this dialog is open, only its paper goes to the printer (see the print rules in index.css).
        <dialog
          ref={dialog}
          onClose={close}
          aria-labelledby="cyber-pack"
          className="sp-email glass-strong m-auto w-[min(44rem,calc(100vw-1.5rem))] max-h-[92dvh] overflow-y-auto overscroll-contain rounded-[1.375rem] p-0 text-chalk backdrop:bg-neel-deep/75"
        >
          <div className="flex flex-col gap-5 p-5 sm:p-7">
            <div className="flex items-start gap-3 print:hidden">
              <h2 id="cyber-pack" {...t} className="display mr-auto text-2xl">
                {c.pack}
              </h2>
              <button type="button" onClick={close} aria-label={u.close} className="-mt-1 -mr-2 grid size-12 shrink-0 place-items-center rounded-full hover:bg-neel-hover">
                <Icon name="close" />
              </button>
            </div>

            <div className="flex flex-col gap-2 print:hidden">
              <a
                href="tel:1930"
                {...t}
                className="sheen relative inline-flex min-h-16 items-center justify-center gap-3 rounded-full bg-chalk px-6 text-2xl font-semibold text-neel hover:bg-white"
              >
                <Icon name="phone" size={28} />
                {c.call}
              </a>
              <p {...t} className="text-center text-base text-chalk">
                {cyber.money ? c.callLine : c.callLineOther}
              </p>
            </div>

            {/* Hands-free speaks behind this sheet's backdrop, so the line being said or heard is shown here too. */}
            {hf.active && (hf.caption || listener.interim) && (
              <p role="status" dir="auto" className="glass rounded-[var(--radius-field)] px-4 py-3 text-lg print:hidden">
                {listener.listening && listener.interim ? listener.interim : hf.caption}
              </p>
            )}

            <article lang="en-IN" className="paper print-doc px-5 py-6 text-ink sm:px-8">
              <h3 className="display text-xl">Cyber complaint</h3>
              <p className="mt-1 text-sm text-ink-2">
                Details for the National Cyber Crime Reporting Portal (cybercrime.gov.in), in the order it asks for them.
                {refNo ? ` SpeakFIR reference: ${refNo}.` : ''}
              </p>
              <p {...t} className="mt-2 text-base text-ink-2 print:hidden">
                {c.check}
              </p>
              <dl className="mt-3 flex flex-col">
                {fields.map((f) => (
                  <div key={f.id} data-field={f.id} className="break-inside-avoid border-t border-ink/10 py-3">
                    <dt className="flex min-h-10 flex-wrap items-center gap-x-2 text-base font-semibold text-ink-2">
                      {f.label}
                      {f.missing && (
                        <span {...t} className="rounded-full bg-check-bg px-2 py-0.5 text-[0.9375rem] font-medium text-check-ink">
                          {c.missing}
                        </span>
                      )}
                      {!f.missing && (
                        <button
                          type="button"
                          onClick={() => void copy(f.id, f.value)}
                          aria-label={`${c.copy}: ${f.label}`}
                          className="relative ml-auto inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[0.9375rem] font-medium text-link ring-1 ring-link/30 before:absolute before:inset-x-0 before:-inset-y-1.5 hover:bg-desk print:hidden"
                        >
                          <Icon name={copied === f.id ? 'check' : 'list'} size={16} />
                          <span {...t} aria-live="polite">
                            {copied === f.id ? u.spCopied : c.copy}
                          </span>
                        </button>
                      )}
                    </dt>
                    <dd dir="auto" translate="no" className={`whitespace-pre-line [overflow-wrap:anywhere] ${f.missing ? 'text-pencil' : 'text-lg'}`}>
                      {f.value || 'Not given'}
                    </dd>
                    {f.ask && (f.missing || extra[f.ask] !== undefined) && (
                      <div className="mt-2 flex items-center gap-2 print:hidden">
                        <input
                          name={`cyber-${f.ask}`}
                          aria-label={f.label}
                          placeholder={PLACEHOLDER[f.ask]}
                          dir="auto"
                          autoComplete="off"
                          autoCapitalize="off"
                          spellCheck={false}
                          value={extra[f.ask] ?? ''}
                          onChange={(e) => onExtra({ ...extra, [f.ask!]: e.target.value })}
                          className="min-h-12 w-full rounded-none border-b-2 border-ink-2 bg-transparent px-0 text-lg text-ink placeholder:text-pencil focus-visible:border-b-[3px] focus-visible:border-link focus-visible:bg-highlight/45 focus-visible:outline-none"
                        />
                        {canListen && (
                          <button
                            type="button"
                            onClick={() => say(f.ask!)}
                            aria-pressed={voiceFor === f.ask}
                            aria-label={`${u.sayIt}: ${f.label}`}
                            className={`grid size-12 shrink-0 place-items-center rounded-full ${voiceFor === f.ask ? 'bg-link text-paper' : 'text-link ring-1 ring-link/30 hover:bg-desk'}`}
                          >
                            <Icon name={voiceFor === f.ask ? 'stop' : 'mic'} size={20} />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </dl>
              <p className="mt-4 hidden border-t border-ink/10 pt-3 text-sm print:block">
                Prepared with SpeakFIR from the complainant’s own words. This is not a filed complaint: submit it yourself at cybercrime.gov.in, or call 1930.
              </p>
            </article>

            <p {...t} className="flex gap-3 text-base text-chalk print:hidden">
              <Icon name="info" size={20} className="mt-0.5 shrink-0 text-haldi" />
              <span>{c.note}</span>
            </p>
            <div className="flex flex-wrap gap-3 print:hidden">
              <a
                href={CYBER_PORTAL}
                target="_blank"
                rel="noopener noreferrer"
                {...t}
                className="sheen relative inline-flex min-h-14 flex-1 items-center justify-center gap-2 rounded-full bg-chalk px-6 text-lg font-semibold whitespace-nowrap text-neel hover:bg-white"
              >
                <Icon name="external" size={20} />
                {c.openPortal}
              </a>
              <button type="button" onClick={() => void copy('all', packText(fields))} {...t} className={pill}>
                <Icon name={copied === 'all' ? 'check' : 'list'} size={20} />
                <span aria-live="polite">{copied === 'all' ? u.spCopied : c.copyAll}</span>
              </button>
              <button type="button" onClick={() => print()} {...t} className={pill}>
                <Icon name="download" size={20} />
                {u.downloadPdf}
              </button>
            </div>
          </div>
        </dialog>,
        document.body,
      )}
    </>
  );
}
