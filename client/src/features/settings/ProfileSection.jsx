import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { RoleBadge } from "@/components/StatusBadge.jsx";
import { DEFAULT_TZ, formatDate, initials } from "@/lib/format.js";
import { useSession } from "@/features/auth/useSession.js";
import { SettingsSection } from "./SettingsSection.jsx";

const PROVIDER_LABELS = { password: "Email & password", google: "Google" };

// Read-only for now: name/email changes need re-verification flows that are out of scope for M1.
export function ProfileSection() {
    const { user, workspace, realRole } = useSession();
    if (!user) return null;
    return (
        <SettingsSection id="profile" title="Profile" description="How you appear to your team.">
            <div className="flex flex-wrap items-center gap-4">
                <Avatar className="size-14">
                    {user.avatarUrl ? <AvatarImage src={user.avatarUrl} alt="" referrerPolicy="no-referrer" /> : null}
                    <AvatarFallback className="bg-brand/20 text-lg font-semibold">{initials(user.name)}</AvatarFallback>
                </Avatar>
                <div className="grid gap-0.5">
                    <p className="text-lg font-medium">{user.name}</p>
                    <p className="text-sm text-muted-foreground">{user.email}</p>
                </div>
            </div>
            <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
                <div>
                    <dt className="text-muted-foreground">Sign-in methods</dt>
                    <dd className="mt-1 flex flex-wrap gap-1.5">
                        {(user.providers ?? []).map((p) => (
                            <Badge key={p} variant="secondary">
                                {PROVIDER_LABELS[p] ?? p}
                            </Badge>
                        ))}
                    </dd>
                </div>
                <div>
                    <dt className="text-muted-foreground">Your role</dt>
                    <dd className="mt-1">{realRole ? <RoleBadge role={realRole} /> : "–"}</dd>
                </div>
                <div>
                    <dt className="text-muted-foreground">Workspace</dt>
                    <dd className="mt-1 font-medium">{workspace?.name}</dd>
                </div>
                <div>
                    <dt className="text-muted-foreground">Member since</dt>
                    <dd className="mt-1 font-medium">{formatDate(user.createdAt, workspace?.timezone || DEFAULT_TZ)}</dd>
                </div>
            </dl>
        </SettingsSection>
    );
}
