import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ErrorState, TableSkeleton } from "@/components/states.jsx";
import { ROLE_LABELS } from "@/lib/format.js";
import { useGetMembersQuery, useUpdateMemberRoleMutation } from "@/store/api.js";
import { SettingsSection } from "./SettingsSection.jsx";

const ROLES = ["admin", "support", "analyst", "viewer"];
const ROLE_HELP = {
    admin: "Everything, including approvals and team",
    support: "Notes, retries, refunds up to the limit",
    analyst: "Read everything, build reports",
    viewer: "Read only",
};

// Rendered only for users with `team:manage` (the server enforces this too).
export function TeamSection() {
    const query = useGetMembersQuery();
    const [updateRole, { isLoading }] = useUpdateMemberRoleMutation();

    async function change(member, role) {
        if (role === member.role) return;
        try {
            await updateRole({ userId: member.userId, role }).unwrap();
            toast.success(`${member.name} is now ${ROLE_LABELS[role]}`);
        } catch (err) {
            // e.g. "A workspace needs at least one admin"
            toast.error(err?.message || "Couldn't change the role");
        }
    }

    return (
        <SettingsSection id="team" title="Team & roles" description="Who can do what. Changes apply immediately.">
            {query.isLoading ? (
                <TableSkeleton rows={3} cols={3} />
            ) : query.isError ? (
                <ErrorState error={query.error} onRetry={query.refetch} />
            ) : (
                <div className="overflow-x-auto rounded-xl border border-border">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Member</TableHead>
                                <TableHead className="w-48">Role</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {query.data.items.map((m) => (
                                <TableRow key={m.userId}>
                                    <TableCell>
                                        <span className="flex items-center gap-2 font-medium">
                                            {m.name}
                                            {m.isYou ? <Badge variant="secondary">You</Badge> : null}
                                        </span>
                                        <span className="block text-xs text-muted-foreground">{m.email}</span>
                                    </TableCell>
                                    <TableCell>
                                        <Select value={m.role} onValueChange={(r) => change(m, r)} disabled={isLoading || m.isYou}>
                                            <SelectTrigger className="w-full" aria-label={`Role for ${m.name}`}>
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {ROLES.map((r) => (
                                                    <SelectItem key={r} value={r}>
                                                        {ROLE_LABELS[r]}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
            )}

            <dl className="mt-4 grid gap-1.5 text-sm sm:grid-cols-2">
                {ROLES.map((r) => (
                    <div key={r} className="flex gap-2">
                        <dt className="w-16 shrink-0 font-medium">{ROLE_LABELS[r]}</dt>
                        <dd className="text-muted-foreground">{ROLE_HELP[r]}</dd>
                    </div>
                ))}
            </dl>
        </SettingsSection>
    );
}
