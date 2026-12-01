import mongoose from "mongoose";
import { REPORT_TYPES } from "../constants.js";

// M1 stores the generated CSV in the document (select:false keeps list queries light).
// M4 moves exported files to Cloudinary; the download endpoint stays the same.
const reportSchema = new mongoose.Schema(
    {
        workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: "Workspace", required: true },
        title: { type: String, required: true, maxlength: 120 },
        type: { type: String, enum: REPORT_TYPES, required: true },
        from: { type: String, required: true }, // YYYY-MM-DD in the workspace timezone
        to: { type: String, required: true },
        rowCount: { type: Number, default: 0 },
        csv: { type: String, select: false },
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        createdByName: { type: String, default: "System" },
    },
    { timestamps: true }
);

reportSchema.index({ workspaceId: 1, createdAt: -1 });

export const Report = mongoose.model("Report", reportSchema);
