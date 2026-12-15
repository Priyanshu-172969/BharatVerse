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
│   │   ├── queries.ts      # Typed, paginated Supabase queries & error handling
│   │   ├── search.ts       # Shared multi-entity search service
│   │   ├── seo.ts          # Document title, meta description & canonical updates
│   │   ├── share.ts        # Web Share API + Clipboard share utility
│   │   ├── supabase.ts     # Validated Supabase client initialization
│   │   └── timelineEngine.ts # Coordinate mapping, focal zoom, filtering, lane clustering
│   ├── pages/              # Lazy-loaded route views (Home, Explore, Timeline, People, Dynasties, Eras, Places, Collections, Saved)
│   └── types/              # Typed database and domain interfaces
├── supabase/
│   └── migrations/         # Versioned SQL schema, reconciliation, RLS & seed migrations
└── tests/                  # Automated unit tests for chronology, dates, and timeline engine
```

## Getting Started

### 1. Install dependencies

```bash
npm ci
```

### 2. Configure environment variables

Copy `.env.example` to `.env` and supply your Supabase project credentials:

```bash
cp .env.example .env
```

Required variables:

- `VITE_SUPABASE_URL` — Your Supabase project URL (`https://<project-ref>.supabase.co`)
- `VITE_SUPABASE_ANON_KEY` — Your Supabase public anonymous key (never commit `.env` or use a `service_role` key in frontend code)

### 3. Database & Supabase Setup

Apply the migrations in `supabase/migrations/` in chronological order using the Supabase CLI or SQL editor:

```bash
supabase db push
```

The latest migrations (`20260704000001` through `20260704000003`) add:
- `eras` and `places` tables plus relational join tables (`event_personalities`, `event_dynasties`, `event_places`, `personality_dynasties`, `dynasty_places`, `personality_relationships`, `personality_redirect_map`)
- Duplicate and non-person title reconciliation preserving alternate names and ID redirects
- Hardened RLS policies (read-only public access to published records; anonymous write policies on `collections` removed)
- Full-text search GIN indexes and seed data for core eras, civilizations, events, places, evidence sources, and curated collections

### 4. Development & Validation Commands

```bash
npm run dev         # Start local Vite dev server
npm run typecheck   # Run strict TypeScript check
npm run lint        # Run ESLint across all TypeScript/TSX files
npm run test        # Run chronological date & timeline engine tests
npm run build       # Build optimized production bundle
```
