"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function TablesLive() {
  const router = useRouter();
  useEffect(() => {
    const supa = createClient();
    const ch = supa
      .channel("tables-and-orders")
      .on("postgres_changes", { event: "*", schema: "public", table: "tables" }, () => router.refresh())
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => router.refresh())
      .subscribe();
    return () => {
      supa.removeChannel(ch);
    };
  }, [router]);
  return null;
}
