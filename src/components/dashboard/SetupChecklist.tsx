import { lazy, Suspense, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ExternalLink, FileUp, Mail, MessageSquareQuote, PanelsTopLeft, Plus, QrCode, ShieldCheck, Star } from "lucide-react";
import { useForms } from "@/hooks/use-forms";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/shared/States";
import { CopyButton } from "@/components/shared/CopyButton";
import { PUBLIC_APP_URL } from "@/lib/config";
import { cn } from "@/lib/utils";
import { currentForm } from "./workspace";

const ShareFormDialog = lazy(() => import("@/components/form-builder/ShareFormDialog").then((m) => ({ default: m.ShareFormDialog })));

function InvitationArt() {
  return (
    <div aria-hidden className="pointer-events-none relative hidden h-56 w-64 shrink-0 items-center justify-center md:flex">
      <div className="absolute h-52 w-52 rounded-full border border-white/15 ring-[2.5rem] ring-white/[0.035]" />
      <div className="absolute inset-x-10 top-9 h-32 -rotate-[14deg] rounded-2xl border border-primary/10 bg-[#e5eee4] shadow-xl" />
      <div className="relative w-48 rotate-[7deg] rounded-2xl bg-[#fffdf5] p-5 text-primary shadow-lift">
        <div className="flex gap-1.5">{Array.from({ length: 5 }, (_, i) => <Star key={i} size={19} className="fill-[#f6bf49] text-[#f6bf49]" />)}</div>
        <div className="mt-5 h-2 rounded-full bg-primary/15" />
        <div className="mt-2 h-2 w-3/4 rounded-full bg-primary/15" />
        <div className="mt-5 flex items-center gap-2">
          <div className="h-6 w-6 rounded-full bg-primary/20" />
          <div className="h-2 w-16 rounded-full bg-primary/30" />
        </div>
      </div>
      <div className="absolute bottom-5 right-4 -rotate-12 rounded-full bg-[#ffd36c] p-4 text-primary shadow-lg">
        <Mail size={30} strokeWidth={1.8} />
      </div>
    </div>
  );
}

interface RequestPanelProps {
  first?: boolean;
}

