// One-time OAuth authorization-code flow for Google Calendar API access.
// Starts a tiny local HTTP server on the redirect URI registered in Google Cloud Console
// (http://localhost:53682/oauth2callback), prints the consent URL to open in a real browser,
// captures the authorization code when Google redirects back, exchanges it for tokens, and saves
// the refresh token to .env.vercel locally (gitignored) — never printed to the console.
import { readFileSync, appendFileSync } from "node:fs";
import http from "node:http";

function loadEnvFile(path) {
  try {
    for (const line of readFileSync(path, "utf8").split("\n")) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^"|"$/g, "");
    }
  } catch (e) {}
}
loadEnvFile(".env.vercel");
loadEnvFile(".env");

const CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const REDIRECT_URI = "http://localhost:53682/oauth2callback";
const SCOPE = "https://www.googleapis.com/auth/calendar";

if (!CLIENT_ID || !CLIENT_SECRET) {
  console.error("Missing GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET in environment.");
  process.exit(1);
}

const authUrl = "https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({
  client_id: CLIENT_ID,
  redirect_uri: REDIRECT_URI,
  response_type: "code",
  scope: SCOPE,
  access_type: "offline",
  prompt: "consent",
});

console.log("\nOpen this URL in your own browser and approve access:\n");
console.log(authUrl);
console.log("\nWaiting for the redirect back to localhost...\n");

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost:53682");
  if (url.pathname !== "/oauth2callback") { res.writeHead(404); res.end(); return; }

  const code = url.searchParams.get("code");
  const error = url.searchParams.get("error");
  if (error) {
    res.writeHead(400, { "Content-Type": "text/html" });
    res.end(`<h1>Authorization failed</h1><p>${error}</p>`);
    console.error("Authorization failed:", error);
    server.close();
    process.exit(1);
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
        redirect_uri: REDIRECT_URI,
        grant_type: "authorization_code",
      }),
    });
    const tokens = await tokenRes.json();
    if (!tokenRes.ok) throw new Error(JSON.stringify(tokens));
    if (!tokens.refresh_token) {
      throw new Error("No refresh_token returned — Google only issues one on first consent. Revoke prior access at https://myaccount.google.com/permissions and try again.");
    }

    // Save locally (gitignored), never printed to this console.
    appendFileSync(".env.vercel", `\nGOOGLE_REFRESH_TOKEN=${tokens.refresh_token}\n`);

    res.writeHead(200, { "Content-Type": "text/html" });
    res.end("<h1>Success</h1><p>You can close this tab and return to the terminal.</p>");
    console.log("Success — refresh token saved to .env.vercel (not printed here).");
    console.log("Access token scope granted:", tokens.scope);
    server.close();
    process.exit(0);
  } catch (err) {
    res.writeHead(500, { "Content-Type": "text/html" });
    res.end("<h1>Token exchange failed</h1><p>Check the terminal.</p>");
    console.error("Token exchange failed:", err.message);
    server.close();
    process.exit(1);
  }
});

server.listen(53682);
