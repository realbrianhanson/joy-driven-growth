import type { TestimonialRow } from "@/lib/testimonial";

type Review = Pick<TestimonialRow, "created_at" | "rating" | "status" | "consent_given">;

/** Keep inbox counts consistent with the Testimonials list. Only cleared quotes can be reused. */
export function summarizeReviews<T extends Review>(rows: T[], now = Date.now()) {
  const since = now - 7 * 24 * 60 * 60 * 1000;
  const ratings = rows.map((t) => t.rating).filter((r): r is number => r != null && r >= 1 && r <= 5);
  return {
    total: rows.length,
    lastWeek: rows.filter((t) => {
      const received = Date.parse(t.created_at);
      return received >= since && received <= now;
    }).length,
    pending: rows.filter((t) => !t.status || t.status === "pending"),
    ready: rows.filter((t) => t.status === "approved" && t.consent_given),
    average: ratings.length ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length : null,
    ratingCount: ratings.length,
  };
}

export function matchesQuery(query: string, ...fields: (string | null | undefined)[]) {
  const text = fields.filter(Boolean).join(" ").toLowerCase();
  return query.toLowerCase().trim().split(/\s+/).every((word) => text.includes(word));
}

/** Never offer a draft link, including when another team member just unpublished it. */
export function currentForm<T extends {id: string; is_published: boolean | null}>(forms: T[], selectedId: string) {
  const active = forms.filter((f) => f.is_published);
  return { active, selected: active.find((f) => f.id === selectedId) ?? active[0] };
}
