import mongoose from "mongoose";

const STEP_STATUSES = [
    "pending",
    "running",
    "awaiting_ui",
    "verifying",
    "succeeded",
    "failed",
    "skipped",
    "denied",
    "blocked",
    "needs_clarification",
    "approval_requested",
    "rolled_back",
];

export const RUN_STATUSES = ["planned", "needs_clarification", "running", "succeeded", "partial", "rolled_back", "failed", "cancelled"];

// One planned/executed step. Mixed fields hold small, display-safe JSON (see docs/12-M2-CONTRACT.md §5).
// `input` is what the planner asked for (with selectors), `args` is the resolved form; result keys
// starting with "_" are internal (undo data) and never leave the server.
const stepSchema = new mongoose.Schema(
    {
        index: { type: Number, required: true },
        action: { type: String, required: true },
        title: { type: String, default: "" },
        kind: { type: String, enum: ["ui", "server"], required: true },
        risk: { type: String, enum: ["read", "write", "destructive"], required: true },
        input: { type: mongoose.Schema.Types.Mixed, default: {} },
        args: { type: mongoose.Schema.Types.Mixed, default: {} },
        selectorKey: { type: String, default: null },
        status: { type: String, enum: STEP_STATUSES, default: "pending" },
        decision: {
            state: { type: String, default: "allowed" },
            reason: { type: String, default: null },
            approvalReason: { type: String, default: null },
        },
        attempts: { type: Number, default: 0 },
        verification: { type: mongoose.Schema.Types.Mixed, default: null },
        result: { type: mongoose.Schema.Types.Mixed, default: null },
        error: { type: mongoose.Schema.Types.Mixed, default: null },
        skipReason: { type: String, default: null },
        clarification: { type: mongoose.Schema.Types.Mixed, default: null },
        startedAt: { type: Date, default: null },
    },
    { _id: false, minimize: false }
);

const intentRunSchema = new mongoose.Schema(
    {
        workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: "Workspace", required: true },
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        text: { type: String, required: true, maxlength: 600 }, // what the user typed: their own data
        summary: { type: String, default: "" },
        context: { type: mongoose.Schema.Types.Mixed, default: {} },
        steps: { type: [stepSchema], default: [] },
        status: { type: String, enum: RUN_STATUSES, default: "planned" },
        mode: { type: String, enum: ["all", "allowed", null], default: null },
        awaiting: { type: mongoose.Schema.Types.Mixed, default: null },
        privacy: { type: mongoose.Schema.Types.Mixed, default: { sentToAi: false, aiSaw: null, tokens: [] } },
        provider: { type: String, default: "local" },
        latencyMs: { type: Number, default: 0 },
        clicks: { type: mongoose.Schema.Types.Mixed, default: { manual: 0, dwim: 1 } },
        counts: { type: mongoose.Schema.Types.Mixed, default: {} },
        outcome: { type: mongoose.Schema.Types.Mixed, default: null },
        error: { type: mongoose.Schema.Types.Mixed, default: null },
        completedAt: { type: Date, default: null },
    },
    { timestamps: true, minimize: false }
);

intentRunSchema.index({ workspaceId: 1, userId: 1, updatedAt: -1 });
intentRunSchema.index({ workspaceId: 1, createdAt: -1 });

export const IntentRun = mongoose.model("IntentRun", intentRunSchema);
