export const ROLES = [
  "owner",
  "admin",
  "manager",
  "cashier",
  "waiter",
  "kitchen",
  "barista",
  "inventory",
] as const;

export type Role = (typeof ROLES)[number];

export const ADMIN_ROLES: Role[] = ["owner", "admin"];
export const STAFF_ROLES: Role[] = ["manager", "cashier", "waiter", "kitchen", "barista", "inventory"];

export const ROLE_HOME: Record<Role, string> = {
  owner: "/admin",
  admin: "/admin",
  manager: "/staff",
  cashier: "/staff/pos",
  waiter: "/staff/tables",
  kitchen: "/staff/kds",
  barista: "/staff/kds?station=beverage",
  inventory: "/staff/inventory",
};

export function isAdmin(role: Role | null | undefined) {
  return !!role && ADMIN_ROLES.includes(role);
}

export function canAccessAdmin(role: Role | null | undefined) {
  return isAdmin(role);
}

export function canAccessStaff(role: Role | null | undefined) {
  if (!role) return false;
  return ADMIN_ROLES.includes(role) || STAFF_ROLES.includes(role);
}

export function landingFor(role: Role | null | undefined) {
  if (!role) return "/login";
  return ROLE_HOME[role] ?? "/staff";
}
