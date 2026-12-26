"use client";
import { useEffect, useRef } from "react";

export default function DotField() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: number;
    const drawGrid = () => {
      clearTimeout(timer);
      if (document.hidden) return;
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      const scale = Math.min(devicePixelRatio, 2);
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      ctx.scale(scale, scale);
      ctx.fillStyle = "white";
      const step = 14;
      const dots: { x: number; y: number; phase: number; start: number }[] = [];
      for (let x = (w % step) / 2; x < w; x += step) {
        for (let y = (h % step) / 2; y < h; y += step) {
          const phase = Math.random();
          dots.push({
            x,
            y,
            phase,
            start: Math.hypot(x - w / 2, y - h / 2) * 0.48 + phase * 95,
          });
        }
      }
      const start = performance.now();
      const reduced = motion.matches;
      const render = () => {
        const elapsed = performance.now() - start;
        let revealing = false;
        ctx.clearRect(0, 0, w, h);
        for (const dot of dots) {
          const progress = reduced
            ? 1
            : Math.min(1, (elapsed - dot.start) / 160);
          if (progress < 1) revealing = true;
          if (progress <= 0) continue;
          const pulse = Math.cos(
            2 * Math.PI * (dot.phase + (reduced ? 0 : elapsed / 5000)),
          );
          ctx.globalAlpha = progress * (0.18 + 0.72 * (0.5 + 0.5 * pulse));
          ctx.fillRect(dot.x, dot.y, 2, 2);
        }
        if (!reduced) timer = window.setTimeout(render, revealing ? 32 : 150);
      };
      render();
    };
    drawGrid();
    window.addEventListener("resize", drawGrid);
    motion.addEventListener("change", drawGrid);
    document.addEventListener("visibilitychange", drawGrid);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", drawGrid);
      motion.removeEventListener("change", drawGrid);
      document.removeEventListener("visibilitychange", drawGrid);
    };
  }, []);
  return <canvas aria-hidden="true" className="dot-field" ref={ref} />;
}
