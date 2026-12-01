import { Link } from "react-router-dom";
import { brand } from "@/config/brand.js";
import { ContactLine, LegalLayout, LegalSection } from "./LegalLayout.jsx";

export default function SecurityPage() {
    return (
        <LegalLayout
            title="Security"
            summary={`A tool that acts on your behalf has to be trustworthy. This page lists the protections ${brand.name} uses, in plain words, and what we do not claim.`}
        >
            <LegalSection title="Your sign-in">
                <ul>
                    <li>
                        <strong>HTTP-only cookies, not browser storage.</strong> Your session lives in secure cookies that page scripts cannot read, so an injected script cannot steal it. Nothing sensitive is kept in local storage.
                    </li>
                    <li>
                        <strong>Short sessions that renew safely.</strong> Access lasts minutes; renewal tokens rotate on every use, and reusing an old one signs that session family out.
                    </li>
                    <li>
                        <strong>Passwords are never stored.</strong> Only salted hashes, compared in constant time. Login errors never reveal whether an email exists, and repeated attempts are rate-limited.
                    </li>
                    <li>
                        <strong>Google sign-in is verified on our server</strong> (signature, audience, expiry and verified email) before a session is created.
                    </li>
                </ul>
            </LegalSection>

            <LegalSection title="What the app is allowed to do">
                <ul>
                    <li>
                        <strong>The server decides, every time.</strong> Each step of a request is checked against your role and the limits that apply, on our server, no matter what the AI suggested or what your browser shows.
                    </li>
                    <li>
                        <strong>A closed list of actions.</strong> The AI can only choose from actions we have defined. It cannot invent new ones.
                    </li>
                    <li>
                        <strong>Review before running.</strong> You see the plan first. High-risk actions need your confirmation, and above set limits another person must approve.
                    </li>
                    <li>
                        <strong>Checked, repeatable, reversible.</strong> Results are verified rather than assumed, repeated clicks cannot apply an action twice, and failed multi-step jobs are rolled back.
                    </li>
                    <li>
                        <strong>An activity trail.</strong> Every step is recorded so you can see who asked for what and what happened.
                    </li>
                </ul>
            </LegalSection>

            <LegalSection title="Your data and the AI">
                <ul>
                    <li>Personal identifiers are masked before text is sent to any AI provider. If providers are down, a built-in parser keeps working without sending data out.</li>
                    <li>Data is encrypted in transit (HTTPS). Everything is scoped to your workspace, and other workspaces' data is never returned to you.</li>
                    <li>You can export or erase your data yourself in Settings. See the <Link to="/privacy" className="font-medium text-foreground underline underline-offset-4">Privacy Policy</Link>.</li>
                </ul>
            </LegalSection>

            <LegalSection title="Honest limits">
                <ul>
                    <li>The payments in your workspace are simulated. We do not store card numbers or move real money.</li>
                    <li>Automatic masking is good but not perfect. Don't type secrets into a request.</li>
                    <li>No system is perfectly secure, and this service runs on free-tier hosting without a formal service guarantee.</li>
                </ul>
            </LegalSection>

            <LegalSection title="Report a vulnerability">
                <p>
                    If you find a security problem, please tell us privately at <ContactLine /> before sharing it publicly. Include steps to reproduce it. We will acknowledge your report promptly and keep you updated. Please act in good faith: don't access other people's data, disrupt the service, or run automated attacks against it.
                </p>
            </LegalSection>
        </LegalLayout>
    );
}
