import mongoose from "mongoose";

// Demo customers are fictional. Every document carries workspaceId; every query filters by it.
const customerSchema = new mongoose.Schema(
    {
        workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: "Workspace", required: true },
        name: { type: String, required: true, trim: true, maxlength: 80 },
        email: { type: String, required: true, lowercase: true, trim: true },
    },
    { timestamps: true }
);

customerSchema.index({ workspaceId: 1, name: 1 });

export const Customer = mongoose.model("Customer", customerSchema);
