interface WrittenDraft {
  rating: number;
  answers: Record<string, string>;
  freeText: string;
  note: string;
  interviewText: string | null;
}

const key = (formId: string) => `hc-draft:v2:${formId}`;

/** Store written work only, scoped to a form, in the current browser tab. */
export function loadDraft(formId: string): Partial<WrittenDraft> {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key(formId)) || "null");
    if (!saved || typeof saved !== "object") return {};
    return {
      rating: Number.isInteger(saved.rating) && saved.rating >= 1 && saved.rating <= 5 ? saved.rating : 0,
      answers: Object.fromEntries(Object.entries(saved.answers || {}).filter(([, value]) => typeof value === "string")) as Record<string, string>,
      freeText: typeof saved.freeText === "string" ? saved.freeText : "",
      note: typeof saved.note === "string" ? saved.note : "",
      interviewText: typeof saved.interviewText === "string" ? saved.interviewText : null,
    };
  } catch {
    return {};
  }
}

export function saveDraft(formId: string, slug: string, value: WrittenDraft | null) {
  try {
    // Earlier versions kept contact information under the reusable slug.
    sessionStorage.removeItem(`hc-draft:${slug}`);
    if (value) sessionStorage.setItem(key(formId), JSON.stringify(value));
    else sessionStorage.removeItem(key(formId));
  } catch {
    // Browsers can disable storage. Keep the in-memory form usable.
  }
}
