import { AnimatePresence, motion } from 'motion/react';
import { Icon } from './Icons.tsx';

/** Always on screen. Grows into a call card when the person mentions danger that is happening now. */
export function EmergencyBand({
  text,
  langTag,
  rtl,
  urgent,
  onSafe,
}: {
  text: string;
  langTag: string;
  rtl?: boolean;
  urgent: boolean;
  onSafe: () => void;
}) {
  return (
    <div className="sticky top-0 z-40 bg-sindoor text-white print:hidden">
      <a
        href="tel:112"
        dir={rtl ? 'rtl' : undefined}
        className="mx-auto flex min-h-12 max-w-6xl items-center gap-2 px-3 py-2 sm:gap-3 sm:px-5 text-base font-medium underline-offset-4 hover:underline focus-visible:outline-white"
      >
        <Icon name="phone" size={20} />
        {/* A fixed line height and a slightly smaller size on phones keep the band one line in every script,
            so switching language never moves the page under it. */}
        <span lang={langTag} className="text-[0.9375rem] font-normal leading-6 sm:text-base sm:font-medium">
          {text}
        </span>
      </a>
      <AnimatePresence initial={false}>
        {urgent && (
          <motion.div
            key="urgent"
            role="alert"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className="mx-auto max-w-6xl px-5 pb-5">
              <p className="mb-4 max-w-xl text-lg">
                It sounds like you may be in danger right now. Your safety comes first. Call 112 for police, fire or an ambulance. Your complaint will wait.
              </p>
              <div className="flex flex-wrap gap-3">
                <a
                  href="tel:112"
                  className="inline-flex min-h-14 items-center gap-2 rounded-full bg-white px-6 text-lg font-semibold text-sindoor focus-visible:outline-white"
                >
                  <Icon name="phone" />
                  Call 112 now
                </a>
                <a
                  href="tel:181"
                  className="inline-flex min-h-14 items-center rounded-full px-5 text-base font-medium ring-1 ring-white/70 focus-visible:outline-white"
                >
                  Women helpline 181
                </a>
                <button
                  type="button"
                  onClick={onSafe}
                  className="min-h-14 rounded-full px-5 text-base font-medium underline underline-offset-4 focus-visible:outline-white"
                >
                  I’m safe, continue
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
