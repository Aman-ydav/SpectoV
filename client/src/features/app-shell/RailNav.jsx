import { NavLink } from "react-router-dom";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useGetApprovalsQuery } from "@/store/api.js";
import { useSession } from "@/features/auth/useSession.js";
import { NAV_ITEMS } from "./navItems.js";

function usePendingApprovals(enabled) {
    const { data } = useGetApprovalsQuery({ status: "pending", limit: 1 }, { skip: !enabled, pollingInterval: 60_000 });
    return enabled ? (data?.total ?? 0) : 0;
}

// "/app/payments" -> "payments", "/app" -> "overview": the name the intent bar's action beacon looks for
const targetName = (item) => `nav-${item.to === "/app" ? "overview" : item.to.split("/").pop()}`;

/**
 * The navigation list, used by the desktop rail (collapsible) and the mobile sheet.
 *
 * Active item = a quiet filled background, the foreground text colour and a saffron icon. There is
 * no side marker. Hover nudges the item itself (no shadows). The icon never moves when the rail
 * collapses: the label simply clips away as the rail narrows, so the width animation is smooth.
 */
export function RailNav({ collapsed = false, onNavigate }) {
    const { can } = useSession();
    const pending = usePendingApprovals(can("approvals:read"));
    const items = NAV_ITEMS.filter((i) => !i.permission || can(i.permission));

    return (
        <nav aria-label="Main" className="grid gap-1">
            {items.map((item) => {
                const Icon = item.icon;
                const count = item.badge === "approvals" ? pending : 0;
                return (
                    <Tooltip key={item.to} open={collapsed ? undefined : false}>
                        <TooltipTrigger asChild>
                            <NavLink
                                to={item.to}
                                end={item.end}
                                onClick={onNavigate}
                                data-intent-target={targetName(item)}
                                aria-label={collapsed ? `${item.label}${count > 0 ? `, ${count} pending` : ""}` : undefined}
                                className={({ isActive }) =>
                                    cn(
                                        "group relative flex h-10 items-center gap-3 overflow-hidden rounded-lg px-3 text-sm font-medium text-muted-foreground transition-[background-color,color,transform] duration-200 hover:bg-secondary hover:text-foreground",
                                        !collapsed && "hover:translate-x-0.5",
                                        isActive && "bg-secondary text-foreground"
                                    )
                                }
                            >
                                {({ isActive }) => (
                                    <>
                                        <span className="relative shrink-0">
                                            <Icon
                                                className={cn("size-[18px] transition-colors duration-200", isActive ? "text-brand-ink" : "group-hover:text-foreground")}
                                                aria-hidden="true"
                                            />
                                            {count > 0 ? (
                                                <span
                                                    className={cn(
                                                        "absolute -right-1 -top-1 size-2 rounded-full bg-brand transition-opacity duration-200",
                                                        collapsed ? "opacity-100" : "opacity-0"
                                                    )}
                                                    aria-hidden="true"
                                                />
                                            ) : null}
                                        </span>
                                        <span
                                            className={cn(
                                                "flex-1 truncate whitespace-nowrap transition-opacity duration-200",
                                                collapsed ? "opacity-0" : "opacity-100"
                                            )}
                                            aria-hidden={collapsed || undefined}
                                        >
                                            {item.label}
                                        </span>
                                        {count > 0 ? (
                                            <span
                                                className={cn(
                                                    "grid min-w-5 place-items-center rounded-full bg-brand px-1.5 text-[11px] font-semibold leading-5 text-brand-foreground transition-opacity duration-200",
                                                    collapsed ? "opacity-0" : "opacity-100"
                                                )}
                                                aria-label={collapsed ? undefined : `${count} pending`}
                                                aria-hidden={collapsed || undefined}
                                            >
                                                {count}
                                            </span>
                                        ) : null}
                                    </>
                                )}
                            </NavLink>
                        </TooltipTrigger>
                        <TooltipContent side="right">
                            {item.label}
                            {count > 0 ? ` (${count} pending)` : ""}
                        </TooltipContent>
                    </Tooltip>
                );
            })}
        </nav>
    );
}
