import type { PixelEffectId } from "@/lib/pixel-effects.generated";

/**
 * Colour ramps, dark → bright. pixelfx resamples any ramp to the length the
 * effect expects, so these can stay short and still read correctly.
 */
export const PIXEL_PALETTES = {
  lime: ["#0b0c11", "#1b3a10", "#3f7d1c", "#7fd12f", "#b9ff66", "#efffcf"],
  ink: ["#0b0c11", "#15171e", "#282c38", "#474d5e", "#7d8497", "#cfd4e2"],
  ember: ["#0b0c11", "#4a1509", "#a8330f", "#e8691b", "#fbb03b", "#fff3cf"],
  frost: ["#0b0c11", "#122c3d", "#1f5c7a", "#3fa3c4", "#8fe3f0", "#f0fdff"],
  bloom: ["#0b0c11", "#2a1040", "#5c1f78", "#a13cb0", "#e07ce8", "#ffe6ff"],
  gold: ["#0b0c11", "#3d2a06", "#8a5c0d", "#d9a021", "#f7d763", "#fffbe6"],
} as const;

export type PixelPaletteName = keyof typeof PIXEL_PALETTES;

export const PIXEL_PALETTE_NAMES = Object.keys(PIXEL_PALETTES) as PixelPaletteName[];

/** Effects used by the marketing surface, with the palette each should wear. */
export const SIGNATURE_EFFECTS = {
  ambient: { id: "weather/fireflies", palette: "lime" },
  ambientAlt: { id: "weather/aurora", palette: "lime" },
  dust: { id: "weather/fog", palette: "ink" },
  cursor: { id: "impacts/hit-spark", palette: "lime" },
  click: { id: "ui/confetti", palette: "lime" },
  confirm: { id: "ui/level-up", palette: "lime" },
  scan: { id: "scifi/scanner", palette: "lime" },
  score: { id: "ui/crit-number", palette: "lime" },
  glitch: { id: "scifi/glitch", palette: "lime" },
  stageWipe: { id: "transitions/glitch-wipe", palette: "lime" },
  crtOff: { id: "transitions/crt-off", palette: "ink" },
  dissolve: { id: "transitions/pixel-dissolve", palette: "ink" },
  warp: { id: "scifi/warp-in", palette: "lime" },
  coin: { id: "pickups/coin-spin", palette: "gold" },
  heal: { id: "holy/heal", palette: "lime" },
} satisfies Record<string, { id: PixelEffectId; palette: PixelPaletteName }>;

export type SignatureEffectName = keyof typeof SIGNATURE_EFFECTS;

/** Human-readable labels for the 21 categories shipped by pixelfx. */
export const PIXEL_CATEGORY_LABELS: Record<string, { name: string; blurb: string }> = {
  moves: { name: "Moves", blurb: "Whole attacks, wind-up to recovery." },
  fire: { name: "Fire", blurb: "Torches, breath, pillars, walls of flame." },
  explosions: { name: "Explosions", blurb: "Blasts, smoke, fireworks, mushroom clouds." },
  water: { name: "Water", blurb: "Splashes, falls, fountains, waves." },
  ice: { name: "Ice", blurb: "Spikes, novas, freezing, shattering." },
  lightning: { name: "Lightning", blurb: "Strikes, arcs, coils, storms." },
  scifi: { name: "Sci-fi", blurb: "Holograms, shields, scanners, warps." },
  melee: { name: "Melee", blurb: "Slashes, smears, cleaves, combos." },
  impacts: { name: "Impacts", blurb: "Hit sparks, shockwaves, landings." },
  projectiles: { name: "Projectiles", blurb: "Bullets, rockets, lasers, arrows." },
  spawn: { name: "Spawn & death", blurb: "Poofs, portals, souls, shatters." },
  arcane: { name: "Arcane", blurb: "Portals, runes, missiles, beams." },
  holy: { name: "Holy", blurb: "Heals, halos, pillars of light." },
  shadow: { name: "Shadow", blurb: "Curses, voids, tendrils, souls." },
  status: { name: "Status", blurb: "Burning, frozen, poisoned, asleep." },
  nature: { name: "Nature", blurb: "Poison, vines, thorns, quakes." },
  weather: { name: "Weather", blurb: "Rain, snow, fog, aurora." },
  ui: { name: "UI", blurb: "Level ups, numbers, toasts, countdowns." },
  pickups: { name: "Pickups", blurb: "Coins, gems, chests, potions." },
  transitions: { name: "Transitions", blurb: "Wipes, irises, dissolves." },
  critters: { name: "Critters", blurb: "Slimes, bats, ghosts, frogs." },
};

export function effectLabel(id: string) {
  const name = id.split("/").pop() ?? id;
  return name
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function effectCategory(id: string) {
  return id.split("/")[0];
}
