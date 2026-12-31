import { cn } from "@/lib/cn";

type Tone = "default" | "success" | "warn" | "danger" | "info" | "brand";

const tones: Record<Tone, string> = {
  default: "bg-subtle text-fg border-border",
  success: "bg-success/10 text-success border-success/30",
  warn: "bg-warn/10 text-warn border-warn/30",
  danger: "bg-danger/10 text-danger border-danger/30",
  info: "bg-blue-500/10 text-blue-700 border-blue-500/30 dark:text-blue-300",
  brand: "bg-brand/10 text-brand border-brand/30",
};

export function Badge({
  children,
  tone = "default",
  className,
}: {
  children: React.ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 h-6 px-2 rounded-full border text-xs font-medium",
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}
