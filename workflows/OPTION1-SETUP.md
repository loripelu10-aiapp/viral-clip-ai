# Option 1: Simple Viral AI Shorts Workflow - Setup Guide

## Overview

This n8n workflow automatically generates and publishes viral AI-themed YouTube Shorts daily. It uses Claude to brainstorm ideas and write scripts, Google Veo 3 to generate video, and Blotato to publish to YouTube.

**Pipeline:** Schedule Trigger -> Think (Claude brainstorm) -> Script Agent (Claude script) -> Parse JSON -> Veo 3 Generate -> Wait -> Veo 3 Fetch -> Upload to Blotato -> Publish to YouTube

---

## Required API Keys

### 1. Google AI / Gemini API Key (for Veo 3)
- Go to [Google AI Studio](https://aistudio.google.com/)
- Create or select a project
- Generate an API key
- Ensure the Generative Language API is enabled
- Veo 3 access may require joining a waitlist or having billing enabled

### 2. Blotato API Key
- Sign up at [Blotato](https://blotato.com)
- Connect your YouTube channel in the Blotato dashboard
- Go to Settings -> API and generate an API key
- The key should be used as a Bearer token in the `Authorization` header

### 3. Claude CLI
- Claude CLI (`claude`) must be installed and authenticated on the machine running n8n
- Install: `npm install -g @anthropic-ai/claude-code`
- Authenticate: run `claude` and follow the login prompts
- The n8n instance must run under a user account that has Claude CLI access

---

## How to Import the Workflow into n8n

1. Open your n8n instance (typically `http://localhost:5678`)
2. Click the **hamburger menu** (top-left) -> **Import from File**
3. Select `option1-simple-viral-shorts.json`
4. The workflow will appear with all 9 nodes connected

---

## Setting Up Credentials in n8n

### Google AI API Key (for Veo 3 nodes)
1. In n8n, go to **Settings -> Credentials**
2. Click **Add Credential** -> search for **"Query Auth"** or **"HTTP Query Authentication"**
3. Set:
   - **Name:** `Google AI API Key` (or any name you prefer)
   - **Parameter Name:** `key`
   - **Value:** your Google AI API key
4. Save the credential
5. In the workflow, open both **Create Veo 3** and **Get Veo 3** nodes
6. The URL already uses `{{ $credentials.httpQueryAuth.value }}` -- make sure the credential is selected

### Blotato API Key
1. In n8n, go to **Settings -> Credentials**
2. Click **Add Credential** -> search for **"Header Auth"** or **"HTTP Header Authentication"**
3. Set:
   - **Name:** `Blotato API`
   - **Header Name:** `Authorization`
   - **Header Value:** `Bearer YOUR_BLOTATO_API_KEY`
4. Save the credential
5. In the workflow, open both **Upload media** and **Create post** nodes
6. Update the credential reference to match the ID n8n assigned (replace `BLOTATO_CREDENTIAL_ID`)

---

## How to Customize

### Change the Schedule
- Open the **Schedule Trigger** node
- Default: runs daily at 10:00 AM
- Change `triggerAtHour` to any hour (0-23)
- You can also change to different intervals (every X hours, specific days, etc.)

### Change the Content Niche
The **Think** node contains the brainstorming prompt. You can customize:
- **Hook templates:** Edit the list of proven viral hooks
- **Topics:** Change the AI topic areas (e.g., focus only on "AI tools" or "AI predictions")
- **Tone:** Adjust from dramatic/scary to educational/inspiring
- **Duration:** Change the 15-30s target

### Change the Script Style
The **Script Agent** node controls how scripts are written:
- **Scene structure:** Modify the 5-scene template (Hook, Setup, Payoff, Mind-Blow, CTA)
- **Visual style:** Change from "cinematic futuristic" to any other aesthetic
- **Music moods:** Adjust the available mood options

### Change Publishing Platform
The **Create post** node currently publishes to YouTube only:
- Change `"platforms": ["youtube"]` to include `"instagram"`, `"tiktok"`, etc.
- Adjust the caption format for each platform
- Remove `youtube_options` if not publishing to YouTube

### Adjust Veo 3 Settings
In the **Create Veo 3** node:
- `aspectRatio`: `"9:16"` for Shorts (vertical), `"16:9"` for landscape
- `durationSeconds`: Video length (max depends on your Veo 3 tier)
- `generateAudio`: `true` to include AI-generated audio, `false` for silent

---

## Workflow Node Breakdown

| # | Node | Type | Purpose |
|---|------|------|---------|
| 1 | Schedule Trigger | scheduleTrigger | Fires daily at 10 AM |
| 2 | Think | executeCommand (claude) | Brainstorms a viral AI video idea |
| 3 | Script Agent | executeCommand (claude) | Writes full structured JSON script |
| 4 | Parse Script JSON | code | Parses Claude output with fallback |
| 5 | Create Veo 3 | httpRequest | Sends video generation request to Google |
| 6 | Wait 3min | wait | Waits for Veo 3 to finish generating |
| 7 | Get Veo 3 | httpRequest | Fetches the completed video |
| 8 | Upload media | httpRequest | Uploads video to Blotato CDN |
| 9 | Create post | httpRequest | Publishes to YouTube as a Short |

---

## Troubleshooting

### "claude command not found"
- Ensure Claude CLI is installed globally: `npm install -g @anthropic-ai/claude-code`
- Ensure the n8n process runs under a user that has Claude authenticated
- Try running `which claude` to verify the path

### Veo 3 returns an error
- Check your Google AI API key is valid and has Veo 3 access
- Ensure billing is enabled on your Google Cloud project
- The `predictLongRunning` endpoint returns an operation name -- the Get node fetches the result

### Parse Script JSON fails
- The node has built-in fallbacks for markdown code fences and regex JSON extraction
- Check the "rawOutput" field in the fallback for debugging
- If Claude consistently returns bad JSON, adjust the Script Agent prompt

### Blotato upload fails
- Verify your API key and that your YouTube channel is connected
- Check that the video URL from Veo 3 is publicly accessible
- Blotato may have rate limits -- check their documentation

### Video not appearing as a Short
- YouTube Shorts must be vertical (9:16) and under 60 seconds
- The workflow sets `"shorts": true` in youtube_options
- Ensure the title or description includes #Shorts

---

## Cost Estimates (per video)

| Service | Estimated Cost |
|---------|---------------|
| Claude CLI (2 calls) | ~$0.02-0.05 |
| Veo 3 generation | ~$0.05-0.50 (varies by tier) |
| Blotato | Free tier or ~$10-30/month |
| **Total per video** | **~$0.10-0.60** |
| **Monthly (30 videos)** | **~$3-18 + Blotato sub** |

---

## Next Steps

1. Import the workflow into n8n
2. Set up all 3 credentials (Google AI, Blotato, Claude CLI)
3. Test manually by clicking "Execute Workflow" once
4. Review the generated video before enabling the daily schedule
5. Fine-tune prompts based on what performs best
6. Consider upgrading to Option 2 (with ElevenLabs voiceover + captions) for higher quality
