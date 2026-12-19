import { useEffect, useRef } from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { PublicTestimonial } from "@/components/shared/QuoteCard";
import { normalizeWidgetLayout } from "@/components/shared/WidgetRenderer";
import { WidgetDisplay } from "@/components/shared/WidgetDisplay";
import { PublicNotice } from "@/components/shared/PublicNotice";

interface WidgetData {
  id: string;
  name: string;
  type: string;
  theme: string | null;
  show_rating: boolean | null;
  show_date: boolean | null;
  auto_rotate: boolean | null;
  testimonials: PublicTestimonial[];
}

/**
 * The page that loads inside the iframe on a customer's website.
 * It has a transparent background, reports its height to the host page, and
 * shows nothing at all when there is nothing approved to show.
 */
export default function EmbedWidget() {
  const { id } = useParams<{ id: string }>();
  const counted = useRef<string>();
  const content = useRef<HTMLDivElement>(null);
  const embedded = window.parent !== window;

  const { data: widget, isLoading, error } = useQuery({
    queryKey: ["embed-widget", id],
    enabled: !!id,
    staleTime: 0,
    gcTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_widget_public", { p_widget_id: id! });
      if (error) throw error;
      return data as unknown as WidgetData | null;
    },
  });

  // Blend into the host page: no background, and a colour scheme that matches the widget theme.
  useEffect(() => {
    const root = document.documentElement;
    const previous = { rootBg: root.style.background, bodyBg: document.body.style.background, scheme: root.style.colorScheme };
    root.style.background = "transparent";
    document.body.style.background = "transparent";
    root.style.colorScheme = widget?.theme === "dark" ? "dark" : widget?.theme === "auto" ? "light dark" : "light";
    return () => {
      root.style.background = previous.rootBg;
      document.body.style.background = previous.bodyBg;
      root.style.colorScheme = previous.scheme;
    };
  }, [widget?.theme]);

  // Measure the content, not the document (which is never shorter than the iframe).
  // A hidden or empty widget must give all the space back to the host page.
  useEffect(() => {
    const element = content.current;
    if (!embedded || !element) return;
    const send = () => window.parent.postMessage({ hcHeight: Math.ceil(element.getBoundingClientRect().height) }, "*");
    send();
    const observer = new ResizeObserver(send);
    observer.observe(element);
    return () => observer.disconnect();
  }, [embedded]);

  const hasTestimonials = !!widget?.testimonials?.length;

  useEffect(() => {
    if (!hasTestimonials || !id || counted.current === id) return;
    counted.current = id;
    // Supabase RPCs are lazy thenables. Consume them even for best-effort analytics.
    void Promise.resolve(supabase.rpc("increment_widget_impressions", { p_widget_id: id })).catch(() => undefined);
  }, [hasTestimonials, id]);

  if (!embedded && !isLoading && !hasTestimonials) {
    return <PublicNotice title={error ? "This widget could not load" : "This widget is unavailable"}
      message={error ? "Check your connection and reload this page." : "The widget is hidden or has no approved testimonials to show."} />;
  }

  return (
    <div ref={content}>
      {hasTestimonials && widget && (
        <WidgetDisplay
          layout={normalizeWidgetLayout(widget.type)}
          testimonials={widget.testimonials}
          theme={widget.theme}
          showRating={widget.show_rating !== false}
          showDate={widget.show_date === true}
          autoRotate={widget.auto_rotate !== false}
        />
      )}
    </div>
  );
}
