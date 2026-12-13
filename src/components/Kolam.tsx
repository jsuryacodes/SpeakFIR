import { useEffect, useRef } from 'react';

const CHALK = '#f3f4fb';
const HALDI = '#f2b84b';
const MUTED = '#b9bfea';
const LOOPS = 8;
const STEPS = 900;
/** Room around the figure, so the idle breath and the voice's swell are never clipped by the canvas edge. */
const PAD = 0.07;

const easeOut3 = (p: number) => 1 - (1 - p) ** 3;
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/**
 * The threshold line: one continuous line woven around a ring of dots (an epitrochoid with eight inner loops),
 * drawn by code at device-pixel precision.
 *
 * - First load (`drawIn`): the dots are placed faintly, the line draws itself in one stroke, and each dot lights in
 *   turmeric as the line passes it.
 * - Idle: the figure breathes (6 s, 1.5 % scale and a slight swell of the line) and one turmeric dot at a time
 *   brightens, like a lamp-lit doorway at dusk.
 * - Listening: each loop swells with one band of the voice, and a turmeric pen travels the line at a speed set by the
 *   voice's energy, redrawing the kolam in turmeric over chalk (then chalk over turmeric, lap after lap). When
 *   listening stops, the pen finishes its lap and the line settles back to chalk.
 * - `ripple` (a counter): each change sends one haldi ring out along the loops.
 * - Reduced motion: drawn complete and still; listening is a steady turmeric line (the label says "Listening").
 * Loops pause while the figure is off screen or the tab is hidden.
 */
