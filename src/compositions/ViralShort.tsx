import React from "react";
import {
  Composition,
  AbsoluteFill,
  Audio,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { SceneClip } from "./Scene";
import { Captions } from "./Captions";
import { WordTimestamp } from "../types/pipeline";

const FPS = 30;
const WIDTH = 1080;
const HEIGHT = 1920;

interface SceneData {
  sceneNumber: number;
  clipPath: string;
  durationSeconds: number;
  voiceoverText: string;
}

interface ViralShortProps {
  scenes: SceneData[];
  voiceoverPath: string;
  captions: WordTimestamp[];
  totalDurationSeconds: number;
}

const ViralShort: React.FC<ViralShortProps> = ({
  scenes,
  voiceoverPath,
  captions,
  totalDurationSeconds,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Calculate cumulative frame offsets for each scene
  let cumulativeFrame = 0;
  const sceneTimings = scenes.map((scene) => {
    const startFrame = cumulativeFrame;
    const durationFrames = Math.round(scene.durationSeconds * fps);
    cumulativeFrame += durationFrames;
    return { ...scene, startFrame, durationFrames };
  });

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      {/* Render scene clips sequentially */}
      {sceneTimings.map((scene) => (
        <Sequence
          key={scene.sceneNumber}
          from={scene.startFrame}
          durationInFrames={scene.durationFrames}
        >
          <SceneClip
            clipPath={scene.clipPath}
            durationFrames={scene.durationFrames}
          />
        </Sequence>
      ))}

      {/* Voiceover audio track */}
      <Audio src={staticFile(voiceoverPath)} />

      {/* TikTok-style captions overlay */}
      <Captions
        words={captions}
        fps={fps}
      />
    </AbsoluteFill>
  );
};

export const ViralShortRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="ViralShort"
        component={ViralShort}
        durationInFrames={60 * FPS}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
        defaultProps={{
          scenes: [],
          voiceoverPath: "",
          captions: [],
          totalDurationSeconds: 60,
        }}
        calculateMetadata={async ({ props }) => {
          const totalFrames = Math.ceil(props.totalDurationSeconds * FPS);
          return {
            durationInFrames: totalFrames,
            fps: FPS,
            width: WIDTH,
            height: HEIGHT,
          };
        }}
      />
    </>
  );
};
