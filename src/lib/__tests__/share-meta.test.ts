import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildSiteUrl, renderShareTags, SITE_URL_TOKEN } from "../share-meta";
import { ensureRuntimeShareTags } from "../share-meta-browser";
import { fingerprint } from "../site";

const template = readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
const head = (html: string) => new DOMParser().parseFromString(html, "text/html").head;
const jsonLd = (html: string) => JSON.parse(head(html).querySelector('script[type="application/ld+json"]')!.textContent!);

const OWNER_BACKEND = "owner-backend";
const owner = { envUrl: "https://owner.example", envBackendId: OWNER_BACKEND, pinnedBackend: fingerprint(OWNER_BACKEND) };

describe("share tags", () => {
  it("index.html names no domain of its own", () => {
    const links = template.match(/https?:\/\/[^\s"'<]+/g) ?? [];
    expect(links.filter((link) => link !== "https://schema.org")).toEqual([]);
    expect(template).toContain(SITE_URL_TOKEN);
  });

  it("the original deployment keeps its own domain in every share tag", () => {
    const url = buildSiteUrl(owner);
    expect(url).toBe("https://owner.example");
    const html = renderShareTags(template, url);
    const h = head(html);
    expect(h.querySelector('link[rel="canonical"]')!.getAttribute("href")).toBe("https://owner.example/");
    expect(h.querySelector('meta[property="og:url"]')!.getAttribute("content")).toBe("https://owner.example/");
    expect(h.querySelector('meta[property="og:image"]')!.getAttribute("content")).toBe("https://owner.example/og-image.png");
    expect(h.querySelector('meta[name="twitter:image"]')!.getAttribute("content")).toBe("https://owner.example/og-image.png");
    expect(jsonLd(html).url).toBe("https://owner.example/");
    expect(html).not.toContain(SITE_URL_TOKEN);
  });

  it("a buyer's configured domain wins over an inherited build setting", () => {
    const url = buildSiteUrl({ ...owner, envBackendId: "buyer-backend", configuredUrl: "https://reviews.buyer.example/" });
    const html = renderShareTags(template, url);
    expect(head(html).querySelector('link[rel="canonical"]')!.getAttribute("href")).toBe("https://reviews.buyer.example/");
    expect(html).not.toContain("owner.example");
  });

  it("a clean copy inherits no address and ships without address tags", () => {
    const url = buildSiteUrl({ ...owner, envBackendId: "fresh-copy-backend" });
    expect(url).toBe("");
    const html = renderShareTags(template, url);
    const h = head(html);
    for (const selector of ['link[rel="canonical"]', 'meta[property="og:url"]', 'meta[property="og:image"]', 'meta[property^="og:image:"]', 'meta[name="twitter:image"]']) {
      expect(h.querySelector(selector)).toBeNull();
    }
    expect(html).not.toContain(SITE_URL_TOKEN);
    expect(html).not.toContain("owner.example");
    expect(jsonLd(html).url).toBeUndefined();
    expect(jsonLd(html).name).toBe("Happy Client");
    expect(h.querySelector("title")!.textContent).toContain("Happy Client");
    expect(h.querySelector('meta[property="og:title"]')).not.toBeNull();
  });

  it("ignores a configured value that is not a web address, and never lets markup through", () => {
    expect(buildSiteUrl({ configuredUrl: "javascript:alert(1)" })).toBe("");
    expect(buildSiteUrl({ configuredUrl: "reviews.buyer.example" })).toBe("");
    const url = buildSiteUrl({ configuredUrl: 'https://reviews.buyer.example/"><script>alert(1)</script>?x=1#y' });
    const h = head(renderShareTags(template, url));
    expect(h.querySelectorAll("script").length).toBe(1);
    expect(h.querySelector('link[rel="canonical"]')!.getAttribute("href")).toMatch(/^https:\/\/reviews\.buyer\.example\//);
  });

  it("in the browser, a clean copy points at the address it is served from", () => {
    const doc = new DOMParser().parseFromString(renderShareTags(template, ""), "text/html");
    ensureRuntimeShareTags(doc, "https://fresh-copy.example", "/wall/demo");
    expect(doc.head.querySelector('link[rel="canonical"]')!.getAttribute("href")).toBe("https://fresh-copy.example/wall/demo");
    expect(doc.head.querySelector('meta[property="og:url"]')!.getAttribute("content")).toBe("https://fresh-copy.example/wall/demo");
  });

  it("in the browser, configured tags are left alone", () => {
    const doc = new DOMParser().parseFromString(renderShareTags(template, "https://owner.example"), "text/html");
    ensureRuntimeShareTags(doc, "https://somewhere-else.example", "/");
    expect(doc.head.querySelectorAll('link[rel="canonical"]').length).toBe(1);
    expect(doc.head.querySelector('link[rel="canonical"]')!.getAttribute("href")).toBe("https://owner.example/");
    expect(doc.head.querySelector('meta[property="og:url"]')!.getAttribute("content")).toBe("https://owner.example/");
  });
});
