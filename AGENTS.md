# AGENTS.md

> Quick onboarding for AI/code agents (and humans) working on this repo.
> Read this first; then open only the files relevant to your task.

## 1. What this project is

**Shopify Cart** is a full-stack e-commerce application (portfolio project) with an
ML-powered product auto-categorizer:

- An admin uploads a product image → a fine-tuned **ResNet-18** predicts its category.
- High-confidence predictions create the product automatically; low-confidence ones
  land in a **human review queue** (approve / reject / recategorize).
- The backend is event-driven (**Kafka** events for products, carts, orders, inventory).
- One **Next.js** app serves both the customer storefront and the admin dashboard.

## 2. Current status (what is done)

- **Auth**: register/login/refresh/me, JWT (HS256) access + refresh tokens, Argon2 hashes,
  role-based access (`is_admin`) with `CurrentUser` / `CurrentAdmin` dependencies.
- **Catalog**: products, hierarchical categories, search, pagination.
- **Cart & orders**: add/update/remove/clear cart with stock validation, atomic checkout
  (cart → order with row locks), order history, cancellation with inventory restore.
- **Admin**: product CRUD, image upload, upload + ML auto-categorize, review queue,
  order accept/reject/ship, inventory adjustment/alerts/reorder suggestions,
  sales analytics, ML insights (summary / demand forecast / anomaly detection).
- **Events**: typed Kafka producer/consumer, graceful degradation when Kafka is disabled,
  team-consumer demos in `backend/scripts/teams/`.
- **Payments**: dummy gateway via the merchants SDK (intent → confirm → receipt), admin
  refunds and an `order.paid` Kafka event.
- **Notifications**: Celery + Redis worker delivers transactional email over SMTP
  (welcome, order, payment receipt, status updates).
- **Analytics**: server-side KPI time series (day/week/month buckets with
  period-over-period deltas), top products and inventory alerts.
- **Sales & discounts**: admin-managed sale campaigns with per-product sale prices,
  random bulk picks, storefront discount badges and featured deal rails.
- **ML**: dataset conversion, preprocessing, training, Optuna tuning, evaluation,
  MLflow tracking + registry, `/predict` serving with LRU cache.
- **Frontend**: shop, auth, admin and marketing pages under route groups; TanStack Query;
  dark mode; shadcn/Base UI components; motion animations and SEO metadata routes.
- **Infra**: Docker Compose full stack (including Redis + Celery worker), GitHub Actions
  CI, pre-commit hooks.

Known state of the models:
- The 4-class Shopify classifier is registered in MLflow as `Production` **v2** and is
  what the running app serves.
- A **21-class clothing** classifier was trained locally (`backend/data/processed_clothing/`)
  but is **not registered** in MLflow, so the app does not use it yet.

## 3. Tech stack

| Area | Stack |
|---|---|
| Backend | Python 3.12, FastAPI 0.115, Uvicorn, Pydantic v2 + pydantic-settings |
| Data | SQLAlchemy 2.0 (`Mapped`/`mapped_column`), Alembic, MySQL 8, PyMySQL |
| Auth | PyJWT (HS256), passlib + Argon2 |
| Events | aiokafka (Kafka 7.6 via Confluent images) |
| Jobs | Celery + Redis (transactional email delivery) |
| Payments | merchants SDK (`dummy` provider) — card validation is local |
| ML | PyTorch 2.6, torchvision, HuggingFace `datasets`, MLflow 2.19, Optuna, scikit-learn |
| Observability | structlog (JSON in prod, colored console in dev) |
| Frontend | Next.js 16 App Router, React 19, TypeScript strict, Tailwind v4 |
| Frontend UI | shadcn/ui on Base UI primitives, motion (Framer Motion), TanStack Query v5, React Hook Form + Zod, Chart.js, next-themes, Sonner |
| Infra | Docker + Compose, GitHub Actions, pre-commit, Ruff, Mypy (strict), Pytest |

## 4. Repository layout

```
shopify-cart/
├── AGENTS.md                  # this file
├── README.md                  # human-facing overview
├── docker-compose.yml         # app + worker + frontend + mysql + redis + zookeeper + kafka + mlflow
├── .github/workflows/ci.yml    # backend / frontend / docker build checks
└── backend/
    ├── Dockerfile
    ├── pyproject.toml         # deps + ruff/mypy/pytest config
    ├── alembic/               # migrations (versions/ has the revision chain)
    ├── scripts/               # seed data, lint/test helpers, Kafka team demos
    ├── tests/                 # unit/ + integration/
    └── src/shopify_cart/
        ├── main.py            # app factory, lifespan, /health, /ready, static uploads
        ├── config.py          # Settings (pydantic-settings, env aliases)
        ├── api/v1/            # route handlers (auth, products, cart, orders, admin_*)
        ├── core/              # security (JWT/password), pagination, money
        ├── db/                # engine/session/base
        ├── kafka/             # events, producer, consumer, handlers
        ├── ml/                # dataset, preprocess, train, tune, evaluate, predict
        ├── models/            # SQLAlchemy ORM models
        ├── schemas/           # Pydantic request/response models
        ├── services/          # business logic (cart, order, payment, product, autocat, …)
        └── worker/            # Celery app + email tasks/templates
    └── frontend/
        ├── Dockerfile
        └── src/
            ├── app/           # App Router: (marketing) (shop) (auth) (admin)
            │                  # + SEO routes: robots.ts, sitemap.ts, manifest.ts
            ├── components/    # ui/ primitives, motion/ animation helpers, feature components
            ├── hooks/         # TanStack Query hooks per domain
            └── lib/           # API client, types, auth context, formatters, validators
```

Runtime data lives in `backend/data/` (`raw/`, `processed*/`, `uploads/`, `logs/`, `archive/`)
and **must not be committed** (already gitignored).

