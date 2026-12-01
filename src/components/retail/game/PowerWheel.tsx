import { useEffect, useRef, useState } from "react";
import { motion, useAnimationControls, useMotionValueEvent, type MotionValue } from "framer-motion";
import { segmentAtPointer, type GamePrize } from "@/lib/powerUp";

/**
 * The Power Wheel artwork: an energy-themed prize wheel with chasing rim lights,
 * pegs that "tick" the pointer as they pass, and a glowing hub.
 *
 * Rotation is driven from outside (PowerUpModal animates the MotionValue), so
 * this component is purely visual plus the hub button.
 */

const C = 200; // centre of the 400x400 viewBox
const R = 172; // segment radius

type Swatch = { fill: string; text: string; sub: string };
const PALETTE: Swatch[] = [
  { fill: "#FFF6E0", text: "#0B1B33", sub: "#8A5A00" }, // cream
  { fill: "#0B8A4F", text: "#FFFFFF", sub: "#C9F7DD" }, // Tioga green
  { fill: "#FFC92E", text: "#0B1B33", sub: "#5C3B00" }, // gold
  { fill: "#12305A", text: "#FFD23F", sub: "#BFD3F2" }, // midnight
];

function polar(angleDeg: number, r: number) {
  const a = (angleDeg * Math.PI) / 180;
  return { x: C + r * Math.sin(a), y: C - r * Math.cos(a) };
}

function segmentPath(i: number, count: number) {
  const seg = 360 / count;
  const p0 = polar(i * seg, R);
  const p1 = polar((i + 1) * seg, R);
  const large = seg > 180 ? 1 : 0;
  return `M ${C} ${C} L ${p0.x} ${p0.y} A ${R} ${R} 0 ${large} 1 ${p1.x} ${p1.y} Z`;
}

interface PowerWheelProps {
  prizes: GamePrize[];
  rotation: MotionValue<number>;
  spinning: boolean;
  winnerIndex: number | null;
  canSpin: boolean;
  onSpin: () => void;
  hubLabel: string;
}

