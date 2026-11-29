"use client";

import { Suspense, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Bloom, EffectComposer, Noise, Vignette } from "@react-three/postprocessing";
import * as THREE from "three";
import type { MutableRefObject } from "react";

/**
 * The recovery engine: one continuous 3D world, driven by scroll progress.
 *
 * 0 scattered   accounts arrive as loose records in the dark
 * 1 intake      they stream forward out of depth
 * 2 record      the grid resolves into one clean book
 * 3 score       a lime scan passes and lights each factor
 * 4 route       the book splits into field and digital lanes
 * 5 verify      both lanes close on the case file
 * 6 portfolio   camera pulls back to the whole book
 */

export const ENGINE_STAGES = 7;

const INK = "#0b0c11";
const PAPER = "#f4f2ea";
const PAPER_WARM = "#e6e2d6";
const LIME = "#b9ff66";

const COLS = 9;
const ROWS = 9;
const PLANE_YAW = Math.atan2(0.34, 0.46);
const COUNT = COLS * ROWS;

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (v: number) => {
  const x = clamp01(v);
  return x * x * (3 - 2 * x);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const keys = (arr: number[], t: number) => {
  const i = Math.min(arr.length - 2, Math.max(0, Math.floor(t)));
  return mix(arr[i], arr[i + 1], smooth(t - i));
};

/* ------------------------------------------------------------- textures */

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

type Variant = "paper" | "warm" | "accent";

const CARD_FACTS = [
  { id: "0115", amount: "₹92,400", dpd: "61 dpd", branch: "field · chennai", pct: 0.62 },
  { id: "0087", amount: "₹1,48,000", dpd: "94 dpd", branch: "digital · pune", pct: 0.78 },
  { id: "0231", amount: "₹36,750", dpd: "18 dpd", branch: "field · indore", pct: 0.31 },
  { id: "0442", amount: "₹2,10,600", dpd: "127 dpd", branch: "legal · mumbai", pct: 0.9 },
  { id: "0196", amount: "₹64,200", dpd: "42 dpd", branch: "digital · jaipur", pct: 0.44 },
  { id: "0308", amount: "₹18,900", dpd: "9 dpd", branch: "field · kochi", pct: 0.18 },
  { id: "0122", amount: "₹3,74,500", dpd: "156 dpd", branch: "legal · delhi", pct: 0.96 },
  { id: "0405", amount: "₹88,100", dpd: "73 dpd", branch: "field · nagpur", pct: 0.67 },
  { id: "0264", amount: "₹27,300", dpd: "26 dpd", branch: "digital · surat", pct: 0.37 },
  { id: "0351", amount: "₹1,19,800", dpd: "88 dpd", branch: "field · lucknow", pct: 0.72 },
  { id: "0173", amount: "₹52,600", dpd: "35 dpd", branch: "digital · bhopal", pct: 0.41 },
  { id: "0488", amount: "₹4,26,000", dpd: "181 dpd", branch: "legal · bengaluru", pct: 0.99 },
];

function makeCardTexture(variant: Variant, seed = 0) {
  const fact = CARD_FACTS[seed % CARD_FACTS.length];
  const w = 512;
  const h = 320;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const accent = variant === "accent";
  const bg = accent ? LIME : variant === "warm" ? PAPER_WARM : PAPER;
  const ink = accent ? "rgba(15,16,22,0.88)" : "rgba(15,16,22,0.8)";
  const faint = accent ? "rgba(15,16,22,0.34)" : "rgba(15,16,22,0.26)";
  const hair = accent ? "rgba(15,16,22,0.3)" : "rgba(15,16,22,0.13)";

  roundRect(ctx, 6, 6, w - 12, h - 12, 26);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = accent ? "rgba(15,16,22,0.35)" : "rgba(15,16,22,0.1)";
  ctx.stroke();

  ctx.fillStyle = ink;
  ctx.font = "600 26px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(`RIQ-2026-${fact.id}`, 40, 66);

  ctx.fillStyle = accent ? "rgba(15,16,22,0.9)" : "rgba(185,255,102,0.95)";
  ctx.beginPath();
  ctx.arc(w - 48, 57, 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = ink;
  ctx.font = "600 62px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(fact.amount, 40, 158);

  ctx.fillStyle = faint;
  ctx.font = "500 22px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(fact.dpd, 40, 200);

  ctx.fillStyle = hair;
  roundRect(ctx, 40, 226, w - 80, 10, 5);
  ctx.fill();

  ctx.fillStyle = accent ? "rgba(15,16,22,0.85)" : "rgba(15,16,22,0.55)";
  roundRect(ctx, 40, 226, (w - 80) * fact.pct, 10, 5);
  ctx.fill();

  ctx.fillStyle = faint;
  ctx.font = "500 20px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(fact.branch, 40, 280);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function makeCaseTexture() {
  const w = 640;
  const h = 860;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const ink = "rgba(15,16,22,0.86)";
  const faint = "rgba(15,16,22,0.4)";
  const hair = "rgba(15,16,22,0.12)";

  roundRect(ctx, 4, 4, w - 8, h - 8, 30);
  ctx.fillStyle = PAPER;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(15,16,22,0.1)";
  ctx.stroke();

  ctx.fillStyle = LIME;
  roundRect(ctx, w - 34, 26, 10, h - 52, 5);
  ctx.fill();

  ctx.fillStyle = ink;
  ctx.font = "600 30px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText("RIQ-2026-0115", 48, 84);

  ctx.fillStyle = "rgba(15,16,22,0.42)";
  ctx.font = "500 19px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText("ILLUSTRATIVE", w - 178, 82);

  ctx.strokeStyle = hair;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(48, 116);
  ctx.lineTo(w - 48, 116);
  ctx.stroke();

  ctx.fillStyle = ink;
  ctx.font = "600 44px ui-sans-serif, system-ui, sans-serif";
  ctx.fillText("Ishaan Rao", 48, 186);

  ctx.fillStyle = faint;
  ctx.font = "500 24px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText("•••• 5618 · Chennai 600028", 48, 224);

  ctx.fillStyle = ink;
  ctx.font = "600 84px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText("62", w - 168, 206);

  ctx.fillStyle = faint;
  ctx.font = "500 21px ui-sans-serif, system-ui, sans-serif";
  ctx.fillText("Risk · High", w - 168, 244);

  const cols = ["Outstanding", "Days overdue", "Missed EMIs"];
  const vals = ["₹3.31L", "158", "7"];
  ctx.strokeStyle = hair;
  ctx.beginPath();
  ctx.moveTo(48, 300);
  ctx.lineTo(w - 48, 300);
  ctx.stroke();

  cols.forEach((label, i) => {
    const x = 56 + i * ((w - 112) / 3);
    ctx.fillStyle = faint;
    ctx.font = "500 18px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText(label, x, 342);
    ctx.fillStyle = ink;
    ctx.font = "600 28px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(vals[i], x, 380);
  });

  const factors: [string, number][] = [
    ["Days past due", 0.96],
    ["Missed EMIs", 0.58],
    ["Promise fulfilment", 0.74],
    ["Overdue share", 0.52],
  ];

  factors.forEach(([label, value], i) => {
    const y = 450 + i * 56;
    ctx.fillStyle = "rgba(15,16,22,0.55)";
    ctx.font = "500 22px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText(label, 48, y);

    ctx.fillStyle = hair;
    roundRect(ctx, 300, y - 14, w - 348, 10, 5);
    ctx.fill();
    ctx.fillStyle = ink;
    roundRect(ctx, 300, y - 14, (w - 348) * value, 10, 5);
    ctx.fill();
  });

  ctx.strokeStyle = hair;
  ctx.beginPath();
  ctx.moveTo(48, 700);
  ctx.lineTo(w - 48, 700);
  ctx.stroke();

  ctx.fillStyle = faint;
  ctx.font = "500 22px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText("TXN-2026-4B21 · 27 Nov", 48, 752);

  ctx.fillStyle = ink;
  ctx.font = "600 34px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText("₹25,000 received", 48, 796);

  ctx.save();
  ctx.translate(w - 176, 790);
  ctx.rotate(-0.06);
  ctx.fillStyle = LIME;
  roundRect(ctx, 0, -34, 150, 56, 6);
  ctx.fill();
  ctx.fillStyle = "rgba(15,16,22,0.9)";
  ctx.font = "700 24px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText("VERIFIED", 22, 3);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/* ---------------------------------------------------------------- cards */

interface Slot {
  index: number;
  variant: Variant;
  grid: THREE.Vector3;
  scatter: THREE.Vector3;
  lane: number;
  row: number;
  col: number;
  angle: number;
  radius: number;
  skyline: number;
  tumble: [number, number, number];
  phase: number;
}

function buildSlots(count: number): Slot[] {
  const slots: Slot[] = [];
  const cx = (COLS - 1) / 2;
  const cy = (ROWS - 1) / 2;
  const gapX = 0.46;
  const gapY = 0.42;

  for (let i = 0; i < count; i++) {
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    const seed = Math.sin(row * 12.9898 + col * 78.233) * 43758.5453;
    const rnd = (n: number) => ((seed * (n + 1)) % 1 + 1) % 1;
    const centred = (n: number) => rnd(n) - 0.5;

    const x = (col - cx) * gapX;
    const y = (cy - row) * gapY;

    slots.push({
      index: i,
      variant: rnd(9) > 0.88 ? "accent" : rnd(10) > 0.7 ? "warm" : "paper",
      grid: new THREE.Vector3(x, y, -col * 0.34 - row * 0.03),
      scatter: new THREE.Vector3(
        x * 2.9 + centred(1) * 5.2 + 1.4,
        y * 3.3 + centred(2) * 4.2,
        centred(3) * 8 - 3.2
      ),
      lane: col < COLS / 2 ? -1 : 1,
      row,
      col,
      angle: (i / count) * Math.PI * 2,
      radius: 2.5 + (row / ROWS) * 1.15,
      skyline: 0.35 + rnd(4) * 2.4,
      tumble: [centred(5) * 1.1, centred(6) * 1.5, centred(7) * 1.4],
      phase: rnd(8) * Math.PI * 2,
    });
  }
  return slots;
}

function Cards({ progressRef, count }: { progressRef: MutableRefObject<number>; count: number }) {
  const group = useRef<THREE.Group>(null);
  const slots = useMemo(() => buildSlots(count), [count]);
  const geometry = useMemo(() => new THREE.PlaneGeometry(0.5, 0.3125), []);

  // A pool of distinct faces. One shared "₹92,400" card repeated 64 times is
  // what made the field read as wallpaper instead of a book of real accounts.
  const materials = useMemo(() => {
    const build = (variant: Variant, seed: number) => {
      const accent = variant === "accent";
      return new THREE.MeshStandardMaterial({
        map: makeCardTexture(variant, seed),
        roughness: accent ? 0.5 : variant === "warm" ? 0.86 : 0.82,
        metalness: 0.02,
        transparent: true,
        alphaTest: 0.35,
        emissive: new THREE.Color(accent ? LIME : variant === "warm" ? "#2a2c33" : "#20222a"),
        emissiveIntensity: accent ? 0.9 : variant === "warm" ? 0.12 : 0.1,
        toneMapped: !accent,
      });
    };
    const paper = Array.from({ length: 8 }, (_, i) => build("paper", i));
    const warm = Array.from({ length: 5 }, (_, i) => build("warm", i + 3));
    const accent = Array.from({ length: 3 }, (_, i) => build("accent", i + 6));
    return { paper, warm, accent };
  }, []);

  const faceFor = (slot: Slot, i: number) => {
    const pool = materials[slot.variant];
    return pool[i % pool.length];
  };

  const target = useMemo(() => new THREE.Vector3(), []);
  const intro = useRef(0);

  useFrame(({ clock }, delta) => {
    const g = group.current;
    if (!g) return;

    intro.current = Math.min(1, intro.current + delta * 0.55);
    const enter = smooth(intro.current);
    const time = clock.elapsedTime;
    const t = clamp01(progressRef.current) * (ENGINE_STAGES - 1);
    const settle = smooth(t / (ENGINE_STAGES - 1));

    // Framing: wide and centred when scattered, compact and right of the copy
    // once the book resolves. This is what makes the composition read.
    const gs = keys([1.25, 1.15, 1.12, 1.1, 1.08, 1.02, 0.86], t);
    const gx = keys([0.9, 0.8, 2.6, 2.55, 3.3, 2.8, 4.1], t);
    const gy = keys([0, 0, -0.1, -0.05, -0.05, 0, -0.15], t);
    g.scale.setScalar(gs);
    g.position.x += (gx - g.position.x) * 0.08;
    g.position.y += (gy - g.position.y) * 0.08;
    g.rotation.y += ((settle * -0.22 + Math.sin(time * 0.22) * 0.2 * (1 - settle * 0.5)) - g.rotation.y) * 0.06;
    g.rotation.x += ((settle * 0.06 + Math.cos(time * 0.18) * 0.09 * (1 - settle * 0.5)) - g.rotation.x) * 0.06;

    g.children.forEach((child, i) => {
      const s = slots[i];
      if (!s) return;

      // Two 4-wide lanes: spread each lane by its own column index.
      const laneCol = s.col % (COLS / 2);
      const laneX = s.lane * (1.55 + laneCol * 0.48);
      const px = keys([s.scatter.x, s.scatter.x * 0.55, s.grid.x, s.grid.x * 0.97, laneX, Math.cos(s.angle) * s.radius * 1.4, s.grid.x * 1.55], t);
      const py = keys([s.scatter.y, s.scatter.y * 0.5, s.grid.y, s.grid.y * 0.97, s.grid.y * 0.98, Math.sin(s.angle) * s.radius * 0.7, s.grid.y * 1.12], t);
      const pz = keys([s.scatter.z, -1.2, 0, 0, -0.3 - s.row * 0.04, -0.5, -0.3 + s.row * 0.06], t);

      target.set(px, py, pz);

      // Idle life. At the top of the page the field must visibly breathe and
      // drift in depth, otherwise the hero reads as a still image.
      const idle = 1 - smooth(t / 1.1);
      const breathe = 0.5 + 0.5 * Math.sin(time * 0.55 + s.phase);
      target.x += Math.sin(time * 0.42 + s.phase) * (0.06 + 0.34 * idle);
      target.y += Math.cos(time * 0.37 + s.phase * 1.3) * (0.05 + 0.26 * idle);
      target.z += Math.sin(time * 0.31 + s.phase * 0.7) * (0.12 + 0.9 * idle) + breathe * 0.18 * idle;

      // Entrance: the book flies in out of depth on load.
      target.x *= 0.55 + 0.45 * enter;
      target.y *= 0.55 + 0.45 * enter;
      target.z -= (1 - enter) * 11;

      child.position.lerp(target, 0.18);

      const spin = 1 - smooth(t / 1.9);
      const roll = 0.04 + 0.1 * idle;
      const align = smooth((t - 0.9) / 1.3);
      // Yaw matches the slope of the receding plane (atan(0.34 / 0.46)),
      // so the book reads as one solid object in perspective.
      child.rotation.z += ((s.tumble[2] * spin + Math.sin(time * 0.35 + s.phase) * roll) - child.rotation.z) * 0.1;
      child.rotation.y += ((s.tumble[1] * spin + PLANE_YAW * align + Math.sin(time * 0.28 + s.phase * 1.7) * roll) - child.rotation.y) * 0.1;
      child.rotation.x += ((s.tumble[0] * spin * 0.6 + Math.cos(time * 0.24 + s.phase) * roll * 0.8) - child.rotation.x) * 0.1;
    });
  });

  return (
    <group ref={group}>
      {slots.map((slot, i) => (
        <mesh
          key={i}
          geometry={geometry}
          material={faceFor(slot, i)}
          position={slot.scatter}
          rotation={slot.tumble}
        />
      ))}
    </group>
  );
}

/* ------------------------------------------------------------ case file */

function CaseFile({ progressRef }: { progressRef: MutableRefObject<number> }) {
  const group = useRef<THREE.Group>(null);
  const texture = useMemo(() => makeCaseTexture(), []);
  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: texture,
        roughness: 0.62,
        metalness: 0.04,
        transparent: true,
        alphaTest: 0.3,
        emissive: new THREE.Color("#ffffff"),
        emissiveIntensity: 0.02,
      }),
    [texture]
  );

  useFrame(({ clock }) => {
    const g = group.current;
    if (!g) return;
    const t = clamp01(progressRef.current) * (ENGINE_STAGES - 1);
    const time = clock.elapsedTime;

    const scale = keys([0, 0, 0.92, 0.94, 0.7, 0.96, 0.62], t);
    g.scale.setScalar(Math.max(0.001, scale));
    g.position.x = keys([0, 0, 4.3, 4.25, 3.3, 2.6, 7.3], t);
    g.position.y = keys([0, 0, 0.15, 0.1, 2.35, 0.15, 2.05], t);
    g.position.z = keys([0, 0, 2.1, 2.2, 1.5, 2.4, 1.3], t);
    g.rotation.y = keys([0, 0, 0, -0.22, -0.3, -0.12, 0], t) + Math.sin(time * 0.35) * 0.06 * (scale > 0.5 ? 1 : 0);
    g.rotation.x = Math.sin(time * 0.26) * 0.035;
  });

  return (
    <group ref={group} scale={0.001}>
      <mesh material={material}>
        <planeGeometry args={[1.5, 2.02]} />
      </mesh>
    </group>
  );
}

