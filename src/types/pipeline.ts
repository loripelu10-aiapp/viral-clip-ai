export interface TranscriptSegment {
  start: number;
  duration: number;
  text: string;
}

export interface ExtractedTranscript {
  videoId: string;
  sourceUrl: string;
  transcript: TranscriptSegment[];
  fullText: string;
  language: string;
  extractionMethod: "youtube-transcript-api" | "yt-dlp" | "whisper";
}

export type MusicMood =
  | "tense_buildup"
  | "inspiring"
  | "upbeat_cta"
  | "calm_trust"
  | "energetic"
  | "dramatic";

export type SceneType = "hook" | "content" | "climax" | "cta";

export interface Scene {
  sceneNumber: number;
  type: SceneType;
  durationSeconds: number;
  voiceoverText: string;
  visualPrompt: string;
  musicMood: MusicMood;
}

export interface VideoScript {
  title: string;
  description: string;
  tags: string[];
  totalDurationSeconds: number;
  scenes: Scene[];
  fullVoiceoverText: string;
}

export interface WordTimestamp {
  word: string;
  start: number;
  end: number;
}

export interface VoiceoverResult {
  audioPath: string;
  durationSeconds: number;
  wordTimestamps: WordTimestamp[];
}

export interface GeneratedVisual {
  sceneNumber: number;
  clipPath: string;
  durationSeconds: number;
  provider: VideoProvider;
}

export type VideoProvider = "kling" | "wan" | "veo";

export interface PipelineConfig {
  videoProvider?: VideoProvider;
  skipUpload?: boolean;
  voiceId?: string;
  outputDir?: string;
  privacyStatus?: "public" | "private" | "unlisted";
}

export interface PipelineResult {
  videoId: string;
  transcript: ExtractedTranscript;
  script: VideoScript;
  visuals: GeneratedVisual[];
  voiceover: VoiceoverResult;
  outputVideoPath: string;
  youtubeUrl?: string;
}
