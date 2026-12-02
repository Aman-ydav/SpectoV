import mongoose from "mongoose";

// Append-only, hash-chained log (one chain per workspace). `argsMasked` holds ids, references and
// amounts only, never names or emails. See intent/audit.js for how `hash` is computed and verified.
const auditEventSchema = new mongoose.Schema(
    {
        workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: "Workspace", required: true },
        seq: { type: Number, required: true },
        runId: { type: mongoose.Schema.Types.ObjectId, default: null },
        stepIndex: { type: Number, default: null },
        type: { type: String, required: true },
        action: { type: String, default: null },
        actorId: { type: mongoose.Schema.Types.ObjectId, default: null },
        actorName: { type: String, default: "System" },
        status: { type: String, default: "" },
        summary: { type: String, default: "" },
        argsMasked: { type: mongoose.Schema.Types.Mixed, default: {} },
        requestId: { type: String, default: null },
        ts: { type: Date, required: true },
        prevHash: { type: String, required: true },
        hash: { type: String, required: true },
    },
    { minimize: false }
);

// The unique pair is what stops two writers from forking the chain: the loser retries with the next seq
auditEventSchema.index({ workspaceId: 1, seq: 1 }, { unique: true });
auditEventSchema.index({ workspaceId: 1, runId: 1, seq: 1 });

export const AuditEvent = mongoose.model("AuditEvent", auditEventSchema);
