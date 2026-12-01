import { passwordStrength } from "@/lib/validators.js";
import { cn } from "@/lib/utils";

const TONES = ["bg-border", "bg-destructive", "bg-warning", "bg-success", "bg-success"];

// Four segments + a word. Guidance only: the real rules are enforced by validatePassword + the server.
export function PasswordStrength({ value }) {
    const { score, label } = passwordStrength(value);
    return (
        <div className="grid gap-1.5" aria-live="polite">
            <div
                role="meter"
                aria-label="Password strength"
                aria-valuemin={0}
                aria-valuemax={4}
                aria-valuenow={score}
                aria-valuetext={label || "Not entered"}
                className="flex gap-1.5"
            >
                {[1, 2, 3, 4].map((i) => (
                    <span
                        key={i}
                        className={cn("h-1.5 flex-1 rounded-full transition-colors duration-300", i <= score ? TONES[score] : "bg-border")}
                    />
                ))}
            </div>
            <p className="min-h-5 text-xs text-muted-foreground">{value ? label : "At least 10 characters, with a letter and a number."}</p>
        </div>
    );
}
