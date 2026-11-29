declare module "pixelfx" {
  export interface PixelFrame {
    w: number;
    h: number;
    ox: number;
    oy: number;
    color: Uint32Array;
    light: Uint32Array;
  }

  export interface PixelFxOptions {
    x?: number;
    y?: number;
    flip?: boolean;
    angle?: number;
    seed?: number;
    palette?: string[];
    light?: number;
    [key: string]: unknown;
  }

  export interface PixelFxMeta {
    name: string;
    desc?: string;
    tags?: string[];
    size: [number, number];
    origin: [number, number];
    duration: number;
    loop?: boolean;
    fps?: number;
    bg?: string;
    actor?: number;
    options?: Record<string, unknown>;
  }

  export interface PixelFxInstance {
    meta: PixelFxMeta;
    options: PixelFxOptions;
    readonly t: number;
    update(dt: number): void;
    draw(frame: PixelFrame, layer?: "back" | "front"): void;
    stop(): void;
    done(): boolean;
  }

  export interface PixelFxModule {
    meta?: PixelFxMeta;
    create?(opts: PixelFxOptions): {
      update?(dt: number, opts: PixelFxOptions): void;
      draw?(p: unknown, t: number, opts: PixelFxOptions): void;
      drawBack?(p: unknown, t: number, opts: PixelFxOptions): void;
    };
    draw?(p: unknown, t: number, opts: PixelFxOptions): void;
    drawBack?(p: unknown, t: number, opts: PixelFxOptions): void;
  }

  export function createFrame(w: number, h: number, ox?: number, oy?: number): PixelFrame;
  export function clearFrame(f: PixelFrame): PixelFrame;
  export function createFx(mod: PixelFxModule, o?: PixelFxOptions): PixelFxInstance;
  export function composite(
    f: PixelFrame,
    out: Uint8ClampedArray,
    bg?: number | Uint32Array | null,
    lightK?: number
  ): Uint8ClampedArray;
  export interface PixelPainter {
    fade: number;
    lightK: number;
    layer: "back" | "front";
    reset(): PixelPainter;
    place(x: number, y: number, flip: boolean, angle?: number): PixelPainter;
  }

  export function painterFor(f: PixelFrame): PixelPainter;
  export function stockActor(n?: number): unknown;
  export function drawActor(p: unknown, actor: unknown, alpha?: number): void;
  export function actorAlphaOf(mod: PixelFxModule, t: number, opts: PixelFxOptions): number;
}

declare module "pixelfx/fx/*" {
  import type { PixelFxModule } from "pixelfx";
  const mod: PixelFxModule;
  export const meta: PixelFxModule["meta"];
  export const create: PixelFxModule["create"];
  export const draw: PixelFxModule["draw"];
  export default mod;
}
