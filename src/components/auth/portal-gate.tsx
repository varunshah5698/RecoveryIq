"use client";

import { useRef, useState } from "react";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "framer-motion";
import { cn } from "@/lib/utils";

type Portal = "STAFF" | "BORROWER";
type Side = "left" | "right";

const EASE = [0.16, 1, 0.3, 1] as const;

/**
 * One wireframe record, drawn twice: once in lime on ink, once in ink on paper.
 * The doors are the same object seen from two points of view — which is the
 * whole argument of the page.
 */
function Graticule({ kind }: { kind: "ink" | "paper" }) {
  const strong = kind === "ink" ? "rgba(185,255,102,0.6)" : "rgba(25,26,35,0.42)";
  const soft = kind === "ink" ? "rgba(185,255,102,0.2)" : "rgba(25,26,35,0.14)";
  const r = 82;

  return (
    <svg viewBox="0 0 200 200" className="h-full w-full" aria-hidden="true">
      <g fill="none" stroke={soft} strokeWidth="0.7">
        <circle cx="100" cy="100" r={r} />
        {[26, 52, 74].map((rx) => (
          <ellipse key={`meridian-${rx}`} cx="100" cy="100" rx={rx} ry={r} />
        ))}
        {[-64, -44, -22, 0, 22, 44, 64].map((dy) => {
          const rx = Math.sqrt(r * r - dy * dy);
          return (
            <ellipse key={`parallel-${dy}`} cx="100" cy="100" rx={rx} ry={rx * 0.26} />
          );
        })}
      </g>

      {/* Gyroscope: dashed rings on different axes, at different speeds. */}
      <g fill="none" stroke={strong} strokeLinecap="round" strokeWidth="0.9">
        <ellipse
          className="animate-spin"
          cx="100"
          cy="100"
          rx={r}
          ry="24"
          strokeDasharray="34 14"
          style={{ transformOrigin: "100px 100px", animationDuration: "26s" }}
        />
        <ellipse
          className="animate-spin [animation-direction:reverse]"
          cx="100"
          cy="100"
          rx={r - 8}
          ry="58"
          strokeDasharray="3 9"
          style={{ transformOrigin: "100px 100px", animationDuration: "38s" }}
        />
        <ellipse
          className="animate-spin"
          cx="100"
          cy="100"
          rx="52"
          ry={r}
          strokeDasharray="62 26"
          style={{ transformOrigin: "100px 100px", animationDuration: "52s" }}
        />
      </g>
    </svg>
  );
}

function Door({
  side,
  open,
  active,
  reduced,
  delay,
}: {
  side: Side;
  open: boolean;
  active: boolean;
  reduced: boolean;
  delay: number;
}) {
  const dir = side === "left" ? -1 : 1;
  const ink = side === "left";

  return (
    <motion.div
      className="absolute inset-0"
      style={{
        clipPath: ink ? "inset(-2% 50% -2% -2%)" : "inset(-2% -2% -2% 50%)",
        transformOrigin: ink ? "100% 50%" : "0% 50%",
      }}
      initial={
        reduced ? false : { x: dir * 210, rotateY: dir * -52, opacity: 0 }
      }
      animate={{ x: open ? dir * 13 : 0, rotateY: open ? dir * -26 : 0, opacity: 1 }}
      transition={{ type: "spring", stiffness: 105, damping: 15, mass: 0.85, delay }}
    >
      <motion.div
        className="relative h-full w-full"
        animate={reduced ? undefined : { x: [0, dir * 2.5, 0] }}
        transition={{
          duration: 8,
          repeat: Infinity,
          ease: "easeInOut",
          delay: 1.8 + delay,
        }}
      >
        <div
          className={cn(
            "absolute inset-0 rounded-full",
            ink ? "bg-ink" : "bg-[#fbfaf7]"
          )}
        />
        {ink ? (
          <div
            aria-hidden
            className="absolute inset-0 rounded-full"
            style={{
              background:
                "radial-gradient(120% 90% at 30% 18%, rgba(185,255,102,0.12), transparent 62%)",
            }}
          />
        ) : (
          <div
            aria-hidden
            className="absolute inset-0 rounded-full"
            style={{
              background:
                "radial-gradient(120% 90% at 34% 20%, #ffffff, transparent 58%)",
            }}
          />
        )}

        <div
          className={cn(
            "absolute inset-0 transition-opacity duration-500",
            active ? "opacity-100" : "opacity-[0.62]"
          )}
        >
          <Graticule kind={ink ? "ink" : "paper"} />
        </div>

        <div
          aria-hidden
          className={cn(
            "absolute inset-[11%] rounded-full border transition-colors duration-500",
            ink
              ? active
                ? "border-lime/45"
                : "border-lime/20"
              : active
                ? "border-ink/25"
                : "border-ink/10"
          )}
        />
        <div
          aria-hidden
          className={cn(
            "absolute inset-0 rounded-full border",
            ink ? "border-ink" : "border-ink/60"
          )}
        />
      </motion.div>
    </motion.div>
  );
}

