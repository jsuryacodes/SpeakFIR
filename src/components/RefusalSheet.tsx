import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Complaint } from '../../shared/schema.ts';
import { mailto, spEmail, type Refusal } from '../../shared/spEmail.ts';
import { langById, ui, type LangId } from '../i18n.ts';
import { canListen, type Listener } from '../speech.ts';
import { appendText } from '../screens/Story.tsx';
import { Icon } from './Icons.tsx';

type Key = 'station' | 'date' | 'time' | 'officer' | 'said';
const today = () => new Intl.DateTimeFormat('en-IN', { dateStyle: 'long', timeZone: 'Asia/Kolkata' }).format(new Date());

/** Asks a polish of what the police said (AI mode). Any failure keeps the person's own words, silently. */
async function polish(text: string) {
  try {
    const r = await fetch('/api/polish', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text }),
      signal: AbortSignal.timeout(10_000),
    });
    const data = (await r.json()) as { text?: string | null };
    return data.text?.trim() || text;
  } catch {
    return text;
  }
}

/**
 * "Police refused my FIR?": four questions, then a formal email to the Superintendent of Police under BNSS 173(4).
 * Works fully offline; AI mode only tidies the English of what the police said.
 */
export function RefusalSheet({
  open,
  onClose,
  lang,
  listener,
  complaint,
  story,
  refNo,
  useAI,
}: {
  open: boolean;
  onClose: () => void;
  lang: LangId;
  listener: Listener;
  complaint?: Complaint;
  story?: string;
  refNo?: string;
  useAI: boolean;
}) {
  const L = langById(lang);
  const u = ui(lang);
  const t = { lang: L.tag, dir: L.rtl ? ('rtl' as const) : undefined };
  const dialog = useRef<HTMLDialogElement>(null);
  const [form, setForm] = useState<Refusal>(() => ({ station: '', date: today(), time: '', officer: '', said: '' }));
  const [email, setEmail] = useState<{ subject: string; body: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [voiceFor, setVoiceFor] = useState<Key | null>(null);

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
    onClose();
  };

  const say = (k: Key) => {
    if (listener.listening) {
      const same = voiceFor === k;
      listener.stop();
      if (same) return;
    }
    setVoiceFor(k);
    void listener.start((said) => setForm((f) => ({ ...f, [k]: k === 'date' || k === 'time' ? said : appendText(f[k] ?? '', said) })));
  };

  const write = async () => {
    listener.stop();
    setBusy(true);
    const said = form.said?.trim() && useAI ? await polish(form.said.trim()) : form.said;
    setEmail(spEmail({ refusal: { ...form, said }, complaint, story, ref: refNo }));
    setBusy(false);
  };

  const copy = async () => {
    if (!email) return;
    try {
      await navigator.clipboard.writeText(`Subject: ${email.subject}\n\n${email.body}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      /* Clipboard blocked: the text is on screen to select by hand. */
    }
  };

  const fields: { k: Key; label: string; long?: boolean }[] = [
    { k: 'station', label: u.spStation },
    { k: 'date', label: u.spDate },
    { k: 'time', label: u.spTime },
    { k: 'officer', label: u.spOfficer },
    { k: 'said', label: u.spSaid, long: true },
  ];
  const input =
    'w-full rounded-[var(--radius-field)] bg-neel-deep/45 px-4 py-3 text-lg text-chalk shadow-[inset_0_1px_3px_rgb(13_16_58/0.5)] placeholder:text-muted focus-visible:outline-3 focus-visible:outline-haldi';

  return createPortal(
    <dialog
      ref={dialog}
      onClose={close}
      aria-labelledby="sp-title"
      className="sp-email glass-strong m-auto w-[min(42rem,calc(100vw-1.5rem))] max-h-[92dvh] overflow-y-auto overscroll-contain rounded-[1.375rem] p-0 text-chalk backdrop:bg-neel-deep/75"
    >
      <div className="flex flex-col gap-5 p-5 sm:p-7">
        <div className="flex items-start gap-3 print:hidden">
          <h2 id="sp-title" {...t} className="display mr-auto text-2xl">
            {u.spTitle}
          </h2>
          <button type="button" onClick={close} aria-label={u.close} className="-mt-1 -mr-2 grid size-12 shrink-0 place-items-center rounded-full hover:bg-neel-hover">
            <Icon name="close" />
          </button>
        </div>
        <p {...t} className="flex gap-3 text-base text-muted print:hidden">
          <Icon name="shield" size={20} className="mt-0.5 shrink-0 text-haldi" />
          <span>{u.spRight}</span>
        </p>

        {!email ? (
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              void write();
            }}
          >
            {fields.map(({ k, label, long }) => {
              const Field = long ? 'textarea' : 'input';
              return (
                <div key={k} className="flex flex-col gap-1.5">
                  <label htmlFor={`sp-${k}`} {...t} className="text-base font-medium">
                    {label}
                  </label>
                  <div className="flex items-start gap-2">
                    <Field
                      id={`sp-${k}`}
                      name={k}
                      dir="auto"
                      autoComplete="off"
                      required={k === 'station'}
                      rows={long ? 3 : undefined}
                      value={form[k] ?? ''}
                      onChange={(e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }))}
                      className={`${input} ${long ? 'min-h-[4lh]' : 'min-h-12'}`}
                    />
                    {canListen && (
                      <button
                        type="button"
                        onClick={() => say(k)}
                        aria-pressed={voiceFor === k}
                        aria-label={`${u.sayIt}: ${label}`}
                        className={`grid size-12 shrink-0 place-items-center rounded-full ${voiceFor === k ? 'bg-chalk text-neel' : 'glass-pill text-chalk hover:bg-neel-hover'}`}
                      >
                        <Icon name={voiceFor === k ? 'stop' : 'mic'} size={20} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            <button
              type="submit"
              disabled={busy || !form.station.trim()}
              {...t}
              className="sheen relative mt-1 min-h-14 rounded-full bg-chalk px-6 text-lg font-semibold text-neel hover:bg-white disabled:cursor-not-allowed disabled:bg-transparent disabled:text-muted disabled:ring-1 disabled:ring-muted/40"
            >
              {busy ? '…' : u.spWrite}
            </button>
          </form>
        ) : (
          <>
            <article lang="en-IN" className="paper print-doc px-5 py-6 text-ink sm:px-8">
              <p className="font-semibold">Subject: {email.subject}</p>
              <p className="mt-4 whitespace-pre-line">{email.body}</p>
            </article>
            <p {...t} className="text-base text-chalk print:hidden">
              {u.spTo}
            </p>
            <div className="flex flex-wrap gap-3 print:hidden">
              <a
                href={mailto(email.subject, email.body)}
                {...t}
                className="sheen relative inline-flex min-h-14 flex-1 items-center justify-center gap-2 rounded-full bg-chalk px-6 text-lg font-semibold text-neel hover:bg-white"
              >
                <Icon name="external" size={20} />
                {u.spOpen}
              </a>
              <button type="button" onClick={() => void copy()} {...t} className="glass-pill inline-flex min-h-14 items-center gap-2 rounded-full px-5 text-lg text-chalk hover:bg-neel-hover">
                <Icon name={copied ? 'check' : 'list'} size={20} />
                <span aria-live="polite">{copied ? u.spCopied : u.spCopy}</span>
              </button>
              <button type="button" onClick={() => print()} {...t} className="glass-pill inline-flex min-h-14 items-center gap-2 rounded-full px-5 text-lg text-chalk hover:bg-neel-hover">
                <Icon name="download" size={20} />
                {u.downloadPdf}
              </button>
            </div>
            <p {...t} className="text-sm text-muted print:hidden">
              {u.spPost}
            </p>
            <button type="button" onClick={() => setEmail(null)} {...t} className="min-h-12 self-start px-1 text-base text-chalk underline underline-offset-4 print:hidden">
              {u.spChange}
            </button>
          </>
        )}
      </div>
    </dialog>,
    document.body,
  );
}
