/**
 * The public address of this deployment, for links in emails and texts.
 *
 * It comes from the PUBLIC_APP_URL secret, or from the page that made the
 * request. There is no built-in address, so a copy of this project can never
 * send people to another copy's site.
 */
function clean(value: string | null | undefined): string | null {
  const trimmed = (value ?? "").trim().replace(/\/+$/, "");
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function resolveAppUrl(configured: string | null | undefined, requestOrigin: string | null | undefined): string | null {
  return clean(configured) ?? clean(requestOrigin);
}

/** A sender such as "Acme <invites@acme.com>" or "invites@acme.com", or null. */
export function cleanSender(value: string | null | undefined): string | null {
  const trimmed = (value ?? "").trim();
  if (!trimmed || trimmed.length > 200) return null;
  const address = trimmed.match(/<([^<>]+)>$/)?.[1] ?? trimmed;
  return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(address) ? trimmed : null;
}
