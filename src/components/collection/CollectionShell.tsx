import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { LogoMark } from "@/components/shared/Logo";

interface CollectionShellProps {
  company: string;
  logo: string | null;
  brand: string;
  current: number;
  steps: string[];
  children: ReactNode;
}

export function CollectionShell({ company, logo, brand, current, steps, children }: CollectionShellProps) {
  return (
    <div className="min-h-screen bg-background [overflow-wrap:anywhere]" style={{ backgroundImage: `radial-gradient(ellipse at top, ${brand}10, transparent 70%)` }}>
      <main className="mx-auto w-full max-w-[38rem] px-3 pb-10 pt-6 sm:px-5 sm:pt-12">
        <header className="mb-5 flex items-center justify-center text-center sm:mb-7">
          {logo ? (
            <img src={logo} alt={company} className="h-12 max-w-[15rem] object-contain" />
          ) : (
            <p className="text-xl font-semibold tracking-tight sm:text-2xl">{company}</p>
          )}
        </header>
        <div className="rounded-[1.6rem] border bg-card shadow-[0_18px_54px_-28px_rgba(16,50,40,0.24)]">
          {current >= 0 && (
            <ol aria-label="Your progress" className="flex gap-1 border-b border-border-subtle px-4 py-5 sm:gap-3 sm:px-9">
              {steps.map((label, i) => (
                <li key={label} className="min-w-0 flex-1" aria-current={i === current ? "step" : undefined}>
                  <div className="mb-2 flex items-center gap-1 text-xs font-medium leading-snug sm:text-sm">
                    {i < current && <Check className="hidden h-4 w-4 text-success sm:block" aria-hidden="true" />}
                    <span className={i === current ? "font-semibold" : "text-muted-foreground"}>{label}</span>
                    <span className="sr-only">{i < current ? " complete" : ` ${i + 1} of ${steps.length}`}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted" style={i <= current ? { backgroundColor: brand } : undefined} />
                </li>
              ))}
            </ol>
          )}
          <div className="px-4 py-6 sm:px-9 sm:py-8">{children}</div>
        </div>
        <footer className="mt-7 text-center">
          <a href="/" target="_blank" rel="noopener" className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground">
            <LogoMark className="h-5 w-5" /> Collected with Happy Client
          </a>
        </footer>
      </main>
    </div>
  );
}
