import { Route, Routes } from "react-router-dom";
import Landing from "@/pages/Landing.jsx";
import NotFound from "@/pages/NotFound.jsx";

// Routes are added per milestone: /login, /signup, /privacy, /terms (M1), /app/* (M1-M3)
export default function App() {
    return (
        <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="*" element={<NotFound />} />
        </Routes>
    );
}
