import { QuietKolam } from '../components/ClosingKolam.tsx';
import { Icon } from '../components/Icons.tsx';
import { timestamp, type Saved } from '../letter.ts';

/** Complaints saved on this device. Nothing here is stored anywhere else. */
export function Complaints({
  list,
  onOpen,
  onDelete,
  onNew,
}: {
  list: Saved[];
  onOpen: (ref: string) => void;
  onDelete: (ref: string) => void;
  onNew: () => void;
}) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 px-5 pt-6 pb-16">
      <div>
        <h1 tabIndex={-1} className="display text-[clamp(2rem,7vw,2.75rem)] leading-tight focus:outline-none">
          My complaints
        </h1>
        <p className="mt-2 text-muted">Saved only on this device. If others use this phone, you can delete them.</p>
      </div>
      {list.length === 0 ? (
        <div className="glass flex flex-col items-start gap-5 rounded-[1.375rem] p-6 sm:flex-row sm:items-center">
          <QuietKolam size={88} />
          <div className="flex flex-col items-start gap-4">
          <p>
            Nothing here yet, and that is fine. When you finish a complaint, it stays here on this device with its reference
            number, so you can print it again.
          </p>
          <button type="button" onClick={onNew} className="sheen relative min-h-12 rounded-full bg-chalk px-5 font-semibold text-neel hover:bg-white">
            Start a complaint
          </button>
          </div>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {list.map((s) => (
            <li key={s.ref} className="glass-pill flex items-stretch gap-2 overflow-hidden rounded-[var(--radius-field)]">
              <button type="button" onClick={() => onOpen(s.ref)} className="flex min-h-16 flex-1 flex-col items-start gap-0.5 px-4 py-3 text-left hover:bg-neel-hover">
                <span className="tabular display text-lg" style={{ fontStretch: '100%' }} translate="no">
                  {s.ref}
                </span>
                <span className="text-base text-chalk">
                  {s.complaint.offences[0]?.title ?? 'Complaint'}
                  {s.complaint.place ? `, ${s.complaint.place.charAt(0).toLowerCase()}${s.complaint.place.slice(1)}` : ''}
                </span>
                <span className="text-sm text-muted">{timestamp(s.createdAt)}</span>
              </button>
              <button
                type="button"
                aria-label={`Delete ${s.ref}`}
                onClick={() => {
                  if (confirm(`Delete ${s.ref}? It is stored only on this device, so it cannot be recovered.`)) onDelete(s.ref);
                }}
                className="grid w-14 place-items-center text-muted hover:text-chalk"
              >
                <Icon name="trash" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
