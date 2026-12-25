import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import type { CaptionStyle, CaptionWord } from "./types";
import { sampleTimeline } from "./motion";

type Chunk = { words: CaptionWord[]; start: number; end: number };

const endsSentence = (w: string) => /[.!?]$/.test(w.trim());

/** Group word-level timestamps into punchy 1-3 word chunks. */
export function chunkWords(words: CaptionWord[], maxWords = 3): Chunk[] {
  const chunks: Chunk[] = [];
  let cur: CaptionWord[] = [];
  const flush = () => {
    if (cur.length) {
      chunks.push({ words: cur, start: cur[0].start, end: cur[cur.length - 1].end });
      cur = [];
    }
  };
  const sorted = [...words].sort((a, b) => a.start - b.start);
  for (let i = 0; i < sorted.length; i++) {
    const w = sorted[i];
    if (cur.length) {
      const prev = cur[cur.length - 1];
      const gap = w.start - prev.end;
      const curHasEmphasis = cur.some((c) => c.emphasis);
      // break on long pauses, sentence ends, size limit, or emphasis-phrase boundaries
      if (
        gap > 0.6 ||
        endsSentence(prev.word) ||
        cur.length >= maxWords ||
        (w.emphasis && !curHasEmphasis) ||
        (!w.emphasis && curHasEmphasis)
      ) {
        flush();
      }
    }
    cur.push(w);
  }
  flush();
  return chunks;
}

export const Captions: React.FC<{ words: CaptionWord[]; style?: CaptionStyle; accent: string }> = ({
  words,
  style,
  accent,
}) => {
  const frame = useCurrentFrame();
  const { fps, height } = useVideoConfig();
  const t = frame / fps;
  const s = style ?? {};
  const maxWords = Math.min(3, Math.max(1, s.maxWordsPerChunk ?? 3));
  const chunks = React.useMemo(() => chunkWords(words, maxWords), [words, maxWords]);
  if (!chunks.length) return null;

  // active chunk: from its start until the next chunk starts (or +0.35s after its end)
  let idx = -1;
  for (let i = 0; i < chunks.length; i++) {
    const c = chunks[i];
    const next = chunks[i + 1];
    const visibleUntil = next ? Math.min(next.start, c.end + 0.6) : c.end + 0.45;
    if (t >= c.start - 0.03 && t < visibleUntil) idx = i;
  }
  if (idx < 0) return null;
  const chunk = chunks[idx];
  const local = t - chunk.start;

  // GSAP pop-in per chunk (deterministic)
  const m = sampleTimeline(
    { pop: { scale: 0.82, y: 26, o: 0 } },
    [{ target: "pop", from: { scale: 0.82, y: 26, o: 0 }, to: { scale: 1, y: 0, o: 1 }, at: 0, duration: 0.16, ease: "back.out(2.2)" }],
    local + 0.03,
  ).pop;

  const fontSize = s.fontSize ?? 70;
  const bottom = s.bottomOffset ?? 360;
  const upper = s.uppercase ?? true;
  const emphBg = s.emphasisColor ?? accent;
  const chars = chunk.words.reduce((n, w) => n + w.word.length, 0) + chunk.words.length * 1.2;
  const estWidth = chars * fontSize * 0.62 + chunk.words.length * 44 + (chunk.words.length - 1) * 14;
  const fit = Math.min(1, 950 / estWidth);
  const fs = Math.round(fontSize * fit);

  return (
    <div
      style={{
        position: "absolute",
        left: 60,
        right: 60,
        bottom,
        height: 0,
        display: "flex",
        justifyContent: "center",
        alignItems: "flex-end",
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "nowrap",
          justifyContent: "center",
          gap: 14,
          transform: "translateY(" + m.y + "px) scale(" + m.scale + ")",
          opacity: m.o,
          transformOrigin: "50% 100%",
        }}
      >
        {chunk.words.map((w, i) => {
          const active = t >= w.start - 0.02;
          const text = upper ? w.word.toUpperCase() : w.word;
          const base: React.CSSProperties = {
            fontFamily: "'Inter', 'Montserrat', 'Liberation Sans', sans-serif",
            fontWeight: 900,
            fontSize: fs,
            lineHeight: 1.05,
            letterSpacing: -1,
            padding: "10px 22px 14px",
            borderRadius: 16,
            whiteSpace: "nowrap",
          };
          if (w.emphasis) {
            return (
              <span
                key={i}
                style={{
                  ...base,
                  color: s.emphasisTextColor ?? "#ffffff",
                  backgroundColor: emphBg,
                  boxShadow: "0 10px 40px " + emphBg + "88, 0 2px 0 rgba(0,0,0,0.4)",
                }}
              >
                {text}
              </span>
            );
          }
          return (
            <span
              key={i}
              style={{
                ...base,
                color: s.normalColor ?? "#ffffff",
                backgroundColor: "rgba(0,0,0,0.78)",
                opacity: active ? 1 : 0.55,
                textShadow: "0 3px 12px rgba(0,0,0,0.6)",
              }}
            >
              {text}
            </span>
          );
        })}
      </div>
      <span style={{ display: "none" }}>{height}</span>
    </div>
  );
};
