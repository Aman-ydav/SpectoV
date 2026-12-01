import { Link } from "react-router-dom";
import { brand } from "@/config/brand.js";
import { ContactLine, LegalLayout, LegalSection } from "./LegalLayout.jsx";

const PROCESSORS = [
    ["MongoDB Atlas", "Stores your account, workspace data, run history and audit trail."],
    ["Render", "Runs the application's server (the API)."],
    ["Vercel", "Serves the web app and forwards API requests."],
    ["Cloudinary", "Stores profile pictures and generated report files."],
    ["Google", "Sign in with Google (your name, email and picture, with your consent)."],
    ["AI model providers", "Turn your typed request into a plan. Only masked text is sent (see below)."],
];

export default function PrivacyPage() {
    return (
        <LegalLayout
            title="Privacy Policy"
            summary={`${brand.name} helps you get things done by describing what you want. To do that we handle a small amount of personal data. This page explains exactly what, why, who else touches it, and how to take it back.`}
        >
            <LegalSection title="1. Who we are">
                <p>
                    {brand.name} ("we", "us") provides a web application where you state a goal and the app plans, checks permissions for, runs and records the steps. For any privacy question or complaint, write to <ContactLine />.
                </p>
            </LegalSection>

            <LegalSection title="2. What we collect">
                <ul>
                    <li>
                        <strong>Account details:</strong> your name and email address. If you sign up with a password we store only a salted hash of it, never the password itself. If you use Google sign-in we receive your name, email address, profile picture and whether Google has verified the email.
                    </li>
                    <li>
                        <strong>Workspace data:</strong> your workspace comes with <strong>simulated</strong> customers and payments generated for you. It is sample data, not real financial records. Anything you add (such as notes) is stored with it.
                    </li>
                    <li>
                        <strong>What you ask the app to do:</strong> the requests you type, the plans produced, each step taken and its result, so you can review what happened (your activity trail).
                    </li>
                    <li>
                        <strong>Security and technical data:</strong> your IP address, browser type and a request ID, used to keep sessions safe, limit abuse and trace faults.
                    </li>
                    <li>
                        <strong>Your consent:</strong> the version of these Terms and this Policy you accepted, and when.
                    </li>
                </ul>
                <p>We do not collect payment card numbers, and we do not sell your data or use it for advertising.</p>
            </LegalSection>

            <LegalSection title="3. Why we use it">
                <ul>
                    <li>To create your account, keep you signed in, and show your workspace.</li>
                    <li>To understand your requests, check what you are allowed to do, carry out the steps and keep an auditable record.</li>
                    <li>To protect the service: detect abuse, rate-limit, and investigate faults.</li>
                    <li>To meet legal obligations and answer your requests about your data.</li>
                </ul>
            </LegalSection>

            <LegalSection title="4. How AI is involved">
                <p>
                    To turn a request like "find why this payment failed" into steps, we may send your request to a third-party AI model provider. <strong>Before anything leaves our server we mask personal identifiers</strong> such as email addresses, phone numbers, card numbers and customer names, replacing them with neutral placeholders that are swapped back only on our side. The AI sees your wording and our list of allowed actions, not your records.
                </p>
                <p>
                    Masking is automated and cannot be guaranteed to catch every identifier, so please don't type passwords, secrets or other people's sensitive details into a request. Some free AI services may use submitted text to improve their products; that is one reason we mask first. If AI providers are unavailable, a built-in parser handles supported requests without sending anything outside our systems.
                </p>
            </LegalSection>

            <LegalSection title="5. Who else handles your data">
                <p>We use these service providers (processors) to run {brand.name}. Each receives only what it needs to do its job.</p>
                <ul>
                    {PROCESSORS.map(([name, what]) => (
                        <li key={name}>
                            <strong>{name}:</strong> {what}
                        </li>
                    ))}
                </ul>
                <p>Some of these providers operate servers outside India, so your data may be processed in other countries under their terms and safeguards.</p>
            </LegalSection>

            <LegalSection title="6. Cookies">
                <p>
                    We use only <strong>strictly necessary cookies</strong>: two secure, HTTP-only cookies that keep you signed in. They cannot be read by scripts on the page. We do not use advertising or analytics cookies, so there is no cookie banner to dismiss.
                </p>
            </LegalSection>

            <LegalSection title="7. How long we keep it">
                <ul>
                    <li>Account and workspace data: until you delete your account.</li>
                    <li>Sign-in sessions: up to 7 days, or until you sign out.</li>
                    <li>Activity trail entries: kept with your workspace. When you delete your account they are anonymised rather than removed, so the integrity of the record is preserved without identifying you.</li>
                    <li>Backups held by our database provider are overwritten on their normal cycle.</li>
                </ul>
            </LegalSection>

            <LegalSection title="8. Your rights">
                <p>You can, at any time:</p>
                <ul>
                    <li>
                        <strong>Access and download</strong> your data: Settings → Privacy & data → Export my data.
                    </li>
                    <li>
                        <strong>Correct</strong> inaccurate data: write to us and we will fix it.
                    </li>
                    <li>
                        <strong>Erase</strong> your account and data: Settings → Privacy & data → Delete my account.
                    </li>
                    <li>
                        <strong>Withdraw consent</strong> by deleting your account, and <strong>complain</strong> to us or to the relevant data protection authority.
                    </li>
                </ul>
                <p>
                    We aim to handle personal data in line with India's Digital Personal Data Protection Act, 2023. To exercise a right or raise a grievance, write to <ContactLine />; we will acknowledge within 7 days and resolve within 30 days.
                </p>
            </LegalSection>

            <LegalSection title="9. Security">
                <p>
                    We protect your data with encryption in transit, hashed passwords, HTTP-only cookies, role-based access, rate limiting and an activity trail. Read the details on our <Link to="/security" className="font-medium text-foreground underline underline-offset-4">Security page</Link>. No system is perfectly secure; if we learn of a breach affecting you we will tell you promptly.
                </p>
            </LegalSection>

            <LegalSection title="10. Children">
                <p>{brand.name} is for people aged 18 and over. We do not knowingly collect data from anyone under 18. If you believe a child has signed up, contact us and we will delete the account.</p>
            </LegalSection>

            <LegalSection title="11. Changes to this policy">
                <p>
                    This is version {brand.legalVersion}. If we change it in a way that matters, we will update the version and date above and ask you to review and accept the new version the next time you sign in.
                </p>
            </LegalSection>
        </LegalLayout>
    );
}
