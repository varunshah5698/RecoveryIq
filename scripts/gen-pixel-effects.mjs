import fs from "node:fs";
import path from "node:path";

const pkg = path.join(
  process.cwd(),
  "node_modules/.pnpm/pixelfx@https+++codeload.github.com+patch-gg+pixelfx+tar.gz+5294518ce7c72e48b6100a744596e0acf57f2826/node_modules/pixelfx"
);
const base = path.join(pkg, "src/fx");

const ids = [];
for (const cat of fs.readdirSync(base)) {
  const dir = path.join(base, cat);
  if (!fs.statSync(dir).isDirectory()) continue;
  for (const f of fs.readdirSync(dir)) {
    if (!f.endsWith(".js") || f.startsWith("_")) continue;
    ids.push(`${cat}/${f.replace(/\.js$/, "")}`);
  }
}
ids.sort();
const cats = [...new Set(ids.map((i) => i.split("/")[0]))];

const lines = [
  "// Generated from pixelfx 0.3.1 (MIT, patch-gg/pixelfx). One lazy loader per effect.",
  "// Regenerate with: node scripts/gen-pixel-effects.mjs",
  'import type { PixelFxModule } from "pixelfx";',
  "",
  "export type PixelEffectId =",
  ...ids.map((id, i) => `  | "${id}"${i === ids.length - 1 ? ";" : ""}`),
  "",
  "export const PIXEL_EFFECT_IDS: PixelEffectId[] = [",
  ...ids.map((id) => `  "${id}",`),
  "];",
  "",
  "export const PIXEL_EFFECT_LOADERS: Record<PixelEffectId, () => Promise<PixelFxModule>> = {",
  ...ids.map((id) => `  "${id}": () => import("pixelfx/fx/${id}"),`),
  "};",
  "",
  "export const PIXEL_CATEGORIES = [",
  ...cats.map((c) => `  "${c}",`),
  "] as const;",
  "",
  "export type PixelCategory = (typeof PIXEL_CATEGORIES)[number];",
  "",
];
fs.writeFileSync("src/lib/pixel-effects.generated.ts", lines.join("\n"));
console.log(`wrote ${ids.length} effects across ${cats.length} categories`);
