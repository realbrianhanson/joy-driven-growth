import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PublicForm from "@/pages/PublicForm";
import AiInterview from "@/pages/AiInterview";
import { useMediaRecorder } from "@/hooks/use-media-recorder";
import { loadDraft } from "../drafts";

const { invoke, upload, formBySlug } = vi.hoisted(() => ({
  invoke: vi.fn(),
  upload: vi.fn(),
  formBySlug: vi.fn(),
}));

vi.mock("@/hooks/use-forms", () => ({ useFormBySlug: formBySlug }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: { invoke },
    rpc: async () => ({ data: "Example Studio" }),
    storage: { from: () => ({ upload, getPublicUrl: (path: string) => ({ data: { publicUrl: `https://example.org/${path}` } }) }) },
  },
}));

const sample = {
  id: "form-1",
  slug: "sample",
  name: "Example Studio",
  collect_text: true,
  collect_audio: true,
  collect_video: true,
  require_rating: true,
  incentive_enabled: true,
  incentive_value: "THANKS",
  custom_questions: {
    ai_enabled: true,
    settings: { welcome_enabled: false, confetti_enabled: false, review_platform: "google", review_url: "https://example.org/review" },
  },
};
const accepted = { data: { ok: true, testimonial: { id: "saved" } } };
const written = "The session made my next step clear.";
const field = (name: RegExp, value: string) => fireEvent.change(screen.getByLabelText(name), { target: { value } });
const button = (name: string) => fireEvent.click(name === "Send answer" ? screen.getByLabelText(name) : screen.getByText(name));
const radio = (name: RegExp) => fireEvent.click(screen.getByLabelText(name));
const next = () => button("Continue");