/* ---------------------------------------------------------------- light */

function ScanPlane({ progressRef }: { progressRef: MutableRefObject<number> }) {
  const band = useRef<THREE.Mesh>(null);
  const line = useRef<THREE.Mesh>(null);
  const material = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: LIME,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    []
  );
  const lineMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: "#eaffc9",
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    []
  );

  useFrame(({ clock }) => {
    const t = clamp01(progressRef.current) * (ENGINE_STAGES - 1);
    const active = smooth((t - 2.1) / 0.9) * (1 - smooth((t - 3.4) / 0.6));
    const sweep = (Math.sin(clock.elapsedTime * 1.05) * 0.5 + 0.5) * 3.0 - 1.5;
    if (band.current) band.current.position.y = sweep;
    if (line.current) line.current.position.y = sweep;
    material.opacity = active * 0.05;
    lineMaterial.opacity = active * 0.9;
  });

  return (
    <group position={[3.1, 0, 0.5]}>
      <mesh ref={band} material={material}>
        <planeGeometry args={[3.3, 0.5]} />
      </mesh>
      <mesh ref={line} material={lineMaterial}>
        <planeGeometry args={[3.3, 0.006]} />
      </mesh>
    </group>
  );
}

function RouteArcs({ progressRef }: { progressRef: MutableRefObject<number> }) {
  const group = useRef<THREE.Group>(null);
  const materialA = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: "#ffffff",
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    []
  );
  const materialB = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: LIME,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    []
  );

  useFrame(() => {
    const t = clamp01(progressRef.current) * (ENGINE_STAGES - 1);
    const active = smooth((t - 3.2) / 0.8) * (1 - smooth((t - 5.1) / 0.6));
    if (group.current) group.current.visible = active > 0.01;
    materialA.opacity = active * 0.34;
    materialB.opacity = active * 0.5;
  });

  return (
    <group ref={group} position={[3.3, 1.0, 0.9]}>
      <mesh material={materialA} position={[-2.4, 0.1, 0]}>
        <ringGeometry args={[1.75, 1.76, 96, 1, Math.PI * 0.55, Math.PI * 0.9]} />
      </mesh>
      <mesh material={materialB} position={[2.4, 0.1, 0]}>
        <ringGeometry args={[1.75, 1.76, 96, 1, Math.PI * 0.55, Math.PI * 0.9]} />
      </mesh>
    </group>
  );
}

