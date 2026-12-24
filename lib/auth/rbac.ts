/**
 * Role-based access control (Section 7.15). Pure and client-safe so the admin
 * UI can hide what a role can't do — but every server action and API route
 * checks again with `can()` on the server. Hiding is not protecting.
 */

export const PERMISSIONS = [
  "dashboard:view",
  "orders:view",
  "orders:update",
  "orders:refund",
  "invoices:print",
  "payments:view",
  "products:view",
  "products:edit",
  "inventory:edit",
  "catalog:edit",
  "media:upload",
  "media:delete",
  "promotions:edit",
  "content:edit",
  "reviews:moderate",
  "customers:view",
  "customers:edit",
  "reports:view",
  "settings:edit",
  "staff:manage",
  "audit:view",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export type StaffRole = "super_admin" | "admin" | "manager" | "order_staff" | "inventory_staff" | "content_editor";

const ALL = new Set<Permission>(PERMISSIONS);

const ROLE_PERMISSIONS: Record<StaffRole, ReadonlySet<Permission>> = {
  super_admin: ALL,
  // Everything except managing staff accounts and roles.
  admin: new Set(PERMISSIONS.filter((p) => p !== "staff:manage")),
  manager: new Set<Permission>([
    "dashboard:view",
    "orders:view",
    "orders:update",
    "orders:refund",
    "invoices:print",
    "payments:view",
    "products:view",
    "products:edit",
    "inventory:edit",
    "catalog:edit",
    "media:upload",
    "media:delete",
    "promotions:edit",
    "content:edit",
    "reviews:moderate",
    "customers:view",
    "reports:view",
  ]),
  order_staff: new Set<Permission>([
    "dashboard:view",
    "orders:view",
    "orders:update",
    "invoices:print",
    "payments:view",
    "customers:view",
    "products:view",
  ]),
  inventory_staff: new Set<Permission>(["dashboard:view", "products:view", "inventory:edit", "orders:view"]),
  content_editor: new Set<Permission>([
    "dashboard:view",
    "content:edit",
    "media:upload",
    "reviews:moderate",
    "products:view",
  ]),
};

export const ROLE_LABELS: Record<StaffRole, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  manager: "Manager",
  order_staff: "Order Staff",
  inventory_staff: "Inventory Staff",
  content_editor: "Content Editor",
};

export function isStaffRole(role: string | null | undefined): role is StaffRole {
  return typeof role === "string" && Object.hasOwn(ROLE_PERMISSIONS, role);
}

export function can(role: string | null | undefined, permission: Permission): boolean {
  return isStaffRole(role) && ROLE_PERMISSIONS[role].has(permission);
}

export function permissionsFor(role: StaffRole): Permission[] {
  return PERMISSIONS.filter((p) => ROLE_PERMISSIONS[role].has(p));
}
