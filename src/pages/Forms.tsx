import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { CopyPlus, ExternalLink, FileText, Mic, MoreHorizontal, Pencil, PenLine, Plus, Search, Send, Sparkles, Trash2, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { PageContainer, PageHeader } from "@/components/shared/PageHeader";
import { EmptyState, ErrorState } from "@/components/shared/States";
import { CopyButton } from "@/components/shared/CopyButton";
import { ShareFormDialog } from "@/components/form-builder/ShareFormDialog";
import { DEFAULT_BRAND_COLOR } from "@/components/form-builder/types";
import { useDeleteForm, useForms, useUpdateForm } from "@/hooks/use-forms";
import { useWorkspace } from "@/hooks/use-workspace";
import { pluralize, safeHex, timeAgo } from "@/lib/format";
import { PUBLIC_APP_URL } from "@/lib/config";
import { cn } from "@/lib/utils";

export default function Forms() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { canEdit, isOwner } = useWorkspace();
  const { data: forms, isLoading, error, refetch } = useForms();
  const deleteMutation = useDeleteForm();
  const updateMutation = useUpdateForm();
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [shareId, setShareId] = useState<string | null>(null);
  const [justCreated, setJustCreated] = useState(false);
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");

  useEffect(() => { document.title = "Forms | Happy Client"; }, []);

  useEffect(() => {
    const share = searchParams.get("share");
    if (!share) return;
    setShareId(share);
    setJustCreated(searchParams.get("new") === "1");
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  const list = forms ?? [];
  const shareForm = list.find((f) => f.id === shareId) ?? null;
  const deleteForm = list.find((f) => f.id === deleteId) ?? null;
  const filtered = list.filter((f) => (filter === "All" || (filter === "Live") === !!f.is_published) &&
    (f.name + " /collect/" + f.slug).toLowerCase().includes(search.trim().toLowerCase()));

  const confirmDelete = () => {
    if (!deleteId || !isOwner) return;
    deleteMutation.mutate(deleteId, {
      onSuccess: () => toast.success("Form deleted"),
      onError: () => toast.error("The form was not deleted. Try again."),
    });
    setDeleteId(null);
  };

  const togglePublished = (id: string, published: boolean) => {
    if (!canEdit || updateMutation.isPending) return;
    updateMutation.mutate(
      { id, is_published: published },
      {
        onSuccess: () => toast.success(published ? "Form is live" : "Collection paused", published ? {
          action: { label: "Share", onClick: () => { setJustCreated(false); setShareId(id); } },
        } : undefined),
        onError: () => toast.error("That did not save. Try again."),
      },
    );
  };

  return (
    <PageContainer>
      <PageHeader
        title="Forms"
        description={<>Share a link or QR code. Responses go straight to <Link className="font-medium text-foreground underline underline-offset-4" to="/dashboard/testimonials">Testimonials</Link> for review.</>}
        actions={canEdit && list.length > 0 && (
          <Button asChild><Link to="/dashboard/forms/new"><Plus /> New form</Link></Button>
        )}
      />

      {error ? (
        <ErrorState title="Your forms did not load" error={error} onRetry={() => void refetch()} />
      ) : isLoading ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3" role="status" aria-label="Loading forms">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-60 rounded-2xl" />)}
        </div>
      ) : list.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={canEdit ? "Ask your first client" : "No forms yet"}
          description={canEdit ? "Start with a set of questions. Clients can write a few words or record a video or voice note." : "Once your team publishes a form, you can share it here."}
          actions={canEdit && <Button asChild><Link to="/dashboard/forms/new"><Plus /> Create a form</Link></Button>}
        />
      ) : (
        <>
          {(list.length > 1 || search || filter !== "All") && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-xl bg-muted p-1" role="group" aria-label="Filter forms">
                {["All", "Live", "Paused"].map((value) => (
                  <button type="button" key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}
                    className={cn("rounded-lg px-4 py-2 text-sm font-medium", filter === value ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>
                    {value}
                  </button>
                ))}
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input type="search" placeholder="Search name or link" aria-label="Search forms" value={search}
                  onChange={(e) => setSearch(e.target.value)} className="bg-card pl-9" />
              </div>
            </div>
          )}
          {!filtered.length && (
            <EmptyState icon={Search} title="No matching forms" description="Try another name or reset your filters."
              actions={<Button variant="outline" onClick={() => { setFilter("All"); setSearch(""); }}>Show all forms</Button>} />
          )}
          <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((form) => {
              const published = !!form.is_published;
              const aiEnabled = (form.custom_questions as { ai_enabled?: boolean } | null)?.ai_enabled === true;
              const link = `${PUBLIC_APP_URL}/collect/${form.slug}`;
              const edit = `/dashboard/forms/${form.id}/edit`;
              const responses = form.submission_count ?? 0;
              const updating = updateMutation.isPending && updateMutation.variables?.id === form.id;
              return (
                <li key={form.id} className="card-hover flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-subtle">
                  <div className="h-1.5" style={{ backgroundColor: safeHex(form.primary_color, DEFAULT_BRAND_COLOR) }} />
                  <div className="flex items-center justify-between gap-2 px-5 pt-4">
                    <div className="flex items-center gap-2 text-sm">
                      {canEdit && <Switch checked={published} disabled={updateMutation.isPending}
                        onCheckedChange={(next) => togglePublished(form.id, next)} aria-label={`Accept answers on ${form.name}`} />}
                      <span className={cn("font-medium", published ? "text-success" : "text-muted-foreground")}>{updating ? "Saving…" : published ? "Live" : "Paused"}</span>
                    </div>
                    {(published || canEdit) && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="-mr-2 h-9 w-9" aria-label={`More actions for ${form.name}`}><MoreHorizontal /></Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-44">
                          {published && (
                            <DropdownMenuItem asChild>
                              <a href={link} target="_blank" rel="noopener noreferrer"><ExternalLink className="mr-2 h-4 w-4" /> Open form</a>
                            </DropdownMenuItem>
                          )}
                          {canEdit && (
                            <DropdownMenuItem onSelect={() => navigate(`/dashboard/forms/new?copy=${form.id}`)}>
                              <CopyPlus className="mr-2 h-4 w-4" /> Duplicate
                            </DropdownMenuItem>
                          )}
                          {isOwner && <DropdownMenuSeparator />}
                          {isOwner && (
                            <DropdownMenuItem onSelect={() => setDeleteId(form.id)} disabled={deleteMutation.isPending || updating} className="text-destructive focus:text-destructive">
                              <Trash2 className="mr-2 h-4 w-4" /> Delete
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>
                  <div className="flex-1 px-5 pt-3">
                    <h2 className="line-clamp-2 break-words text-xl font-semibold" title={form.name}>
                      {canEdit ? <Link to={edit} className="hover:underline hover:underline-offset-4">{form.name}</Link> : form.name}
                    </h2>
                    <div className="mt-1 flex min-h-9 items-center gap-1">
                      <p className="truncate font-mono text-xs text-muted-foreground">/collect/{form.slug}</p>
                      {published && !updating && <CopyButton text={link} iconOnly variant="ghost" className="h-9 w-9 shrink-0" label={`Copy link for ${form.name}`} toastMessage="Link copied" />}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-x-3 gap-y-2 text-xs text-muted-foreground">
                      {form.collect_text && <span className="inline-flex items-center gap-1"><PenLine className="h-3.5 w-3.5" /> Written</span>}
                      {form.collect_video && <span className="inline-flex items-center gap-1"><Video className="h-3.5 w-3.5" /> Video</span>}
                      {form.collect_audio && <span className="inline-flex items-center gap-1"><Mic className="h-3.5 w-3.5" /> Voice</span>}
                      {aiEnabled && <span className="inline-flex items-center gap-1 text-gold-deep"><Sparkles className="h-3.5 w-3.5" /> Guided interview</span>}
                    </div>
                  </div>
                  <p className="flex flex-wrap items-baseline justify-between gap-1 px-5 py-5 text-xs text-muted-foreground">
                    <strong className="text-sm font-semibold tabular-nums text-foreground">{pluralize(responses, "response")}</strong>
                    <span>{timeAgo(form.updated_at) === "Just now" ? "Updated just now" : "Updated " + timeAgo(form.updated_at)}</span>
                  </p>
                  {(canEdit || published) && (
                    <div className="flex gap-2 border-t border-border-subtle px-5 py-4">
                      {published && (
                        <Button className="flex-1" disabled={updating} onClick={() => { setJustCreated(false); setShareId(form.id); }}>
                          <Send /> Share
                        </Button>
                      )}
                      {canEdit && <Button asChild variant="outline" className="flex-1">
                        <Link to={edit}><Pencil /> Edit</Link>
                      </Button>}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}

      <ShareFormDialog open={!!shareForm} onOpenChange={(open) => !open && setShareId(null)} form={shareForm} justCreated={justCreated} />
      <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="break-words">Delete {deleteForm?.name ?? "this form"}?</AlertDialogTitle>
            <AlertDialogDescription>
              This link and any printed QR codes will stop working. Collected testimonials stay in your account. You cannot undo this.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageContainer>
  );
}
