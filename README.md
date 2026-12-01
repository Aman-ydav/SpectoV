# dwim.

**Do what I mean. Safely.**

Say what you need. Dwim plans the steps, checks you're allowed, does them on the real app, proves each one worked, and keeps the receipt.

> Status: foundation build. Full README (demo, architecture, eval results) lands with the final milestone.

## Run locally

```bash
npm run install:all
cp server/.env.example server/.env     # then fill in MONGODB_URI and the two token secrets
npm run dev                            # API on :8000, client on :5173
```

Requires Node 20.19+ and a MongoDB connection string (Atlas free tier works).

## Layout

- `client/`: React + Vite (JavaScript), Tailwind, shadcn/ui, Redux Toolkit
- `server/`: Node + Express + MongoDB
