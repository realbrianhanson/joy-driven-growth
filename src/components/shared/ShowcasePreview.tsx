import { useState, type ReactNode } from "react";
import { Maximize2, Monitor, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ScaledPreview } from "./ScaledPreview";
import { cn } from "@/lib/utils";

interface ShowcasePreviewProps {
  title: string;
  desktopWidth?: number;
  children: ReactNode;
  controls?: ReactNode;
  description?: string;
}

/** Both preview sizes use the exact same renderer as the public URL. */
export function ShowcasePreview({ title, children, controls, description, desktopWidth = 1360 }: ShowcasePreviewProps) {
  const [phone, setPhone] = useState(() => window.matchMedia?.("(max-width: 639px)").matches ?? false);
  const [open, setOpen] = useState(false);
  const devices = (
    <div className="flex gap-1 rounded-xl border bg-background p-1" role="group" aria-label="Preview size">
      {[{ icon: Monitor, label: "Desktop", phone: false }, { icon: Smartphone, label: "Phone", phone: true }].map((device) => (
        <button key={device.label} type="button" onClick={() => setPhone(device.phone)}
          aria-pressed={device.phone === phone}
          className={cn("flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-colors",
            device.phone === phone ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
          <device.icon className="h-4 w-4" aria-hidden="true" /> {device.label}
        </button>
      ))}
    </div>
  );
  const frame = (
    <div className={cn("mx-auto w-full overflow-hidden border border-border bg-card", phone ? "rounded-3xl" : "rounded-xl")} style={{ maxWidth: phone ? 390 : desktopWidth }}>
      <ScaledPreview designWidth={phone ? 390 : desktopWidth}>{children}</ScaledPreview>
    </div>
  );

  return (
    <aside className="min-w-0 scroll-mt-44 lg:col-span-7" aria-label={title} id="design-preview">
      <div className="rounded-2xl border bg-card p-3 shadow-subtle lg:sticky lg:top-20">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="ml-1 hidden text-sm font-semibold xl:block">Live preview</p>
          {devices}
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button type="button" size="icon" variant="ghost" aria-label="Expand preview" title="Expand preview">
                <Maximize2 />
              </Button>
            </DialogTrigger>
            <DialogContent aria-describedby={undefined} className="w-[97vw] max-w-[1440px] gap-3 rounded-2xl bg-background p-3 sm:p-5">
              <div className="flex flex-wrap items-center gap-3 pr-10">
                <DialogTitle className="text-base">{title}</DialogTitle>
                {devices}
                {controls}
              </div>
              <div className="max-h-[calc(100dvh-11rem)] overflow-y-auto scrollbar-thin">{frame}</div>
            </DialogContent>
          </Dialog>
        </div>
        {controls}
        <div className="max-h-[calc(100dvh-17rem)] min-h-40 overflow-y-auto rounded-xl bg-muted/70 scrollbar-thin">
          {!open && frame}
        </div>
        {description && <p className="mx-1 mb-1 mt-3 text-xs text-muted-foreground">{description}</p>}
      </div>
    </aside>
  );
}
