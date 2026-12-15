import { useEffect } from 'react';

const DEFAULT_TITLE = 'BharatVerse — Digital Archive of Indian History';
const DEFAULT_DESCRIPTION =
  'Explore the history of the Indian subcontinent across millennia through verified chronologies, historical figures, dynasties, places, and primary evidence.';

function setMeta(selector: string, attribute: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attribute, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function buildCanonicalUrl(pathname: string, origin = 'https://bharatverse.org'): string {
  const cleanPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  const normalized = cleanPath.length > 1 ? cleanPath.replace(/\/+$/, '') : '/';
  return `${origin.replace(/\/+$/, '')}${normalized}`;
}

export function usePageMetadata(title?: string, description?: string) {
  useEffect(() => {
    const fullTitle = title ? `${title} | BharatVerse` : DEFAULT_TITLE;
    const desc = description?.trim() || DEFAULT_DESCRIPTION;
    const canonicalUrl = buildCanonicalUrl(window.location.pathname, window.location.origin);

    document.title = fullTitle;
    setMeta('meta[name="description"]', 'name', 'description', desc);
    setMeta('meta[property="og:title"]', 'property', 'og:title', fullTitle);
    setMeta('meta[property="og:description"]', 'property', 'og:description', desc);
    setMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
    setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', fullTitle);
    setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', desc);

    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;
  }, [title, description]);
}
