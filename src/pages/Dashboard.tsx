import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  ArrowRight, ArrowUpRight, Check, ChevronRight, ExternalLink, FileUp, Inbox, LayoutGrid,
  MessageSquareQuote, PanelsTopLeft, PenLine, Plus, Star, TrendingUp, type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useWorkspace } from "@/hooks/use-workspace";
import { useDashboard } from "@/hooks/use-dashboard";
import { useWalls } from "@/hooks/use-walls";
import { useWidgets } from "@/hooks/use-widgets";
import { useSetTestimonialStatus, useTestimonials } from "@/hooks/use-testimonials";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageContainer } from "@/components/shared/PageHeader";
import { EmptyState, ErrorState } from "@/components/shared/States";
import { PersonAvatar } from "@/components/shared/PersonAvatar";
import { Stars } from "@/components/shared/Stars";
import { CopyButton } from "@/components/shared/CopyButton";
import { RequestPanel, SetupChecklist } from "@/components/dashboard/SetupChecklist";
import { summarizeReviews } from "@/components/dashboard/workspace";
import { formatCurrency, pluralize, timeAgo } from "@/lib/format";
import { maskName, type TestimonialRow } from "@/lib/testimonial";
import { PUBLIC_APP_URL } from "@/lib/config";
import { saveErrorMessage } from "@/lib/writes";
import { cn } from "@/lib/utils";

const TestimonialFormDialog = lazy(() => import("@/components/testimonials/TestimonialFormDialog").then((m) => ({ default: m.TestimonialFormDialog })));
const ImportDialog = lazy(() => import("@/components/testimonials/ImportDialog").then((m) => ({ default: m.ImportDialog })));

const INBOX = "/dashboard/testimonials";
const REVIEW = INBOX + "?status=pending";
const APPROVED = INBOX + "?status=approved";

