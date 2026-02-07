# Viral AI Shorts Automation Pipeline - Architecture Document

## Pipeline Overview

```
[YouTube Link] --> [1. EXTRACT] --> [2. REPHRASE] --> [3. GENERATE VISUALS] --> [4. GENERATE VOICEOVER] --> [5. COMPOSE VIDEO] --> [6. UPLOAD TO YOUTUBE]
                       |                 |                    |                        |                       |                        |
                  yt-dlp /          OpenAI GPT-4o       fal.ai / Kling /         ElevenLabs              Remotion SSR            YouTube Data
                  transcript-api    (rephrase +          Veo 3 / Sora            TTS API                 (compose all            API v3
                  + Whisper         scene breakdown)     (text-to-video)                                  assets)                 (OAuth 2.0)
                  (fallback)
```

### Flow Summary

1. User pastes a YouTube Shorts link
2. System extracts the transcript/script
3. GPT-4o rephrases the script into original content + generates scene-by-scene visual prompts
4. AI video generators create visual clips for each scene
5. ElevenLabs generates voiceover from the rephrased script
6. Remotion composes everything (visuals + voiceover + captions + music) into a final 9:16 video
7. YouTube Data API v3 uploads the finished short with metadata

---

## Step-by-Step Technical Specification

### Step 1: Script Extraction

**Tool**: `youtube-transcript-api` (Python) + `yt-dlp` + OpenAI Whisper (fallback)

| Property | Value |
|----------|-------|
| **Input** | YouTube Shorts URL (e.g., `https://youtube.com/shorts/xxxxx`) |
| **Output** | JSON with timestamped transcript segments |
| **Automation Level** | 100% automated |
| **Fallback Chain** | 1) youtube-transcript-api (no API key needed) -> 2) yt-dlp subtitle download -> 3) Download audio + Whisper transcription |

**Implementation**:
```python
# Primary: youtube-transcript-api (fastest, no auth)
from youtube_transcript_api import YouTubeTranscriptApi
transcript = YouTubeTranscriptApi.get_transcript(video_id)

# Fallback 1: yt-dlp
# yt-dlp --write-auto-sub --sub-format srt --skip-download URL

# Fallback 2: Whisper (for videos with no subtitles at all)
# yt-dlp -x --audio-format mp3 URL
# Then run whisper on the audio file
```

**Output Format**:
```json
{
  "video_id": "xxxxx",
  "source_url": "https://youtube.com/shorts/xxxxx",
  "transcript": [
    { "start": 0.0, "duration": 2.5, "text": "Did you know that..." },
    { "start": 2.5, "duration": 3.0, "text": "AI can now generate..." }
  ],
  "full_text": "Did you know that AI can now generate...",
  "language": "en",
  "extraction_method": "youtube-transcript-api"
}
```

---

### Step 2: Script Rephrasing + Scene Breakdown

**Tool**: OpenAI GPT-4o API

| Property | Value |
|----------|-------|
| **Input** | Extracted transcript JSON |
| **Output** | Rephrased script + scene-by-scene visual prompts |
| **Automation Level** | 100% automated (with optional human review) |
| **Cost** | ~$0.005-$0.02 per video (GPT-4o input/output tokens) |

**Implementation**: Structured output via GPT-4o with a system prompt that:
1. Rephrases the script to be original (avoid copyright)
2. Maintains the same hook/structure/pacing
3. Breaks it into scenes with visual descriptions
4. Generates video generation prompts optimized for the chosen AI video model

**Output Format**:
```json
{
  "title": "AI Will Change Everything in 2026",
  "description": "Discover the 5 AI breakthroughs...",
  "tags": ["AI", "technology", "2026"],
  "total_duration_seconds": 58,
  "scenes": [
    {
      "scene_number": 1,
      "type": "hook",
      "duration_seconds": 5,
      "voiceover_text": "What if I told you AI just learned to...",
      "visual_prompt": "Cinematic close-up of a glowing AI brain, neon blue circuits pulsing, dark background, 9:16 vertical, slow zoom in",
      "music_mood": "tense_buildup"
    },
    {
      "scene_number": 2,
      "type": "content",
      "duration_seconds": 12,
      "voiceover_text": "Scientists at MIT just revealed...",
      "visual_prompt": "Futuristic laboratory with holographic displays, scientists analyzing data, cinematic lighting, 9:16 vertical",
      "music_mood": "inspiring"
    }
  ]
}
```

