import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DEFAULT_TZ, todayInTz } from "@/lib/format.js";
import { validateDateRange } from "@/lib/validators.js";
import { useCreateReportMutation } from "@/store/api.js";
import { useSession } from "@/features/auth/useSession.js";

const TYPES = [
    { value: "payments_summary", label: "Payments summary", help: "Every payment in the range with status and amounts." },
    { value: "failed_payments", label: "Failed payments", help: "Only failed payments, with the failure reason." },
];

function daysAgo(ymd, days) {
    const d = new Date(`${ymd}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - days);
    return d.toISOString().slice(0, 10);
}

export function GenerateReportDialog({ open, onOpenChange }) {
    const { workspace } = useSession();
    const today = todayInTz(workspace?.timezone || DEFAULT_TZ);
    const [createReport, { isLoading }] = useCreateReportMutation();

    const [type, setType] = useState("payments_summary");
    const [from, setFrom] = useState(() => daysAgo(today, 29));
    const [to, setTo] = useState(today);
    const [touched, setTouched] = useState(false);
    const [serverError, setServerError] = useState("");

    const errors = validateDateRange(from, to, today);
    const hasErrors = Object.keys(errors).length > 0;
    const help = TYPES.find((t) => t.value === type)?.help;

    async function onSubmit(e) {
        e.preventDefault();
        setTouched(true);
        if (hasErrors) return;
        setServerError("");
        try {
            const { report } = await createReport({ type, from, to }).unwrap();
            toast.success(`Report ready: ${report?.rowCount ?? 0} rows`);
            onOpenChange(false);
        } catch (err) {
            setServerError(err?.errors?.[0]?.message || err?.message || "Couldn't create the report");
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <form onSubmit={onSubmit} noValidate className="grid gap-5">
                    <DialogHeader>
                        <DialogTitle>Generate a report</DialogTitle>
                        <DialogDescription>Pick what to include and the dates (in your workspace time zone). You can download it right after.</DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-1.5">
                        <Label htmlFor="rep-type">Report type</Label>
                        <Select value={type} onValueChange={setType}>
                            <SelectTrigger id="rep-type" className="w-full">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {TYPES.map((t) => (
                                    <SelectItem key={t.value} value={t.value}>
                                        {t.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <p className="text-sm text-muted-foreground">{help}</p>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div className="grid gap-1.5">
                            <Label htmlFor="rep-from">From</Label>
                            <Input id="rep-from" type="date" value={from} max={today} onChange={(e) => setFrom(e.target.value)} aria-invalid={touched && !!errors.from} />
                            {touched && errors.from ? <p className="text-sm text-danger-ink">{errors.from}</p> : null}
                        </div>
                        <div className="grid gap-1.5">
                            <Label htmlFor="rep-to">To</Label>
                            <Input id="rep-to" type="date" value={to} max={today} onChange={(e) => setTo(e.target.value)} aria-invalid={touched && !!errors.to} />
                            {touched && errors.to ? <p className="text-sm text-danger-ink">{errors.to}</p> : null}
                        </div>
                    </div>

                    <p aria-live="assertive" className="min-h-5 text-sm text-danger-ink">
                        {serverError}
                    </p>

                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={isLoading || (touched && hasErrors)}>
                            {isLoading ? <Loader2 className="animate-spin" /> : null}
                            {isLoading ? "Generating…" : "Generate report"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
