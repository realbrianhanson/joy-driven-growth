import { describe, expect, it } from "vitest";
import { fingerprint, resolveSite } from "@/lib/site";

const ORIGINAL = { envUrl: "https://seller.example", envBackendId: "originalbackend", pinnedBackend: fingerprint("originalbackend") };

describe("resolveSite", () => {
  it("keeps the build address on the backend it was written for", () => {
    const site = resolveSite({ ...ORIGINAL, origin: "https://preview.example" });
    expect(site.publicUrl).toBe("https://seller.example");
    expect(site.salesEmail).toBe("sales@seller.example");
  });

  it("ignores an inherited build address on a copy with another backend", () => {
    const site = resolveSite({ ...ORIGINAL, envBackendId: "buyerbackend", origin: "https://buyer.example" });
    expect(site.publicUrl).toBe("https://buyer.example");
    expect(site.salesEmail).toBe("");
  });

  it("uses the served address when nothing is set", () => {
    expect(resolveSite({ origin: "https://buyer.example/" })).toEqual({ publicUrl: "https://buyer.example", salesEmail: "" });
  });

  it("lets a copy set its own domain and sales email", () => {
    const site = resolveSite({
      ...ORIGINAL,
      envBackendId: "buyerbackend",
      configuredUrl: "https://reviews.buyer.example/",
      configuredSalesEmail: "hello@buyer.example",
      origin: "https://preview.example",
    });
    expect(site).toEqual({ publicUrl: "https://reviews.buyer.example", salesEmail: "hello@buyer.example" });
  });

  it("never derives a sales email for a hand-set domain", () => {
    const site = resolveSite({ ...ORIGINAL, configuredUrl: "https://reviews.buyer.example", origin: "https://x.example" });
    expect(site.salesEmail).toBe("");
  });

  it("drops values that are not an address or an email", () => {
    const site = resolveSite({ configuredUrl: "reviews.buyer.example", configuredSalesEmail: "nope", origin: "https://buyer.example" });
    expect(site).toEqual({ publicUrl: "https://buyer.example", salesEmail: "" });
  });
});
