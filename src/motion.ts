import { gsap } from "gsap";

/**
 * Deterministic GSAP sampling.
 * Builds a PAUSED GSAP timeline on plain JS objects, seeks it to an absolute
 * time (frame / fps) and returns the tweened values. Nothing depends on
 * requestAnimationFrame or wall-clock time, so every rendered frame is exact
 * and repeatable regardless of render order or concurrency.
 */
export type TweenSpec = {
  target: string; // name of the state object
  to: Record<string, number>;
  at: number; // seconds
  duration?: number;
  ease?: string;
  from?: Record<string, number>; // if set, uses fromTo
};

export type MotionState = Record<string, Record<string, number>>;

export function sampleTimeline(
  initial: MotionState,
  tweens: TweenSpec[],
  timeSec: number,
): MotionState {
  // fresh copies so repeated calls never accumulate state
  const state: MotionState = {};
  for (const k of Object.keys(initial)) state[k] = { ...initial[k] };

  const tl = gsap.timeline({ paused: true });
  for (const tw of tweens) {
    const obj = state[tw.target];
    if (!obj) continue;
    const vars = { ...tw.to, duration: tw.duration ?? 0.4, ease: tw.ease ?? "power3.out" };
    if (tw.from) {
      tl.fromTo(obj, { ...tw.from }, { ...vars, immediateRender: false }, tw.at);
    } else {
      tl.to(obj, vars, tw.at);
    }
  }
  tl.seek(Math.max(0, timeSec), false);
  tl.kill();
  return state;
}

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Resolve a media src: URLs pass through, otherwise treat as public/ relative. */
export function resolveSrc(src: string, staticFileFn: (p: string) => string): string {
  if (/^(https?:|data:|blob:)/.test(src)) return src;
  return staticFileFn(src.replace(/^\/?public\//, "").replace(/^\//, ""));
}
