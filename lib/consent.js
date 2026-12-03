// Marketing-consent withdrawal, shared by api/brevo-webhook.js and scripts/withdraw-consent.mjs.
//
// Rule: a contact whose MARKETING_CONSENT is false must not be in any list that triggers a
// promotional workflow or campaign. Withdrawing = set MARKETING_CONSENT=false (+ timestamp) and
// unlink every opted-in list in ONE contact update. Removal from a workflow's trigger list fires
// that workflow's "removed from list" exit condition, so the contact leaves immediately.
//
// List ids mirror brevo-setup/list-ids.json.
export const OPTED_IN_LIST_IDS = [
  15, // Newsletter Subscribers
  22, // Marketing Opt-In Contacts
  23, // Free Website Preview Leads (Opted In)  -> workflow #1
  24, // VSL Campaign Leads (Opted In)          -> #3
  25, // Website Design Leads (Opted In)        -> #2
  26, // Website Audit Leads (Opted In)         -> #4
  27, // Past Customers (Opted In)              -> #7
  28, // Inactive Leads (Opted In)              -> #8
];

const TIMEOUT_MS = 6000;

async function fetchWithTimeout(url, options) {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try { return await fetch(url, { ...options, signal: controller.signal }); } finally { clearTimeout(t); }
}

// Reconcile one contact. `forceWithdraw` = the event itself is a withdrawal (unsubscribe/spam);
// otherwise only act if the contact's stored MARKETING_CONSENT is already explicitly false.
// Returns { action, removedListIds } — action is "withdrawn", "lists_removed", "noop" or an error.
export async function enforceConsent(email, apiKey, { forceWithdraw = false, reason: givenReason = "" } = {}) {
  let reason = givenReason;
  if (!email || !apiKey) return { action: "skipped_missing_input" };
  const headers = { "api-key": apiKey, accept: "application/json", "content-type": "application/json" };
  const url = `https://api.brevo.com/v3/contacts/${encodeURIComponent(String(email).trim().toLowerCase())}`;
  const getRes = await fetchWithTimeout(url, { headers });
  if (getRes.status === 404) return { action: "noop_no_contact" };
  if (!getRes.ok) return { action: "error_read_" + getRes.status };
  const contact = await getRes.json();
  const attrs = contact.attributes || {};
  // A blocklisted contact (what a real Brevo unsubscribe sets) is treated as withdrawn too, so the
  // rule holds whatever the unsubscribe event is named in the webhook payload.
  const blocklisted = contact.emailBlacklisted === true;
  const withdrawn = forceWithdraw || blocklisted || attrs.MARKETING_CONSENT === false;
  if (!withdrawn) return { action: "noop_consent_ok" };
  if (!reason && blocklisted && attrs.MARKETING_CONSENT !== false) reason = "blocklisted";

  const inOptedIn = (contact.listIds || []).filter((id) => OPTED_IN_LIST_IDS.includes(id));
  const needsAttr = attrs.MARKETING_CONSENT !== false;
  if (!needsAttr && inOptedIn.length === 0) return { action: "noop_already_clean" };

  const body = {};
  if (needsAttr) body.attributes = { MARKETING_CONSENT: false, CONSENT_WITHDRAWN_AT: new Date().toISOString(), ...(reason ? { CONSENT_WITHDRAWN_REASON: reason } : {}) };
  if (inOptedIn.length) body.unlinkListIds = inOptedIn;
  const putRes = await fetchWithTimeout(url, { method: "PUT", headers, body: JSON.stringify(body) });
  if (!putRes.ok) return { action: "error_write_" + putRes.status };
  return { action: needsAttr ? "withdrawn" : "lists_removed", removedListIds: inOptedIn };
}
