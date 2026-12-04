import { useEffect, useId, useRef } from "react";

export interface HeroSnowfallProps {
  /** Maximum height (in px) of the accumulated snowbank at the base of the hero. */
  maxPileHeight?: number;
  /** Desktop snowflake count (automatically halved on mobile). */
  flakeCount?: number;
  /** Tailwind z-index utility class for positioning inside the hero container. */
  zIndexClass?: string;
}

interface Flake {
  x: number;
  y: number;
  r: number;
  speedY: number;
  driftX: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  opacity: number;
  crystal: boolean;
  rotation: number;
  rotSpeed: number;
}

const COL_STEP = 4;

/**
 * Seeds a gentle, natural-looking initial snow dusting across the bottom base
 * so the winter rim is visible immediately and grows as falling flakes land on it.
 */
export function createInitialSnowBank(cols: number, initialHeight = 5): Float32Array {
  const bank = new Float32Array(cols);
  for (let i = 0; i < cols; i++) {
    const t = i / Math.max(1, cols - 1);
    const wave =
      Math.sin(t * Math.PI * 3.2 + 0.4) * 1.4 +
      Math.cos(t * Math.PI * 7.5) * 0.65 +
      Math.pow(Math.abs(t - 0.5) * 2, 2.2) * 2.2;
    bank[i] = Math.max(2, initialHeight + wave);
  }
  return bank;
}

/**
 * Deposits a landed snowflake onto the snowbank height map using a smooth Gaussian bell
 * so the snow piles into soft pillowy drifts.
 */
export function depositSnowflake(
  bank: Float32Array,
  colIndex: number,
  amount: number,
  maxHeight: number,
) {
  const len = bank.length;
  if (len === 0) return;
  const center = Math.max(0, Math.min(len - 1, Math.round(colIndex)));
  const radius = 5;
  for (let offset = -radius; offset <= radius; offset++) {
    const idx = center + offset;
    if (idx < 0 || idx >= len) continue;
    const falloff = Math.exp(-(offset * offset) / (2 * 2.1 * 2.1));
    bank[idx] = Math.min(maxHeight, bank[idx] + amount * falloff);
  }
}

/** Smooths sharp peaks so accumulated snow always settles into organic drifts. */
export function relaxSnowBank(bank: Float32Array, passes = 1) {
  const len = bank.length;
  if (len < 3) return;
  for (let p = 0; p < passes; p++) {
    for (let i = 1; i < len - 1; i++) {
      bank[i] = bank[i] * 0.72 + (bank[i - 1] + bank[i + 1]) * 0.14;
    }
  }
}

function createFlake(width: number, height: number, randomY: boolean): Flake {
  const depth = Math.random();
  const crystal = Math.random() < 0.14 && depth > 0.55;
  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height * 0.85 : -8 - Math.random() * 28,
    r: crystal ? 2.4 + depth * 2.0 : 0.9 + depth * 1.9,
    speedY: 0.35 + depth * 0.68,
    driftX: (Math.random() - 0.38) * 0.26,
    swayAmp: 0.2 + Math.random() * 0.45,
    swayFreq: 0.01 + Math.random() * 0.014,
    phase: Math.random() * Math.PI * 2,
    opacity: 0.4 + depth * 0.5,
    crystal,
    rotation: Math.random() * Math.PI * 2,
    rotSpeed: (Math.random() - 0.5) * 0.014,
  };
}