---

### Step 3: AI Visual Generation

**Tool**: Multi-provider via fal.ai (recommended gateway) or direct APIs

| Provider | Model | Cost/sec | Resolution | Duration | API Access |
|----------|-------|----------|------------|----------|------------|
| **fal.ai + Kling 2.6** | Kling v2.6 Pro | ~$0.07/sec | 720p-1080p | 5-10s | REST API (recommended) |
| **Google Veo 3.1 Fast** | Veo 3.1 | $0.15/sec | 720p-1080p | 8s | Gemini API |
| **Google Veo 3.1** | Veo 3.1 | $0.40/sec | up to 4K | 8s | Gemini API |
| **OpenAI Sora 2** | Sora 2 | $0.10-$0.50/sec | 720p-4K | 5-20s | OpenAI API |
| **Replicate + Hailuo** | Hailuo 2 | ~$0.05-$0.10/sec | 768p-1080p | 6-10s | REST API |
| **Replicate + Wan 2.1** | Wan 2.1 14B | ~$0.03-$0.06/sec | 720p | 5s | REST API |

| Property | Value |
|----------|-------|
| **Input** | Visual prompt string per scene + aspect ratio (9:16) + duration |
| **Output** | MP4 video clip per scene |
| **Automation Level** | 100% automated |
| **Recommended Primary** | fal.ai + Kling 2.6 (best cost/quality ratio) |
| **Recommended Backup** | Replicate + Wan 2.1 (cheapest) or Veo 3.1 Fast (best quality) |

**Implementation** (fal.ai example):
```typescript
import * as fal from "@fal-ai/serverless-client";

const result = await fal.subscribe("fal-ai/kling-video/v2.6/pro/text-to-video", {
  input: {
    prompt: scene.visual_prompt,
    aspect_ratio: "9:16",
    duration: "5",
  },
});
// result.video.url -> download MP4
```

**Strategy**: Generate all scene clips in parallel to minimize total wait time. Typical generation time is 30-120 seconds per clip.

---

### Step 4: Voiceover Generation

**Tool**: ElevenLabs TTS API

| Property | Value |
|----------|-------|
| **Input** | Rephrased voiceover text per scene |
| **Output** | MP3/WAV audio file with word-level timestamps |
| **Automation Level** | 100% automated |
| **Cost** | ~$0.03-$0.10 per video (~300-600 characters for a 60s short) |

**Implementation**:
```typescript
import { ElevenLabsClient } from "elevenlabs";

const client = new ElevenLabsClient({ apiKey: process.env.ELEVENLABS_API_KEY });

// Generate with timestamps for caption sync
const audioStream = await client.textToSpeech.convertWithTimestamps(
  voiceId, // e.g., "pNInz6obpgDQGcFmaJgB" (Adam)
  {
    text: scene.voiceover_text,
    model_id: "eleven_multilingual_v2",
    output_format: "mp3_44100_128",
  }
);
```

**Voice Presets** (from CLAUDE.md):
- `narrator` - Professional, engaging (default for explainers)
- `dramatic` - Intense, emotional (hooks)
- `expert` - Authoritative (tutorials/facts)

---

### Step 5: Video Composition with Remotion

**Tool**: Remotion SSR (@remotion/renderer)

| Property | Value |
|----------|-------|
| **Input** | Scene clips (MP4), voiceover (MP3), timestamps, captions, music |
| **Output** | Final composed 9:16 MP4 video (1080x1920) |
| **Automation Level** | 100% automated |
| **Cost** | Free (self-hosted) / compute cost only |

