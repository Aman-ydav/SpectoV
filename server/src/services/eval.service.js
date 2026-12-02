import { EvalRun } from "../models/evalRun.model.js";
import { ApiError } from "../utils/apiError.js";
import { runEval } from "../eval/runner.js";

const running = new Set(); // workspace ids with a check in progress: one at a time, it's a lot of work

const toDto = (doc, { detail }) => ({
    id: doc._id.toString(),
    ranAt: doc.ranAt,
    ranByName: doc.ranByName,
    durationMs: doc.durationMs,
    total: doc.total,
    passed: doc.passed,
    rate: doc.total ? doc.passed / doc.total : 0,
    planner: doc.planner,
    byGroup: doc.byGroup,
    // The per-case detail (what was asked, expected, found) is for admins only
    ...(detail ? { cases: doc.cases } : {}),
});

export async function runCheck(req) {
    const key = req.workspace._id.toString();
    if (running.has(key)) throw Object.assign(new ApiError(409, "The check is already running."), { code: "EVAL_RUNNING" });
    running.add(key);
    try {
        const result = await runEval();
        const doc = await EvalRun.create({ workspaceId: req.workspace._id, ranBy: req.user._id, ranByName: req.user.name, ...result });
        return { run: toDto(doc.toObject(), { detail: true }) };
    } finally {
        running.delete(key);
    }
}

export async function latestCheck(req) {
    const doc = await EvalRun.findOne({ workspaceId: req.workspace._id }).sort({ ranAt: -1 }).lean();
    return { run: doc ? toDto(doc, { detail: req.permissions.includes("audit:read") }) : null, running: running.has(req.workspace._id.toString()) };
}
