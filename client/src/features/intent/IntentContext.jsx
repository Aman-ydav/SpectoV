import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useDispatch, useStore } from "react-redux";
import { useNavigate } from "react-router-dom";
import { useReducedMotion } from "@/lib/useReducedMotion.js";
import { api } from "@/store/api.js";
import { clearRun, openDock, planFailed, planFinished, planStarted, setDriving, setError, setLive, setRun, setText } from "@/store/intentSlice.js";
import { closeCommand, openCommand } from "@/store/uiSlice.js";
import { Beacon } from "./Beacon.jsx";
import { friendlyError } from "./errors.js";
import { isFinal, nextIndex } from "./stepInfo.js";
import { findTarget, sleep } from "./runner/dom.js";
import { performUiStep } from "./runner/dispatchUiStep.js";

/**
 * The intent controller. It lives in the signed-in shell (not in the dialog), so closing the bar never stops a run:
 * the dialog and the dock are just views of the same Redux state, and this provider owns the loop that moves the run forward.
 *
 * The loop (docs/12-M2-CONTRACT.md §0):  /run  ->  repeat { /advance  |  do the on-screen step and /report }  until the run ends.
 * The SERVER decides every outcome; the client only performs on-screen steps and reports what it saw.
 */

const IntentContext = createContext(null);
export const useIntent = () => useContext(IntentContext);

const MIN_DWELL_MS = 500; // every step stays visible at least this long, so a run reads as a live process
const CHECK_MS = 350; // the "Checking..." beat before a verified tick
const BEACON_MS = 640;
const MAX_UI_TRIES = 3;
const DATA_TAGS = ["Payments", "Customers", "Reports", "Approvals", "Overview"];

/** Where the user is right now, sent with the plan so the server can skip steps that are already true. */
function planContext() {
    const path = window.location.pathname;
    const params = new URLSearchParams(window.location.search);
    const context = { path };
    if (path === "/app/payments") {
        const filters = {};
        for (const key of ["status", "q", "from", "to"]) if (params.get(key)) filters[key] = params.get(key);
        if (Object.keys(filters).length) context.filters = filters;
        if (params.get("open")) context.openPaymentId = params.get("open");
    }
    return context;
}

