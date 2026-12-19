import { ArrowLeft, ArrowRight, BookOpenText, FilePlus2, MessagesSquare, NotepadText, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageContainer } from "@/components/shared/PageHeader";
import { FORM_TEMPLATES, type FormTemplate } from "@/lib/form-templates";
import { cn } from "@/lib/utils";
import { toPrompts, type Question } from "./types";

export interface TemplateChoice {
  name: string | null;
  prompts: Question[];
  requireRating: boolean;
  videoFirst: boolean;
}

interface Props {
  onBack: () => void;
  onPick: (choice: TemplateChoice) => void;
}

const icons = { marketing: BookOpenText, quick: MessagesSquare, casestudy: NotepadText, video: Video, blank: FilePlus2 };

export function TemplatePicker({ onBack, onPick }: Props) {
  const pick = (template: FormTemplate) => {
    const { prompts, hasRequiredRating } = toPrompts(template.questions);
    onPick({
      name: template.id === "blank" ? null : template.name,
      // The recorder already includes an optional written note.
      prompts: template.id === "video" ? prompts.slice(0, 1) : prompts,
      requireRating: hasRequiredRating,
      videoFirst: template.id === "video",
    });
  };

  return (
    <PageContainer className="max-w-5xl">
      <Button variant="ghost" size="sm" onClick={onBack} className="-ml-2 mb-4"><ArrowLeft /> Forms</Button>
      <h1 className="page-title">Choose your questions</h1>
      <p className="mt-2 text-muted-foreground">Pick a starting point. You can edit every question and preview the form before sharing.</p>
      <ul className="mt-7 grid gap-4 md:grid-cols-2">
        {FORM_TEMPLATES.map((template) => {
          const Icon = icons[template.id as keyof typeof icons] ?? FilePlus2;
          const prompt = template.questions.find((q) => q.type !== "rating");
          const featured = template.recommended;
          return (
            <li key={template.id} className={featured ? "md:col-span-2" : ""}>
              <button type="button" onClick={() => pick(template)} className={cn(
                "group flex h-full w-full flex-col gap-4 rounded-2xl border p-5 text-left transition-all sm:p-6",
                featured ? "border-primary bg-primary text-primary-foreground hover:bg-primary-hover" : "card-hover bg-card shadow-subtle",
              )}>
                <span className="flex w-full items-center gap-3">
                  <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl", featured ? "bg-gold text-foreground" : "bg-accent")}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="text-lg font-semibold tracking-tight">{template.name}</span>
                  {featured && <span className="hidden rounded-full bg-white/10 px-3 py-1 text-xs font-medium sm:inline">Recommended</span>}
                  <ArrowRight className="ml-auto h-5 w-5 shrink-0 transition-transform group-hover:translate-x-1" />
                </span>
                <span className={cn("text-sm", featured ? "text-primary-foreground/85" : "text-muted-foreground")}>
                  {template.id === "blank" ? "Start with a rating and an open response, then add your own questions." : template.description}
                </span>
                {prompt && (
                  <span className={cn("quote mt-auto w-full border-t pt-4 text-[1.35rem] italic", featured ? "border-white/20 text-gold-light sm:text-[1.7rem]" : "border-border-subtle")}>
                    “{prompt.question}”
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </PageContainer>
  );
}
