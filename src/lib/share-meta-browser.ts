// Browser half of the share tags. The build half is src/lib/share-meta.ts.

/** For a copy with no configured address: point the page at the address it is served from. */
export function ensureRuntimeShareTags(doc: Document, origin: string, pathname: string): void {
  if (!/^https?:\/\/[^\s/]+$/i.test(origin)) return;
  const url = origin + (pathname.startsWith("/") ? pathname : "/");
  if (!doc.head.querySelector('link[rel="canonical"]')) {
    const link = doc.createElement("link");
    link.rel = "canonical";
    link.href = url;
    doc.head.appendChild(link);
  }
  if (!doc.head.querySelector('meta[property="og:url"]')) {
    const meta = doc.createElement("meta");
    meta.setAttribute("property", "og:url");
    meta.content = url;
    doc.head.appendChild(meta);
  }
}
