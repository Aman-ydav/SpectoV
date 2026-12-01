import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

// Shows "21-40 of 213" with prev/next. `data` is the server's page<T> shape.
export function Pagination({ data, onPage, isFetching }) {
    if (!data || data.total === 0) return null;
    const start = (data.page - 1) * data.limit + 1;
    const end = Math.min(data.page * data.limit, data.total);
    return (
        <nav aria-label="Pagination" className="flex items-center justify-between gap-3 pt-2">
            <p className="text-sm text-muted-foreground" aria-live="polite">
                {start}-{end} of {data.total}
            </p>
            <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" disabled={data.page <= 1 || isFetching} onClick={() => onPage(data.page - 1)}>
                    <ChevronLeft /> Previous
                </Button>
                <span className="text-sm text-muted-foreground tabular-nums">
                    {data.page} / {data.pages}
                </span>
                <Button variant="outline" size="sm" disabled={data.page >= data.pages || isFetching} onClick={() => onPage(data.page + 1)}>
                    Next <ChevronRight />
                </Button>
            </div>
        </nav>
    );
}
