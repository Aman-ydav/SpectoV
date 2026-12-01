import { useEffect, useState } from "react";
import { GoogleLogin, GoogleOAuthProvider } from "@react-oauth/google";
import { useGoogleSignInMutation } from "@/store/api.js";

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

export const googleEnabled = Boolean(CLIENT_ID);

/**
 * "Continue with Google". Renders nothing unless VITE_GOOGLE_CLIENT_ID is set.
 * Google gives us an ID token (`credential`); we hand it to the server, which verifies it
 * (signature, audience, expiry, email_verified) and sets our httpOnly cookies. The token is
 * never stored: it goes straight from Google's callback to one POST.
 */
export function GoogleButton({ onSuccess, onError, text = "continue_with" }) {
    const [signIn] = useGoogleSignInMutation();
    const [width, setWidth] = useState(320);

    useEffect(() => {
        // Google's button needs a pixel width; fit it inside narrow phones.
        setWidth(Math.max(200, Math.min(380, window.innerWidth - 48)));
    }, []);

    if (!googleEnabled) return null;

    return (
        <GoogleOAuthProvider clientId={CLIENT_ID}>
            <div className="flex justify-center">
                <GoogleLogin
                    width={String(width)}
                    text={text}
                    shape="rectangular"
                    size="large"
                    theme="outline"
                    onSuccess={async ({ credential }) => {
                        try {
                            const result = await signIn(credential).unwrap();
                            onSuccess?.(result);
                        } catch (err) {
                            onError?.(err?.message || "Google sign-in failed. Please try again.");
                        }
                    }}
                    onError={() => onError?.("Google sign-in was cancelled or blocked. Please try again.")}
                />
            </div>
        </GoogleOAuthProvider>
    );
}
