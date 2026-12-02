import mongoose from "mongoose";

// Maker-checker: a high-risk step (e.g. a refund over the limit) waits here for an admin.
// Created by the intent engine from M2; M1 seeds a few so the queue can be built and shown.
const approvalSchema = new mongoose.Schema(
    {
        workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: "Workspace", required: true },
        action: { type: String, required: true, maxlength: 60 }, // "refund"
        summary: { type: String, required: true, maxlength: 200 },
        amountPaise: { type: Number, default: null },
        paymentId: { type: mongoose.Schema.Types.ObjectId, ref: "Payment", default: null },
        runId: { type: mongoose.Schema.Types.ObjectId, default: null }, // set by the intent engine
        stepIndex: { type: Number, default: null }, // which step of that run is waiting
        status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },
        requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        requestedByName: { type: String, required: true, maxlength: 60 },
        decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        decidedByName: { type: String, default: null },
        decidedAt: { type: Date, default: null },
        reason: { type: String, default: null, maxlength: 200 },
        // What happened when an approved request was carried out (M3): null until then
        execution: {
            type: new mongoose.Schema(
                {
                    status: { type: String, enum: ["succeeded", "failed"], required: true },
                    message: { type: String, required: true, maxlength: 300 },
                    refundId: { type: String, default: undefined },
                    at: { type: Date, default: Date.now },
                },
                { _id: false }
            ),
            default: null,
        },
    },
    { timestamps: true }
);

approvalSchema.index({ workspaceId: 1, status: 1, createdAt: -1 });

export const Approval = mongoose.model("Approval", approvalSchema);
