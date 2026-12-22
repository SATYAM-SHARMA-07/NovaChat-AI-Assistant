import { useEffect, useRef } from 'react';

interface Snowflake {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  driftAmp: number;
  driftSpeed: number;
  phase: number;
  alpha: number;
  vx: number;
  vy: number;
}

export function WaterDropletBackground() {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const primaryOrbRef = useRef<HTMLDivElement>(null);
  const secondaryOrbRef = useRef<HTMLDivElement>(null);
  const spotlightRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const parent = container?.parentElement;
    if (!container || !parent) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    let rafId = 0;
    let width = parent.clientWidth || 1200;
    let height = parent.clientHeight || 800;

    // Smoothly interpolated pointer coordinates (in px)
    const state = {
      x: width * 0.5,
      y: height * 0.38,
      targetX: width * 0.5,
      targetY: height * 0.38,
      sx: width * 0.65,
      sy: height * 0.62,
      active: false,
      time: 0,
    };

    // Snowfall canvas setup
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d') ?? null;
    let isDark = document.documentElement.classList.contains('dark');
    const themeObserver = new MutationObserver(() => {
      isDark = document.documentElement.classList.contains('dark');
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    const createFlake = (randomY = true): Snowflake => {
      const depth = Math.random(); // 0 = far/tiny, 1 = close/larger
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : -10 - Math.random() * 40,
        radius: 0.9 + depth * 2.4,
        speedY: 0.35 + depth * 0.95,
        driftAmp: 0.18 + depth * 0.45,
        driftSpeed: 0.6 + Math.random() * 1.1,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.25 + depth * 0.55,
        vx: 0,
        vy: 0,
      };
    };

    const flakeCount = 72;
    const flakes: Snowflake[] = Array.from({ length: flakeCount }, () =>
      createFlake(true),
    );

    const resizeCanvas = () => {
      if (!canvas || !ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resizeCanvas();

    const handleResize = () => {
      width = parent.clientWidth || 1200;
      height = parent.clientHeight || 800;
      resizeCanvas();
      if (!state.active) {
        state.targetX = width * 0.5;
        state.targetY = height * 0.38;
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      const rect = parent.getBoundingClientRect();
      state.targetX = e.clientX - rect.left;
      state.targetY = e.clientY - rect.top;
      state.active = true;
    };

    const handleMouseLeave = () => {
      state.active = false;
      state.targetX = width * 0.5;
      state.targetY = height * 0.38;
    };

    const frame = () => {
      state.time += 0.008;

      // Idle organic figure-eight drift when pointer isn't moving over canvas
      const driftX = state.active ? 0 : Math.sin(state.time * 0.9) * width * 0.14;
      const driftY = state.active ? 0 : Math.cos(state.time * 0.65) * height * 0.1;

      const desiredX = state.targetX + driftX;
      const desiredY = state.targetY + driftY;

      // Two layers with different inertia create real parallax depth
      state.x += (desiredX - state.x) * 0.075;
      state.y += (desiredY - state.y) * 0.075;

      state.sx += (width - desiredX - state.sx) * 0.032;
      state.sy += (height * 0.85 - desiredY * 0.5 - state.sy) * 0.032;

      if (primaryOrbRef.current) {
        primaryOrbRef.current.style.transform = `translate3d(${state.x - 360}px, ${state.y - 360}px, 0)`;
      }
      if (secondaryOrbRef.current) {
        secondaryOrbRef.current.style.transform = `translate3d(${state.sx - 340}px, ${state.sy - 340}px, 0)`;
      }
      if (spotlightRef.current) {
        const mask = `radial-gradient(360px circle at ${state.x}px ${state.y}px, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.35) 45%, transparent 78%)`;
        spotlightRef.current.style.maskImage = mask;
        spotlightRef.current.style.webkitMaskImage = mask;
        spotlightRef.current.style.opacity = state.active ? '1' : '0.45';
      }

      // Render subtle snowfall with gentle cursor breeze
      if (ctx) {
        ctx.clearRect(0, 0, width, height);
        const breezeRadius = 110;
        const breezeRadiusSq = breezeRadius * breezeRadius;

        for (let i = 0; i < flakes.length; i += 1) {
          const f = flakes[i];

          // Gentle horizontal sway + downward fall
          const sway = Math.sin(state.time * f.driftSpeed + f.phase) * f.driftAmp;

          // Subtle push away from cursor
          if (state.active) {
            const dx = f.x - state.x;
            const dy = f.y - state.y;
            const distSq = dx * dx + dy * dy;
            if (distSq > 1 && distSq < breezeRadiusSq) {
              const dist = Math.sqrt(distSq);
              const push = (1 - dist / breezeRadius) * 0.35;
              f.vx += (dx / dist) * push;
              f.vy += (dy / dist) * push * 0.5;
            }
          }

          f.vx *= 0.94;
          f.vy *= 0.94;
          f.x += sway + f.vx;
          f.y += f.speedY + f.vy;

          // Wrap around edges seamlessly
          if (f.y > height + 10) {
            f.y = -10;
            f.x = Math.random() * width;
            f.vx = 0;
            f.vy = 0;
          }
          if (f.x < -12) f.x = width + 12;
          if (f.x > width + 12) f.x = -12;

          ctx.beginPath();
          ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
          ctx.fillStyle = isDark
            ? `rgba(226, 238, 255, ${f.alpha})`
            : `rgba(59, 130, 246, ${f.alpha * 0.45})`;
          ctx.fill();
        }
      }

      rafId = window.requestAnimationFrame(frame);
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(parent);
    parent.addEventListener('mousemove', handleMouseMove, { passive: true });
    parent.addEventListener('mouseleave', handleMouseLeave);

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      themeObserver.disconnect();
      parent.removeEventListener('mousemove', handleMouseMove);
      parent.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Primary luminous aurora orb (smoothly follows cursor) */}
      <div
        ref={primaryOrbRef}
        className="absolute left-0 top-0 h-[720px] w-[720px] rounded-full opacity-55 blur-[110px] transition-opacity duration-700 dark:opacity-50"
        style={{
          background:
            'radial-gradient(circle at center, rgba(59, 130, 246, 0.38) 0%, rgba(56, 189, 248, 0.18) 38%, rgba(99, 102, 241, 0.08) 62%, transparent 76%)',
          willChange: 'transform',
        }}
      />

      {/* Secondary counterweight aurora orb (creates silky depth parallax) */}
      <div
        ref={secondaryOrbRef}
        className="absolute left-0 top-0 h-[680px] w-[680px] rounded-full opacity-45 blur-[120px] transition-opacity duration-700 dark:opacity-45"
        style={{
          background:
            'radial-gradient(circle at center, rgba(99, 102, 241, 0.28) 0%, rgba(37, 99, 235, 0.16) 42%, transparent 74%)',
          willChange: 'transform',
        }}
      />

      {/* Ultra-subtle precision dot grid illuminated only around the cursor */}
      <div
        ref={spotlightRef}
        className="absolute inset-0 transition-opacity duration-500"
        style={{
          backgroundImage:
            'radial-gradient(circle, rgba(59, 130, 246, 0.32) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
          opacity: 0.45,
          willChange: 'opacity',
        }}
      />

      {/* Soft snowfall layer */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full"
      />

      {/* Soft top edge ambient sheen */}
      <div
        className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent-400/40 to-transparent dark:via-accent-400/30"
      />
    </div>
  );
}
