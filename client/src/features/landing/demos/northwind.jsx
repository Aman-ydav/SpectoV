import { Icon, Row, Text } from "@/stageshow";
import "./northwind.css";

// The fictional app shown inside the landing demos: "Northwind Pay", a payments desk.
// Shared by HeroDemo, DoDemo and ProveDemo so the product looks like one product.

export const NAV = [
    { id: "overview", label: "Overview", icon: "home" },
    { id: "payments", label: "Payments", icon: "card" },
    { id: "customers", label: "Customers", icon: "user" },
    { id: "reports", label: "Reports", icon: "file" },
];

// House rule (no drop shadows): the flattening helper lives in ../stageLook.js and is applied by stageLook().
export { flatShadows } from "../stageLook.js";

/** Rupees with Indian grouping: 480000 paise -> "₹4,800". */
export const inr = (paise) => `₹${(paise / 100).toLocaleString("en-IN")}`;

/**
 * Sidebar navigation. Wide: kit Rows (icon + label). Narrow: an icon rail.
 * Every item is a measurable target (`nav-<id>`) so a beacon can land on it.
 */
export function SideNav({ active, narrow }) {
    return (
        <nav className="lp-nw-nav" data-narrow={narrow || undefined} aria-hidden="true">
            {NAV.map((n) =>
                narrow ? (
                    <span key={n.id} className="lp-nw-ico" data-on={active === n.id || undefined} data-target={`nav-${n.id}`}>
                        <Icon name={n.icon} size={16} />
                    </span>
                ) : (
                    <Row
                        key={n.id}
                        pad={8}
                        selected={active === n.id}
                        data-target={`nav-${n.id}`}
                        lead={<Icon name={n.icon} size={15} />}
                        title={<Text className="lp-nw-label">{n.label}</Text>}
                    />
                )
            )}
        </nav>
    );
}
