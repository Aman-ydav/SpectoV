import mongoose from "mongoose";
import { FAILURE_CODES, PAYMENT_METHODS, PAYMENT_STATUSES } from "../constants.js";

const logSchema = new mongoose.Schema(
    {
        ts: { type: Date, required: true },
        level: { type: String, enum: ["info", "warn", "error"], default: "info" },
        message: { type: String, required: true, maxlength: 300 },
    },
    { _id: false }
);

const noteSchema = new mongoose.Schema(
    {
        authorId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        authorName: { type: String, required: true, maxlength: 60 },
        text: { type: String, required: true, maxlength: 500 },
        createdAt: { type: Date, default: Date.now },
    },
    { _id: true }
);

const paymentSchema = new mongoose.Schema(
    {
        workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: "Workspace", required: true },
        customerId: { type: mongoose.Schema.Types.ObjectId, ref: "Customer", required: true },
        reference: { type: String, required: true }, // "PAY-48213"
        amountPaise: { type: Number, required: true, min: 1, validate: Number.isInteger }, // integer paise
        currency: { type: String, default: "INR" },
        status: { type: String, enum: PAYMENT_STATUSES, required: true },
        failureCode: { type: String, enum: [...Object.keys(FAILURE_CODES), null], default: null },
        method: { type: String, enum: PAYMENT_METHODS, required: true },
        cardLast4: { type: String, default: null },
        refundedPaise: { type: Number, default: 0, min: 0 },
        logs: { type: [logSchema], default: [] },
        notes: { type: [noteSchema], default: [] },
    },
    { timestamps: true }
);

paymentSchema.index({ workspaceId: 1, reference: 1 }, { unique: true });
paymentSchema.index({ workspaceId: 1, createdAt: -1 });
paymentSchema.index({ workspaceId: 1, status: 1, createdAt: -1 });
paymentSchema.index({ workspaceId: 1, customerId: 1, createdAt: -1 });

export const Payment = mongoose.model("Payment", paymentSchema);
