import { resolveSite } from "@/lib/site";

/**
 * Site settings. Edit these two values when you run your own copy.
 *
 * publicUrl: your own domain, such as "https://reviews.example.com". Leave it
 *   empty and every copied link uses the address the app is served from.
 * salesEmail: the inbox for plan questions. Leave it empty and the app hides
 *   the contact buttons.
 */
export const SITE_SETTINGS = {
  publicUrl: "",
  salesEmail: "",
};

// VITE_PUBLIC_APP_URL belongs to one backend only. A copy of this project gets
// a new backend, so it never inherits that address. See src/lib/site.ts.
const PINNED_BACKEND = "7hpe8hx3j1";

const site = resolveSite({
  configuredUrl: SITE_SETTINGS.publicUrl,
  configuredSalesEmail: SITE_SETTINGS.salesEmail,
  envUrl: import.meta.env.VITE_PUBLIC_APP_URL as string | undefined,
  envSalesEmail: import.meta.env.VITE_SALES_EMAIL as string | undefined,
  envBackendId: import.meta.env.VITE_SUPABASE_PROJECT_ID as string | undefined,
  pinnedBackend: PINNED_BACKEND,
  origin: typeof window !== "undefined" ? window.location.origin : "",
});

/** The address used in every copied or embedded link. */
export const PUBLIC_APP_URL = site.publicUrl;

/** The sales contact, or an empty string when none is set. */
export const SALES_EMAIL = site.salesEmail;
