// Typed JSON props for the ShortFormReel composition.
// All times are in SECONDS unless the name ends in "Frame".

export type CaptionWord = {
  word: string;
  start: number; // seconds
  end: number; // seconds
  emphasis?: boolean; // render this word in a highlight box
};

export type CaptionStyle = {
  maxWordsPerChunk?: number; // 1-3 (default 3)
  fontSize?: number; // default 78
  bottomOffset?: number; // px from bottom of frame (default 430)
  emphasisColor?: string; // highlight box color (default crimson)
  emphasisTextColor?: string; // default #ffffff
  normalColor?: string; // default #ffffff
  uppercase?: boolean; // default true
};

export type PunchIn = {
  at: number; // seconds
  scale?: number; // target zoom (default 1.12)
  hold?: number; // seconds to hold the zoom before easing back (default 1.2)
  ramp?: number; // seconds for the zoom-in / zoom-out ramps (default 0.12)
  originX?: number; // % (default 50)
  originY?: number; // % (default 38)
};

export type CursorKeyframe = {
  t: number; // seconds relative to the card's start
  x: number; // px in card-local coordinates (card width x height)
  y: number;
  click?: boolean; // trigger a click pulse + ripple at this keyframe
};

export type BrowserCard = {
  start: number; // seconds (absolute, on the reel timeline)
  end: number; // seconds
  url?: string;
  headline?: string;
  subheadline?: string;
  bullets?: string[];
  cta?: string; // button label
  accent?: string; // default crimson
  scroll?: boolean; // animate content scroll (default true)
  cursor?: CursorKeyframe[]; // custom cursor path; default path moves to the CTA and clicks
  width?: number; // default 940
  height?: number; // default 820
  top?: number; // default 170
  theme?: "light" | "dark"; // default light (macOS Safari look)
};

export type AudioCue = {
  src: string; // path relative to public/ (e.g. "sfx/click.wav") or absolute URL
  at: number; // seconds
  volume?: number; // 0-1 (default 1)
};

export type BrandBadge = {
  text: string; // e.g. "WOLF · ZERO PROTOCOL"
  top?: number; // default 70
};

export type ShortFormProps = {
  mode: "talking-head" | "faceless";
  durationInSeconds: number;
  videoSrc?: string | null; // talking-head clip (relative to public/ or URL)
  videoStartFrom?: number; // seconds to trim from the start of the clip
  videoVolume?: number; // default 1
  audioSrc?: string | null; // voiceover / music bed
  audioVolume?: number; // default 1
  captions?: CaptionWord[];
  captionStyle?: CaptionStyle;
  punchIns?: PunchIn[];
  cards?: BrowserCard[];
  sfx?: AudioCue[];
  brand?: BrandBadge | null;
  accent?: string; // global accent (default crimson #e11d2e)
};
