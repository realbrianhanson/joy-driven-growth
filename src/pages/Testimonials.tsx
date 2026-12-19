import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { ArrowRight, ArrowUpDown, Check, ChevronDown, Download, FileUp, Link2, MessageSquareQuote, Plus, Search, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PageContainer, PageHeader } from "@/components/shared/PageHeader";
import { EmptyState, ErrorState } from "@/components/shared/States";
import { copyText } from "@/components/shared/CopyButton";
import { TestimonialCard } from "@/components/testimonials/TestimonialCard";
import { TestimonialDrawer } from "@/components/testimonials/TestimonialDrawer";
import { TestimonialFormDialog } from "@/components/testimonials/TestimonialFormDialog";
import { ImportDialog } from "@/components/testimonials/ImportDialog";
import { useForms } from "@/hooks/use-forms";
import {
  useDeleteTestimonials,
  useSetTestimonialStatus,
  useTestimonials,
  useUpdateTestimonial,
} from "@/hooks/use-testimonials";
import { pluralize } from "@/lib/format";
import { downloadTextFile, type TestimonialRow, type TestimonialStatus } from "@/lib/testimonial";
import { LibraryFilters } from "@/components/testimonials/LibraryFilters";
import {
  EMPTY_FILTERS, SORT_LABELS, STATUS_TABS, exportTestimonials, filterTestimonials, matchesTab,
  selectedInView, sortTestimonials, type LibrarySort, type LibraryTab,
} from "@/lib/testimonial-library";
import { PUBLIC_APP_URL } from "@/lib/config";
import { saveErrorMessage } from "@/lib/writes";
import { useWorkspace } from "@/hooks/use-workspace";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 24;

function exportRows(rows: TestimonialRow[]) {
  downloadTextFile(`testimonials-${new Date().toISOString().slice(0, 10)}.csv`, exportTestimonials(rows));
}

