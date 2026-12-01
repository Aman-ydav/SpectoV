import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatMoney } from "@/lib/format.js";
import { useDecideApprovalMutation } from "@/store/api.js";

const MAX = 200;

/** Approve or reject one request. A reason is required to reject, optional to approve. */
export function DecideDialog({ target, onClose }) {
    // target = { approval, decision } | null
    const [reason, setReason] = useState("");
    const [error, setError] = useState("");
    const [decide, { isLoading }] = useDecideApprovalMutation();

    const approval = target?.approval;
    const decision = target?.decision;
    const approving = decision === "approved";

    function close() {
        setReason("");
        setError("");
        onClose();
    }

    async function onSubmit(e) {
        e.preventDefault();
        const value = reason.trim();
        if (!approving && !value) return setError("Please give a short reason for rejecting");
        if (value.length > MAX) return setError(`Keep the reason under ${MAX} characters`);
        setError("");
        try {
            await decide({ id: approval.id, decision, reason: value }).unwrap();
            toast.success(approving ? "Approved" : "Rejected");
            close();
        } catch (err) {
            // e.g. "You can't decide your own request" comes straight from the server
            setError(err?.errors?.[0]?.message || err?.message || "Couldn't record the decision");
        }
    }

    return (
        <Dialog open={!!target} onOpenChange={(open) => !open && close()}>
            <DialogContent className="sm:max-w-md">
                {approval ? (
                    <form onSubmit={onSubmit} noValidate className="grid gap-5">
                        <DialogHeader>
                            <DialogTitle>{approving ? "Approve this request?" : "Reject this request?"}</DialogTitle>
                            <DialogDescription>
                                {approval.summary}
                                {approval.amountPaise != null ? ` (${formatMoney(approval.amountPaise)})` : ""}. Requested by {approval.requestedByName}.
                            </DialogDescription>
                        </DialogHeader>

                        <div className="grid gap-1.5">
                            <Label htmlFor="decide-reason">Reason {approving ? "(optional)" : ""}</Label>
                            <Textarea
                                id="decide-reason"
                                rows={3}
                                maxLength={MAX}
                                value={reason}
                                onChange={(e) => {
                                    setReason(e.target.value);
                                    setError("");
                                }}
                                aria-invalid={!!error}
                                aria-describedby="decide-help"
                            />
                            <p id="decide-help" aria-live="assertive" className={error ? "text-sm text-danger-ink" : "text-sm text-muted-foreground"}>
                                {error || `${reason.length}/${MAX}`}
                            </p>
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={close}>
                                Cancel
                            </Button>
                            <Button type="submit" variant={approving ? "default" : "destructive"} disabled={isLoading}>
                                {isLoading ? <Loader2 className="animate-spin" /> : null}
                                {approving ? "Approve" : "Reject"}
                            </Button>
                        </DialogFooter>
                    </form>
                ) : null}
            </DialogContent>
        </Dialog>
    );
}
