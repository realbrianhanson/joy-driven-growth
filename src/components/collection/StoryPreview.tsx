import { useEffect, useState } from "react";
import { PenLine, Quote } from "lucide-react";
import { Stars } from "@/components/shared/Stars";
import { maskName } from "@/lib/testimonial";
import type { DisplayPreference } from "@/lib/consent";
import type { MediaKind } from "@/lib/media";

interface PreviewProps {
  media: Blob | null;
  format: "text" | MediaKind;
  text: string;
  rating: number;
  author: string;
  role: string;
  photo: string | null;
  preference: DisplayPreference;
  onEdit: () => void;
}

export function StoryPreview({ text, media, format, rating, author, role, photo, preference, onEdit }: PreviewProps) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!media) return;
    const src = URL.createObjectURL(media);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [media]);

  return (
    <section className="mt-6 space-y-4 rounded-2xl border border-border-subtle bg-background p-4 sm:p-5" aria-label="Your testimonial preview">
      <div className="flex items-center justify-between gap-3">
        {rating ? <Stars rating={rating} size="lg" /> : <Quote className="h-6 w-6 text-gold-deep" aria-hidden="true" />}
        <button type="button" className="inline-flex items-center gap-1.5 py-1 text-sm font-medium hover:underline" onClick={onEdit}>
          <PenLine className="h-4 w-4" /> Edit story
        </button>
      </div>
      {url && format === "audio" && <audio controls src={url} className="w-full" />}
      {url && format === "video" && <video controls playsInline src={url} className="max-h-56 w-full rounded-xl bg-black" />}
      {text && <blockquote className="max-h-56 overflow-y-auto whitespace-pre-wrap text-base leading-relaxed scrollbar-thin">{text}</blockquote>}
      <div className="flex items-center gap-3">
        {photo && preference !== "anonymous" && <img src={photo} alt="" className="h-10 w-10 rounded-full object-cover" />}
        <div>
          <p className="text-sm font-semibold">{maskName(author, preference)}</p>
          {role && preference === "full" && <p className="text-sm text-muted-foreground">{role}</p>}
        </div>
      </div>
    </section>
  );
}