**Implementation**: Remotion renders programmatically via Node.js:
```typescript
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";

// 1. Bundle the Remotion project
const bundled = await bundle({ entryPoint: "./src/index.ts" });

// 2. Select composition with input props
const composition = await selectComposition({
  serveUrl: bundled,
  id: "ViralShort",
  inputProps: {
    scenes: processedScenes,     // video clips + timing
    voiceover: voiceoverPath,    // full audio track
    captions: captionData,       // word-level timestamps
    music: backgroundMusicPath,  // generated or stock music
  },
});

// 3. Render final video
await renderMedia({
  composition,
  serveUrl: bundled,
  codec: "h264",
  outputLocation: outputPath,
});
```

**Remotion Composition Features**:
- TikTok-style word-by-word captions with highlight animation
- Safe zones (top 250px, bottom 400px for YouTube Shorts UI)
- Smooth transitions between scenes (crossfade, wipe, zoom)
- Background music layer with auto-ducking during voiceover
- ATHLY branding overlay (optional)

---

### Step 6: YouTube Upload

**Tool**: YouTube Data API v3 (googleapis npm package)

| Property | Value |
|----------|-------|
| **Input** | Final MP4 + title + description + tags + thumbnail |
| **Output** | Published YouTube Short URL |
| **Automation Level** | 100% automated (after one-time OAuth setup) |
| **Cost** | Free (API quota: 10,000 units/day, upload = 1,600 units) |

**Implementation**:
```typescript
import { google } from "googleapis";

const youtube = google.youtube({ version: "v3", auth: oauth2Client });

const response = await youtube.videos.insert({
  part: ["snippet", "status"],
  requestBody: {
    snippet: {
      title: videoData.title,
      description: videoData.description + "\n#Shorts",
      tags: videoData.tags,
      categoryId: "28", // Science & Technology
    },
    status: {
      privacyStatus: "public", // or "private" for review first
      selfDeclaredMadeForKids: false,
    },
  },
  media: {
    body: fs.createReadStream(outputVideoPath),
  },
});
```

**Important Notes**:
- Shorts are detected automatically by YouTube when video is vertical (9:16) and under 60 seconds
- Adding `#Shorts` in description/title helps classification
- OAuth 2.0 requires one-time browser auth flow, then refresh token is reused
- Daily upload quota allows ~6 videos/day (10,000 units / 1,600 per upload)

---

## Complete Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Runtime** | Node.js 20+ / Bun | Primary runtime |
| **Language** | TypeScript | Type safety across pipeline |
| **Framework** | Remotion 4.x | Video composition |
| **Script Extraction** | youtube-transcript-api (Python subprocess) | Transcript download |
| **Fallback Transcription** | OpenAI Whisper API | When no subtitles exist |
| **Script Rephrasing** | OpenAI GPT-4o | Rephrase + scene breakdown |
| **AI Video Generation** | fal.ai (Kling 2.6) + Replicate (Wan 2.1 fallback) | Scene visuals |
| **Voiceover** | ElevenLabs API | Text-to-speech |
| **Captions** | Built into Remotion composition | Word-level animated captions |
| **Background Music** | MusicGen (local) or stock library | Per-mood music tracks |
| **Upload** | YouTube Data API v3 | Automated publishing |
| **Orchestration** | Custom pipeline runner (or n8n) | Step sequencing |
| **Storage** | Local filesystem + Google Drive | Asset management |
| **Config** | .env + JSON configs | API keys, preferences |

---

## Project File/Folder Structure

