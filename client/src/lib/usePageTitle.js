import { useEffect } from "react";
import { brand } from "@/config/brand.js";

// Sets the browser tab title: "Payments · Dwim"
export function usePageTitle(title) {
    useEffect(() => {
        document.title = title ? `${title} · ${brand.name}` : `${brand.name}: ${brand.tagline}`;
    }, [title]);
}
