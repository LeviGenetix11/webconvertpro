// Keep work running after the HTTP response has been sent, on Vercel's Node runtime.
// Same mechanism as @vercel/functions' waitUntil (reads Vercel's request context from a global
// symbol), inlined so we don't ship that package's dependency tree (it pulled in a vulnerable `ws`).
// Outside Vercel (tests, local scripts) there is no context: the promise simply runs unattended.
// Work registered here is still bounded by the function's maxDuration (vercel.json), so anything
// important must be persisted or notified BEFORE it relies on this (see api/submit-lead.js).
export function waitUntil(promise) {
  const ctx = globalThis[Symbol.for("@vercel/request-context")];
  const fn = ctx && typeof ctx.get === "function" ? (ctx.get() || {}).waitUntil : undefined;
  if (typeof fn === "function") fn(promise);
}
