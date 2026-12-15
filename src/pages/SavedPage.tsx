import { useMemo, useState } from 'react';
import { Bookmark, Clock, ArrowRight, Trash2, Info } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useBookmarks, type BookmarkEntityType } from '../context/BookmarkContext';
import { usePageMetadata } from '../lib/seo';

const TYPE_LABELS: Record<'all' | BookmarkEntityType, string> = {
  all: 'All Saved',
  event: 'Events',
  personality: 'Historical Figures',
  dynasty: 'Dynasties',
  place: 'Places',
  era: 'Eras',
  collection: 'Collections',
};

export function SavedPage() {
  usePageMetadata(
    'Saved Items',
    'Your locally saved historical articles, biographies, dynasties, and places.',
  );

  const { bookmarks, storageError, removeBookmark, clearBookmarks } = useBookmarks();
  const [filterType, setFilterType] = useState<'all' | BookmarkEntityType>('all');

  const visible = useMemo(() => {
    if (filterType === 'all') return bookmarks;
    return bookmarks.filter((b) => b.type === filterType);
  }, [bookmarks, filterType]);

  return (
    <div className="container-content py-16">
      <div className="mb-10 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          <div className="mb-3 flex items-center gap-2">
            <span className="h-px w-10 bg-bronze/40" />
            <span className="font-body text-xs font-semibold uppercase tracking-[0.2em] text-bronze">
              Personal Reading Library
            </span>
          </div>
          <h1 className="mb-3 font-heading text-h1 font-medium leading-tight text-ink">
            Saved Items
          </h1>
          <p className="font-body text-body-lg text-ink-secondary">
            {bookmarks.length > 0
              ? `${bookmarks.length} saved ${bookmarks.length === 1 ? 'record' : 'records'} stored on this device.`
              : 'Bookmark historical events, figures, and dynasties to revisit them here.'}
          </p>
        </div>

        {bookmarks.length > 0 && (
          <button
            onClick={clearBookmarks}
            className="btn-ghost border border-white/10 text-xs text-ink-muted hover:text-terracotta"
          >
            <Trash2 className="h-3.5 w-3.5" /> Clear All
          </button>
        )}
      </div>

      {/* Honest local-storage notice */}
      <div className="mb-8 flex items-start gap-3 rounded-card border border-white/[0.06] bg-charcoal-100/40 px-4 py-3">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-bronze" />
        <p className="font-body text-xs leading-relaxed text-ink-muted">
          Saved items are stored locally in your browser on this device. No account or cloud sync
          is required.
        </p>
      </div>

      {storageError && (
        <div className="mb-6 rounded-card border border-terracotta/30 bg-terracotta/10 p-4 font-body text-sm text-terracotta">
          {storageError}
        </div>
      )}

      {bookmarks.length > 0 && (
        <div className="mb-8 flex flex-wrap gap-2">
          {(Object.keys(TYPE_LABELS) as Array<'all' | BookmarkEntityType>).map((t) => {
            const count =
              t === 'all' ? bookmarks.length : bookmarks.filter((b) => b.type === t).length;
            if (t !== 'all' && count === 0) return null;
            return (
              <button
                key={t}
                onClick={() => setFilterType(t)}
                className={`chip ${filterType === t ? 'chip-bronze' : 'hover:border-white/25'}`}
              >
                {TYPE_LABELS[t]} ({count})
              </button>
            );
          })}
        </div>
      )}

      {bookmarks.length === 0 ? (
        <div className="card-editorial flex flex-col items-center justify-center px-6 py-20 text-center">
          <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full border border-bronze/20 bg-charcoal-200/40">
            <Bookmark className="h-8 w-8 text-bronze" />
          </div>
          <h2 className="mb-3 font-heading text-2xl font-medium text-ink">No saved items yet</h2>
          <p className="mb-8 max-w-md font-body text-sm text-ink-muted">
            Save any historical event, biography, or dynasty while reading to build your personal
            reference shelf.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link to="/timeline" className="btn-primary">
              <Clock className="h-4 w-4" /> Explore Timeline
            </Link>
            <Link to="/people" className="btn-secondary">
              Browse Historical Figures
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {visible.map((item) => (
            <div key={`${item.type}-${item.id}`} className="card-editorial flex flex-col justify-between p-5">
              <div>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="chip chip-bronze capitalize text-[11px]">
                    {TYPE_LABELS[item.type]}
                  </span>
                  {item.dateLabel && (
                    <span className="font-numeric text-xs text-bronze">{item.dateLabel}</span>
                  )}
                </div>
                <Link to={item.route} className="block">
                  <h2 className="mb-1.5 font-heading text-xl font-medium leading-tight text-ink hover:text-bronze-light">
                    {item.title}
                  </h2>
                  <p className="line-clamp-2 font-body text-xs text-ink-muted">{item.subtitle}</p>
                </Link>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-white/[0.04] pt-4">
                <Link
                  to={item.route}
                  className="inline-flex items-center gap-1 font-body text-xs font-medium text-bronze"
                >
                  Open Record <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <button
                  onClick={() => removeBookmark(item.id, item.type)}
                  className="font-body text-xs text-ink-muted transition-colors hover:text-terracotta"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default SavedPage;
