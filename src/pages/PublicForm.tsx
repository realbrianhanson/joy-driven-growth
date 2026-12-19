import { forwardRef, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import confetti from "canvas-confetti";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  ExternalLink,
  Loader2,
  MessageCircle,
  Mic,
  PenLine,
  Quote,
  ShieldCheck,
  Video,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { useFormBySlug } from "@/hooks/use-forms";
import { MediaCapture } from "@/components/testimonials/MediaCapture";
import { StarInput } from "@/components/shared/Stars";
import { CopyButton } from "@/components/shared/CopyButton";
import { CollectionShell } from "@/components/collection/CollectionShell";
import { InterviewChat, type Interview } from "@/components/collection/InterviewChat";
import { StoryPreview } from "@/components/collection/StoryPreview";
import { loadDraft, saveDraft } from "@/components/collection/drafts";
import { PublicNotice } from "@/components/shared/PublicNotice";
import { DEFAULT_CONSENT_TEMPLATE, DISPLAY_PREFERENCE_OPTIONS, renderConsentText, type DisplayPreference } from "@/lib/consent";
import {
  answersByQuestion,
  composeStory,
  firstMissingPrompt,
  parseFormConfig,
  readFunctionErrorCode,
  submitErrorMessage,
} from "@/lib/form-config";
import { contentTypeFor, extensionForMime, MAX_PHOTO_BYTES, resizeImageToSquare } from "@/lib/media";
import { readableTextColor, roleLine, safeHex } from "@/lib/format";
import { maskName } from "@/lib/testimonial";
import { cn } from "@/lib/utils";

type Step = "welcome" | "rate" | "story" | "about" | "permission" | "sending" | "done";
type Format = "text" | "video" | "audio" | "ai";
const steps: Step[] = ["rate", "story", "about", "permission"];
const stepLabels = ["Rating", "Story", "About you", "Review"];
type PublishedForm = NonNullable<ReturnType<typeof useFormBySlug>["data"]>;

const MIN_TEXT_LENGTH = 15;
const RECORDING_NOTICE = "I understand that people may recognize me from my recording even though my name and photo are hidden.";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

class UploadError extends Error {}

export default function PublicForm({ interview = false }: { interview?: boolean }) {
  const { slug = "" } = useParams<{ slug: string }>();
  const { data: form, isLoading, error } = useFormBySlug(slug);

  const { data: ownerCompany } = useQuery({
    queryKey: ["form-owner-company", slug],
    enabled: !!slug,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_form_owner_company", { p_slug: slug });
      if (error) return null;
      return (data as string | null) ?? null;
    },
  });

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4" role="status" aria-label="Loading">
        <div className="w-full max-w-xl space-y-4">
          <Skeleton className="mx-auto h-10 w-40" />
          <Skeleton className="h-72 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <PublicNotice
        tone="error"
        title="This form did not load"
        message="Check your connection, then try again."
        action={<Button onClick={() => window.location.reload()}>Try again</Button>}
      />
    );
  }

  if (!form) {
    return (
      <PublicNotice
        title="This form is not available"
        message="It may have been closed or the link may be wrong. Ask the person who sent it for a new link."
      />
    );
  }

  if (interview && !parseFormConfig(form.custom_questions).aiEnabled) {
    return (
      <PublicNotice
        title="This interview is not available"
        message="The guided interview is turned off for this form."
        action={<Button asChild><Link to={`/collect/${slug}`}>Open the regular form</Link></Button>}
      />
    );
  }

  return <ResponseForm key={form.id} form={form} ownerCompany={ownerCompany} interview={interview} />;
}

