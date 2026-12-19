import { describe, expect, it } from "vitest";
import { NOT_ALLOWED_MESSAGE, NotAllowedError, requireChanged, saveErrorMessage } from "@/lib/writes";

describe("requireChanged", () => {
  it("treats zero changed rows as a refused change", () => {
    expect(() => requireChanged(0)).toThrow(NotAllowedError);
  });

  it("passes when rows changed or the count is unknown", () => {
    expect(requireChanged(2)).toBe(2);
    expect(requireChanged(null)).toBeNull();
  });

  it("explains a refused change and keeps the fallback for other errors", () => {
    expect(saveErrorMessage(new NotAllowedError(), "That did not save.")).toBe(NOT_ALLOWED_MESSAGE);
    expect(saveErrorMessage(new Error("network"), "That did not save.")).toBe("That did not save.");
  });
});
