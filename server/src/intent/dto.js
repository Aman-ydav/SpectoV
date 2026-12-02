/**
 * Shapes sent to the client (docs/12-M2-CONTRACT.md §5). Internals never leave the server: the planner's
 * raw `input`, selector keys, lease timestamps and result keys starting with "_" (undo data).
 */
const publicResult = (result) => {
    if (!result || typeof result !== "object") return result ?? null;
    return Object.fromEntries(Object.entries(result).filter(([k]) => !k.startsWith("_")));
};

export const stepToDto = (s) => ({
    index: s.index,
    action: s.action,
    title: s.title,
    kind: s.kind,
    risk: s.risk,
    args: s.args ?? {},
    status: s.status,
    decision: { state: s.decision?.state ?? "allowed", reason: s.decision?.reason ?? null, approvalReason: s.decision?.approvalReason ?? null },
    attempts: s.attempts ?? 0,
    verification: s.verification ?? null,
    result: publicResult(s.result),
    error: s.error ?? null,
    skipReason: s.skipReason ?? null,
});

export function runToDto(run) {
    const open = run.steps.find((s) => s.status === "needs_clarification" && s.clarification);
    return {
        id: run._id.toString(),
        status: run.status,
        text: run.text,
        summary: run.summary,
        steps: run.steps.map(stepToDto),
        awaiting: run.awaiting ?? null,
        clarification: open ? { stepIndex: open.index, question: open.clarification.question, choices: open.clarification.choices } : null,
        privacy: run.privacy ?? { sentToAi: false, aiSaw: null, tokens: [] },
        provider: run.provider,
        latencyMs: run.latencyMs ?? 0,
        clicks: run.clicks ?? { manual: 0, dwim: 1 },
        counts: run.counts ?? {},
        outcome: run.outcome ?? null,
        error: run.error ?? null,
        createdAt: run.createdAt,
        updatedAt: run.updatedAt,
        completedAt: run.completedAt ?? null,
    };
}

export const runSummaryDto = (run) => ({
    id: run._id.toString(),
    status: run.status,
    text: run.text,
    summary: run.summary,
    clicks: run.clicks ?? { manual: 0, dwim: 1 },
    createdAt: run.createdAt,
    completedAt: run.completedAt ?? null,
});

export const auditEventDto = (e) => ({
    seq: e.seq,
    runId: e.runId ? e.runId.toString() : null,
    stepIndex: e.stepIndex ?? null,
    type: e.type,
    action: e.action ?? null,
    actorName: e.actorName,
    status: e.status,
    summary: e.summary,
    ts: e.ts,
    prevHash: e.prevHash,
    hash: e.hash,
});