function greeting(now: Date): string {
  const hour = now.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

interface StatProps {
  label: string;
  icon: LucideIcon;
  value: ReactNode;
  detail: ReactNode;
  to: string;
  highlight?: boolean;
}

function Stat({ label, icon: Icon, value, detail, to, highlight }: StatProps) {
  return (
    <Link to={to} className={cn(
      "card-hover group flex min-w-0 flex-col rounded-2xl border bg-card p-4 shadow-subtle sm:p-5",
      highlight && "border-gold/50 bg-gold-light/60",
    )}>
      <div className="flex items-start justify-between gap-2 text-sm font-medium text-muted-foreground">
        {label}
        <Icon className={cn("mt-0.5 hidden h-4 w-4 shrink-0 min-[430px]:block", highlight && "text-gold-deep")} aria-hidden />
      </div>
      <p className="my-2 text-[1.8rem] font-semibold leading-tight tracking-tight tabular-nums [overflow-wrap:anywhere] sm:text-[2.125rem]">{value}</p>
      <div className="text-[0.8125rem] text-muted-foreground">{detail}</div>
    </Link>
  );
}

function SectionLink({ to, label }: { to: string; label: string }) {
  return (
    <Link to={to} className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-primary hover:underline hover:underline-offset-4">
      {label} <ArrowRight className="h-4 w-4" aria-hidden />
    </Link>
  );
}

function reviewText(t: TestimonialRow) {
  return t.content?.trim() || (t.type === "video" ? "Video testimonial" : t.type === "audio" ? "Voice testimonial" : "No written testimonial");
}

function ReviewQueue({ rows, canEdit }: { rows: TestimonialRow[]; canEdit: boolean }) {
  const mutation = useSetTestimonialStatus();
  const approve = (row: TestimonialRow) => {
    if (!canEdit || !row.consent_given) return;
    mutation.mutate({ ids: [row.id], status: "approved" }, {
      onSuccess: () => toast.success("Testimonial approved"),
      onError: (err) => toast.error(saveErrorMessage(err, "Could not approve this testimonial. Check permission and try again.")),
    });
  };

  return (
    <section aria-labelledby="review-title" className="rounded-2xl border bg-card shadow-subtle">
      <div className="flex flex-wrap items-center justify-between gap-3 p-5">
        <h2 id="review-title" className="text-lg">Needs review</h2>
        <SectionLink to={REVIEW} label="View all" />
      </div>
      <ul className="divide-y divide-border-subtle border-t border-border-subtle">
        {rows.slice(0, 4).map((t) => (
          <li key={t.id} className="space-y-3 p-5">
            <Link to={`${INBOX}/${t.id}`} className="group flex min-w-0 items-start gap-3">
              <PersonAvatar name={t.author_name} src={t.author_avatar} />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <span className="truncate text-sm font-semibold group-hover:underline">{t.author_name}</span>
                  <Stars rating={t.rating} size="xs" />
                  <span className="text-xs text-muted-foreground">{timeAgo(t.created_at)}</span>
                </span>
                <span className="mt-1 line-clamp-3 break-words text-sm leading-relaxed text-muted-foreground">{reviewText(t)}</span>
              </span>
            </Link>
            <div className="flex flex-wrap items-center gap-2 sm:pl-[3.25rem]">
              {canEdit && t.consent_given && (
                <Button size="sm" onClick={() => approve(t)} disabled={mutation.isPending}>
                  <Check /> Approve
                </Button>
              )}
              <Button asChild size="sm" variant="outline">
                <Link to={`${INBOX}/${t.id}`}>{!t.consent_given && canEdit ? "Check permission" : "Open"}</Link>
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ApprovedList({ rows, canEdit }: { rows: TestimonialRow[]; canEdit: boolean }) {
  return (
    <section aria-labelledby="approved-title" className="rounded-2xl border bg-card shadow-subtle">
      <div className="flex flex-wrap items-center justify-between gap-3 p-5">
        <h2 id="approved-title" className="text-lg">Ready to share</h2>
        <SectionLink to={APPROVED} label="View all" />
      </div>
      <ul className="divide-y divide-border-subtle border-t border-border-subtle">
        {rows.slice(0, 3).map((t) => (
          <li key={t.id} className="p-5">
            <Link to={`${INBOX}/${t.id}`} className="group block">
              <div className="flex items-center gap-3">
                <PersonAvatar size="sm" name={maskName(t.author_name, t.display_preference)} src={t.display_preference === "full" ? t.author_avatar : null} />
                <span className="min-w-0 flex-1 truncate text-sm font-medium group-hover:underline">{maskName(t.author_name, t.display_preference)}</span>
                <Stars rating={t.rating} />
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              </div>
              <p className="quote mt-3 line-clamp-3 break-words text-[1.4rem]">
                {t.content?.trim() ? <>&ldquo;{t.content.trim()}&rdquo;</> : reviewText(t)}
              </p>
            </Link>
            {canEdit && t.content?.trim() && (
              <Link to={`/dashboard/content?testimonial=${t.id}`} className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline">
                <PenLine className="h-4 w-4" aria-hidden /> Create content
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Showcase({ canEdit }: { canEdit: boolean }) {
  const walls = useWalls();
  const widgets = useWidgets();
  if (walls.error || widgets.error) {
    return <ErrorState title="Showcase could not load" onRetry={() => { void walls.refetch(); void widgets.refetch(); }} />;
  }
  if (walls.isLoading || widgets.isLoading) return <Skeleton className="h-40 rounded-2xl" />;

  const published = (walls.data ?? []).filter((w) => w.is_published);
  const active = (widgets.data ?? []).filter((w) => w.is_active);
  const link = published[0] ? `${PUBLIC_APP_URL}/wall/${published[0].slug}` : "";
  const createWall = canEdit && !walls.data?.length;
  const createWidget = canEdit && !widgets.data?.length;

  return (
    <section aria-labelledby="showcase-title" className="rounded-2xl border bg-card p-5 shadow-subtle">
      <h2 id="showcase-title" className="text-lg">Showcase</h2>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
        {published.length || active.length || !canEdit
          ? `${pluralize(published.length, "published wall")} · ${pluralize(active.length, "active widget")}`
          : "Give your approved testimonials a page or add them to your website."}
      </p>
      {link && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-border-subtle bg-background px-3 py-2">
          <a href={link} target="_blank" rel="noopener noreferrer" className="flex min-w-0 flex-1 items-center gap-2 text-sm font-medium hover:underline">
            <span className="truncate">{published[0].name}</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden />
          </a>
          <CopyButton iconOnly text={link} label="Copy published wall link" toastMessage="Wall link copied" />
        </div>
      )}
      <div className="mt-4 divide-y border-t">
        <Link to={createWall ? "/dashboard/walls/new" : "/dashboard/walls"} className="flex items-center gap-2 py-3 text-sm font-medium hover:underline">
          <PanelsTopLeft className="h-4 w-4" /> {createWall ? "Build a wall" : "View walls"} <ChevronRight className="ml-auto h-4 w-4" />
        </Link>
        <Link to={createWidget ? "/dashboard/widgets/new" : "/dashboard/widgets"} className="flex items-center gap-2 pb-0.5 pt-3 text-sm font-medium hover:underline">
          <LayoutGrid className="h-4 w-4" /> {createWidget ? "Create a widget" : "View widgets"} <ChevronRight className="ml-auto h-4 w-4" />
        </Link>
      </div>
    </section>
  );
}

function Overview({ rows, canEdit }: { rows: TestimonialRow[]; canEdit: boolean }) {
  const stats = useMemo(() => summarizeReviews(rows), [rows]);
  const sales = useDashboard();
  const earners = sales.error ? [] : sales.drivers.filter((d) => d.revenue > 0).slice(0, 5);
  const salesDetail = sales.revenueTrend
    ? `${sales.revenueTrend > 0 ? "+" : ""}${sales.revenueTrend}% vs last month`
    : "Logged this month";

  return (
    <>
      <section aria-label="Workspace overview" className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:gap-4">
        <Stat label="Testimonials" icon={MessageSquareQuote} value={stats.total.toLocaleString()} detail={`${stats.lastWeek} in the last 7 days`} to={INBOX} />
        <Stat label="Needs review" icon={Inbox} value={stats.pending.length} detail={stats.pending.length ? "Open inbox →" : "All caught up"} to={REVIEW} highlight={stats.pending.length > 0} />
        <Stat label="Average rating" icon={Star} value={stats.average != null ? stats.average.toFixed(1) : "–"} detail={stats.ratingCount ? pluralize(stats.ratingCount, "rating") : "No ratings yet"} to="/dashboard/analytics" />
        <Stat label="Sales" icon={TrendingUp} value={sales.isLoading || sales.error ? "–" : formatCurrency(sales.revenueThisMonth)} detail={sales.error ? "Unavailable" : sales.isLoading ? "Loading…" : salesDetail} to="/dashboard/analytics" />
      </section>
      {sales.error && <p role="alert" className="text-sm">Sales could not load. <button className="underline" onClick={() => void sales.refetch()}>Try again</button></p>}
      <div className="grid items-start gap-5 md:grid-cols-[minmax(0,1fr)_minmax(18rem,34%)]">
        <div className="grid min-w-0 gap-5">
          {stats.pending.length > 0 && <ReviewQueue rows={stats.pending} canEdit={canEdit} />}
          {stats.ready.length > 0 && <ApprovedList rows={stats.ready} canEdit={canEdit} />}
          {!stats.pending.length && !stats.ready.length && (
            <EmptyState icon={MessageSquareQuote} title="No testimonials ready to share" description="Approved testimonials with recorded permission will appear here." actions={<SectionLink to={INBOX} label="View testimonials" />} />
          )}
        </div>
        <div className="grid min-w-0 gap-5">
          {canEdit && <RequestPanel />}
          <Showcase canEdit={canEdit} />
        </div>
      </div>
      {earners.length > 0 && (
        <section aria-labelledby="earners-title" className="rounded-2xl border bg-card shadow-subtle">
          <div className="flex flex-wrap items-center justify-between gap-3 p-5">
            <h2 id="earners-title" className="text-lg">Top earners</h2>
            <SectionLink to="/dashboard/analytics" label="Results" />
          </div>
          <ol className="divide-y divide-border-subtle border-t border-border-subtle">
            {earners.map((d) => (
              <li key={d.id}>
                <Link to={`${INBOX}/${d.id}`} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-muted/40">
                  <span className="w-5 text-sm text-muted-foreground">{d.rank}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{d.name}</span>
                    {d.company && <span className="block truncate text-xs text-muted-foreground">{d.company}</span>}
                  </span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums text-success">{formatCurrency(d.revenue)}</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden />
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}

export default function Dashboard() {
  const { profile } = useAuth();
  const { canEdit } = useWorkspace();
  const { data, isLoading, error, refetch } = useTestimonials();
  const [dialog, setDialog] = useState<"add" | "import" | null>(null);
  const firstName = profile?.full_name?.trim().split(/\s+/)[0];
  const today = new Date();

  useEffect(() => { document.title = "Home | Happy Client"; }, []);

  return (
    <PageContainer className="space-y-6 xl:space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="mb-2 text-sm font-medium text-muted-foreground">
            {today.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
          </p>
          <h1 className="break-words text-[1.85rem] font-semibold leading-tight tracking-[-0.045em] sm:text-[2.25rem]">
            {greeting(today)}{firstName ? `, ${firstName}` : ""}
          </h1>
        </div>
        {!!data?.length && canEdit && (
          <div className="flex flex-wrap gap-2 max-[350px]:[&_button]:px-2.5">
            <Button variant="outline" onClick={() => setDialog("import")}><FileUp /> Import CSV</Button>
            <Button onClick={() => setDialog("add")}><Plus /> Add testimonial</Button>
          </div>
        )}
      </header>
      {error ? (
        <ErrorState title="Your dashboard did not load" error={error} onRetry={() => void refetch()} />
      ) : isLoading ? (
        <div className="space-y-5" role="status" aria-label="Loading dashboard">
          <Skeleton className="h-32 rounded-2xl" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      ) : data?.length ? (
        <Overview rows={data} canEdit={canEdit} />
      ) : canEdit ? (
        <SetupChecklist onAdd={() => setDialog("add")} onImport={() => setDialog("import")} />
      ) : (
        <EmptyState icon={Inbox} title="No testimonials yet" description="The first reply your team collects will appear here." />
      )}
      {canEdit && dialog && (
        <Suspense fallback={<p role="status">Opening…</p>}>
          {dialog === "add"
            ? <TestimonialFormDialog open onOpenChange={(open) => !open && setDialog(null)} />
            : <ImportDialog open existing={data ?? []} onOpenChange={(open) => !open && setDialog(null)} />}
        </Suspense>
      )}
    </PageContainer>
  );
}
