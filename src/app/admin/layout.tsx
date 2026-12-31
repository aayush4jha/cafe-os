import {
  LayoutDashboard,
  Receipt,
  Boxes,
  Users,
  Store,
  LineChart,
  Truck,
  Wallet,
  Settings,
  UtensilsCrossed,
  ClipboardList,
  ClipboardCheck,
} from "lucide-react";
import { Sidebar, type NavItem } from "@/components/shell/sidebar";
import { requireAdmin } from "@/lib/auth";

const NAV: NavItem[] = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, group: "Business" },
  { href: "/admin/revenue", label: "Revenue & Profit", icon: LineChart, group: "Business" },
  { href: "/admin/expenses", label: "Expenses", icon: Wallet, group: "Business" },
  { href: "/admin/reports", label: "Reports", icon: ClipboardList, group: "Business" },

  { href: "/admin/menu", label: "Menu", icon: UtensilsCrossed, group: "Operations" },
  { href: "/admin/inventory", label: "Inventory", icon: Boxes, group: "Operations" },
  { href: "/admin/suppliers", label: "Suppliers & POs", icon: Truck, group: "Operations" },
  { href: "/admin/orders", label: "Orders", icon: Receipt, group: "Operations" },

  { href: "/admin/employees", label: "Employees", icon: Users, group: "Team" },
  { href: "/admin/branches", label: "Branches & Tables", icon: Store, group: "Team" },
  { href: "/admin/checklists", label: "Checklists", icon: ClipboardCheck, group: "Team" },
  { href: "/admin/settings", label: "Settings", icon: Settings, group: "Team" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();
  return (
    <div className="flex min-h-screen">
      <Sidebar title="Owner panel" items={NAV} user={user} />
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  );
}
