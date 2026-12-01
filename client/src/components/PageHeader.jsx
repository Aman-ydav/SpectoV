export function PageHeader({ title, description, actions }) {
    return (
        <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="grid gap-1">
                <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
                {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
            </div>
            {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
    );
}
