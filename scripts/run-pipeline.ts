#!/usr/bin/env npx ts-node

import { config as loadEnv } from "dotenv";
loadEnv();

import { runPipeline } from "../src/pipeline/orchestrator";
import { PipelineConfig, VideoProvider } from "../src/types/pipeline";

function printUsage(): void {
  console.log(`
Usage: npx ts-node scripts/run-pipeline.ts <youtube-url> [options]

Options:
  --skip-upload          Skip YouTube upload step
  --provider <name>      Video provider: kling (default), wan, veo
  --voice <id>           ElevenLabs voice ID
  --privacy <status>     YouTube privacy: public, private (default), unlisted
  --output <dir>         Custom output directory

Examples:
  npx ts-node scripts/run-pipeline.ts https://youtube.com/shorts/abc123
  npx ts-node scripts/run-pipeline.ts https://youtube.com/shorts/abc123 --skip-upload --provider wan
  npx ts-node scripts/run-pipeline.ts https://youtu.be/abc123 --privacy unlisted
`);
}

function parseArgs(args: string[]): {
  url: string;
  config: PipelineConfig;
} {
  if (args.length === 0 || args[0] === "--help" || args[0] === "-h") {
    printUsage();
    process.exit(0);
  }

  const url = args[0];
  const config: PipelineConfig = {};

  for (let i = 1; i < args.length; i++) {
    switch (args[i]) {
      case "--skip-upload":
        config.skipUpload = true;
        break;
      case "--provider":
        i++;
        if (!args[i] || !["kling", "wan", "veo"].includes(args[i])) {
          console.error("Invalid provider. Must be: kling, wan, or veo");
          process.exit(1);
        }
        config.videoProvider = args[i] as VideoProvider;
        break;
      case "--voice":
        i++;
        if (!args[i]) {
          console.error("Missing voice ID");
          process.exit(1);
        }
        config.voiceId = args[i];
        break;
      case "--privacy":
        i++;
        if (
          !args[i] ||
          !["public", "private", "unlisted"].includes(args[i])
        ) {
          console.error(
            "Invalid privacy status. Must be: public, private, or unlisted"
          );
          process.exit(1);
        }
        config.privacyStatus = args[i] as "public" | "private" | "unlisted";
        break;
      case "--output":
        i++;
        if (!args[i]) {
          console.error("Missing output directory");
          process.exit(1);
        }
        config.outputDir = args[i];
        break;
      default:
        console.error(`Unknown option: ${args[i]}`);
        printUsage();
        process.exit(1);
    }
  }

  return { url, config };
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const { url, config } = parseArgs(args);

  console.log("=== Viral Clip AI Pipeline ===\n");

  try {
    const result = await runPipeline(url, config);

    console.log("\n=== Pipeline Complete ===");
    console.log(`Video ID:    ${result.videoId}`);
    console.log(`Title:       ${result.script.title}`);
    console.log(`Scenes:      ${result.visuals.length}`);
    console.log(`Duration:    ${result.voiceover.durationSeconds.toFixed(1)}s`);
    console.log(`Output:      ${result.outputVideoPath}`);
    if (result.youtubeUrl) {
      console.log(`YouTube:     ${result.youtubeUrl}`);
    }
  } catch (err) {
    console.error("\nPipeline failed:");
    if (err instanceof Error) {
      console.error(err.message);
      if (err.stack) {
        console.error(err.stack);
      }
    }
    process.exit(1);
  }
}

main();
