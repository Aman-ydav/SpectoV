import { useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/FormField.jsx";
import { useLoginMutation } from "@/store/api.js";
import { validateEmail } from "@/lib/validators.js";
import { AuthLayout } from "./AuthLayout.jsx";
import { GoogleButton, googleEnabled } from "./GoogleButton.jsx";
import { PasswordInput } from "./PasswordInput.jsx";
import { safeRedirectTarget } from "./guards.jsx";

export default function LoginPage() {
    const navigate = useNavigate();
    const location = useLocation();
    const goAfterLogin = () => navigate(safeRedirectTarget(location.state?.from), { replace: true });

    const [login, { isLoading }] = useLoginMutation();
    const [values, setValues] = useState({ email: location.state?.email ?? "", password: "" });
    const [touched, setTouched] = useState({});
    const [serverErrors, setServerErrors] = useState({});
    const [formError, setFormError] = useState("");
    const emailRef = useRef(null);
    const passwordRef = useRef(null);

    // Login only checks "present + well-formed email": it must never reveal the password rules.
    const clientErrors = {
        email: validateEmail(values.email),
        password: values.password ? "" : "Password is required",
    };
    const shown = (field) => serverErrors[field] || (touched[field] ? clientErrors[field] : "");

    const change = (field) => (e) => {
        setValues((v) => ({ ...v, [field]: e.target.value }));
        setServerErrors((s) => ({ ...s, [field]: "" }));
        setFormError("");
    };
    // Leaving an EMPTY field isn't an error yet (e.g. clicking the theme toggle from the autofocused input);
    // "required" shows after a submit attempt, format errors show once something was typed.
    const blur = (field) => () => {
        if (values[field] !== "") setTouched((t) => ({ ...t, [field]: true }));
    };

    async function onSubmit(e) {
        e.preventDefault();
        setTouched({ email: true, password: true });
        if (clientErrors.email || clientErrors.password) {
            (clientErrors.email ? emailRef : passwordRef).current?.focus();
            return;
        }
        setFormError("");
        try {
            await login({ email: values.email.trim(), password: values.password }).unwrap();
            goAfterLogin();
        } catch (err) {
            if (err?.status === 422 && err.errors?.length) {
                const next = {};
                for (const item of err.errors) if (["email", "password"].includes(item.field)) next[item.field] = item.message;
                setServerErrors(next);
                if (!Object.keys(next).length) setFormError(err.message);
            } else {
                // 401 is deliberately generic ("Incorrect email or password"); 429/network messages come from the API layer.
                setFormError(err?.message || "Something went wrong. Please try again.");
                setValues((v) => ({ ...v, password: "" }));
                passwordRef.current?.focus();
            }
        }
    }

    return (
        <AuthLayout
            panel="login"
            title="Welcome back"
            subtitle="Sign in to pick up where you left off."
            footer={
                <>
                    New here?{" "}
                    <Link to="/signup" className="font-medium text-foreground underline-offset-4 hover:underline">
                        Create an account
                    </Link>
                </>
            }
        >
            {googleEnabled ? (
                <>
                    <GoogleButton onSuccess={goAfterLogin} onError={setFormError} />
                    <div className="flex items-center gap-3 text-xs text-muted-foreground" aria-hidden="true">
                        <span className="h-px flex-1 bg-border" />
                        or continue with email
                        <span className="h-px flex-1 bg-border" />
                    </div>
                </>
            ) : null}

            <form onSubmit={onSubmit} noValidate className="grid gap-4">
                <FormField
                    label="Email"
                    type="email"
                    name="email"
                    autoComplete="email"
                    inputMode="email"
                    autoFocus
                    inputRef={emailRef}
                    value={values.email}
                    onChange={change("email")}
                    onBlur={blur("email")}
                    error={shown("email")}
                    placeholder="you@company.com"
                />
                <FormField label="Password" error={shown("password")}>
                    {(a11y) => (
                        <PasswordInput
                            {...a11y}
                            ref={passwordRef}
                            name="password"
                            autoComplete="current-password"
                            value={values.password}
                            onChange={change("password")}
                            onBlur={blur("password")}
                        />
                    )}
                </FormField>

                <p aria-live="assertive" className="min-h-5 text-sm text-danger-ink">
                    {formError}
                </p>

                <Button type="submit" size="lg" disabled={isLoading}>
                    {isLoading ? <Loader2 className="animate-spin" /> : null}
                    {isLoading ? "Signing in…" : "Sign in"}
                </Button>
            </form>
        </AuthLayout>
    );
}
