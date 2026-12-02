import mongoose from "mongoose";

// One run of the eval check (docs/04 §6). Kept per workspace; the newest is what the scorecard shows.
const evalRunSchema = new mongoose.Schema(
    {
        workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: "Workspace", required: true },
        ranBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        ranByName: { type: String, default: null, maxlength: 60 },
        ranAt: { type: Date, default: Date.now },
        durationMs: { type: Number, required: true },
        total: { type: Number, required: true },
        passed: { type: Number, required: true },
        planner: { type: String, default: "local" },
        byGroup: { type: [{ _id: false, group: String, label: String, total: Number, passed: Number }], default: [] },
        cases: { type: [mongoose.Schema.Types.Mixed], default: [] },
    },
    { timestamps: false }
);

evalRunSchema.index({ workspaceId: 1, ranAt: -1 });

export const EvalRun = mongoose.model("EvalRun", evalRunSchema);
