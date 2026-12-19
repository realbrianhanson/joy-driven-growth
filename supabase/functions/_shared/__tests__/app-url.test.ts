import { describe, expect, it } from "vitest";
import { cleanSender, resolveAppUrl } from "../app-url.ts";

describe("resolveAppUrl", () => {
  it("prefers the configured address", () => {
    expect(resolveAppUrl("https://reviews.buyer.example/", "https://preview.example")).toBe("https://reviews.buyer.example");
  });

  it("falls back to the page that made the request", () => {
    expect(resolveAppUrl(undefined, "https://buyer.example")).toBe("https://buyer.example");
  });

  it("has no built-in address", () => {
    expect(resolveAppUrl("", null)).toBeNull();
    expect(resolveAppUrl("not a url", "javascript:alert(1)")).toBeNull();
  });
});

describe("cleanSender", () => {
  it("accepts a plain address or a named sender", () => {
    expect(cleanSender("invites@buyer.example")).toBe("invites@buyer.example");
    expect(cleanSender("Acme <invites@buyer.example>")).toBe("Acme <invites@buyer.example>");
  });

  it("rejects a missing or malformed sender", () => {
    expect(cleanSender(undefined)).toBeNull();
    expect(cleanSender("Acme <invites>")).toBeNull();
  });
});
