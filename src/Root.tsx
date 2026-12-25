import React from "react";
import { Composition } from "remotion";
import { ShortFormReel } from "./ShortFormReel";
import type { ShortFormProps } from "./types";
import demoProps from "./demo-props.json";

export const FPS = 30;
export const WIDTH = 1080;
export const HEIGHT = 1920;

const fallback: ShortFormProps = {
  mode: "faceless",
  durationInSeconds: 10,
  captions: [],
  cards: [],
};

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="ShortFormReel"
      component={ShortFormReel}
      width={WIDTH}
      height={HEIGHT}
      fps={FPS}
      durationInFrames={300}
      defaultProps={{ ...(demoProps as unknown as ShortFormProps) }}
      calculateMetadata={({ props }) => {
        const secs = Math.max(0.5, Number(props.durationInSeconds) || 10);
        return { durationInFrames: Math.round(secs * FPS), fps: FPS, width: WIDTH, height: HEIGHT };
      }}
    />
  );
};

export { fallback };
