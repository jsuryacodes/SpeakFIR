import type { Block } from '../letter.ts';
import { KolamSeal } from './ClosingKolam.tsx';

/** The complaint as a formal letter on a sheet of paper. This is what prints on A4. */
export function Letter({
  blocks,
  lang,
  dir,
  refNo,
  seal,
  fingerprint,
}: {
  blocks: Block[];
  lang: string;
  dir?: 'rtl';
  refNo: string;
  /** Stamp the seal on as part of the confirmation sequence. */
  seal?: { delay: number; onPressed: () => void };
  /** The tamper check, shown under the reference: its label and the short fingerprint. */
  fingerprint?: { label: string; value: string };
}) {
  return (
    <article lang={lang} dir={dir} className="print-doc px-6 py-8 sm:px-12 sm:py-12 [&+&]:border-t [&+&]:border-ink/10 print:border-0">
      <h2 className="sr-only">{lang.startsWith('en') ? 'Complaint letter' : 'Complaint letter, translated'}</h2>
      <div className="mb-6 flex items-center justify-end gap-3">
        <p className="tabular text-right text-sm text-ink-2" translate="no">
          {refNo}
          {fingerprint && (
            <span className="block">
              {fingerprint.label} <span className="font-semibold text-ink">{fingerprint.value}</span>
            </span>
          )}
        </p>
        <KolamSeal seed={refNo} press={!!seal} delay={seal?.delay} onPressed={seal?.onPressed} />
      </div>
      {blocks.map((b) => {
        if (b.id === 'to')
          return (
            <p key={b.id} className="mb-5 whitespace-pre-line">
              {b.label},{'\n'}
              {b.text}
            </p>
          );
        if (b.id === 'subject')
          return (
            <p key={b.id} className="mb-5 font-semibold">
              {b.label}: {b.text}
            </p>
          );
        if (b.id === 'sign')
          return (
            <div key={b.id} className="mt-8 break-inside-avoid">
              <div className="h-16 w-64 max-w-full border-b border-ink/60" aria-hidden="true" />
              <p className="mt-1 text-sm text-ink-2">{b.label}</p>
              <p className="mt-2 whitespace-pre-line">{b.text.trim()}</p>
            </div>
          );
        if (b.id === 'footer')
          return (
            <p key={b.id} className="mt-8 border-t border-desk pt-4 text-sm text-ink-2">
              {b.text}
            </p>
          );
        if (!b.label)
          return (
            <p key={b.id} className="mb-4">
              {b.text}
            </p>
          );
        return (
          <section key={b.id} className="mb-4 break-inside-avoid">
            <h3 className="display text-base" style={{ fontStretch: '100%' }}>
              {b.label}
            </h3>
            <p className="whitespace-pre-line">{b.text}</p>
          </section>
        );
      })}
    </article>
  );
}