export function KolamRing({
  size,
  listening,
  levels,
  drawIn = false,
  thinking = false,
  ripple = 0,
}: {
  size: number;
  listening: boolean;
  /** While the complaint is being written: the line draws itself loop by loop, rests, and starts again. */
  thinking?: boolean;
  /** Per-loop voice levels between 0 and 1, read every frame. */
  levels?: () => Float32Array | null;
  drawIn?: boolean;
  ripple?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const live = useRef({ listening, levels, rippleAt: 0 });
  live.current.listening = listening;
  live.current.levels = levels;
  const kick = useRef<() => void>(undefined);
  const pad = Math.round(size * PAD);
  const full = size + pad * 2;

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(full * dpr);
    canvas.height = Math.round(full * dpr);

    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const c = full / 2;
    const R = size * 0.325;
    const r0 = size * 0.1125;
    const baseWidth = size >= 260 ? 2 : 1.6;
    const amp = new Float32Array(LOOPS);
    const pts = new Float32Array((STEPS + 1) * 2);
    const started = performance.now();
    const drawMs = drawIn && !reduce ? 1400 : 0;
    // The turmeric pen: how far round the current lap it is, which lap (even laps lay turmeric over chalk, odd laps
    // chalk over turmeric), whether it is finishing its lap after the voice stopped, and the settle fade after that.
    const pen = { head: 0, lap: 0, active: false, finishing: false, settleAt: 0 };
    const twinkle = { dot: -1, at: 0, order: [3, 6, 1, 4, 7, 2, 5, 0], i: 0 };
    let last = started;
    let drawnAt = 0;
    let raf = 0;
    let visible = true;

    const build = (scale: number) => {
      for (let i = 0; i <= STEPS; i++) {
        const t = (i / STEPS) * Math.PI * 2;
        const pos = (t / (Math.PI * 2)) * LOOPS - 0.5 + LOOPS;
        const a = Math.floor(pos);
        const f = pos - a;
        const b0 = amp[a % LOOPS];
        const b1 = amp[(a + 1) % LOOPS];
        const r = r0 * (1 + 0.7 * (b0 + (b1 - b0) * (0.5 - 0.5 * Math.cos(Math.PI * f))));
        pts[i * 2] = c + scale * (R * Math.cos(t) + r * Math.cos((LOOPS + 1) * t));
        pts[i * 2 + 1] = c + scale * (R * Math.sin(t) + r * Math.sin((LOOPS + 1) * t));
      }
    };
    const stroke = (from: number, to: number, color: string, width: number, alpha = 1) => {
      const a = Math.round(from * STEPS);
      const b = Math.round(to * STEPS);
      if (b <= a || alpha <= 0) return;
      ctx.beginPath();
      ctx.moveTo(pts[a * 2], pts[a * 2 + 1]);
      for (let i = a + 1; i <= b; i++) ctx.lineTo(pts[i * 2], pts[i * 2 + 1]);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    };
    const dot = (x: number, y: number, r: number, color: string, alpha: number) => {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    };
    const glow = (x: number, y: number, r: number, alpha: number) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(242,184,75,${0.55 * alpha})`);
      g.addColorStop(1, 'rgba(242,184,75,0)');
      ctx.globalAlpha = 1;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    };

    const LOOP_MS = 420;
    const frame = (now: number) => {
      raf = 0;
      // At rest only the slow breath and twinkle move: about 30 frames a second is plenty, and kinder to a phone's battery.
      const resting = !live.current.listening && !pen.active && !pen.settleAt && !thinking && now - started > drawMs && now - live.current.rippleAt > 700;
      if (resting && !reduce && now - drawnAt < 30) {
        if (visible) raf = requestAnimationFrame(frame);
        return;
      }
      drawnAt = now;
      const { listening, levels, rippleAt } = live.current;
      // The first frame's timestamp can precede the effect's clock: never step backwards.
      const dt = Math.max(0, Math.min(64, now - last)) / 1000;
      last = now;
      const intro = drawMs ? clamp01((now - started) / drawMs) : 1;
      // A pen's pace: gathers, runs, and eases onto the last loop.
      let drawn = drawMs ? 0.5 - 0.5 * Math.cos(Math.PI * intro) : 1;
      let fade = 1;
      if (thinking && !reduce) {
        // One loop at a time, each easing out, then a short rest with the figure complete, then it fades away.
        const k = ((now - started) / LOOP_MS) % (LOOPS + 3);
        const whole = Math.min(LOOPS, Math.floor(k));
        const part = whole < LOOPS ? easeOut3(k - whole) : 0;
        drawn = (whole + part) / LOOPS;
        if (k >= LOOPS + 2) fade = 1 - (k - LOOPS - 2);
      }
      const moving = listening && !reduce;
      const bands = moving ? levels?.() : null;
      let energy = 0;
      let settling = false;
      for (let j = 0; j < LOOPS; j++) {
        // Without a level meter (some phones), a slow travelling swell still shows that it is listening.
        const target = !moving ? 0 : bands ? bands[j] : 0.18 + 0.14 * Math.sin(now / 380 + j * 0.9);
        amp[j] += (target - amp[j]) * (target > amp[j] ? 0.4 : 0.07);
        energy += amp[j] / LOOPS;
        if (amp[j] > 0.003) settling = true;
      }

      // The pen starts with the voice, runs faster the more energy there is, and finishes its lap when it stops.
      if (moving && !pen.active) Object.assign(pen, { head: 0, lap: 0, active: true, finishing: false, settleAt: 0 });
      if (!moving && pen.active && !pen.finishing) pen.finishing = true;
      if (pen.active) {
        pen.head += dt * (pen.finishing ? 0.9 : 0.05 + 0.5 * energy);
        if (pen.head >= 1) {
          if (pen.finishing) {
            pen.active = false;
            // Ended on a turmeric lap: the turmeric fades back to chalk.
            if (pen.lap % 2 === 0) pen.settleAt = now;
          } else {
            pen.head -= 1;
            pen.lap++;
          }
        }
      }

      // Idle breath, from the end of the intro: 6 s, 1.5 % of scale, the line a touch heavier at the top of the breath.
      const calm = !reduce && !thinking && !listening && intro >= 1;
      const breath = calm ? 0.5 - 0.5 * Math.cos(((now - started - drawMs) / 6000) * Math.PI * 2) : 0;
      const width = baseWidth * (1 + 0.14 * breath);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, full, full);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      build(1 + 0.015 * breath);

      // Dots: placed first, faint; each lights as the line passes it (inner dots in turmeric, outer in muted chalk).
      for (let j = 0; j < LOOPS; j++) {
        const inner = ((2 * j + 1) * Math.PI) / LOOPS;
        const outer = (2 * j * Math.PI) / LOOPS;
        const s = 1 + 0.015 * breath;
        const ix = c + s * (R - r0 * 0.55) * Math.cos(inner);
        const iy = c + s * (R - r0 * 0.55) * Math.sin(inner);
        const lit = thinking ? 1 : clamp01((drawn - (2 * j + 1) / (2 * LOOPS)) / 0.05);
        const pop = lit > 0 && lit < 1 ? 1 + 0.5 * Math.sin(Math.PI * lit) : 1;
        // Twinkle: one dot at a time swells and glows over 1.6 s, then the next, never two together.
        let tw = 0;
        if (calm && twinkle.dot === j) tw = Math.sin(Math.PI * clamp01((now - twinkle.at) / 1600));
        if (tw > 0) glow(ix, iy, size * 0.045, tw);
        dot(ix, iy, size * 0.0095 * pop * (1 + 0.45 * tw), listening ? CHALK : lit ? HALDI : MUTED, thinking ? 1 : 0.3 + 0.7 * lit);
        const olit = thinking ? 1 : clamp01((drawn - j / LOOPS) / 0.05);
        dot(c + s * (R + r0 * 0.15) * Math.cos(outer), c + s * (R + r0 * 0.15) * Math.sin(outer), size * 0.0085, MUTED, 0.3 + 0.7 * olit);
      }
      if (calm && now - twinkle.at > 2600) {
        twinkle.dot = twinkle.order[twinkle.i++ % LOOPS];
        twinkle.at = now;
      }

      if (reduce && listening) {
        stroke(0, 1, HALDI, baseWidth);
      } else if (pen.active || pen.settleAt) {
        const fresh = pen.lap % 2 === 0 ? HALDI : CHALK;
        const old = pen.lap % 2 === 0 ? CHALK : HALDI;
        if (pen.active) {
          stroke(0, 1, old, width, fade);
          stroke(0, pen.head, fresh, width + 0.4, fade);
          const h = Math.round(clamp01(pen.head) * STEPS) * 2;
          glow(pts[h], pts[h + 1], size * 0.05, 1);
          dot(pts[h], pts[h + 1], width * 1.3, HALDI, 1);
        } else {
          const k = clamp01((now - pen.settleAt) / 700);
          stroke(0, 1, CHALK, width, fade);
          stroke(0, 1, HALDI, width + 0.4 * (1 - k), 1 - k);
          if (k >= 1) pen.settleAt = 0;
        }
      } else {
        stroke(0, drawn, CHALK, width, fade);
      }

      // The press ripple: one haldi copy of the line travels outward and fades (700 ms).
      const rk = rippleAt && !reduce ? (now - rippleAt) / 700 : 1;
      if (rk < 1) {
        const e = easeOut3(rk);
        build(0.92 + 0.2 * e);
        stroke(0, 1, HALDI, baseWidth * (1.4 - e), 0.85 * (1 - e));
      }
      ctx.globalAlpha = 1;

      const busy = intro < 1 || moving || settling || pen.active || !!pen.settleAt || rk < 1 || (thinking && !reduce) || calm;
      if (busy && visible) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    kick.current = () => {
      if (!raf && visible) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    // Nonessential loops stop while the figure is off screen (the browser already pauses them in a hidden tab).
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) kick.current?.();
    });
    io.observe(canvas);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [size, full, drawIn, thinking]);

  useEffect(() => kick.current?.(), [listening]);
  useEffect(() => {
    if (!ripple) return;
    live.current.rippleAt = performance.now();
    kick.current?.();
  }, [ripple]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: full, height: full, margin: -pad }}
      aria-hidden="true"
      className="pointer-events-none"
    />
  );
}