function HeroPulse({ progressRef }: { progressRef: MutableRefObject<number> }) {
  const bar = useRef<THREE.Mesh>(null);
  const material = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: LIME,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    []
  );

  useFrame(({ clock }) => {
    const t = clamp01(progressRef.current) * (ENGINE_STAGES - 1);
    const visible = 1 - smooth(t / 0.8);
    const cycle = (clock.elapsedTime % 7) / 7;
    const sweep = 5.4 - cycle * 10.8;
    if (bar.current) bar.current.position.y = sweep;
    material.opacity = visible * (0.3 - Math.abs(cycle - 0.5) * 0.5) * 1.2;
  });

  return (
    <mesh ref={bar} material={material} position={[0, 0, 2.2]}>
      <planeGeometry args={[26, 0.012]} />
    </mesh>
  );
}

function Dust({ count = 420 }: { count?: number }) {
  const points = useRef<THREE.Points>(null);
  const geometry = useMemo(() => {
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 22;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 14;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 16 - 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return geo;
  }, [count]);

  useFrame(({ clock }) => {
    if (!points.current) return;
    points.current.rotation.y = clock.elapsedTime * 0.035;
    points.current.rotation.z = Math.sin(clock.elapsedTime * 0.08) * 0.06;
    points.current.position.y = Math.sin(clock.elapsedTime * 0.22) * 0.55;
  });

  return (
    <points ref={points} geometry={geometry}>
      <pointsMaterial
        color="#cfd6c0"
        size={0.026}
        transparent
        opacity={0.5}
        sizeAttenuation
        depthWrite={false}
      />
    </points>
  );
}