export function IntentProvider({ children }) {
    const dispatch = useDispatch();
    const store = useStore();
    const navigate = useNavigate();
    const reduced = useReducedMotion();
    const drivingRef = useRef(false);
    const cancelRef = useRef(false);
    const aliveRef = useRef(true);
    const [beaconEl, setBeaconEl] = useState(null);

    useEffect(() => {
        aliveRef.current = true;
        return () => {
            aliveRef.current = false;
        };
    }, []);

    // One call to the API: unwrap() throws the normalised error; reset() frees RTK's per-call cache entry.
    const call = useCallback(
        async (endpoint, arg) => {
            const request = dispatch(api.endpoints[endpoint].initiate(arg));
            try {
                return await request.unwrap();
            } finally {
                request.reset?.();
            }
        },
        [dispatch]
    );
    const fetchFresh = useCallback((endpoint, arg) => dispatch(api.endpoints[endpoint].initiate(arg, { forceRefetch: true, subscribe: false })).unwrap(), [dispatch]);

    const refreshData = useCallback(() => dispatch(api.util.invalidateTags(DATA_TAGS)), [dispatch]);
    // The resume banner reads /intents/active; ask it to look again whenever a run starts, ends or is thrown away.
    const refreshActive = useCallback(() => dispatch(api.util.invalidateTags([{ type: "Run", id: "ACTIVE" }])), [dispatch]);

    /** Ring the target (if it is on screen) for a moment. Resolves true if there was something to point at. */
    const beacon = useCallback(
        async (name) => {
            const el = findTarget(name);
            if (!el) return false;
            el.scrollIntoView({ block: "center", behavior: "auto" });
            setBeaconEl(el);
            await sleep(reduced ? 450 : BEACON_MS);
            setBeaconEl((current) => (current === el ? null : current));
            return true;
        },
        [reduced]
    );

    const getRun = () => store.getState().intent.run;

    /** The advance loop. Safe to call twice: a second call while one is running does nothing. */
    const drive = useCallback(
        async (startRun) => {
            if (drivingRef.current) return;
            drivingRef.current = true;
            cancelRef.current = false;
            dispatch(setDriving(true));
            dispatch(openDock());
            const uiTries = {};
            let run = startRun;
            try {
                while (run.status === "running" && aliveRef.current) {
                    const index = nextIndex(run);
                    dispatch(setLive(index === null ? null : { index, phase: "working" }));
                    const started = performance.now();

                    let next;
                    if (run.awaiting) {
                        const step = run.steps[run.awaiting.stepIndex];
                        uiTries[step.index] = (uiTries[step.index] ?? 0) + 1;
                        if (uiTries[step.index] > MAX_UI_TRIES) throw new Error("The screen didn't match what Dwim expected after several tries.");
                        let report;
                        try {
                            report = { ok: true, observed: await performUiStep(step, { navigate, beacon }) };
                        } catch (e) {
                            report = { ok: false, error: e?.message || "The screen didn't respond." };
                        }
                        next = (await call("reportIntentStep", { id: run.id, n: step.index, ...report })).run;
                    } else {
                        next = (await call("advanceIntent", run.id)).run;
                    }

                    await sleep(Math.max(0, MIN_DWELL_MS - (performance.now() - started)));
                    if (cancelRef.current) {
                        // The user pressed Cancel while a step was in flight: show the server's final word, not our stale copy.
                        next = (await fetchFresh("getIntent", run.id)).run;
                        dispatch(setRun(next));
                        break;
                    }
                    if (index !== null) {
                        dispatch(setLive({ index, phase: "checking" }));
                        await sleep(CHECK_MS);
                    }
                    if (next.steps[index]?.kind === "server") refreshData();
                    run = next;
                    dispatch(setRun(run));
                }
            } catch (e) {
                // Lost connection or a refused call: keep the run as the server has it and let the dock offer "Try again".
                dispatch(setError(friendlyError(e)));
            } finally {
                dispatch(setLive(null));
                dispatch(setDriving(false));
                drivingRef.current = false;
                if (aliveRef.current) {
                    refreshData();
                    refreshActive();
                }
            }
        },
        [beacon, call, dispatch, fetchFresh, navigate, refreshActive, refreshData]
    );

    const controller = useMemo(
        () => ({
            open: () => dispatch(openCommand()),
            close: () => dispatch(closeCommand()),

            /** Plan a sentence. Nothing runs yet. */
            async submit(raw) {
                const text = raw.trim();
                if (!text || drivingRef.current) return;
                if (text.length > 500) return dispatch(planFailed({ kind: "invalid", message: "Keep it under 500 characters.", retryable: false }));
                const previous = getRun();
                if (previous && !isFinal(previous) && previous.status !== "running") call("cancelIntent", previous.id).catch(() => {});
                dispatch(setText(text));
                dispatch(planStarted());
                try {
                    dispatch(planFinished(await call("planIntent", { text, context: planContext() })));
                    refreshActive();
                } catch (e) {
                    dispatch(planFailed(friendlyError(e)));
                }
            },

            /** Answer a "which one?" question. Throws a friendly error object on failure so the chips can show it. */
            async clarify(stepIndex, choiceId) {
                const run = getRun();
                try {
                    dispatch(setRun((await call("clarifyIntent", { id: run.id, stepIndex, choiceId })).run));
                    dispatch(setError(null));
                } catch (e) {
                    dispatch(setError(friendlyError(e)));
                }
            },

            /** Confirm the plan: mode "all", or "allowed" to skip the steps the role/state refuses. */
            async start(mode) {
                const run = getRun();
                try {
                    const started = (await call("runIntent", { id: run.id, mode })).run;
                    dispatch(setError(null));
                    dispatch(setRun(started));
                    dispatch(closeCommand());
                    drive(started);
                } catch (e) {
                    dispatch(setError(friendlyError(e)));
                }
            },

            /** Pick up a run that is already running on the server (reload, other tab, other device). */
            async resume(run) {
                dispatch(setError(null));
                dispatch(setRun(run));
                dispatch(closeCommand());
                drive(run);
            },

            /** Try the loop again after a connection problem: re-read the run first so we never act on a stale copy. */
            async retry() {
                const run = getRun();
                if (!run) return;
                try {
                    const fresh = (await fetchFresh("getIntent", run.id)).run;
                    dispatch(setError(null));
                    dispatch(setRun(fresh));
                    if (fresh.status === "running") drive(fresh);
                } catch (e) {
                    dispatch(setError(friendlyError(e)));
                }
            },

            /** Stop a running run after the current step. Completed steps stay done (the server says so in the result). */
            async cancel() {
                const run = getRun();
                if (!run) return;
                cancelRef.current = true;
                try {
                    dispatch(setRun((await call("cancelIntent", run.id)).run));
                } catch (e) {
                    dispatch(setError(friendlyError(e)));
                }
            },

            /** Throw away a plan that was never run (best effort), then clear the bar. */
            discard({ keepText = false } = {}) {
                const run = getRun();
                if (run && run.status !== "running" && !isFinal(run)) call("cancelIntent", run.id).then(refreshActive, () => {});
                dispatch(clearRun({ keepText }));
            },

            /** Dismiss a finished run from the dock. */
            dismiss() {
                dispatch(clearRun({}));
                refreshActive();
            },

            /** Show a saved plan (found by the resume banner) in the bar. */
            openPlan(run) {
                dispatch(setRun(run));
                dispatch(setText(run.text ?? ""));
                dispatch(openCommand());
            },

            /** Cancel a run by id without showing it (the banner's "Discard"). Steps already done stay done. */
            async cancelById(id) {
                try {
                    await call("cancelIntent", id);
                } catch {
                    /* the banner refreshes and shows whatever the server says now */
                }
                refreshActive();
            },
        }),
        [call, dispatch, drive, fetchFresh, refreshActive]
    );

    return (
        <IntentContext.Provider value={controller}>
            {children}
            {beaconEl ? createPortal(<Beacon el={beaconEl} />, document.body) : null}
        </IntentContext.Provider>
    );
}
