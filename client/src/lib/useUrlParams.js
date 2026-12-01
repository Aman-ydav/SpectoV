import { useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

/**
 * URL query state for list pages (filters, page, which sheet is open).
 *
 * `update(patch)` merges into the LIVE URL (window.location.search), not a render-time snapshot.
 * React Router's functional setSearchParams works from the last render's params, so two quick
 * updates (e.g. close a sheet, then change a filter) could overwrite each other. Reading the live
 * URL makes updates order-safe.
 *
 *  - empty values ("", null, undefined, false) remove the key
 *  - changing a filter resets to page 1, unless the patch itself sets `page` or `open`
 *  - `replace: false` pushes a history entry (used for opening a sheet, so Back closes it)
 */
export function useUrlParams() {
    const [params] = useSearchParams();
    const navigate = useNavigate();

    const update = useCallback(
        (patch, { replace = true } = {}) => {
            const next = new URLSearchParams(window.location.search);
            for (const [key, value] of Object.entries(patch)) {
                if (value === "" || value === null || value === undefined || value === false) next.delete(key);
                else next.set(key, String(value));
            }
            if (!("page" in patch) && !("open" in patch)) next.delete("page");
            const search = next.toString();
            navigate({ search: search ? `?${search}` : "" }, { replace });
        },
        [navigate]
    );

    return { params, update };
}