```
viral-clip-ai/
├── package.json
├── tsconfig.json
├── .env                          # API keys (NEVER commit)
├── .env.example                  # Template for API keys
├── remotion.config.ts            # Remotion configuration
│
├── src/
│   ├── index.ts                  # Main Remotion entry point
│   ├── pipeline/
│   │   ├── orchestrator.ts       # Main pipeline runner
│   │   ├── extract.ts            # Step 1: Transcript extraction
│   │   ├── rephrase.ts           # Step 2: GPT rephrasing + scene breakdown
│   │   ├── generate-visuals.ts   # Step 3: AI video generation
│   │   ├── generate-voiceover.ts # Step 4: ElevenLabs TTS
│   │   ├── compose.ts            # Step 5: Trigger Remotion render
│   │   └── upload.ts             # Step 6: YouTube upload
│   │
│   ├── compositions/
│   │   ├── ViralShort.tsx        # Main Remotion composition
│   │   ├── Scene.tsx             # Individual scene component
│   │   ├── Captions.tsx          # TikTok-style animated captions
│   │   ├── Transitions.tsx       # Scene transition effects
│   │   └── MusicLayer.tsx        # Background music with ducking
│   │
│   ├── providers/
│   │   ├── fal.ts                # fal.ai video generation client
│   │   ├── replicate.ts          # Replicate fallback client
│   │   ├── veo.ts                # Google Veo 3.1 client
│   │   ├── elevenlabs.ts         # ElevenLabs TTS client
│   │   ├── openai.ts             # GPT-4o client
│   │   └── youtube.ts            # YouTube Data API client
│   │
│   ├── utils/
│   │   ├── transcript.ts         # Transcript parsing/cleaning
│   │   ├── prompts.ts            # GPT system prompts
│   │   ├── timing.ts             # Duration/timing calculations
│   │   └── logger.ts             # Pipeline logging
│   │
│   └── types/
│       ├── pipeline.ts           # Pipeline data types
│       ├── scene.ts              # Scene/composition types
│       └── providers.ts          # API response types
│
├── scripts/
│   ├── extract-transcript.py     # Python script for youtube-transcript-api
│   ├── setup-youtube-oauth.ts    # One-time YouTube OAuth setup
│   └── run-pipeline.ts           # CLI entry point
│
├── assets/
│   ├── music/                    # Pre-generated background music tracks
│   │   ├── tense_buildup.mp3
│   │   ├── inspiring.mp3
│   │   ├── upbeat_cta.mp3
│   │   └── calm_trust.mp3
│   └── fonts/                    # Caption fonts
│
├── output/                       # Pipeline working directory
│   └── {video_id}/
│       ├── transcript.json       # Step 1 output
│       ├── scenes.json           # Step 2 output
│       ├── clips/                # Step 3 output (scene_1.mp4, scene_2.mp4...)
│       ├── voiceover.mp3         # Step 4 output
│       ├── captions.json         # Word-level timestamps
│       └── final.mp4             # Step 5 output (rendered video)
│
└── config/
    ├── voices.json               # ElevenLabs voice presets
    ├── video-providers.json      # AI video provider configs
    └── youtube-channel.json      # Channel settings, default tags
```

---

## Implementation Phases

### Phase 1: Core Pipeline (Day 1-3) -- START TODAY

**Goal**: Get a working end-to-end pipeline that produces a video from a YouTube link.

1. **Project setup**: Initialize Remotion project with TypeScript
2. **Transcript extraction**: Python script + Node.js wrapper
3. **GPT rephrasing**: OpenAI API integration with structured output
4. **Manual visual clips**: Use stock footage or manual AI generation initially
5. **ElevenLabs voiceover**: Basic TTS integration
6. **Remotion composition**: Basic scene layout with captions
7. **Manual upload**: Render locally, upload manually to verify quality

**Deliverable**: Run `npx ts-node scripts/run-pipeline.ts <youtube-url>` and get a rendered MP4.

### Phase 2: AI Visual Generation (Day 4-7)

**Goal**: Automate the visual generation step.

1. **fal.ai integration**: Kling 2.6 text-to-video for each scene
2. **Parallel generation**: Generate all scene clips simultaneously
3. **Fallback chain**: If Kling fails, try Replicate/Wan 2.1
4. **Quality check**: Basic resolution/duration validation
5. **Clip stitching**: Ensure clips match voiceover timing

**Deliverable**: Fully automated visual generation per scene.

### Phase 3: YouTube Upload + Polish (Day 8-10)

**Goal**: Automate upload and improve video quality.

1. **YouTube OAuth setup**: One-time browser auth flow
2. **Automated upload**: videos.insert with metadata
3. **TikTok-style captions**: Word-by-word highlight animation
4. **Scene transitions**: Crossfade, wipe, zoom effects
5. **Background music**: Pre-generated mood tracks
6. **Audio ducking**: Lower music during voiceover

