import { findTarget, livePath, nextFrame, patchSearch, sleep, waitFor } from "./dom.js";

/**
 * Performs ONE "on screen" step of a run on the real app and returns what the screen now shows (`observed`).
 * The server compares `observed` with what it expects (docs/12-M2-CONTRACT.md §8); the client never decides success.
 *
 *   ctx.navigate : react-router's navigate
 *   ctx.beacon   : (targetName) => Promise<boolean>, shows the saffron ring on that element (false if it isn't on screen)
 *
 * Throws an Error with a plain-language message when the screen doesn't get there; the runner reports that as { ok:false }.
 */

const PAGE_PATH = { overview: "/app", payments: "/app/payments", customers: "/app/customers", reports: "/app/reports", approvals: "/app/approvals", settings: "/app/settings" };

const listEl = () => document.querySelector('[data-intent-list="payments"]');
const SETTLED = ["ready", "empty", "error", "invalid"];

/** Is the payments table showing exactly these filters? (min/max compare as numbers, in rupees as the page keeps them.) */
function sameFilters(shown, want) {
    return shown.status === want.status && shown.q === want.q && shown.from === want.from && shown.to === want.to && shown.min === want.min && shown.max === want.max;
}

async function goToPage(page, ctx) {
    const path = PAGE_PATH[page];
    if (livePath() === path) return;
    await ctx.beacon(`nav-${page}`);
    ctx.navigate(path);
    await waitFor(() => livePath() === path, { message: `Couldn't open ${page}.` });
}

async function filterPayments(step, ctx) {
    const a = step.args;
    const want = {
        status: a.status || "",
        q: a.q || "",
        from: a.from || "",
        to: a.to || "",
        min: a.minAmountPaise != null ? a.minAmountPaise / 100 : null,
        max: a.maxAmountPaise != null ? a.maxAmountPaise / 100 : null,
    };

    // 1. Be on the Payments page (the table must be mounted before we touch its filters).
    if (livePath() !== PAGE_PATH.payments) {
        await ctx.beacon("nav-payments");
        ctx.navigate(PAGE_PATH.payments);
        await waitFor(() => livePath() === PAGE_PATH.payments && listEl(), { message: "The Payments page didn't open." });
    }

    // 2. Point at the controls being used, then set the filters in the URL (the page's single source of truth).
    if (want.status) await ctx.beacon(`payments-filter-${want.status}`);
    if (want.q) await ctx.beacon("payments-search");
    patchSearch(ctx.navigate, {
        status: want.status,
        q: want.q,
        from: want.from,
        to: want.to,
        min: want.min,
        max: want.max,
        page: "",
        open: "",
    }, { replace: true });

    // 3. Wait until the table has loaded THESE filters, then read the real count off the screen.
    const el = await waitFor(
        () => {
            const node = listEl();
            if (!node || !SETTLED.includes(node.dataset.intentState)) return null;
            let shown;
            try {
                shown = JSON.parse(node.dataset.intentFilters);
            } catch {
                return null;
            }
            return sameFilters(shown, want) ? node : null;
        },
        { message: "The payments list took too long to load." }
    );
    if (el.dataset.intentState === "error") throw new Error("The payments list couldn't be loaded.");
    if (el.dataset.intentState === "invalid") throw new Error("Those filters can't be combined.");

    const params = {};
    if (want.status) params.status = want.status;
    if (want.q) params.q = want.q;
    if (want.from) params.from = want.from;
    if (want.to) params.to = want.to;
    if (a.minAmountPaise != null) params.minAmountPaise = a.minAmountPaise;
    if (a.maxAmountPaise != null) params.maxAmountPaise = a.maxAmountPaise;
    return { pathname: livePath(), params, total: el.dataset.intentState === "empty" ? 0 : Number(el.dataset.intentTotal) };
}

async function openPayment(step, ctx) {
    const { paymentId, section } = step.args;

    if (livePath() !== PAGE_PATH.payments) {
        await ctx.beacon("nav-payments");
        ctx.navigate({ pathname: PAGE_PATH.payments, search: "" });
        await waitFor(() => livePath() === PAGE_PATH.payments && listEl(), { message: "The Payments page didn't open." });
    }

    await ctx.beacon(`payments-row-${paymentId}`); // only when that row happens to be in the table
    patchSearch(ctx.navigate, { open: paymentId }, { replace: false }); // push, so Back closes the sheet (same as a click)

    // The sheet body only renders once the payment has loaded.
    const sheet = await waitFor(() => document.querySelector(`[data-intent-sheet="${paymentId}"]`), { message: "The payment didn't open." });

    if (section === "logs" || section === "notes") {
        const name = `payments-sheet-${section}`;
        await ctx.beacon(name);
        const tab = findTarget(name);
        if (tab) {
            // Radix tabs switch on mousedown / focus, not on click.
            tab.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, button: 0 }));
            tab.focus();
            await waitFor(() => tab.getAttribute("data-state") === "active", { message: "Couldn't switch the tab." });
        }
        await nextFrame();
    }
    return { openId: sheet.dataset.intentSheet, hasLogs: !!document.querySelector('[aria-label="Gateway timeline"]') };
}

async function searchCustomers(step, ctx) {
    const { q } = step.args;
    await goToPage("customers", ctx);
    await ctx.beacon("customers-search");
    patchSearch(ctx.navigate, { q, page: "", open: "" }, { replace: true });
    await waitFor(() => new URLSearchParams(window.location.search).get("q") === q, { message: "The customer search didn't apply." });
    await sleep(300); // let the (debounced) list refetch begin and render
    await nextFrame();
    return { pathname: livePath(), params: { q } };
}

async function showReports(step, ctx) {
    const { reportId } = step.args;
    await goToPage("reports", ctx);
    if (reportId) {
        patchSearch(ctx.navigate, { highlight: reportId }, { replace: true });
        await waitFor(() => findTarget(`reports-row-${reportId}`), { timeout: 3000, message: "" }).catch(() => null);
        await ctx.beacon(`reports-row-${reportId}`);
    }
    await nextFrame();
    return { pathname: livePath() };
}

export async function performUiStep(step, ctx) {
    switch (step.action) {
        case "nav.go": {
            await goToPage(step.args.page, ctx);
            await nextFrame();
            return { pathname: livePath() };
        }
        case "payments.filter":
            return filterPayments(step, ctx);
        case "payments.open":
            return openPayment(step, ctx);
        case "customers.search":
            return searchCustomers(step, ctx);
        case "reports.show":
            return showReports(step, ctx);
        default:
            throw new Error("This kind of step can't be done on screen yet.");
    }
}
