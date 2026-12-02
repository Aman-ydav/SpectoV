import { configureStore } from "@reduxjs/toolkit";
import { api } from "./api.js";
import intent from "./intentSlice.js";
import ui from "./uiSlice.js";

export const store = configureStore({
    reducer: {
        [api.reducerPath]: api.reducer,
        ui,
        intent,
    },
    middleware: (getDefault) => getDefault().concat(api.middleware),
});
