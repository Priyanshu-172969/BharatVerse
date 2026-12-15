import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Search, Bookmark } from 'lucide-react';
import { BharatVerseLogo } from '../brand/BharatVerseLogo';
import { useBookmarks } from '../../context/BookmarkContext';

interface TopNavProps {
  onOpenSearch: () => void;
}

const TOP_LINKS = [
  { to: '/explore', label: 'Explore' },
  { to: '/timeline', label: 'Timeline' },
  { to: '/people', label: 'Figures' },
  { to: '/dynasties', label: 'Dynasties' },
  { to: '/places', label: 'Places' },
  { to: '/collections', label: 'Collections' },
];

export function TopNav({ onOpenSearch }: TopNavProps) {
  const [scrolled, setScrolled] = useState(false);
  const { bookmarks } = useBookmarks();
  const location = useLocation();

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handler, { passive: true });
    return () => window.removeEventListener('scroll', handler);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-[100] h-[72px] transition-all duration-300 ease-calm ${
        scrolled
          ? 'border-b border-white/[0.06] bg-charcoal/85 backdrop-blur-xl'
          : 'border-b border-white/[0.03] bg-charcoal/40 backdrop-blur-md'
      }`}
    >
      <div className="flex h-full items-center justify-between gap-4 px-5 lg:px-10">
        {/* Left: Logo */}
        <Link
          to="/"
          className="flex shrink-0 items-center transition-opacity duration-200 hover:opacity-90"
          aria-label="BharatVerse home"
        >
          <BharatVerseLogo variant="horizontal" className="h-11 w-auto" />
        </Link>

        {/* Center-Left: Direct Historical Nav on xl screens */}
        <nav className="hidden items-center gap-5 xl:flex" aria-label="Primary navigation">
          {TOP_LINKS.map((item) => {
            const active =
              location.pathname === item.to ||
              location.pathname.startsWith(`${item.to}/`);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`font-body text-sm transition-colors duration-150 ${
                  active
                    ? 'font-medium text-bronze-light'
                    : 'text-ink-secondary hover:text-ink'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Center: Global Archive Search */}
        <div className="hidden flex-1 justify-end md:flex xl:max-w-xs">
          <button
            onClick={onOpenSearch}
            className="group flex w-full max-w-sm items-center gap-3 rounded-search border border-white/[0.08] bg-charcoal-50/40 px-4 py-2 text-left transition-all duration-200 hover:border-bronze/30 hover:bg-charcoal-50/60"
            aria-label="Open archive search"
          >
            <Search className="h-4 w-4 text-ink-muted transition-colors group-hover:text-bronze" />
            <span className="flex-1 truncate font-body text-sm text-ink-muted">
              Search events, figures, dynasties...
            </span>
            <kbd className="rounded-md border border-white/10 px-1.5 py-0.5 font-numeric text-xs text-ink-muted">
              ⌘K
            </kbd>
          </button>
        </div>

        {/* Right: Real Functional Actions Only (No fake bell or fake profile) */}
        <div className="flex items-center gap-2">
          <button
            onClick={onOpenSearch}
            className="icon-btn md:hidden"
            aria-label="Search archive"
          >
            <Search className="h-5 w-5" />
          </button>
          <Link
            to="/saved"
            className={`inline-flex items-center gap-2 rounded-btn border px-3 py-2 font-body text-xs transition-all duration-200 ${
              location.pathname === '/saved'
                ? 'border-bronze/40 bg-bronze/15 text-bronze-light'
                : 'border-white/[0.08] bg-charcoal-50/40 text-ink-secondary hover:border-bronze/30 hover:text-ink'
            }`}
            aria-label={`Saved Items (${bookmarks.length})`}
          >
            <Bookmark className="h-4 w-4 text-bronze" />
            <span className="hidden sm:inline">Saved</span>
            {bookmarks.length > 0 && (
              <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-bronze px-1 font-numeric text-[10px] font-semibold text-charcoal">
                {bookmarks.length}
              </span>
            )}
          </Link>
        </div>
      </div>
    </header>
  );
}

export default TopNav;
