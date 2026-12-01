import mongoose from "mongoose";
import { ROLES } from "../constants.js";

const membershipSchema = new mongoose.Schema(
    {
        workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: "Workspace", required: true },
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        role: { type: String, enum: ROLES, required: true },
        // Demo workspaces let the owner "view as" another role to show the same sentence
        // behaving differently per role. Never grants more than the real role is shown as.
        viewAsRole: { type: String, enum: ROLES, default: null },
    },
    { timestamps: true }
);

membershipSchema.index({ workspaceId: 1, userId: 1 }, { unique: true });
membershipSchema.index({ userId: 1 });

export const Membership = mongoose.model("Membership", membershipSchema);
