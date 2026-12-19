import { describe, expect, it } from "vitest";
import { formProblem, recoverDraft, storeDraft } from "../editor";
import { invitationText, invitations } from "../share";
import { defaultSettings, toPrompts } from "../types";
import { FORM_TEMPLATES } from "@/lib/form-templates";

const settings = { ...defaultSettings, slug: "studio" };
const state = { settings, questions: [] };

describe("Form editor", () => {
  it("accepts each starter set and keeps rating separate from written prompts", () => {
    for (const template of FORM_TEMPLATES) {
      const { prompts, hasRequiredRating } = toPrompts(template.questions);
      expect(hasRequiredRating).toEqual(template.id !== "video");
      expect(formProblem({ settings, questions: prompts }, false)).toBeNull();
    }
  });

  it("returns the relevant panel for link, format, question and design problems", () => {
    expect(formProblem(state, true)).toMatchObject({ tab: "settings", field: "form-slug" });
    expect(formProblem({ ...state, settings: { ...settings, collectText: false, collectVideo: false } }, false)).toMatchObject({ field: "format-options" });
    expect(formProblem({ ...state, questions: toPrompts([{ question: " " }]).prompts }, false)).toMatchObject({ field: "question-row-0" });
    expect(formProblem({ ...state, settings: { ...settings, brandColor: "blue" } }, false)).toMatchObject({ tab: "look" });
  });

  it("checks consent after expanding the business name", () => {
    const consentText = "x".repeat(1988) + "{company}";
    expect(formProblem({ ...state, settings: { ...settings, consentText } }, false, "Sunshine Studio")).toMatchObject({ field: "consent-text" });
    expect(formProblem({ ...state, settings: { ...settings, consentText: "  " } }, false)).toMatchObject({ field: "consent-text" });
    expect(formProblem({ ...state, settings: { ...settings, consentEnabled: false, consentText: "" } }, false)).toBeNull();
  });

  it("recovers an unsaved form only from the matching tab key and removes it on save", () => {
    const key = "hc-editor:test-owner:new";
    storeDraft(key, JSON.stringify(state));
    expect(recoverDraft(key)).toEqual(state);
    expect(recoverDraft("hc-editor:another-owner:new")).toBeNull();
    storeDraft(key);
    expect(recoverDraft(key)).toBeNull();
    storeDraft(key, '{"settings":{},"questions":[]}');
    expect(recoverDraft(key)).toBeNull();
    storeDraft(key);
  });
});

describe("Invitations", () => {
  it("keeps the full published link in every preset with or without a name", () => {
    const url = "https://example.org/collect/studio";
    invitations.forEach((_, i) => {
      expect(invitationText(i, " Alice ", url)).toMatch(/^Hi Alice,/);
      expect(invitationText(i, "", url)).toMatch(/^Hi,/);
      expect(invitationText(i, "", url).split(url)).toHaveLength(2);
    });
  });
});
