/**
 * Share tags (canonical link, og:url, og:image) for this copy of the app.
 *
 * index.html carries the placeholder {{SITE_URL}} instead of a domain. The
 * build fills it with the address this copy is configured for. A copy with no
 * configured address ships without those tags, so it never points at another
 * copy's site. The browser then adds a canonical link from the address the
 * page is served from.
 */
import { resolveSite, type SiteInput } from "./site";

export const SITE_URL_TOKEN = "{{SITE_URL}}";

/** The configured address known at build time, or "" for a clean copy. */
export function buildSiteUrl(input: Omit<SiteInput, "origin">): string {
  const url = resolveSite({ ...input, origin: "" }).publicUrl;
  if (!url) return "";
  try {
    const parsed = new URL(url);
    // Scheme, host and path only. A query, a fragment or stray markup never reaches the page.
    return (parsed.origin + parsed.pathname).replace(/\/+$/, "");
  } catch {
    return "";
  }
}

const escapeAttribute = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Fills the placeholder, or drops every line that needs an address when there is none. */
export function renderShareTags(html: string, siteUrl: string): string {
  if (siteUrl) return html.split(SITE_URL_TOKEN).join(escapeAttribute(siteUrl));
  return html
    .split("\n")
    .filter((line) => !line.includes(SITE_URL_TOKEN) && !/property="og:image:/.test(line))
    .join("\n");
}