export default function Testimonials() {
  const navigate = useNavigate();
  const { id: openId } = useParams();

  const { data, isLoading, error, refetch } = useTestimonials();
  const { data: forms } = useForms();
  const statusMutation = useSetTestimonialStatus();
  const updateMutation = useUpdateTestimonial();
  const deleteMutation = useDeleteTestimonials();
  const { canEdit, isOwner } = useWorkspace();
  const [params, setParams] = useSearchParams();
  const tab = STATUS_TABS.find(({ key }) => key === params.get("status"))?.key ?? "all";
  const setTab = (status: LibraryTab) => {
    const next = new URLSearchParams(params);
    if (status === "all") next.delete("status");
    else next.set("status", status);
    setParams(next, { replace: true });
  };
  const listPath = `/dashboard/testimonials${tab === "all" ? "" : "?status=" + tab}`;
  const openPath = (id: string, status: LibraryTab = tab) =>
    `/dashboard/testimonials/${id}${status === "all" ? "" : "?status=" + status}`;

  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [sort, setSort] = useState<LibrarySort>("newest");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [deleteIds, setDeleteIds] = useState<string[]>([]);

  const all = useMemo(() => data ?? [], [data]);
  const byId = useMemo(() => new Map(all.map((t) => [t.id, t])), [all]);
  const openTestimonial = openId ? (byId.get(openId) ?? null) : null;
  const editTestimonial = editId ? (byId.get(editId) ?? null) : null;
  const publishedForm = (forms ?? []).find((f) => f.is_published);

  useEffect(() => {
    document.title = "Testimonials | Happy Client";
  }, []);

  // A link to a testimonial that no longer exists goes back to the list.
  useEffect(() => {
    if (openId && !isLoading && !error && data && !byId.has(openId)) {
      toast.error("That testimonial no longer exists.");
      navigate(listPath, { replace: true });
    }
  }, [openId, isLoading, error, data, byId, navigate, listPath]);

  const filtered = useMemo(() => filterTestimonials(all, filters, search), [all, filters, search]);
  const visible = useMemo(() => sortTestimonials(filtered.filter((t) => matchesTab(t, tab)), sort), [filtered, tab, sort]);
  const pending = useMemo(() => visible.filter((t) => matchesTab(t, "pending")), [visible]);
  const pendingTotal = all.filter((t) => matchesTab(t, "pending")).length;
  const filtersActive = Object.values(filters).some(Boolean) || !!search.trim();
  const activeSelection = selectedInView(visible, selected);
  const selectedIds = activeSelection.map((row) => row.id);
  const allVisibleSelected = visible.length > 0 && selectedIds.length === visible.length;
  const missingConsent = activeSelection.some((t) => !t.consent_given);
  const busy = statusMutation.isPending || deleteMutation.isPending;
  const openIndex = visible.findIndex((t) => t.id === openId);

  // Never carry unseen selections into a bulk action.
  useEffect(() => {
    setSelected(new Set());
    setLimit(PAGE_SIZE);
  }, [filters, search, tab, sort]);

  useEffect(() => {
    setSelected((prev) => {
      if (prev.size === 0) return prev;
      const rows = selectedInView(visible, prev);
      return rows.length === prev.size ? prev : new Set(rows.map((row) => row.id));
    });
  }, [visible]);

  const clearFilters = () => {
    setFilters(EMPTY_FILTERS);
    setSearch("");
    setTab("all");
  };

  const setStatus = (ids: string[], status: TestimonialStatus) => {
    if (busy || !canEdit) return;
    if (status === "approved" && ids.some((id) => !byId.get(id)?.consent_given)) {
      toast.error("Record each client’s permission before approving.");
      return;
    }
    const changed = ids.filter((id) => (byId.get(id)?.status ?? "pending") !== status);
    if (!changed.length) {
      toast.info("These testimonials already have that status.");
      return;
    }
    const inQueue = openIndex >= 0 && tab === "pending" && status !== "pending" && changed.includes(openId!);
    const next = visible[openIndex + 1] ?? visible[openIndex - 1];
    statusMutation.mutate(
      { ids: changed, status },
      {
        onSuccess: (count) => {
          const label = status === "approved" ? "approved" : status === "rejected" ? "rejected" : "moved to review";
          if (count === changed.length) toast.success(
            count === 1 ? `Testimonial ${label}` : `${count} testimonials ${label}`,
            inQueue ? { id: "review-queue", duration: 1500 } : undefined,
          );
          else toast.warning(`${count} of ${changed.length} updated. Check permission and try again.`);
          setSelected(new Set());
          if (inQueue && count === changed.length) navigate(next ? openPath(next.id) : listPath, { replace: true });
        },
        onError: (err) => toast.error(saveErrorMessage(err, "That did not save. Try again.")),
      },
    );
  };

  const setFeatured = (id: string, featured: boolean) => {
    updateMutation.mutate(
      { id, is_featured: featured },
      { onError: (err) => toast.error(saveErrorMessage(err, "That did not save. Try again.")) },
    );
  };

  const confirmDelete = () => {
    const ids = deleteIds;
    setDeleteIds([]);
    deleteMutation.mutate(ids, {
      onSuccess: (count) => {
        if (count === ids.length) toast.success(count === 1 ? "Testimonial deleted" : `${count} testimonials deleted`);
        else toast.warning(`${count} of ${ids.length} deleted. Check your permissions.`);
        setSelected(new Set());
        if (openId && ids.includes(openId)) navigate(listPath, { replace: true });
      },
      onError: (err) => toast.error(saveErrorMessage(err, "The delete failed. Try again.")),
    });
  };

  const copyFormLink = async () => {
    if (!publishedForm) return;
    const ok = await copyText(`${PUBLIC_APP_URL}/collect/${publishedForm.slug}`);
    if (ok) toast.success("Form link copied. Send it to a client.");
    else toast.error("Could not copy the link.");
  };

  const toggleSelectAll = () => {
    setSelected(allVisibleSelected ? new Set() : new Set(visible.map((t) => t.id)));
  };

  const addMenu = canEdit && (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button className="px-3 sm:px-4">
          <Plus /> Add testimonials <ChevronDown className="opacity-70" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuItem onSelect={() => setAddOpen(true)}>
          <Plus className="mr-2 h-4 w-4" /> Add one you already have
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => setImportOpen(true)}>
          <FileUp className="mr-2 h-4 w-4" /> Import a spreadsheet
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {publishedForm ? (
          <DropdownMenuItem onSelect={() => void copyFormLink()}>
            <Link2 className="mr-2 h-4 w-4" /> Copy your form link
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem onSelect={() => navigate("/dashboard/forms/new")}>
            <Link2 className="mr-2 h-4 w-4" /> Create a form to collect new ones
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <PageContainer>
      <PageHeader
        title="Testimonials"
        description={
          isLoading
            ? "Loading"
            : all.length === 0
              ? "Everything your clients send lands here."
              : `${pluralize(all.length, "testimonial")}${pendingTotal > 0 ? ` · ${pendingTotal} to review` : ""}`
        }
        actions={
          <>
            {all.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" className="px-3 sm:px-4"><Download /> Export</Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64">
                  <DropdownMenuLabel>Private CSV with contact details</DropdownMenuLabel>
                  <DropdownMenuItem onSelect={() => exportRows(all)}>All testimonials ({all.length})</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => exportRows(visible)} disabled={!visible.length}>Current results ({visible.length})</DropdownMenuItem>
                  {selectedIds.length > 0 && <DropdownMenuItem onSelect={() => exportRows(activeSelection)}>Selected ({selectedIds.length})</DropdownMenuItem>}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            {addMenu}
          </>
        }
      />

      {error ? (
        <ErrorState title="Your testimonials did not load" error={error} onRetry={() => void refetch()} />
      ) : isLoading ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3" role="status" aria-label="Loading testimonials">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-64 w-full rounded-2xl" />
          ))}
        </div>
      ) : all.length === 0 ? (
        <EmptyState
          icon={MessageSquareQuote}
          title="Get your first testimonial"
          description={
            canEdit
              ? "Start with kind words you already have, like an email or a text from a client. Then send your form link to get new ones."
              : "Nothing has arrived yet. New testimonials show up here for you to read."
          }
          actions={
            canEdit && (
            <>
              <Button onClick={() => setAddOpen(true)}>
                <Plus className="mr-1.5" /> Add one you already have
              </Button>
              {publishedForm ? (
                <Button variant="outline" onClick={() => void copyFormLink()}>
                  <Link2 className="mr-1.5" /> Copy your form link
                </Button>
              ) : (
                <Button asChild variant="outline">
                  <Link to="/dashboard/forms/new">Create a collection form</Link>
                </Button>
              )}
            </>
            )
          }
        />
      ) : (
        <>
          <label className="relative mb-3 flex h-11 items-center gap-3 rounded-xl border border-input bg-card px-3 text-sm font-medium md:hidden">
            Status
            <select className="h-full min-w-0 flex-1 appearance-none bg-transparent pr-7 text-right text-base text-primary"
              value={tab} onChange={(event) => setTab(event.target.value as LibraryTab)} aria-label="Filter by status">
              {STATUS_TABS.map(({ key, label }) => (
                <option key={key} value={key}>
                  {label} ({filtered.filter((t) => matchesTab(t, key)).length})
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4" />
          </label>
          <div className="mb-5 hidden rounded-2xl border border-border bg-card p-2 shadow-subtle md:block">
            <div className="flex items-center gap-1 overflow-x-auto scrollbar-thin" role="group" aria-label="Filter by status">
              {STATUS_TABS.map(({ key, label }) => {
                const active = tab === key;
                const count = filtered.filter((t) => matchesTab(t, key)).length;
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTab(key)}
                    className={cn(
                      "flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                      active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    {label}
                    <span className={cn(
                      "rounded-md px-1.5 py-0.5 text-xs font-semibold tabular-nums",
                      key === "pending" && count > 0 ? "bg-gold-light text-gold-deep" : active ? "bg-card/15" : "bg-muted text-muted-foreground",
                    )}>{count}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search clients, quotes, email or tags"
                aria-label="Search testimonials"
                className="pl-10"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <LibraryFilters all={all} forms={forms ?? []} filters={filters} onChange={setFilters} count={visible.length} />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" className="flex-1 px-2 sm:flex-none sm:px-3">
                    <ArrowUpDown /> {SORT_LABELS[sort]}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  <DropdownMenuLabel>Sort</DropdownMenuLabel>
                  <DropdownMenuRadioGroup value={sort} onValueChange={(v) => setSort(v as LibrarySort)}>
                    {(Object.keys(SORT_LABELS) as LibrarySort[]).map((key) => (
                      <DropdownMenuRadioItem key={key} value={key}>{SORT_LABELS[key]}</DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <span role="status">{pluralize(visible.length, "result")}</span>
              {filtersActive && visible.length > 0 && <button type="button" onClick={clearFilters} className="inline-flex items-center gap-1 font-medium text-foreground hover:underline"><X className="h-3.5 w-3.5" /> Clear filters</button>}
            </div>
            {canEdit && pending.length > 0 && (tab === "all" || tab === "pending") && (
              <Button variant="ghost" size="sm" className="bg-gold-light text-gold-deep hover:bg-gold-light/70 hover:text-gold-deep" onClick={() => navigate(openPath(pending[0].id, "pending"))}>
                Review {pending.length} pending <ArrowRight />
              </Button>
            )}
          </div>

          {selectedIds.length > 0 && (
            <div className="sticky top-16 z-20 mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-foreground bg-card px-4 py-2.5 shadow-hover lg:top-3">
              <p className="text-sm text-foreground">
                <strong className="tabular-nums">{selectedIds.length}</strong> selected
                <button type="button" onClick={toggleSelectAll} className="ml-3 text-muted-foreground underline underline-offset-2 hover:text-foreground">
                  {allVisibleSelected ? "Clear" : `Select all ${visible.length}`}
                </button>
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                {canEdit && (
                  <>
                    <Button size="sm" onClick={() => setStatus(selectedIds, "approved")} disabled={busy || missingConsent}>
                      <Check className="mr-1" /> Approve
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setStatus(selectedIds, "rejected")} disabled={busy}>
                      <X className="mr-1" /> Reject
                    </Button>
                  </>
                )}
                <Button size="sm" variant="outline" onClick={() => exportRows(activeSelection)}>
                  <Download className="mr-1" /> Export
                </Button>
                {isOwner && (
                  <Button size="sm" variant="outline" className="text-destructive hover:bg-destructive-light hover:text-destructive" disabled={busy} onClick={() => setDeleteIds(selectedIds)}>
                    <Trash2 className="mr-1" /> Delete
                  </Button>
                )}
              </div>
              {canEdit && missingConsent && <p className="w-full text-xs text-warning">Open any testimonial marked “Permission needed” to record consent before approving.</p>}
            </div>
          )}

          {visible.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border px-6 py-16 text-center">
              <h3 className="display text-2xl text-foreground">
                {tab === "pending" && !filtersActive ? "All caught up" : "Nothing matches"}
              </h3>
              <p className="mt-2 text-sm text-muted-foreground">
                {tab === "pending" && !filtersActive
                  ? "Nothing is waiting for review."
                  : "Try a different search or filter."}
              </p>
              {(filtersActive || tab !== "all") && (
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-5"
                  onClick={clearFilters}
                >
                  Clear filters
                </Button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {visible.slice(0, limit).map((t) => (
                <TestimonialCard
                  key={t.id}
                  testimonial={t}
                  selected={selected.has(t.id)}
                  onSelect={(id, isSelected) =>
                    setSelected((prev) => {
                      const next = new Set(prev);
                      if (isSelected) next.add(id);
                      else next.delete(id);
                      return next;
                    })
                  }
                  onOpen={(id) => navigate(openPath(id))}
                  busy={busy}
                  onStatus={(id, status) => setStatus([id], status)}
                  onFeature={setFeatured}
                  onEdit={setEditId}
                  onDelete={(id) => setDeleteIds([id])}
                  canEdit={canEdit}
                  canDelete={isOwner}
                />
              ))}
            </div>
          )}

          {visible.length > limit && (
            <div className="mt-6 text-center">
              <Button variant="outline" onClick={() => setLimit((value) => value + PAGE_SIZE)}>
                Show {Math.min(PAGE_SIZE, visible.length - limit)} more
              </Button>
            </div>
          )}
        </>
      )}

      <TestimonialDrawer
        testimonial={openTestimonial}
        open={!!openTestimonial}
        busy={busy}
        position={openIndex >= 0 ? openIndex + 1 : 0}
        total={visible.length}
        inQueue={tab === "pending" && openIndex >= 0}
        onStep={(step) => {
          const target = visible[openIndex + step];
          if (target) navigate(openPath(target.id), { replace: true });
        }}
        onClose={() => navigate(listPath, { replace: true })}
        onStatus={(id, status) => setStatus([id], status)}
        onFeature={setFeatured}
        onEdit={setEditId}
        onDelete={(id) => setDeleteIds([id])}
        canEdit={canEdit}
        canDelete={isOwner}
      />

      <TestimonialFormDialog open={addOpen} onOpenChange={setAddOpen} />
      <TestimonialFormDialog open={!!editTestimonial} onOpenChange={(open) => !open && setEditId(null)} testimonial={editTestimonial} />
      <ImportDialog existing={all} open={importOpen} onOpenChange={setImportOpen} />

      <AlertDialog open={deleteIds.length > 0} onOpenChange={(open) => !open && setDeleteIds([])}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {deleteIds.length === 1 ? "Delete this testimonial?" : `Delete ${deleteIds.length} testimonials?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              This removes {deleteIds.length === 1 ? "it" : "them"} from every wall and widget. You cannot undo it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageContainer>
  );
}
