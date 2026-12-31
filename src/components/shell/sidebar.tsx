"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type LucideIcon, LogOut } from "lucide-react";
import { cn } from "@/lib/cn";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  group?: string;
};

export function Sidebar({
  title,
  items,
  user,
}: {
  title: string;
  items: NavItem[];
  user: { email: string | null; role: string | null; full_name: string | null };
}) {
  const pathname = usePathname();
  const groups = Array.from(new Set(items.map((i) => i.group ?? "")));

  return (
    <aside className="w-64 shrink-0 border-r border-border bg-surface flex flex-col h-screen sticky top-0">
      <div className="h-16 px-4 flex items-center gap-2 border-b border-border">
        <div className="h-8 w-8 rounded-lg bg-brand text-brand-fg grid place-items-center font-bold">C</div>
        <div className="leading-tight">
          <div className="font-semibold text-sm">Cafe OS</div>
          <div className="text-xs text-muted">{title}</div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-5">
        {groups.map((g) => (
          <div key={g || "main"}>
            {g && <div className="label px-2 mb-2">{g}</div>}
            <ul className="space-y-1">
              {items
                .filter((i) => (i.group ?? "") === g)
                .map((i) => {
                  const active = pathname === i.href || pathname.startsWith(i.href + "/");
                  const Icon = i.icon;
                  return (
                    <li key={i.href}>
                      <Link
                        href={i.href}
                        className={cn(
                          "flex items-center gap-2 h-9 px-2 rounded-lg text-sm",
                          active
                            ? "bg-subtle text-fg font-medium"
                            : "text-muted hover:text-fg hover:bg-subtle"
                        )}
                      >
                        <Icon className="h-4 w-4" />
                        {i.label}
                      </Link>
                    </li>
                  );
                })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-border">
        <div className="px-2 pb-3">
          <div className="text-sm font-medium truncate">{user.full_name ?? user.email}</div>
          <div className="text-xs text-muted capitalize">{user.role ?? "—"}</div>
        </div>
        <form action="/logout" method="post">
          <button type="submit" className="btn w-full h-9 text-sm">
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </form>
      </div>
    </aside>
  );
}
