import mongoose from "mongoose";

const workspaceSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true, maxlength: 80 },
        ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        timezone: { type: String, default: "Asia/Kolkata" },
        isDemo: { type: Boolean, default: true },
        seedVersion: { type: Number, default: 1 },
        // Demo/test switch: makes the simulated payment gateway fail so recovery can be shown
        chaos: {
            enabled: { type: Boolean, default: false },
        },
    },
    { timestamps: true }
);

workspaceSchema.methods.toPublic = function toPublic() {
    return {
        id: this._id.toString(),
        name: this.name,
        timezone: this.timezone,
        isDemo: this.isDemo,
        chaos: { enabled: !!this.chaos?.enabled },
    };
};

export const Workspace = mongoose.model("Workspace", workspaceSchema);