/* --------------------------------------------------------------- camera */

function Rig({ progressRef }: { progressRef: MutableRefObject<number> }) {
  const look = useMemo(() => new THREE.Vector3(), []);
  const target = useMemo(() => new THREE.Vector3(), []);
  const { camera } = useThree();

  useFrame(({ pointer, clock }) => {
    const t = clamp01(progressRef.current) * (ENGINE_STAGES - 1);

    const z = keys([10.2, 9.4, 8.8, 8.4, 8.6, 8.2, 13.4], t);
    const y = keys([0.1, 0.35, 0.6, 0.75, 0.6, 0.8, 0.4], t);
    const x = keys([0, -0.6, -1.5, -1.8, -1.4, -1.6, -0.4], t);

    const drift = 1 - smooth(t / (ENGINE_STAGES - 1)) * 0.55;
    target.set(
      x + pointer.x * 0.9 + Math.sin(clock.elapsedTime * 0.23) * 1.05 * drift,
      y + pointer.y * 0.6 + Math.cos(clock.elapsedTime * 0.19) * 0.42 * drift,
      z + Math.sin(clock.elapsedTime * 0.16) * 0.35 * drift
    );
    camera.position.lerp(target, 0.06);

    look.set(
      keys([0.2, 0.9, 1.9, 2.0, 1.8, 2.0, 3.4], t) + Math.sin(clock.elapsedTime * 0.21) * 0.18 * drift,
      keys([0, 0.1, 0.15, 0.2, 0.15, 0.25, 0], t) + Math.cos(clock.elapsedTime * 0.17) * 0.1 * drift,
      0
    );
    camera.lookAt(look);
  });

  return null;
}

