import { useState, type CSSProperties } from "react";
import { ChevronDown, Quote, Star, UserRound } from "lucide-react";
import { initials, roleLine } from "@/lib/format";
import { maskName } from "@/lib/testimonial";
import { cn } from "@/lib/utils";

/** Already approved, with the customer's name preference applied by the public RPC. */
export interface PublicTestimonial {
  id: string;
  author_name: string;
  author_title: string | null;
  author_company: string | null;
  author_avatar: string | null;
  display_preference?: string | null;
  content: string | null;
  rating: number | null;
  type: "text" | "video" | "audio";
  video_url?: string | null;
  audio_url?: string | null;
  thumbnail_url?: string | null;
  created_at?: string;
}

/** Explicit colors keep embedded cards independent of their host page. */
export interface QuoteTheme {
  surface: string;
  text: string;
  muted: string;
  border: string;
  accent: string;
  chip: string;
}

export const LIGHT_QUOTE_THEME: QuoteTheme = {
  surface: "#ffffff",
  text: "#112f28",
  muted: "#536862",
  border: "#dfe6e2",
  accent: "#dc9311",
  chip: "#e7f2ea",
};

export const DARK_QUOTE_THEME: QuoteTheme = {
  surface: "#15362e",
  text: "#fffdf6",
  muted: "#bdd0c9",
  border: "#37554c",
  accent: "#ffc55a",
  chip: "#35594c",
};

interface QuoteCardProps {
  testimonial: PublicTestimonial;
  theme?: QuoteTheme;
  showRating?: boolean;
  showDate?: boolean;
  featured?: boolean;
  className?: string;
  style?: CSSProperties;
}

function monthYear(dateString?: string): string {
  if (!dateString) return "";
  const d = new Date(dateString);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

export function QuoteCard({
  testimonial: t,
  theme = LIGHT_QUOTE_THEME,
  showRating = true,
  showDate = false,
  featured = false,
  className,
  style,
}: QuoteCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [brokenPhoto, setBrokenPhoto] = useState<string>();
  const [brokenMedia, setBrokenMedia] = useState<string>();
  const text = (t.content ?? "").trim();
  const anonymous = t.display_preference === "anonymous";
  const name = maskName(t.author_name, t.display_preference);
  const role = anonymous ? "" : roleLine(t.author_title, t.author_company);
  const rating = showRating && t.rating != null && t.rating >= 1 ? Math.min(5, Math.round(t.rating)) : null;
  const date = showDate ? monthYear(t.created_at) : "";
  const media = t.type === "video" ? t.video_url : t.type === "audio" ? t.audio_url : null;
  const long = text.length > 400;

  return (
    <figure
      className={cn(
        "flex h-full min-w-0 flex-col rounded-[1.25rem] border shadow-[0_4px_18px_rgba(13,45,33,0.04)] [overflow-wrap:anywhere]",
        featured ? "p-[clamp(1.25rem,5%,2.5rem)]" : "p-[clamp(1rem,6%,1.6rem)]",
        className,
      )}
      style={{ backgroundColor: theme.surface, borderColor: theme.border, color: theme.text, ...style }}
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        {rating !== null && (
          <div className="flex items-center gap-0.5" role="img" aria-label={`${rating} out of 5 stars`}>
            {Array.from({ length: 5 }, (_, i) => (
              <Star
                key={i}
                aria-hidden="true"
                className={featured ? "h-5 w-5" : "h-4 w-4"}
                strokeWidth={1.5}
                style={{
                  color: i < rating ? theme.accent : theme.muted,
                  opacity: i < rating ? 1 : 0.5,
                  fill: i < rating ? theme.accent : "transparent",
                  filter: i < rating ? `drop-shadow(0 0 0.6px ${theme.text})` : undefined,
                }}
              />
            ))}
          </div>
        )}
        <Quote className="h-6 w-6 shrink-0 rotate-180" strokeWidth={0} fill="currentColor" aria-hidden="true"
          style={{ color: rating ? theme.text : theme.accent, opacity: rating ? 0.16 : 1 }} />
      </div>

      {media && (brokenMedia === media ? (
        <p className="mb-3 text-sm" role="status" style={{ color: theme.muted }}>
          Recording unavailable.{" "}
          <button type="button" className="underline underline-offset-4" onClick={() => setBrokenMedia(undefined)}>Retry</button>
        </p>
      ) : t.type === "video" ? (
        <video
          src={media} poster={!anonymous ? t.thumbnail_url ?? undefined : undefined}
          aria-label={`Video testimonial from ${name}`} onError={() => setBrokenMedia(media)}
          controls playsInline preload="metadata" className="mb-4 aspect-video w-full rounded-xl bg-black object-contain"
        />
      ) : (
        <audio src={media} aria-label={`Audio testimonial from ${name}`} controls preload="none"
          onError={() => setBrokenMedia(media)} className="mb-4 w-full" />
      ))}

      {text && (
        <div className="flex-1">
          <blockquote
            className={cn(
              "whitespace-pre-line text-pretty",
              text.length > 250 ? "text-[1rem] leading-relaxed" : featured ? "quote text-[clamp(1.65rem,4.4cqi,2.3rem)]" : "quote text-[1.48rem]",
              long && !expanded && "line-clamp-6",
            )}
          >
            <span aria-hidden="true">&ldquo;</span>{text}<span aria-hidden="true">&rdquo;</span>
          </blockquote>
          {long && (
            <button type="button" onClick={() => setExpanded(!expanded)} aria-expanded={expanded}
              className="mt-2 inline-flex items-center gap-1 py-1.5 text-sm font-semibold hover:underline">
              {expanded ? "Show less" : "Read full story"} <ChevronDown className={cn("h-4 w-4", expanded && "rotate-180")} />
            </button>
          )}
        </div>
      )}

      <figcaption className="mt-5 flex items-center gap-3 border-t pt-4" style={{ borderColor: theme.border }}>
        <span
          className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-semibold"
          style={{ backgroundColor: theme.chip, color: theme.text }}
          aria-hidden="true"
        >
          {anonymous ? <UserRound className="h-5 w-5" /> : t.author_avatar && brokenPhoto !== t.author_avatar ? (
            <img src={t.author_avatar} alt="" loading="lazy" onError={() => setBrokenPhoto(t.author_avatar!)}
              className="h-full w-full object-cover" />
          ) : initials(name)}
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-semibold">{name}</span>
          {(role || date) && (
            <span className="mt-0.5 block text-[0.8125rem] leading-snug" style={{ color: theme.muted }}>
              {[role, date].filter(Boolean).join(" · ")}
            </span>
          )}
        </span>
      </figcaption>
    </figure>
  );
}