**Deliverable**: Full pipeline from URL to published YouTube Short.

### Phase 4: Scale + Optimize (Day 11+)

**Goal**: Batch processing, cost optimization, quality iteration.

1. **Batch mode**: Process multiple URLs in sequence
2. **Cost optimization**: Cache music, reuse voice configs
3. **Quality scoring**: Auto-detect bad generations and retry
4. **Scheduling**: Upload at optimal times
5. **Analytics**: Track view counts to refine prompts
6. **A/B testing**: Try different hooks/styles

---

## Cost Estimate Per Video (60-second Short)

| Component | Provider | Calculation | Cost |
|-----------|----------|-------------|------|
| Transcript extraction | youtube-transcript-api | Free | $0.00 |
| Script rephrasing | GPT-4o | ~1,500 tokens in + ~2,000 tokens out | ~$0.02 |
| Visual generation (Kling via fal.ai) | fal.ai | 6 scenes x 10s x $0.07/sec | ~$4.20 |
| Visual generation (Wan via Replicate) | Replicate | 6 scenes x 10s x $0.04/sec (cheaper alternative) | ~$2.40 |
| Visual generation (Veo 3.1 Fast) | Google | 6 scenes x 8s x $0.15/sec | ~$7.20 |
| Voiceover | ElevenLabs | ~500 chars x $0.30/1000 chars (Creator) | ~$0.15 |
| Background music | Pre-generated library | One-time cost, reused | $0.00 |
| Video composition | Remotion (self-hosted) | Local compute | $0.00 |
| YouTube upload | YouTube Data API | Free | $0.00 |
| **TOTAL (Budget - Wan 2.1)** | | | **~$2.57** |
| **TOTAL (Mid - Kling 2.6)** | | | **~$4.37** |
| **TOTAL (Premium - Veo 3.1 Fast)** | | | **~$7.37** |

### Monthly Cost Projections

| Videos/Day | Budget (Wan) | Mid (Kling) | Premium (Veo) |
|------------|-------------|-------------|---------------|
| 1/day | ~$77/mo | ~$131/mo | ~$221/mo |
| 3/day | ~$231/mo | ~$393/mo | ~$663/mo |
| 5/day | ~$385/mo | ~$656/mo | ~$1,105/mo |

---

## API Keys Required

| Service | Key Type | Where to Get |
|---------|----------|-------------|
| OpenAI | API Key | platform.openai.com |
| ElevenLabs | API Key | elevenlabs.io/api |
| fal.ai | API Key | fal.ai/dashboard |
| Replicate | API Token | replicate.com/account |
| Google Cloud (YouTube) | OAuth 2.0 Client ID + Secret | console.cloud.google.com |
| Google AI (Veo) | API Key | ai.google.dev (optional) |

---

## Key Technical Decisions & Rationale

1. **fal.ai as primary video provider**: Best cost/quality ratio, pay-per-use, multiple models behind one API, no subscription commitment.

2. **youtube-transcript-api over yt-dlp**: Faster, no binary dependency, no API key needed. yt-dlp + Whisper as fallback only.

3. **Remotion over FFmpeg scripting**: React-based composition allows complex animations (captions, transitions, safe zones) that would be extremely difficult with raw FFmpeg commands. Remotion's SSR API enables full automation.

4. **TypeScript throughout**: Single language for the pipeline, Remotion compositions, and YouTube upload. Python only for transcript extraction (where the best library lives).

5. **Local rendering over cloud**: Remotion renders locally, avoiding Lambda/cloud costs. A MacBook Pro can render a 60s video in 2-5 minutes.

6. **Pre-generated music library over per-video generation**: MusicGen takes time and compute. Pre-generating 10-15 mood tracks and reusing them is more practical for daily output.

---

## YouTube Content Safety Notes

- YouTube does NOT ban AI content as of 2025, but bans "Inauthentic Content"
- Safe use: unique scripts (rephrased, not copied), custom voiceovers, original AI-generated scenes
- The rephrasing step is critical for originality
- Always disclose AI-generated content if YouTube requires it
- Avoid copying hooks word-for-word; rephrase the concept
