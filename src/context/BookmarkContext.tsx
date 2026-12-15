import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { formatYear } from '../lib/dates';

export type BookmarkEntityType =
  | 'event'
  | 'personality'
  | 'dynasty'
  | 'place'
  | 'era'
  | 'collection';

export interface Bookmark {
  id: string;
  type: BookmarkEntityType;
  title: string;
  subtitle: string;
  dateLabel: string;
  route: string;
  addedAt: number;
}

export type NewBookmarkInput = {
  id: string;
  type?: BookmarkEntityType;
  title: string;
  subtitle?: string;
  dateLabel?: string;
  route?: string;
  category?: string;
  year?: number;
};

interface BookmarkContextValue {
  bookmarks: Bookmark[];
  storageError: string | null;
  isBookmarked: (id: string, type?: BookmarkEntityType) => boolean;
  toggleBookmark: (item: NewBookmarkInput) => boolean;
  removeBookmark: (id: string, type?: BookmarkEntityType) => void;
  clearBookmarks: () => void;
}

const BookmarkContext = createContext<BookmarkContextValue | undefined>(undefined);

const STORAGE_KEY = 'bv-bookmarks';

function normalizeStoredBookmark(raw: unknown): Bookmark | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.id !== 'string' || typeof obj.title !== 'string') return null;

  const type: BookmarkEntityType =
    obj.type === 'personality' ||
    obj.type === 'dynasty' ||
    obj.type === 'place' ||
    obj.type === 'era' ||
    obj.type === 'collection' ||
    obj.type === 'event'
      ? obj.type
      : 'event';

  const subtitle =
    typeof obj.subtitle === 'string'
      ? obj.subtitle
      : typeof obj.category === 'string'
        ? obj.category
        : 'Historical Record';

  const dateLabel =
    typeof obj.dateLabel === 'string'
      ? obj.dateLabel
      : typeof obj.year === 'number'
        ? formatYear(obj.year)
        : '';

  const route =
    typeof obj.route === 'string' && obj.route.startsWith('/')
      ? obj.route
      : `/events/${obj.id}`;

  const addedAt = typeof obj.addedAt === 'number' ? obj.addedAt : Date.now();

  return {
    id: obj.id,
    type,
    title: obj.title,
    subtitle,
    dateLabel,
    route,
    addedAt,
  };
}

export function BookmarkProvider({ children }: { children: ReactNode }) {
  const [storageError, setStorageError] = useState<string | null>(null);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (!stored) return [];
      const parsed: unknown = JSON.parse(stored);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .map(normalizeStoredBookmark)
        .filter((item): item is Bookmark => item !== null);
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(bookmarks));
      setStorageError(null);
    } catch {
      setStorageError('Unable to persist saved items to local browser storage.');
    }
  }, [bookmarks]);

  const isBookmarked = useCallback(
    (id: string, type?: BookmarkEntityType) =>
      bookmarks.some((b) => b.id === id && (!type || b.type === type)),
    [bookmarks],
  );

  const toggleBookmark = useCallback((item: NewBookmarkInput): boolean => {
    const itemType: BookmarkEntityType = item.type ?? 'event';
    let added = false;
    setBookmarks((prev) => {
      const exists = prev.some((b) => b.id === item.id && b.type === itemType);
      if (exists) {
        added = false;
        return prev.filter((b) => !(b.id === item.id && b.type === itemType));
      }
      added = true;
      const normalized: Bookmark = {
        id: item.id,
        type: itemType,
        title: item.title,
        subtitle: item.subtitle ?? item.category ?? 'Historical Record',
        dateLabel:
          item.dateLabel ??
          (typeof item.year === 'number' ? formatYear(item.year) : ''),
        route: item.route ?? `/events/${item.id}`,
        addedAt: Date.now(),
      };
      return [normalized, ...prev];
    });
    return added;
  }, []);

  const removeBookmark = useCallback((id: string, type?: BookmarkEntityType) => {
    setBookmarks((prev) =>
      prev.filter((b) => !(b.id === id && (!type || b.type === type))),
    );
  }, []);

  const clearBookmarks = useCallback(() => {
    setBookmarks([]);
  }, []);

  return (
    <BookmarkContext.Provider
      value={{
        bookmarks,
        storageError,
        isBookmarked,
        toggleBookmark,
        removeBookmark,
        clearBookmarks,
      }}
    >
      {children}
    </BookmarkContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useBookmarks() {
  const ctx = useContext(BookmarkContext);
  if (!ctx) throw new Error('useBookmarks must be used within BookmarkProvider');
  return ctx;
}
