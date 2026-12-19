import { answerEntries, maskName, sourceLabel, toCsv, type ImportRow, type TestimonialRow } from "./testimonial";

export const STATUS_TABS = [
  { key: "all", label: "All" },
  { key: "pending", label: "Needs review" },
  { key: "approved", label: "Approved" },
  { key: "featured", label: "Featured" },
  { key: "rejected", label: "Rejected" },
] as const;
export type LibraryTab = (typeof STATUS_TABS)[number]["key"];

export const SORT_LABELS = {
  newest: "Newest first",
  oldest: "Oldest first",
  rating: "Highest rated",
  sales: "Highest revenue",
} as const;
export type LibrarySort = keyof typeof SORT_LABELS;

export const EMPTY_FILTERS = { format: "", rating: "", source: "", form: "", tag: "", permission: "" };
export type LibraryFilters = typeof EMPTY_FILTERS;

const normalize = (value: string) => value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

export function filterTestimonials(all: TestimonialRow[], filters: LibraryFilters, search: string) {
  const words = normalize(search).split(/\s+/).filter(Boolean);
  return all.filter((t) => {
    if (filters.format && (t.type ?? "text") !== filters.format) return false;
    if (filters.rating && (t.rating ?? 0) !== Number(filters.rating)) return false;
    if (filters.source && (t.source ?? "form") !== filters.source) return false;
    if (filters.form && t.form_id !== filters.form) return false;
    if (filters.tag && !t.tags?.includes(filters.tag)) return false;
    if (filters.permission && !!t.consent_given !== (filters.permission === "yes")) return false;
    if (!words.length) return true;
    const haystack = normalize([
      t.author_name, t.author_company, t.author_title, t.author_email, t.content,
      sourceLabel(t.source), ...(t.tags ?? []), ...answerEntries(t.custom_fields).map(({ answer }) => answer),
    ].filter(Boolean).join(" "));
    return words.every((word) => haystack.includes(word));
  });
}

export function matchesTab(t: TestimonialRow, tab: LibraryTab): boolean {
  if (tab === "all") return true;
  return tab === "featured" ? !!t.is_featured : (t.status ?? "pending") === tab;
}

export function sortTestimonials(rows: TestimonialRow[], sort: LibrarySort) {
  return [...rows].sort((a, b) => {
    const newest = Date.parse(b.created_at) - Date.parse(a.created_at);
    if (sort === "oldest") return -newest;
    if (sort === "rating") return (b.rating ?? 0) - (a.rating ?? 0) || newest;
    if (sort === "sales") return Number(b.revenue_attributed ?? 0) - Number(a.revenue_attributed ?? 0) || newest;
    return newest;
  });
}

// Keep only selections still visible after a filter change or live update.
export function selectedInView(visible: TestimonialRow[], selected: Set<string>) {
  return visible.filter((row) => selected.has(row.id));
}

/** The same person may submit multiple stories. Skip only repeated pairs of name and words. */
export function uniqueImports(rows: ImportRow[], existing: Pick<TestimonialRow, "author_name" | "content">[]) {
  const key = (row: Pick<TestimonialRow, "author_name" | "content">) =>
    JSON.stringify([row.author_name, row.content ?? ""].map((s) => s.trim().replace(/\s+/g, " ").toLowerCase()));
  const seen = new Set(existing.map(key));
  return rows.filter((row) => {
    const value = key(row);
    if (seen.has(value)) return false;
    seen.add(value);
    return true;
  });
}

/** Do not silently turn a partial or malformed amount into a saved sale. */
export function parseSaleAmount(value: string): number | null {
  const clean = value.trim().replace(/^\$\s*/, "");
  if (!/^(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?|\.\d{1,2})$/.test(clean)) return null;
  const amount = Number(clean.replace(/,/g, ""));
  return amount > 0 && Number.isSafeInteger(Math.round(amount * 100)) ? amount : null;
}

function spreadsheetText(value?: string | null) {
  // Stop spreadsheet apps from interpreting client-provided text as formulas.
  const text = value ?? "";
  return /^\s*[=+@-]/.test(text) ? "'" + text : text;
}

export function exportTestimonials(rows: TestimonialRow[]) {
  return toCsv(rows.map((t) => ({
    date: t.created_at,
    name: spreadsheetText(t.author_name),
    title: spreadsheetText(t.author_title),
    company: spreadsheetText(t.author_company),
    email: spreadsheetText(t.author_email),
    testimonial: spreadsheetText(t.content),
    rating: t.rating ?? "",
    format: t.type ?? "text",
    status: t.status ?? "pending",
    featured: t.is_featured ? "yes" : "no",
    source: sourceLabel(t.source),
    permission: t.consent_given ? "yes" : "no",
    permission_date: t.consent_timestamp ?? "",
    permission_text: spreadsheetText(t.consent_text),
    public_name: t.consent_given ? spreadsheetText(maskName(t.author_name, t.display_preference)) : "",
    sales: Number(t.revenue_attributed ?? 0),
    video_url: spreadsheetText(t.video_url),
    audio_url: spreadsheetText(t.audio_url),
    tags: spreadsheetText((t.tags ?? []).join("; ")),
    answers: JSON.stringify(t.custom_fields ?? {}),
  })));
}
