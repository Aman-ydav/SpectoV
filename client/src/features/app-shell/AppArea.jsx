import { Link, Route, Routes } from "react-router-dom";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/states.jsx";
import ActivityPage from "@/features/activity/ActivityPage.jsx";
import ApprovalsPage from "@/features/approvals/ApprovalsPage.jsx";
import CustomersPage from "@/features/customers/CustomersPage.jsx";
import OverviewPage from "@/features/overview/OverviewPage.jsx";
import PaymentsPage from "@/features/payments/PaymentsPage.jsx";
import ReportsPage from "@/features/reports/ReportsPage.jsx";
import SettingsPage from "@/features/settings/SettingsPage.jsx";
import AppLayout from "./AppLayout.jsx";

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
                <Route path="settings" element={<SettingsPage />} />
                <Route path="*" element={<AppNotFound />} />
            </Route>
        </Routes>
    );
}
