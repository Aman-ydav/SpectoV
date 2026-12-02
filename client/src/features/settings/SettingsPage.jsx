import { PageHeader } from "@/components/PageHeader.jsx";
import { usePageTitle } from "@/lib/usePageTitle.js";
import { useSession } from "@/features/auth/useSession.js";
import { ProfileSection } from "./ProfileSection.jsx";
import { ProfilePhotoSection } from "./ProfilePhotoSection.jsx";
import { PrivacySection, SessionsSection } from "./PrivacySection.jsx";
import { TeamSection } from "./TeamSection.jsx";
import { WorkspaceSection } from "./WorkspaceSection.jsx";

export default function SettingsPage() {
    usePageTitle("Settings");
    const { can } = useSession();
    return (
        <div className="grid grid-cols-1 gap-6">
            <PageHeader title="Settings" description="Your profile, your team, and your data." />
            <ProfileSection />
            <ProfilePhotoSection />
            {can("team:manage") ? <TeamSection /> : null}
            {can("workspace:chaos") ? <WorkspaceSection /> : null}
            <PrivacySection />
            <SessionsSection />
        </div>
    );
}
