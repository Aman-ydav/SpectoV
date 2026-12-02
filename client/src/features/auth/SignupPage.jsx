import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { FormField } from "@/components/FormField.jsx";
import { useSignupMutation } from "@/store/api.js";
import { validateEmail, validateName, validatePassword } from "@/lib/validators.js";
import { AuthLayout } from "./AuthLayout.jsx";
import { GoogleButton, googleEnabled } from "./GoogleButton.jsx";
import { PasswordInput } from "./PasswordInput.jsx";
import { PasswordStrength } from "./PasswordStrength.jsx";

const FIELDS = ["name", "email", "password", "acceptTerms"];

export default function SignupPage() {
    const navigate = useNavigate();
    const goToApp = () => navigate("/app", { replace: true });

    const [signup, { isLoading }] = useSignupMutation();
    const [values, setValues] = useState({ name: "", email: "", password: "", acceptTerms: false });
    const [touched, setTouched] = useState({});
    const [serverErrors, setServerErrors] = useState({});
    const [formError, setFormError] = useState("");
    const refs = { name: useRef(null), email: useRef(null), password: useRef(null), acceptTerms: useRef(null) };

    const clientErrors = {
        name: validateName(values.name),
        email: validateEmail(values.email),
        password: validatePassword(values.password),
        acceptTerms: values.acceptTerms ? "" : "Please accept the Terms and Privacy Policy to continue",
    };
    const shown = (field) => serverErrors[field] || (touched[field] ? clientErrors[field] : "");

    const change = (field) => (e) => {
        setValues((v) => ({ ...v, [field]: e.target.value }));
        setServerErrors((s) => ({ ...s, [field]: "" }));
        setFormError("");
    };
    // Leaving an EMPTY field isn't an error yet; "required" shows after a submit attempt,
    // format errors show once something was typed.
    const blur = (field) => () => {
        if (values[field] !== "" && values[field] !== false) setTouched((t) => ({ ...t, [field]: true }));
    };

    async function onSubmit(e) {
        e.preventDefault();
        setTouched({ name: true, email: true, password: true, acceptTerms: true });
        const firstBad = FIELDS.find((f) => clientErrors[f]);
        if (firstBad) {
            refs[firstBad].current?.focus();
            return;
        }
        setFormError("");
        try {
            await signup({
                name: values.name.trim(),
                email: values.email.trim(),
                password: values.password,
                acceptTerms: true,
            }).unwrap();
            goToApp();
        } catch (err) {
            if (err?.status === 409) {
                setServerErrors({
                    email: (
                        <>
                            That email is already registered.{" "}
                            <Link to="/login" state={{ email: values.email.trim() }} className="font-medium underline underline-offset-4">
                                Sign in instead
                            </Link>
                        </>
                    ),
                });
                refs.email.current?.focus();
            } else if (err?.status === 422 && err.errors?.length) {
                const next = {};
                for (const item of err.errors) if (FIELDS.includes(item.field) && !next[item.field]) next[item.field] = item.message;
                setServerErrors(next);
                if (!Object.keys(next).length) setFormError(err.message);
                else refs[FIELDS.find((f) => next[f])].current?.focus();
            } else {
                setFormError(err?.message || "Something went wrong. Please try again.");
            }
        }
    }

    return (
        <AuthLayout
            panel="signup"
            title="Create your account"
            subtitle="Your workspace comes ready with sample payments to explore."
            footer={
                <>
                    Already have an account?{" "}
                    <Link to="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
                        Sign in
                    </Link>
                </>
            }
        >
            {googleEnabled ? (
                <>
                    <GoogleButton text="signup_with" onSuccess={goToApp} onError={setFormError} />
                    <div className="flex items-center gap-3 text-xs text-muted-foreground" aria-hidden="true">
                        <span className="h-px flex-1 bg-border" />
                        or sign up with email
                        <span className="h-px flex-1 bg-border" />
                    </div>
                </>
            ) : null}

            <form onSubmit={onSubmit} noValidate className="grid gap-4">
                <FormField
                    label="Full name"
                    name="name"
                    autoComplete="name"
                    autoFocus
                    inputRef={refs.name}
                    value={values.name}
                    onChange={change("name")}
                    onBlur={blur("name")}
                    error={shown("name")}
                    placeholder="Maya Rao"
                />
                <FormField
                    label="Work email"
                    type="email"
                    name="email"
                    autoComplete="email"
                    inputMode="email"
                    inputRef={refs.email}
                    value={values.email}
                    onChange={change("email")}
                    onBlur={blur("email")}
                    error={shown("email")}
                    placeholder="you@company.com"
                />
                <div className="grid gap-2">
                    <FormField label="Password" error={shown("password")}>
                        {(a11y) => (
                            <PasswordInput
                                {...a11y}
                                ref={refs.password}
                                name="password"
                                autoComplete="new-password"
                                value={values.password}
                                onChange={change("password")}
                                onBlur={blur("password")}
                            />
                        )}
                    </FormField>
                    <PasswordStrength value={values.password} />
                </div>

                <div className="grid gap-1.5">
                    <div className="flex items-start gap-2.5">
                        <Checkbox
                            id="acceptTerms"
                            ref={refs.acceptTerms}
                            checked={values.acceptTerms}
                            aria-invalid={!!shown("acceptTerms")}
                            aria-describedby={shown("acceptTerms") ? "acceptTerms-err" : undefined}
                            onCheckedChange={(checked) => {
                                setValues((v) => ({ ...v, acceptTerms: checked === true }));
                                setTouched((t) => ({ ...t, acceptTerms: true }));
                                setServerErrors((s) => ({ ...s, acceptTerms: "" }));
                            }}
                            className="mt-0.5"
                        />
                        {/* One <span>: Label is a flex container, so loose inline children would split into columns */}
                        <Label htmlFor="acceptTerms" className="block text-sm font-normal leading-snug text-muted-foreground">
                            <span>
                                I agree to the{" "}
                                <Link to="/terms" target="_blank" className="font-medium text-foreground underline underline-offset-4">
                                    Terms of Use
                                </Link>{" "}
                                and{" "}
                                <Link to="/privacy" target="_blank" className="font-medium text-foreground underline underline-offset-4">
                                    Privacy Policy
                                </Link>
                                .
                            </span>
                        </Label>
                    </div>
                    {shown("acceptTerms") ? (
                        <p id="acceptTerms-err" className="text-sm text-danger-ink">
                            {shown("acceptTerms")}
                        </p>
                    ) : null}
                </div>

                <p aria-live="assertive" className="min-h-5 text-sm text-danger-ink">
                    {formError}
                </p>

                <Button type="submit" size="lg" disabled={isLoading}>
                    {isLoading ? <Loader2 className="animate-spin" /> : null}
                    {isLoading ? "Creating your workspace…" : "Create account"}
                </Button>
            </form>
        </AuthLayout>
    );
}
