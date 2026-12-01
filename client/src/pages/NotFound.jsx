import { Link } from "react-router-dom";
import { brand } from "@/config/brand.js";

export default function NotFound() {
    return (
        <main className="grid min-h-screen place-content-center gap-4 px-6 text-center">
            <p className="font-mono text-sm text-muted-foreground">404</p>
            <h1 className="text-4xl font-semibold tracking-tight">That page doesn't exist.</h1>
            <p className="text-muted-foreground">Check the address, or head back to {brand.name}.</p>
            <Link
                to="/"
                className="mx-auto mt-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-transform duration-200 hover:-translate-y-0.5"
            >
                Back to home
            </Link>
        </main>
    );
}
