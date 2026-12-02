import { z } from "zod";
import { observedPath, trimSlash } from "./shared.js";

const PAGES = ["overview", "payments", "customers", "reports", "approvals", "settings"];
const LABEL = { overview: "Overview", payments: "Payments", customers: "Customers", reports: "Reports", approvals: "Approvals", settings: "Settings" };
const pathFor = (page) => (page === "overview" ? "/app" : `/app/${page}`);

const schema = z.object({ page: z.enum(PAGES) });

export default {
    name: "nav.go",
    description: "Open a page of the app: overview, payments, customers, reports, approvals or settings.",
    kind: "ui",
    risk: "read",
    gateway: false,
    manualClicks: 1,
    permission: (args) => (args.page === "approvals" ? "approvals:read" : null),
    deny: "open that page",
    inputSchema: schema,
    argsSchema: schema,
    observedSchema: z.object({ pathname: observedPath }),
    title: (a) => `Open ${LABEL[a.page] ?? "the page"}`,
    audit: (a) => `Open ${a.page}`,
    async verify(_ctx, args, observed) {
        const want = pathFor(args.page);
        const got = trimSlash(observed.pathname);
        return { ok: got === want, expected: `On ${LABEL[args.page]}`, found: got === want ? `On ${LABEL[args.page]}` : `On ${got}` };
    },
};
