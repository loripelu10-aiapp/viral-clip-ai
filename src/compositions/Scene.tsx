import React from "react";
import {
  AbsoluteFill,
  Video,
  staticFile,
  useCurrentFrame,
  interpolate,
  Easing,
} from "remotion";

interface SceneClipProps {
  clipPath: string;
  durationFrames: number;
}

/**
 * Renders a single scene's video clip with a subtle fade-in transition.
 */
export const SceneClip: React.FC<SceneClipProps> = ({
  clipPath,
  durationFrames,
}) => {
  const frame = useCurrentFrame();

  // Fade in over the first 8 frames
  const fadeIn = interpolate(frame, [0, 8], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.ease,
  });

  // Subtle scale animation for visual interest
  const scale = interpolate(frame, [0, durationFrames], [1.05, 1.0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.ease),
  });

  return (
    <AbsoluteFill style={{ opacity: fadeIn }}>
      <AbsoluteFill
        style={{
          transform: `scale(${scale})`,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <Video
          src={staticFile(clipPath)}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
          }}
        />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
