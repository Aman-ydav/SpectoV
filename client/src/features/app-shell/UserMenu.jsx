import { LogOut, Settings } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { initials } from "@/lib/format.js";
import { useLogoutMutation } from "@/store/api.js";
import { useSession } from "@/features/auth/useSession.js";

export function UserMenu() {
    const { user } = useSession();
    const navigate = useNavigate();
    const [logout] = useLogoutMutation();

    async function onLogout() {
        try {
            await logout().unwrap();
        } catch {
            // Even if the call fails the cache is reset; the guard decides what happens next.
            toast.error("Couldn't reach the server to end the session. Close this tab to be safe.");
        }
        navigate("/login", { replace: true });
    }

    if (!user) return null;

    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                className="rounded-full transition-transform duration-200 hover:scale-105"
                aria-label={`Account menu for ${user.name}`}
            >
                <Avatar className="size-9">
                    {user.avatarUrl ? <AvatarImage src={user.avatarUrl} alt="" referrerPolicy="no-referrer" /> : null}
                    <AvatarFallback className="bg-brand/20 text-sm font-semibold">{initials(user.name)}</AvatarFallback>
                </Avatar>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel className="grid gap-0.5 font-normal">
                    <span className="truncate font-medium">{user.name}</span>
                    <span className="truncate text-xs text-muted-foreground">{user.email}</span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => navigate("/app/settings")}>
                    <Settings /> Settings
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={onLogout}>
                    <LogOut /> Log out
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
