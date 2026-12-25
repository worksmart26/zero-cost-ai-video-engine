import React from "react";
import {
  AbsoluteFill,
  Audio,
  OffthreadVideo,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { gsap } from "gsap";
import type { PunchIn, ShortFormProps } from "./types";
import { FacelessBackground } from "./Background";
import { Captions } from "./Captions";
import { BrowserCardView } from "./BrowserCard";
import { clamp, resolveSrc } from "./motion";

const easeOut = gsap.parseEase("power3.out");
const easeIn = gsap.parseEase("power2.in");

/** Punch-in zoom factor at time t, eased with GSAP curves. */
export function punchScale(punchIns: PunchIn[] | undefined, t: number): { scale: number; ox: number; oy: number } {
  let scale = 1;
  let ox = 50;
  let oy = 38;
  for (const p of punchIns ?? []) {
    const target = p.scale ?? 1.12;
    const ramp = p.ramp ?? 0.12;
    const hold = p.hold ?? 1.2;
    const inStart = p.at;
    const inEnd = inStart + ramp;
    const holdEnd = inEnd + hold;
    const outEnd = holdEnd + ramp * 1.6;
    let k = 0;
    if (t >= inStart && t < inEnd) k = easeOut(clamp((t - inStart) / ramp));
    else if (t >= inEnd && t < holdEnd) k = 1;
    else if (t >= holdEnd && t < outEnd) k = 1 - easeIn(clamp((t - holdEnd) / (ramp * 1.6)));
    if (k > 0) {
      const s = 1 + (target - 1) * k;
      if (s > scale) {
        scale = s;
        ox = p.originX ?? 50;
        oy = p.originY ?? 38;
      }
    }
  }
  return { scale, ox, oy };
}

export const ShortFormReel: React.FC<ShortFormProps> = (props) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const accent = props.accent ?? "#e11d2e";
  const talking = props.mode === "talking-head" && !!props.videoSrc;
  const punch = punchScale(props.punchIns, t);

  // subtle breathing zoom on faceless mode keeps the frame alive
  const breathe = talking ? 1 : 1 + 0.012 * Math.sin(t * 0.8);

  return (
    <AbsoluteFill style={{ backgroundColor: "#050507" }}>
      {talking ? (
        <AbsoluteFill
          style={{
            transform: "scale(" + punch.scale + ")",
            transformOrigin: punch.ox + "% " + punch.oy + "%",
          }}
        >
          <OffthreadVideo
            src={resolveSrc(props.videoSrc as string, staticFile)}
            startFrom={Math.round((props.videoStartFrom ?? 0) * fps)}
            volume={props.videoVolume ?? 1}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
          {/* readability gradient behind captions */}
          <AbsoluteFill
            style={{
              background: "linear-gradient(180deg, rgba(0,0,0,0.25) 0%, transparent 25%, transparent 60%, rgba(0,0,0,0.55) 100%)",
            }}
          />
        </AbsoluteFill>
      ) : (
        <AbsoluteFill style={{ transform: "scale(" + breathe + ")" }}>
          <FacelessBackground accent={accent} />
        </AbsoluteFill>
      )}

      {props.brand ? (
        <div
          style={{
            position: "absolute",
            top: props.brand.top ?? 64,
            left: 0,
            right: 0,
            display: "flex",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              padding: "12px 30px",
              borderRadius: 999,
              border: "1.5px solid rgba(215,220,230,0.45)",
              background: "rgba(10,11,14,0.6)",
              color: "#e6e9ef",
              fontFamily: "'Inter', 'Liberation Sans', sans-serif",
              fontWeight: 800,
              fontSize: 28,
              letterSpacing: 5,
            }}
          >
            {props.brand.text}
          </div>
        </div>
      ) : null}

      {(props.cards ?? []).map((c, i) => (
        <BrowserCardView key={i} card={c} accent={accent} />
      ))}

      <Captions words={props.captions ?? []} style={props.captionStyle} accent={accent} />

      {props.audioSrc ? (
        <Audio src={resolveSrc(props.audioSrc, staticFile)} volume={props.audioVolume ?? 1} />
      ) : null}

      {(props.sfx ?? []).map((cue, i) => (
        <Sequence key={i} from={Math.max(0, Math.round(cue.at * fps))} layout="none">
          <Audio src={resolveSrc(cue.src, staticFile)} volume={cue.volume ?? 1} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
