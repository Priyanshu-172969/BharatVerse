# BharatVerse — Digital Historical Archive

BharatVerse is a dedicated digital historical archive for discovering, exploring, and studying the history of the Indian subcontinent across millennia.

## Scope & Editorial Focus

BharatVerse is focused on **history and historical people**:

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
│   └── personalities/      # Reconciled baseline + batches (3,271 distinct records; 3,258 published) & source catalog (42 works)
├── docs/                   # Alias identity reconciliation audit & editorial reports
├── public/                 # Favicon, 1200x630 og-image.png, robots.txt & generated sitemap.xml
├── scripts/                # Test runner, normalizer, 23-metric validator, sitemap & SQL generators, idempotent importer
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

All version-controlled historical personality batches live under `data/personalities/` (`3,271` distinct normalized canonical personalities after alias/identity reconciliation across `baseline-enrichment.json` and `batches/batch-01` through `batch-08`, with **`3,195` published evidence-qualified** records, `71` drafts — `8` unresolved homonym review records and `63` baseline entries awaiting pinpoint chapter/page/archival locators — and `5` archived non-historical/off-scope records, backed by `42` works in `source-catalog.json`). See [`docs/ALIAS_IDENTITY_AUDIT.md`](docs/ALIAS_IDENTITY_AUDIT.md) for the full 46-pair alias collision audit.

```bash
npm run validate:data                         # Run 23-metric structural, gate-consistency & locator checks
npm run generate:sitemap                      # Generate repository-seeded build-time public/sitemap.xml (uses approved repo records only)
node scripts/generate-batch-migrations.mjs    # Verify immutable migrations or emit new timestamped additive SQL (--emit-next)
```

> **Note on `public/sitemap.xml`:** The sitemap is generated deterministically at build time (`prebuild`) from the repository's version-controlled JSON datasets and seeded SQL migrations—never by querying the live database at build time or bundling service credentials. Only historical records passing all shared publication gates (`status = published`, `is_historical = true`, `identity_reviewed`, `evidence_reviewed`, `editorial_approved`, `!needs_review`, sufficient biography, and locator citation) are included.

To preview database diffs (`--dry-run`) or upsert batches idempotently using an administrative service key (server/local CLI only — defaults new imports to `draft`, requiring `--publish` plus editorial/evidence gates to publish):

```bash
SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/import-personalities.mjs --dry-run
SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/import-personalities.mjs --publish
```

Additive remediation & verification files:
- `20260705000301_reconcile_alias_and_fuzzy_identities.sql` — Safe identity merges, archival snapshots, and pending review entries
- `20260705000302_enrich_biographies_and_pinpoint_citations.sql` — Full biographies, achievements, notable works, chronology text, and initial pinpoint citations
- `20260705000303_repair_legacy_zero_year_events.sql` — Targeted chronology repair restoring confirmed unknown legacy zero-year events without touching valid or ambiguous `1 BCE` records
- `20260705000304_publication_gates_merge_safeguards_and_audit.sql` — Persistent `identity_reviewed` / `evidence_reviewed` / `editorial_approved` columns, conflict-safe `public.safe_reconcile_personality`, self-relation check, and evidence uniqueness
- `20261216112600_enrich_biographies_and_pinpoint_citations.sql` — Deterministic approval-state & locator parity update across all `3,271` rows
- [`supabase/verify_chronology_repair.sql`](supabase/verify_chronology_repair.sql) & [`supabase/verify_rls_and_reconciliation.sql`](supabase/verify_rls_and_reconciliation.sql) — Non-destructive transactional tests for chronology recovery, merge conflict preservation, and `anon` / `authenticated` RLS enforcement

### Repository Security & Branch Protection Recommendations
- Keep `.env` untracked in `.gitignore` and never prefix administrative keys with `VITE_`.
- Enable GitHub branch protection on `main` requiring all CI status checks (`Node 20`, `Node 22` typecheck, lint, validation, tests, and production build) before merging pull requests.

### 5. Development & Verification Commands

```bash
npm run dev              # Start local Vite dev server
npm run validate:data    # Validate personality records, biographies, pinpoint citations & uniqueness
npm run generate:sitemap # Rebuild public/sitemap.xml from published entities only
npm run typecheck        # Run strict TypeScript check
npm run lint             # Run ESLint across all TypeScript/TSX files
npm run test             # Run full automated unit & regression test suite
npm run build            # Rebuild sitemap (prebuild) and build production bundle
```
