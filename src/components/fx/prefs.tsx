"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type Density = "comfortable" | "compact";
export type MotionPref = "full" | "calm";

interface Prefs {
  density: Density;
  motion: MotionPref;
  grain: number;
  sound: boolean;
  cursor: boolean;
  set: <K extends keyof Omit<Prefs, "set" | "reset">>(key: K, value: Prefs[K]) => void;
  reset: () => void;
}

const DEFAULTS = {
  density: "comfortable" as Density,
  motion: "full" as MotionPref,
  grain: 0.5,
  sound: false,
  cursor: true,
};

const PrefsContext = createContext<Prefs | null>(null);
const KEY = "riq-prefs";

export function PrefsProvider({ children }: { children: React.ReactNode }) {
  const [density, setDensity] = useState<Density>(DEFAULTS.density);
  const [motion, setMotion] = useState<MotionPref>(DEFAULTS.motion);
  const [grain, setGrain] = useState(DEFAULTS.grain);
  const [sound, setSound] = useState(DEFAULTS.sound);
  const [cursor, setCursor] = useState(DEFAULTS.cursor);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as Partial<typeof DEFAULTS>;
      if (saved.density) setDensity(saved.density);
      if (saved.motion) setMotion(saved.motion);
      if (typeof saved.grain === "number") setGrain(saved.grain);
      if (typeof saved.sound === "boolean") setSound(saved.sound);
      if (typeof saved.cursor === "boolean") setCursor(saved.cursor);
    } catch {
      /* ignore malformed prefs */
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.density = density;
    root.dataset.motion = motion;
    root.style.setProperty("--riq-grain", String(grain));
    try {
      localStorage.setItem(KEY, JSON.stringify({ density, motion, grain, sound, cursor }));
    } catch {
      /* storage may be unavailable */
    }
  }, [density, motion, grain, sound, cursor]);

  const set = useCallback(
    <K extends keyof typeof DEFAULTS>(key: K, value: (typeof DEFAULTS)[K]) => {
      if (key === "density") setDensity(value as Density);
      else if (key === "motion") setMotion(value as MotionPref);
      else if (key === "grain") setGrain(value as number);
      else if (key === "sound") setSound(value as boolean);
      else if (key === "cursor") setCursor(value as boolean);
    },
    []
  );

  const reset = useCallback(() => {
    setDensity(DEFAULTS.density);
    setMotion(DEFAULTS.motion);
    setGrain(DEFAULTS.grain);
    setSound(DEFAULTS.sound);
    setCursor(DEFAULTS.cursor);
  }, []);

  const value = useMemo(
    () => ({ density, motion, grain, sound, cursor, set, reset }),
    [density, motion, grain, sound, cursor, set, reset]
  );

  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export function usePrefs() {
  const ctx = useContext(PrefsContext);
  if (!ctx) throw new Error("usePrefs must be used inside PrefsProvider");
  return ctx;
}

/** A short synthesised click, so the sound toggle needs no audio files. */
export function useTick() {
  const { sound } = usePrefs();
  return useCallback(
    (freq = 660) => {
      if (!sound) return;
      try {
        const AudioCtx =
          window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "square";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.035, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.08);
        osc.connect(gain).connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.09);
        osc.onended = () => ctx.close();
      } catch {
        /* audio unavailable */
      }
    },
    [sound]
  );
}
