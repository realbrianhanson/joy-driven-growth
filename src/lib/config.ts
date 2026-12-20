import { resolveSite } from "@/lib/site";
import { PINNED_BACKEND, SITE_SETTINGS } from "@/lib/site-settings";

// The values to edit live in src/lib/site-settings.ts.
export { SITE_SETTINGS };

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
