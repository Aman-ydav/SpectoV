// Opt-in live check of your Cloudinary keys: signs, uploads a 1x1 PNG to a throw-away slot, confirms the
// delivery URL answers 200, then deletes it. Prints only PASS/FAIL (never a key).
//   cd server && node scripts/cloudinary-live-check.mjs
import { env } from "../src/config/env.js";
import { AVATAR_FOLDER, signParams } from "../src/services/cloudinary.service.js";

const cloudName = env.CLOUDINARY_CLOUD_NAME;
const apiKey = env.CLOUDINARY_API_KEY;
const apiSecret = env.CLOUDINARY_API_SECRET;
if (!cloudName || !apiKey || !apiSecret) {
    console.log("FAIL  CLOUDINARY_CLOUD_NAME / CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET are not all set in server/.env");
    process.exit(1);
}

const PNG_1X1 = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const PUBLIC_ID = "_livecheck";
const fail = (why) => {
    console.log(`FAIL  ${why}`);
    process.exitCode = 1;
};

async function main() {
    // 1. signed upload, exactly as the browser does it
    const params = { allowed_formats: "jpg,jpeg,png,webp", folder: AVATAR_FOLDER, invalidate: "true", overwrite: "true", public_id: PUBLIC_ID };
    const timestamp = Math.floor(Date.now() / 1000);
    const form = new FormData();
    for (const [k, v] of Object.entries(params)) form.append(k, v);
    form.append("timestamp", String(timestamp));
    form.append("api_key", apiKey);
    form.append("signature", signParams({ ...params, timestamp }, apiSecret));
    form.append("file", new Blob([PNG_1X1], { type: "image/png" }), "livecheck.png");
    const up = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, { method: "POST", body: form });
    const upJson = await up.json().catch(() => ({}));
    if (!up.ok) return fail(`upload refused (${up.status}): ${upJson?.error?.message ?? "no message"}`);

    // 2. the delivery URL we would store for a real user answers
    const url = `https://res.cloudinary.com/${cloudName}/image/upload/c_fill,g_face,w_256,h_256,f_auto,q_auto/v${upJson.version}/${AVATAR_FOLDER}/${PUBLIC_ID}`;
    const get = await fetch(url);
    const getOk = get.status === 200;

    // 3. clean up (signed destroy)
    const toSign = { invalidate: "true", public_id: `${AVATAR_FOLDER}/${PUBLIC_ID}`, timestamp: Math.floor(Date.now() / 1000) };
    const del = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`, {
        method: "POST",
        body: new URLSearchParams({ ...toSign, api_key: apiKey, signature: signParams(toSign, apiSecret) }),
    });
    const delJson = await del.json().catch(() => ({}));
    const delOk = del.ok && delJson.result === "ok";

    if (!getOk) return fail(`uploaded, but the delivery URL answered ${get.status}`);
    if (!delOk) return fail(`uploaded and delivered, but cleanup answered ${del.status} ${delJson?.error?.message ?? delJson.result ?? ""}`);
    console.log("PASS  signed upload, delivery URL (200) and cleanup all worked");
}

main().catch((e) => fail(`network error: ${e.message}`));
