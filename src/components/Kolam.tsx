import { useEffect, useRef } from 'react';

const CHALK = '#f3f4fb';
const HALDI = '#f2b84b';
const MUTED = '#b9bfea';
const LOOPS = 8;

/**
 * The threshold line: one continuous line woven around a ring of dots (an epitrochoid with eight inner loops),
 * drawn by code at device-pixel precision. While listening, each loop swells with one band of the voice.
 */
export function KolamRing({
  size,
  listening,
  levels,
  drawIn = false,
  thinking = false,
}: {
  size: number;
  listening: boolean;
  /** While the complaint is being written: the line draws itself loop by loop, rests, and starts again. */
  thinking?: boolean;
  /** Per-loop voice levels between 0 and 1, read every frame. */
  levels?: () => Float32Array | null;
  drawIn?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const live = useRef({ listening, levels });
  live.current = { listening, levels };
  const kick = useRef<() => void>(undefined);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const c = size / 2;
    const R = size * 0.325;
    const r0 = size * 0.1125;
    const amp = new Float32Array(LOOPS);
    const started = performance.now();
    const drawMs = drawIn && !reduce ? 1100 : 0;
    let raf = 0;

    const LOOP_MS = 420;
    const frame = (now: number) => {
      const { listening, levels } = live.current;
      const p = drawMs ? Math.min(1, (now - started) / drawMs) : 1;
      let eased = 1 - (1 - p) ** 4;
      let fade = 1;
      if (thinking && !reduce) {
        // One loop at a time, each easing out, then a short rest with the figure complete.
        const k = ((now - started) / LOOP_MS) % (LOOPS + 3);
        const whole = Math.min(LOOPS, Math.floor(k));
        const part = whole < LOOPS ? 1 - (1 - (k - whole)) ** 3 : 0;
        eased = (whole + part) / LOOPS;
        // In the last rest slot the finished figure fades away, so the next drawing starts from an empty ground
        // instead of the line vanishing in one frame.
        if (k >= LOOPS + 2) fade = 1 - (k - LOOPS - 2);
      }
      const moving = listening && !reduce;
      const bands = moving ? levels?.() : null;
      let settling = false;
      for (let j = 0; j < LOOPS; j++) {
        // Without a level meter (some phones), a slow travelling swell still shows that it is listening.
        const target = !moving ? 0 : bands ? bands[j] : 0.18 + 0.14 * Math.sin(now / 380 + j * 0.9);
        amp[j] += (target - amp[j]) * (target > amp[j] ? 0.4 : 0.07);
        if (amp[j] > 0.003) settling = true;
      }

      ctx.clearRect(0, 0, size, size);
      for (let j = 0; j < LOOPS; j++) {
        const inner = ((2 * j + 1) * Math.PI) / LOOPS;
        const outer = (2 * j * Math.PI) / LOOPS;
        ctx.globalAlpha = thinking ? 1 : eased;
        ctx.fillStyle = listening ? CHALK : HALDI;
        dot(ctx, c + (R - r0 * 0.55) * Math.cos(inner), c + (R - r0 * 0.55) * Math.sin(inner), size * 0.0095);
        ctx.fillStyle = MUTED;
        dot(ctx, c + (R + r0 * 0.15) * Math.cos(outer), c + (R + r0 * 0.15) * Math.sin(outer), size * 0.0085);
      }
      ctx.globalAlpha = 1;

      const steps = 900;
      const last = Math.round(steps * eased);
      ctx.beginPath();
      for (let i = 0; i <= last; i++) {
        const t = (i / steps) * Math.PI * 2;
        const pos = (t / (Math.PI * 2)) * LOOPS - 0.5 + LOOPS;
        const a = Math.floor(pos);
        const f = pos - a;
        const b0 = amp[a % LOOPS];
        const b1 = amp[(a + 1) % LOOPS];
        const r = r0 * (1 + 0.7 * (b0 + (b1 - b0) * (0.5 - 0.5 * Math.cos(Math.PI * f))));
        const x = c + R * Math.cos(t) + r * Math.cos((LOOPS + 1) * t);
        const y = c + R * Math.sin(t) + r * Math.sin((LOOPS + 1) * t);
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.globalAlpha = fade;
      ctx.strokeStyle = listening ? HALDI : CHALK;
      ctx.lineWidth = size >= 260 ? 2 : 1.6;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.globalAlpha = 1;

      raf = p < 1 || moving || settling || (thinking && !reduce) ? requestAnimationFrame(frame) : 0;
    };
    raf = requestAnimationFrame(frame);
    kick.current = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    return () => cancelAnimationFrame(raf);
  }, [size, drawIn, thinking]);

  useEffect(() => kick.current?.(), [listening]);

  return <canvas ref={canvasRef} style={{ width: size, height: size }} aria-hidden="true" className="pointer-events-none" />;
}

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}
