import mongoose from "mongoose";

// One row per issued refresh token. Rotation: using a token marks it replaced and issues a new
// one in the same "family". Presenting an already-replaced token means theft → the whole
// family is revoked.
const refreshTokenSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        familyId: { type: String, required: true, index: true },
        tokenHash: { type: String, required: true, unique: true },
        expiresAt: { type: Date, required: true },
        revokedAt: { type: Date, default: null },
        replacedAt: { type: Date, default: null },
        userAgent: { type: String, maxlength: 300 },
        ip: { type: String, maxlength: 64 },
    },
    { timestamps: true }
);

// MongoDB deletes expired tokens automatically
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RefreshToken = mongoose.model("RefreshToken", refreshTokenSchema);
