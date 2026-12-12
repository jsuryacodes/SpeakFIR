import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, type ReactNode } from 'react';

let firstScreen = true;

/** One screen of the flow. Slides 24px in the direction of travel, and moves focus to its heading for screen readers. */
export function Screen({ children, dir, className = '', focus = true, still = false }: { children: ReactNode; dir: 1 | -1; className?: string; /** False when the screen moves focus itself, later. */ focus?: boolean; /** Arrive without the slide: the screen choreographs its own entrance. */ still?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  // With reduced motion a screen change only fades: no sideways movement at all.
  const shift = useReducedMotion() ? 0 : 24;
  useEffect(() => {
    if (firstScreen) {
      firstScreen = false;
      return;
    }
    if (focus) ref.current?.querySelector<HTMLElement>('h1, h2')?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, []);
  return (
    <motion.section
      ref={ref}
      initial={still ? false : { opacity: 0, x: shift * dir }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -shift * dir }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </motion.section>
  );
}
