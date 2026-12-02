// Browser-side helpers for the profile photo. The picture goes straight to Cloudinary with a signed ticket from our
// server (no image passes through our API); we then tell the server which version was stored.

export const AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024; // 2 MB, same limit the server announces

/** A plain-English problem with the chosen file, or null when it is fine. */
export function checkAvatarFile(file) {
    if (!file) return "Choose a photo first.";
    if (!AVATAR_TYPES.includes(file.type)) return "Use a JPG, PNG or WebP picture.";
    if (file.size > AVATAR_MAX_BYTES) return "That picture is over 2 MB. Pick a smaller one.";
    if (file.size === 0) return "That file is empty.";
    return null;
}

const friendlyCloudinaryError = (message = "") => {
    const m = message.toLowerCase();
    if (m.includes("format") || m.includes("allowed")) return "That kind of file isn't allowed. Use a JPG, PNG or WebP picture.";
    if (m.includes("file size") || m.includes("too large")) return "That picture is too large. Pick one under 2 MB.";
    if (m.includes("stale") || m.includes("timestamp")) return "That took too long. Please try again.";
    return "The upload didn't go through. Please try again.";
};

/**
 * POSTs the file to Cloudinary with the signed ticket (XMLHttpRequest, because fetch can't report upload progress).
 * Resolves with the stored version number; rejects with an Error whose message is safe to show.
 */
export function uploadToCloudinary(ticket, file, onProgress) {
    return new Promise((resolve, reject) => {
        const form = new FormData();
        for (const [key, value] of Object.entries(ticket.params)) form.append(key, value);
        form.append("timestamp", String(ticket.timestamp));
        form.append("api_key", ticket.apiKey);
        form.append("signature", ticket.signature);
        form.append("file", file);

        const xhr = new XMLHttpRequest();
        xhr.open("POST", `https://api.cloudinary.com/v1_1/${ticket.cloudName}/image/upload`);
        xhr.upload.onprogress = (e) => {
            if (e.lengthComputable) onProgress?.(Math.round((e.loaded / e.total) * 100));
        };
        xhr.onerror = () => reject(new Error("Couldn't reach the photo service. Check your connection and try again."));
        xhr.ontimeout = xhr.onerror;
        xhr.timeout = 60_000;
        xhr.onload = () => {
            let json = {};
            try {
                json = JSON.parse(xhr.responseText);
            } catch {
                /* handled below */
            }
            if (xhr.status >= 200 && xhr.status < 300 && Number.isInteger(json.version)) resolve(json.version);
            else reject(new Error(friendlyCloudinaryError(json?.error?.message)));
        };
        xhr.send(form);
    });
}
