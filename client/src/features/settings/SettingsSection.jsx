// Shared card shell for each settings group (consistent spacing, heading and description).
// grid-cols-1 / minmax(0,1fr) keeps wide children (tables) from stretching the card on phones.
export function SettingsSection({ id, title, description, children }) {
    return (
        <section
            aria-labelledby={`${id}-title`}
            className="grid grid-cols-1 gap-5 rounded-2xl border border-border bg-card p-5 md:grid-cols-[14rem_minmax(0,1fr)] md:gap-8 md:p-6"
        >
            <header className="grid content-start gap-1">
                <h2 id={`${id}-title`} className="font-medium">
                    {title}
                </h2>
                {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
            </header>
            <div className="min-w-0">{children}</div>
        </section>
    );
}
