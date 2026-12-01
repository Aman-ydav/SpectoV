import { toast } from "sonner";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useSetChaosMutation } from "@/store/api.js";
import { useSession } from "@/features/auth/useSession.js";
import { SettingsSection } from "./SettingsSection.jsx";

// Rendered only for users with `workspace:chaos`. The switch reflects the server's state (me.workspace.chaos).
export function WorkspaceSection() {
    const { workspace } = useSession();
    const [setChaos, { isLoading }] = useSetChaosMutation();
    const enabled = !!workspace?.chaos?.enabled;

    async function onChange(next) {
        try {
            await setChaos(next).unwrap();
            toast.success(next ? "Simulated gateway failures are on" : "Simulated gateway failures are off");
        } catch (err) {
            toast.error(err?.message || "Couldn't change the setting");
        }
    }

    return (
        <SettingsSection id="workspace" title="Workspace" description={`${workspace?.name ?? ""} · time zone ${workspace?.timezone ?? ""}`}>
            <div className="flex items-start justify-between gap-6">
                <div className="grid gap-1">
                    <Label htmlFor="chaos-switch" className="text-sm font-medium">
                        Simulate gateway failures
                    </Label>
                    <p id="chaos-help" className="max-w-md text-sm text-muted-foreground">
                        Makes the simulated payment gateway fail on demand, so you can watch retries, rollback and recovery work. Only affects this workspace's sample data.
                    </p>
                </div>
                <Switch id="chaos-switch" checked={enabled} onCheckedChange={onChange} disabled={isLoading} aria-describedby="chaos-help" />
            </div>
        </SettingsSection>
    );
}
