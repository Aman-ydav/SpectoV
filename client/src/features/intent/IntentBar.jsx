import { useEffect } from "react";
import { useDispatch } from "react-redux";
import { openCommand } from "@/store/uiSlice.js";
import { toggleCommand } from "@/store/uiSlice.js";
import { setText } from "@/store/intentSlice.js";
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
        // Anything on the page can say "ask Dwim this": `dwim:ask` with { text } opens the bar with the sentence typed.
        const onAsk = (e) => {
            const text = String(e.detail?.text ?? "").slice(0, 500);
            if (text) dispatch(setText(text));
            dispatch(openCommand());
        };
        window.addEventListener("keydown", onKey);
        window.addEventListener("dwim:ask", onAsk);
        return () => {
            window.removeEventListener("keydown", onKey);
            window.removeEventListener("dwim:ask", onAsk);
        };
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
