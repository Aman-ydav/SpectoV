import { z } from "zod";

// Either a new upload (the version number Cloudinary returned) or a removal. Nothing else is accepted:
// in particular, never a URL, the server builds that itself.
export const avatarSchema = z.union(
    [
        z.object({ version: z.number({ error: "Upload version is required" }).int().positive().max(9_999_999_999) }).strict(),
        z.object({ remove: z.literal(true) }).strict(),
    ],
    { error: "Send the upload version, or remove: true" }
);
