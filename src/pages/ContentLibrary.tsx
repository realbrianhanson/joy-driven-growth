import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, PenLine, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ContentRenderer } from "@/components/content/ContentRenderer";
import { CopyButton } from "@/components/shared/CopyButton";
import { PageContainer, PageHeader } from "@/components/shared/PageHeader";
import { EmptyState, ErrorState } from "@/components/shared/States";
import { supabase } from "@/integrations/supabase/client";
import { useApprovedTestimonials } from "@/components/shared/TestimonialPicker";
import { QuoteGraphic } from "@/components/content/QuoteGraphic";
import { THEMES } from "@/components/content/quote-design";
import { resolveDraft, type SavedContent } from "@/components/content/saved-draft";
import { requireChanged } from "@/lib/writes";
import { useWorkspace } from "@/hooks/use-workspace";
import { contentTypeLabel } from "@/lib/content";
import { formatDate, pluralize } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Every draft the content generator has written, newest first. */
export default function ContentLibrary() {
  const { workspaceOwnerId, isOwner, isLoading: workspaceLoading } = useWorkspace();
  const sources = useApprovedTestimonials();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [deleteItem, setDeleteItem] = useState<SavedContent | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["generated-content", workspaceOwnerId],
    enabled: !!workspaceOwnerId,
    queryFn: async (): Promise<SavedContent[]> => {
      const items = new Map<string, SavedContent>();
      const pageSize = 500;
      for (let start = 0; ; start += pageSize) {
        const { data: rows, error: queryError } = await supabase
          .from("generated_content")
          .select("*")
          .eq("user_id", workspaceOwnerId!)
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .range(start, start + pageSize - 1);
        if (queryError) throw queryError;
        const previous = items.size;
        for (const row of rows ?? []) items.set(row.id, row);
        if (!rows || rows.length < pageSize || items.size === previous) break;
      }
      return [...items.values()];
    },
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      if (!isOwner || !workspaceOwnerId) throw new Error("Only the owner can delete drafts.");
      const { count, error: deleteError } = await supabase.from("generated_content").delete({ count: "exact" }).eq("user_id", workspaceOwnerId).eq("id", id);
      if (deleteError) throw deleteError;
      requireChanged(count);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["generated-content"] });
      toast.success("Draft deleted");
    },
    onError: () => toast.error("The draft was not deleted. Try again."),
  });

  const items = useMemo(
    () => {
      const byId = new Map(sources.approved.map((source) => [source.id, source] as const));
      return (data ?? []).map((row) => ({ row, draft: resolveDraft(row, byId) }));
    },
    [data, sources.approved],
  );

  const typesInUse = useMemo(() => [...new Set(items.map((item) => item.row.type as string))], [items]);

  const activeType = typesInUse.includes(typeFilter) ? typeFilter : "all";

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return items.filter(
      (item) => (activeType === "all" || item.row.type === activeType) && (!query || item.draft?.text.toLowerCase().includes(query)),
    );
  }, [items, search, activeType]);

  const newDraftButton = (
    <Button asChild>
      <Link to="/dashboard/content">
        <PenLine className="mr-2 h-4 w-4" />
        New draft
      </Link>
    </Button>
  );

  const open = items.find(({ row }) => row.id === openId);
  const openItem = open?.row;
  const draft = open?.draft;

  return (
    <PageContainer>
      <PageHeader
        title="Saved content"
        description={
          items.length > 0 ? `${pluralize(items.length, "draft")} from your testimonials.` : "Your saved graphics and drafts will appear here."
        }
        actions={newDraftButton}
      />

      {error || sources.error ? (
        <ErrorState error={error || sources.error} onRetry={() => { void sources.refetch(); void refetch(); }} />
      ) : isLoading || sources.isLoading || workspaceLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading saved content">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-52 rounded-2xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No drafts yet"
          description="Save a graphic or write a draft using an approved testimonial."
          actions={newDraftButton}
        />
      ) : (
        <>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter by format">
              {["all", ...typesInUse].map((type) => (
                <button
                  key={type}
                  type="button"
                  role="tab"
                  aria-selected={activeType === type}
                  onClick={() => setTypeFilter(type)}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors",
                    activeType === type ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  {type === "all" ? "All" : contentTypeLabel(type)}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search drafts"
                aria-label="Search drafts"
                className="pl-10"
              />
            </div>
          </div>

          {visible.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border py-14 text-center text-sm text-muted-foreground">
              Nothing matches. Clear the search or pick another format.
            </p>
          ) : (
            <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {visible.map(({ row, draft }) => (
                <li key={row.id} className="card-hover flex min-w-0 flex-col rounded-2xl border border-border bg-card p-4">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="eyebrow">{contentTypeLabel(row.type)}</span>
                    <span className="text-xs tabular-nums text-muted-foreground">{formatDate(row.created_at)}</span>
                  </div>
                  {draft ? (
                    <button
                      type="button"
                      onClick={() => setOpenId(row.id)}
                      className="flex-1 rounded-lg text-left [overflow-wrap:anywhere] focus-visible:ring-2 focus-visible:ring-ring"
                      aria-label={`Open ${contentTypeLabel(row.type)} from ${formatDate(row.created_at)}`}
                    >
                      {draft.graphic ? (
                        <div className="flex h-full min-h-44 flex-col justify-center gap-3 rounded-lg p-5"
                          style={{ background: THEMES[draft.graphic.design.theme].paper, color: THEMES[draft.graphic.design.theme].ink }}>
                          <p className={cn("line-clamp-4", draft.graphic.design.bold ? "text-lg font-semibold tracking-tight" : "quote text-2xl italic")}>“{draft.graphic.quote.quote}”</p>
                          <p className="line-clamp-1 text-sm font-medium">{draft.graphic.quote.author}</p>
                        </div>
                      ) : (
                        <p className="line-clamp-6 whitespace-pre-wrap text-sm leading-relaxed text-foreground/85">{draft.text}</p>
                      )}
                      {draft.unverified.length > 0 && <p className="mt-3 text-sm text-warning">Check numbers before posting</p>}
                    </button>
                  ) : (
                    <div className="flex-1 rounded-xl bg-muted/60 p-4 text-sm">
                      <p>Draft hidden. Check the original testimonial, approval and permission to share.</p>
                      <Link className="mt-2 inline-block underline underline-offset-2" to="/dashboard/testimonials">Review testimonials</Link>
                    </div>
                  )}
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3">
                    {draft && (
                      <>
                        <Button variant="outline" size="sm" onClick={() => setOpenId(row.id)}>Open</Button>
                        <CopyButton text={draft.text} variant="ghost" toastMessage="Copied" />
                      </>
                    )}
                    {isOwner && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="ml-auto text-muted-foreground hover:text-destructive"
                        onClick={() => setDeleteItem(row)}
                        aria-label="Delete draft"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <Dialog open={!!draft && !sources.error && !error} onOpenChange={(open) => !open && setOpenId(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl grid-cols-1 overflow-y-auto p-4 [overflow-wrap:anywhere] sm:p-6">
          {openItem && draft && (
            <>
              <DialogHeader>
                <DialogTitle className="display text-2xl font-normal">{contentTypeLabel(openItem.type)}</DialogTitle>
                <DialogDescription>Saved on {formatDate(openItem.created_at)}. Review it before you share.</DialogDescription>
              </DialogHeader>
              {draft.unverified.length > 0 && (
                <p role="alert" className="rounded-xl bg-warning-light p-3 text-sm">
                  Verify {draft.unverified.join(", ")} before posting. These numbers were missing from the original testimonial.
                </p>
              )}
              {draft.graphic ? (
                <QuoteGraphic data={draft.graphic.quote} initialDesign={draft.graphic.design} />
              ) : (
                <>
                  {draft.structure ? (
                    <ContentRenderer kind={draft.structure.kind} data={draft.structure.data} />
                  ) : (
                    <p className="whitespace-pre-wrap rounded-xl border border-border bg-background/60 p-5 text-[0.9375rem] leading-relaxed text-foreground">{draft.text}</p>
                  )}
                  <div>
                    <CopyButton text={draft.text} label="Copy all" size="default" variant="default" toastMessage="Copied" />
                  </div>
                </>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteItem} onOpenChange={(open) => !open && setDeleteItem(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this draft?</AlertDialogTitle>
            <AlertDialogDescription>The draft is removed from your library. The testimonial it came from stays.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (deleteItem) remove.mutate(deleteItem.id);
                setDeleteItem(null);
              }}
            >
              Delete draft
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageContainer>
  );
}
