import { describe, expect, it } from "vitest";
import type { TestimonialRow } from "@/lib/testimonial";
import { exactQuote, initialExcerpt, readDesign, wrapText } from "./quote-design";
import { resolveDraft, type SavedContent } from "./saved-draft";

const source = {
  id: "source",
  user_id: "owner",
  status: "approved",
  consent_given: true,
  author_name: "Taylor Wang",
  author_company: "Private Company",
  display_preference: "anonymous",
  content: "My first project sold out. That was a big change.",
  rating: null,
} as TestimonialRow;
const draft = {
  user_id: "owner",
  testimonial_ids: ["source"],
  type: "quote_graphic",
  content: "Stale draft with Private Company",
  metadata: {
    contentTypeKey: "quote",
    structured: { quote: "That was a big change.", author: "Taylor Wang", company: "Private Company", rating: 5 },
    design: { theme: "marigold", size: "portrait", bold: true, showRating: false },
  },
} as unknown as SavedContent;
const library = (row: TestimonialRow = source) => new Map([[row.id, row]]);

describe("exact testimonial graphics", () => {
  it("only permits one continuous excerpt of approved text with permission", () => {
    expect(exactQuote(source, "My first project sold out.")).toEqual({
      quote: "My first project sold out.", author: "Anonymous", company: "", rating: null,
    });
    expect(exactQuote(source, "My first project was a big change.")).toBeNull();
    expect(exactQuote(source, " ")).toBeNull();
    expect(exactQuote({ ...source, status: "pending" }, "sold out")).toBeNull();
    expect(exactQuote({ ...source, consent_given: false }, "sold out")).toBeNull();
  });

  it("honors abbreviated attribution, with the actual rating", () => {
    const graphic = exactQuote({ ...source, display_preference: "first_initial", rating: 3 }, "sold out");
    expect(graphic?.author).toBe("Taylor W.");
    expect(graphic?.rating).toBe(3);
  });

  it("uses the whole story when it fits, then looks for an intact sentence", () => {
    const short = "We loved it! Thank you.";
    expect(initialExcerpt(short)).toBe(short);
    expect(initialExcerpt((short + " ").repeat(40))).toBe("We loved it!");
    expect(initialExcerpt("word ".repeat(200))).toBe("");
    expect(initialExcerpt("I saved 3.5 hours. " + "word ".repeat(200))).toBe("I saved 3.5 hours.");
  });

  it("wraps long unbroken words without losing characters", () => {
    const result = wrapText("hello  abcdefghij 👋👋👋", 4, (line) => Array.from(line).length);
    expect(result).toEqual(["hell", "o", "abcd", "efgh", "ij", "👋👋👋"]);
  });
});

describe("saved content", () => {
  it("restores design controls but rebuilds the byline from current permission", () => {
    const opened = resolveDraft(draft, library());
    expect(opened?.text).toBe('"That was a big change."\nAnonymous');
    expect(opened?.graphic?.quote.rating).toBeNull();
    expect(opened?.graphic?.design).toEqual({ theme: "marigold", size: "portrait", bold: true, showRating: false });
    expect(JSON.stringify(opened)).not.toContain("Private Company");
  });

  it("uses a safe default for an older saved graphic", () => {
    const opened = resolveDraft({ ...draft, metadata: null, content: JSON.stringify({quote:"My first project sold out."}) }, library());
    expect(opened?.graphic?.design).toEqual(readDesign(undefined));
    expect(readDesign({ theme: "__proto__", size: "toString" })).toEqual(readDesign(undefined));
  });

  it("blocks withdrawn, missing, changed or unrelated source material", () => {
    expect(resolveDraft(draft, new Map())).toBeNull();
    expect(resolveDraft(draft, library({ ...source, consent_given: false }))).toBeNull();
    expect(resolveDraft(draft, library({ ...source, content: "Updated." }))).toBeNull();
    expect(resolveDraft(draft, library({ ...source, user_id: "another-owner" }))).toBeNull();
  });

  it("keeps review flags after saving and hides historical attribution after a privacy change", () => {
    const post = { ...draft, type: "linkedin_post" as const, content: "A draft", metadata: { attribution: "Taylor Wang", unverified: ["12"] } };
    expect(resolveDraft(post, library())).toBeNull();
    expect(resolveDraft(post, library({ ...source, display_preference: "full" }))?.unverified).toEqual(["12"]);
  });
});
