import { describe, expect, it } from "vitest";
import { currentForm, matchesQuery, summarizeReviews } from "../workspace";

describe("Home", () => {
  it("limits sharing to active forms and updates the selection when one is turned off", () => {
    const draft = { id: "draft", is_published: false };
    const live = { id: "live", is_published: true };
    const other = { id: "other", is_published: true };
    expect(currentForm([draft, live, other], "other").selected).toBe(other);
    expect(currentForm([draft, live], "other")).toEqual({ active: [live], selected: live });
    expect(currentForm([draft], "draft").selected).toBeUndefined();
  });

  it("includes unrated and missing-status replies, and reuses only approved quotes with permission", () => {
    const now = "2026-12-19T18:00:00Z";
    const pending = { status: null, created_at: now, rating: null, consent_given: true };
    const approved = { status: "approved" as const, created_at: "2026-12-01T12:00:00Z", rating: 4, consent_given: true };
    const summary = summarizeReviews([
      pending,
      approved,
      { ...approved, consent_given: false, rating: 5 },
      { ...approved, status: "rejected", rating: 3 },
    ], Date.parse(now));
    expect(summary).toEqual({ total: 4, lastWeek: 1, pending: [pending], ready: [approved], average: 4, ratingCount: 3 });
    expect(summarizeReviews([pending]).average).toBeNull();
  });

  it("finds a client or page with case-insensitive words in any order", () => {
    expect(matchesQuery(" studio  JOEL ", "Joel Quinn", "Studio 21", null)).toBe(true);
    expect(matchesQuery("joel quotes", "Joel Quinn", "Studio 21")).toBe(false);
    expect(matchesQuery("billing", "Plan and billing")).toBe(true);
  });
});
