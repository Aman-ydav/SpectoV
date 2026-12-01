import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
        // Lower-cased by the validator; the unique index is the final guard against duplicates
        email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
        passwordHash: { type: String, select: false }, // absent for Google-only accounts
        hasPassword: { type: Boolean, default: false }, // safe to expose: tells providers without selecting the hash
        googleId: { type: String, unique: true, sparse: true },
        avatarUrl: { type: String, default: null },
        emailVerified: { type: Boolean, default: false },
        consent: {
            termsVersion: String,
            privacyVersion: String,
            acceptedAt: Date,
            method: { type: String, enum: ["checkbox", "google_continue"] },
        },
        // Brute-force protection: persistent, so it survives restarts and scales across instances
        failedLogins: { type: Number, default: 0 },
        lockUntil: { type: Date, default: null },
        lastLoginAt: Date,
        defaultWorkspaceId: { type: mongoose.Schema.Types.ObjectId, ref: "Workspace" },
    },
    { timestamps: true }
);

// What the client is allowed to see
userSchema.methods.toPublic = function toPublic() {
    const providers = [];
    if (this.hasPassword) providers.push("password");
    if (this.googleId) providers.push("google");
    return {
        id: this._id.toString(),
        name: this.name,
        email: this.email,
        avatarUrl: this.avatarUrl ?? null,
        providers,
        createdAt: this.createdAt,
    };
};

export const User = mongoose.model("User", userSchema);
