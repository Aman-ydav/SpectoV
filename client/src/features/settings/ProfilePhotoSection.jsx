import { useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Meter } from "@/components/ui/meter.jsx";
import { initials } from "@/lib/format.js";
import { cn } from "@/lib/utils";
import { useGetAvatarSignatureMutation, useSetAvatarMutation } from "@/store/api.js";
import { useSession } from "@/features/auth/useSession.js";
import { SettingsSection } from "./SettingsSection.jsx";
import { AVATAR_TYPES, checkAvatarFile, uploadToCloudinary } from "./uploadAvatar.js";

/**
 * Profile photo: pick or drop a picture, it uploads straight to Cloudinary (signed by our server) and the
 * server then stores the address it builds itself. States: empty (initials), choosing, uploading (progress),
 * saved, error, removing.
 */
export function ProfilePhotoSection() {
    const { user } = useSession();
    const [getSignature] = useGetAvatarSignatureMutation();
    const [saveAvatar] = useSetAvatarMutation();
    const inputRef = useRef(null);
    const [phase, setPhase] = useState("idle"); // idle | uploading | saving | removing
    const [progress, setProgress] = useState(0);
    const [error, setError] = useState("");
    const [preview, setPreview] = useState(null);
    const [dragging, setDragging] = useState(false);

    // Free the temporary preview picture whenever it changes or we leave the page
    useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

    if (!user) return null;
    const busy = phase !== "idle";
    const hasPhoto = Boolean(user.avatarUrl);

    async function handleFile(file) {
        const problem = checkAvatarFile(file);
        if (problem) {
            setError(problem);
            return;
        }
        setError("");
        setProgress(0);
        setPreview(URL.createObjectURL(file));
        setPhase("uploading");
        try {
            const ticket = await getSignature().unwrap();
            const version = await uploadToCloudinary(ticket, file, setProgress);
            setProgress(100);
            setPhase("saving");
            await saveAvatar({ version }).unwrap();
            toast.success("Photo updated");
        } catch (err) {
            setError(err?.message || "Couldn't update your photo. Please try again.");
        } finally {
            setPhase("idle");
            setPreview(null);
            if (inputRef.current) inputRef.current.value = "";
        }
    }

    async function remove() {
        setError("");
        setPhase("removing");
        try {
            await saveAvatar({ remove: true }).unwrap();
            toast.success("Photo removed");
        } catch (err) {
            setError(err?.message || "Couldn't remove your photo. Please try again.");
        } finally {
            setPhase("idle");
        }
    }

    const onDrop = (e) => {
        e.preventDefault();
        setDragging(false);
        if (!busy) handleFile(e.dataTransfer.files?.[0]);
    };

    return (
        <SettingsSection id="photo" title="Profile photo" description="Shown next to your name for your team.">
            <div
                onDragOver={(e) => {
                    e.preventDefault();
                    if (!busy) setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={onDrop}
                className={cn(
                    "flex flex-wrap items-center gap-4 rounded-xl border border-dashed p-4 transition-colors",
                    dragging ? "border-brand bg-brand/10" : "border-border"
                )}
            >
                <Avatar className="size-16">
                    {preview || user.avatarUrl ? <AvatarImage src={preview || user.avatarUrl} alt="Your profile photo" referrerPolicy="no-referrer" /> : null}
                    <AvatarFallback className="bg-brand/20 text-xl font-semibold">{initials(user.name)}</AvatarFallback>
                </Avatar>

                <div className="grid min-w-0 flex-1 gap-2">
                    <p className="text-sm text-muted-foreground">
                        {dragging ? "Drop it here" : "Drag a picture here, or choose one. JPG, PNG or WebP, up to 2 MB."}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                        <input
                            ref={inputRef}
                            id="photo-input"
                            type="file"
                            accept={AVATAR_TYPES.join(",")}
                            className="sr-only"
                            aria-label="Choose a profile photo"
                            disabled={busy}
                            onChange={(e) => handleFile(e.target.files?.[0])}
                        />
                        <Button type="button" size="sm" disabled={busy} onClick={() => inputRef.current?.click()}>
                            {phase === "uploading" || phase === "saving" ? <Loader2 className="animate-spin" /> : <ImagePlus />}
                            {hasPhoto ? "Change photo" : "Choose photo"}
                        </Button>
                        {hasPhoto ? (
                            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={remove}>
                                {phase === "removing" ? <Loader2 className="animate-spin" /> : <Trash2 />}
                                Remove photo
                            </Button>
                        ) : null}
                    </div>

                    {phase === "uploading" || phase === "saving" ? (
                        <Meter
                            className="max-w-xs"
                            label={phase === "saving" ? "Saving…" : "Uploading…"}
                            value={progress}
                            max={100}
                            valueText={`${progress}%`}
                        />
                    ) : null}
                </div>
            </div>

            <div aria-live="polite" className="min-h-5">
                {error ? (
                    <p role="alert" className="mt-3 text-sm text-danger-ink">
                        {error}
                    </p>
                ) : null}
            </div>
        </SettingsSection>
    );
}
