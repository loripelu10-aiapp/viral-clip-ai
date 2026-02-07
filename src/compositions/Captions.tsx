import React from "react";
import {
  AbsoluteFill,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  Easing,
} from "remotion";
import { WordTimestamp } from "../types/pipeline";

interface CaptionsProps {
  words: WordTimestamp[];
  fps: number;
}

const WORDS_PER_GROUP = 4;
const HIGHLIGHT_COLOR = "#FACC15"; // Championship Gold
const TEXT_COLOR = "#FFFFFF";
const BG_COLOR = "rgba(0, 0, 0, 0.6)";

// Safe zone: keep captions in center, away from top (250px) and bottom (400px) of 1920px
const CAPTION_TOP = 1100;

/**
 * TikTok-style word-by-word captions with highlight animation.
 * Words appear in groups of 4, with the current word highlighted.
 */
export const Captions: React.FC<CaptionsProps> = ({ words, fps }) => {
  const frame = useCurrentFrame();
  const currentTimeSec = frame / fps;

  if (words.length === 0) return null;

  // Find the current word index based on time
  let currentWordIndex = -1;
  for (let i = 0; i < words.length; i++) {
    if (currentTimeSec >= words[i].start && currentTimeSec <= words[i].end) {
      currentWordIndex = i;
      break;
    }
    // Handle gaps between words - show the next word's group
    if (
      i < words.length - 1 &&
      currentTimeSec > words[i].end &&
      currentTimeSec < words[i + 1].start
    ) {
      currentWordIndex = i;
      break;
    }
  }

  if (currentWordIndex === -1) return null;

  // Determine which group of words to show
  const groupStart =
    Math.floor(currentWordIndex / WORDS_PER_GROUP) * WORDS_PER_GROUP;
  const groupEnd = Math.min(groupStart + WORDS_PER_GROUP, words.length);
  const groupWords = words.slice(groupStart, groupEnd);

  // Fade in animation for the group
  const groupStartTime = groupWords[0].start;
  const fadeProgress = interpolate(
    currentTimeSec,
    [groupStartTime, groupStartTime + 0.15],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.ease),
    }
  );

  // Pop-in scale for the group
  const scaleProgress = interpolate(
    currentTimeSec,
    [groupStartTime, groupStartTime + 0.2],
    [0.8, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.back(1.5)),
    }
  );

  return (
    <AbsoluteFill
      style={{
        justifyContent: "flex-start",
        alignItems: "center",
        paddingTop: CAPTION_TOP,
      }}
    >
      <div
        style={{
          opacity: fadeProgress,
          transform: `scale(${scaleProgress})`,
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: "8px 12px",
          padding: "16px 32px",
          borderRadius: 16,
          backgroundColor: BG_COLOR,
          backdropFilter: "blur(8px)",
          maxWidth: "90%",
        }}
      >
        {groupWords.map((wordData, i) => {
          const absoluteIndex = groupStart + i;
          const isActive = absoluteIndex === currentWordIndex;

          // Per-word highlight animation
          const wordProgress = isActive
            ? interpolate(
                currentTimeSec,
                [wordData.start, wordData.start + 0.1],
                [0, 1],
                {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                }
              )
            : absoluteIndex < currentWordIndex
              ? 1
              : 0;

          return (
            <span
              key={`${absoluteIndex}-${wordData.word}`}
              style={{
                fontFamily:
                  "'Inter', 'Montserrat', -apple-system, BlinkMacSystemFont, sans-serif",
                fontSize: 64,
                fontWeight: 800,
                color: isActive ? HIGHLIGHT_COLOR : TEXT_COLOR,
                textShadow: isActive
                  ? `0 0 20px ${HIGHLIGHT_COLOR}40, 0 2px 8px rgba(0,0,0,0.8)`
                  : "0 2px 8px rgba(0,0,0,0.8)",
                transform: isActive ? `scale(${1 + wordProgress * 0.1})` : "scale(1)",
                transition: "color 0.1s ease",
                textTransform: "uppercase",
                letterSpacing: "-0.02em",
              }}
            >
              {wordData.word}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
