'use client';
// ArtFlow — ambient "art in motion" background (huashu-style moving color
// fields). Transparent canvas with soft additive glows, so it sits naturally
// on light AND dark surfaces. Cheap: half-res render, 3 blobs, ~24 fps, stops
// off-screen / hidden tab, and stays fully static on low-end devices
// (html.uv-lowfx) or under prefers-reduced-motion.
import { useEffect, useRef } from 'react';

const COLORS = ['#d4f25a', '#cbb0ff', '#7c55d9'];

export default function ArtFlow({ className = '', opacity = 0.5, density = 3 }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lowfx = document.documentElement.classList.contains('uv-lowfx');
    let raf = 0, alive = true, visible = true, last = 0;

    const blobs = [];
    for (let i = 0; i < density; i++) {
      blobs.push({
        x: 0.15 + Math.random() * 0.7, y: 0.15 + Math.random() * 0.7,
        r: 0.3 + Math.random() * 0.18,
        c: COLORS[i % COLORS.length],
        p: Math.random() * Math.PI * 2,
      });
    }

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const scale = 0.55; // half-ish res: soft glow look, ~3x cheaper to fill
      canvas.width = Math.max(1, Math.round(r.width * scale));
      canvas.height = Math.max(1, Math.round(r.height * scale));
      paint(last);
    };

    const paint = (t) => {
      const w = canvas.width, h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      for (const b of blobs) {
        const x = (b.x + Math.sin(t * 0.00012 + b.p) * 0.08) * w;
        const y = (b.y + Math.cos(t * 0.0001 + b.p) * 0.08) * h;
        const rad = b.r * Math.min(w, h) * (1 + Math.sin(t * 0.0002 + b.p) * 0.12);
        const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
        g.addColorStop(0, b.c + '4d');
        g.addColorStop(1, b.c + '00');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    resize();
    if (reduce || lowfx) {
      paint(0); // one static soft field, no animation
      return () => {};
    }

    const tick = (t) => {
      if (!alive) return;
      if (visible && !document.hidden && t - last > 42) { paint(t); last = t; } // ~24 fps
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.02 });
    io.observe(canvas);
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
    };
  }, [density]);

  return <canvas ref={ref} className={`artflow ${className}`} style={{ opacity }} aria-hidden="true" />;
}
