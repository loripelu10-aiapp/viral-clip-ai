import * as fal from "@fal-ai/serverless-client";
import * as fs from "fs";
import * as path from "path";
import * as https from "https";
import * as http from "http";
import { Scene, GeneratedVisual, VideoProvider } from "../types/pipeline";
import { logInfo, logSuccess, logError, logWarn } from "../utils/logger";

// Configure fal.ai client
fal.config({
  credentials: process.env.FAL_KEY,
});

/** Provider-specific model endpoints on fal.ai */
const PROVIDER_MODELS: Record<VideoProvider, string> = {
  kling: "fal-ai/kling-video/v2.6/pro/text-to-video",
  wan: "fal-ai/wan/v2.1/text-to-video",
  veo: "fal-ai/veo3",
};

/**
 * Download a file from a URL to a local path.
 */
function downloadFile(url: string, destPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(destPath);
    const client = url.startsWith("https") ? https : http;

    client
      .get(url, (response) => {
        // Follow redirects
        if (response.statusCode === 301 || response.statusCode === 302) {
          const redirectUrl = response.headers.location;
          if (redirectUrl) {
            file.close();
            fs.unlinkSync(destPath);
            downloadFile(redirectUrl, destPath).then(resolve).catch(reject);
            return;
          }
        }

        response.pipe(file);
        file.on("finish", () => {
          file.close();
          resolve();
        });
      })
      .on("error", (err) => {
        fs.unlink(destPath, () => {});
        reject(err);
      });
  });
}

/**
 * Generate a single video clip for one scene using fal.ai.
 */
async function generateSceneClip(
  scene: Scene,
  provider: VideoProvider,
  outputDir: string
): Promise<GeneratedVisual> {
  const modelId = PROVIDER_MODELS[provider];
  logInfo(
    `Generating scene ${scene.sceneNumber} with ${provider} (${modelId})...`
  );

  const input: Record<string, unknown> = {
    prompt: scene.visualPrompt,
    aspect_ratio: "9:16",
  };

  // Provider-specific parameters
  if (provider === "kling") {
    input.duration = String(Math.min(scene.durationSeconds, 10));
  } else if (provider === "wan") {
    input.num_frames = Math.min(scene.durationSeconds * 24, 240);
    input.resolution = "720p";
  } else if (provider === "veo") {
    input.duration = String(Math.min(scene.durationSeconds, 8));
  }

  const result = (await fal.subscribe(modelId, {
    input,
    logs: true,
    onQueueUpdate: (update) => {
      if (update.status === "IN_PROGRESS" && update.logs) {
        for (const log of update.logs) {
          logInfo(`  Scene ${scene.sceneNumber}: ${log.message}`);
        }
      }
    },
  })) as { video?: { url: string }; url?: string };

  // Extract video URL from result (different providers return different shapes)
  const videoUrl = result.video?.url || result.url;
  if (!videoUrl) {
    throw new Error(
      `No video URL in response for scene ${scene.sceneNumber}`
    );
  }

  // Download the clip
  const clipPath = path.join(outputDir, `scene_${scene.sceneNumber}.mp4`);
  await downloadFile(videoUrl, clipPath);

  logSuccess(`Scene ${scene.sceneNumber} saved to ${clipPath}`);

  return {
    sceneNumber: scene.sceneNumber,
    clipPath,
    durationSeconds: scene.durationSeconds,
    provider,
  };
}

/**
 * Generate video clips for all scenes in parallel.
 * Falls back to the next provider on failure.
 */
export async function generateVisuals(
  scenes: Scene[],
  videoId: string,
  provider: VideoProvider = "kling"
): Promise<GeneratedVisual[]> {
  const clipsDir = path.join(process.cwd(), "output", videoId, "clips");
  if (!fs.existsSync(clipsDir)) {
    fs.mkdirSync(clipsDir, { recursive: true });
  }

  logInfo(
    `Generating ${scenes.length} scene clips with ${provider} (parallel)...`
  );

  const fallbackOrder: VideoProvider[] = ["kling", "wan", "veo"];
  const startIdx = fallbackOrder.indexOf(provider);
  const orderedProviders = [
    ...fallbackOrder.slice(startIdx),
    ...fallbackOrder.slice(0, startIdx),
  ];

  // Generate all clips in parallel
  const results = await Promise.all(
    scenes.map(async (scene) => {
      for (const currentProvider of orderedProviders) {
        try {
          return await generateSceneClip(scene, currentProvider, clipsDir);
        } catch (err) {
          logError(
            `Scene ${scene.sceneNumber} failed with ${currentProvider}`,
            err
          );
          if (currentProvider !== orderedProviders[orderedProviders.length - 1]) {
            logWarn(
              `Retrying scene ${scene.sceneNumber} with next provider...`
            );
          }
        }
      }
      throw new Error(
        `All providers failed for scene ${scene.sceneNumber}`
      );
    })
  );

  logSuccess(`All ${results.length} scene clips generated successfully`);
  return results;
}
