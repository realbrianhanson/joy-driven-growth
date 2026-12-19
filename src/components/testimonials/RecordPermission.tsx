import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { useUpdateTestimonial } from "@/hooks/use-testimonials";
import { DISPLAY_PREFERENCE_OPTIONS } from "@/lib/consent";
import { maskName, type TestimonialRow } from "@/lib/testimonial";

/** Older records may have permission in an email or contract, outside Happy Client. */
export function RecordPermission({ testimonial }: { testimonial: TestimonialRow }) {
  const update = useUpdateTestimonial();
  const [wording, setWording] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [display, setDisplay] = useState(testimonial.display_preference ?? "full");
  const preferences = DISPLAY_PREFERENCE_OPTIONS;
  const original = preferences.findIndex((option) => option.value === testimonial.display_preference);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!wording.trim() || !confirmed || update.isPending) return;
    update.mutate({
      id: testimonial.id,
      consent_given: true,
      consent_text: wording.trim(),
      consent_timestamp: new Date().toISOString(),
      display_preference: display,
      // Recording permission alone must not republish a previously approved story.
      ...(testimonial.status === "approved" ? { status: "pending" as const, approved_at: null } : {}),
    }, {
      onSuccess: () => toast.success("Permission recorded. Review before approving."),
      onError: () => toast.error("Could not save permission. Try again."),
    });
  };

  return (
    <details className="mt-3 rounded-xl border bg-card p-4 text-sm">
      <summary className="cursor-pointer font-semibold">Record permission received elsewhere</summary>
      <form className="mt-3 space-y-3" onSubmit={submit}>
        <p className="text-muted-foreground">
          Only use this after the client agrees. We’ll save the wording and the time you recorded it. You’ll still need to approve this testimonial.
        </p>
        <label className="block font-medium">
          Client’s exact permission
          <Textarea value={wording} onChange={(e) => { setWording(e.target.value); setConfirmed(false); }}
            className="mt-1.5" placeholder="Paste their permission from an email or agreement." maxLength={4000} required />
        </label>
        <label className="block font-medium">
          Public name
          <select value={display} onChange={(e) => { setDisplay(e.target.value); setConfirmed(false); }}
            className="mt-1.5 block h-10 w-full rounded-lg border border-input bg-card px-2 text-base md:text-sm">
            {preferences.slice(Math.max(0, original)).map(({ value, label }) => (
              <option key={value} value={value}>{value === "anonymous" ? "Anonymous" : label}</option>
            ))}
          </select>
        </label>
        <label className="flex cursor-pointer items-start gap-3">
          <Checkbox checked={confirmed} className="mt-0.5" onCheckedChange={(value) => setConfirmed(value === true)} />
          <span>I have this client’s permission to publish this testimonial as {maskName(testimonial.author_name, display)}.</span>
        </label>
        <Button size="sm" type="submit" disabled={!wording.trim() || !confirmed || update.isPending}>Save permission</Button>
      </form>
    </details>
  );
}
