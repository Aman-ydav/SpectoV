import { z } from "zod";
import { Customer } from "../../models/customer.model.js";
import { escapeRegex } from "../../utils/mask.js";
import { observedPath, trimSlash } from "./shared.js";

const schema = z.object({ q: z.string().trim().min(1).max(80) });

export default {
    name: "customers.search",
    description: "Go to the Customers page and search by name.",
    kind: "ui",
    risk: "read",
    gateway: false,
    manualClicks: 2,
    permission: "customers:read",
    deny: "view customers",
    inputSchema: schema,
    argsSchema: schema,
    observedSchema: z.object({ pathname: observedPath, params: z.record(z.string(), z.string().max(200)).default({}) }),
    title: (a) => `Find customer "${a.q}"`,
    audit: () => "Search customers",
    async verify(_ctx, args, observed) {
        const onPage = trimSlash(observed.pathname) === "/app/customers";
        const q = (observed.params.q ?? "").trim();
        const ok = onPage && q === args.q;
        return { ok, expected: `Customers matching "${args.q}"`, found: !onPage ? `On ${trimSlash(observed.pathname)}` : `Customers matching "${q}"` };
    },
    describe: async (ctx, args) => ({ matches: await Customer.countDocuments({ workspaceId: ctx.workspace._id, name: new RegExp(escapeRegex(args.q), "i") }) }),
};