function drawCrystal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rotation: number,
  opacity: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.strokeStyle = `rgba(232, 246, 255, ${opacity})`;
  ctx.lineWidth = Math.max(0.7, r * 0.18);
  ctx.lineCap = "round";
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    const branchAt = -r * 0.56;
    const branchLen = r * 0.26;
    ctx.moveTo(0, branchAt);
    ctx.lineTo(-branchLen, branchAt - branchLen * 0.65);
    ctx.moveTo(0, branchAt);
    ctx.lineTo(branchLen, branchAt - branchLen * 0.65);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSnowBank(
  ctx: CanvasRenderingContext2D,
  bank: Float32Array,
  width: number,
  height: number,
) {
  const cols = bank.length;
  if (cols < 2) return;

  const traceCrest = (yOffset: number) => {
    ctx.beginPath();
    ctx.moveTo(0, height);
    const firstY = height - bank[0] - yOffset;
    ctx.lineTo(0, firstY);

    for (let i = 0; i < cols - 1; i++) {
      const x0 = i * COL_STEP;
      const y0 = height - bank[i] - yOffset;
      const x1 = Math.min(width, (i + 1) * COL_STEP);
      const y1 = height - bank[i + 1] - yOffset;
      const mx = (x0 + x1) * 0.5;
      const my = (y0 + y1) * 0.5;
      ctx.quadraticCurveTo(x0, y0, mx, my);
    }

    const lastY = height - bank[cols - 1] - yOffset;
    ctx.lineTo(width, lastY);
    ctx.lineTo(width, height);
    ctx.closePath();
  };

  // Soft icy halo peeking slightly behind the main snowdrift
  traceCrest(2);
  ctx.fillStyle = "rgba(186, 230, 253, 0.28)";
  ctx.fill();

  // Main soft white snowdrift bank anchored flush to the hero base
  traceCrest(0);
  const grad = ctx.createLinearGradient(0, height - 26, 0, height);
  grad.addColorStop(0, "rgba(255, 255, 255, 0.96)");
  grad.addColorStop(0.55, "rgba(241, 249, 255, 0.92)");
  grad.addColorStop(1, "rgba(219, 238, 252, 0.88)");
  ctx.fillStyle = grad;
  ctx.fill();

  // Crisp bright highlight along the snow crest
  ctx.beginPath();
  for (let i = 0; i < cols - 1; i++) {
    const x0 = i * COL_STEP;
    const y0 = height - bank[i];
    const x1 = Math.min(width, (i + 1) * COL_STEP);
    const y1 = height - bank[i + 1];
    const mx = (x0 + x1) * 0.5;
    const my = (y0 + y1) * 0.5;
    if (i === 0) ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(x0, y0, mx, my);
  }
  ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
  ctx.lineWidth = 1.25;
  ctx.stroke();
}

/**
 * Hero-scoped Cold Snow effect:
 * 1. Organic, patchy window-frost texture (fractal ice-crystal condensation patches on select
 *    parts of the right & left edges, leaving most of the perimeter clean and unobstructed).
 * 2. Gentle falling snowflakes that realistically pile into smooth snowdrifts at the hero base.
 */
