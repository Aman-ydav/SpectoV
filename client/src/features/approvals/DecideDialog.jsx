import { useState } from "react";
import { CircleAlert, CircleCheck, Loader2 } from "lucide-react";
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
    const [result, setResult] = useState(null); // the decided approval, shown once it has been recorded (and executed)
    const [decide, { isLoading }] = useDecideApprovalMutation();

    const approval = target?.approval;
    const decision = target?.decision;
    const approving = decision === "approved";

    function close() {
        setReason("");
        setError("");
        setResult(null);
        onClose();
    }

    async function onSubmit(e) {
        e.preventDefault();
        const value = reason.trim();
        if (!approving && !value) return setError("Please give a short reason for rejecting");
        if (value.length > MAX) return setError(`Keep the reason under ${MAX} characters`);
        setError("");
        try {
            const res = await decide({ id: approval.id, decision, reason: value }).unwrap();
            const decided = res?.approval ?? res;
            if (!approving) {
                toast.success("Rejected");
                return close();
            }
            // Approving a refund now carries it out; say what happened in plain words.
            const exec = decided?.execution;
            if (exec?.status === "failed") toast.error("Approved, but the refund didn't go through");
            else toast.success(exec?.status === "succeeded" ? "Approved and the refund was sent" : "Approved");
            setResult(decided ?? { execution: null });
        } catch (err) {
            // e.g. "You can't decide your own request" comes straight from the server
            setError(err?.errors?.[0]?.message || err?.message || "Couldn't record the decision");
        }
    }

    return (
        <Dialog open={!!target} onOpenChange={(open) => !open && close()}>
            <DialogContent className="sm:max-w-md">
                {approval && result ? (
                    <ExecutionResult approval={approval} result={result} onDone={close} />
                ) : approval ? (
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

/** What happened after "Approve": the refund went out, or it didn't and why. */
function ExecutionResult({ approval, result, onDone }) {
    const exec = result.execution;
    const failed = exec?.status === "failed";
    const sent = exec?.status === "succeeded";
    const amount = approval.amountPaise != null ? formatMoney(approval.amountPaise) : null;
    return (
        <div className="grid gap-5" data-testid="approval-result">
            <DialogHeader>
                <DialogTitle>{failed ? "Approved, but it didn't go through" : sent ? "Approved and done" : "Approved"}</DialogTitle>
                <DialogDescription>{approval.summary}</DialogDescription>
            </DialogHeader>
            <div
                role={failed ? "alert" : "status"}
                className={`flex items-start gap-3 rounded-xl p-3.5 text-sm ${failed ? "bg-destructive/10 text-danger-ink" : sent ? "bg-success/10 text-success-ink" : "bg-secondary text-muted-foreground"}`}
            >
                {failed ? <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> : <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />}
                <p>
                    {failed
                        ? `${exec.message || "The payment gateway didn't respond."} No money was moved. The request stays approved, so you can ask for the refund again from Payments.`
                        : sent
                          ? exec.message || `${amount ? `Refund of ${amount}` : "The refund"} was sent ✓`
                          : "Your decision is recorded."}
                </p>
            </div>
            <DialogFooter>
                <Button onClick={onDone}>Done</Button>
            </DialogFooter>
        </div>
    );
}
