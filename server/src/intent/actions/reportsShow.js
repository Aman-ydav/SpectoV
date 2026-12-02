import { z } from "zod";
import { objectIdSchema } from "../../validators/common.js";
import { observedPath, trimSlash } from "./shared.js";

const schema = z.object({ reportId: objectIdSchema.optional() });

export default {
    name: "reports.show",
    description: "Go to the Reports page (and highlight a report). Use after reports.create to show the new report.",
    kind: "ui",
    risk: "read",
    gateway: false,
    manualClicks: 1,
    permission: "reports:read",
    deny: "view reports",
    inputSchema: schema,
    argsSchema: schema,
    observedSchema: z.object({ pathname: observedPath }),
    title: () => "Open Reports",
    audit: () => "Open reports",
    async verify(_ctx, _args, observed) {
        const ok = trimSlash(observed.pathname) === "/app/reports";
        return { ok, expected: "On Reports", found: ok ? "On Reports" : `On ${trimSlash(observed.pathname)}` };
    },
};
