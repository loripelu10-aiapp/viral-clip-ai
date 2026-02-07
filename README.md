# Viral Clip AI

Automated pipeline for creating and publishing AI-generated YouTube Shorts at scale. From viral video analysis to auto-posting — fully automated content creation.

## Overview

Three automation systems, from simple to advanced:

| Option | Type | Automation Level | Cost/Video |
|--------|------|-----------------|------------|
| **Option 1** | n8n Workflow | Fully automatic (daily schedule) | ~$0.10-0.60 |
| **Option 2** | n8n Workflow | Semi-auto (paste a URL to recreate) | ~$2-4 |
| **Option 3** | TypeScript/Remotion Pipeline | Full control (CLI-based) | ~$2.50-7.50 |

## How It Works

```
Source Video URL
    |
    v
[Extract Transcript] --> yt-dlp / youtube-transcript-api
    |
    v
[Rephrase Script] ----> GPT-4o (structured output, viral hook preservation)
    |
    v
[Generate Visuals] ----> Google Veo 3 / Kling 2.6 / Wan 2.1 (via fal.ai)
    |
    v
[Generate Voiceover] --> ElevenLabs TTS (word-level timestamps)
    |
    v
[Compose Video] -------> Remotion (TikTok-style captions, transitions, safe zones)
    |
    v
[Upload to YouTube] ---> YouTube Data API v3 / Blotato
```

## Option 1: Simple n8n Workflow

Zero-input daily automation. Claude AI brainstorms trending AI topics, writes scripts, generates video with Veo 3, and auto-posts to YouTube.

**Stack:** n8n + Claude API + Google Veo 3 + Blotato

```
Import: workflows/option1-simple-viral-shorts.json
Setup:  workflows/OPTION1-SETUP.md
```

## Option 2: Enhanced n8n Workflow

Paste a viral video URL you want to recreate. The system extracts the transcript, rephrases it, generates a unique voiceover and AI visuals, then posts automatically.

**Stack:** n8n + yt-dlp + Claude API + ElevenLabs + Google Veo 3 + Blotato

```
Import: workflows/option2-enhanced-viral-shorts.json
Setup:  workflows/OPTION2-SETUP.md
```

## Option 3: Full Code Pipeline

Maximum control with a TypeScript CLI. Remotion-based video composition with TikTok-style animated captions, scene transitions, audio ducking, and multi-provider video generation.

**Stack:** TypeScript + Remotion + OpenAI + ElevenLabs + fal.ai + YouTube Data API

### Setup

```bash
npm install
cp .env.example .env
# Fill in your API keys in .env
```

### Usage

```bash
# Full pipeline: extract, rephrase, generate, compose, upload
npx ts-node scripts/run-pipeline.ts https://youtube.com/shorts/VIDEO_ID

# Skip YouTube upload (local render only)
npx ts-node scripts/run-pipeline.ts https://youtube.com/shorts/VIDEO_ID --skip-upload

# Choose video provider
npx ts-node scripts/run-pipeline.ts https://youtube.com/shorts/VIDEO_ID --provider wan
npx ts-node scripts/run-pipeline.ts https://youtube.com/shorts/VIDEO_ID --provider veo

# One-time YouTube OAuth setup
npx ts-node scripts/setup-youtube-oauth.ts
```

### Video Providers

| Provider | Model | Cost/sec | Quality | Speed |
|----------|-------|----------|---------|-------|
| **Kling 2.6** (default) | via fal.ai | $0.07/sec | 9/10 | ~2min |
| **Wan 2.1** (budget) | via fal.ai | $0.04/sec | 8/10 | ~1min |
| **Veo 3.1** (premium) | Google API | $0.15/sec | 9.5/10 | ~3min |

## Project Structure

```
viral-clip-ai/
├── workflows/                    # n8n workflow files (Options 1 & 2)
│   ├── option1-simple-viral-shorts.json
│   ├── option2-enhanced-viral-shorts.json
│   ├── OPTION1-SETUP.md
│   └── OPTION2-SETUP.md
│
├── src/
│   ├── pipeline/                 # Core pipeline modules
│   │   ├── orchestrator.ts       # Main pipeline runner
│   │   ├── extract.ts            # Transcript extraction (yt-dlp + fallbacks)
│   │   ├── rephrase.ts           # GPT-4o script rephrasing
│   │   ├── generate-visuals.ts   # AI video generation (multi-provider)
│   │   ├── generate-voiceover.ts # ElevenLabs TTS
│   │   ├── compose.ts            # Remotion video composition
│   │   └── upload.ts             # YouTube auto-upload
│   │
│   ├── compositions/             # Remotion video components
│   │   ├── ViralShort.tsx        # Main 9:16 composition
│   │   ├── Scene.tsx             # Individual scene renderer
│   │   └── Captions.tsx          # TikTok-style animated captions
│   │
│   ├── types/pipeline.ts         # TypeScript interfaces
│   ├── utils/logger.ts           # Pipeline logging
│   └── index.ts                  # Remotion entry point
│
├── scripts/
│   ├── run-pipeline.ts           # CLI entry point
│   └── setup-youtube-oauth.ts    # YouTube OAuth setup
│
├── config/
│   ├── voices.json               # ElevenLabs voice presets
│   ├── video-providers.json      # Provider configurations
│   └── youtube-channel.json      # Channel defaults
│
├── ARCHITECTURE.md               # Full system architecture
├── package.json
├── tsconfig.json
├── remotion.config.ts
└── .env.example
```

## Architecture

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the full technical specification including:
- Detailed pipeline flow for each step
- API specifications and data formats
- Cost projections and scaling estimates
- Implementation phases

## Key Features

- **Multi-provider video generation** — Kling, Wan, Veo with automatic fallback chain
- **TikTok-style captions** — Word-by-word highlight animation with safe zone awareness
- **Viral hook preservation** — AI rephrasing maintains the proven viral structure while creating original content
- **Parallel processing** — Visual generation and voiceover run simultaneously
- **YouTube Shorts optimization** — Auto-adds #Shorts, vertical 9:16, SEO metadata
- **Three automation levels** — From fully automatic daily posting to full manual control

## API Keys Required

| Service | Purpose | Get Key |
|---------|---------|---------|
| OpenAI | Script rephrasing (GPT-4o) | [platform.openai.com](https://platform.openai.com) |
| ElevenLabs | Voiceover generation | [elevenlabs.io](https://elevenlabs.io) |
| fal.ai | Video generation (Kling/Wan) | [fal.ai](https://fal.ai) |
| Google AI | Veo 3 video generation | [aistudio.google.com](https://aistudio.google.com) |
| Blotato | Social media auto-posting | [blotato.com](https://blotato.com) |
| YouTube | Direct upload via API | [console.cloud.google.com](https://console.cloud.google.com) |

## License

MIT
