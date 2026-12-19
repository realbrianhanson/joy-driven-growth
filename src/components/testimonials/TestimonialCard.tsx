import { Check, Mic, MoreHorizontal, Pencil, Play, RotateCcw, ShieldAlert, Star, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PersonAvatar } from "@/components/shared/PersonAvatar";
import { Stars } from "@/components/shared/Stars";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatCurrency, roleLine, timeAgo } from "@/lib/format";
import { sourceLabel, type TestimonialRow, type TestimonialStatus } from "@/lib/testimonial";
import { cn } from "@/lib/utils";

interface TestimonialCardProps {
  testimonial: TestimonialRow;
  selected: boolean;
  busy: boolean;
  onSelect: (id: string, selected: boolean) => void;
  onOpen: (id: string) => void;
  onStatus: (id: string, status: TestimonialStatus) => void;
  onFeature: (id: string, featured: boolean) => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  /** False for a view-only team member. Hides every action that changes data. */
  canEdit?: boolean;
  /** Only the account owner may delete. */
  canDelete?: boolean;
}

/** One testimonial in the inbox. Every action works by touch; nothing hides behind hover. */
export function TestimonialCard({ testimonial: t, selected, busy, onSelect, onOpen, onStatus, onFeature, onEdit, onDelete, canEdit = true, canDelete = true }: TestimonialCardProps) {
  const status = t.status ?? "pending";
  const text = (t.content ?? "").trim();
  const role = roleLine(t.author_title, t.author_company);
  const sales = Number(t.revenue_attributed ?? 0);
  const isMedia = t.type === "video" || t.type === "audio";

  return (
    <article
      className={cn(
        "group relative flex h-full min-w-0 flex-col rounded-2xl border bg-card shadow-subtle transition-all duration-200 hover:border-border-hover hover:shadow-hover",
        selected ? "border-foreground ring-1 ring-foreground" : "border-border",
      )}
    >
      <div className="flex items-center justify-between gap-2 px-5 pt-4">
        <div className="flex items-center gap-3">
          <Checkbox
            checked={selected}
            onCheckedChange={(checked) => onSelect(t.id, checked === true)}
            aria-label={`Select testimonial from ${t.author_name}`}
          />
          <StatusBadge status={status} className={cn(
            "rounded-full px-2.5 py-1",
            status === "pending" ? "bg-warning-light" : status === "approved" ? "bg-success-light" : "bg-muted",
          )} />
        </div>
        {canEdit ? (
        <button
          type="button"
          onClick={() => onFeature(t.id, !t.is_featured)}
          aria-pressed={!!t.is_featured}
          aria-label={t.is_featured ? "Remove from featured" : "Mark as featured"}
          className="rounded-lg p-2.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <Star className={cn("h-4 w-4", t.is_featured && "fill-gold text-gold")} strokeWidth={1.75} />
        </button>
        ) : (
          t.is_featured && <Star className="m-1.5 h-4 w-4 fill-gold text-gold" strokeWidth={1.75} aria-label="Featured" />
        )}
      </div>

      <button type="button" onClick={() => onOpen(t.id)} className="flex min-w-0 flex-1 flex-col items-start px-5 pb-5 pt-3 text-left focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
        <span className="sr-only">Open testimonial from {t.author_name}</span>

        <span className="mb-4 flex w-full min-w-0 items-center gap-3">
          <PersonAvatar name={t.author_name} src={t.author_avatar} size="md" className="bg-primary-light text-primary" />
          <span className="min-w-0">
            <span className="block truncate text-[0.9375rem] font-semibold text-foreground">{t.author_name}</span>
            {role && <span className="block truncate text-xs text-muted-foreground">{role}</span>}
          </span>
        </span>
        {isMedia && (
          <span className="mb-3 flex items-center gap-2.5 rounded-xl bg-muted px-3 py-2.5 text-sm text-foreground">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
              {t.type === "video" ? <Play className="ml-0.5 h-3.5 w-3.5 fill-current" /> : <Mic className="h-3.5 w-3.5" />}
            </span>
            {t.type === "video" ? "Video testimonial" : "Voice testimonial"}
          </span>
        )}

        {text ? (
          <span className="quote line-clamp-5 max-w-full text-[1.35rem] leading-[1.3] text-foreground [overflow-wrap:anywhere]">
            &ldquo;{text}&rdquo;
          </span>
        ) : (
          !isMedia && <span className="text-sm italic text-muted-foreground">No written text.</span>
        )}

        <span className="mt-auto flex w-full flex-col items-start gap-2.5 pt-4 empty:hidden">
          <Stars rating={t.rating} size="md" />
          {!!t.tags?.length && (
            <span className="flex max-w-full items-center gap-1.5">
              {t.tags.slice(0, 2).map((tag) => (
                <span key={tag} className="truncate rounded-md bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">{tag}</span>
              ))}
              {t.tags.length > 2 && <span className="shrink-0 text-xs text-muted-foreground">+{t.tags.length - 2}</span>}
            </span>
          )}
          {!t.consent_given && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-warning">
              <ShieldAlert className="h-4 w-4" /> Permission needed
            </span>
          )}
        </span>
      </button>

      <div className="flex items-center justify-between gap-2 border-t border-border-subtle px-5 py-2.5">
        <p className="min-w-0 truncate text-xs text-muted-foreground">
          {timeAgo(t.created_at)} · {sourceLabel(t.source)}
          {sales > 0 && <span className="ml-1.5 font-semibold text-success">· {formatCurrency(sales)}</span>}
        </p>
        {canEdit && (
        <div className="flex shrink-0 items-center gap-1">
          {status === "pending" && (
            <Button size="sm" disabled={busy} onClick={() => t.consent_given ? onStatus(t.id, "approved") : onOpen(t.id)}>
              {t.consent_given ? <><Check /> Approve</> : "Review"}
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" disabled={busy} className="h-9 w-9" aria-label={`More actions for ${t.author_name}`}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              {status !== "approved" && t.consent_given && (
                <DropdownMenuItem onSelect={() => onStatus(t.id, "approved")}>
                  <Check className="mr-2 h-4 w-4" /> Approve
                </DropdownMenuItem>
              )}
              {status !== "rejected" && (
                <DropdownMenuItem onSelect={() => onStatus(t.id, "rejected")}>
                  <X className="mr-2 h-4 w-4" /> Reject
                </DropdownMenuItem>
              )}
              {status !== "pending" && (
                <DropdownMenuItem onSelect={() => onStatus(t.id, "pending")}>
                  <RotateCcw className="mr-2 h-4 w-4" /> Move to review
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onSelect={() => onEdit(t.id)}>
                <Pencil className="mr-2 h-4 w-4" /> Edit
              </DropdownMenuItem>
              {canDelete && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => onDelete(t.id)} className="text-destructive focus:text-destructive">
                    <Trash2 className="mr-2 h-4 w-4" /> Delete
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        )}
      </div>
    </article>
  );
}
