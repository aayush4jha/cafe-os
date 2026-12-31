"use client";

import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid, Legend } from "recharts";
import { formatMoney } from "@/lib/money";

export function RevenueChart({
  data,
}: {
  data: Array<{ day: string; net: number; cogs: number; profit: number }>;
}) {
  return (
    <div className="h-72">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 16, left: -8, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--border))" />
          <XAxis dataKey="day" stroke="rgb(var(--muted))" fontSize={11} />
          <YAxis
            stroke="rgb(var(--muted))"
            fontSize={11}
            tickFormatter={(v) => `₹${Math.round(v / 100).toLocaleString()}`}
          />
          <Tooltip
            formatter={(v: number, name) => [formatMoney(v), String(name)]}
            labelStyle={{ color: "rgb(var(--fg))" }}
            contentStyle={{
              background: "rgb(var(--surface))",
              border: "1px solid rgb(var(--border))",
              borderRadius: 8,
              fontSize: 12,
            }}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Line type="monotone" dataKey="net" name="Net sales" stroke="rgb(var(--brand))" strokeWidth={2} dot={false} />
          <Line type="monotone" dataKey="cogs" name="COGS" stroke="rgb(var(--warn))" strokeWidth={2} dot={false} />
          <Line type="monotone" dataKey="profit" name="Gross profit" stroke="rgb(var(--success))" strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
