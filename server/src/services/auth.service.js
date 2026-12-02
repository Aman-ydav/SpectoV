import bcrypt from "bcryptjs";
import { OAuth2Client } from "google-auth-library";
import { env } from "../config/env.js";
import { LEGAL } from "../constants.js";
import { User } from "../models/user.model.js";
import { Membership } from "../models/membership.model.js";
import { Workspace } from "../models/workspace.model.js";
import { Report } from "../models/report.model.js";
import { IntentRun } from "../models/intentRun.model.js";
import { RefreshToken } from "../models/refreshToken.model.js";
import { ApiError } from "../utils/apiError.js";
import { assertEmailDeliverable } from "../utils/emailCheck.js";
import { eraseWorkspace, provisionWorkspace } from "./workspace.service.js";
import { destroyAvatar, isCloudinaryAvatar } from "./cloudinary.service.js";

const BCRYPT_COST = 12;
const MAX_FAILED = 5;
const GENERIC_LOGIN_ERROR = "Incorrect email or password";

// Compared against when the email doesn't exist, so response time doesn't reveal which emails are registered
let dummyHash;
const getDummyHash = () => (dummyHash ??= bcrypt.hashSync("not-a-real-password", BCRYPT_COST));

const currentConsent = (method) => ({
    termsVersion: LEGAL.termsVersion,
    privacyVersion: LEGAL.privacyVersion,
    acceptedAt: new Date(),
    method,
});

export async function signup({ name, email, password }) {
    if (await User.exists({ email })) {
        throw new ApiError(409, "That email is already in use. Try signing in instead.", [{ field: "email", message: "Already registered" }]);
    }
    await assertEmailDeliverable(email);

    const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
    // A parallel signup with the same email loses to the unique index (E11000 → 409 via errorHandler)
    const user = await User.create({ name, email, passwordHash, hasPassword: true, consent: currentConsent("checkbox") });

    try {
        await provisionWorkspace(user);
    } catch (err) {
        await User.deleteOne({ _id: user._id });
        throw err;
    }
    return user;
}

export async function login({ email, password }) {
    const user = await User.findOne({ email }).select("+passwordHash");

    if (user?.lockUntil && user.lockUntil > new Date()) {
        const minutes = Math.ceil((user.lockUntil - Date.now()) / 60_000);
        throw new ApiError(429, `Too many failed attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`);
    }

    const ok = await bcrypt.compare(password, user?.passwordHash ?? getDummyHash());
    if (!user || !user.passwordHash || !ok) {
        if (user) {
            user.failedLogins += 1;
            if (user.failedLogins >= MAX_FAILED) {
                // 1, 2, 4, 8, 15 minutes: progressive back-off
                const minutes = Math.min(15, 2 ** (user.failedLogins - MAX_FAILED));
                user.lockUntil = new Date(Date.now() + minutes * 60_000);
            }
            await user.save();
        }
        throw new ApiError(401, GENERIC_LOGIN_ERROR);
    }

    user.failedLogins = 0;
    user.lockUntil = null;
    user.lastLoginAt = new Date();
    await user.save();
    return user;
}

let googleClient;
export async function googleSignIn({ credential }) {
    if (!env.GOOGLE_CLIENT_ID) throw new ApiError(503, "Google sign-in isn't configured on this server");
    googleClient ??= new OAuth2Client(env.GOOGLE_CLIENT_ID);

    let payload;
    try {
        // verifies signature, audience (our client id), issuer and expiry
        const ticket = await googleClient.verifyIdToken({ idToken: credential, audience: env.GOOGLE_CLIENT_ID });
        payload = ticket.getPayload();
    } catch {
        throw new ApiError(401, "We couldn't verify your Google sign-in. Please try again.");
    }
    if (!payload?.email || !payload.email_verified) {
        throw new ApiError(401, "Your Google email isn't verified");
    }

    const email = payload.email.toLowerCase();
    let user = await User.findOne({ $or: [{ googleId: payload.sub }, { email }] });
    let isNew = false;

    if (user) {
        // Link Google to an existing password account (safe: Google verified this email)
        if (!user.googleId) user.googleId = payload.sub;
        user.emailVerified = true;
        if (!user.avatarUrl && payload.picture) user.avatarUrl = payload.picture;
        user.lastLoginAt = new Date();
        await user.save();
    } else {
        isNew = true;
        const displayName = (payload.name || email.split("@")[0]).trim().slice(0, 60);
        user = await User.create({
            name: displayName.length >= 2 ? displayName : "User",
            email,
            googleId: payload.sub,
            avatarUrl: payload.picture ?? null,
            emailVerified: true,
            consent: currentConsent("google_continue"),
            lastLoginAt: new Date(),
        });
        try {
            await provisionWorkspace(user);
        } catch (err) {
            await User.deleteOne({ _id: user._id });
            throw err;
        }
    }
    return { user, isNew };
}

/** Right to erasure: removes the account, its sessions, and every workspace it owns. */
export async function deleteAccount(user) {
    if (isCloudinaryAvatar(user.avatarUrl)) await destroyAvatar(user._id); // best effort: never blocks erasure
    const owned = await Workspace.find({ ownerId: user._id }).select("_id").lean();
    for (const w of owned) await eraseWorkspace(w._id);
    await Membership.deleteMany({ userId: user._id });
    await RefreshToken.deleteMany({ userId: user._id });
    await User.deleteOne({ _id: user._id });
}

/** Right of access: a JSON copy of what we hold about the user (never the password hash). */
export async function exportUserData(user) {
    const memberships = await Membership.find({ userId: user._id }).lean();
    const workspaces = await Workspace.find({ _id: { $in: memberships.map((m) => m.workspaceId) } }).lean();
    const reports = await Report.find({ workspaceId: { $in: workspaces.map((w) => w._id) } }).select("title type from to rowCount createdAt").lean();
    const intents = await IntentRun.find({ userId: user._id }).select("text summary status provider createdAt").sort({ createdAt: -1 }).limit(500).lean();
    return {
        exportedAt: new Date().toISOString(),
        user: { ...user.toPublic(), consent: user.consent, lastLoginAt: user.lastLoginAt },
        workspaces: workspaces.map((w) => ({ id: w._id, name: w.name, timezone: w.timezone, isDemo: w.isDemo })),
        memberships: memberships.map((m) => ({ workspaceId: m.workspaceId, role: m.role })),
        reports,
        intents: intents.map((r) => ({ text: r.text, summary: r.summary, status: r.status, provider: r.provider, createdAt: r.createdAt })),
        note: "Demo payment and customer records are fictional sample data and are not personal data.",
    };
}
