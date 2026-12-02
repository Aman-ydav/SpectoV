import { CreditCard, FileText, History, LayoutDashboard, Settings, ShieldCheck, Users } from "lucide-react";

// Rail entries. `permission` hides an item for users who lack it (UI convenience only).
export const NAV_ITEMS = [
    { to: "/app", label: "Overview", icon: LayoutDashboard, end: true },
    { to: "/app/payments", label: "Payments", icon: CreditCard },
    { to: "/app/customers", label: "Customers", icon: Users },
    { to: "/app/reports", label: "Reports", icon: FileText },
    { to: "/app/activity", label: "Activity", icon: History },
    { to: "/app/approvals", label: "Approvals", icon: ShieldCheck, permission: "approvals:read", badge: "approvals" },
    { to: "/app/settings", label: "Settings", icon: Settings },
];
