import { buildReviewUrl } from "@/lib/form-config";
import { parseHex } from "@/lib/format";
import { renderConsentText } from "@/lib/consent";
import { defaultSettings, type FormSettings, type Question } from "./types";

export type EditorState = { settings: FormSettings; questions: Question[] };
export type EditorProblem = { tab: "questions" | "look" | "settings"; field: string; message: string };

export function formProblem({ settings: s, questions }: EditorState, slugTaken: boolean, company?: string): EditorProblem | null {
  if (!s.name.trim()) return { tab: "questions", field: "form-name", message: "Give the form a name." };
  if (s.slug.length < 3 || !/^[a-z0-9-]+$/.test(s.slug)) return { tab: "settings", field: "form-slug", message: "Use at least three letters, numbers or hyphens for the link." };
  if (slugTaken) return { tab: "settings", field: "form-slug", message: "That link is in use. Choose another one." };
  if (!s.collectText && !s.collectVideo && !s.collectAudio) return { tab: "questions", field: "format-options", message: "Turn on a written, video or voice response." };
  const blank = questions.findIndex((q) => !q.question.trim());
  if (blank >= 0) return { tab: "questions", field: "question-row-" + blank, message: "Write or delete question " + (blank + 1) + "." };
  if (!parseHex(s.brandColor)) return { tab: "look", field: "brand-hex", message: "Use a valid hex color, such as #103B31." };
  if (s.consentEnabled && !s.consentText.trim()) return { tab: "settings", field: "consent-text", message: "Add the permission statement clients will agree to." };
  if (s.consentEnabled && renderConsentText(s.consentText.trim(), company).length > 2000) return { tab: "settings", field: "consent-text", message: "Shorten the permission statement to 2,000 characters including your business name." };
  if (s.incentiveEnabled && !s.incentiveValue.trim()) return { tab: "settings", field: "incentive-value", message: "Enter the reward clients get, or turn the reward off." };
  if (s.reviewPlatform !== "none" && !buildReviewUrl(s.reviewPlatform, s.reviewUrl)) return { tab: "settings", field: "review-url", message: "Add a valid review link or set the review prompt to None." };
  return null;
}

// This tab only, separate from both the published form and the public response draft.
export function recoverDraft(key: string): EditorState | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const draft = JSON.parse(raw) as EditorState;
    if (!draft?.settings || !Array.isArray(draft.questions)) return null;
    if (!Object.entries(defaultSettings).every(([field, value]) => {
      const item = draft.settings[field as keyof FormSettings];
      return field === "logo" ? item === null || typeof item === "string" : typeof item === typeof value;
    })) return null;
    if (draft.questions.some((q) => !q || typeof q.question !== "string" || typeof q.id !== "string")) return null;
    return draft;
  } catch {
    return null;
  }
}

export function storeDraft(key: string, snapshot?: string) {
  try {
    if (snapshot) sessionStorage.setItem(key, snapshot);
    else sessionStorage.removeItem(key);
  } catch { /* Storage blocked. The normal save action and unload warning still work. */ }
}
