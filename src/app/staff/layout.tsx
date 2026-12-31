import {
  LayoutDashboard,
  Receipt,
  LayoutGrid,
  ChefHat,
  Boxes,
  ClipboardCheck,
  Users,
} from "lucide-react";
import { Sidebar, type NavItem } from "@/components/shell/sidebar";
import { requireStaff } from "@/lib/auth";
import { type Role } from "@/lib/rbac";

function navFor(role: Role | null): NavItem[] {
  const base: NavItem[] = [
    { href: "/staff", label: "Home", icon: LayoutDashboard },
  ];
  const posItem: NavItem = { href: "/staff/pos", label: "POS", icon: Receipt, group: "Service" };
  const tablesItem: NavItem = { href: "/staff/tables", label: "Tables", icon: LayoutGrid, group: "Service" };
  const kdsItem: NavItem = { href: "/staff/kds", label: "Kitchen", icon: ChefHat, group: "Kitchen" };
  const invItem: NavItem = { href: "/staff/inventory", label: "Inventory", icon: Boxes, group: "Inventory" };
  const checklistItem: NavItem = { href: "/staff/checklists", label: "Checklists", icon: ClipboardCheck, group: "Shift" };
  const customersItem: NavItem = { href: "/staff/customers", label: "Customers", icon: Users, group: "Service" };

  switch (role) {
    case "cashier":
      return [...base, posItem, tablesItem, customersItem, checklistItem];
    case "waiter":
      return [...base, tablesItem, posItem, customersItem, checklistItem];
    case "kitchen":
    case "barista":
      return [...base, kdsItem, checklistItem];
    case "inventory":
      return [...base, invItem, checklistItem];
    case "manager":
    case "owner":
    case "admin":
      return [...base, posItem, tablesItem, kdsItem, invItem, customersItem, checklistItem];
    default:
      return base;
  }
}

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaff();
  return (
    <div className="flex min-h-screen">
      <Sidebar title="Staff panel" items={navFor(user.role)} user={user} />
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  );
}
