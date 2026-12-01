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

/**
 * The navigation list, used by the desktop rail (collapsible) and the mobile sheet.
 * Active item = filled background + saffron marker; hover nudges the item right (no shadows).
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
                const link = (
                    <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.end}
                        onClick={onNavigate}
                        aria-label={collapsed ? item.label : undefined}
                        className={({ isActive }) =>
                            cn(
                                "group relative flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-[background-color,color,transform] duration-200 hover:bg-secondary hover:text-foreground",
                                !collapsed && "hover:translate-x-0.5",
                                isActive && "bg-secondary text-foreground",
                                collapsed && "justify-center px-0"
                            )
                        }
                    >
                        {({ isActive }) => (
                            <>
                                <span
                                    aria-hidden="true"
                                    className={cn(
                                        "absolute inset-y-2 left-0 w-0.5 rounded-full bg-brand transition-opacity",
                                        isActive ? "opacity-100" : "opacity-0"
                                    )}
                                />
                                <span className="relative">
                                    <Icon className="size-[18px] shrink-0" aria-hidden="true" />
                                    {count > 0 && collapsed ? (
                                        <span className="absolute -right-1 -top-1 size-2 rounded-full bg-brand" aria-hidden="true" />
                                    ) : null}
                                </span>
                                {!collapsed ? <span className="flex-1 truncate">{item.label}</span> : null}
                                {!collapsed && count > 0 ? (
                                    <span
                                        className="grid min-w-5 place-items-center rounded-full bg-brand px-1.5 text-[11px] font-semibold leading-5 text-brand-foreground"
                                        aria-label={`${count} pending`}
                                    >
                                        {count}
                                    </span>
                                ) : null}
                            </>
                        )}
                    </NavLink>
                );

                if (!collapsed) return link;
                return (
                    <Tooltip key={item.to}>
                        <TooltipTrigger asChild>{link}</TooltipTrigger>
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
