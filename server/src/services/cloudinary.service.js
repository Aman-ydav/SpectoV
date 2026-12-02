import crypto from "node:crypto";
import { env } from "../config/env.js";
import { ApiError } from "../utils/apiError.js";

// Avatars use Cloudinary's SIGNED direct upload: the browser uploads the file straight to Cloudinary with a
// signature we create here, so no image ever passes through this server. The server fixes the public id to the
// signed-in user's own id, so a user can only ever write (or delete) their own avatar.

export const AVATAR_FOLDER = "dwim/avatars";
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_FORMATS = "jpg,jpeg,png,webp";
const API = "https://api.cloudinary.com/v1_1";

let override; // tests only: undefined = use env, null = "not configured", object = fake config
export const __setCloudinaryConfigForTests = (cfg) => {
    override = cfg;
};

/** { cloudName, apiKey, apiSecret } or null when Cloudinary isn't set up. */
export function getCloudinaryConfig() {
    if (override !== undefined) return override;
    const { CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: apiSecret } = env;
    return cloudName && apiKey && apiSecret ? { cloudName, apiKey, apiSecret } : null;
}

function requireConfig() {
    const cfg = getCloudinaryConfig();
    if (!cfg) throw new ApiError(503, "Photo upload isn't set up on this server yet");
    return cfg;
}

/** Cloudinary signature: sha1 of the sorted "key=value" pairs joined with "&", followed by the API secret. */
export function signParams(params, apiSecret) {
    const base = Object.keys(params)
        .filter((k) => params[k] !== undefined && params[k] !== null && params[k] !== "")
        .sort()
        .map((k) => `${k}=${params[k]}`)
        .join("&");
    return crypto.createHash("sha1").update(base + apiSecret).digest("hex");
}

/** What the browser needs to upload ONE image to the user's own avatar slot. */
export function createAvatarSignature(userId, now = Date.now()) {
    const cfg = requireConfig();
    const timestamp = Math.floor(now / 1000);
    const params = {
        allowed_formats: ALLOWED_FORMATS,
        folder: AVATAR_FOLDER,
        invalidate: "true",
        overwrite: "true",
        public_id: String(userId),
    };
    const signature = signParams({ ...params, timestamp }, cfg.apiSecret);
    return { cloudName: cfg.cloudName, apiKey: cfg.apiKey, timestamp, signature, params, maxBytes: AVATAR_MAX_BYTES };
}

/** The delivery URL, always built here from our own ids: a client-supplied URL is never stored. */
export function avatarUrlFor(userId, version) {
    const cfg = requireConfig();
    return `https://res.cloudinary.com/${cfg.cloudName}/image/upload/c_fill,g_face,w_256,h_256,f_auto,q_auto/v${version}/${AVATAR_FOLDER}/${userId}`;
}

export const isCloudinaryAvatar = (url) => typeof url === "string" && url.startsWith("https://res.cloudinary.com/");

/** Best effort: removing the file must never make the request fail. Returns true when Cloudinary said ok. */
export async function destroyAvatar(userId) {
    const cfg = getCloudinaryConfig();
    if (!cfg) return false;
    try {
        const timestamp = Math.floor(Date.now() / 1000);
        const toSign = { invalidate: "true", public_id: `${AVATAR_FOLDER}/${userId}`, timestamp };
        const form = new URLSearchParams({ ...toSign, api_key: cfg.apiKey, signature: signParams(toSign, cfg.apiSecret) });
        const res = await fetch(`${API}/${cfg.cloudName}/image/destroy`, { method: "POST", body: form, signal: AbortSignal.timeout(5000) });
        if (!res.ok) return false;
        const json = await res.json().catch(() => ({}));
        return json.result === "ok" || json.result === "not found";
    } catch {
        return false;
    }
}

/** Set (version) or clear (remove) the signed-in user's avatar. */
export async function updateAvatar(user, { version, remove }) {
    if (remove) {
        const had = isCloudinaryAvatar(user.avatarUrl);
        user.avatarUrl = null;
        await user.save();
        if (had) await destroyAvatar(user._id);
    } else {
        user.avatarUrl = avatarUrlFor(user._id, version);
        await user.save();
    }
    return user.toPublic();
}
