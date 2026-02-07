import * as fs from "fs";
import * as path from "path";
import * as crypto from "crypto";
import { config as loadEnv } from "dotenv";
import {
  PipelineConfig,
  PipelineResult,
} from "../types/pipeline";
import { extractTranscript } from "./extract";
import { rephraseScript } from "./rephrase";
import { generateVisuals } from "./generate-visuals";
import { generateVoiceover } from "./generate-voiceover";
import { composeVideo } from "./compose";
import { uploadToYouTube } from "./upload";
import { logStep, logSuccess, logError, logInfo } from "../utils/logger";

const TOTAL_STEPS = 6;

/**
 * Generate a short unique ID for this pipeline run.
 */
function generateRunId(): string {
  return crypto.randomBytes(4).toString("hex");
}

/**
 * Extract the video ID from a YouTube URL for directory naming.
 */
function extractVideoIdFromUrl(url: string): string {
  const patterns = [
    /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/watch\?v=([a-zA-Z0-9_-]{11})/,
    /youtu\.be\/([a-zA-Z0-9_-]{11})/,
  ];

  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }

  return generateRunId();
}

/**
 * Main pipeline orchestrator.
 * Chains all steps: extract -> rephrase -> generateVisuals + generateVoiceover (parallel) -> compose -> upload
 */
export async function runPipeline(
  youtubeUrl: string,
  config: PipelineConfig = {}
): Promise<PipelineResult> {
  // Load environment variables
  loadEnv();

  const videoId = extractVideoIdFromUrl(youtubeUrl);
  const runId = `${videoId}_${generateRunId()}`;
  const outputDir = config.outputDir || path.join(process.cwd(), "output", runId);

  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const startTime = Date.now();
  logInfo(`Pipeline started for: ${youtubeUrl}`);
  logInfo(`Run ID: ${runId}`);
  logInfo(`Output directory: ${outputDir}`);
  console.log("---");

  // Step 1: Extract transcript
  logStep(1, TOTAL_STEPS, "Extracting transcript...");
  const transcript = await extractTranscript(youtubeUrl, outputDir);
  logSuccess(
    `Transcript extracted (${transcript.transcript.length} segments, method: ${transcript.extractionMethod})`
  );

  // Step 2: Rephrase script
  logStep(2, TOTAL_STEPS, "Rephrasing script with GPT-4o...");
  const script = await rephraseScript(transcript, outputDir);
  logSuccess(
    `Script generated: "${script.title}" (${script.scenes.length} scenes, ${script.totalDurationSeconds}s)`
  );

  // Step 3 & 4: Generate visuals AND voiceover in parallel
  logStep(3, TOTAL_STEPS, "Generating visuals + voiceover (parallel)...");
  const provider = config.videoProvider || "kling";

  const [visuals, voiceover] = await Promise.all([
    generateVisuals(script.scenes, runId, provider),
    generateVoiceover(script, runId, config.voiceId),
  ]);

  logSuccess(
    `Visuals: ${visuals.length} clips | Voiceover: ${voiceover.durationSeconds.toFixed(1)}s, ${voiceover.wordTimestamps.length} words`
  );

  // Step 5: Compose video with Remotion
  logStep(5, TOTAL_STEPS, "Composing video with Remotion...");
  const outputVideoPath = await composeVideo(
    runId,
    script,
    visuals,
    voiceover
  );
  logSuccess(`Video composed: ${outputVideoPath}`);

  // Step 6: Upload to YouTube (optional)
  let youtubeResultUrl: string | undefined;

  if (!config.skipUpload) {
    logStep(6, TOTAL_STEPS, "Uploading to YouTube...");
    try {
      youtubeResultUrl = await uploadToYouTube(outputVideoPath, {
        title: script.title,
        description: script.description,
        tags: script.tags,
        privacyStatus: config.privacyStatus || "private",
      });
      logSuccess(`Uploaded: ${youtubeResultUrl}`);
    } catch (err) {
      logError("YouTube upload failed (video saved locally)", err);
    }
  } else {
    logStep(6, TOTAL_STEPS, "Skipping YouTube upload (--skip-upload flag)");
  }

  // Summary
  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log("\n---");
  logSuccess(`Pipeline completed in ${elapsed}s`);
  logInfo(`Output: ${outputVideoPath}`);
  if (youtubeResultUrl) {
    logInfo(`YouTube: ${youtubeResultUrl}`);
  }

  const result: PipelineResult = {
    videoId: runId,
    transcript,
    script,
    visuals,
    voiceover,
    outputVideoPath,
    youtubeUrl: youtubeResultUrl,
  };

  // Save full pipeline result
  const resultPath = path.join(outputDir, "pipeline-result.json");
  fs.writeFileSync(resultPath, JSON.stringify(result, null, 2));

  return result;
}
