import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import * as path from "path";
import * as fs from "fs";
import {
  VideoScript,
  GeneratedVisual,
  VoiceoverResult,
} from "../types/pipeline";
import { logInfo, logSuccess } from "../utils/logger";

/**
 * Compose the final video using Remotion's server-side rendering.
 * Bundles the Remotion project, passes all data as inputProps, and renders to MP4.
 */
export async function composeVideo(
  videoId: string,
  script: VideoScript,
  visuals: GeneratedVisual[],
  voiceover: VoiceoverResult
): Promise<string> {
  logInfo("Composing final video with Remotion...");

  const outputDir = path.join(process.cwd(), "output", videoId);
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const outputPath = path.join(outputDir, "final.mp4");
  const entryPoint = path.join(process.cwd(), "src", "index.ts");

  // Step 1: Bundle the Remotion project
  logInfo("Bundling Remotion project...");
  const bundled = await bundle({
    entryPoint,
    webpackOverride: (config) => config,
  });

  // Build scene data with absolute paths for the composition
  const sceneData = visuals.map((v) => ({
    sceneNumber: v.sceneNumber,
    clipPath: path.resolve(v.clipPath),
    durationSeconds: v.durationSeconds,
    voiceoverText:
      script.scenes.find((s) => s.sceneNumber === v.sceneNumber)
        ?.voiceoverText || "",
  }));

  const inputProps = {
    scenes: sceneData,
    voiceoverPath: path.resolve(voiceover.audioPath),
    captions: voiceover.wordTimestamps,
    totalDurationSeconds: voiceover.durationSeconds,
  };

  // Step 2: Select composition with input props
  logInfo("Selecting composition...");
  const composition = await selectComposition({
    serveUrl: bundled,
    id: "ViralShort",
    inputProps,
  });

  // Step 3: Render final video
  logInfo("Rendering video (this may take a few minutes)...");
  await renderMedia({
    composition,
    serveUrl: bundled,
    codec: "h264",
    outputLocation: outputPath,
    inputProps,
    chromiumOptions: {
      enableMultiProcessOnLinux: true,
    },
  });

  logSuccess(`Video rendered to ${outputPath}`);
  return outputPath;
}
