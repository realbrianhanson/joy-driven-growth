import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Star, Video, PenLine, Mic, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { LogoMark } from "@/components/shared/Logo";
import { PublicNotice } from "@/components/shared/PublicNotice";
import { DARK_QUOTE_THEME, LIGHT_QUOTE_THEME, QuoteCard, type PublicTestimonial, type QuoteTheme } from "@/components/shared/QuoteCard";
import { parseHex, safeHex } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface WallData {
  id: string;
  name: string;
  slug: string;
  header_title: string | null;
  header_subtitle: string | null;
  logo_url: string | null;
  layout: string | null;
  columns: number | null;
  background_color: string | null;
  accent_color: string | null;
  testimonials: PublicTestimonial[];
}

const FORMATS = [
  { value: "all", label: "All", icon: null },
  { value: "text", label: "Written", icon: PenLine },
  { value: "video", label: "Video", icon: Video },
  { value: "audio", label: "Audio", icon: Mic },
] as const;

interface WallViewProps {
  wall: WallData;
  preview?: boolean;
}

function wallInk(background: string) {
  const [r, g, b] = parseHex(background)!.map((value) => {
    const v = value / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const brightness = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  if (brightness <= 0.179) return "#ffffff";
  return brightness > 0.36 ? LIGHT_QUOTE_THEME.text : "#000000";
}

/** Use the same container-relative layout on public pages and inside either preview size. */
export function WallView({ wall, preview }: WallViewProps) {
  const background = safeHex(wall.background_color, "#f8f6ef");
  const accent = safeHex(wall.accent_color, "#d99516");
  const text = wallInk(background);
  const theme: QuoteTheme = { ...(text === "#ffffff" ? DARK_QUOTE_THEME : LIGHT_QUOTE_THEME), accent };
  const [filter, setFilter] = useState<(typeof FORMATS)[number]["value"]>("all");
  const [search, setSearch] = useState("");
  const [brokenLogo, setBrokenLogo] = useState<string>();
  const { testimonials } = wall;
  const options = FORMATS.filter(({ value }) => value === "all" || testimonials.some((t) => t.type === value));
  const active = options.some((item) => item.value === filter) ? filter : "all";
  const query = testimonials.length >= 6 ? search.toLowerCase().trim() : "";
  const visible = testimonials.filter((t) => {
    if (active !== "all" && t.type !== active) return false;
    if (!query) return true;
    const byline = t.display_preference === "anonymous" ? ["Anonymous"] : [t.author_name, t.author_company, t.author_title];
    return [...byline, t.content].join(" ").toLowerCase().includes(query);
  });
  const columns = wall.layout === "list" ? 1 : Math.max(1, Math.min(5, wall.columns ?? 3, visible.length));
  const isMasonry = columns > 1 && wall.layout !== "grid";
  const layoutStyle = columns === 1 ? { maxWidth: "42rem" } : {
    maxWidth: columns === 2 ? "60rem" : "82rem",
    ...(isMasonry ? { columns: `17rem ${columns}` } : {
      display: "grid",
      gridTemplateColumns: `repeat(auto-fit,minmax(min(100%,max(17rem,calc((100% - ${columns - 1} * 1.25rem) / ${columns}))),1fr))`,
    }),
  };

  const summary = useMemo(() => {
    const ratings = testimonials.map((t) => t.rating).filter((r): r is number => r != null && r >= 1 && r <= 5);
    if (ratings.length < 3) return null;
    const average = ratings.reduce((sum, r) => sum + r, 0) / ratings.length;
    return { average: average.toFixed(1), count: ratings.length };
  }, [testimonials]);

  return (
    <div className={cn("[container-type:inline-size] [overflow-wrap:anywhere]", !preview && "min-h-screen")}
      style={{ backgroundColor: background, color: text }}>
      <header className="mx-auto max-w-4xl px-6 pb-9 pt-[clamp(2.75rem,6cqi,5.5rem)] text-center">
        {wall.logo_url && brokenLogo !== wall.logo_url && (
          <img src={wall.logo_url} alt="" referrerPolicy="no-referrer" onError={() => setBrokenLogo(wall.logo_url!)}
            className="mx-auto mb-7 h-12 max-w-[12rem] object-contain" />
        )}
        <h1 className="display text-balance text-[clamp(2.65rem,6cqi,4.6rem)]">{wall.header_title?.trim() || "What our customers say"}</h1>
        {wall.header_subtitle?.trim() && (
          <p className="mx-auto mt-4 max-w-2xl text-pretty text-[clamp(1rem,1.6cqi,1.2rem)]">{wall.header_subtitle}</p>
        )}
        {summary && (
          <p className="mt-6 inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm"
            style={{ color: theme.muted, backgroundColor: theme.surface, borderColor: theme.border }}>
            <Star className="h-4 w-4" style={{ color: accent, fill: accent }} aria-hidden="true" />
            <span><strong style={{ color: theme.text }}>{summary.average} / 5</strong> from {summary.count} ratings on this page</span>
          </p>
        )}
      </header>

      <section aria-label="Testimonials" className="mx-auto px-[clamp(1rem,3cqi,2.5rem)] pb-12">
        {(options.length > 2 || testimonials.length >= 6) && (
          <div className="mx-auto mb-6 flex max-w-[82rem] flex-wrap items-center justify-center gap-4">
            {options.length > 2 && (
              <div role="group" aria-label="Filter by format" className="flex flex-wrap items-center justify-center gap-1 rounded-[1.6rem] border p-1"
                style={{ backgroundColor: theme.surface, borderColor: theme.border }}>
                {options.map(({ value, label, icon: Icon }) => (
                  <button key={value} type="button" aria-pressed={value === active} onClick={() => setFilter(value)}
                    className="flex min-h-10 items-center justify-center gap-1.5 rounded-full px-[clamp(0.6rem,1.2cqi,1rem)] text-sm font-medium transition-colors"
                    style={value === active ? { color: theme.surface, backgroundColor: theme.text } : { color: theme.text }}>
                    {Icon && <Icon className="h-3.5 w-3.5" aria-hidden="true" />} {label}
                  </button>
                ))}
              </div>
            )}
            {testimonials.length >= 6 && (
              <label className="flex h-[3.125rem] w-full max-w-[18rem] items-center gap-2.5 rounded-full border px-4 focus-within:ring-2 focus-within:ring-gold"
                style={{ backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }}>
                <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
                <input type="search" value={search} onChange={(e) => setSearch(e.target.value)}
                  className="w-full min-w-0 bg-transparent text-base placeholder:text-current placeholder:opacity-70 focus-visible:outline-none"
                  placeholder="Search testimonials" aria-label="Search testimonials" />
              </label>
            )}
            <p role="status" className="sr-only">{visible.length} of {testimonials.length} testimonials</p>
          </div>
        )}

        {!testimonials.length ? (
          <p className="mx-auto max-w-xl rounded-2xl border border-dashed border-current/40 px-5 py-14 text-center">
            {preview ? "Choose approved testimonials to preview your wall." : "Testimonials will appear here soon."}
          </p>
        ) : !visible.length ? (
          <div className="py-12 text-center">
            <p>No testimonials match your search.</p>
            <button type="button" onClick={() => { setSearch(""); setFilter("all"); }} className="mt-3 py-1 font-semibold underline underline-offset-4">
              Clear filters
            </button>
          </div>
        ) : (
          <div className={cn("mx-auto gap-5", (isMasonry || columns === 1) && "[&>*]:mb-5")} style={layoutStyle}>
            {visible.map((t) => (
              <div className="min-w-0 break-inside-avoid" key={t.id}>
                <QuoteCard testimonial={t} theme={theme} featured={columns === 1} />
              </div>
            ))}
          </div>
        )}
      </section>

      {!preview && (
        <footer className="pb-10 text-center">
          <a href="/" target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 text-sm hover:underline">
            <LogoMark className="h-4 w-4" />
            Collected with Happy Client
          </a>
        </footer>
      )}
    </div>
  );
}

export default function PublicWall() {
  const { slug } = useParams<{ slug: string }>();
  const counted = useRef<string>();

  const { data: wall, isLoading, error } = useQuery({
    queryKey: ["public-wall", slug],
    enabled: !!slug,
    staleTime: 0,
    gcTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_wall_public", { p_slug: slug! });
      if (error) throw error;
      return data as unknown as WallData | null;
    },
  });

  useEffect(() => {
    if (!wall || !slug || counted.current === slug) return;
    counted.current = slug;
    void Promise.resolve(supabase.rpc("increment_wall_views", { p_slug: slug })).catch(() => undefined);
  }, [wall, slug]);

  useEffect(() => {
    if (wall) document.title = wall.header_title?.trim() || wall.name;
  }, [wall]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background px-6 py-16" role="status" aria-label="Loading">
        <div className="mx-auto max-w-6xl">
          <Skeleton className="mx-auto h-12 w-2/3 max-w-lg" />
          <Skeleton className="mx-auto mt-4 h-5 w-1/2 max-w-sm" />
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-48 w-full rounded-2xl" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <PublicNotice
        tone="error"
        title="This page did not load"
        message="Check your connection, then try again."
        action={<Button onClick={() => window.location.reload()}>Try again</Button>}
      />
    );
  }

  if (!wall) {
    return <PublicNotice title="This wall is not available" message="It may have been unpublished, or the link may be wrong." />;
  }

  return <WallView key={wall.id} wall={wall} />;
}
