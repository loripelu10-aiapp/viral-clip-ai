#!/usr/bin/env npx ts-node

/**
 * One-time YouTube OAuth2 setup script.
 * Run this to get a refresh token for automated YouTube uploads.
 *
 * Prerequisites:
 *   1. Create a project at console.cloud.google.com
 *   2. Enable YouTube Data API v3
 *   3. Create OAuth 2.0 credentials (Desktop app type)
 *   4. Set YOUTUBE_CLIENT_ID and YOUTUBE_CLIENT_SECRET in .env
 *
 * Usage:
 *   npx ts-node scripts/setup-youtube-oauth.ts
 */

import { config as loadEnv } from "dotenv";
loadEnv();

import { google } from "googleapis";
import * as http from "http";
import * as url from "url";

const SCOPES = ["https://www.googleapis.com/auth/youtube.upload"];
const REDIRECT_PORT = 3000;
const REDIRECT_URI = `http://localhost:${REDIRECT_PORT}/oauth2callback`;

async function main(): Promise<void> {
  const clientId = process.env.YOUTUBE_CLIENT_ID;
  const clientSecret = process.env.YOUTUBE_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    console.error(
      "Missing YOUTUBE_CLIENT_ID or YOUTUBE_CLIENT_SECRET in .env"
    );
    console.error("1. Go to console.cloud.google.com");
    console.error("2. Create OAuth 2.0 credentials (Desktop app)");
    console.error("3. Add the client ID and secret to your .env file");
    process.exit(1);
  }

  const oauth2Client = new google.auth.OAuth2(
    clientId,
    clientSecret,
    REDIRECT_URI
  );

  const authUrl = oauth2Client.generateAuthUrl({
    access_type: "offline",
    scope: SCOPES,
    prompt: "consent",
  });

  console.log("\n=== YouTube OAuth2 Setup ===\n");
  console.log("1. Open this URL in your browser:\n");
  console.log(`   ${authUrl}\n`);
  console.log("2. Grant access to your YouTube channel");
  console.log("3. You will be redirected back here automatically\n");
  console.log("Waiting for authorization...\n");

  // Start a temporary local server to receive the OAuth callback
  const code = await new Promise<string>((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const parsedUrl = url.parse(req.url || "", true);

      if (parsedUrl.pathname === "/oauth2callback") {
        const authCode = parsedUrl.query.code as string;
        const error = parsedUrl.query.error as string;

        if (error) {
          res.writeHead(400, { "Content-Type": "text/html" });
          res.end(`<h1>Authorization failed</h1><p>${error}</p>`);
          reject(new Error(`OAuth error: ${error}`));
        } else {
          res.writeHead(200, { "Content-Type": "text/html" });
          res.end(
            "<h1>Authorization successful!</h1><p>You can close this tab and return to the terminal.</p>"
          );
          resolve(authCode);
        }

        server.close();
      }
    });

    server.listen(REDIRECT_PORT, () => {
      console.log(
        `Local server listening on http://localhost:${REDIRECT_PORT}`
      );
    });

    server.on("error", reject);
  });

  // Exchange code for tokens
  const { tokens } = await oauth2Client.getToken(code);

  console.log("\n=== Success! ===\n");
  console.log("Add this to your .env file:\n");
  console.log(`YOUTUBE_REFRESH_TOKEN=${tokens.refresh_token}\n`);

  if (tokens.access_token) {
    console.log("(Access token also received, but you only need the refresh token)");
  }
}

main().catch((err) => {
  console.error("Setup failed:", err);
  process.exit(1);
});
