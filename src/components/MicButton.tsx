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
  const disc = Math.round(size * 0.35);
  return (
    <button
      type="button"
      onClick={onPress}
      aria-pressed={listening}
      className="group no-press mx-auto flex flex-col items-center gap-1 rounded-3xl focus-visible:outline-none"
    >
      <span className="relative grid place-items-center" style={{ width: size, height: size }}>
        <span aria-hidden="true" className="ground-glow pointer-events-none absolute -inset-1/4 print:hidden" />
        <KolamRing size={size} listening={listening} levels={levels} drawIn={drawIn} />
        <span
          className="absolute grid place-items-center rounded-full bg-chalk text-neel transition-transform duration-150 ease-out motion-safe:group-hover:scale-[1.03] motion-safe:group-active:scale-[0.97] group-focus-visible:outline-3 group-focus-visible:outline-offset-4 group-focus-visible:outline-haldi"
          style={{ width: disc, height: disc }}
        >
          <Icon name={listening ? 'stop' : 'mic'} size={Math.round(disc * 0.36)} strokeWidth={2} />
        </span>
      </span>
      <span lang={langTag} className="text-lg font-medium">
        {label}
      </span>
    </button>
  );
}
