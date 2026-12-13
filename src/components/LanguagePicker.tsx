import { LANGS, langById, ui, type LangId } from '../i18n.ts';

/** A native radio group. Each language is written in its own script, so people can find theirs without reading English. */
export function LanguagePicker({ value, onChange }: { value: LangId; onChange: (id: LangId) => void }) {
  const L = langById(value);
  return (
    <fieldset>
      <legend className="mb-3 text-base text-muted">
        <span lang={L.tag} dir={L.rtl ? 'rtl' : undefined} className="block leading-7">
          {ui(value).chooseLang}
        </span>
        {/* Also in English, for someone whose browser guessed the wrong language. The line keeps its place in English
            too, so the chips never move when switching. */}
        <span aria-hidden={value === 'en'} className={`block text-sm leading-5 ${value === 'en' ? 'invisible' : ''}`}>
          Choose your language
        </span>
      </legend>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {LANGS.map((l) => (
          <label
            key={l.id}
            className="flex min-h-16 cursor-pointer flex-col items-center justify-center glass-pill rounded-[var(--radius-field)] px-2 py-2 text-center hover:bg-neel-hover/80 has-checked:bg-chalk has-checked:text-neel has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-haldi"
          >
            <input
              type="radio"
              name="lang"
              value={l.id}
              checked={value === l.id}
              onChange={() => onChange(l.id)}
              className="sr-only"
            />
            {/* A type specimen: the chosen script swells into a heavier (and, for Latin, wider) cut of Anek. The other
                names use tiny subset faces (lang-name, fixed at 600), so the first screen skips every full script font. */}
            <span
              lang={l.tag}
              dir={l.rtl ? 'rtl' : undefined}
              className={`display text-xl leading-tight transition-[font-weight,font-stretch,scale] duration-500 ease-out-expo motion-reduce:transition-none ${value === l.id ? 'scale-[1.06] font-[700] [font-stretch:125%]' : 'lang-name'}`}
            >
              {l.native}
            </span>
            {/* The chosen language gets a turmeric loop tied under its script, the same mark as a collected detail. */}
            <svg viewBox="0 0 28 10" width="28" height="10" aria-hidden="true" className="my-0.5 overflow-visible">
              {value === l.id && (
                <path
                  d="M1 8.5h6.5c4.5 0 7.5-1.6 7.5-4a3 3 0 0 0-6 0c0 2.4 3 4 7.5 4H27"
                  pathLength={1}
                  fill="none"
                  stroke="var(--color-haldi)"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="chip-loop"
                />
              )}
            </svg>
            {l.native !== l.english && <span className="text-[0.8125rem] leading-tight opacity-75">{l.english}</span>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
