import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCheck, CreditCard, FilePlus2, Inbox, Key, LayoutGrid, Library, PanelsTopLeft, Plug, Settings, Users, type LucideIcon } from "lucide-react";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { PersonAvatar } from "@/components/shared/PersonAvatar";
import { useTestimonials } from "@/hooks/use-testimonials";
import { EMPTY_FILTERS, filterTestimonials } from "@/lib/testimonial-library";
import { useWorkspace } from "@/hooks/use-workspace";
import { matchesQuery } from "./workspace";

type Destination = { label: string; icon: LucideIcon; path: string };

const shortcuts: Destination[] = [
  { label: "Needs review", icon: Inbox, path: "/dashboard/testimonials?status=pending" },
  { label: "Approved testimonials", icon: CheckCheck, path: "/dashboard/testimonials?status=approved" },
  { label: "Content library", icon: Library, path: "/dashboard/content/library" },
];
const create: Destination[] = [
  { label: "New collection form", icon: FilePlus2, path: "/dashboard/forms/new" },
  { label: "New wall", icon: PanelsTopLeft, path: "/dashboard/walls/new" },
  { label: "New widget", icon: LayoutGrid, path: "/dashboard/widgets/new" },
];
const settings: Destination[] = [
  { label: "Settings", icon: Settings, path: "/dashboard/settings" },
  { label: "Team", icon: Users, path: "/dashboard/settings/team" },
  { label: "Plan and billing", icon: CreditCard, path: "/dashboard/settings/billing" },
  { label: "Connections", icon: Plug, path: "/dashboard/settings/integrations" },
  { label: "API keys", icon: Key, path: "/dashboard/settings/api" },
];

/** Mount only while open, so a visit to settings never triggers a full inbox read. */
export default function WorkspaceSearch({ pages, onClose }: { pages: Destination[]; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const { data, isLoading, error } = useTestimonials();
  const { canEdit, isError } = useWorkspace();
  const navigate = useNavigate();
  const go = (path: string) => {
    onClose();
    navigate(path);
  };

  const actions = canEdit ? [...shortcuts, ...create] : shortcuts;
  const groups = [
    { label: "Shortcuts", items: actions },
    { label: "Pages", items: pages },
    { label: "Account", items: settings },
  ].map((group) => ({ ...group, items: group.items.filter((item) => matchesQuery(query, item.label, item.path.split("/").pop())) }));

  const matches = query.trim()
    ? filterTestimonials(data ?? [], EMPTY_FILTERS, query).slice(0, 8)
    : [];

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-xl gap-0 overflow-hidden rounded-2xl bg-card p-0">
        <DialogTitle className="sr-only">Search your workspace</DialogTitle>
        <DialogDescription className="sr-only">Find a page, client or testimonial. Use the arrow keys and Enter to open a result.</DialogDescription>
        <Command shouldFilter={false} label="Search your workspace">
          <CommandInput autoFocus placeholder="Find a page, client or quote…" className="h-14 pr-8 text-base" value={query} onValueChange={setQuery} />
          <CommandList className="max-h-[min(60dvh,28rem)] p-2">
            {matches.length > 0 && (
              <CommandGroup heading="Testimonials">
                {matches.map((t) => (
                  <CommandItem key={t.id} value={t.id} onSelect={() => go(`/dashboard/testimonials/${t.id}`)} className="cursor-pointer gap-3 rounded-lg p-3">
                    <PersonAvatar size="sm" name={t.author_name} src={t.author_avatar} />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{t.author_name}</span>
                      <span className="block truncate text-sm text-muted-foreground">{t.content?.trim() || (t.type === "video" ? "Video" : "Voice")}</span>
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {groups.map((group) => group.items.length > 0 && (
              <CommandGroup key={group.label} heading={group.label}>
                {group.items.map(({ label, icon: Icon, path }) => (
                  <CommandItem key={path} value={path} onSelect={() => go(path)} className="cursor-pointer gap-3 rounded-lg p-3">
                    <Icon className="h-4 w-4" aria-hidden /> {label}
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
            {isLoading || error || isError ? (
              <p role="status" className="p-3 text-sm text-muted-foreground">{isLoading ? "Looking up testimonials…" : "Testimonials could not load. You can still search for pages."}</p>
            ) : (
              <CommandEmpty>No match. Try a client name or a word from a quote.</CommandEmpty>
            )}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