const HeroSnowfall = ({
  maxPileHeight = 20,
  flakeCount = 36,
  zIndexClass = "z-[15]",
}: HeroSnowfallProps) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const snowCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const snowCanvas = snowCanvasRef.current;
    const parent = snowCanvas?.parentElement;
    if (!snowCanvas || !parent) return;
    const snowCtx = snowCanvas.getContext("2d");
    if (!snowCtx) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = Math.max(1, parent.clientWidth);
    let height = Math.max(1, parent.clientHeight);
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let cols = Math.max(8, Math.ceil(width / COL_STEP) + 1);
    let bank = createInitialSnowBank(cols, Math.min(6, maxPileHeight * 0.28));

    const getCount = (w: number) =>
      w < 640 ? Math.max(14, Math.round(flakeCount * 0.5)) : flakeCount;
    let flakes: Flake[] = Array.from({ length: getCount(width) }, () =>
      createFlake(width, height, true),
    );

    const applySize = () => {
      const nextW = Math.max(1, parent.clientWidth);
      const nextH = Math.max(1, parent.clientHeight);
      width = nextW;
      height = nextH;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);

      snowCanvas.width = Math.floor(width * dpr);
      snowCanvas.height = Math.floor(height * dpr);
      snowCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const nextCols = Math.max(8, Math.ceil(width / COL_STEP) + 1);
      if (nextCols !== cols) {
        const nextBank = new Float32Array(nextCols);
        for (let i = 0; i < nextCols; i++) {
          const srcIdx = Math.min(cols - 1, Math.floor((i / nextCols) * cols));
          nextBank[i] = bank[srcIdx];
        }
        bank = nextBank;
        cols = nextCols;
      }

      const targetCount = getCount(width);
      if (flakes.length < targetCount) {
        while (flakes.length < targetCount) flakes.push(createFlake(width, height, true));
      } else if (flakes.length > targetCount) {
        flakes = flakes.slice(0, targetCount);
      }

      if (reducedMotion) {
        snowCtx.clearRect(0, 0, width, height);
        drawSnowBank(snowCtx, bank, width, height);
      }
    };

    applySize();

    if (reducedMotion) {
      const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(applySize) : null;
      ro?.observe(parent);
      return () => ro?.disconnect();
    }

    let inView = true;
    let tabHidden = document.visibilityState === "hidden";
    let rafId = 0;
    let tick = 0;

    const effectiveMaxPile = () => Math.min(maxPileHeight, Math.max(12, height * 0.08));

    const render = () => {
      if (!inView || tabHidden) return;
      tick += 1;
      snowCtx.clearRect(0, 0, width, height);

      const pileCap = effectiveMaxPile();

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += f.speedY;
        f.x += f.driftX + Math.sin(tick * f.swayFreq + f.phase) * f.swayAmp;
        if (f.crystal) f.rotation += f.rotSpeed;

        if (f.x > width + 10) f.x = -8;
        else if (f.x < -10) f.x = width + 8;

        const col = Math.max(0, Math.min(cols - 1, Math.floor(f.x / COL_STEP)));
        const surfaceY = height - bank[col];

        if (f.y >= surfaceY) {
          depositSnowflake(bank, col, 0.55 + f.r * 0.28, pileCap);
          flakes[i] = createFlake(width, height, false);
          continue;
        }

        if (f.crystal) {
          drawCrystal(snowCtx, f.x, f.y, f.r, f.rotation, f.opacity);
        } else {
          snowCtx.beginPath();
          snowCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          snowCtx.fillStyle = `rgba(240, 249, 255, ${f.opacity})`;
          snowCtx.fill();
        }
      }

      if (tick % 8 === 0) {
        relaxSnowBank(bank, 1);
      }

      drawSnowBank(snowCtx, bank, width, height);
      rafId = window.requestAnimationFrame(render);
    };

    const startIfActive = () => {
      if (inView && !tabHidden) {
        cancelAnimationFrame(rafId);
        rafId = window.requestAnimationFrame(render);
      }
    };

    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(applySize) : null;
    ro?.observe(parent);

    const io =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            ([entry]) => {
              inView = entry.isIntersecting;
              if (inView) startIfActive();
              else cancelAnimationFrame(rafId);
            },
            { threshold: 0.01 },
          )
        : null;
    io?.observe(parent);

    const onVisibility = () => {
      tabHidden = document.visibilityState === "hidden";
      if (!tabHidden) startIfActive();
      else cancelAnimationFrame(rafId);
    };
    document.addEventListener("visibilitychange", onVisibility);

    startIfActive();

    return () => {
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      io?.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [maxPileHeight, flakeCount]);

  const filterId = `frost-tex-${uid}`;
  const streakFilterId = `frost-streak-${uid}`;
  const maskId = `frost-patch-mask-${uid}`;

  return (
    <>
      {/* Realistic patchy window-frost (Antigravity chatbox style): fine crystalline noise + soft
          feathered diagonal ice-grain masked strictly into organic edge patches (NOT all around) */}
      <svg
        aria-hidden="true"
        data-testid="hero-frost-patches"
        className={`pointer-events-none absolute inset-0 w-full h-full rounded-[inherit] select-none mix-blend-screen ${zIndexClass}`}
        preserveAspectRatio="none"
        viewBox="0 0 1000 400"
      >
        <defs>
          {/* Fine crystalline windowpane frost grain */}
          <filter id={filterId} x="0%" y="0%" width="100%" height="100%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.065 0.095"
              numOctaves={4}
              seed={14}
              result="fine"
            />
            <feColorMatrix
              in="fine"
              type="matrix"
              values="0 0 0 0 0.86
                      0 0 0 0 0.94
                      0 0 0 0 1
                      0 0 0 1.45 -0.62"
              result="iceGrain"
            />
          </filter>

          {/* Subtle directional icy streaks (anisotropic frost texture like frozen glass) */}
          <filter id={streakFilterId} x="0%" y="0%" width="100%" height="100%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.024 0.11"
              numOctaves={3}
              seed={7}
              result="wisps"
            />
            <feColorMatrix
              in="wisps"
              type="matrix"
              values="0 0 0 0 0.90
                      0 0 0 0 0.96
                      0 0 0 0 1
                      0 0 0 1.65 -0.82"
              result="iceWisps"
            />
          </filter>

          {/* Soft organic patch gradients — only select edge zones, leaving most edges clean */}
          <radialGradient id={`${maskId}-r1`} cx="100%" cy="18%" r="22%" fx="100%" fy="12%">
            <stop offset="0%" stopColor="white" stopOpacity="0.88" />
            <stop offset="42%" stopColor="white" stopOpacity="0.34" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${maskId}-r2`} cx="98%" cy="74%" r="17%" fx="100%" fy="78%">
            <stop offset="0%" stopColor="white" stopOpacity="0.62" />
            <stop offset="48%" stopColor="white" stopOpacity="0.18" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${maskId}-l1`} cx="0%" cy="82%" r="16%" fx="0%" fy="86%">
            <stop offset="0%" stopColor="white" stopOpacity="0.58" />
            <stop offset="45%" stopColor="white" stopOpacity="0.16" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${maskId}-l2`} cx="2%" cy="16%" r="13%" fx="0%" fy="10%">
            <stop offset="0%" stopColor="white" stopOpacity="0.48" />
            <stop offset="48%" stopColor="white" stopOpacity="0.12" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </radialGradient>

          <mask id={maskId}>
            <rect width="1000" height="400" fill="black" />
            {/* Organic frost patches along the right edge & subtle patches on the left edge */}
            <ellipse cx="975" cy="70" rx="185" ry="135" fill={`url(#${maskId}-r1)`} />
            <ellipse cx="985" cy="300" rx="145" ry="110" fill={`url(#${maskId}-r2)`} />
            <ellipse cx="18" cy="325" rx="135" ry="95" fill={`url(#${maskId}-l1)`} />
            <ellipse cx="22" cy="58" rx="115" ry="80" fill={`url(#${maskId}-l2)`} />
          </mask>
        </defs>

        <g mask={`url(#${maskId})`} opacity={0.58}>
          {/* Soft condensation haze behind the crystal grain */}
          <rect width="1000" height="400" fill="rgba(218, 238, 255, 0.16)" />
          {/* Fine ice-crystal window grain */}
          <rect width="1000" height="400" filter={`url(#${filterId})`} />
          {/* Delicate diagonal frozen-glass streaks */}
          <rect
            width="1000"
            height="400"
            filter={`url(#${streakFilterId})`}
            opacity={0.75}
            transform="rotate(-14 500 200)"
          />
        </g>
      </svg>

      {/* Subtle thin icy rim along the card border */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 rounded-[inherit] select-none ${zIndexClass}`}
        style={{
          boxShadow: "inset 0 0 0 1px rgba(224, 242, 254, 0.22)",
        }}
      />

      {/* Falling snowflakes & soft piling snowbank along the hero base */}
      <canvas
        ref={snowCanvasRef}
        aria-hidden="true"
        data-testid="hero-snowfall-canvas"
        className={`pointer-events-none absolute inset-0 w-full h-full rounded-[inherit] select-none ${zIndexClass}`}
      />
    </>
  );
};

export default HeroSnowfall;
