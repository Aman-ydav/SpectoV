import { useMemo } from "react";
import { useUrlParams } from "@/lib/useUrlParams.js";

/**
 * Payments filters live in the URL (?status=failed&q=priya&from=...&page=2&open=<id>), so a filtered
 * view can be shared, bookmarked, and survives refresh and the back button.
 */
export function usePaymentFilters() {
    const { params, update } = useUrlParams();

    const filters = useMemo(() => {
        const get = (k, d = "") => params.get(k) ?? d;
        return {
            status: get("status"),
            q: get("q"),
            from: get("from"),
            to: get("to"),
            min: get("min"), // rupees in the URL/UI, converted to paise for the API
            max: get("max"),
            sort: get("sort", "createdAt"),
            order: get("order", "desc"),
            page: Math.max(1, parseInt(get("page", "1"), 10) || 1),
            open: get("open"),
        };
    }, [params]);

    const errors = useMemo(() => {
        const e = {};
        if (filters.from && filters.to && filters.from > filters.to) e.range = "End date must be on or after the start date";
        const min = filters.min === "" ? null : Number(filters.min);
        const max = filters.max === "" ? null : Number(filters.max);
        if ((min !== null && (Number.isNaN(min) || min < 0)) || (max !== null && (Number.isNaN(max) || max < 0))) e.amount = "Amounts must be positive numbers";
        else if (min !== null && max !== null && min > max) e.amount = "Minimum can't be above the maximum";
        return e;
    }, [filters]);

    /** Query params for GET /payments (only valid, non-empty values). */
    const apiParams = useMemo(() => {
        const p = { sort: filters.sort, order: filters.order, page: filters.page, limit: 20 };
        if (filters.status) p.status = filters.status;
        if (filters.q) p.q = filters.q;
        if (filters.from && !errors.range) p.from = filters.from;
        if (filters.to && !errors.range) p.to = filters.to;
        if (filters.min !== "" && !errors.amount) p.minAmountPaise = Math.round(Number(filters.min) * 100);
        if (filters.max !== "" && !errors.amount) p.maxAmountPaise = Math.round(Number(filters.max) * 100);
        return p;
    }, [filters, errors]);

    const activeCount = ["status", "q", "from", "to", "min", "max"].filter((k) => filters[k]).length;

    return { filters, update, errors, apiParams, activeCount, clear: () => update({ status: "", q: "", from: "", to: "", min: "", max: "" }) };
}
