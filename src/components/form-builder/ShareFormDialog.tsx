import { useEffect, useState } from "react";
import { Download, ExternalLink, Mail, QrCode, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { CopyButton } from "@/components/shared/CopyButton";
import { PUBLIC_APP_URL } from "@/lib/config";
import { downloadSign, invitations, invitationText } from "./share";

interface ShareFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  form: { name: string; slug: string; is_published: boolean | null } | null;
  justCreated?: boolean;
}

function PrintableCode({ link, slug }: { link: string; slug: string }) {
  const [qr, setQr] = useState("");
  const [error, setError] = useState(false);
  useEffect(() => {
    let cancelled = false;
    import("qrcode")
      .then(({ default: QRCode }) => QRCode.toDataURL(link, { width: 1200, margin: 4, errorCorrectionLevel: "M", color: { dark: "#103b31", light: "#ffffff" } }))
      .then((url) => { if (!cancelled) setQr(url); })
      .catch(() => { if (!cancelled) setError(true); });
    return () => { cancelled = true; };
  }, [link]);

  if (error) return <p role="alert" className="text-sm text-destructive">Couldn’t make the code. Reopen this tab to try again or share the link above.</p>;

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div className="grid h-48 w-48 shrink-0 place-items-center rounded-xl border bg-white">
        {qr ? <img src={qr} alt="Scan to open this form" className="h-full w-full rounded-xl" /> : <span role="status" className="text-sm">Preparing QR code…</span>}
      </div>
      <div className="space-y-3 text-center sm:text-left">
        <p className="text-sm text-muted-foreground">Use the code on a receipt or print a 5 × 7 inch sign for your counter.</p>
        {qr && (
          <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
            <Button asChild variant="outline" size="sm">
              <a href={qr} download={slug + "-qr-code.png"}><Download /> QR code</a>
            </Button>
            <Button variant="outline" size="sm" onClick={() => downloadSign(qr, link, slug).catch(() => toast.error("Couldn’t make the sign. Download the QR code instead."))}>
              <Download /> 5 × 7 sign
            </Button>
          </div>
        )}
        <p className="text-xs text-muted-foreground">Changing the link later will break printed codes.</p>
      </div>
    </div>
  );
}

function Invitation({ link }: { link: string }) {
  const [preset, setPreset] = useState(0);
  const [name, setName] = useState("");
  const [edited, setEdited] = useState<string | null>(null);
  const message = edited ?? invitationText(preset, name, link);
  const ready = !!message.trim() && message.includes(link);
  const subject = "Would you share your experience?";
  const share = async () => {
    try {
      await navigator.share({ title: subject, text: message });
    } catch (error) {
      if ((error as Error)?.name !== "AbortError") toast.error("Couldn’t open sharing. Copy your message instead.");
    }
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 [&>label]:min-w-0 [&>label>*]:min-w-0">
        <label className="grid gap-1 text-sm font-medium">
          Message
          <select value={preset} className="h-10 rounded-lg border border-input bg-card px-2 font-normal" onChange={(e) => {
            if (edited !== null && !window.confirm("Replace your edited message with this one?")) return;
            setPreset(Number(e.target.value));
            setEdited(null);
          }}>
            {invitations.map((item, i) => <option key={item.title} value={i}>{item.title}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium">
          First name
          <Input value={name} placeholder="Optional" autoComplete="off" disabled={edited !== null} maxLength={50} className="font-normal" onChange={(e) => setName(e.target.value)} />
        </label>
      </div>
      <Label className="sr-only" htmlFor="share-message">Message to send</Label>
      <Textarea id="share-message" rows={6} value={message} className="resize-y text-sm leading-5" onChange={(e) => setEdited(e.target.value)} />
      {!ready && <button className="text-sm font-medium text-foreground underline" onClick={() => setEdited(message.trim() + "\n\n" + link)}>Add the form link back</button>}
      <div className="flex flex-wrap items-center gap-2">
        <CopyButton text={message} size="sm" className="px-2 [&_svg]:mr-0" label="Copy message" disabled={!ready} />
        {ready && <Button asChild variant="outline" size="sm" className="px-2"><a href={`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`}><Mail /> Draft email</a></Button>}
        {typeof navigator.share === "function" && <Button onClick={share} disabled={!ready}><Share2 /> Share</Button>}
        {edited !== null && <Button variant="ghost" size="sm" onClick={() => setEdited(null)}>Reset message</Button>}
      </div>
    </div>
  );
}

export function ShareFormDialog({ open, onOpenChange, form, justCreated }: ShareFormDialogProps) {
  if (!form) return null;
  const link = `${PUBLIC_APP_URL}/collect/${form.slug}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-xl grid-cols-[minmax(0,1fr)] gap-5 overflow-y-auto rounded-2xl bg-card p-5 sm:rounded-2xl sm:p-6" onOpenAutoFocus={(event) => { event.preventDefault(); (event.currentTarget as HTMLElement)?.focus(); }}>
        <DialogHeader className="pr-5 text-left">
          <DialogTitle className="display text-[2rem] font-normal">{!form.is_published ? "Collection paused" : justCreated ? "Your form is live" : "Share this form"}</DialogTitle>
          <DialogDescription className="break-words">
            <strong className="text-foreground">{form.name}</strong>
            {form.is_published ? " · Answers go to Testimonials for review." : " is off. Turn it on in Forms before sharing."}
          </DialogDescription>
        </DialogHeader>
        {form.is_published && (
          <>
            <div>
              <Label htmlFor="share-link">Form link</Label>
              <div className="mt-1.5 flex gap-2">
                <Input id="share-link" readOnly value={link} onFocus={(e) => e.currentTarget.select()} className="min-w-0 font-mono text-sm md:text-sm" />
                <CopyButton text={link} size="default" variant="default" toastMessage="Link copied" className="shrink-0 px-3" />
                <Button asChild variant="outline" size="icon" className="shrink-0" aria-label="Open the form in a new tab">
                  <a href={link} target="_blank" rel="noopener noreferrer"><ExternalLink /></a>
                </Button>
              </div>
            </div>
            <Tabs key={link} defaultValue="message" className="min-w-0">
              <TabsList className="grid h-11 w-full grid-cols-2 rounded-xl">
                <TabsTrigger value="message" className="gap-2 rounded-lg px-1"><Mail className="h-4 w-4" /> Invitation</TabsTrigger>
                <TabsTrigger value="qr" className="gap-2 rounded-lg px-1"><QrCode className="h-4 w-4" /> QR code</TabsTrigger>
              </TabsList>
              <TabsContent value="message" forceMount className="mt-4 data-[state=inactive]:hidden"><Invitation link={link} /></TabsContent>
              <TabsContent value="qr" className="mt-4"><PrintableCode link={link} slug={form.slug} /></TabsContent>
            </Tabs>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
