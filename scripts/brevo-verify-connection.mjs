// One-off connectivity check: confirms BREVO_API_KEY works without ever printing it.
import { readFileSync } from "node:fs";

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

const key = process.env.BREVO_API_KEY;
if (!key) {
  console.log("BREVO_API_KEY not found in environment.");
  process.exit(1);
}

const res = await fetch("https://api.brevo.com/v3/account", {
  headers: { "api-key": key, accept: "application/json" },
});

if (!res.ok) {
  const errBody = await res.text().catch(() => "");
  console.log(`Brevo API rejected the key: HTTP ${res.status}`);
  console.log("Response body:", errBody);
  process.exit(1);
}

const data = await res.json();
console.log("Brevo connection OK.");
console.log("Company:", data.companyName || "(not set)");
console.log("Email:", data.email ? data.email.replace(/^(.{2}).*(@.*)$/, "$1***$2") : "(not set)");
console.log("Plan(s):", (data.plan || []).map((p) => `${p.type} (${p.creditsType || "n/a"}: ${p.credits ?? "n/a"})`).join(", ") || "(none)");
