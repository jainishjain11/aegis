import { useEffect, useRef } from 'react';

export default function Starfield() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const stars = Array.from({ length: 260 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.3 + 0.2, v: Math.random() * 0.004 + 0.001, p: Math.random() * 6.28 }));
    let frame = 0;
    const draw = (t: number) => {
      const { width, height } = canvas;
      ctx.clearRect(0, 0, width, height);
      for (const s of stars) {
        const x = ((s.x + (still ? 0 : (s.v * t) / 1000)) % 1) * width;
        ctx.globalAlpha = still ? 0.7 : 0.55 + 0.4 * Math.sin(t / 900 + s.p);
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(x, s.y * height, s.r, 0, 6.29);
        ctx.fill();
      }
      if (!still) frame = requestAnimationFrame(draw);
    };
    const resize = () => {
      canvas.width = canvas.clientWidth;
      canvas.height = canvas.clientHeight;
      if (still) draw(0);
    };
    resize();
    if (!still) frame = requestAnimationFrame(draw);
    window.addEventListener('resize', resize);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('resize', resize); };
  }, []);
  return (
    <div className="pointer-events-none fixed inset-0" aria-hidden="true" style={{ background: 'radial-gradient(ellipse at 70% 10%, #172554 0, transparent 55%), radial-gradient(ellipse at 15% 85%, #1e1b4b 0, transparent 50%), #020617' }}>
      <canvas ref={ref} className="h-full w-full" />
    </div>
  );
}
