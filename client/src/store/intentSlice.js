import { createSlice } from "@reduxjs/toolkit";

/**
 * Intent state: what the user typed, the current run as the SERVER last described it, and a few flags the views need.
 * Nothing here is a credential. The run object is the server's DTO (docs/12-M2-CONTRACT.md §5); the client never edits it,
 * it only replaces it with the newest copy the API returned.
 */
const intentSlice = createSlice({
    name: "intent",
    initialState: {
        text: "", // the sentence in the input
        run: null, // latest run DTO (planned / running / finished)
        planning: false, // POST /intents/plan in flight
        error: null, // { kind, message, requestId?, retryable? } for the current surface
        unsupported: null, // { message, examples } when the planner understood nothing
        driving: false, // this tab is running the advance loop right now
        live: null, // { index, phase: "working" | "checking" } for the step on screen
        dockOpen: false, // the run dock (live steps + result) is visible
        dockMin: false, // the dock is collapsed to a pill
    },
    reducers: {
        setText: (s, a) => {
            s.text = a.payload;
        },
        planStarted: (s) => {
            s.planning = true;
            s.error = null;
            s.unsupported = null;
            s.run = null;
            s.dockOpen = false;
        },
        planFinished: (s, a) => {
            s.planning = false;
            s.run = a.payload.run ?? null;
            s.unsupported = a.payload.unsupported ?? null;
        },
        planFailed: (s, a) => {
            s.planning = false;
            s.error = a.payload;
        },
        setRun: (s, a) => {
            s.run = a.payload;
        },
        setError: (s, a) => {
            s.error = a.payload;
        },
        setLive: (s, a) => {
            s.live = a.payload;
        },
        setDriving: (s, a) => {
            s.driving = a.payload;
        },
        openDock: (s) => {
            s.dockOpen = true;
            s.dockMin = false;
        },
        setDockMin: (s, a) => {
            s.dockMin = a.payload;
        },
        /** Back to a blank bar. `keepText` is used by "Edit": the sentence stays so it can be changed. */
        clearRun: (s, a) => {
            s.run = null;
            s.error = null;
            s.unsupported = null;
            s.live = null;
            s.dockOpen = false;
            s.dockMin = false;
            if (!a.payload?.keepText) s.text = "";
        },
    },
});

export const { setText, planStarted, planFinished, planFailed, setRun, setError, setLive, setDriving, openDock, setDockMin, clearRun } = intentSlice.actions;
export default intentSlice.reducer;
