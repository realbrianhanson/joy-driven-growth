import { readQuote, type QuoteContent } from "@/lib/content";
import { maskName, type TestimonialRow } from "@/lib/testimonial";

export const THEMES = {
  evergreen: { label: "Evergreen", paper: "#0B392F", ink: "#FFFDF1", accent: "#FFCF56", secondary: "#BDDCD1" },
  ivory: { label: "Ivory", paper: "#FFF9E9", ink: "#103A33", accent: "#BE6907", secondary: "#445D59" },
  marigold: { label: "Marigold", paper: "#FFCC56", ink: "#163A30", accent: "#163A30", secondary: "#355144" },
};

export const SIZES = {
  square: { label: "Square", height: 1080 },
  portrait: { label: "Portrait", height: 1350 },
  story: { label: "Story", height: 1920 },
};

export type QuoteDesign = {
  theme: keyof typeof THEMES;
  size: keyof typeof SIZES;
  bold: boolean;
  showRating: boolean;
};
export const IMAGE_WIDTH = 1080;
export const MAX_EXCERPT = 320;

export function readDesign(value: unknown): QuoteDesign {
  const d = (value ?? {}) as Partial<QuoteDesign>;
  return {
    theme: d.theme === "ivory" || d.theme === "marigold" ? d.theme : "evergreen",
    size: d.size === "portrait" || d.size === "story" ? d.size : "square",
    bold: d.bold === true,
    showRating: d.showRating !== false,
  };
}

type Source = Pick<TestimonialRow, "author_name" | "display_preference" | "author_company" | "rating" | "status" | "consent_given" | "content">;

/** Require a single contiguous excerpt, even for old drafts reopened from the library. */
export function exactQuote(source: Source, excerpt: string): QuoteContent | null {
  const quote = excerpt.trim();
  if (source.status !== "approved" || !source.consent_given || !quote || !source.content?.includes(quote)) return null;
  return readQuote({
    quote,
    author: maskName(source.author_name, source.display_preference),
    company: source.display_preference === "anonymous" ? "" : source.author_company,
    rating: source.rating,
  });
}

/** Prefer a full sentence. Never silently cut through a word or add punctuation. */
export function initialExcerpt(content: string): string {
  const text = content.trim();
  if (text.length <= MAX_EXCERPT) return text;
  let start = 0;
  for (const boundary of text.matchAll(/[.!?。！？]+(?:[”"’])?(?=\s|$)/gu)) {
    const end = boundary.index + boundary[0].length;
    const sentence = text.slice(start, end).trim();
    if (sentence.length <= MAX_EXCERPT) return sentence;
    start = end;
  }
  return "";
}

/** A single very long word, URL or unspaced language can span multiple lines. */
export function wrapText(text: string, width: number, measure: (line: string) => number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.trim().split(/\s+/u)) {
    const candidate = line ? line + " " + word : word;
    if (measure(candidate) <= width) {
      line = candidate;
      continue;
    }
    if (line) lines.push(line);
    line = "";
    for (const char of word) {
      if (line && measure(line + char) > width) {
        lines.push(line);
        line = "";
      }
      line += char;
    }
  }
  if (line) lines.push(line);
  return lines;
}

const SANS = '"Inter Variable", Inter, sans-serif';
const SERIF = '"Instrument Serif", Georgia, serif';

/** Preview and exported PNG use precisely the same painted pixels. */
export function paintGraphic(ctx: CanvasRenderingContext2D, data: QuoteContent, design: QuoteDesign) {
  const palette = THEMES[design.theme];
  const width = IMAGE_WIDTH;
  const height = SIZES[design.size].height;
  const x = 94;
  const y = design.size === "story" ? 245 : 92;
  const textWidth = width - 2 * x;
  ctx.fillStyle = palette.paper;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = palette.accent;
  ctx.textBaseline = "alphabetic";
  ctx.font = '700 195px ' + SANS;
  ctx.fillText("“", x - 8, y + 150);

  if (data.rating && design.showRating) {
    const star = new Path2D("M12 2.5l2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 17.6l-5.9 3.1 1.2-6.6L2.5 9.5l6.6-.9L12 2.5z");
    for (let i = 0; i < data.rating; i++) {
      ctx.save();
      ctx.translate(width - x - 52 * (i + 1), y + 15);
      ctx.scale(2.2, 2.2);
      ctx.fill(star);
      ctx.restore();
    }
  }

  // Reserve the byline first, particularly for long names and international characters.
  const measure = (line: string) => ctx.measureText(line).width;
  const bylineWidth = textWidth - 105;
  function byline(text: string, size: number, weight: number, color: string) {
    if (!text) return [];
    ctx.font = weight + " " + size + "px " + SANS;
    let lines = wrapText(text, bylineWidth, measure);
    while (lines.length > 2 && size > 18) {
      size -= 2;
      ctx.font = weight + " " + size + "px " + SANS;
      lines = wrapText(text, bylineWidth, measure);
    }
    return lines.map((line) => ({ line, font: ctx.font, color, step: size * 1.35 }));
  }
  const credit = [
    ...byline(data.author, 36, 650, palette.ink),
    ...byline(data.company, 28, 450, palette.secondary),
  ];
  const base = height - y;
  const creditTop = base - credit.reduce((total, r) => total + r.step, 0);
  let cursor = creditTop;
  ctx.fillStyle = palette.accent;
  ctx.fillRect(x, cursor - 30, 84, 5);
  for (const row of credit) {
    ctx.fillStyle = row.color;
    ctx.font = row.font;
    cursor += row.step;
    ctx.fillText(row.line, x, cursor - 4);
  }

  // Three concentric arcs deliberately bleed off the right and lower edges.
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 5;
  ctx.globalAlpha = 0.7;
  for (const radius of [110, 145, 180]) {
    ctx.beginPath();
    ctx.arc(width, base + y * 0.55, radius, Math.PI, Math.PI * 1.5);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const start = y + 112;
  const available = creditTop - 84 - start;
  let fontSize = design.bold ? 98 : 122;
  const spacing = design.bold ? 1.18 : 1.15;
  let lines: string[];
  do {
    ctx.font = design.bold ? "650 " + fontSize + "px " + SANS : "italic 400 " + fontSize + "px " + SERIF;
    lines = wrapText(data.quote, textWidth - 22, measure);
    if (lines.length * fontSize * spacing <= available) break;
    fontSize -= 2;
  } while (fontSize >= 16);
  ctx.fillStyle = palette.ink;
  const step = fontSize * spacing;
  const top = start + (available - step * lines.length) / 2;
  lines.forEach((line, i) => ctx.fillText(line, x, top + i * step + fontSize * 0.88));
}
