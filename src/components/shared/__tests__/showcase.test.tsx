import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QuoteCard, type PublicTestimonial } from "../QuoteCard";
import { WidgetRenderer } from "../WidgetRenderer";
import { WallView } from "@/pages/PublicWall";
import { TestimonialPicker, toPublicTestimonial } from "../TestimonialPicker";
import type { TestimonialRow } from "@/lib/testimonial";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/hooks/use-testimonials", () => ({ useTestimonials: vi.fn() }));

const first: PublicTestimonial = {
  id: "one", author_name: "Alex Smith", author_title: "Founder", author_company: "Example",
  author_avatar: "photo.png", content: "More time for clients", rating: 4, type: "text",
};
const second: PublicTestimonial = {
  ...first, id: "two", author_name: "Jamie Lee", content: "Faster appointments", type: "audio", audio_url: "recording.webm",
};
const stories = [first, second];

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Publishing testimonials", () => {
  it("keeps anonymous author details out of both the preview and public card", () => {
    const entry = { ...first, display_preference: "anonymous" };
    const preview = toPublicTestimonial(entry as TestimonialRow);
    expect(preview).toMatchObject({ author_name: "Anonymous", author_avatar: null, author_title: null, author_company: null });
    const { container } = render(<QuoteCard testimonial={entry} />);
    expect(screen.getByText("Anonymous")).toBeVisible();
    expect(container).not.toHaveTextContent(/Alex|Founder|Example/);
    expect(container.querySelector("img")).toBeNull();
  });

  it("can reveal long stories and suppress the rating", () => {
    render(<QuoteCard testimonial={{ ...first, content: "Detailed experience. ".repeat(40) }} showRating={false} />);
    expect(screen.queryByLabelText("4 out of 5 stars")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Read full story" }));
    expect(screen.getByRole("button", { name: "Show less" })).toHaveAttribute("aria-expanded", "true");
  });

  it("does not rotate away from a recording or hijack its arrow keys", () => {
    vi.useFakeTimers();
    const { container } = render(<WidgetRenderer layout="carousel" testimonials={stories} />);
    act(() => { vi.advanceTimersByTime(7100); });
    const audio = container.querySelector("audio")!;
    fireEvent.play(audio);
    fireEvent.keyDown(audio, { key: "ArrowRight" });
    act(() => { vi.advanceTimersByTime(15000); });
    expect(screen.getByText("Jamie Lee")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Resume automatic rotation" }));
    act(() => { vi.advanceTimersByTime(7100); });
    expect(screen.getByText("Alex Smith")).toBeVisible();
  });

  it("supports both directions of manual carousel navigation", () => {
    render(<WidgetRenderer layout="carousel" testimonials={stories} autoRotate={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Previous testimonial" }));
    expect(screen.getByText("Jamie Lee")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Next testimonial" }));
    expect(screen.getByText("Alex Smith")).toBeVisible();
  });

  it("combines format and text filters and recovers from no matches", () => {
    render(<WallView preview wall={{
      id: "wall", slug: "wall", name: "Feedback", logo_url: null, layout: "grid", columns: 3,
      header_title: null, header_subtitle: null, accent_color: null, background_color: null,
      testimonials: [...stories, ...Array.from({ length: 4 }, (_, i) => ({ ...first, id: String(i) }))],
    }} />);
    fireEvent.click(screen.getByRole("button", { name: "Audio" }));
    expect(screen.getAllByRole("figure")).toHaveLength(1);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "clients" } });
    expect(screen.queryAllByRole("figure")).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getAllByRole("figure")).toHaveLength(6);
  });

  it("reorders approved stories and replaces a single selection", () => {
    function Picker({ single }: { single?: boolean }) {
      const [selected, setSelected] = useState(single ? ["one"] : ["one", "two"]);
      return <>
        <TestimonialPicker approved={stories as TestimonialRow[]} selected={selected} onChange={setSelected} single={single} isLoading={false} />
        <output>{selected.join(",")}</output>
      </>;
    }
    const view = render(<Picker />);
    fireEvent.click(screen.getByRole("button", { name: "Edit order" }));
    fireEvent.click(screen.getByRole("button", { name: "Move Alex Smith down" }));
    expect(screen.getByText("two,one")).toBeVisible();
    view.rerender(<Picker key="new" single />);
    fireEvent.click(screen.getAllByRole("checkbox")[1]);
    expect(screen.getByText("two")).toBeVisible();
  });
});
