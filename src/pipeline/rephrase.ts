import OpenAI from "openai";
import * as fs from "fs";
import * as path from "path";
import { z } from "zod";
import { ExtractedTranscript, VideoScript, Scene } from "../types/pipeline";
import { logInfo, logSuccess } from "../utils/logger";

const SceneSchema = z.object({
  sceneNumber: z.number(),
  type: z.enum(["hook", "content", "climax", "cta"]),
  durationSeconds: z.number().min(2).max(20),
  voiceoverText: z.string(),
  visualPrompt: z.string(),
  musicMood: z.enum([
    "tense_buildup",
    "inspiring",
    "upbeat_cta",
    "calm_trust",
    "energetic",
    "dramatic",
  ]),
});

const VideoScriptSchema = z.object({
  title: z.string().max(100),
  description: z.string().max(500),
  tags: z.array(z.string()).min(3).max(15),
  totalDurationSeconds: z.number().min(15).max(60),
  scenes: z.array(SceneSchema).min(3).max(8),
});

const SYSTEM_PROMPT = `You are an expert viral YouTube Shorts scriptwriter. Your job is to take an existing transcript from a YouTube Short and rephrase it into a completely original script that:

1. MAINTAINS the same topic, hook structure, and pacing
2. REPHRASES every sentence to be original (never copy verbatim)
3. KEEPS the viral formula: strong hook (first 3 seconds), engaging content, clear CTA
4. BREAKS the script into 4-6 scenes, each with:
   - Voiceover text (what the narrator says)
   - A detailed visual prompt for AI video generation (cinematic, specific, 9:16 vertical format)
   - Music mood tag
5. Scene types: "hook" (attention grabber), "content" (main info), "climax" (key revelation), "cta" (call to action)
6. Total duration should be 30-58 seconds (YouTube Shorts limit is 60s)
7. Visual prompts should be highly detailed, cinematic, and specify "9:16 vertical format"

IMPORTANT: Visual prompts must be optimized for AI text-to-video generation. Include:
- Camera angle and movement (e.g., "slow zoom in", "tracking shot", "aerial view")
- Lighting (e.g., "cinematic lighting", "neon glow", "golden hour")
- Style (e.g., "photorealistic", "cinematic", "futuristic")
- Always include "9:16 vertical format" in every visual prompt`;

/**
 * Rephrase an extracted transcript into an original video script with scene breakdown.
 * Uses OpenAI GPT-4o with structured output.
 */
export async function rephraseScript(
  transcript: ExtractedTranscript,
  outputDir?: string
): Promise<VideoScript> {
  logInfo("Rephrasing transcript with GPT-4o...");

  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

  const userPrompt = `Here is the transcript from a YouTube Short (video ID: ${transcript.videoId}):

---
${transcript.fullText}
---

Rephrase this into an original viral short script with scene breakdown. Return valid JSON matching this exact structure:
{
  "title": "string (catchy YouTube title, max 100 chars)",
  "description": "string (YouTube description, max 500 chars)",
  "tags": ["string array of relevant tags"],
  "totalDurationSeconds": number,
  "scenes": [
    {
      "sceneNumber": number,
      "type": "hook" | "content" | "climax" | "cta",
      "durationSeconds": number,
      "voiceoverText": "string (what narrator says)",
      "visualPrompt": "string (detailed AI video generation prompt)",
      "musicMood": "tense_buildup" | "inspiring" | "upbeat_cta" | "calm_trust" | "energetic" | "dramatic"
    }
  ]
}`;

  const response = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: userPrompt },
    ],
    response_format: { type: "json_object" },
    temperature: 0.8,
    max_tokens: 4096,
  });

  const content = response.choices[0]?.message?.content;
  if (!content) {
    throw new Error("GPT-4o returned empty response");
  }

  const parsed = JSON.parse(content);
  const validated = VideoScriptSchema.parse(parsed);

  // Build the full voiceover text from all scenes
  const fullVoiceoverText = validated.scenes
    .map((s) => s.voiceoverText)
    .join(" ");

  const script: VideoScript = {
    ...validated,
    scenes: validated.scenes as Scene[],
    fullVoiceoverText,
  };

  // Save script to disk
  const workDir =
    outputDir || path.join(process.cwd(), "output", transcript.videoId);
  if (!fs.existsSync(workDir)) {
    fs.mkdirSync(workDir, { recursive: true });
  }
  const scriptPath = path.join(workDir, "scenes.json");
  fs.writeFileSync(scriptPath, JSON.stringify(script, null, 2));
  logSuccess(`Script saved to ${scriptPath}`);

  logSuccess(
    `Rephrased into ${script.scenes.length} scenes (${script.totalDurationSeconds}s total)`
  );

  return script;
}
