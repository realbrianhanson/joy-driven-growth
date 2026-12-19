import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Textarea } from "@/components/ui/textarea";
import { useWorkspace } from "@/hooks/use-workspace";
import { supabase } from "@/integrations/supabase/client";
import { flattenContent } from "@/lib/content";
import type { TestimonialRow } from "@/lib/testimonial";
import { QuoteGraphic } from "./QuoteGraphic";
import { MAX_EXCERPT, exactQuote, initialExcerpt, type QuoteDesign } from "./quote-design";

export function QuoteEditor({ source }: { source: TestimonialRow }) {
  const { canEdit, workspaceOwnerId } = useWorkspace();
  const clientWords = source.content?.trim() ?? "";
  const [excerpt, setExcerpt] = useState(() => initialExcerpt(clientWords));
  const queryClient = useQueryClient();
  const quote = exactQuote(source, excerpt);
  const valid = !!quote && quote.quote.length <= MAX_EXCERPT;

  const save = async (design: QuoteDesign) => {
    if (!valid || !canEdit || !workspaceOwnerId || source.user_id !== workspaceOwnerId) throw new Error("Unavailable");
    const { error } = await supabase.from("generated_content").insert({
      user_id: workspaceOwnerId,
      testimonial_ids: [source.id],
      type: "quote_graphic",
      content: flattenContent("quote", quote),
      metadata: { contentTypeKey: "quote", structured: { ...quote }, design },
    });
    if (error) throw error;
    void queryClient.invalidateQueries({ queryKey: ["generated-content"] });
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Quote graphic</h2>
        <p className="mt-1 text-sm text-muted-foreground">Your client’s exact words, ready to share. No AI credits needed.</p>
      </div>
      <details className="rounded-xl border border-border p-3.5 text-sm" open={clientWords.length > MAX_EXCERPT || undefined}>
        <summary className="cursor-pointer font-medium">Choose a shorter excerpt</summary>
        <p className="my-3 max-h-36 overflow-auto whitespace-pre-wrap rounded-lg bg-background p-3 [overflow-wrap:anywhere]">{clientWords}</p>
        <label htmlFor="quote-excerpt">Copy a continuous passage from the text above.</label>
        <Textarea id="quote-excerpt" className="mt-2" value={excerpt} onChange={(e) => setExcerpt(e.target.value)} aria-invalid={!valid} />
        <div className="mt-2 flex items-center justify-between gap-3">
          <button type="button" onClick={() => setExcerpt(initialExcerpt(clientWords))} className="underline underline-offset-2">Reset excerpt</button>
          <span className="text-xs tabular-nums text-muted-foreground">{excerpt.trim().length} / {MAX_EXCERPT}</span>
        </div>
      </details>
      {valid ? (
        <QuoteGraphic data={quote} onSave={canEdit ? save : undefined} />
      ) : (
        <p role="alert" className="rounded-xl bg-warning-light p-4 text-sm">
          Pick up to {MAX_EXCERPT} characters from the original testimonial. Keep the words, spacing and punctuation as written.
        </p>
      )}
    </div>
  );
}
