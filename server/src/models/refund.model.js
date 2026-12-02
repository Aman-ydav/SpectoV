import mongoose from "mongoose";

const refundSchema = new mongoose.Schema(
    {
        workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: "Workspace", required: true },
        paymentId: { type: mongoose.Schema.Types.ObjectId, ref: "Payment", required: true },
        amountPaise: { type: Number, required: true, min: 1, validate: Number.isInteger },
        status: { type: String, enum: ["pending", "succeeded", "failed", "voided"], default: "succeeded" },
        reason: { type: String, maxlength: 200 },
        requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        // A repeated request with the same key returns the first result: no double refunds
        idempotencyKey: { type: String, default: undefined },
        // What the payment looked like before this refund, so the intent engine can undo it exactly
        prevStatus: { type: String, default: null },
        prevRefundedPaise: { type: Number, default: null },
    },
    { timestamps: true }
);

refundSchema.index({ workspaceId: 1, paymentId: 1 });
refundSchema.index({ idempotencyKey: 1 }, { unique: true, sparse: true });

export const Refund = mongoose.model("Refund", refundSchema);
