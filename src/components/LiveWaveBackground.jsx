import React, { useEffect, useRef } from 'react';

export default function LiveWaveBackground({ heightRatio = 0.44 }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let width = 0;
    let height = 0;
    let time = 0;
    let rafId = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = Math.max(220, Math.round(window.innerHeight * heightRatio));
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const layers = [
      [0.9, '#ff5a1f', 0.11, 105, 0.01],
      [1.3, '#ffd23f', 0.14, 140, 0.013],
      [0.7, '#0e9f8f', 0.09, 68, 0.008]
    ];

    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let lastDraw = 0;
    const drawFrame = (now = 0) => {
      if (document.visibilityState === 'hidden') {
        rafId = 0;
        return;
      }
      if (lastDraw && now - lastDraw < 32 && !prefersReduced) {
        rafId = requestAnimationFrame(drawFrame);
        return;
      }
      lastDraw = now;
      const isDark = document.documentElement.classList.contains('dark');
      const alphaScale = isDark ? [0.15, 0.1, 0.12] : [0.11, 0.14, 0.09];
      ctx.clearRect(0, 0, width, height);
      layers.forEach((L, li) => {
        ctx.beginPath();
        ctx.moveTo(0, height);
        for (let x = 0; x <= width; x += 16) {
          ctx.lineTo(x, height * 0.36 + Math.sin(x * L[4] + time * L[0] + li * 2) * L[3] + li * 28);
        }
        ctx.lineTo(width, height);
        ctx.closePath();
        ctx.fillStyle = L[1];
        ctx.globalAlpha = alphaScale[li] ?? L[2];
        ctx.fill();
        ctx.globalAlpha = 1;
      });
      if (!prefersReduced) {
        time += 0.032;
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && !prefersReduced && !rafId) {
        lastDraw = 0;
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    drawFrame(0);
    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('resize', resize);
    };
  }, [heightRatio]);

  return (
    <canvas
      id="wave"
      ref={canvasRef}
      aria-hidden="true"
      className="fixed top-0 left-0 w-full pointer-events-none z-0 will-change-transform"
    />
  );
}
