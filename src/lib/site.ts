/**
 * Works out the public address and the contact email for this copy of the app.
 *
 * A copy of this project must never point at another copy's site. The build
 * setting VITE_PUBLIC_APP_URL is therefore used only by the backend it was
 * written for. Any other backend ignores it and uses the address the app is
 * served from.
 */

/** A short one-way fingerprint. It identifies a backend without naming it. */
export function fingerprint(value: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

export interface SiteInput {
  /** Set by hand in src/lib/site-settings.ts. Wins over everything else. */
  configuredUrl?: string;
  configuredSalesEmail?: string;
  /** Build settings. */
  envUrl?: string;
  envSalesEmail?: string;
  envBackendId?: string;
  /** Fingerprint of the one backend that envUrl was written for. */
  pinnedBackend?: string;
  /** The address the app is served from. */
  origin: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function cleanUrl(value: string | undefined): string {
  const trimmed = (value ?? "").trim().replace(/\/+$/, "");
  return /^https?:\/\/[^\s/]+/i.test(trimmed) ? trimmed : "";
}

function cleanEmail(value: string | undefined): string {
  const trimmed = (value ?? "").trim();
  return EMAIL.test(trimmed) ? trimmed : "";
}

export function resolveSite(input: SiteInput): { publicUrl: string; salesEmail: string } {
  const configuredUrl = cleanUrl(input.configuredUrl);
  const envUrl = cleanUrl(input.envUrl);
  const envIsOurs =
    !!envUrl && !!input.envBackendId && !!input.pinnedBackend && fingerprint(input.envBackendId) === input.pinnedBackend;

  const publicUrl = configuredUrl || (envIsOurs ? envUrl : "") || cleanUrl(input.origin);

  let salesEmail = cleanEmail(input.configuredSalesEmail) || cleanEmail(input.envSalesEmail);
  if (!salesEmail && !configuredUrl && envIsOurs) {
    // The original deployment keeps its sales inbox on its own domain. No other copy inherits it.
    salesEmail = `sales@${new URL(envUrl).hostname.replace(/^www\./, "")}`;
  }

  return { publicUrl, salesEmail };
}