function openForm(ai = false) {
  const client = new QueryClient();
  client.setQueryData(["form-owner-company", "sample"], "Example Studio");
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[ai ? "/collect/sample/ai" : "/collect/sample"]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route path="/collect/:slug" element={<PublicForm />} />
          <Route path="/collect/:slug/ai" element={<AiInterview />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal("crypto", { randomUUID: () => "test-file" });
  vi.stubGlobal("URL", class extends URL {
    static createObjectURL = () => "blob:test";
    static revokeObjectURL = vi.fn();
  });
  formBySlug.mockReturnValue({ data: sample });
  invoke.mockResolvedValue(accepted);
  upload.mockResolvedValue({ error: null });
});

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe("Client collection", { timeout: 15000 }, () => {
  it("validates, previews, rechecks consent after editing and allows every rating to review", async () => {
    openForm();
    next();
    expect(screen.getByRole("alert")).toHaveTextContent("Choose a star");
    radio(/2 stars/);
    next();
    field(/Your testimonial/, written);
    next();
    field(/Your name/, "Avery Example");
    field(/Job title/, "Owner");
    field(/Email/, "avery@example.org");
    radio(/Keep me anonymous/);
    next();
    expect(screen.getByText("Anonymous")).toBeInTheDocument();
    expect(screen.getByText(written)).toBeInTheDocument();
    expect(JSON.stringify(sessionStorage)).not.toMatch(/Avery|Owner|example.org/);
    fireEvent.click(screen.getByRole("checkbox"));
    button("Edit story");
    next();
    next();
    button("Send testimonial");
    expect(invoke).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("permission");
    fireEvent.click(screen.getByRole("checkbox"));
    button("Send testimonial");
    expect(await screen.findByRole("link", { name: "Open Google" })).toHaveAttribute("href", "https://example.org/review");
    expect(invoke).toHaveBeenCalledWith("submit-testimonial", {
      body: expect.objectContaining({ source: "form", content: written, display_preference: "anonymous", rating: 2, consent_given: true, consent_text: expect.stringContaining("without my name"), author_title: undefined }),
    });
    expect(loadDraft("form-1")).toEqual({});
  });

  it("keeps audio and video separate and retries a failed submission without re-uploading", async () => {
    invoke.mockResolvedValueOnce({ data: null });
    openForm();
    radio(/4 stars/);
    radio(/Record a video/);
    next();
    const video = new File(["video"], "clip.mp4", { type: "video/mp4" });
    fireEvent.change(screen.getByLabelText("Upload a video file instead"), { target: { files: [video] } });
    next();
    button("Back");
    expect(screen.getByText("Using clip.mp4")).toBeInTheDocument();
    button("Back");
    radio(/Record your voice/);
    next();
    next();
    expect(screen.getByRole("alert")).toHaveTextContent("upload your audio");
    const audio = new File(["audio"], "voice.m4a", { type: "audio/mp4" });
    fireEvent.change(screen.getByLabelText("Upload an audio file instead"), { target: { files: [audio] } });
    next();
    field(/Your name/, "Avery");
    radio(/Hide my name and photo/);
    next();
    fireEvent.click(screen.getByRole("checkbox", { name: /I give/ }));
    button("Send testimonial");
    expect(upload).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("checkbox", { name: /I understand/ }));
    button("Send testimonial");
    expect(await screen.findByRole("alert")).toHaveTextContent(/try again/i);
    button("Send testimonial");
    expect(await screen.findByText("Thank you")).toBeInTheDocument();
    expect(upload).toHaveBeenCalledTimes(1);
    expect(upload).toHaveBeenCalledWith("submissions/sample/test-file.m4a", audio, { contentType: "audio/mp4", upsert: false });
    expect(invoke.mock.calls[1][1].body).toMatchObject({ type: "audio", video_url: undefined, audio_url: expect.stringContaining(".m4a") });
  });

  it("retains a failed answer and submits only the edited interview draft, with rating and consent", async () => {
    invoke.mockResolvedValueOnce({ data: { error: "unavailable" } })
      .mockResolvedValueOnce({ data: { complete: true, testimonial: "The AI draft is editable.", pull_quote: "Something else" } });
    openForm(true);
    radio(/5 stars/);
    next();
    field(/Your answer/, "This is my reply.");
    button("Send answer");
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Your answer" })).toHaveValue("This is my reply.");
    button("Send answer");
    expect(await screen.findByRole("textbox", { name: "Your draft" })).toHaveValue("The AI draft is editable.");
    expect(invoke.mock.calls[0]).toEqual(invoke.mock.calls[1]);
    field(/Your draft/, written);
    next();
    field(/Your name/, "Avery");
    next();
    fireEvent.click(screen.getByRole("checkbox"));
    button("Send testimonial");
    expect(await screen.findByText("THANKS")).toBeInTheDocument();
    const payload = invoke.mock.calls[2][1].body;
    expect(payload).toMatchObject({ content: written, rating: 5, type: "text", source: "ai_interview", consent_given: true, developed_content: written });
    expect(payload).not.toHaveProperty("developed_pull_quote");
    expect(payload).not.toHaveProperty("messages");
  });

  it("lets a client finish with their own words during AI downtime", async () => {
    invoke.mockResolvedValueOnce({ data: { error: "unavailable" } });
    openForm(true);
    radio(/5 stars/);
    next();
    field(/Your answer/, written);
    button("Send answer");
    fireEvent.click(await screen.findByRole("button", { name: "Edit my answers without AI" }));
    expect(screen.getByRole("textbox", { name: "Your draft" })).toHaveValue(written);
    next();
    expect(screen.getByRole("heading", { name: "About you" })).toBeInTheDocument();
  });

  it("stops a late camera permission grant when a client has already moved on", async () => {
    const stop = vi.fn();
    const getUserMedia = vi.fn().mockResolvedValue({ getTracks: () => [{ stop }] });
    vi.stubGlobal("MediaRecorder", class {});
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
    const { result, unmount } = renderHook(() => useMediaRecorder({ kind: "video" }));
    let request!: Promise<boolean>;
    act(() => { request = result.current.enable(); });
    unmount();
    expect(await request).toBe(false);
    expect(stop).toHaveBeenCalledTimes(1);
  });
});
