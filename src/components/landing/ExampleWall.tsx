import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Stars } from "@/components/shared/Stars";

export const examples = [
  {
    name: "Sophie M.",
    role: "Ceramic artist",
    quote: "My pottery classes used to fill by word of mouth. Now people book right from my website.",
  },
  {
    name: "Andre J.",
    role: "Design studio owner",
    quote: "Every new inquiry lands in one place. I can finally see who needs a call back.",
  },
  {
    name: "Hana K.",
    role: "Florist",
    quote: "Brides used to ask what we could do. Now they send us photos from our own portfolio.",
  },
];

export function Portrait({ index, className = "" }: { index: number; className?: string }) {
  // Crop an individual portrait from the single, preloaded photo strip.
  return (
    <span
      className={`story-photo ${className}`}
      aria-hidden="true"
      style={{ backgroundPosition: `${index * 50}% 15%` }}
    />
  );
}

/** All illustrations are fictional client stories, clearly marked as examples. */
export function ExampleWall() {
  const [index, setIndex] = useState(0);
  const move = (n: number) => setIndex((i) => (i + n + examples.length) % examples.length);
  return (
    <figure className="story-deck" aria-label="Example testimonials" aria-roledescription="carousel">
      <div className="story-stack">
        <svg viewBox="0 0 72 78" className="story-rays" fill="none" aria-hidden="true">
          <path
            d="M9 37C9 26 13 12 18 4M29 47C34 39 46 27 56 22M39 66Q51 60 68 61"
            stroke="#eca420"
            strokeWidth={6}
            strokeLinecap="round"
          />
        </svg>
        {examples.map((example, i) => {
          const offset = (i - index + 3) % 3;
          const current = !offset;
          return (
            <div className={`story-card story-offset-${offset}`} key={example.name} aria-hidden={!current}>
              <Portrait index={i} />
              <div className="story-copy">
                <div className="flex items-center justify-between">
                  <Stars rating={5} size="md" color="#ed9d14" />
                  <span className="text-[max(10px,2.15cqw)] font-medium text-muted-foreground">Sample</span>
                </div>
                <blockquote>“{example.quote}”</blockquote>
                <div className="story-name">
                  <strong>{example.name}</strong>
                  <span>{example.role}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <figcaption className="story-controls">
        <button type="button" aria-label="Previous example" onClick={() => move(-1)}>
          <ArrowLeft size={18} />
        </button>
        <span aria-live="polite" aria-atomic="true">
          Example {index + 1} of 3
          <span className="sr-only">
            . {examples[index].name} says {examples[index].quote}
          </span>
        </span>
        <button type="button" aria-label="Next example" onClick={() => move(1)}>
          <ArrowRight size={18} />
        </button>
      </figcaption>
    </figure>
  );
}
