import nav from "./actions/nav.js";
import paymentsFilter from "./actions/paymentsFilter.js";
import paymentsOpen from "./actions/paymentsOpen.js";
import customersSearch from "./actions/customersSearch.js";
import reportsShow from "./actions/reportsShow.js";
import paymentsRefund from "./actions/paymentsRefund.js";
import paymentsRetry from "./actions/paymentsRetry.js";
import paymentsNote from "./actions/paymentsNote.js";
import paymentsNotify from "./actions/paymentsNotify.js";
import reportsCreate from "./actions/reportsCreate.js";
import approvalsRequest from "./actions/approvalsRequest.js";

/**
 * The CLOSED set of things Dwim can do. A planner (local rules or an LLM) may only NAME an action
 * from here; the server decides everything else (role, arguments, preconditions, approval).
 * Adding an action means adding one file in ./actions and one line below: the planner prompt and
 * the validator pick it up automatically.
 *
 * An action is { name, description, kind: "ui" | "server", risk, permission, gateway, manualClicks,
 *   inputSchema (what a planner may send), argsSchema (the resolved form), title(args), audit(args),
 *   precheck?, approval?, execute?, verify, compensate?, describe?, payment?, usesRange? }.
 */
const ACTIONS = [nav, paymentsFilter, paymentsOpen, customersSearch, reportsShow, paymentsRefund, paymentsRetry, paymentsNote, paymentsNotify, reportsCreate, approvalsRequest];

const byName = new Map(ACTIONS.map((a) => [a.name, a]));

export const getAction = (name) => byName.get(name);

// What a planner is allowed to use (internal actions such as approvals.request are not offered)
export const plannerActions = () => ACTIONS.filter((a) => !a.internal);

// The permission string an action needs for these args (some depend on the args), or null
export const permissionOf = (action, args) => (typeof action.permission === "function" ? action.permission(args) : action.permission ?? null);

export const isReversible = (action) => typeof action.compensate === "function";
