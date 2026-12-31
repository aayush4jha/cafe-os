import type { LucideIcon } from "lucide-react";

export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
}: {
  icon?: LucideIcon;
  title: string;
  body?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="card p-10 text-center flex flex-col items-center">
      {Icon && (
        <div className="h-12 w-12 rounded-2xl bg-subtle grid place-items-center mb-4">
          <Icon className="h-6 w-6 text-muted" />
        </div>
      )}
      <h3 className="font-semibold">{title}</h3>
      {body && <p className="mt-1 text-sm text-muted max-w-md">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
