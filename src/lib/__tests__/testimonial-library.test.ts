import { describe, expect, it } from "vitest";
import { parseCsv, parseTestimonialCsv, type TestimonialRow } from "../testimonial";
import {
  EMPTY_FILTERS, exportTestimonials, filterTestimonials, matchesTab, parseSaleAmount,
  selectedInView, sortTestimonials, uniqueImports,
} from "../testimonial-library";

const rows = [
  { id: "1", author_name: "Ana Díaz", author_email: "ana@example.test", status: "approved", rating: 4, source: "form", custom_fields: { "What changed?": "Saved time" }, form_id: "consulting", content: "Great work", tags: ["onboarding"], consent_given: true, display_preference: "anonymous", created_at: "2026-01-10" },
  { id: "2", author_name: "Bo", status: "pending", rating: null, type: "audio", source: "import", is_featured: true, consent_given: false, created_at: "2026-02-10" },
] as TestimonialRow[];

describe("Testimonial library", () => {
  it("finds words across name, email, tags and custom answers without requiring accents", () => {
    expect(filterTestimonials(rows, EMPTY_FILTERS, "DIAZ  @example  SAVED onboarding")).toEqual([rows[0]]);
    expect(filterTestimonials(rows, EMPTY_FILTERS, "Diaz NoMatch")).toHaveLength(0);
  });

  it("combines filters, including unrated recordings and missing permission", () => {
    expect(filterTestimonials(rows, { ...EMPTY_FILTERS, permission: "no", format: "audio", rating: "0" }, "")).toEqual([rows[1]]);
    expect(filterTestimonials(rows, { ...EMPTY_FILTERS, tag: "onboarding", source: "form", form: "consulting", rating: "4" }, "")).toEqual([rows[0]]);
    expect(filterTestimonials(rows, { ...EMPTY_FILTERS, tag: "onboarding", source: "import" }, "")).toHaveLength(0);
  });

  it("does not apply bulk actions to rows excluded by the current view", () => {
    const pending = rows.filter((row) => matchesTab(row, "pending"));
    expect(selectedInView(pending, new Set(["1", "2", "3"]))).toEqual([rows[1]]);
    expect(matchesTab(rows[1], "featured")).toBe(true);
    expect(matchesTab(rows[1], "approved")).toBe(false);
  });

  it("sorts without mutating the query cache", () => {
    expect(sortTestimonials(rows, "newest")).toEqual([rows[1], rows[0]]);
    expect(sortTestimonials(rows, "rating")).toEqual([rows[0], rows[1]]);
    expect(rows[0].id).toBe("1");
  });

  it("skips duplicates already present and duplicates in the file while keeping distinct reviews", () => {
    const batch = parseTestimonialCsv("name,quote\nAna Díaz,Great work\nAna Díaz,Other words\n ANA DÍAZ , other    words\nBo,Great work");
    expect(uniqueImports(batch.rows, rows).map((t) => t.author_name)).toEqual(["Ana Díaz", "Bo"]);
  });

  it("exports permission, safe public attribution and formula-safe private columns", () => {
    const [header, first, second] = parseCsv(exportTestimonials([{ ...rows[0], content: " =SUM(A1:A50)" }, rows[1]]));
    expect(first[header.indexOf("testimonial")]).toBe("' =SUM(A1:A50)");
    expect(first[header.indexOf("public_name")]).toBe("Anonymous");
    expect(second[header.indexOf("permission")]).toBe("no");
    expect(second[header.indexOf("public_name")]).toBe("");
  });

  it("accepts dollar amounts without saving prefixes of invalid inputs", () => {
    expect(parseSaleAmount("$1,234.56")).toBe(1234.56);
    expect(parseSaleAmount(".25")).toBe(0.25);
    for (const amount of ["0", "-4", "123.456", "1,23", "123abc", "1e3", "1 2", "12..3"]) {
      expect(parseSaleAmount(amount)).toBeNull();
    }
  });
});
