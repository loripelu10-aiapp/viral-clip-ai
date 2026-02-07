# Option 2: Enhanced Viral Shorts Workflow - Setup Guide

## Overview

This n8n workflow takes a YouTube URL of a viral video, extracts its transcript, rephrases the script using Claude, generates a voiceover with ElevenLabs, creates video with Veo 3, and auto-posts to YouTube as a Short via Blotato.

## Workflow Pipeline

```
Manual Trigger
  -> Set Video URL (paste your source YouTube URL)
  -> Extract Transcript (yt-dlp downloads subtitles)
  -> Parse Transcript (converts json3 subtitles to clean text)
  -> Rephrase Script (Claude rewrites for AI/tech niche)
  -> Parse Script JSON (validates Claude's output)
  -> Generate Voiceover (ElevenLabs Adam voice)
  -> Save Voiceover (writes MP3 to /tmp)
  -> Create Veo 3 (generates video WITHOUT audio)
  -> Wait 5min (video generation time)
  -> Get Veo 3 (fetches completed video)
  -> Upload media (sends to Blotato)
  -> Create post (publishes to YouTube as #Shorts)
```

## Prerequisites

### 1. yt-dlp (Required - Local Install)

yt-dlp must be installed on the machine running n8n.

```bash
# macOS
brew install yt-dlp

# Linux
pip install yt-dlp

# Verify
yt-dlp --version
```

### 2. Claude CLI (Required - Local Install)

The Claude CLI must be installed and authenticated.

```bash
# Install
npm install -g @anthropic-ai/claude-code

# Verify
claude --version
```

### 3. API Keys Needed

| Service | What You Need | Where to Get It |
|---------|--------------|-----------------|
| **Google AI (Veo 3)** | API Key | https://aistudio.google.com/apikey |
| **ElevenLabs** | API Key | https://elevenlabs.io/app/settings/api-keys |
| **Blotato** | API Key + YouTube connected | https://blotato.com/dashboard |

## n8n Credential Setup

### Google AI API Key (for Veo 3)

1. In n8n, go to **Credentials** > **Add Credential**
2. Search for **"Query Auth"** (HTTP Query Authentication)
3. Set:
   - **Name**: `Google AI API`
   - **Parameter Name**: `key`
   - **Value**: Your Google AI API key
4. Save

### ElevenLabs API Key

1. In n8n, go to **Credentials** > **Add Credential**
2. Search for **"Header Auth"** (HTTP Header Authentication)
3. Set:
   - **Name**: `ElevenLabs API`
   - **Parameter Name**: `xi-api-key`
   - **Value**: Your ElevenLabs API key
4. Save
5. Open the workflow JSON and replace `ELEVENLABS_CREDENTIAL_ID` with the actual credential ID from n8n

### Blotato API Key

1. In n8n, go to **Credentials** > **Add Credential**
2. Search for **"Header Auth"** (HTTP Header Authentication)
3. Set:
   - **Name**: `Blotato API`
   - **Parameter Name**: `Authorization`
   - **Value**: `Bearer YOUR_BLOTATO_API_KEY`
4. Save
5. Open the workflow JSON and replace `BLOTATO_CREDENTIAL_ID` with the actual credential ID from n8n

## Import & Configure

1. Open n8n at http://localhost:5678
2. Click **"..."** menu > **Import from File**
3. Select `option2-enhanced-viral-shorts.json`
4. Update credential references:
   - Click on **Generate Voiceover** node > assign your ElevenLabs credential
   - Click on **Create Veo 3** node > the Google AI key is passed via query param (uses httpQueryAuth)
   - Click on **Upload media** node > assign your Blotato credential
   - Click on **Create post** node > assign your Blotato credential

## How to Use

1. Find a viral YouTube Short you want to recreate
2. Copy its URL (e.g., `https://www.youtube.com/watch?v=abc123` or `https://youtube.com/shorts/abc123`)
3. Open the workflow in n8n
4. Click on the **"Set Video URL"** node
5. Replace the placeholder URL with your target video URL
6. Click **"Execute Workflow"** (or execute each node step by step to debug)
7. Wait approximately 6-8 minutes for the full pipeline
8. Your rephrased video will be auto-posted to YouTube as a Short

## Troubleshooting

### "yt-dlp: command not found"
yt-dlp is not installed or not in PATH. Install it and make sure n8n's process can access it.

### "No subtitles found" / Empty transcript
- The video may not have auto-generated subtitles
- Try a different video that has English captions
- Some region-restricted videos may not work

### Claude CLI returns error
- Make sure `claude` CLI is authenticated: run `claude` in terminal to verify
- Check that the transcript isn't too long (the prompt truncates at 3000 chars)

### ElevenLabs returns 401
- Your API key is invalid or expired
- Check you set the header name as `xi-api-key` (not `Authorization`)
- Verify you have credits remaining in your ElevenLabs account

### ElevenLabs returns 422
- The voiceover text may contain characters that need escaping
- Check the Parse Script JSON output for special characters in `fullVoiceover`

### Veo 3 returns error
- Ensure your Google AI API key has access to the Veo 3 model
- The model may have usage limits - check your quota
- Video generation can take 3-7 minutes; if Get Veo 3 shows "not ready", increase the wait time

### Blotato upload fails
- Verify your Blotato account has YouTube connected
- Check that the video URL from Veo 3 is accessible
- Ensure your Blotato API key is valid

### JSON parse errors in code nodes
- Both code nodes have fallback logic that generates a default script if Claude's output can't be parsed
- Check the `parseError` and `rawOutput` fields in the node output for debugging
- You can re-execute just the "Rephrase Script" node to get a new response

## Voice Options (ElevenLabs)

The workflow uses **Adam** (voice ID: `pNInz6obpgDQGcFmaJgB`) by default. To change the voice:

1. Go to https://elevenlabs.io/app/voice-library
2. Find a voice you like and copy its Voice ID
3. In the **Generate Voiceover** node, replace the voice ID in the URL

Popular alternatives:
- **Josh** (deep, narrative): `TxGEqnHWrfWFTfGW9XjX`
- **Rachel** (female, clear): `21m00Tcm4TlvDq8ikWAM`
- **Domi** (female, strong): `AZnzlk1XvdvUeBnXmlld`

## Estimated Costs Per Run

| Service | Estimated Cost |
|---------|---------------|
| yt-dlp | Free |
| Claude CLI | ~$0.01-0.05 (depends on transcript length) |
| ElevenLabs | ~$0.01-0.03 (30-60 sec voiceover) |
| Veo 3 | Free tier available, then per-video pricing |
| Blotato | Depends on plan |
| **Total** | **~$0.02-0.10 per video** |
