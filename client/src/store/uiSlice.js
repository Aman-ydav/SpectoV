import { createSlice } from "@reduxjs/toolkit";

// Pure UI state. Workflow/intent state gets its own slice in M2.
const uiSlice = createSlice({
    name: "ui",
    initialState: {
        commandOpen: false, // the intent bar (Ctrl/Cmd+K)
        railCollapsed: false, // desktop side rail: icons only
    },
    reducers: {
        openCommand: (state) => {
            state.commandOpen = true;
        },
        closeCommand: (state) => {
            state.commandOpen = false;
        },
        toggleCommand: (state) => {
            state.commandOpen = !state.commandOpen;
        },
        toggleRail: (state) => {
            state.railCollapsed = !state.railCollapsed;
        },
    },
});

export const { openCommand, closeCommand, toggleCommand, toggleRail } = uiSlice.actions;
export default uiSlice.reducer;