/** Only the links that are accepting new replies can be shared from Home. */
export function RequestPanel({ first = false }: RequestPanelProps) {
  const { data: forms, error, isLoading, refetch } = useForms();
  const [selectedId, setSelectedId] = useState("");
  const [shareId, setShareId] = useState<string | null>(null);
  const { active, selected } = currentForm(forms ?? [], selectedId);
  const shareForm = active.find((f) => f.id === shareId);
  const link = selected ? `${PUBLIC_APP_URL}/collect/${selected.slug}` : "";
  const inactive = !selected && !!forms?.length;

  if (error) return <ErrorState title="Your forms could not load" onRetry={() => void refetch()} />;
  if (isLoading) return <Skeleton className={cn("rounded-2xl", first ? "h-72" : "h-56")} aria-label="Loading forms" />;

  return (
    <section aria-labelledby="request-title" className={cn(
      "relative flex min-w-0 items-center justify-between gap-6 overflow-hidden rounded-2xl bg-primary p-6 text-primary-foreground shadow-subtle",
      first && "sm:p-9 lg:px-10 xl:px-12",
    )}>
      <div className="relative z-10 min-w-0 max-w-md">
        {!first && <Mail className="mb-4 h-6 w-6 text-[#ffd36c]" aria-hidden />}
        <h2 id="request-title" className={first ? "display text-[2.5rem] sm:text-[3.25rem]" : "text-lg"}>
          {first ? (
            selected ? <>Send your <em className="text-[#ffd36c]">first invitation.</em></> : <>Collect your <em className="text-[#ffd36c]">first testimonial.</em></>
          ) : "Request a testimonial"}
        </h2>
        <p className={cn("mt-2 text-sm leading-relaxed text-primary-foreground/85", first && "mt-4 text-base")}>
          {selected
            ? "Copy your link or get a message and QR code to share. Clients can reply without an account."
            : inactive
              ? "Your forms are turned off. Turn one on to start collecting replies."
              : "Choose a few questions and get one link you can send to any client."}
        </p>
        {selected ? (
          <>
            <div className="mt-5 flex min-w-0 items-center gap-2 rounded-xl border border-primary-foreground/25 bg-primary-foreground/10 px-3">
              {active.length > 1 ? (
                <select
                  aria-label="Collection form"
                  value={selected.id}
                  onChange={(e) => setSelectedId(e.target.value)}
                  className="h-11 min-w-0 flex-1 cursor-pointer truncate bg-transparent text-base sm:text-sm"
                >
                  {active.map((f) => <option key={f.id} value={f.id} className="bg-card text-foreground">{f.name}</option>)}
                </select>
              ) : (
                <span className="min-w-0 flex-1 truncate py-3 text-sm font-medium" title={selected.name}>{selected.name}</span>
              )}
              <a href={link} className="flex h-11 w-8 shrink-0 items-center justify-end" target="_blank" rel="noopener noreferrer" aria-label="Open form in a new tab">
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <CopyButton key={link} text={link} size="default" label="Copy link" toastMessage="Form link copied" className="flex-1 border-0 bg-[#ffd36c] px-3 font-semibold text-primary hover:bg-[#ffe4a8]" />
              <Button onClick={() => setShareId(selected.id)} variant="outline" className="flex-1 border-primary-foreground/35 bg-transparent px-3 text-primary-foreground hover:bg-primary-foreground/10">
                <QrCode /> Share
              </Button>
            </div>
            {shareForm && (
              <Suspense fallback={<p className="mt-3 text-sm" role="status">Opening share tools…</p>}>
                <ShareFormDialog key={shareForm.id} open onOpenChange={(open) => { if (!open) setShareId(null); }} form={shareForm} />
              </Suspense>
            )}
          </>
        ) : (
          <Button asChild size={first ? "lg" : "default"} className="mt-6 bg-[#ffd36c] font-semibold text-primary hover:bg-[#ffe4a8]">
            <Link to={inactive ? "/dashboard/forms" : "/dashboard/forms/new"}>
              {inactive ? "Manage forms" : "Create form"} <ArrowRight />
            </Link>
          </Button>
        )}
      </div>
      {first && <InvitationArt />}
    </section>
  );
}

export function SetupChecklist({ onAdd, onImport }: { onAdd: () => void; onImport: () => void }) {
  return (
    <>
      <RequestPanel first />
      <section className="grid gap-6 px-1 py-1 sm:grid-cols-3 sm:gap-8" aria-label="How it works">
        {[
          { Icon: MessageSquareQuote, title: "Collect", body: "Ask for a story in writing, by voice or on video." },
          { Icon: ShieldCheck, title: "Review", body: "Check the client’s words and permission before approving." },
          { Icon: PanelsTopLeft, title: "Showcase", body: "Publish a page of testimonials or add a widget to your site." },
        ].map(({ Icon, title, body }) => (
          <div key={title} className="flex items-start gap-3.5 sm:block">
            <Icon className="mt-0.5 h-6 w-6 shrink-0 text-primary sm:mb-3" aria-hidden strokeWidth={1.65} />
            <div>
              <h2 className="text-base">{title}</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{body}</p>
            </div>
          </div>
        ))}
      </section>
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-card p-5 shadow-subtle sm:p-6">
        <div>
          <h2 className="text-base">Already have testimonials?</h2>
          <p className="mt-1 text-sm text-muted-foreground">Bring in the ones you have permission to use.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={onAdd}><Plus /> Add one</Button>
          <Button variant="outline" onClick={onImport}><FileUp /> Import CSV</Button>
        </div>
      </section>
    </>
  );
}