function ResponseForm({ form, ownerCompany, interview }: { form: PublishedForm; ownerCompany?: string | null; interview: boolean }) {
  const { slug } = form;
  const config = useMemo(() => parseFormConfig(form.custom_questions), [form.custom_questions]);
  const [draft] = useState(() => loadDraft(form.id));
  const formats = useMemo<Format[]>(() => {
    const list: Format[] = [];
    if (form.collect_text) list.push("text");
    if (form.collect_video) list.push("video");
    if (form.collect_audio) list.push("audio");
    if (config.aiEnabled) list.push("ai");
    return list.length > 0 ? list : ["text"];
  }, [form, config.aiEnabled]);

  const [step, setStep] = useState<Step>(config.welcomeEnabled && !interview ? "welcome" : "rate");
  const [choice, setChoice] = useState<Format>(interview ? "ai" : formats[0]);
  const format = formats.includes(choice) ? choice : formats[0];
  const [chat, setChat] = useState<Interview>({
    messages: [], input: "", draft: draft.interviewText ?? null, editing: draft.interviewText != null,
  });
  const [rating, setRating] = useState(draft.rating ?? 0);
  const [answers, setAnswers] = useState<Record<string, string>>(draft.answers ?? {});
  const [freeText, setFreeText] = useState(draft.freeText ?? "");
  const [note, setNote] = useState(draft.note ?? "");
  const [recordings, setRecordings] = useState<{ video?: Blob | null; audio?: Blob | null }>({});
  const isRecording = format === "video" || format === "audio";
  const media = isRecording ? recordings[format] ?? null : null;
  const [authorName, setAuthorName] = useState("");
  const [authorEmail, setAuthorEmail] = useState("");
  const [authorTitle, setAuthorTitle] = useState("");
  const [authorCompany, setAuthorCompany] = useState("");
  const [preparingPhoto, setPreparingPhoto] = useState(false);
  const [acceptedRecording, setAcceptedRecording] = useState(false);
  const uploaded = useRef(new WeakMap<Blob, string>());
  const sending = useRef(false);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [acceptedConsent, setAcceptedConsent] = useState<string | null>(null);
  const [displayPreference, setDisplayPreference] = useState<DisplayPreference>("full");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showProblems, setShowProblems] = useState(false);
  const [sendingLabel, setSendingLabel] = useState("Sending your testimonial");

  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    saveDraft(form.id, slug, step === "done" ? null : { rating, answers, freeText, note, interviewText: chat.draft });
  }, [form.id, slug, step, rating, answers, freeText, note, chat.draft]);

  // Move focus and scroll to the top of each new step.
  useEffect(() => {
    window.scrollTo({ top: 0 });
    headingRef.current?.focus({ preventScroll: true });
    setShowProblems(false);
  }, [step, chat.editing]);

  useEffect(
    () => () => {
      if (photoUrl) URL.revokeObjectURL(photoUrl);
    },
    [photoUrl],
  );

  useEffect(() => {
    const previous = document.title;
    document.title = `Share your experience with ${ownerCompany || form.name}`;
    return () => { document.title = previous; };
  }, [form, ownerCompany]);

  const company = ownerCompany?.trim() || form.name;
  const brand = safeHex(form.primary_color, "#105341");
  const brandText = readableTextColor(brand);
  const brandButton = { backgroundColor: brand, color: brandText };
  const preference = config.nameDisplayEnabled ? displayPreference : "full";
  // Keep custom wording intact. The default should never ask to show a hidden name.
  const template = config.consentText === DEFAULT_CONSENT_TEMPLATE && preference !== "full"
    ? DEFAULT_CONSENT_TEMPLATE.replace(
        "with my name, photo, job title and company",
        preference === "anonymous"
          ? "without my name, profile photo, job title or company"
          : "with my first name, last initial and any photo I provide",
      )
    : config.consentText;
  const consentText = renderConsentText(template, ownerCompany);
  const consentChecked = acceptedConsent === consentText;
  const confirmRecording = isRecording && preference === "anonymous";
  const permissionRecord = confirmRecording ? `${RECORDING_NOTICE}\n\n${consentText}` : consentText;
  const prompts = config.prompts;
  const guided = prompts.length > 0;
  const lowRating = rating > 0 && rating <= 3;

  const isLast = step === "permission";
  const story = format === "ai" ? chat.draft?.trim() ?? "" : guided ? composeStory(prompts, answers) : freeText.trim();
  const missingPrompt = format === "text" && guided ? firstMissingPrompt(prompts, answers) : null;
  const emailInvalid = authorEmail.trim().length > 0 && !EMAIL_PATTERN.test(authorEmail.trim());

  const problem: string | null = (() => {
    if (step === "rate") {
      return form.require_rating && rating === 0 ? "Choose a star rating to continue." : null;
    }
    if (step === "story") {
      if (isRecording) return media ? null : `Record or upload your ${format} to continue.`;
      if (missingPrompt) return "Answer the questions marked required.";
      if (story.length < MIN_TEXT_LENGTH) return `Write at least ${MIN_TEXT_LENGTH} characters to continue.`;
      if (story.length > 4000) return "That is over 4,000 characters. Trim it a little.";
      return null;
    }
    if (step === "about") {
      if (!authorName.trim()) return "Enter your name to continue.";
      if (emailInvalid) return "That email address does not look right.";
      if (preparingPhoto) return "Please wait while your photo is prepared.";
      if (form.require_photo && preference !== "anonymous" && !photo) return "Add a photo to continue.";
      return null;
    }
    if (step === "permission") {
      if (config.consentEnabled && permissionRecord.length > 2000) return "The permission statement is too long. Ask the person who sent this form to shorten it.";
      if (confirmRecording && !acceptedRecording) return "Confirm that you’re comfortable sharing the recording.";
      return config.consentEnabled && !consentChecked ? "Check the permission box before sending." : null;
    }
    return null;
  })();

  const goTo = (next: Step) => {
    setSubmitError(null);
    setAcceptedConsent(null);
    setAcceptedRecording(false);
    setStep(next);
  };

  const goBack = () => {
    const index = steps.indexOf(step);
    if (index <= 0) goTo(config.welcomeEnabled ? "welcome" : "rate");
    else goTo(steps[index - 1]);
  };

  const upload = async (file: Blob, path: string, contentType: string): Promise<string> => {
    // A retry after an interrupted submission must reuse already uploaded files.
    const existing = uploaded.current.get(file);
    if (existing) return existing;
    const { error: uploadError } = await supabase.storage.from("videos").upload(path, file, { contentType, upsert: false });
    if (uploadError) throw new UploadError(uploadError.message);
    const url = supabase.storage.from("videos").getPublicUrl(path).data.publicUrl;
    uploaded.current.set(file, url);
    return url;
  };

  const handleSubmit = async () => {
    if (sending.current) return;
    sending.current = true;
    const returnTo = step;
    setSubmitError(null);
    setStep("sending");
    try {
      let video_url: string | undefined;
      let audio_url: string | undefined;
      let author_avatar: string | undefined;

      if (isRecording && media) {
        setSendingLabel(format === "video" ? "Uploading your video" : "Uploading your recording");
        const ext = extensionForMime(media.type, format);
        const url = await upload(media, `submissions/${slug}/${crypto.randomUUID()}.${ext}`, contentTypeFor(media.type, format));
        if (format === "video") video_url = url;
        else audio_url = url;
      }

      if (photo && preference !== "anonymous") {
        setSendingLabel("Uploading your photo");
        author_avatar = await upload(photo, `submissions/${slug}/${crypto.randomUUID()}.jpg`, "image/jpeg");
      }

      setSendingLabel("Sending your testimonial");
      const content = isRecording ? note.trim() || undefined : story;
      const { data, error: invokeError } = await supabase.functions.invoke("submit-testimonial", {
        body: {
          form_slug: slug,
          content,
          rating: rating >= 1 && rating <= 5 ? rating : undefined,
          author_name: authorName.trim(),
          author_email: authorEmail.trim() || undefined,
          author_title: preference === "full" ? authorTitle.trim() || undefined : undefined,
          author_company: preference === "full" ? authorCompany.trim() || undefined : undefined,
          author_avatar,
          type: isRecording ? format : "text",
          video_url,
          audio_url,
          custom_fields: format === "text" && guided ? answersByQuestion(prompts, answers) : {},
          source: format === "ai" ? "ai_interview" : "form",
          already_developed: format === "ai",
          developed_content: format === "ai" ? story : undefined,
          consent_given: config.consentEnabled ? consentChecked : false,
          consent_text: config.consentEnabled ? permissionRecord : undefined,
          display_preference: preference,
        },
      });
      if (invokeError) throw invokeError;
      if (!data?.ok || !data.testimonial?.id) {
        setSubmitError(submitErrorMessage(data?.error));
        setStep(returnTo);
        return;
      }

      setStep("done");

      const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      if (config.confettiEnabled && !reducedMotion && !lowRating) {
        setTimeout(() => {
          void confetti({ particleCount: 70, spread: 62, origin: { y: 0.55 }, colors: [brand, "#C0902A", "#E9D9A6", "#1A1714"] });
        }, 250);
      }
    } catch (err) {
      if (err instanceof UploadError) {
        setSubmitError("Your file did not upload. Check your connection and try again. A shorter recording uploads faster.");
      } else {
        setSubmitError(submitErrorMessage(await readFunctionErrorCode(err)));
      }
      setStep(returnTo);
    } finally {
      sending.current = false;
    }
  };

  const handleNext = () => {
    if (problem) {
      setShowProblems(true);
      return;
    }
    if (isLast) {
      void handleSubmit();
      return;
    }
    goTo(steps[steps.indexOf(step) + 1]);
  };

  const handlePhoto = async (file: File | undefined) => {
    if (!file) return;
    setPhotoError(null);
    if (!file.type.startsWith("image/")) {
      setPhotoError("Choose a photo (JPG or PNG).");
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setPhotoError("That photo is larger than 8 MB. Choose a smaller one.");
      return;
    }
    setPreparingPhoto(true);
    try {
      const resized = await resizeImageToSquare(file);
      setPhoto(resized);
      setPhotoUrl(URL.createObjectURL(resized));
    } catch {
      setPhotoError("That photo could not be read. Try a different one.");
    } finally {
      setPreparingPhoto(false);
    }
  };

  const removePhoto = () => {
    setPhoto(null);
    setPhotoUrl(null);
    setPhotoError(null);
  };

  const footer = (
    <div className="mt-8">
      {(submitError || (showProblems && problem)) && (
        <p role="alert" className="mb-4 rounded-lg border border-destructive/25 bg-destructive-light px-3.5 py-2.5 text-sm text-destructive">
          {(showProblems && problem) || submitError}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {(step !== "rate" || config.welcomeEnabled) && (
          <Button type="button" variant="ghost" className="px-2" onClick={goBack}>
            <ArrowLeft /> Back
          </Button>
        )}
        <Button
          type="button"
          size="lg"
          onClick={handleNext}
          className="ml-auto min-w-[9rem] px-4 transition hover:brightness-95 sm:px-6"
          disabled={preparingPhoto}
          style={brandButton}
        >
          {isLast ? "Send testimonial" : "Continue"}
          {!isLast && <ArrowRight className="ml-1.5" />}
        </Button>
      </div>
    </div>
  );

  return (
    <CollectionShell company={company} brand={brand} logo={form.logo_url} steps={stepLabels} current={steps.indexOf(step)}>
      {step === "welcome" && (
        <div className="animate-fade-in py-3 text-center sm:py-6">
          <span className="mx-auto mb-6 flex h-16 w-16 -rotate-6 items-center justify-center rounded-[1.4rem] bg-gold-light text-gold-deep">
            <Quote aria-hidden="true" className="h-8 w-8 fill-current" />
          </span>
          <h1 ref={headingRef} tabIndex={-1} className="display outline-none text-[2.5rem] text-foreground text-balance sm:text-[3rem]">
            {form.welcome_title?.trim() || "Share your experience"}
          </h1>
          <p className="mx-auto mt-3 max-w-md text-base text-muted-foreground text-pretty">
            {form.welcome_message?.trim() || `Tell ${company} how it went. Your words help other people decide.`}
          </p>
          <Button type="button" size="lg" className="mt-8 w-full sm:w-auto sm:min-w-[14rem]" style={brandButton} onClick={() => setStep("rate")}>
            Get started <ArrowRight className="ml-1.5" />
          </Button>
          <p className="mt-4 flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" /> You’ll review your story before sending.
          </p>
        </div>
      )}

      {step === "rate" && (
        <div className="animate-fade-in">
          <StepHeading ref={headingRef} title={`How was your experience with ${company}?`} />
          <div className="mt-6">
            <StarInput value={rating} onChange={setRating} label="Your rating" />
            <p className="mt-2 text-center text-sm text-muted-foreground" aria-live="polite">
              {rating === 0
                ? form.require_rating
                  ? "Tap a star to rate."
                  : "Optional. Tap a star to rate."
                : ["", "Poor", "Fair", "Good", "Very good", "Excellent"][rating]}
            </p>
          </div>

          {!form.require_rating && rating > 0 && (
            <button type="button" className="mx-auto mt-1 block p-1 text-sm underline" onClick={() => setRating(0)}>Clear rating</button>
          )}

          {formats.length > 1 && (
            <fieldset className="mt-6 min-w-0">
              <legend className="mb-3 text-sm font-medium text-foreground">How would you like to share it?</legend>
              <div className="grid gap-2.5" role="radiogroup" aria-label="How would you like to share it?">
                {formats.includes("text") && (
                  <FormatOption icon={PenLine} label="Write it" hint="Type your answers" selected={format === "text"} onSelect={() => setChoice("text")} brand={brand} />
                )}
                {formats.includes("video") && (
                  <FormatOption icon={Video} label="Record a video" hint={`Up to ${config.videoMaxLength} seconds, from this device`} selected={format === "video"} onSelect={() => setChoice("video")} brand={brand} />
                )}
                {formats.includes("audio") && (
                  <FormatOption icon={Mic} label="Record your voice" hint={`Up to ${config.videoMaxLength} seconds, no camera`} selected={format === "audio"} onSelect={() => setChoice("audio")} brand={brand} />
                )}
                {config.aiEnabled && (
                  <FormatOption icon={MessageCircle} label="Guided interview" hint="Answer a few AI questions, then edit your draft" selected={format === "ai"} onSelect={() => setChoice("ai")} brand={brand} />
                )}
              </div>
            </fieldset>
          )}
          {footer}
        </div>
      )}

      {step === "story" && format === "ai" && (
        <div className="animate-fade-in">
          {chat.editing ? (
            <>
              <StepHeading ref={headingRef} title="Make it sound like you" hint="Read through your story and change anything that doesn’t feel right." />
              <label htmlFor="interview-draft" className="sr-only">Your draft</label>
              <Textarea id="interview-draft" value={chat.draft ?? ""} rows={8} className="mt-5" onChange={(e) => setChat({ ...chat, draft: e.target.value })} />
              <StoryLength text={story} />
              {chat.messages.length > 0 && (
                <Button type="button" variant="link" className="px-0" onClick={() => setChat({ ...chat, editing: false })}>
                  <MessageCircle /> Back to chat
                </Button>
              )}
              {footer}
            </>
          ) : (
            <>
              <StepHeading ref={headingRef} title="A quick guided interview" hint="An AI assistant will use your replies to draft a testimonial. Leave out private details. You get the final edit." />
              <InterviewChat slug={slug} company={company} value={chat} onChange={setChat} onBack={goBack} buttonStyle={brandButton} />
            </>
          )}
        </div>
      )}

      {step === "story" && format !== "ai" && (
        <div className="animate-fade-in">
          <StepHeading
            ref={headingRef}
            title={format === "text" ? "Tell us about it" : format === "video" ? "Record your video" : "Record your voice"}
            hint={
              lowRating
                ? "What worked for you? What could have been better?"
                : format === "text"
                  ? "Write the way you talk. Specific details beat polished sentences."
                  : "Relax and speak naturally, like you are telling a friend."
            }
          />

          {format === "text" && guided && (
            <div className="mt-6 space-y-6">
              {prompts.map((q) => (
                <PromptField
                  key={q.id}
                  label={q.question}
                  hint={q.helpText}
                  required={!!q.required}
                  invalid={showProblems && !!q.required && !(answers[q.id] ?? "").trim()}
                >
                  {(id, describedBy) =>
                    q.type === "short_text" ? (
                      <Input
                        id={id}
                        aria-describedby={describedBy}
                        required={q.required}
                        aria-invalid={showProblems && !!q.required && !(answers[q.id] ?? "").trim()}
                        value={answers[q.id] ?? ""}
                        onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                        placeholder={q.placeholder}
                        maxLength={500}
                      />
                    ) : (
                      <Textarea
                        id={id}
                        aria-describedby={describedBy}
                        required={q.required}
                        aria-invalid={showProblems && !!q.required && !(answers[q.id] ?? "").trim()}
                        value={answers[q.id] ?? ""}
                        onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                        placeholder={q.placeholder}
                        rows={3}
                        maxLength={2000}
                        className="resize-y"
                      />
                    )
                  }
                </PromptField>
              ))}
            </div>
          )}

          {format === "text" && !guided && (
            <div className="mt-6">
              <label htmlFor="story" className="sr-only">
                Your testimonial
              </label>
              <Textarea
                id="story"
                value={freeText}
                onChange={(e) => setFreeText(e.target.value)}
                placeholder={lowRating ? "What happened, and what would have made it better?" : "What problem did you have before? What changed after?"}
                rows={7}
                maxLength={4000}
                className="resize-y"
              />
            </div>
          )}

          {format === "text" && <StoryLength text={story} />}

          {format !== "text" && (
            <div className="mt-6 space-y-5">
              {guided && (
                <div className="rounded-xl bg-muted/50 px-4 py-3.5">
                  <p className="eyebrow mb-2">Things you could talk about</p>
                  <ul className="space-y-1.5 text-sm text-foreground">
                    {prompts.slice(0, 5).map((q) => (
                      <li key={q.id} className="flex gap-2">
                        <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-foreground/50" aria-hidden="true" />
                        {q.question}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <MediaCapture
                key={format}
                kind={format}
                value={media}
                maxDuration={config.videoMaxLength}
                onChange={(blob) => setRecordings((prev) => ({ ...prev, [format]: blob }))}
                accent={brand}
              />
              <div>
                <label htmlFor="note" className="text-sm font-medium text-foreground">
                  Add a written note <span className="font-normal text-muted-foreground">(optional)</span>
                </label>
                <Textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={2000} className="mt-1.5 resize-y" />
              </div>
            </div>
          )}
          {footer}
        </div>
      )}

      {step === "about" && (
        <div className="animate-fade-in">
          <StepHeading ref={headingRef} title="About you" hint={config.nameDisplayEnabled ? `${company} will see your name. Choose below how it should appear in public.` : "Tell us who to credit for your story."} />
          <div className="mt-6 space-y-4">
            <TextField label="Your name" required value={authorName} onChange={setAuthorName} autoComplete="name" invalid={showProblems && !authorName.trim()} />
            <TextField
              label="Email"
              optional
              type="email"
              value={authorEmail}
              onChange={setAuthorEmail}
              autoComplete="email"
              hint={`Only ${company} sees this. It is never shown publicly.`}
              invalid={emailInvalid}
            />
            {config.nameDisplayEnabled && (
              <fieldset className="min-w-0">
                <legend className="mb-2.5 text-sm font-medium">How should your name appear?</legend>
                <div className="space-y-2">
                  {DISPLAY_PREFERENCE_OPTIONS.map((option) => (
                    <label key={option.value} className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition-colors",
                      preference === option.value ? "border-foreground bg-muted/40" : "border-border hover:border-border-hover",
                    )}>
                      <input
                        type="radio"
                        name="display_preference"
                        value={option.value}
                        checked={preference === option.value}
                        onChange={() => setDisplayPreference(option.value)}
                        className="h-4 w-4 shrink-0 accent-[hsl(var(--foreground))]"
                      />
                      <span className="text-sm font-medium">
                        {option.value === "anonymous" && isRecording ? "Hide my name and photo" : option.label}
                        {authorName.trim() && option.value !== "anonymous" && (
                          <span className="block font-normal text-muted-foreground">{maskName(authorName, option.value)}</span>
                        )}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            {preference === "full" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField label="Job title" optional value={authorTitle} onChange={setAuthorTitle} autoComplete="organization-title" />
                <TextField label="Company" optional value={authorCompany} onChange={setAuthorCompany} autoComplete="organization" />
              </div>
            )}

            {preference !== "anonymous" && <div>
              <p className="text-sm font-medium text-foreground">
                Your photo{" "}
                {form.require_photo ? <span className="text-destructive">*</span> : <span className="font-normal text-muted-foreground">(optional)</span>}
              </p>
              <div className="mt-2 flex items-center gap-4">
                <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-muted">
                  {photoUrl ? <img src={photoUrl} alt="Your photo" className="h-full w-full object-cover" /> : <Camera className="h-5 w-5 text-muted-foreground" strokeWidth={1.75} />}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-input bg-card px-3 text-[0.8125rem] font-medium text-foreground transition-colors hover:bg-muted focus-within:outline focus-within:outline-2 focus-within:outline-ring">
                    <input type="file" accept="image/*" className="sr-only" disabled={preparingPhoto} onChange={(e) => {
                      void handlePhoto(e.target.files?.[0]);
                      e.target.value = "";
                    }} />
                    {preparingPhoto ? "Preparing photo…" : photoUrl ? "Change photo" : "Add a photo"}
                  </label>
                  {photoUrl && (
                    <Button type="button" variant="ghost" size="sm" disabled={preparingPhoto} onClick={removePhoto}>
                      <X className="mr-1" /> Remove
                    </Button>
                  )}
                </div>
              </div>
              {photoError && (
                <p role="alert" className="mt-2 text-sm text-destructive">
                  {photoError}
                </p>
              )}
            </div>}
          </div>
          {footer}
        </div>
      )}

      {step === "permission" && (
        <div className="animate-fade-in">
          <StepHeading ref={headingRef} title="Review your story" hint={`Check what you’re sending to ${company}.`} />
          <StoryPreview
            text={isRecording ? note.trim() : story}
            media={media}
            format={isRecording ? format : "text"}
            rating={rating}
            author={authorName}
            role={roleLine(authorTitle, authorCompany)}
            photo={photoUrl}
            preference={preference}
            onEdit={() => goTo("story")}
          />
          {confirmRecording && (
            <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-warning/40 bg-warning-light px-4 py-3.5 text-sm">
              <input type="checkbox" checked={acceptedRecording} onChange={(e) => setAcceptedRecording(e.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-[hsl(var(--foreground))]" />
              {RECORDING_NOTICE}
            </label>
          )}

          {config.consentEnabled && (
            <label
              className={cn(
                "mt-6 flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3.5 transition-colors",
                consentChecked ? "border-foreground bg-muted/40" : "border-border hover:border-border-hover",
                showProblems && !consentChecked && "border-destructive",
              )}
            >
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setAcceptedConsent(e.target.checked ? consentText : null)}
                className="mt-1 h-4 w-4 shrink-0 accent-[hsl(var(--foreground))]"
              />
              <span className="text-sm leading-relaxed text-foreground">{consentText}</span>
            </label>
          )}
          {footer}
        </div>
      )}

      {step === "sending" && (
        <div className="py-10 text-center" role="status" aria-live="polite">
          <Loader2 className="mx-auto mb-4 h-8 w-8 animate-spin text-muted-foreground" />
          <p className="text-base font-medium text-foreground">{sendingLabel}</p>
          <p className="mt-1 text-sm text-muted-foreground">Keep this page open. Video can take a minute on a slow connection.</p>
        </div>
      )}

      {step === "done" && (
        <div className="animate-fade-in text-center">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full" style={brandButton}>
            <Check className="h-7 w-7" strokeWidth={2.5} />
          </div>
          <h1 ref={headingRef} tabIndex={-1} className="display text-[2.5rem] text-foreground text-balance outline-none">{form.thank_you_title?.trim() || "Thank you"}</h1>
          <p className="mx-auto mt-3 max-w-md text-base text-muted-foreground text-pretty">
            {form.thank_you_message?.trim() || `${company} has your testimonial. It means a lot.`}
          </p>

          {form.incentive_enabled && form.incentive_value && (
            <div className="mt-7 rounded-xl border border-gold/40 bg-gold-light/60 px-5 py-4">
              <p className="eyebrow mb-2 text-gold-deep">Your thank-you</p>
              <div className="flex items-center justify-center gap-2">
                <code className="rounded-lg border border-border bg-card px-4 py-2 font-mono text-base font-semibold text-foreground">{form.incentive_value}</code>
                <CopyButton text={form.incentive_value} iconOnly label="Copy code" />
              </div>
            </div>
          )}

          {config.review.show && (
            <div className="mt-7 rounded-xl border border-border bg-muted/40 px-5 py-5 text-left">
              <h2 className="text-center text-base font-semibold text-foreground">
                {config.review.label ? `Would you also post this on ${config.review.label}?` : "Would you also leave a public review?"}
              </h2>
              <p className="mt-1 text-center text-sm text-muted-foreground">It takes under a minute and helps people find {company}.</p>
              {!isRecording && story && (
                <div className="mt-4">
                  <div className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded-lg border border-border bg-card p-3 text-sm text-foreground scrollbar-thin">{story}</div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-muted-foreground">Copy your words, then paste them into the review.</p>
                    <CopyButton text={story} label="Copy my words" />
                  </div>
                </div>
              )}
              <Button asChild size="lg" className="mt-4 h-auto min-h-12 w-full whitespace-normal" style={brandButton}>
                <a href={config.review.url} target="_blank" rel="noopener noreferrer">
                  {config.review.label ? `Open ${config.review.label}` : "Leave a review"}
                  <ExternalLink className="ml-1.5" />
                </a>
              </Button>
            </div>
          )}
        </div>
      )}
    </CollectionShell>
  );
}

/* ───────────────────────── Pieces ───────────────────────── */

function StoryLength({ text }: { text: string }) {
  return (
    <p className={cn("mt-2 text-sm text-muted-foreground", text.length > 4000 && "text-destructive")}>
      {text.length < MIN_TEXT_LENGTH
        ? `At least ${MIN_TEXT_LENGTH} characters · ${MIN_TEXT_LENGTH - text.length} to go`
        : `${text.length.toLocaleString("en-US")} / 4,000 characters`}
    </p>
  );
}

interface StepHeadingProps {
  title: string;
  hint?: string;
}

const StepHeading = forwardRef<HTMLHeadingElement, StepHeadingProps>(({ title, hint }, ref) => (
  <div>
    <h1 ref={ref} tabIndex={-1} className="display text-[2rem] text-foreground text-balance outline-none sm:text-[2.3rem]">
      {title}
    </h1>
    {hint && <p className="mt-2 text-sm text-muted-foreground">{hint}</p>}
  </div>
));
StepHeading.displayName = "StepHeading";

interface FormatOptionProps {
  icon: LucideIcon;
  label: string;
  hint: string;
  selected: boolean;
  onSelect: () => void;
  brand: string;
}

function FormatOption({ icon: Icon, label, hint, selected, onSelect, brand }: FormatOptionProps) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors focus-within:outline focus-within:outline-2 focus-within:outline-ring",
        selected ? "bg-muted/50" : "border-border hover:border-border-hover",
      )}
      style={selected ? { borderColor: brand, boxShadow: `inset 0 0 0 1px ${brand}` } : undefined}
    >
      <input type="radio" name="format" className="sr-only" checked={selected} onChange={onSelect} />
      <Icon className="h-5 w-5 shrink-0 text-foreground" strokeWidth={1.75} />
      <span className="flex-1">
        <span className="block text-sm font-medium text-foreground">{label}</span>
        <span className="block text-sm text-muted-foreground">{hint}</span>
      </span>
      <span
        className={cn("flex h-5 w-5 shrink-0 items-center justify-center rounded-full border", selected ? "border-transparent" : "border-border-hover")}
        style={selected ? { backgroundColor: brand, color: readableTextColor(brand) } : undefined}
        aria-hidden="true"
      >
        {selected && <Check className="h-3 w-3" strokeWidth={3} />}
      </span>
    </label>
  );
}

interface PromptFieldProps {
  label: string;
  hint?: string;
  required: boolean;
  invalid?: boolean;
  children: (id: string, describedBy: string | undefined) => ReactNode;
}

function PromptField({ label, hint, required, invalid, children }: PromptFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  return (
    <div>
      <label htmlFor={id} className={cn("block text-[0.9375rem] font-medium leading-snug text-foreground", invalid && "text-destructive")}>
        {label}
        {required ? <span className="ml-1 text-destructive">*</span> : <span className="ml-1.5 text-sm font-normal text-muted-foreground">(optional)</span>}
      </label>
      {hint && (
        <p id={hintId} className="mt-1 text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      <div className="mt-2">{children(id, hint ? hintId : undefined)}</div>
    </div>
  );
}

interface TextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  optional?: boolean;
  type?: string;
  autoComplete?: string;
  hint?: string;
  invalid?: boolean;
}

function TextField({ label, value, onChange, required, optional, type = "text", autoComplete, hint, invalid }: TextFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}
        {required && <span className="ml-1 text-destructive">*</span>}
        {optional && <span className="ml-1.5 font-normal text-muted-foreground">(optional)</span>}
      </label>
      <Input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        required={required}
        aria-invalid={invalid || undefined}
        aria-describedby={hint ? hintId : undefined}
        maxLength={200}
        className={cn("mt-1.5", invalid && "border-destructive")}
      />
      {hint && (
        <p id={hintId} className="mt-1.5 text-xs text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}