## 5. How to run

### Full stack (Docker) — recommended
```bash
cp backend/.env.example backend/.env   # set MYSQL_ROOT_PASSWORD, MYSQL_PASSWORD, JWT_SECRET_KEY
docker compose up -d
```
`docker-compose.yml` reads all secrets from `backend/.env` (via `env_file`) — there is no root `.env`.
- Frontend: http://localhost:3000 · API: http://localhost:8000 · Docs: `/docs`
- MLflow: http://localhost:5000 · MySQL: `localhost:3307`
- Apply migrations inside the container after first boot:
  `docker compose exec app alembic upgrade head`

### Backend (local, PowerShell)
```powershell
cd backend
python -m venv venv; .\venv\Scripts\Activate.ps1
pip install -e ".[dev]"
Copy-Item .env.example .env      # set MySQL credentials
alembic upgrade head
python scripts\seed_categories.py
uvicorn shopify_cart.main:app --reload --port 8000
```

### Frontend (local)
```powershell
cd frontend
pnpm install
Copy-Item .env.example .env.local
pnpm dev
```

### Checks (run before finishing any change)
```powershell
# backend
ruff check src tests; ruff format --check src tests; mypy src; pytest
# frontend
pnpm typecheck; pnpm lint; pnpm build
```

### ML training (needs an MLflow server)
```powershell
cd backend
python -m shopify_cart.ml.dataset --download --max-per-class 500
python -m shopify_cart.ml.preprocess
python -m shopify_cart.ml.train --epochs 25 --batch-size 32
# clothing dataset instead:
python -m shopify_cart.ml.dataset --dataset clothing --download
python -m shopify_cart.ml.preprocess --source data/raw/clothing --out data/processed_clothing
python -m shopify_cart.ml.train --data-dir data/processed_clothing
```

## 6. Conventions & architecture rules

- **Layering**: routes (`api/`) → services (`services/`) → ORM models. Keep business logic in
  services, not route handlers. Schemas are Pydantic v2 in `schemas/`.
- **Money is never float**: `Numeric(10, 2)` in the DB, `Decimal` in Python/Pydantic, math via
  `core/money.py`.
- **Events after commit**: publish Kafka events only after the DB transaction commits.
  Producer failures must not break the request (best-effort, logged).
- **Background jobs**: email is sent by Celery tasks in `worker/` via Redis. Enqueue is
  best-effort (`worker/emails.py`) and must never break a request; tests run eager with
  `EMAIL_ENABLED=false`.
- **Payments**: `services/payment_service.py` uses the `merchants` SDK dummy provider.
  Card data is validated then discarded — never persist or log it.
- **Atomic writes**: checkout/cancel use `SELECT … FOR UPDATE` and a single commit/rollback.
- **Admin endpoints** must depend on `CurrentAdmin`; customer endpoints on `CurrentUser`.
- **Enums**: SQLAlchemy `Enum(..., values_callable=lambda e: [m.value for m in e])` stores
  lowercase *values*, not member names.
- **Settings**: fields use env aliases (`MYSQL_DATABASE`, `JWT_SECRET_KEY`, …). Never hardcode
  secrets; production refuses a weak JWT secret.
- **Alembic**: new NOT NULL columns need a `server_default`.
- **Frontend imports**: `@/*` maps to `frontend/src/*`. API calls go through
  `src/lib/api/client.ts` (JWT injection + one refresh retry); server state via TanStack Query
  hooks in `src/hooks/`.
- **Animation**: use `motion/react` through the primitives in
  `src/components/motion/primitives.tsx` (`FadeIn`, `Stagger`, `StaggerItem`) and always respect
  `prefers-reduced-motion` (`useReducedMotion`). Reusable gloss/glass effects live in
  `src/app/globals.css`.
- **Next.js 16 is not the Next.js you may know** — read `frontend/AGENTS.md` and the docs in
  `frontend/node_modules/next/dist/docs/` before frontend work.
- **ML label mapping**: `services/autocat_service.py` (`ML_CLASS_TO_SLUG`) maps model classes to
  category slugs. If you register a model with new classes, update this mapping.

## 7. Gotchas (already hit once)

- Pinned for compatibility: `sqlalchemy<2.1` (MLflow 2.19 breaks on 2.1) and `datasets<5`
  (incompatible with the pyarrow version MLflow needs). Don't "upgrade" them casually.
- ESLint must stay on 9.x with the current `eslint-config-next`; v10 breaks the React plugin.
- pnpm 12 reads `allowBuilds` from `pnpm-workspace.yaml`; the old `pnpm` field in
  `package.json` is ignored.
- Next.js 16 + Base UI have no `asChild`; use `buttonVariants()` + `Link` or `router.push()`.
- `useSearchParams` must be wrapped in `<Suspense>`.
- Don't `model_validate()` recursive Pydantic models from ORM objects; build them explicitly.
- Windows console encoding: `configure_logging()` forces UTF-8 (MLflow prints emoji).
- `data/uploads/` is served at `/static/uploads`; files there are referenced by the DB.

## 8. Do / Don't for agents

- **Never** commit `.env` files, API keys, `data/uploads/`, `mlruns/`, `mlartifacts/`,
  `data/raw/`, `data/processed*/`, model weights or `mlflow.db` (all gitignored).
- **Don't delete** `backend/data/` contents or Docker volumes (`shopify-cart_mysql_data`) —
  they hold the user's dataset, trained models and database.
- Prefer `git mv` for file moves so history is preserved.
- Keep changes consistent with surrounding style; run Ruff/Mypy/Pytest (backend) and
  typecheck/lint (frontend) before reporting done.
- If you touch Docker config, validate with `docker compose config` and rebuild before claiming it works.
