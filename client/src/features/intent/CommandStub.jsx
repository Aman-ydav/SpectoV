import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { closeCommand, toggleCommand } from "@/store/uiSlice.js";

const EXAMPLES = [
    "Find why Priya's payment failed",
    "Prepare last month's failed-payments report",
    "Refund the failed payments over ₹5,000",
];

/**
 * PLACEHOLDER for the intent bar. The real one (input, plan preview, live run) is built in M2.
 * It is isolated in this folder and owns the global Ctrl/Cmd+K shortcut, so replacing it later
 * means swapping this one component in AppLayout.
 */
export function CommandStub() {
    const dispatch = useDispatch();
    const open = useSelector((s) => s.ui.commandOpen);

    useEffect(() => {
        const onKey = (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
                e.preventDefault();
                dispatch(toggleCommand());
            }
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [dispatch]);

    return (
        <Dialog open={open} onOpenChange={(next) => !next && dispatch(closeCommand())}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>The intent bar is almost here</DialogTitle>
                    <DialogDescription>
                        Soon you'll type what you want done and see a plan, with permissions checked, before anything runs.
                    </DialogDescription>
                </DialogHeader>
                <div className="grid gap-2">
                    <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">It will understand things like</p>
                    <ul className="grid gap-2">
                        {EXAMPLES.map((e) => (
                            <li key={e} className="rounded-lg border border-border bg-secondary px-3 py-2 text-sm">
                                {e}
                            </li>
                        ))}
                    </ul>
                </div>
            </DialogContent>
        </Dialog>
    );
}
