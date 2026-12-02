import { lazy } from "react";
import { Link, Route, Routes } from "react-router-dom";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/states.jsx";
import AppLayout from "./AppLayout.jsx";

// Each page is its own chunk: the shell paints first, a page loads when you open it.
const ActivityPage = lazy(() => import("@/features/activity/ActivityPage.jsx"));
const ApprovalsPage = lazy(() => import("@/features/approvals/ApprovalsPage.jsx"));
const EvalPage = lazy(() => import("@/features/eval/EvalPage.jsx"));
const CustomersPage = lazy(() => import("@/features/customers/CustomersPage.jsx"));
const OverviewPage = lazy(() => import("@/features/overview/OverviewPage.jsx"));
const PaymentsPage = lazy(() => import("@/features/payments/PaymentsPage.jsx"));
const ReportsPage = lazy(() => import("@/features/reports/ReportsPage.jsx"));
const SettingsPage = lazy(() => import("@/features/settings/SettingsPage.jsx"));

function AppNotFound() {
    return (
        <EmptyState
            icon={Compass}
            title="That page doesn't exist"
            description="The link may be old or mistyped."
            action={
                <Button asChild variant="outline" size="sm">
                    <Link to="/app">Back to overview</Link>
                </Button>
            }
        />
    );
}

/** Everything under /app/*. Loaded lazily (see App.jsx) so the landing/auth bundle stays small. */
export default function AppArea() {
    return (
        <Routes>
            <Route element={<AppLayout />}>
                <Route index element={<OverviewPage />} />
                <Route path="payments" element={<PaymentsPage />} />
                <Route path="customers" element={<CustomersPage />} />
                <Route path="reports" element={<ReportsPage />} />
                <Route path="activity" element={<ActivityPage />} />
                <Route path="approvals" element={<ApprovalsPage />} />
                <Route path="eval" element={<EvalPage />} />
                <Route path="settings" element={<SettingsPage />} />
                <Route path="*" element={<AppNotFound />} />
            </Route>
        </Routes>
    );
}
