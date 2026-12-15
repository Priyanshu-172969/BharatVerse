import test from 'node:test';
import assert from 'node:assert/strict';
import { orderByIdList } from '../src/lib/queryHelpers';
import { dedupeSearchResults, scoreMatch, type UnifiedSearchResult } from '../src/lib/searchHelpers';
import { buildCanonicalUrl } from '../src/lib/seo';
import { formatDateRange, formatYear } from '../src/lib/dates';

test('orderByIdList preserves curated collection order for events, personalities, and dynasties without duplicates', () => {
  const rows = [
    { id: 'p3', name: 'Chanakya' },
    { id: 'p1', name: 'Chandragupta Maurya' },
    { id: 'p2', name: 'Ashoka the Great' },
  ];
  const ordered = orderByIdList(['p1', 'p3', 'p1', 'p2', 'missing-id'], rows);
  assert.deepEqual(
    ordered.map((r) => r.id),
    ['p1', 'p3', 'p2'],
  );
});

test('search scoring prioritizes canonical matches and supports alternate names / search aliases', () => {
  const canonicalExact = scoreMatch('Chanakya', 'chanakya', ['Kautilya', 'Vishnugupta']);
  const aliasExact = scoreMatch('Chanakya', 'kautilya', ['Kautilya', 'Vishnugupta']);
  const aliasPartial = scoreMatch('Chanakya', 'vishnu', ['Kautilya', 'Vishnugupta']);

  assert.equal(canonicalExact, 100);
  assert.equal(aliasExact, 80);
  assert.equal(aliasPartial, 70);
});

test('dedupeSearchResults collapses duplicate canonical IDs across queries keeping highest score', () => {
  const sample: UnifiedSearchResult[] = [
    {
      id: 'p1',
      slug: 'chandragupta-maurya',
      title: 'Chandragupta Maurya',
      subtitle: 'Emperor',
      dateLabel: '321 BCE',
      preview: 'Founder of Mauryan Empire.',
      type: 'personality',
      route: '/people/chandragupta-maurya',
      score: 60,
    },
    {
      id: 'p1',
      slug: 'chandragupta-maurya',
      title: 'Chandragupta Maurya',
      subtitle: 'Emperor',
      dateLabel: '321 BCE',
      preview: 'Founder of Mauryan Empire.',
      type: 'personality',
      route: '/people/chandragupta-maurya',
      score: 100,
    },
    {
      id: 'e4',
      slug: 'founding-of-mauryan-empire',
      title: 'Founding of Mauryan Empire',
      subtitle: 'Polity',
      dateLabel: '321 BCE',
      preview: 'Pataliputra.',
      type: 'event',
      route: '/events/founding-of-mauryan-empire',
      score: 85,
    },
  ];
  const deduped = dedupeSearchResults(sample);
  assert.equal(deduped.length, 2);
  assert.equal(deduped[0].score, 100);
});

test('buildCanonicalUrl strips selection, search, and tracking query parameters', () => {
  assert.equal(buildCanonicalUrl('/people/', 'https://bharatverse.org'), 'https://bharatverse.org/people');
  assert.equal(buildCanonicalUrl('/', 'https://bharatverse.org'), 'https://bharatverse.org/');
  assert.equal(
    buildCanonicalUrl('/people/ashoka-the-great', 'https://bharatverse.org/'),
    'https://bharatverse.org/people/ashoka-the-great',
  );
});

test('dates utilities handle nullable unknown dates and display overrides without inventing 1 BCE', () => {
  assert.equal(formatYear(null), 'Date uncertain');
  assert.equal(formatYear(0), 'Date uncertain');
  assert.equal(formatDateRange(null, null, { displayOverride: 'c. 3rd millennium BCE' }), 'c. 3rd millennium BCE');
  assert.equal(formatDateRange(-1, null), '1 BCE');
});
