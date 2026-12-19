import { cn } from "@/lib/utils";

interface LogoProps {
  className?: string;
  markOnly?: boolean;
  size?: "sm" | "md" | "lg";
}

const SIZES = {
  sm: { mark: "size-7", text: "text-[1.1rem]" },
  md: { mark: "size-9", text: "text-[1.4rem]" },
  lg: { mark: "size-11", text: "text-[1.7rem]" },
};

export function LogoMark({ className }: { className?: string }) {
  return <img src="/favicon.svg" alt="" width="36" height="36" className={cn("shrink-0", className)} />;
}

export function Logo({ className, markOnly, size = "md" }: LogoProps) {
  const s = SIZES[size];
  return (
    <span className={cn("inline-flex items-center gap-2 whitespace-nowrap text-foreground", className)}>
      <LogoMark className={s.mark} />
      {!markOnly && (
        <span className={cn("font-sans font-[760] leading-none tracking-[-.055em]", s.text)}>Happy Client</span>
      )}
    </span>
  );
}