export function PowerWheel({ prizes, rotation, spinning, winnerIndex, canSpin, onSpin, hubLabel }: PowerWheelProps) {
  const count = prizes.length;
  const seg = 360 / count;
  const pointer = useAnimationControls();
  const lastSeg = useRef<number>(segmentAtPointer(rotation.get(), count));
  const [bulbPhase, setBulbPhase] = useState(0);

  // Tick the pointer each time a peg passes it, like a real wheel.
  useMotionValueEvent(rotation, "change", (v) => {
    const s = segmentAtPointer(v, count);
    if (s !== lastSeg.current) {
      lastSeg.current = s;
      pointer.start({ rotate: [0, -22, 0], transition: { duration: 0.16, ease: "easeOut" } });
      try {
        if (spinning && "vibrate" in navigator) navigator.vibrate?.(4);
      } catch {
        /* unsupported */
      }
    }
  });

  // Chasing rim lights: faster while spinning.
  useEffect(() => {
    const id = window.setInterval(() => setBulbPhase((p) => (p + 1) % 2), spinning ? 120 : 520);
    return () => window.clearInterval(id);
  }, [spinning]);

  const bulbs = Array.from({ length: 24 }, (_, i) => polar((i * 360) / 24, 189));
  const pegs = Array.from({ length: count }, (_, i) => polar(i * seg, R - 6));

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[340px] select-none">
      {/* Soft energy glow behind the wheel */}
      <div aria-hidden className="absolute inset-[6%] rounded-full bg-[radial-gradient(circle,rgba(255,201,46,0.45),rgba(11,138,79,0.15)_55%,transparent_70%)] blur-2xl motion-safe:animate-pulse" />

      <svg viewBox="0 0 400 400" className="relative h-full w-full drop-shadow-[0_18px_40px_rgba(0,0,0,0.45)]" role="img" aria-label={`Prize wheel with ${count} prizes: ${prizes.map((p) => p.label).join(", ")}`}>
        <defs>
          <linearGradient id="pu-rim" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFE58A" />
            <stop offset="50%" stopColor="#C8901A" />
            <stop offset="100%" stopColor="#FFE58A" />
          </linearGradient>
          <linearGradient id="pu-jackpot" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FF6A00" />
            <stop offset="100%" stopColor="#FFB800" />
          </linearGradient>
          <radialGradient id="pu-hub" cx="50%" cy="35%" r="70%">
            <stop offset="0%" stopColor="#2A4C7E" />
            <stop offset="100%" stopColor="#071326" />
          </radialGradient>
        </defs>

        {/* Outer rim */}
        <circle cx={C} cy={C} r={198} fill="url(#pu-rim)" />
        <circle cx={C} cy={C} r={192} fill="#0B1B33" />
        {bulbs.map((b, i) => {
          const on = (i + bulbPhase) % 2 === 0;
          return (
            <circle
              key={i}
              cx={b.x}
              cy={b.y}
              r={4.2}
              fill={on ? "#FFF3B0" : "#7A5A14"}
              style={{ filter: on ? "drop-shadow(0 0 4px #FFD23F)" : "none", transition: "fill 120ms" }}
            />
          );
        })}

        {/* Spinning face */}
        {/* Framer rotates SVG groups about their own bounding-box centre, which is the wheel centre. */}
        <motion.g style={{ rotate: rotation }}>
          {prizes.map((p, i) => {
            const sw = PALETTE[i % PALETTE.length];
            const fill = p.jackpot ? "url(#pu-jackpot)" : sw.fill;
            const textFill = p.jackpot ? "#FFFFFF" : sw.text;
            const subFill = p.jackpot ? "#FFF3C4" : sw.sub;
            const [line1, line2] = p.wheel_text.split("\n");
            const centre = i * seg + seg / 2;
            const big = (line1 || "").length > 6 ? 17 : 22;
            return (
              <g key={p.id}>
                <path d={segmentPath(i, count)} fill={fill} stroke="#E8B53A" strokeWidth={1.5} />
                <g transform={`rotate(${centre} ${C} ${C})`}>
                  <text x={C} y={C - 128} textAnchor="middle" dominantBaseline="middle" fontFamily="'Plus Jakarta Sans', Poppins, sans-serif" fontWeight={800} fontSize={big} fill={textFill}>
                    {line1}
                  </text>
                  {line2 && (
                    <text x={C} y={C - 104} textAnchor="middle" dominantBaseline="middle" fontFamily="'Plus Jakarta Sans', Poppins, sans-serif" fontWeight={700} fontSize={12} letterSpacing={1.2} fill={subFill}>
                      {line2}
                    </text>
                  )}
                  {p.jackpot && (
                    <path d={`M ${C} ${C - 86} l 4 8 9 1 -7 6 2 9 -8 -5 -8 5 2 -9 -7 -6 9 -1 z`} fill="#FFF3C4" />
                  )}
                  {p.kind === "bonus_spin" && (
                    <path d={`M ${C + 3} ${C - 92} l -9 13 h 6 l -3 11 9 -14 h -6 z`} fill={subFill} />
                  )}
                </g>
                {winnerIndex === i && !spinning && (
                  <motion.path
                    d={segmentPath(i, count)}
                    fill="#FFFFFF"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: [0, 0.45, 0, 0.35, 0] }}
                    transition={{ duration: 1.4 }}
                  />
                )}
              </g>
            );
          })}
          {pegs.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={4} fill="#FFE58A" stroke="#8A5A00" strokeWidth={1} />
          ))}
        </motion.g>

        {/* Hub */}
        <circle cx={C} cy={C} r={50} fill="url(#pu-rim)" />
        <circle cx={C} cy={C} r={45} fill="url(#pu-hub)" />
        <path d={`M ${C + 5} ${C - 30} l -16 22 h 10 l -5 17 16 -23 h -10 z`} fill="#FFD23F" />
        <text x={C} y={C + 22} textAnchor="middle" fontFamily="'Plus Jakarta Sans', Poppins, sans-serif" fontWeight={800} fontSize={13} letterSpacing={1.5} fill="#FFFFFF">
          {hubLabel}
        </text>
      </svg>

      {/* Pointer at 12 o'clock */}
      <div aria-hidden className="absolute left-1/2 top-[-4%] w-[13%] -translate-x-1/2">
      <motion.div animate={pointer} style={{ originX: 0.5, originY: 0.3 }}>
        <svg viewBox="0 0 40 52" className="w-full drop-shadow-[0_4px_6px_rgba(0,0,0,0.45)]">
          <defs>
            <linearGradient id="pu-pin" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFF0A8" />
              <stop offset="100%" stopColor="#D79A12" />
            </linearGradient>
          </defs>
          <path d="M20 50 L4 18 A16 16 0 1 1 36 18 Z" fill="url(#pu-pin)" stroke="#8A5A00" strokeWidth="1.5" />
          <circle cx="20" cy="17" r="6" fill="#0B1B33" />
        </svg>
      </motion.div>
      </div>

      {/* Hub button (real button for keyboard + screen readers) */}
      <button
        type="button"
        onClick={onSpin}
        disabled={!canSpin || spinning}
        aria-label={spinning ? "Wheel is spinning" : canSpin ? "Spin the wheel" : "No spins left"}
        className="absolute left-1/2 top-1/2 h-[25%] w-[25%] -translate-x-1/2 -translate-y-1/2 rounded-full focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#FFD23F]/70 enabled:cursor-pointer enabled:active:scale-95 transition-transform disabled:cursor-not-allowed"
      />
    </div>
  );
}

export default PowerWheel;
