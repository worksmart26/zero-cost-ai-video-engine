import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";

/** Sleek obsidian-carbon animated grid backdrop with crimson / silver accents. */
export const FacelessBackground: React.FC<{ accent: string }> = ({ accent }) => {
  const frame = useCurrentFrame();
  const { fps, height, width } = useVideoConfig();
  const t = frame / fps;

  const grid = 72;
  const drift = (t * 18) % grid; // slow downward drift, loops seamlessly
  const glowY = 30 + Math.sin(t * 0.6) * 6; // breathing crimson glow
  const scanY = ((t * 140) % (height + 400)) - 200;
  const silverPulse = 0.35 + 0.15 * Math.sin(t * 1.3);

  return (
    <AbsoluteFill style={{ backgroundColor: "#07080b", overflow: "hidden" }}>
      {/* carbon weave base */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse at 50% 20%, #15171d 0%, #0b0c10 45%, #050507 100%)",
        }}
      />
      {/* moving grid */}
      <AbsoluteFill
        style={{
          backgroundImage:
            "linear-gradient(rgba(200,205,215," +
            silverPulse * 0.22 +
            ") 1px, transparent 1px), linear-gradient(90deg, rgba(200,205,215," +
            silverPulse * 0.22 +
            ") 1px, transparent 1px)",
          backgroundSize: grid + "px " + grid + "px",
          backgroundPosition: "0px " + drift + "px, 0px 0px",
          maskImage: "radial-gradient(ellipse at 50% 45%, black 30%, transparent 85%)",
          WebkitMaskImage: "radial-gradient(ellipse at 50% 45%, black 30%, transparent 85%)",
        }}
      />
      {/* crimson glow */}
      <div
        style={{
          position: "absolute",
          left: width * 0.5 - 520,
          top: (height * glowY) / 100 - 520,
          width: 1040,
          height: 1040,
          borderRadius: "50%",
          background: "radial-gradient(circle, " + accent + "55 0%, " + accent + "18 35%, transparent 70%)",
          filter: "blur(20px)",
        }}
      />
      {/* silver rim light bottom */}
      <div
        style={{
          position: "absolute",
          left: -200,
          bottom: -500,
          width: width + 400,
          height: 800,
          background: "radial-gradient(ellipse at 50% 100%, rgba(210,215,225,0.14) 0%, transparent 65%)",
        }}
      />
      {/* scan line */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: scanY,
          width: "100%",
          height: 220,
          background:
            "linear-gradient(180deg, transparent 0%, rgba(255,255,255,0.035) 50%, transparent 100%)",
        }}
      />
      {/* vignette */}
      <AbsoluteFill
        style={{
          background: "radial-gradient(ellipse at 50% 50%, transparent 55%, rgba(0,0,0,0.65) 100%)",
        }}
      />
    </AbsoluteFill>
  );
};
