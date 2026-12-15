export type SearchResultType = 'event' | 'personality' | 'dynasty' | 'civilization' | 'era' | 'place';

export interface UnifiedSearchResult {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  dateLabel: string;
  preview: string;
  type: SearchResultType;
  route: string;
  score: number;
}

export function escapeIlike(input: string): string {
  return input.replace(/[%_\\,()]/g, ' ').trim();
}

export function scoreMatch(title: string, queryLower: string, aliases: string[] = []): number {
  const t = title.toLowerCase();
  if (t === queryLower) return 100;
  if (t.startsWith(queryLower)) return 85;
  if (aliases.some((a) => a.toLowerCase() === queryLower)) return 80;
  if (aliases.some((a) => a.toLowerCase().startsWith(queryLower))) return 70;
  if (t.includes(queryLower)) return 60;
  if (aliases.some((a) => a.toLowerCase().includes(queryLower))) return 50;
  return 30;
}

export function dedupeSearchResults(items: UnifiedSearchResult[]): UnifiedSearchResult[] {
  const byKey = new Map<string, UnifiedSearchResult>();
  for (const item of items) {
    const key = `${item.type}:${item.id || item.slug}`;
    const existing = byKey.get(key);
    if (!existing || item.score > existing.score) {
      byKey.set(key, item);
    }
  }
  return [...byKey.values()].sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
}
