import { ElevenLabsClient } from "elevenlabs";
import * as fs from "fs";
import * as path from "path";
import { VideoScript, VoiceoverResult, WordTimestamp } from "../types/pipeline";
import { logInfo, logSuccess } from "../utils/logger";

const DEFAULT_VOICE_ID = "pNInz6obpgDQGcFmaJgB"; // Adam - professional narrator
const DEFAULT_MODEL_ID = "eleven_multilingual_v2";

interface ElevenLabsTimestampChunk {
  audio_base64: string;
  alignment?: {
    characters: string[];
    character_start_times_seconds: number[];
    character_end_times_seconds: number[];
  };
}

/**
 * Convert character-level timestamps from ElevenLabs into word-level timestamps.
 */
function characterTimestampsToWords(
  characters: string[],
  startTimes: number[],
  endTimes: number[]
): WordTimestamp[] {
  const words: WordTimestamp[] = [];
  let currentWord = "";
  let wordStart = 0;
  let wordEnd = 0;

  for (let i = 0; i < characters.length; i++) {
    const char = characters[i];

    if (char === " " || char === "\n") {
      if (currentWord.trim()) {
        words.push({
          word: currentWord.trim(),
          start: wordStart,
          end: wordEnd,
        });
      }
      currentWord = "";
      continue;
    }

    if (currentWord === "") {
      wordStart = startTimes[i];
    }
    currentWord += char;
    wordEnd = endTimes[i];
  }

  // Push last word
  if (currentWord.trim()) {
    words.push({
      word: currentWord.trim(),
      start: wordStart,
      end: wordEnd,
    });
  }

  return words;
}

/**
 * Generate voiceover audio with word-level timestamps from the full script.
 * Uses ElevenLabs text-to-speech API with timestamps.
 */
export async function generateVoiceover(
  script: VideoScript,
  videoId: string,
  voiceId?: string
): Promise<VoiceoverResult> {
  logInfo("Generating voiceover with ElevenLabs...");

  const client = new ElevenLabsClient({
    apiKey: process.env.ELEVENLABS_API_KEY,
  });

  const selectedVoiceId = voiceId || process.env.ELEVENLABS_VOICE_ID || DEFAULT_VOICE_ID;
  const outputDir = path.join(process.cwd(), "output", videoId);
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const audioPath = path.join(outputDir, "voiceover.mp3");

  // Use convertWithTimestamps for word-level sync
  const response = await client.textToSpeech.convertWithTimestamps(
    selectedVoiceId,
    {
      text: script.fullVoiceoverText,
      model_id: DEFAULT_MODEL_ID,
      output_format: "mp3_44100_128",
    }
  );

  // The response is a stream of chunks with audio + alignment data
  const audioBuffers: Buffer[] = [];
  const allCharacters: string[] = [];
  const allStartTimes: number[] = [];
  const allEndTimes: number[] = [];

  // Handle the response - it may be an async iterable or a single response
  if (Symbol.asyncIterator in Object(response)) {
    for await (const chunk of response as AsyncIterable<ElevenLabsTimestampChunk>) {
      if (chunk.audio_base64) {
        audioBuffers.push(Buffer.from(chunk.audio_base64, "base64"));
      }
      if (chunk.alignment) {
        allCharacters.push(...chunk.alignment.characters);
        allStartTimes.push(...chunk.alignment.character_start_times_seconds);
        allEndTimes.push(...chunk.alignment.character_end_times_seconds);
      }
    }
  } else {
    // Single response object
    const singleResponse = response as ElevenLabsTimestampChunk;
    if (singleResponse.audio_base64) {
      audioBuffers.push(Buffer.from(singleResponse.audio_base64, "base64"));
    }
    if (singleResponse.alignment) {
      allCharacters.push(...singleResponse.alignment.characters);
      allStartTimes.push(...singleResponse.alignment.character_start_times_seconds);
      allEndTimes.push(...singleResponse.alignment.character_end_times_seconds);
    }
  }

  // Write combined audio to file
  const audioBuffer = Buffer.concat(audioBuffers);
  fs.writeFileSync(audioPath, audioBuffer);

  // Convert character timestamps to word timestamps
  const wordTimestamps = characterTimestampsToWords(
    allCharacters,
    allStartTimes,
    allEndTimes
  );

  // Calculate total duration from the last word's end time
  const durationSeconds =
    wordTimestamps.length > 0
      ? wordTimestamps[wordTimestamps.length - 1].end
      : script.totalDurationSeconds;

  // Save captions file
  const captionsPath = path.join(outputDir, "captions.json");
  fs.writeFileSync(captionsPath, JSON.stringify(wordTimestamps, null, 2));
  logSuccess(`Captions saved to ${captionsPath}`);

  logSuccess(
    `Voiceover generated: ${audioPath} (${durationSeconds.toFixed(1)}s, ${wordTimestamps.length} words)`
  );

  return {
    audioPath,
    durationSeconds,
    wordTimestamps,
  };
}