/* ---------------------------------------------------------------- world */

function World({ progressRef, count }: { progressRef: MutableRefObject<number>; count: number }) {
  return (
    <>
      <color attach="background" args={[INK]} />
      <fog attach="fog" args={[INK, 15, 40]} />

      <ambientLight intensity={1.0} />
      <directionalLight position={[-4, 6, 8]} intensity={1.9} color="#ffffff" />
      <directionalLight position={[6, -2, 4]} intensity={0.55} color="#d8ff9e" />
      <pointLight position={[1, 0, 4]} intensity={1.1} color={LIME} distance={14} />
      <pointLight position={[-4, -2, 3]} intensity={0.7} color="#8fa3ff" distance={12} />

      <Dust />
      <HeroPulse progressRef={progressRef} />
      <Cards progressRef={progressRef} count={count} />
      <CaseFile progressRef={progressRef} />
      <ScanPlane progressRef={progressRef} />
      <RouteArcs progressRef={progressRef} />
      <Rig progressRef={progressRef} />

      <EffectComposer multisampling={0}>
        <Bloom
          intensity={0.8}
          luminanceThreshold={0.68}
          luminanceSmoothing={0.2}
          mipmapBlur
          radius={0.42}
        />
        <Noise opacity={0.035} />
        <Vignette eskil={false} offset={0.18} darkness={0.9} />
      </EffectComposer>
    </>
  );
}

export function RecoveryWorld({
  progressRef,
  dense = true,
}: {
  progressRef: MutableRefObject<number>;
  dense?: boolean;
}) {
  return (
    <Canvas
      camera={{ position: [0, 0.1, 10.4], fov: 46 }}
      dpr={[1, dense ? 1.75 : 1.25]}
      gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
      style={{ touchAction: "pan-y" }}
    >
      <Suspense fallback={null}>
        <World progressRef={progressRef} count={dense ? COUNT : 84} />
      </Suspense>
    </Canvas>
  );
}
