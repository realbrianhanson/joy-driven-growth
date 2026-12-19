import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Loader2, MessageCircle, PenLine, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { readFunctionErrorCode } from "@/lib/form-config";
import { cn } from "@/lib/utils";

interface Message {
  role: "assistant" | "user";
  content: string;
}

export interface Interview {
  messages: Message[];
  input: string;
  draft: string | null;
  editing: boolean;
}

interface Props {
  slug: string;
  company: string;
  value: Interview;
  onChange: (value: Interview) => void;
  onBack: () => void;
  buttonStyle: React.CSSProperties;
}

const MAX_REPLIES = 12;

function errorMessage(code: string | null) {
  if (code?.includes("rate")) return "The assistant is busy. Wait a minute before trying again.";
  if (code?.includes("form_not_found")) return "This interview is no longer available.";
  return "The assistant couldn’t reply. Try again or finish in your own words.";
}

/** The conversation stays in memory. Only the text the client reviews goes on their testimonial. */
export function InterviewChat({ slug, company, value, onChange, onBack, buttonStyle }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const { messages, input, draft } = value;
  const replies = messages.filter((message) => message.role === "user");
  const atLimit = replies.length >= MAX_REPLIES;
  const intro: Message = {
    role: "assistant",
    content: `What was going on before you started working with ${company}?`,
  };
  const turns = messages.length ? messages : [intro];

  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [messages, busy]);

  const edit = (text: string) => onChange({ ...value, draft: text, editing: true });

  async function send(finish = false) {
    const text = input.trim();
    if (busy || (!finish && !text)) return;
    const next: Message[] = text ? [...turns, { role: "user", content: text }] : turns;
    const wrapUp = finish || replies.length + Number(!!text) >= MAX_REPLIES;
    const request = wrapUp
      ? [...next, { role: "user", content: "I'm ready to finish. Please write my draft now." }]
      : next;
    setBusy(true);
    setError(null);
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("ai-interview", {
        body: { messages: request, form_slug: slug },
      });
      if (invokeError) throw invokeError;
      if (data?.complete && typeof data.testimonial === "string" && data.testimonial.trim()) {
        onChange({ messages: next, input: "", draft: data.testimonial.trim(), editing: true });
      } else if (typeof data?.response === "string" && data.response.trim()) {
        onChange({ ...value, messages: [...next, { role: "assistant", content: data.response.trim() }], input: "" });
        if (wrapUp) setError("The assistant needs more detail. You can use your answers as a draft now.");
        else requestAnimationFrame(() => inputRef.current?.focus());
      } else {
        setError(errorMessage(data?.error));
      }
    } catch (err) {
      // Commit turns only after a successful reply. The person's input remains retryable.
      setError(errorMessage(await readFunctionErrorCode(err)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-5 space-y-4">
      <div ref={logRef} className="max-h-[32dvh] space-y-3 overflow-y-auto pr-1 scrollbar-thin" role="log" aria-label="Guided interview" aria-live="polite">
        {turns.map((message, index) => (
          <div className={cn("flex gap-2", message.role === "user" && "justify-end")} key={index}>
            {message.role === "assistant" && <MessageCircle className="mt-3 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />}
            <p
              className={cn(
                "max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-[0.9375rem] leading-relaxed",
                message.role === "user" ? "rounded-br-sm" : "rounded-bl-sm bg-muted",
              )}
              style={message.role === "user" ? buttonStyle : undefined}
            >
              <span className="sr-only">{message.role === "user" ? "You" : "AI assistant"} </span>
              {message.content}
            </p>
          </div>
        ))}
        {busy && <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Preparing a reply…</p>}
      </div>

      {error && <p role="alert" className="rounded-xl bg-warning-light px-4 py-3 text-sm">{error}</p>}
      {!atLimit && (
        <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); void send(); }}>
          <label htmlFor="interview-answer" className="sr-only">Your answer</label>
          <Textarea
            id="interview-answer"
            ref={inputRef}
            rows={2}
            className="min-h-16 resize-y"
            placeholder="Write your answer…"
            maxLength={2000}
            value={input}
            disabled={busy}
            onChange={(e) => onChange({ ...value, input: e.target.value })}
          />
          <Button size="icon" disabled={!input.trim() || busy} aria-label="Send answer" className="h-12 w-12 shrink-0" style={buttonStyle}>
            <Send />
          </Button>
        </form>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button type="button" variant="ghost" disabled={busy} onClick={onBack} className="px-2"><ArrowLeft /> Back</Button>
        {replies.length >= 2 && (
          <Button type="button" variant="outline" disabled={busy} onClick={() => void send(true)}>Finish and see my draft</Button>
        )}
      </div>
      {(error || atLimit || draft !== null) && (
        <div className="flex flex-wrap items-center justify-center gap-3 border-t pt-4">
          {draft !== null && <Button variant="outline" disabled={busy} onClick={() => edit(draft)}>Return to my draft</Button>}
          {(error || atLimit) && (
            <Button
              variant="link"
              className="h-auto whitespace-normal"
              disabled={busy}
              onClick={() => edit([...replies.map((reply) => reply.content), input.trim()].filter(Boolean).join("\n\n"))}
            >
              <PenLine /> Edit my answers without AI
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
