import { LANGS, type LangId } from '../i18n.ts';

/** A native radio group. Each language is written in its own script, so people can find theirs without reading English. */
export function LanguagePicker({ value, onChange }: { value: LangId; onChange: (id: LangId) => void }) {
  return (
    <fieldset>
      <legend className="mb-3 text-base text-muted">Choose your language</legend>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {LANGS.map((l) => (
          <label
            key={l.id}
            className="flex min-h-16 cursor-pointer flex-col items-center justify-center rounded-[var(--radius-field)] bg-neel-raised px-2 py-2 text-center transition-colors duration-150 hover:bg-[#30388f] has-checked:bg-chalk has-checked:text-neel has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-haldi"
          >
            <input
              type="radio"
              name="lang"
              value={l.id}
              checked={value === l.id}
              onChange={() => onChange(l.id)}
              className="sr-only"
            />
            <span lang={l.tag} dir={l.rtl ? 'rtl' : undefined} className="display lang-name text-xl leading-tight">
              {l.native}
            </span>
            {l.native !== l.english && <span className="text-[0.8125rem] leading-tight opacity-75">{l.english}</span>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
