import { execSync } from "child_process";
import * as fs from "fs";
import * as path from "path";
import { ExtractedTranscript, TranscriptSegment } from "../types/pipeline";
import { logInfo, logWarn, logSuccess, logError } from "../utils/logger";

/**
 * Extract the video ID from a YouTube URL.
 * Handles youtube.com/shorts/ID, youtube.com/watch?v=ID, youtu.be/ID
 */
function extractVideoId(url: string): string {
  const patterns = [
    /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/watch\?v=([a-zA-Z0-9_-]{11})/,
    /youtu\.be\/([a-zA-Z0-9_-]{11})/,
  ];

  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }

  throw new Error(`Could not extract video ID from URL: ${url}`);
}

/**
 * Try extracting transcript using youtube-transcript-api (Python).
 */
async function tryYoutubeTranscriptApi(
  videoId: string
): Promise<TranscriptSegment[] | null> {
  logInfo("Trying youtube-transcript-api...");

  const pythonScript = `
import json, sys
try:
    from youtube_transcript_api import YouTubeTranscriptApi
    transcript = YouTubeTranscriptApi.get_transcript("${videoId}", languages=["en"])
    print(json.dumps(transcript))
except Exception as e:
    print(json.dumps({"error": str(e)}), file=sys.stderr)
    sys.exit(1)
`;

  try {
    const result = execSync(`python3 -c '${pythonScript.replace(/'/g, "'\\''")}'`, {
      timeout: 30000,
      encoding: "utf-8",
    });

    const data = JSON.parse(result.trim());

    if (Array.isArray(data)) {
      return data.map((item: { start: number; duration: number; text: string }) => ({
        start: item.start,
        duration: item.duration,
        text: item.text,
      }));
    }

    return null;
  } catch {
    logWarn("youtube-transcript-api failed, trying fallback...");
    return null;
  }
}

/**
 * Fallback: Try extracting subtitles using yt-dlp.
 */
async function tryYtDlp(
  videoId: string,
  outputDir: string
): Promise<TranscriptSegment[] | null> {
  logInfo("Trying yt-dlp subtitle extraction...");

  const url = `https://www.youtube.com/watch?v=${videoId}`;
  const subFile = path.join(outputDir, `${videoId}.en.vtt`);

  try {
    execSync(
      `yt-dlp --write-auto-sub --sub-lang en --sub-format vtt --skip-download -o "${path.join(outputDir, videoId)}" "${url}"`,
      { timeout: 60000, encoding: "utf-8" }
    );

    if (!fs.existsSync(subFile)) {
      logWarn("yt-dlp did not produce subtitle file");
      return null;
    }

    const vttContent = fs.readFileSync(subFile, "utf-8");
    return parseVtt(vttContent);
  } catch {
    logWarn("yt-dlp subtitle extraction failed");
    return null;
  }
}

/**
 * Parse VTT subtitle content into TranscriptSegments.
 */
function parseVtt(vttContent: string): TranscriptSegment[] {
  const segments: TranscriptSegment[] = [];
  const lines = vttContent.split("\n");
  const timeRegex = /(\d{2}):(\d{2}):(\d{2})\.(\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2})\.(\d{3})/;

  let currentStart = 0;
  let currentEnd = 0;
  let currentText = "";

  for (const line of lines) {
    const timeMatch = line.match(timeRegex);
    if (timeMatch) {
      if (currentText.trim()) {
        segments.push({
          start: currentStart,
          duration: currentEnd - currentStart,
          text: currentText.trim().replace(/<[^>]+>/g, ""),
        });
      }
      currentStart =
        parseInt(timeMatch[1]) * 3600 +
        parseInt(timeMatch[2]) * 60 +
        parseInt(timeMatch[3]) +
        parseInt(timeMatch[4]) / 1000;
      currentEnd =
        parseInt(timeMatch[5]) * 3600 +
        parseInt(timeMatch[6]) * 60 +
        parseInt(timeMatch[7]) +
        parseInt(timeMatch[8]) / 1000;
      currentText = "";
    } else if (line.trim() && !line.startsWith("WEBVTT") && !line.match(/^\d+$/)) {
      currentText += (currentText ? " " : "") + line.trim();
    }
  }

  // Push the last segment
  if (currentText.trim()) {
    segments.push({
      start: currentStart,
      duration: currentEnd - currentStart,
      text: currentText.trim().replace(/<[^>]+>/g, ""),
    });
  }

  // Deduplicate consecutive identical segments
  const deduped: TranscriptSegment[] = [];
  for (const seg of segments) {
    if (deduped.length === 0 || deduped[deduped.length - 1].text !== seg.text) {
      deduped.push(seg);
    }
  }

  return deduped;
}

/**
 * Main function: Extract transcript from a YouTube video URL.
 * Tries youtube-transcript-api first, then yt-dlp as fallback.
 */
export async function extractTranscript(
  youtubeUrl: string,
  outputDir?: string
): Promise<ExtractedTranscript> {
  const videoId = extractVideoId(youtubeUrl);
  const workDir = outputDir || path.join(process.cwd(), "output", videoId);

  if (!fs.existsSync(workDir)) {
    fs.mkdirSync(workDir, { recursive: true });
  }

  // Try youtube-transcript-api first
  let segments = await tryYoutubeTranscriptApi(videoId);
  let method: ExtractedTranscript["extractionMethod"] = "youtube-transcript-api";

  // Fallback to yt-dlp
  if (!segments) {
    segments = await tryYtDlp(videoId, workDir);
    method = "yt-dlp";
  }

  if (!segments || segments.length === 0) {
    throw new Error(
      `Failed to extract transcript from ${youtubeUrl}. Neither youtube-transcript-api nor yt-dlp returned results.`
    );
  }

  const fullText = segments.map((s) => s.text).join(" ");

  const result: ExtractedTranscript = {
    videoId,
    sourceUrl: youtubeUrl,
    transcript: segments,
    fullText,
    language: "en",
    extractionMethod: method,
  };

  // Save transcript to disk
  const transcriptPath = path.join(workDir, "transcript.json");
  fs.writeFileSync(transcriptPath, JSON.stringify(result, null, 2));
  logSuccess(`Transcript saved to ${transcriptPath}`);

  return result;
}
