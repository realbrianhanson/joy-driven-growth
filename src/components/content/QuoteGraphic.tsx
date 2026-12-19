import { useEffect, useRef, useState } from "react";
import { Check, Download, Loader2, Save, Star } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/shared/CopyButton";
import { flattenContent, type QuoteContent } from "@/lib/content";
import { slugify } from "@/lib/slug";
import { cn } from "@/lib/utils";
import { IMAGE_WIDTH, SIZES, THEMES, paintGraphic, readDesign, type QuoteDesign } from "./quote-design";

interface Props {
  data: QuoteContent;
  initialDesign?: unknown;
  onSave?: (design: QuoteDesign) => Promise<void>;
}

export function QuoteGraphic({ data, initialDesign, onSave }: Props) {
  const [design, setDesign] = useState(() => readDesign(initialDesign));
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedKey, setSavedKey] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const height = SIZES[design.size].height;
  const text = flattenContent("quote", data);
  const key = JSON.stringify([data, design]);
  const saved = savedKey === key;

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let cancelled = false;
    setReady(false);
    setFailed(false);
    async function draw() {
      const ctx = el.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable");
      if (document.fonts) {
        await Promise.allSettled([
          document.fonts.load('italic 400 100px "Instrument Serif"', data.quote),
          document.fonts.load('650 48px "Inter Variable"', text + "“"),
        ]);
      }
      if (cancelled) return;
      paintGraphic(ctx, data, design);
      setReady(true);
    }
    void draw().catch(() => {
      if (!cancelled) setFailed(true);
    });
    return () => { cancelled = true; };
  }, [data, design, text]);

  const download = () => {
    if (!canvas.current || !ready) return;
    try {
      const url = canvas.current.toDataURL("image/png");
      if (!url.startsWith("data:image/png")) throw new Error("PNG export failed");
      const link = document.createElement("a");
      link.download = `quote-${slugify(data.author) || "testimonial"}-${design.size}.png`;
      link.href = url;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch {
      toast.error("Couldn’t export this image. Try another browser or copy the quote.");
    }
  };

  const save = async () => {
    if (!onSave || saved || saving) return;
    setSaving(true);
    try {
      await onSave(design);
      setSavedKey(key);
      toast.success("Quote graphic saved to your library.");
    } catch {
      toast.error("Couldn’t save to your library. You can still download the image.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="Color theme" className="flex items-center gap-1">
          {(Object.keys(THEMES) as (keyof typeof THEMES)[]).map((theme) => (
            <button
              key={theme}
              type="button"
              aria-pressed={design.theme === theme}
              aria-label={THEMES[theme].label}
              title={THEMES[theme].label}
              onClick={() => setDesign({ ...design, theme })}
              className={cn("flex h-10 w-10 items-center justify-center rounded-full border", design.theme === theme ? "border-primary" : "border-transparent hover:border-border-hover")}
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full border border-black/10" style={{ background: THEMES[theme].paper, color: THEMES[theme].ink }}>
                {design.theme === theme && <Check className="h-4 w-4" aria-hidden="true" />}
              </span>
            </button>
          ))}
        </div>
        <select
          aria-label="Image size"
          value={design.size}
          onChange={(e) => setDesign({ ...design, size: e.target.value as QuoteDesign["size"] })}
          className="h-10 max-w-full rounded-lg border border-input bg-card px-3 text-sm font-medium"
        >
          {(Object.keys(SIZES) as (keyof typeof SIZES)[]).map((size) => (
            <option key={size} value={size}>{SIZES[size].label} · {IMAGE_WIDTH} × {SIZES[size].height}</option>
          ))}
        </select>
      </div>

      <div className="flex items-center justify-center overflow-hidden rounded-xl border border-border bg-background p-3 sm:p-4">
        {failed ? (
          <p role="alert" className="py-10 text-sm">Unable to draw the image in this browser. You can copy your quote below.</p>
        ) : (
          <canvas
            ref={canvas}
            role="img"
            aria-label={text}
            width={IMAGE_WIDTH}
            height={height}
            style={{ maxWidth: (450 * IMAGE_WIDTH) / height }}
            className="h-auto w-full rounded-sm shadow-md"
          />
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="Type style" className="inline-flex rounded-lg bg-muted p-1">
          {["Editorial", "Bold"].map((label, i) => (
            <button key={label} type="button" aria-pressed={design.bold === !!i}
              onClick={() => setDesign({ ...design, bold: !!i })}
              className={cn("rounded-md px-3 py-1.5 text-sm", design.bold === !!i ? "bg-card font-semibold shadow-sm" : "text-muted-foreground")}>
              {label}
            </button>
          ))}
        </div>
        {data.rating != null && (
          <Button type="button" variant="outline" aria-pressed={design.showRating} onClick={() => setDesign({ ...design, showRating: !design.showRating })}>
            <Star className={design.showRating ? "fill-gold text-gold-deep" : ""} />
            {design.showRating ? "Hide stars" : "Show stars"}
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
        <Button type="button" onClick={download} disabled={!ready} className="grow">
          <Download /> Download PNG
        </Button>
        {onSave && (
          <Button type="button" variant="outline" onClick={save} disabled={saving || saved} className="grow">
            {saving ? <Loader2 className="animate-spin" /> : saved ? <Check /> : <Save />}
            {saved ? "Saved" : "Save to library"}
          </Button>
        )}
        <CopyButton text={text} label="Copy quote" variant="ghost" size="default" className="grow" />
      </div>
    </div>
  );
}
