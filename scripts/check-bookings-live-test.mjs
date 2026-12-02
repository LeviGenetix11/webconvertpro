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

const { default: handler } = await import("../api/check-bookings.js");

function fakeRes() {
  const state = {};
  return { res: { setHeader() {}, status(c) { state.status = c; return { json: (o) => (state.json = o) }; } }, state };
}

const { res, state } = fakeRes();
await handler({ headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } }, res);
console.log("status:", state.status);
console.log("body:", JSON.stringify(state.json, null, 2));
