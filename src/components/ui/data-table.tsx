import { cn } from "@/lib/cn";
import type { ReactNode } from "react";

export type Column<T> = {
  header: string;
  cell: (row: T) => ReactNode;
  className?: string;
  width?: string;
  align?: "left" | "right" | "center";
};

export function DataTable<T>({
  rows,
  columns,
  empty,
  rowKey,
  rowHref,
}: {
  rows: T[];
  columns: Column<T>[];
  empty?: ReactNode;
  rowKey: (row: T, i: number) => string;
  rowHref?: (row: T) => string | undefined;
}) {
  if (!rows.length && empty) return <>{empty}</>;

  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-subtle/50">
              {columns.map((c, i) => (
                <th
                  key={i}
                  className={cn(
                    "text-left font-medium text-muted px-4 h-10 whitespace-nowrap",
                    c.align === "right" && "text-right",
                    c.align === "center" && "text-center"
                  )}
                  style={c.width ? { width: c.width } : undefined}
                >
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr
                key={rowKey(row, i)}
                className="border-b border-border last:border-b-0 hover:bg-subtle/60 transition-colors"
              >
                {columns.map((c, j) => (
                  <td
                    key={j}
                    className={cn(
                      "px-4 py-3 align-middle",
                      c.align === "right" && "text-right",
                      c.align === "center" && "text-center",
                      c.className
                    )}
                  >
                    {rowHref && rowHref(row) ? (
                      <a href={rowHref(row)!} className="block -mx-4 -my-3 px-4 py-3">
                        {c.cell(row)}
                      </a>
                    ) : (
                      c.cell(row)
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
