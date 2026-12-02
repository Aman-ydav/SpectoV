import { useEffect } from "react";
import { useDispatch } from "react-redux";
import { toggleCommand } from "@/store/uiSlice.js";
import { IntentDialog } from "./IntentDialog.jsx";
import { IntentProvider } from "./IntentContext.jsx";
import { ResumeBanner } from "./ResumeBanner.jsx";
import { RunDock } from "./RunDock.jsx";

/**
 * The intent bar. Mount it once inside the signed-in shell (it replaces CommandStub):
 *   - IntentProvider owns the controller and the run loop (so a run outlives the dialog),
 *   - IntentDialog is the Ctrl/Cmd+K palette (input, clarification, plan preview),
 *   - RunDock shows the run live in the corner and then the result,
 *   - ResumeBanner offers to pick up an unfinished run (reload, other tab, other device).
 * It also owns the global Ctrl/Cmd+K shortcut.
 */
export function IntentBar() {
    const dispatch = useDispatch();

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
        <IntentProvider>
            <IntentDialog />
            <RunDock />
            <ResumeBanner />
        </IntentProvider>
    );
}

export default IntentBar;
