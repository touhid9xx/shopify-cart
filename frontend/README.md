# Shopify Cart — Frontend

Next.js 16 App Router frontend (React 19, TypeScript strict, Tailwind v4,
shadcn/Base UI, TanStack Query v5).

## Layout

- `src/app/` — App Router route groups: `(marketing)`, `(shop)`, `(auth)`, `(admin)`
- `src/components/` — UI primitives (`ui/`) and feature components
- `src/hooks/` — TanStack Query hooks per domain
- `src/lib/` — API client, types, auth context, formatters, validators

## Development

```bash
pnpm install
pnpm dev        # http://localhost:3000
pnpm typecheck
pnpm lint
pnpm build
```

Environment: copy `.env.example` to `.env.local` and set
`NEXT_PUBLIC_API_BASE_URL` (defaults to `http://127.0.0.1:8000/api/v1`).

See the root README for the full-stack setup (backend, MySQL, Kafka, MLflow).