export function PortalGate({ active }: { active: Portal }) {
  const reduced = Boolean(useReducedMotion());
  const stage = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState(false);

  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, { stiffness: 110, damping: 18, mass: 0.6 });
  const sy = useSpring(py, { stiffness: 110, damping: 18, mass: 0.6 });
  const rotateY = useTransform(sx, [-0.5, 0.5], [-9, 9]);
  const rotateX = useTransform(sy, [-0.5, 0.5], [7, -7]);
  const labelX = useTransform(sx, [-0.5, 0.5], [-7, 7]);
  const labelY = useTransform(sy, [-0.5, 0.5], [-5, 5]);

  const open = hovered;

  const track = (event: React.PointerEvent<HTMLDivElement>) => {
    const el = stage.current;
    if (!el || reduced) return;
    const rect = el.getBoundingClientRect();
    px.set((event.clientX - rect.left) / rect.width - 0.5);
    py.set((event.clientY - rect.top) / rect.height - 0.5);
  };

  const rest = () => {
    setHovered(false);
    px.set(0);
    py.set(0);
  };

  return (
    <div
      ref={stage}
      onPointerMove={track}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={rest}
      className="relative mx-auto flex h-[292px] w-full max-w-[400px] select-none items-center justify-center [perspective:1000px]"
    >
      {/* Ambient dial: a slow dashed orbit and a tick ring, behind everything. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <motion.div
          className="absolute h-[268px] w-[268px] rounded-full border border-dashed border-ink/20"
          animate={reduced ? undefined : { rotate: 360 }}
          transition={{ duration: 110, repeat: Infinity, ease: "linear" }}
        />
        <motion.div
          className="absolute h-[240px] w-[240px] rounded-full opacity-[0.55]"
          style={{
            background:
              "repeating-conic-gradient(from 0deg, rgba(25,26,35,0.34) 0deg 0.5deg, transparent 0.5deg 4deg)",
            maskImage:
              "radial-gradient(closest-side, transparent 85%, #000 86%, #000 97%, transparent 98%)",
            WebkitMaskImage:
              "radial-gradient(closest-side, transparent 85%, #000 86%, #000 97%, transparent 98%)",
          }}
          animate={reduced ? undefined : { rotate: -360 }}
          transition={{ duration: 160, repeat: Infinity, ease: "linear" }}
        />
      </div>

      <motion.div
        className="relative flex h-[212px] w-[212px] items-center justify-center"
        style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
      >
        {/* The platform: light that only shows when the two doors part. */}
        <div
          aria-hidden
          className="absolute inset-0 rounded-full bg-lime shadow-[0_28px_70px_-30px_rgba(25,26,35,0.5)]"
        />
        <motion.div
          aria-hidden
          className="absolute inset-0 rounded-full"
          style={{
            background:
              "radial-gradient(circle at 50% 50%, #ffffff 0%, #b9ff66 52%, #9be84a 100%)",
          }}
          animate={
            reduced
              ? undefined
              : { opacity: [0.55, 0.55, 0.95, 0.55], scale: [1, 1, 1.05, 1] }
          }
          transition={{ duration: 9, repeat: Infinity, ease: "easeInOut", delay: 1.4 }}
        />

        <Door side="left" open={open} active={active === "STAFF"} reduced={reduced} delay={0.08} />
        <Door side="right" open={open} active={active === "BORROWER"} reduced={reduced} delay={0.16} />

        {/* The seam: the only line that belongs to both doors. */}
        <span
          aria-hidden
          className={cn(
            "absolute left-1/2 top-[4%] z-10 w-px -translate-x-1/2 bg-lime transition-all duration-500",
            open
              ? "h-[92%] opacity-100 shadow-[0_0_18px_3px_rgba(185,255,102,0.85)]"
              : "h-[87%] opacity-70"
          )}
        />

      </motion.div>

      {/* Docked readouts: flat overlay, so a swinging door never slices a card. */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <motion.div
          className="relative h-[212px] w-[212px]"
          style={{ x: labelX, y: labelY }}
        >
          <motion.div
            className="absolute -right-1 top-0"
            initial={reduced ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.7, ease: EASE }}
          >
            <div
              className={cn(
                "relative rounded-2xl border bg-white px-3 py-2 transition-all duration-300",
                active === "STAFF"
                  ? "border-ink shadow-[0_12px_26px_-16px_rgba(25,26,35,0.6)]"
                  : "border-ink/25 shadow-[0_10px_22px_-18px_rgba(25,26,35,0.35)]"
              )}
            >
              <p className="font-mono text-[8px] uppercase leading-none tracking-[0.16em] text-muted">
                Collections
              </p>
              <p className="mt-1 text-[12.5px] font-semibold leading-none">Staff console</p>
              <span
                aria-hidden
                className={cn(
                  "absolute -right-1.5 top-1/2 h-2 w-2 -translate-y-1/2 rounded-full border-2 border-white transition-colors duration-300",
                  active === "STAFF" ? "bg-ink" : "bg-ink/25"
                )}
              />
            </div>
          </motion.div>

          <motion.div
            className="absolute -left-1 bottom-0"
            initial={reduced ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.82, ease: EASE }}
          >
            <div
              className={cn(
                "relative rounded-2xl border bg-ink px-3 py-2 text-white transition-all duration-300",
                active === "BORROWER"
                  ? "border-lime/70 shadow-[0_12px_26px_-16px_rgba(25,26,35,0.65)]"
                  : "border-ink/25"
              )}
            >
              <p className="font-mono text-[8px] uppercase leading-none tracking-[0.16em] text-white/45">
                Borrower
              </p>
              <p className="mt-1 text-[12.5px] font-semibold leading-none text-lime">
                Credit &amp; repay
              </p>
              <span
                aria-hidden
                className={cn(
                  "absolute -left-1.5 top-1/2 h-2 w-2 -translate-y-1/2 rounded-full border-2 border-ink transition-colors duration-300",
                  active === "BORROWER" ? "bg-lime" : "bg-white/25"
                )}
              />
            </div>
          </motion.div>
        </motion.div>
      </div>

      {/* Registration marks: technical-drawing corners. */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {[
          "left-0 top-0",
          "right-0 top-0",
          "bottom-0 left-0",
          "bottom-0 right-0",
        ].map((position) => (
          <span key={position} className={cn("absolute h-2.5 w-2.5", position)}>
            <span className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-ink/25" />
            <span className="absolute top-1/2 left-0 h-px w-full -translate-y-1/2 bg-ink/25" />
          </span>
        ))}
      </div>
    </div>
  );
}
