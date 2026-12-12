import { useState } from 'react';
import { KolamRing } from './Kolam.tsx';
import { Icon } from './Icons.tsx';

/** The microphone sits where the kolam's central dot would be. The whole figure is one large button. */
export function MicButton({
  size,
  listening,
  onPress,
  label,
  langTag,
  levels,
  drawIn,
}: {
  size: number;
  listening: boolean;
  onPress: () => void;
  label: string;
  langTag: string;
  levels?: () => Float32Array | null;
  drawIn?: boolean;
}) {
  // A glass lens whose rim just meets the kolam's inner loops, so loops that swell with the voice pass under it,
  // and a chalk-white core inside it that carries the icon.
  const lens = Math.round(size * 0.42);
  // Each press sends one haldi ripple out along the loops.
  const [ripple, setRipple] = useState(0);
  const disc = Math.round(size * 0.3);
  return (
    <button
      type="button"
      onClick={() => {
        setRipple((n) => n + 1);
        onPress();
      }}
      aria-pressed={listening}
      className="group no-press mx-auto flex flex-col items-center gap-1 rounded-3xl focus-visible:outline-none"
    >
      <span className="relative grid place-items-center" style={{ width: size, height: size }}>
        <span aria-hidden="true" className="ground-glow pointer-events-none absolute -inset-1/4 print:hidden" />
        <KolamRing size={size} listening={listening} levels={levels} drawIn={drawIn} ripple={ripple} />
        <span
          className="glass-lens absolute grid place-items-center transition-transform duration-150 ease-out motion-safe:group-hover:scale-[1.03] motion-safe:group-active:scale-[0.96] group-focus-visible:outline-3 group-focus-visible:outline-offset-4 group-focus-visible:outline-haldi"
          style={{ width: lens, height: lens }}
        >
          <span
            className="grid place-items-center rounded-full bg-chalk text-neel shadow-[0_1px_0_rgb(255_255_255/0.9)_inset,0_6px_14px_-6px_rgb(13_16_58/0.8)]"
            style={{ width: disc, height: disc }}
          >
            <Icon name={listening ? 'stop' : 'mic'} size={Math.round(disc * 0.4)} strokeWidth={2} />
          </span>
        </span>
      </span>
      <span lang={langTag} className="text-lg font-medium">
        {label}
      </span>
    </button>
  );
}
