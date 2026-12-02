import { AuditEvent } from "../models/auditEvent.model.js";
import { verifyChain } from "../intent/audit.js";
import { auditEventDto } from "../intent/dto.js";
import { toCsv } from "../utils/csv.js";
import { formatInTz } from "../utils/dates.js";

export async function listAudit(workspace, { page, limit, runId }) {
    const filter = { workspaceId: workspace._id };
    if (runId) filter.runId = runId;
    const [items, total] = await Promise.all([
        AuditEvent.find(filter).sort({ seq: -1 }).skip((page - 1) * limit).limit(limit).lean(),
        AuditEvent.countDocuments(filter),
    ]);
    return { items: items.map(auditEventDto), page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) };
}

export const verifyAudit = (workspace) => verifyChain(workspace._id);

// The newest 5,000 events as a spreadsheet (formula-safe via toCsv), oldest first
export async function auditCsv(workspace) {
    const events = (await AuditEvent.find({ workspaceId: workspace._id }).sort({ seq: -1 }).limit(5000).lean()).reverse();
    return toCsv([
        ["Seq", "Time", "Run", "Step", "Type", "Action", "Actor", "Status", "Summary", "Hash"],
        ...events.map((e) => [e.seq, formatInTz(e.ts, workspace.timezone), e.runId ?? "", e.stepIndex ?? "", e.type, e.action ?? "", e.actorName, e.status, e.summary, e.hash]),
    ]);
}
