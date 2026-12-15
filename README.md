# BharatVerse — Digital Historical Archive

BharatVerse is a dedicated digital historical archive for discovering, exploring, and studying the history of the Indian subcontinent across millennia.

## Scope & Editorial Focus

BharatVerse is strictly focused on **history and historical people**:

- Chronological historical events and milestones across ancient, classical, medieval, early modern, and modern Indian history
- Historical biographies of rulers, scholars, mathematicians, astronomers, philosophers, physicians, architects, commanders, and freedom fighters
- Ruling dynasties, kingdoms, empires, and civilizations
- Archaeological sites, historical capitals, monuments, ancient universities, and historic battlefields
- Primary evidence, inscriptions, coins, manuscripts, and scholarly sources

Contemporary politics, modern social commentary, and unrelated general-knowledge topics are intentionally excluded.

## Technology Stack

- **Frontend:** React 18, TypeScript (strict mode), Vite, React Router v6
- **Styling:** Tailwind CSS (dark charcoal & bronze/muted gold editorial design system with Cormorant Garamond, Inter, and IBM Plex Sans)
- **Icons:** Lucide React
- **Backend / Database:** Supabase (PostgreSQL with Row-Level Security, GIN full-text search indexes, and relational join tables)

## Project Structure

```text
├── data/
│   └── personalities/      # Versioned baseline enrichment + historical personality batches (3,404 records)
├── public/                 # Favicon, robots.txt & sitemap.xml
├── scripts/                # Test runner, dataset normalizer, validator & repeatable importer
├── src/
│   ├── components/
│   │   ├── brand/          # BharatVerse SVG logo & emblem
│   │   ├── effects/        # Subtle ambient canvas effects
│   │   ├── home/           # Hero, discovery gateways, featured figures, epochs & collections
│   │   ├── layout/         # TopNav, LeftRail, BottomNav, PageShell, Footer
│   │   ├── search/         # Unified GlobalSearch modal (⌘K)
│   │   └── ui/             # Skeletons & QueryErrorState
│   ├── context/            # BookmarkContext (localStorage) & ToastContext
│   ├── lib/
│   │   ├── constants.ts    # History-only taxonomy, verified quotes, navigation config
│   │   ├── dates.ts        # BCE/CE formatting & linear chronology math (no year 0)
│   │   ├── hooks.ts        # Animation & viewport hooks
│   │   ├── queries.ts      # Paginated Supabase queries, join tables & error handling
│   │   ├── search.ts       # Shared multi-entity search service with alias matching
│   │   ├── seo.ts          # Clean canonical URLs, meta descriptions & OG metadata
│   │   ├── share.ts        # Web Share API + Clipboard share utility
│   │   ├── supabase.ts     # Validated Supabase client initialization
│   │   └── timelineEngine.ts # Coordinate mapping, focal zoom, cross-entity filtering, clustering
│   ├── pages/              # Lazy-loaded route views (Home, Explore, Timeline, People, Dynasties, Eras, Places, Collections, Saved)
│   └── types/              # Typed database and domain interfaces
├── supabase/
│   ├── audit_database.sql  # Live database uniqueness, integrity, completeness & RLS audit queries
│   ├── config.toml         # Local Supabase CLI project configuration
│   └── migrations/         # Chronological SQL schema, safe reconciliation, RLS & seed migrations
└── tests/                  # Automated unit & integration tests (dates, timeline, normalization, queries, search)
```

## Getting Started

### Prerequisites

- **Node.js `>=20.0.0`** (see `.nvmrc`, tested on Node 20 and Node 22)
- **Supabase CLI** (optional, for local PostgreSQL replay or linked remote migrations)

### 1. Install dependencies

```bash
npm ci
```

### 2. Configure environment variables

Copy `.env.example` to `.env` and supply your public Supabase project credentials:

```bash
cp .env.example .env
```

Required frontend variables:

- `VITE_SUPABASE_URL` — Your Supabase project URL (`https://<project-ref>.supabase.co`)
- `VITE_SUPABASE_ANON_KEY` — Your Supabase public anonymous key

**Security rule:** Never commit `.env` to Git, and never use a `service_role` key with a `VITE_` prefix or in frontend code. Any administrative data imports run strictly from local CLI scripts using server-only `SUPABASE_SERVICE_ROLE_KEY`.

### 3. Database & Supabase Setup

`supabase/config.toml` enables reproducible setup from a fresh clone as well as safe additive upgrades on an existing database. Always take a database backup before applying migrations to production.

**Option A: Clean local Supabase setup (recommended for testing)**

```bash
supabase start
supabase db reset
```

**Option B: Upgrade an existing linked Supabase project**

```bash
supabase login
supabase link --project-ref <your-project-ref>
supabase db push
```

**Verify live database integrity & counts after migration:**

Run [`supabase/audit_database.sql`](supabase/audit_database.sql) in the Supabase SQL Editor (or via `psql`) to inspect raw/published/draft/archived counts, normalized-name uniqueness, citation coverage, unknown-date (`NULL`) handling, relationship integrity, and RLS policies.

### 4. Dataset Validation & Idempotent Import Pipeline

All version-controlled historical personality batches live under `data/personalities/` (`3,404` unique normalized historical personalities across `baseline-enrichment.json` and `batches/batch-01` through `batch-08`, each backed by a cataloged source in `source_catalog`).

```bash
npm run validate:data                         # Validate uniqueness, slugs, eras, chronology & citations
node scripts/generate-batch-migrations.mjs    # Deterministically regenerate batch SQL migrations
```

To upsert batches idempotently using an administrative service key (server/local CLI only):

```bash
SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/import-personalities.mjs
```

### 5. Development & Verification Commands

```bash
npm run dev            # Start local Vite dev server
npm run validate:data  # Validate 3,404+ personality records, citations & uniqueness
npm run typecheck      # Run strict TypeScript check
npm run lint           # Run ESLint across all TypeScript/TSX files
npm run test           # Run full automated test suite
npm run build          # Build optimized production bundle
```
