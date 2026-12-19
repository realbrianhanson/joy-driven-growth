import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, MessageCircle, Mic, PenLine, Quote, RotateCcw, ShieldCheck, Video } from "lucide-react";
import { renderConsentText } from "@/lib/consent";
import { readableTextColor, safeHex } from "@/lib/format";
import { StarInput } from "@/components/shared/Stars";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { DEFAULT_BRAND_COLOR, type FormSettings, type Question } from "./types";

interface Props {
  settings: FormSettings;
  questions: Question[];
  company: string | null;
}

const flow = ["Welcome", "Rating", "Story", "About you", "Review", "Thank you"];

/** Local preview. No messages, recording, uploads or submissions are sent from the editor. */
export function FormPreview({ settings, questions, company }: Props) {
  const [selected, setSelected] = useState("Welcome");
  const [rating, setRating] = useState(0);
  const [choice, setChoice] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const steps = settings.welcomeEnabled ? flow : flow.slice(1);
  const index = Math.max(0, steps.indexOf(selected));
  const step = steps[index];
  const brand = safeHex(settings.brandColor, DEFAULT_BRAND_COLOR);
  const button = { backgroundColor: brand, color: readableTextColor(brand) };
  const name = company?.trim() || settings.name || "your business";
  const formats = [
    { icon: PenLine, id: "text", label: "Write it", enabled: settings.collectText },
    { icon: Video, id: "video", label: "Record a video", enabled: settings.collectVideo },
    { icon: Mic, id: "audio", label: "Record your voice", enabled: settings.collectAudio },
    { icon: MessageCircle, id: "ai", label: "Guided interview", enabled: settings.aiInterviewEnabled },
  ].filter((f) => f.enabled);
  const format = formats.find((f) => f.id === choice) ?? formats[0];
  const isText = format?.id === "text";
  const textFields = questions.length ? questions : [{ id: "free", question: "Your testimonial", required: true, type: "long_text", helpText: "", placeholder: "What problem did you have before? What changed after?" }];
  const showScreen = (value: string) => {
    setSelected(value);
    if (value === steps[0]) {
      setRating(0);
      setChoice("");
      setAnswers({});
    }
  };

  return (
    <div className="rounded-2xl border bg-background p-3 text-sm [overflow-wrap:anywhere] sm:p-5" style={{ backgroundImage: `linear-gradient(${brand}12, transparent)` }}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <select aria-label="Preview screen" value={step} onChange={(e) => setSelected(e.target.value)} className="rounded-lg border bg-card px-2 py-2 font-medium">
          {steps.map((s, i) => <option key={s} value={s}>{i + 1}. {s}</option>)}
        </select>
        <span className="text-xs text-muted-foreground">Preview only · Nothing sent</span>
      </div>
      <div className="mb-4 flex justify-center text-center">
        {settings.logo ? <img src={settings.logo} alt="" className="h-10 max-w-[9rem] object-contain" /> : <p className="text-lg font-semibold tracking-tight">{name}</p>}
      </div>
      <div className="rounded-2xl border bg-card p-4 shadow-subtle sm:p-5">
        {step !== "Welcome" && step !== "Thank you" && (
          <div className="mb-5 flex gap-1.5" aria-hidden>
            {flow.slice(1, -1).map((label) => (
              <span key={label} className="h-1.5 flex-1 rounded-full bg-muted" style={flow.indexOf(label) <= flow.indexOf(step) ? { backgroundColor: brand } : undefined} />
            ))}
          </div>
        )}
        {step === "Welcome" && (
          <div className="py-3 text-center">
            <span className="mx-auto mb-4 grid h-12 w-12 -rotate-6 place-items-center rounded-2xl bg-gold-light text-gold-deep"><Quote className="h-6 w-6 fill-current" /></span>
            <p className="display text-balance text-3xl">{settings.welcomeTitle.trim() || "Share your experience"}</p>
            <p className="mt-3 text-muted-foreground">{settings.welcomeMessage.trim() || `Tell ${name} how it went. Your words help other people decide.`}</p>
            <Button className="mt-6 w-full" style={button} onClick={() => showScreen("Rating")}>Get started <ArrowRight /></Button>
            <p className="mt-3 flex items-center justify-center gap-2 text-xs text-muted-foreground"><ShieldCheck className="h-4 w-4 shrink-0" /> You’ll review your story before sending.</p>
          </div>
        )}
        {step === "Rating" && (
          <div>
            <p className="display text-balance text-center text-2xl">How was your experience with {name}?</p>
            <StarInput value={rating} onChange={setRating} label="Example rating" className="mt-3 gap-1 [&_svg]:h-6 [&_svg]:w-6" />
            <p className="mt-1 text-center text-xs text-muted-foreground">{settings.requireRating ? "Rating required" : "Rating optional"}</p>
            {formats.length > 1 && <p className="mt-5 font-medium">How would you like to share it?</p>}
            {formats.map((f) => (
              <button key={f.id} type="button" aria-pressed={format === f} onClick={() => setChoice(f.id)}
                className={cn("mt-2 flex w-full items-center gap-2 rounded-xl border p-3 text-left font-medium", format === f && "border-foreground bg-muted/40")}>
                <f.icon className="h-4 w-4" /> {f.label}
                {format === f && <Check className="ml-auto h-4 w-4" />}
              </button>
            ))}
          </div>
        )}
        {step === "Story" && (
          <div className="space-y-4">
            <p className="display text-2xl">{isText ? "Tell us about it" : format?.label || "Choose an answer format"}</p>
            {isText ? textFields.map((q) => (
              <label key={q.id} className="block">
                <span className="font-medium">{q.question.trim() || "New question"}{q.required && " *"}</span>
                {q.helpText && <span className="mt-0.5 block text-xs text-muted-foreground">{q.helpText}</span>}
                <textarea className="mt-2 w-full rounded-lg border bg-background p-2" placeholder={q.placeholder} rows={q.type === "short_text" ? 1 : 3} value={answers[q.id] ?? ""} onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })} />
              </label>
            )) : format?.id === "ai" ? (
              <p>Clients answer follow-up questions, then read and edit a draft. AI calls are off in preview.</p>
            ) : format && (
              <>
                <p className="text-muted-foreground">Record or upload up to {settings.videoMaxLength} seconds. Recording is off in preview.</p>
                <ul className="list-disc space-y-1 pl-4">{questions.slice(0, 5).map((q) => <li key={q.id}>{q.question || "New question"}</li>)}</ul>
                <p>Add a written note (optional)</p>
              </>
            )}
          </div>
        )}
        {step === "About you" && (
          <div className="space-y-3">
            <p className="display text-2xl">About you</p>
            <p>Name required. Email, job title and company are optional.</p>
            {settings.nameDisplayEnabled && <p>Choose full name, first name and last initial, or anonymous.</p>}
            <p>Photo {settings.requirePhoto ? "required" : "optional"}{settings.nameDisplayEnabled && ". Hidden for anonymous responses"}.</p>
          </div>
        )}
        {step === "Review" && (
          <div>
            <p className="display text-2xl">Review your story</p>
            <p className="my-4 whitespace-pre-wrap rounded-xl bg-muted/50 p-4">{(isText && textFields.map((q) => answers[q.id]).filter(Boolean).join("\n\n")) || "Their story appears here for a final check."}</p>
            {settings.consentEnabled && <p className="text-muted-foreground">{renderConsentText(settings.consentText, company)}</p>}
          </div>
        )}
        {step === "Thank you" && (
          <div className="text-center">
            <Check className="mx-auto mb-3 h-8 w-8 text-success" />
            <p className="display text-3xl">{settings.thankYouTitle.trim() || "Thank you"}</p>
            <p className="mt-2 text-muted-foreground">{settings.thankYouMessage.trim() || `${name} has your testimonial. It means a lot.`}</p>
            {settings.incentiveEnabled && settings.incentiveValue.trim() && <p className="mt-3 rounded-lg bg-gold-light p-3 font-mono">{settings.incentiveValue}</p>}
            {settings.reviewPlatform !== "none" && settings.reviewUrl.trim() && <p className="mt-3">A link to leave a public review appears here.</p>}
          </div>
        )}
        {step !== "Welcome" && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-1">
            {index > 0 && <Button variant="ghost" size="sm" className="px-2" onClick={() => setSelected(steps[index - 1])}><ArrowLeft /> Back</Button>}
            <Button style={button} className="ml-auto" size="sm" onClick={() => showScreen(steps[index + 1] ?? steps[0])}>
              {step === "Thank you" ? <>Restart <RotateCcw /></> : <>Continue <ArrowRight /></>}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
