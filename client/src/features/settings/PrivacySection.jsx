import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Download, Loader2, LogOut, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { exportMyDataUrl, useDeleteAccountMutation, useLogoutAllMutation } from "@/store/api.js";
import { SettingsSection } from "./SettingsSection.jsx";

const PHRASE = "DELETE MY ACCOUNT";

function DeleteAccountDialog() {
    const navigate = useNavigate();
    const [open, setOpen] = useState(false);
    const [typed, setTyped] = useState("");
    const [error, setError] = useState("");
    const [deleteAccount, { isLoading }] = useDeleteAccountMutation();
    const matches = typed === PHRASE;

    async function onConfirm(e) {
        e.preventDefault();
        if (!matches) return;
        setError("");
        try {
            await deleteAccount({ confirm: PHRASE }).unwrap();
            toast.success("Your account and data were deleted");
            navigate("/", { replace: true });
        } catch (err) {
            setError(err?.message || "Couldn't delete the account. Nothing was changed.");
        }
    }

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                setOpen(next);
                if (!next) {
                    setTyped("");
                    setError("");
                }
            }}
        >
            <DialogTrigger asChild>
                <Button variant="outline" className="border-destructive/40 text-danger-ink hover:bg-destructive/10">
                    <Trash2 /> Delete my account
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
                <form onSubmit={onConfirm} className="grid gap-5" noValidate>
                    <DialogHeader>
                        <DialogTitle>Delete your account?</DialogTitle>
                        <DialogDescription>
                            This permanently erases your account, your workspace and its sample data. Audit entries are kept in anonymised form so the record stays intact. This can't be undone.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-1.5">
                        <Label htmlFor="delete-confirm">
                            Type <span className="font-mono font-semibold">{PHRASE}</span> to confirm
                        </Label>
                        <Input id="delete-confirm" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" spellCheck={false} aria-invalid={!!error} />
                        <p aria-live="assertive" className="min-h-5 text-sm text-danger-ink">
                            {error}
                        </p>
                    </div>
                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" variant="destructive" disabled={!matches || isLoading}>
                            {isLoading ? <Loader2 className="animate-spin" /> : null}
                            Delete everything
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

export function PrivacySection() {
    return (
        <SettingsSection id="privacy" title="Privacy & data" description="You own your data. Take a copy, or erase it.">
            <div className="grid gap-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="max-w-md text-sm text-muted-foreground">
                        Download everything we hold about you as a JSON file. Read our{" "}
                        <Link to="/privacy" className="font-medium text-foreground underline underline-offset-4">
                            Privacy Policy
                        </Link>{" "}
                        for details.
                    </p>
                    <Button variant="outline" asChild>
                        <a href={exportMyDataUrl} download>
                            <Download /> Export my data
                        </a>
                    </Button>
                </div>
                <div className="h-px bg-border" />
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="max-w-md text-sm text-muted-foreground">Permanently delete your account and everything in your workspace.</p>
                    <DeleteAccountDialog />
                </div>
            </div>
        </SettingsSection>
    );
}

export function SessionsSection() {
    const navigate = useNavigate();
    const [logoutAll, { isLoading }] = useLogoutAllMutation();

    async function onClick() {
        try {
            await logoutAll().unwrap();
            toast.success("Signed out on all devices");
        } catch (err) {
            toast.error(err?.message || "Couldn't sign out everywhere");
            return;
        }
        navigate("/login", { replace: true });
    }

    return (
        <SettingsSection id="sessions" title="Sessions" description="Signed in somewhere you don't recognise? End every session.">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="max-w-md text-sm text-muted-foreground">Signs you out on every device, including this one. You can sign back in right away.</p>
                <Button variant="outline" onClick={onClick} disabled={isLoading}>
                    {isLoading ? <Loader2 className="animate-spin" /> : <LogOut />} Log out everywhere
                </Button>
            </div>
        </SettingsSection>
    );
}
