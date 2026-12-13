import { useEffect, useState } from 'react';
import { shortHash, verifyCode, type Check } from '../../shared/seal.ts';
import { Icon, KolamMark } from '../components/Icons.tsx';
import { Letter } from '../components/Letter.tsx';
import { guessLang, langById, ui, type LangId } from '../i18n.ts';
import { letterBlocks, timestamp } from '../letter.ts';

/**
 * /verify: checks a complaint's QR link or code on this device. The complaint arrives in the #fragment, which browsers
 * never send to the server, and nothing is stored.
 */
export function Verify() {
  const lang = (localStorage.getItem('speakfir:lang') as LangId) || guessLang();
  const L = langById(lang);
  const u = ui(lang);
  const [code, setCode] = useState(() => (location.hash.length > 1 ? location.href : ''));
  const [printed, setPrinted] = useState('');
  const [check, setCheck] = useState<Check | null>(null);
  const run = async () => setCheck(code.trim() ? await verifyCode(code.slice(0, 12_000), printed) : null);
  useEffect(() => {
    if (code) void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const field =
    'w-full rounded-[var(--radius-field)] bg-neel-deep px-4 py-3 text-chalk ring-1 ring-muted/40 placeholder:text-muted focus-visible:ring-2 focus-visible:ring-haldi focus-visible:outline-none';
  const good = check?.status === 'unchanged';
  return (
    <div lang={L.tag} dir={L.rtl ? 'rtl' : undefined} className="min-h-dvh">
      <header className="mx-auto flex h-16 max-w-3xl items-center px-5">
        <a href="/" translate="no" className="display inline-flex items-center gap-2 text-xl tracking-tight sm:text-2xl">
          <KolamMark />
          SpeakFIR
        </a>
      </header>
      <main className="mx-auto flex max-w-3xl flex-col gap-6 px-5 pt-6 pb-16">
        <div>
          <h1 className="display text-[clamp(1.9rem,6vw,2.6rem)] leading-tight">{u.verifyTitle}</h1>
          <p className="mt-2 max-w-xl text-muted">{u.verifyHint}</p>
        </div>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void run();
          }}
        >
          <label className="flex flex-col gap-1.5">
            {u.verifyPaste}
            <textarea value={code} onChange={(e) => setCode(e.target.value)} rows={3} dir="ltr" spellCheck={false} className={`${field} font-mono text-sm break-all`} />
          </label>
          <label className="flex flex-col gap-1.5">
            {u.verifyPrinted}
            <input value={printed} onChange={(e) => setPrinted(e.target.value)} dir="ltr" autoComplete="off" spellCheck={false} placeholder="3fa2 9c1b 07de" className={`${field} tabular`} />
          </label>
          <button type="submit" className="sheen inline-flex min-h-14 items-center justify-center self-start rounded-full bg-chalk px-8 text-lg font-semibold text-neel hover:bg-white">
            {u.verifyCheck}
          </button>
        </form>

        <div aria-live="polite" className="flex flex-col gap-6">
          {check?.status === 'invalid' && <p className="rounded-[var(--radius-field)] bg-neel-raised p-4">{u.verifyBad}</p>}
          {check?.status === 'fingerprint' && (
            <p className="rounded-[var(--radius-field)] bg-neel-raised p-4">
              {u.fpOnly}{' '}
              <span translate="no" className="tabular block pt-2 font-semibold">
                {check.ref} · {u.fingerprint} {shortHash(check.claimed)}
              </span>
            </p>
          )}
          {(check?.status === 'unchanged' || check?.status === 'modified') && (
            <>
              <div className={`flex items-start gap-3 rounded-[var(--radius-field)] p-5 ${good ? 'bg-paper text-found' : 'bg-sindoor text-chalk'}`}>
                <Icon name={good ? 'check' : 'close'} size={32} className="shrink-0" />
                <div>
                  <p className="display text-3xl">{good ? u.unchanged : u.modified}</p>
                  <p className={`mt-1 ${good ? 'text-ink-2' : ''}`}>{good ? u.unchangedHint : u.modifiedHint}</p>
                  <p translate="no" className={`tabular mt-2 text-sm ${good ? 'text-ink-2' : ''}`}>
                    {check.seal.ref} · {timestamp(check.seal.createdAt)} · {u.fingerprint} {shortHash(check.hash)}
                  </p>
                </div>
              </div>
              <div className="paper paper-on-indigo">
                <Letter
                  blocks={letterBlocks({ ...check.seal.complaint, uncertain: [] }, check.seal)}
                  lang="en-IN"
                  refNo={check.seal.ref}
                  fingerprint={{ label: 'Fingerprint', value: shortHash(check.hash) }}
                />
              </div>
            </>
          )}
          {check && check.status !== 'invalid' && <p className="text-sm text-muted">{u.verifyNote}</p>}
        </div>
        <a href="/" className="self-start text-chalk underline underline-offset-4">
          {u.openApp}
        </a>
      </main>
    </div>
  );
}
