import crypto from "node:crypto";
import { AuditEvent } from "../models/auditEvent.model.js";

/**
 * Tamper-evident audit trail. Every event stores the hash of the one before it, and its own hash
 * covers all of its fields. Change or delete any stored event and the chain stops matching:
 * verifyChain() points at the first event that no longer fits.
 *
 * One chain per workspace. `seq` counts 1, 2, 3... and (workspaceId, seq) is unique, so two
 * requests writing at the same moment can't both take the same position: the loser retries.
 */
export const GENESIS_HASH = "0".repeat(64);

// JSON with sorted keys, so the same data always hashes the same way (Mongo may reorder keys)
export function canonicalJson(value) {
    if (value === undefined) return "null";
    if (value === null || typeof value !== "object") return JSON.stringify(value);
    if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
    const keys = Object.keys(value).filter((k) => value[k] !== undefined).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(value[k])}`).join(",")}}`;
}

const idStr = (v) => (v == null ? null : v.toString());

// The exact data a hash covers. `summary` and `actorName` are included so those can't be edited quietly either.
export function hashInput(e) {
    return {
        seq: e.seq,
        workspaceId: idStr(e.workspaceId),
        runId: idStr(e.runId),
        stepIndex: e.stepIndex ?? null,
        type: e.type,
        action: e.action ?? null,
        actorId: idStr(e.actorId),
        actorName: e.actorName ?? "",
        status: e.status ?? "",
        summary: e.summary ?? "",
        argsMasked: e.argsMasked ?? {},
        requestId: e.requestId ?? null,
        ts: new Date(e.ts).toISOString(),
        prevHash: e.prevHash,
    };
}

export const computeHash = (e) => crypto.createHash("sha256").update(canonicalJson(hashInput(e))).digest("hex");

/**
 * Appends one event to the workspace chain.
 *   ctx   { workspace | workspaceId, user?, requestId? }
 *   event { type, runId?, stepIndex?, action?, status?, summary?, argsMasked? }
 */
export async function appendAudit(ctx, event) {
    const workspaceId = ctx.workspace?._id ?? ctx.workspaceId;
    for (let attempt = 0; attempt < 60; attempt++) {
        const last = await AuditEvent.findOne({ workspaceId }).sort({ seq: -1 }).select("seq hash").lean();
        const draft = {
            workspaceId,
            seq: last ? last.seq + 1 : 1,
            runId: event.runId ?? null,
            stepIndex: event.stepIndex ?? null,
            type: event.type,
            action: event.action ?? null,
            actorId: ctx.user?._id ?? null,
            actorName: ctx.user?.name ?? "System",
            status: event.status ?? "",
            summary: (event.summary ?? "").slice(0, 200),
            argsMasked: event.argsMasked ?? {},
            requestId: ctx.requestId ?? null,
            ts: new Date(),
            prevHash: last ? last.hash : GENESIS_HASH,
        };
        draft.hash = computeHash(draft);
        try {
            await AuditEvent.create(draft);
            return draft;
        } catch (err) {
            if (err?.code === 11000) {
                await new Promise((r) => setTimeout(r, Math.random() * 8)); // someone took this seq: read the new head, try again
                continue;
            }
            throw err;
        }
    }
    throw new Error("Could not append to the audit chain (too much contention)");
}

/** Re-computes the whole chain. { ok, count, headHash, brokenAt: null | { seq, reason } } */
export async function verifyChain(workspaceId) {
    let expectedSeq = 1;
    let prev = GENESIS_HASH;
    let count = 0;
    const cursor = AuditEvent.find({ workspaceId }).sort({ seq: 1 }).lean().cursor();
    for await (const e of cursor) {
        count += 1;
        if (e.seq !== expectedSeq) return { ok: false, count, headHash: null, brokenAt: { seq: expectedSeq, reason: "An event is missing from the chain" } };
        if (e.prevHash !== prev) return { ok: false, count, headHash: null, brokenAt: { seq: e.seq, reason: "This event doesn't link to the one before it" } };
        if (computeHash(e) !== e.hash) return { ok: false, count, headHash: null, brokenAt: { seq: e.seq, reason: "This event's contents were changed after it was recorded" } };
        prev = e.hash;
        expectedSeq += 1;
    }
    return { ok: true, count, headHash: count ? prev : null, brokenAt: null };
}

// Name-free, id-based view of a step's arguments: what is safe to keep in the audit trail
const KEEP = ["paymentId", "reference", "amountPaise", "status", "from", "to", "minAmountPaise", "maxAmountPaise", "type", "reportId", "page", "section", "approvalId"];
export function maskArgs(args = {}) {
    const out = {};
    for (const k of KEEP) if (args[k] !== undefined && args[k] !== null) out[k] = args[k];
    if (args.resolved?.reference) out.reference = args.resolved.reference;
    if (typeof args.q === "string") out.qLength = args.q.length;
    if (typeof args.text === "string") out.textLength = args.text.length;
    return out;
}
