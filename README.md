# 🛍️ Shopify Cart

> A full-stack e-commerce platform with **ML-powered product auto-categorization**, a
> human-in-the-loop review workflow, an event-driven backend, payments, transactional
> email and a modern animated storefront.

[![CI](https://github.com/touhid9xx/shopify-cart/actions/workflows/ci.yml/badge.svg)](https://github.com/touhid9xx/shopify-cart/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Python 3.12](https://img.shields.io/badge/python-3.12-blue.svg)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688.svg)](https://fastapi.tiangolo.com/)
[![Next.js 16](https://img.shields.io/badge/Next.js-16.3-black.svg)](https://nextjs.org/)
[![PyTorch](https://img.shields.io/badge/PyTorch-2.6-ee4c2c.svg)](https://pytorch.org/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED.svg)](https://docs.docker.com/compose/)
[![MySQL 8](https://img.shields.io/badge/MySQL-8.0-4479A1.svg)](https://www.mysql.com/)
[![Kafka](https://img.shields.io/badge/Kafka-7.6-231F20.svg)](https://kafka.apache.org/)
[![MLflow](https://img.shields.io/badge/MLflow-2.19-0194E2.svg)](https://mlflow.org/)

---

## Overview

**Shopify Cart** is a production-style e-commerce application built as a portfolio
project. It is a monorepo with two apps:

- **`backend/`** — a FastAPI service (Python 3.12) backed by MySQL 8, with JWT auth,
  Kafka events, a Celery/Redis worker, MLflow-tracked PyTorch models and a
  merchants-SDK payment integration.
- **`frontend/`** — a Next.js 16 App Router app (React 19, TypeScript, Tailwind v4,
  shadcn/Base UI, TanStack Query, motion) serving the customer storefront, the auth
  pages and the admin dashboard from one codebase via route groups.

The centrepiece is an **ML product auto-categorizer**: an admin uploads a product
photo, a fine-tuned ResNet-18 predicts its category with a confidence score, and
low-confidence predictions are routed to a **human review queue** instead of being
trusted blindly.

---

## Objectives

The project was built to demonstrate end-to-end product engineering, not just CRUD:

- **Full-stack ownership** — database schema, migrations, API design, background
  jobs, frontend UX and containerised deployment in one repository.
- **A real ML integration** — training, tracking, registry and serving wired into a
  business workflow, including the human-in-the-loop safety net.
- **Production-minded engineering** — atomic transactions, row-level locking,
  typed events, strict typing, tests, CI and reproducible Docker images.
- **A polished user experience** — animated storefront, admin analytics with
  historical KPIs, accessible components and dark mode.

---

## What has been achieved

### Storefront
- ✅ Product catalogue with search, category filters and pagination
- ✅ Product detail pages with animated, glossy imagery
- ✅ Shopping cart (drawer + full page) with live stock validation
- ✅ Atomic checkout: cart → order in a single transaction with row locks
- ✅ Order history, order detail and cancellation (restores inventory)
- ✅ Payment flow: intent → card confirmation → receipt, with refunds for admins
- ✅ Sale campaigns: discount badges, struck-through prices, and random featured
  deals on the landing and products pages
- ✅ JWT auth (access + refresh), Argon2 password hashing, customer/admin roles

### Admin dashboard
- ✅ Product CRUD, image upload, and image-based ML auto-categorization
- ✅ Review queue: approve, reject (with reason) or recategorize pending products
- ✅ Order management: accept, reject, ship, with customer email updates
- ✅ Sales &amp; discounts: create seasonal campaigns (presets for January, Summer,
  Christmas, Boxing Day, Black Friday), price individual products, or add random
  products at a chosen percentage
- ✅ Inventory: per-location stock, adjustments, low-stock alerts, reorder suggestions
- ✅ Analytics: server-side KPI time series (daily/weekly/monthly buckets,
  period-over-period deltas) plus top products and alert resolution
- ✅ ML insights: summary, demand forecast (exponential smoothing) and anomaly
  detection (rolling z-score)

### Platform
- ✅ Kafka event pipeline (`product.created`, `cart.updated`, `order.placed`,
  `order.paid`, `order.cancelled`, `inventory.low`, …) with graceful degradation
- ✅ Celery + Redis email worker (SMTP) for welcome, order, payment and status emails
- ✅ Payments through the [merchants SDK](https://github.com/mariofix/merchants)
  (`dummy` provider; card checks are local)
- ✅ ResNet-18 training pipeline: dataset download/convert, preprocessing, training,
  Optuna tuning, evaluation, MLflow registry and cached `/predict` serving
- ✅ SEO-ready frontend: metadata, Open Graph/Twitter tags, `robots.txt`,
  dynamic `sitemap.xml`, manifest and `Product`/`WebSite` JSON-LD
- ✅ Docker Compose stack, GitHub Actions CI, pre-commit hooks

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        CUSTOMER BROWSER                         │
│  Next.js 16 (React 19) · TypeScript · Tailwind v4 · shadcn/ui   │
└─────────────────────────────┬───────────────────────────────────┘
                              │ HTTP
┌─────────────────────────────▼───────────────────────────────────┐
│                        ADMIN BROWSER                            │
│  Same Next.js app — route groups: (shop) · (admin) · (auth)     │
└─────────────────────────────┬───────────────────────────────────┘
                              │
┌─────────────────────────────▼───────────────────────────────────┐
│                     FASTAPI BACKEND (8000)                      │
│  ┌──────────────┬──────────────┬──────────────┬──────────────┐  │
│  │   Auth       │  Products    │    Cart      │   Orders     │  │
│  │  (JWT/RBAC)  │  + Inventory │  + Checkout  │  + Payments  │  │
│  └──────────────┴──────────────┴──────────────┴──────────────┘  │
│  ┌──────────────────┬────────────────────────────────────────┐  │
│  │  ML Predictor    │  ML Insights (summary · forecast ·    │  │
│  │  (ResNet-18)     │   anomaly detection) + time series     │  │
│  └──────────────────┴────────────────────────────────────────┘  │
└──────┬─────────────────┬──────────────┬────────────┬────────────┘
       │                 │              │            │
       ▼                 ▼              ▼            ▼
  ┌─────────┐      ┌───────────┐  ┌───────────┐ ┌───────────┐
  │ MySQL 8 │      │  Kafka    │  │  MLflow   │ │ Redis +   │
  │ (data)  │      │ (events)  │  │ (models)  │ │ Celery    │
  └─────────┘      └───────────┘  └───────────┘ │ (email)   │
                                               └───────────┘
```

**ML product upload flow**

1. Admin uploads an image → `POST /api/v1/admin/products/upload`
2. The image is stored under `data/uploads/` and classified by the ResNet-18 predictor.
3. **Confidence ≥ threshold (0.75)** → product + inventory are created atomically and a
   `product.created` event is published.
4. **Confidence < threshold** → the API returns `needs_review` with the top-3 suggestions;
   the admin approves, rejects or recategorizes it in the review queue.

---

## Tech stack

| Area | Technologies |
|---|---|
| **Backend** | Python 3.12, FastAPI 0.115, Uvicorn, Pydantic v2, pydantic-settings |
| **Database** | MySQL 8, SQLAlchemy 2.0 (`Mapped`/`mapped_column`), Alembic, PyMySQL |
| **Auth & security** | PyJWT (HS256), passlib + Argon2, role-based dependencies |
| **Events** | aiokafka (Kafka 7.6, Confluent images), typed Pydantic event schemas |
| **Background jobs** | Celery 5 + Redis, SMTP email delivery |
| **Payments** | merchants SDK (`dummy` provider), Luhn/expiry validation locally |
| **ML** | PyTorch 2.6, torchvision, HuggingFace `datasets`, MLflow 2.19, Optuna, scikit-learn |
| **Observability** | structlog (JSON in production, coloured console in development) |
| **Frontend** | Next.js 16 App Router, React 19, TypeScript (strict), Tailwind v4 |
| **Frontend UI** | shadcn/ui on Base UI, motion (Framer Motion), TanStack Query v5, React Hook Form + Zod, Chart.js, next-themes, Sonner |
| **Testing & quality** | Pytest (+ coverage), Ruff, Mypy (strict), ESLint, pre-commit |
| **Infra** | Docker multi-stage builds, Docker Compose, GitHub Actions CI |

---

## Project structure

```
shopify-cart/
├── AGENTS.md                    # onboarding notes for AI/code agents
├── README.md
├── docker-compose.yml           # app · worker · frontend · mysql · redis · kafka · mlflow
├── .github/workflows/ci.yml     # backend · frontend · docker build checks
└── backend/
    ├── Dockerfile
    ├── pyproject.toml           # dependencies + ruff/mypy/pytest config
    ├── alembic/                 # database migrations
    ├── scripts/                 # seeds, lint/test helpers, Kafka team demos
    ├── tests/                   # unit/ + integration/
    └── src/shopify_cart/
        ├── main.py              # app factory, lifespan, health endpoints
        ├── config.py            # pydantic-settings configuration
        ├── api/v1/              # auth, products, cart, orders, payments, admin_*
        ├── core/                # security, pagination, money
        ├── db/                  # engine, session, declarative base
        ├── kafka/               # events, producer, consumer, handlers
        ├── ml/                  # dataset, preprocess, train, tune, evaluate, predict
        ├── models/              # SQLAlchemy ORM models
        ├── schemas/             # Pydantic request/response models
        ├── services/            # business logic (cart, order, payment, analytics, ML…)
        └── worker/              # Celery app, email tasks and templates
    └── frontend/
        ├── Dockerfile
        └── src/
            ├── app/             # App Router: (marketing) (shop) (auth) (admin)
            │                    # + SEO routes: robots.ts, sitemap.ts, manifest.ts
            ├── components/      # ui/ primitives, motion/ helpers, feature components
            ├── hooks/           # TanStack Query hooks per domain
            └── lib/             # API client, types, auth context, formatters, validators
```

Runtime data (`backend/data/raw`, `processed*`, `uploads`, `logs`, `archive`) and model
artifacts are **git-ignored**.

---

## Installation

### Prerequisites

- **Docker path**: Docker Desktop (with Compose v2)
- **Local path**: Python 3.12+, Node.js 20+ with pnpm 12+, MySQL 8 (Redis optional for
  email; Kafka and MLflow optional)

### Option A — Docker Compose (recommended)

```bash
git clone https://github.com/touhid9xx/shopify-cart.git
cd shopify-cart

# Compose reads all secrets from backend/.env
cp backend/.env.example backend/.env
# Edit backend/.env and set at least:
#   MYSQL_ROOT_PASSWORD, MYSQL_PASSWORD, JWT_SECRET_KEY
# Optional (email notifications):
#   EMAIL_ENABLED=true, EMAIL_HOST, EMAIL_PORT, EMAIL_USE_TLS,
#   EMAIL_HOST_USER, EMAIL_HOST_PASSWORD (Gmail App Password)

docker compose up -d
docker compose exec app alembic upgrade head

# Optional demo data
docker compose exec app python scripts/seed_categories.py
```

| Service | URL |
|---|---|
| Storefront / admin | <http://localhost:3000> |
| API | <http://localhost:8000> |
| OpenAPI docs | <http://localhost:8000/docs> |
| MLflow | <http://localhost:5000> |
| MySQL (host port) | `localhost:3307` |

Check the stack with `docker compose ps` and the API with
`curl http://localhost:8000/health`.

### Option B — Local development

**Backend**

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install --upgrade pip
pip install -e ".[dev]"

Copy-Item .env.example .env
# Edit .env: MySQL credentials, JWT secret, SMTP/Redis if needed

alembic upgrade head
python scripts\seed_categories.py
# optional demo data
python scripts\seed_categories_bulk.py
python scripts\seed_products_bulk.py --count 1000
python scripts\seed_daily_sales_bulk.py --days 30

uvicorn shopify_cart.main:app --reload --host 0.0.0.0 --port 8000
```

**Frontend**

```powershell
cd frontend
pnpm install
Copy-Item .env.example .env.local
# Edit .env.local if the backend is not on http://localhost:8000
pnpm dev
```

**Celery worker (email)** — needs Redis:

```powershell
cd backend
.\venv\Scripts\Activate.ps1
celery -A shopify_cart.worker.celery_app worker --loglevel=INFO --pool=solo
```

**MLflow server (for ML training)**

```powershell
cd backend
.\venv\Scripts\Activate.ps1
mlflow server --backend-store-uri sqlite:///mlruns/mlflow.db `
  --serve-artifacts --artifacts-destination ./mlartifacts `
  --host 127.0.0.1 --port 5000
```

### Environment files

| File | Purpose |
|---|---|
| `backend/.env` | Backend + Compose secrets (DB, JWT, SMTP, Redis). Git-ignored. |
| `backend/.env.example` | Template for the above. |
| `frontend/.env.local` | Frontend URLs (`NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_BACKEND_URL`). Git-ignored. |
| `frontend/.env.example` | Template for the above. |

---

## ML training

An MLflow server must be running (see above).

```powershell
cd backend
.\venv\Scripts\Activate.ps1

# 1) Download + preprocess a dataset (once)
python -m shopify_cart.ml.dataset --download --max-per-class 500
python -m shopify_cart.ml.preprocess

# Alternative: adam-narozniak/clothing (detection boxes converted to crops)
python -m shopify_cart.ml.dataset --dataset clothing --download
python -m shopify_cart.ml.preprocess --source data/raw/clothing --out data/processed_clothing

# 2) Train (logs to MLflow)
$env:MLFLOW_TRACKING_URI = "http://127.0.0.1:5000"
python -m shopify_cart.ml.train --epochs 25 --batch-size 32

# 3) Register the best run and (optionally) tune
python -m shopify_cart.ml.register
python -m shopify_cart.ml.tune --n-trials 20
```

Training on a GTX 1060 takes roughly 20–30 minutes; the best validation accuracy is
logged to MLflow.

---

## API overview

All routes are under `/api/v1` (full schema at `/docs`).

| Area | Endpoints |
|---|---|
| **Public** | `GET /products`, `GET /products/{id}`, `GET /categories` |
| **Auth** | `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `GET /auth/me` |
| **Cart** | `GET /cart`, `POST /cart/items`, `PATCH /cart/items/{id}`, `DELETE /cart/items/{id}` |
| **Orders** | `POST /orders/checkout`, `GET /orders`, `GET /orders/{id}`, `POST /orders/{id}/cancel` |
| **Payments** | `POST /payments/intents`, `POST /payments/{id}/confirm`, `GET /payments/order/{id}`, `POST /payments/{id}/refund` |
| **Sales (public)** | `GET /sales`, `GET /sales/featured` |
| **Admin · Sales** | `GET/POST /admin/sales`, `GET/PATCH/DELETE /admin/sales/{id}`, `POST/DELETE /admin/sales/{id}/items`, `POST /admin/sales/{id}/items/random` |
| **Admin · Products** | CRUD, `POST /upload`, `POST /{id}/image`, `GET /pending-review`, `POST /{id}/approve`, `/reject`, `PATCH /{id}/recategorize` |
| **Admin · Orders** | `GET /admin/orders`, `POST /{id}/accept`, `/reject`, `/ship` |
| **Admin · Inventory** | `GET /admin/inventory`, `/stats`, `/alerts`, `/reorder-suggestions`, `POST /adjust` |
| **Admin · Analytics** | `GET /admin/analytics/timeseries`, `/sales`, `/alerts`, `POST /alerts/{id}/resolve` |
| **Admin · ML insights** | `GET /admin/ml/summary`, `/demand-forecast`, `/anomalies` |
| **ML** | `POST /predict` |
| **Meta** | `GET /health`, `GET /ready` |

### Trying payments locally

The demo gateway never charges money. In the payment dialog use:

- **Success**: `4242 4242 4242 4242`, any future expiry, any CVC
- **Decline**: `4000 0000 0000 0002`

---

## Testing & quality

```powershell
# Backend
cd backend
.\venv\Scripts\Activate.ps1
pytest                                        # unit + integration
pytest --cov=shopify_cart --cov-report=term-missing
pytest tests/unit                             # no DB needed
$env:MYSQL_PORT = "3307"; pytest tests/unit   # DB tests against Docker MySQL

# Frontend
cd frontend
pnpm typecheck
pnpm lint
pnpm build
```

CI runs Ruff, Mypy, Pytest with coverage, the frontend type-check/lint/build, and both
Docker builds.

---

## Design notes

- **Human-in-the-loop ML** — the classifier assists; an admin decides. Every
  low-confidence product is reviewed before it becomes visible.
- **Money is never a float** — `Numeric(10, 2)` in MySQL, `Decimal` in Python and
  Pydantic, with a single money helper.
- **Events after commit** — Kafka events are published only after a successful DB
  commit, and producer failures never break the request.
- **Graceful degradation** — Kafka, Redis, SMTP and MLflow are all optional at runtime;
  the API still serves traffic when they are unavailable.

---

## Roadmap / known limitations

- Real payment provider (Stripe/PayPal) behind the existing provider abstraction
- Refresh-token rotation and revocation; rate limiting on auth endpoints
- Object storage (S3/GCS) for product images instead of local disk
- Multi-warehouse stock allocation at checkout
- More automated tests for the frontend

---

## Contributing

1. Fork the repo and create a feature branch.
2. Ensure `pre-commit run --all-files` passes.
3. Commit with a clear message and open a pull request.

CI runs lint, type-check, tests and Docker builds on every PR.

---

## License

MIT — see [LICENSE](LICENSE) for details.

---

## Acknowledgments

- **Datasets** — [ashraq/fashion-product-images-small](https://huggingface.co/datasets/ashraq/fashion-product-images-small),
  [adam-narozniak/clothing](https://huggingface.co/datasets/adam-narozniak/clothing) (HuggingFace)
- **ResNet-18** — He et al. (2015)
- **Payments** — [merchants SDK](https://github.com/mariofix/merchants)
- **Sample images** — [Picsum Photos](https://picsum.photos/) (bulk seed)
- **UI inspiration** — shadcn/ui examples

---

<p align="center">
  <sub>Built with ❤️ by <a href="https://github.com/touhid9xx">Touhid</a></sub>
</p>
