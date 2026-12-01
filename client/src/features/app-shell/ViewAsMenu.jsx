import { Eye } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ROLE_LABELS } from "@/lib/format.js";
import { useViewAsMutation } from "@/store/api.js";
import { useSession } from "@/features/auth/useSession.js";

const ROLES = ["admin", "support", "analyst", "viewer"];

/**
 * Demo-only: lets the workspace owner see the app as another role, so the same sentence can be
 * shown giving different outcomes. Shown only in demo workspaces to the real admin; the server
 * enforces this too (owner + isDemo).
 */
export function ViewAsMenu() {
    const { workspace, role, realRole } = useSession();
    const [viewAs, { isLoading }] = useViewAsMutation();

    if (!workspace?.isDemo || realRole !== "admin") return null;

    async function choose(next) {
        if (next === role) return;
        try {
            await viewAs(next === realRole ? null : next).unwrap();
            toast.success(next === realRole ? "Back to your own role" : `Now viewing as ${ROLE_LABELS[next]}`);
        } catch (err) {
            toast.error(err?.message || "Couldn't switch role");
        }
    }

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" disabled={isLoading} aria-label="View as another role">
                    <Eye /> <span className="hidden sm:inline">View as</span>
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuLabel>View this workspace as</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuRadioGroup value={role} onValueChange={choose}>
                    {ROLES.map((r) => (
                        <DropdownMenuRadioItem key={r} value={r}>
                            {ROLE_LABELS[r]}
                            {r === realRole ? <span className="ml-auto text-xs text-muted-foreground">you</span> : null}
                        </DropdownMenuRadioItem>
                    ))}
                </DropdownMenuRadioGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
