import { useState } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { EMPTY_FILTERS, type LibraryFilters as Filters } from "@/lib/testimonial-library";
import { SOURCE_LABELS, type TestimonialRow } from "@/lib/testimonial";
import { pluralize } from "@/lib/format";

interface Props {
  all: TestimonialRow[];
  forms: { id: string; name: string }[];
  filters: Filters;
  onChange: (filters: Filters) => void;
  count: number;
}

export function LibraryFilters({ all, forms, filters, onChange, count }: Props) {
  const [open, setOpen] = useState(false);
  const tags = [...new Set(all.flatMap((t) => t.tags ?? []))].sort();
  const sources = [...new Set(all.map((t) => t.source ?? "form"))].sort();
  const formIds = new Set(all.map((t) => t.form_id));
  const fields: { key: keyof Filters; label: string; options: [string, string][] }[] = [
    { key: "format", label: "Format", options: [["text", "Written"], ["audio", "Voice"], ["video", "Video"]] },
    { key: "rating", label: "Rating", options: [5, 4, 3, 2, 1, 0].map((n) => [String(n), n ? pluralize(n, "star") : "Unrated"]) },
    { key: "permission", label: "Permission", options: [["yes", "On record"], ["no", "Missing"]] },
    { key: "source", label: "Source", options: sources.map((s) => [s, SOURCE_LABELS[s] ?? s]) },
    { key: "form", label: "Collection form", options: forms.filter((f) => formIds.has(f.id)).map((f) => [f.id, f.name]) },
    { key: "tag", label: "Tag", options: tags.map((tag) => [tag, tag]) },
  ];
  const applied = fields.filter(({ key }) => filters[key]);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant={applied.length ? "default" : "outline"} className="flex-1 px-2 sm:flex-none sm:px-3">
          <SlidersHorizontal /> Filters {applied.length > 0 && <span>({applied.length})</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" collisionPadding={12} className="max-h-[var(--radix-popover-content-available-height)] w-[min(23rem,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl p-5">
        <div className="flex items-center justify-between">
          <h2>Filter testimonials</h2>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setOpen(false)} aria-label="Close filters"><X /></Button>
        </div>
        <div className="my-3 grid grid-cols-2 gap-3">
          {fields.map(({ key, label, options }) => (options.length > 0 || !!filters[key]) && (
            <label key={key} className="min-w-0 text-sm font-medium">
              {label}
              <select
                className="mt-1.5 block h-10 w-full rounded-lg border border-input bg-card px-2 text-base font-normal md:text-sm"
                value={filters[key]}
                onChange={(e) => onChange({ ...filters, [key]: e.target.value })}
              >
                <option value="">Any</option>
                {filters[key] && !options.some(([value]) => value === filters[key]) && <option value={filters[key]}>Unavailable</option>}
                {options.map(([value, title]) => <option key={value} value={value}>{title}</option>)}
              </select>
            </label>
          ))}
        </div>
        <div className="flex items-center justify-between gap-2">
          <Button variant="ghost" size="sm" onClick={() => onChange(EMPTY_FILTERS)} disabled={!applied.length}>Reset</Button>
          <Button onClick={() => setOpen(false)}>Show {pluralize(count, "result")}</Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
