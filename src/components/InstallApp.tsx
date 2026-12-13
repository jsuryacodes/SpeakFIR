import { useSyncExternalStore } from 'react';
import { langById, ui, type LangId } from '../i18n.ts';
import { Icon } from './Icons.tsx';

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

// Chrome and Edge offer installing once, often before the app has drawn: catch the offer at load and keep it.
let offer: InstallPrompt | null = null;
const subs = new Set<() => void>();
const changed = () => subs.forEach((f) => f());
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  offer = e as InstallPrompt;
  changed();
});
addEventListener('appinstalled', () => {
  offer = null;
  changed();
});
const subscribe = (f: () => void) => (subs.add(f), () => subs.delete(f));

const installed = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
// iPadOS reports itself as a Mac; touch gives it away. Safari on iOS has no install prompt, only Share → Add to Home Screen.
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** "Install app" where the browser can install, a short Share → Add to Home Screen hint on iPhone and iPad. */
export function InstallApp({ lang }: { lang: LangId }) {
  const can = useSyncExternalStore(subscribe, () => offer);
  const L = langById(lang);
  const u = ui(lang);
  const t = { lang: L.tag, dir: L.rtl ? ('rtl' as const) : undefined };
  if (installed) return null;
  if (can)
    return (
      <button
        type="button"
        onClick={async () => {
          await can.prompt();
          await can.userChoice;
          offer = null;
          changed();
        }}
        className="glass-pill inline-flex min-h-12 items-center gap-2 rounded-full px-5 text-chalk hover:bg-neel-hover"
      >
        <Icon name="download" size={20} />
        <span {...t}>{u.install}</span>
      </button>
    );
  if (ios)
    return (
      <p {...t} className="text-base text-muted">
        {u.installIos}
      </p>
    );
  return null;
}
