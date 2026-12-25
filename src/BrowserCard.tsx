import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { gsap } from "gsap";
import type { BrowserCard as CardProps, CursorKeyframe } from "./types";
import { clamp, sampleTimeline } from "./motion";

const Cursor: React.FC<{ x: number; y: number; scale: number; opacity: number }> = ({ x, y, scale, opacity }) => (
  <svg
    width={64}
    height={64}
    viewBox="0 0 24 24"
    style={{
      position: "absolute",
      left: x,
      top: y,
      opacity,
      transform: "scale(" + scale + ")",
      transformOrigin: "4px 3px",
      filter: "drop-shadow(0 4px 8px rgba(0,0,0,0.45))",
    }}
  >
    <path d="M4 2 L4 19 L8.5 15 L11.5 21.5 L14.5 20 L11.5 13.8 L18 13.5 Z" fill="#ffffff" stroke="#111111" strokeWidth={1.4} strokeLinejoin="round" />
  </svg>
);

export const BrowserCardView: React.FC<{ card: CardProps; accent: string }> = ({ card, accent }) => {
  const frame = useCurrentFrame();
  const { fps, width: frameW } = useVideoConfig();
  const t = frame / fps;
  if (t < card.start - 0.001 || t > card.end + 0.001) return null;

  const local = t - card.start;
  const dur = card.end - card.start;
  const W = card.width ?? 940;
  const H = card.height ?? 820;
  const top = card.top ?? 170;
  const left = (frameW - W) / 2;
  const acc = card.accent ?? accent;
  const dark = card.theme === "dark";

  const bullets = card.bullets ?? [];
  const cta = card.cta ?? "Get Started";

  // Layout anchors (card-local px)
  const chromeH = 74;
  const btnW = 380;
  const btnH = 96;
  const btnX = (W - btnW) / 2;
  const btnY = H - 70 - btnH;
  const btnCX = btnX + btnW / 2;
  const btnCY = btnY + btnH / 2;

  // Default cursor path: enters from bottom-right, glides to the CTA, clicks.
  const clickT = Math.min(dur - 0.9, 2.3);
  const path: CursorKeyframe[] =
    card.cursor && card.cursor.length
      ? card.cursor
      : [
          { t: 0.55, x: W + 60, y: H + 80 },
          { t: Math.max(0.9, clickT - 0.9), x: btnCX + 150, y: btnCY + 170 },
          { t: clickT, x: btnCX + 6, y: btnCY + 8, click: true },
          { t: dur, x: btnCX + 6, y: btnCY + 8 },
        ];
  const clickEvents = path.filter((k) => k.click);

  // --- Entrance / exit / progress / scroll via GSAP easing (deterministic) ---
  const exitStart = Math.max(0, dur - 0.45);
  const m = sampleTimeline(
    {
      card: { y: 140, o: 0, s: 0.92, rot: 4 },
      exit: { y: 0, o: 1, s: 1 },
      prog: { p: 0 },
      scroll: { y: 0 },
      glow: { g: 0 },
    },
    [
      { target: "card", from: { y: 140, o: 0, s: 0.92, rot: 4 }, to: { y: 0, o: 1, s: 1, rot: 0 }, at: 0, duration: 0.7, ease: "power4.out" },
      { target: "exit", to: { y: -70, o: 0, s: 0.96 }, at: exitStart, duration: 0.45, ease: "power3.in" },
      { target: "prog", to: { p: 1 }, at: 0.35, duration: 0.9, ease: "power2.inOut" },
      { target: "scroll", to: { y: card.scroll === false ? 0 : -70 }, at: 1.3, duration: Math.max(0.5, dur - 2.2), ease: "power1.inOut" },
      { target: "glow", to: { g: 1 }, at: 0.2, duration: 0.8, ease: "sine.out" },
    ],
    local,
  );

  // --- Cursor movement: GSAP-eased segments between keyframes ---
  let cx = path[0].x;
  let cy = path[0].y;
  const cursorOpacity = clamp((local - path[0].t + 0.25) / 0.25);
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i];
    const b = path[i + 1];
    if (local >= b.t) {
      cx = b.x;
      cy = b.y;
    } else if (local >= a.t) {
      const p = gsap.parseEase("power3.inOut")(clamp((local - a.t) / Math.max(0.001, b.t - a.t)));
      cx = a.x + (b.x - a.x) * p;
      cy = a.y + (b.y - a.y) * p;
      break;
    }
  }

  // --- Click pulse + ripple ---
  let press = 0;
  let ripple = -1; // -1 = none, else 0..1
  let clicked = false;
  for (const k of clickEvents) {
    if (local >= k.t) clicked = true;
    const d = local - k.t;
    if (d >= -0.02 && d <= 0.22) press = Math.max(press, 1 - Math.abs(d - 0.08) / 0.14);
    if (d >= 0 && d <= 0.6) ripple = Math.max(ripple, d / 0.6);
  }
  press = clamp(press);
  const btnScale = 1 - 0.06 * press + (clicked && ripple < 0 ? 0.015 : 0);
  const successMix = clicked ? 1 : 0;

  const textMain = dark ? "#f3f4f6" : "#111318";
  const textSub = dark ? "#a7adb8" : "#5b6270";
  const bodyBg = dark ? "#14161b" : "#ffffff";
  const chromeBg = dark ? "#1d2027" : "#eceef2";

  return (
    <div
      style={{
        position: "absolute",
        left,
        top,
        width: W,
        height: H,
        opacity: m.card.o * m.exit.o,
        transform:
          "translateY(" + (m.card.y + m.exit.y) + "px) scale(" + m.card.s * m.exit.s + ") rotateX(" + m.card.rot + "deg)",
        transformOrigin: "50% 100%",
        borderRadius: 26,
        overflow: "visible",
      }}
    >
      {/* glow behind card */}
      <div
        style={{
          position: "absolute",
          inset: -30,
          borderRadius: 48,
          boxShadow: "0 40px 120px rgba(0,0,0,0.65), 0 0 " + 60 * m.glow.g + "px " + acc + "55",
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: 26,
          overflow: "hidden",
          background: bodyBg,
          border: "1.5px solid rgba(220,225,235,0.35)",
        }}
      >
        {/* macOS chrome */}
        <div
          style={{
            height: chromeH,
            background: chromeBg,
            display: "flex",
            alignItems: "center",
            padding: "0 26px",
            gap: 14,
            borderBottom: "1px solid rgba(0,0,0,0.08)",
          }}
        >
          {["#ff5f57", "#febc2e", "#28c840"].map((c) => (
            <div key={c} style={{ width: 20, height: 20, borderRadius: "50%", background: c }} />
          ))}
          <div
            style={{
              flex: 1,
              marginLeft: 20,
              height: 44,
              borderRadius: 12,
              background: dark ? "#0f1115" : "#ffffff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 10,
              color: textSub,
              fontFamily: "'Inter', 'Liberation Sans', sans-serif",
              fontSize: 24,
              fontWeight: 600,
            }}
          >
            <svg width={18} height={18} viewBox="0 0 24 24">
              <rect x={5} y={11} width={14} height={10} rx={2} fill={textSub} />
              <path d="M8 11 V8 a4 4 0 0 1 8 0 v3" stroke={textSub} strokeWidth={2} fill="none" />
            </svg>
            {card.url ?? "zero-protocol.ai"}
          </div>
        </div>

        {/* glowing loading / progress bar */}
        <div style={{ position: "relative", height: 6, background: "rgba(0,0,0,0.05)" }}>
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              height: 6,
              width: (m.prog.p * 100).toFixed(3) + "%",
              background: "linear-gradient(90deg, " + acc + ", #ff6b7a)",
              boxShadow: "0 0 18px " + acc + ", 0 0 6px #ffffff",
              opacity: m.prog.p >= 0.999 ? 0 : 1,
            }}
          />
        </div>

        {/* page content with scroll */}
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: chromeH + 6,
            bottom: 0,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              padding: "54px 60px",
              transform: "translateY(" + m.scroll.y + "px)",
              fontFamily: "'Inter', 'Liberation Sans', sans-serif",
            }}
          >
            <div
              style={{
                display: "inline-block",
                padding: "8px 18px",
                borderRadius: 999,
                background: acc + "1f",
                color: acc,
                fontWeight: 800,
                fontSize: 22,
                letterSpacing: 2,
                marginBottom: 22,
              }}
            >
              SHORT-FORM ENGINE
            </div>
            <div style={{ fontSize: 62, fontWeight: 900, color: textMain, lineHeight: 1.05, letterSpacing: -1.5 }}>
              {card.headline ?? "Edit 30+ videos a month"}
            </div>
            {card.subheadline ? (
              <div style={{ fontSize: 30, color: textSub, marginTop: 18, fontWeight: 500 }}>{card.subheadline}</div>
            ) : null}
            <div style={{ marginTop: 34, display: "flex", flexDirection: "column", gap: 18 }}>
              {bullets.map((b, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 18 }}>
                  <div
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: "50%",
                      background: acc,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      boxShadow: "0 0 16px " + acc + "88",
                      flexShrink: 0,
                    }}
                  >
                    <svg width={22} height={22} viewBox="0 0 24 24">
                      <path d="M5 12.5 L10 17 L19 7.5" stroke="#fff" strokeWidth={3.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                  <div style={{ fontSize: 32, fontWeight: 650 as unknown as number, color: textMain }}>{b}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* CTA button */}
        <div
          style={{
            position: "absolute",
            left: btnX,
            top: btnY,
            width: btnW,
            height: btnH,
            borderRadius: 22,
            background: successMix ? "#16a34a" : acc,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#fff",
            fontFamily: "'Inter', 'Liberation Sans', sans-serif",
            fontWeight: 900,
            fontSize: 36,
            letterSpacing: 0.5,
            transform: "scale(" + btnScale + ")",
            boxShadow: "0 16px 40px " + (successMix ? "#16a34a" : acc) + "77",
          }}
        >
          {successMix ? "✓  " + cta : cta}
          {ripple >= 0 ? (
            <div
              style={{
                position: "absolute",
                left: "50%",
                top: "50%",
                width: 40 + ripple * 420,
                height: 40 + ripple * 420,
                marginLeft: -(20 + ripple * 210),
                marginTop: -(20 + ripple * 210),
                borderRadius: "50%",
                border: "4px solid rgba(255,255,255," + (1 - ripple) * 0.9 + ")",
              }}
            />
          ) : null}
        </div>
      </div>

      {/* click ripple on the page around cursor */}
      {ripple >= 0 ? (
        <div
          style={{
            position: "absolute",
            left: cx - (10 + ripple * 60),
            top: cy - (10 + ripple * 60),
            width: 20 + ripple * 120,
            height: 20 + ripple * 120,
            borderRadius: "50%",
            border: "3px solid " + acc,
            opacity: (1 - ripple) * 0.8,
          }}
        />
      ) : null}

      <Cursor x={cx} y={cy} scale={1 - 0.15 * press} opacity={cursorOpacity} />
    </div>
  );
};
