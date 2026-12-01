import { useId } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/**
 * Label + input + error line, wired for accessibility (aria-invalid, aria-describedby).
 * The error lane is rendered only when there is an error, with role="alert" semantics via the
 * form's own aria-live region, so screen readers hear changes without double-announcing.
 */
export function FormField({ label, error, hint, children, className, inputRef, ...inputProps }) {
    const id = useId();
    const errId = `${id}-err`;
    const hintId = `${id}-hint`;
    return (
        <div className={cn("grid gap-1.5", className)}>
            <Label htmlFor={id}>{label}</Label>
            {children ? (
                children({ id, "aria-invalid": !!error, "aria-describedby": error ? errId : hint ? hintId : undefined })
            ) : (
                <Input
                    id={id}
                    ref={inputRef}
                    aria-invalid={!!error}
                    aria-describedby={error ? errId : hint ? hintId : undefined}
                    {...inputProps}
                />
            )}
            {error ? (
                <p id={errId} className="text-sm text-danger-ink">
                    {error}
                </p>
            ) : hint ? (
                <p id={hintId} className="text-sm text-muted-foreground">
                    {hint}
                </p>
            ) : null}
        </div>
    );
}
