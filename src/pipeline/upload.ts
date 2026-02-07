import { google } from "googleapis";
import * as fs from "fs";
import { logInfo, logSuccess, logWarn } from "../utils/logger";

/**
 * Create an authenticated YouTube API client using OAuth2 with refresh token.
 */
function getYouTubeClient() {
  const oauth2Client = new google.auth.OAuth2(
    process.env.YOUTUBE_CLIENT_ID,
    process.env.YOUTUBE_CLIENT_SECRET
  );

  oauth2Client.setCredentials({
    refresh_token: process.env.YOUTUBE_REFRESH_TOKEN,
  });

  return google.youtube({ version: "v3", auth: oauth2Client });
}

interface UploadMetadata {
  title: string;
  description: string;
  tags: string[];
  privacyStatus?: "public" | "private" | "unlisted";
}

/**
 * Upload a video to YouTube as a Short.
 * Returns the published video URL.
 */
export async function uploadToYouTube(
  videoPath: string,
  metadata: UploadMetadata
): Promise<string> {
  logInfo("Uploading video to YouTube...");

  if (!process.env.YOUTUBE_CLIENT_ID || !process.env.YOUTUBE_CLIENT_SECRET || !process.env.YOUTUBE_REFRESH_TOKEN) {
    logWarn("YouTube credentials not configured. Skipping upload.");
    throw new Error("YouTube credentials not configured. Set YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET, and YOUTUBE_REFRESH_TOKEN in .env");
  }

  if (!fs.existsSync(videoPath)) {
    throw new Error(`Video file not found: ${videoPath}`);
  }

  const youtube = getYouTubeClient();
  const privacyStatus = metadata.privacyStatus || "private";

  // Ensure #Shorts is in the description for YouTube Shorts classification
  const description = metadata.description.includes("#Shorts")
    ? metadata.description
    : `${metadata.description}\n\n#Shorts`;

  const response = await youtube.videos.insert({
    part: ["snippet", "status"],
    requestBody: {
      snippet: {
        title: metadata.title,
        description,
        tags: metadata.tags,
        categoryId: "28", // Science & Technology
      },
      status: {
        privacyStatus,
        selfDeclaredMadeForKids: false,
      },
    },
    media: {
      body: fs.createReadStream(videoPath),
    },
  });

  const uploadedVideoId = response.data.id;
  if (!uploadedVideoId) {
    throw new Error("YouTube upload succeeded but no video ID returned");
  }

  const videoUrl = `https://youtube.com/shorts/${uploadedVideoId}`;
  logSuccess(`Video uploaded: ${videoUrl} (status: ${privacyStatus})`);

  return videoUrl;
}
