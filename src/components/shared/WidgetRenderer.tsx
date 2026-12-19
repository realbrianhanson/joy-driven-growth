import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { DARK_QUOTE_THEME, LIGHT_QUOTE_THEME, QuoteCard, type PublicTestimonial, type QuoteTheme } from "./QuoteCard";

export type WidgetLayout = "carousel" | "grid" | "single";
export type WidgetTheme = "light" | "dark" | "auto";

/**
 * The database still has older widget types. Popups and "just now" style
 * alerts were removed, so anything unknown shows as a single card.
 */
export function normalizeWidgetLayout(type: string | null | undefined): WidgetLayout {
  if (type === "carousel") return "carousel";
  if (type === "grid" || type === "inline") return "grid";
  return "single";
}

function useMedia(queryString: string): boolean {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const query = window.matchMedia(queryString);
    const update = () => setMatches(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, [queryString]);
  return matches;
}

export function useWidgetTheme(theme: string | null | undefined): QuoteTheme {
  const prefersDark = useMedia("(prefers-color-scheme: dark)");
  if (theme === "dark" || (theme === "auto" && prefersDark)) return DARK_QUOTE_THEME;
  return LIGHT_QUOTE_THEME;
}

interface WidgetRendererProps {
  layout: WidgetLayout;
  testimonials: PublicTestimonial[];
  theme?: string | null;
  showRating?: boolean;
  showDate?: boolean;
  autoRotate?: boolean;
}

const ROTATE_MS = 7000;

/**
 * Draws a widget. The builder preview and the live embed both use this, so
 * what you see while editing is exactly what your visitors get.
 */
export function WidgetRenderer({
  layout,
  testimonials,
  theme,
  showRating = true,
  showDate = false,
  autoRotate = true,
}: WidgetRendererProps) {
  const quoteTheme = useWidgetTheme(theme);
  const [index, setIndex] = useState(0);
  const [stopped, setStopped] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [focused, setFocused] = useState(false);
  const reducedMotion = useMedia("(prefers-reduced-motion: reduce)");
  const count = testimonials.length;
  const current = Math.min(index, Math.max(0, count - 1));
  const canRotate = layout === "carousel" && autoRotate && !reducedMotion && count > 1;
  const rotating = canRotate && !stopped && !hovering && !focused;

  useEffect(() => {
    if (!rotating) return;
    const timer = window.setTimeout(() => setIndex((current + 1) % count), ROTATE_MS);
    return () => window.clearTimeout(timer);
  }, [rotating, count, current]);

  if (!count) return null;

  if (layout === "grid" && count > 1) {
    return (
      <div className="mx-auto grid gap-4 [container-type:inline-size]"
        style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 18rem), 1fr))", maxWidth: count === 2 ? "54rem" : "75rem" }}>
        {testimonials.map((t) => (
          <QuoteCard key={t.id} testimonial={t} theme={quoteTheme} showRating={showRating} showDate={showDate} />
        ))}
      </div>
    );
  }

  if (layout === "single" || count === 1) {
    return (
      <div className="mx-auto max-w-2xl [container-type:inline-size]">
        <QuoteCard key={testimonials[0].id} testimonial={testimonials[0]} theme={quoteTheme} showRating={showRating} showDate={showDate} featured />
      </div>
    );
  }

  const go = (delta: number) => setIndex((current + delta + count) % count);
  const navStyle = { borderColor: quoteTheme.border, color: quoteTheme.text, backgroundColor: quoteTheme.surface };
  const control = "flex h-11 w-11 items-center justify-center rounded-full border transition-opacity hover:opacity-80";

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label="Customer testimonials"
      className="mx-auto max-w-2xl [container-type:inline-size]"
      onPointerEnter={(event) => { if (event.pointerType === "mouse") setHovering(true); }}
      onPointerLeave={() => setHovering(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}
      onPlayCapture={() => setStopped(true)}
    >
      <div aria-live={rotating ? "off" : "polite"} aria-atomic="true"
        onClickCapture={() => setStopped(true)}>
        <QuoteCard
          key={testimonials[current].id}
          testimonial={testimonials[current]}
          theme={quoteTheme}
          showRating={showRating}
          showDate={showDate}
          featured
          className="animate-fade-in"
        />
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2"
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") go(-1);
          else if (event.key === "ArrowRight") go(1);
          else return;
          event.preventDefault();
        }}>
        <button type="button" onClick={() => go(-1)} aria-label="Previous testimonial" className={control} style={navStyle}>
          <ChevronLeft className="h-5 w-5" />
        </button>
        <span className="rounded-full border px-4 py-2 text-sm font-medium tabular-nums" style={navStyle}>
          {current + 1} / {count}
        </span>
        <button type="button" onClick={() => go(1)} aria-label="Next testimonial" className={control} style={navStyle}>
          <ChevronRight className="h-5 w-5" />
        </button>
        {canRotate && (
          <button type="button" onClick={() => setStopped(!stopped)}
            aria-label={stopped ? "Resume automatic rotation" : "Pause automatic rotation"}
            title={stopped ? "Resume after leaving the carousel" : "Pause automatic rotation"}
            className={control} style={navStyle}>
            {stopped ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
          </button>
        )}
      </div>
    </div>
  );
}
