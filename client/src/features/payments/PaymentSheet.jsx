import { useState } from "react";
import { Loader2, MessageSquarePlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { PaymentStatusBadge } from "@/components/StatusBadge.jsx";
import { ErrorState } from "@/components/states.jsx";
import { DEFAULT_TZ, METHOD_LABELS, formatDateTime, formatLogTime, formatMoney, formatRelative } from "@/lib/format.js";
import { cn } from "@/lib/utils";
import { useAddPaymentNoteMutation, useGetPaymentQuery } from "@/store/api.js";
import { useSession } from "@/features/auth/useSession.js";
import { RootCauseCard } from "./RootCauseCard.jsx";

const LEVEL_TONES = { info: "bg-info", warn: "bg-warning", error: "bg-destructive" };

function Row({ label, children }) {
    return (
        <div className="flex items-baseline justify-between gap-4 border-b border-border py-2.5 text-sm last:border-0">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-right font-medium">{children}</dd>
        </div>
    );
}

function NoteForm({ paymentId }) {
    const [text, setText] = useState("");
    const [error, setError] = useState("");
    const [addNote, { isLoading }] = useAddPaymentNoteMutation();

    async function onSubmit(e) {
        e.preventDefault();
        const value = text.trim();
        if (!value) return setError("Write a note first");
        if (value.length > 500) return setError("Notes can be at most 500 characters");
        setError("");
        try {
            await addNote({ id: paymentId, text: value }).unwrap();
            setText("");
            toast.success("Note added");
        } catch (err) {
            setError(err?.errors?.[0]?.message || err?.message || "Couldn't add the note");
        }
    }

    return (
        <form onSubmit={onSubmit} className="grid gap-2" noValidate>
            <Label htmlFor="note-text">Add a note</Label>
            <Textarea
                id="note-text"
                value={text}
                onChange={(e) => {
                    setText(e.target.value);
                    setError("");
                }}
                rows={3}
                maxLength={500}
                placeholder="What did you find? What's next?"
                aria-invalid={!!error}
                aria-describedby="note-help"
            />
            <div className="flex items-center justify-between gap-2">
                <p id="note-help" className={cn("text-sm", error ? "text-danger-ink" : "text-muted-foreground")} aria-live="polite">
                    {error || `${text.length}/500`}
                </p>
                <Button type="submit" size="sm" disabled={isLoading}>
                    {isLoading ? <Loader2 className="animate-spin" /> : <MessageSquarePlus />} Add note
                </Button>
            </div>
        </form>
    );
}

function SheetBody({ payment, tz }) {
    const { can } = useSession();
    return (
        <div className="grid gap-5 px-4 pb-6" data-intent-sheet={payment.id}>
            <div className="grid gap-1">
                <p className="text-3xl font-semibold tracking-tight tabular-nums">{formatMoney(payment.amountPaise)}</p>
                <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                    <PaymentStatusBadge status={payment.status} />
                    <span>{payment.customer?.name}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatDateTime(payment.createdAt, tz)}</span>
                </div>
            </div>

            {payment.status === "failed" ? <RootCauseCard rootCause={payment.rootCause} /> : null}

            <Tabs defaultValue="overview">
                <TabsList className="w-full">
                    <TabsTrigger value="overview">Overview</TabsTrigger>
                    <TabsTrigger value="logs" data-intent-target="payments-sheet-logs">
                        Logs
                    </TabsTrigger>
                    <TabsTrigger value="notes" data-intent-target="payments-sheet-notes">
                        Notes{payment.notes?.length ? ` (${payment.notes.length})` : ""}
                    </TabsTrigger>
                    <TabsTrigger value="refunds">Refunds</TabsTrigger>
                </TabsList>

                <TabsContent value="overview" className="mt-3">
                    <dl>
                        <Row label="Reference">
                            <span className="font-mono">{payment.reference}</span>
                        </Row>
                        <Row label="Customer">{payment.customer?.name}</Row>
                        <Row label="Method">
                            {METHOD_LABELS[payment.method] ?? payment.method}
                            {payment.cardLast4 ? <span className="font-mono"> •••• {payment.cardLast4}</span> : null}
                        </Row>
                        <Row label="Amount">{formatMoney(payment.amountPaise)}</Row>
                        {payment.refundedPaise > 0 ? <Row label="Refunded">{formatMoney(payment.refundedPaise)}</Row> : null}
                        {payment.failureReason ? <Row label="Failure reason">{payment.failureReason}</Row> : null}
                        <Row label="Created">{formatDateTime(payment.createdAt, tz)}</Row>
                    </dl>
                </TabsContent>

                <TabsContent value="logs" className="mt-3">
                    {payment.logs?.length ? (
                        <ol className="grid gap-1.5" aria-label="Gateway timeline">
                            {payment.logs.map((l, i) => (
                                <li key={`${l.ts}-${i}`} className="flex items-start gap-3 rounded-lg bg-secondary px-3 py-2 text-sm">
                                    <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", LEVEL_TONES[l.level] ?? "bg-muted-foreground")} aria-hidden="true" />
                                    <span className="font-mono text-xs text-muted-foreground">{formatLogTime(l.ts, tz)}</span>
                                    <span className="flex-1">
                                        <span className="sr-only">{l.level}: </span>
                                        {l.message}
                                    </span>
                                </li>
                            ))}
                        </ol>
                    ) : (
                        <p className="py-6 text-center text-sm text-muted-foreground">No gateway logs for this payment.</p>
                    )}
                </TabsContent>

                <TabsContent value="notes" className="mt-3 grid gap-4">
                    {payment.notes?.length ? (
                        <ul className="grid gap-2">
                            {payment.notes.map((n) => (
                                <li key={n.id} className="rounded-xl border border-border p-3 text-sm">
                                    <p className="whitespace-pre-wrap break-words">{n.text}</p>
                                    <p className="mt-1.5 text-xs text-muted-foreground">
                                        {n.authorName} · {formatRelative(n.createdAt)}
                                    </p>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="py-3 text-center text-sm text-muted-foreground">No notes yet.</p>
                    )}
                    {can("payments:note") ? (
                        <NoteForm paymentId={payment.id} />
                    ) : (
                        <p className="text-sm text-muted-foreground">Your role can read notes but not add them.</p>
                    )}
                </TabsContent>

                <TabsContent value="refunds" className="mt-3">
                    {payment.refunds?.length ? (
                        <ul className="grid gap-2">
                            {payment.refunds.map((r) => (
                                <li key={r.id} className="flex items-center justify-between rounded-xl border border-border p-3 text-sm">
                                    <span className="font-medium tabular-nums">{formatMoney(r.amountPaise)}</span>
                                    <span className="text-muted-foreground">
                                        <span className="capitalize">{r.status}</span> · {formatRelative(r.createdAt)}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="py-6 text-center text-sm text-muted-foreground">No refunds on this payment.</p>
                    )}
                    <p className="mt-2 text-center text-xs text-muted-foreground">Refunds are requested through the intent bar (arriving next).</p>
                </TabsContent>
            </Tabs>
        </div>
    );
}

/** Slide-over detail for one payment. Open state lives in the URL (?open=<id>). */
export function PaymentSheet({ id, onClose }) {
    const { workspace } = useSession();
    const query = useGetPaymentQuery(id, { skip: !id });
    const tz = workspace?.timezone || DEFAULT_TZ;

    return (
        <Sheet open={!!id} onOpenChange={(open) => !open && onClose()}>
            <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-xl">
                <SheetHeader>
                    <SheetTitle className="font-mono text-base">{query.data?.reference ?? "Payment"}</SheetTitle>
                    <SheetDescription>Details, gateway timeline and notes</SheetDescription>
                </SheetHeader>
                {query.isLoading ? (
                    <div className="grid gap-4 px-4" aria-busy="true" aria-label="Loading payment">
                        <Skeleton className="h-10 w-40" />
                        <Skeleton className="h-24 rounded-2xl" />
                        <Skeleton className="h-48 rounded-2xl" />
                    </div>
                ) : query.isError ? (
                    <div className="px-4">
                        <ErrorState error={query.error} onRetry={query.refetch} />
                    </div>
                ) : query.data ? (
                    <SheetBody payment={query.data} tz={tz} />
                ) : null}
            </SheetContent>
        </Sheet>
    );
}
