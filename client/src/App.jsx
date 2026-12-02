import { Suspense, lazy } from "react";
import { Route, Routes } from "react-router-dom";
import { FullPageLoader } from "@/components/FullPageLoader.jsx";
import { Toaster } from "@/components/ui/sonner";
import { PublicOnly, RequireAuth } from "@/features/auth/guards.jsx";
import { ServerGate } from "@/features/system/ServerGate.jsx";
import NotFound from "@/pages/NotFound.jsx";

// Code-split by area: the landing page (heavy Stageshow demos), legal pages and the signed-in
// app are separate chunks, so login/signup stay small and fast.
const LoginPage = lazy(() => import("@/features/auth/LoginPage.jsx"));
const SignupPage = lazy(() => import("@/features/auth/SignupPage.jsx"));
const AppArea = lazy(() => import("@/features/app-shell/AppArea.jsx"));
const Landing = lazy(() => import("@/pages/Landing.jsx"));
const PrivacyPage = lazy(() => import("@/features/legal/PrivacyPage.jsx"));
const TermsPage = lazy(() => import("@/features/legal/TermsPage.jsx"));
const SecurityPage = lazy(() => import("@/features/legal/SecurityPage.jsx"));
// Dev-only: renders one landing tile/demo at an exact size + theme for filming (not in production builds)
const TileLab = import.meta.env.DEV ? lazy(() => import("@/features/landing/TileLab.jsx")) : null;
// Dev-only: renders one dashboard KPI corner picture for filming (not in production builds)
const ArtLab = import.meta.env.DEV ? lazy(() => import("@/features/overview/ArtLab.jsx")) : null;

export default function App() {
    return (
        <Suspense fallback={<FullPageLoader />}>
            <Routes>
                {/* Public, no API needed */}
                <Route path="/" element={<Landing />} />
                <Route path="/privacy" element={<PrivacyPage />} />
                <Route path="/terms" element={<TermsPage />} />
                <Route path="/security" element={<SecurityPage />} />
                {TileLab ? <Route path="/lab" element={<TileLab />} /> : null}
                {ArtLab ? <Route path="/lab-dash" element={<ArtLab />} /> : null}

                {/* Need the API: wait for the server to be awake first */}
                <Route element={<ServerGate />}>
                    <Route element={<PublicOnly />}>
                        <Route path="/login" element={<LoginPage />} />
                        <Route path="/signup" element={<SignupPage />} />
                    </Route>
                    <Route element={<RequireAuth />}>
                        <Route path="/app/*" element={<AppArea />} />
                    </Route>
                </Route>

                <Route path="*" element={<NotFound />} />
            </Routes>
            <Toaster position="bottom-right" />
        </Suspense>
    );
}
