import { flattenContent, readableStoredContent, readQuote, storedStructure } from "@/lib/content";
import { maskName, type TestimonialRow } from "@/lib/testimonial";
import type { Database } from "@/integrations/supabase/types";
import { MAX_EXCERPT, exactQuote, readDesign } from "./quote-design";

export type SavedContent = Database["public"]["Tables"]["generated_content"]["Row"];

/**
 * Recheck the source when viewing saved work. A saved graphic may predate
 * a change in name preference, permission or approval status.
 */
export function resolveDraft(row: SavedContent, byId: ReadonlyMap<string, TestimonialRow>) {
  const sources = row.testimonial_ids.map((id) => byId.get(id));
  const source = sources[0];
  if (!source || sources.some((item) => !item || item.status !== "approved" || !item.consent_given || item.user_id !== row.user_id)) {
    return null;
  }
  const metadata = (row.metadata ?? {}) as Record<string, unknown>;
  const structure = storedStructure(metadata);
  const unverified = Array.isArray(metadata.unverified) ? metadata.unverified.filter((n) => typeof n === "string") : [];

  if (row.type === "quote_graphic" || structure?.kind === "quote") {
    let data = structure?.data;
    // Earlier versions saved the graphic as JSON in the content column.
    if (!data && row.content) {
      try {
        data = JSON.parse(row.content);
      } catch {
        const oldQuote = /^"([\s\S]+)"(?:\n|$)/.exec(row.content);
        data = { quote: oldQuote?.[1] };
      }
    }
    const quote = exactQuote(source, readQuote(data).quote);
    if (!quote || quote.quote.length > MAX_EXCERPT) return null;
    return {
      text: flattenContent("quote", quote),
      graphic: { quote, design: readDesign(metadata.design) },
      structure: null,
      unverified,
    };
  }

  // Old free-form drafts cannot safely be re-attributed after a privacy change.
  if (sources.some((item) => item.display_preference === "anonymous" || item.display_preference === "first_initial")) {
    if (sources.length !== 1 || metadata.attribution !== maskName(source.author_name, source.display_preference)) return null;
  }
  return { text: readableStoredContent(row.type, row.content), graphic: null, structure, unverified };
}
