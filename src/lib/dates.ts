/**
 * Historical date utilities for BharatVerse.
 *
 * Implements a strict BCE/CE calendar with NO historical year zero:
 *   ... -> 2 BCE (-2) -> 1 BCE (-1) -> 1 CE (1) -> 2 CE (2) ...
 *
 * Internally, linear timeline coordinates map year `y > 0` to `y - 1` so that
 * the interval between 1 BCE (-1) and 1 CE (+1) is exactly 1 year, preventing
 * off-by-one distortions or `0 CE` labels when panning, zooming, or calculating spans.
 */

export type DatePrecision =
  | 'exact_day'
  | 'year'
  | 'approximate_year'
  | 'decade'
  | 'century'
  | 'millennium'
  | 'unknown';

export interface FormatYearOptions {
  approximate?: boolean;
  precision?: DatePrecision | string | null;
}

/** Convert a historical year (no year 0) to a continuous linear coordinate where 1 CE -> 0, 1 BCE -> -1. */
export function toLinearYear(year: number): number {
  if (!Number.isFinite(year) || year === 0) return -1;
  return year > 0 ? year - 1 : year;
}

/** Convert a continuous linear coordinate back to a valid historical year (never 0). */
export function fromLinearYear(linear: number): number {
  const rounded = Math.round(linear);
  return rounded >= 0 ? rounded + 1 : rounded;
}

/** Compute the positive span in years between two historical years (no year 0). */
export function historicalYearSpan(startYear: number, endYear: number): number {
  return Math.abs(toLinearYear(endYear) - toLinearYear(startYear));
}

/** Shift a historical year by `delta` years, skipping year 0. */
export function addHistoricalYears(year: number, delta: number): number {
  return fromLinearYear(toLinearYear(year) + delta);
}

/** Format a single historical year cleanly without ever emitting "0 CE". */
export function formatYear(
  year: number | null | undefined,
  options?: FormatYearOptions,
): string {
  if (year === null || year === undefined || !Number.isFinite(year) || year === 0) {
    return 'Date uncertain';
  }
  const prefix = options?.approximate ? 'c. ' : '';
  if (year < 0) {
    return `${prefix}${Math.abs(Math.trunc(year))} BCE`;
  }
  return `${prefix}${Math.trunc(year)} CE`;
}

/** Format a historical century string for a year (e.g., -261 -> "3rd century BCE"). */
export function formatCentury(year: number): string {
  if (!Number.isFinite(year) || year === 0) return 'Uncertain century';
  const abs = Math.abs(Math.trunc(year));
  const century = Math.ceil(abs / 100);
  const suffix = getOrdinalSuffix(century);
  return `${century}${suffix} century ${year < 0 ? 'BCE' : 'CE'}`;
}

function getOrdinalSuffix(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return 'th';
  switch (n % 10) {
    case 1:
      return 'st';
    case 2:
      return 'nd';
    case 3:
      return 'rd';
    default:
      return 'th';
  }
}

/** Format a year or range of years accurately, preserving era markers and approximation. */
export function formatDateRange(
  startYear: number | null | undefined,
  endYear?: number | null,
  options?: { approximate?: boolean; displayOverride?: string | null },
): string {
  if (options?.displayOverride && options.displayOverride.trim().length > 0) {
    return options.displayOverride.trim();
  }
  if (startYear === null || startYear === undefined || startYear === 0) {
    if (endYear && endYear !== 0) {
      return `until ${formatYear(endYear, { approximate: options?.approximate })}`;
    }
    return 'Date uncertain';
  }
  if (endYear === null || endYear === undefined || endYear === 0 || endYear === startYear) {
    return formatYear(startYear, { approximate: options?.approximate });
  }
  const prefix = options?.approximate ? 'c. ' : '';
  if (startYear < 0 && endYear < 0) {
    return `${prefix}${Math.abs(startYear)} – ${Math.abs(endYear)} BCE`;
  }
  if (startYear > 0 && endYear > 0) {
    return `${prefix}${startYear} – ${endYear} CE`;
  }
  return `${prefix}${formatYear(startYear)} – ${formatYear(endYear)}`;
}

/** Parse a human-readable period string like "321 - 185 BCE" or "230 BCE - 220 CE" into signed years. */
export function parsePeriodRange(
  period: string | null | undefined,
): { startYear: number | null; endYear: number | null; approximate: boolean } {
  if (!period) return { startYear: null, endYear: null, approximate: false };
  const text = period.trim();
  const approximate = /\bc\.|\bapprox|\bcentury/i.test(text);

  // Match century expressions like "12th century - 1832 CE" or "14th - 18th century"
  const explicitNumbers = [...text.matchAll(/(\d+)\s*(BCE|CE|BC|AD)?/gi)].map((m) => ({
    val: parseInt(m[1], 10),
    era: m[2]?.toUpperCase() ?? null,
  }));

  if (explicitNumbers.length === 0) {
    return { startYear: null, endYear: null, approximate };
  }

  // Handle "Nth century" approximations safely only if no explicit years
  if (/century/i.test(text) && !/\b\d{3,4}\b/.test(text)) {
    const isBce = /\bBCE?\b/i.test(text);
    const firstC = explicitNumbers[0].val;
    const lastC = explicitNumbers[explicitNumbers.length - 1].val;
    const startYear = isBce ? -(firstC * 100) : (firstC - 1) * 100 + 1;
    const endYear = isBce ? -((lastC - 1) * 100 + 1) : lastC * 100;
    return {
      startYear: startYear === 0 ? -1 : startYear,
      endYear: endYear === 0 ? 1 : endYear,
      approximate: true,
    };
  }

  const trailingBce = /\bBCE?\b/i.test(text) && !/\bCE\b|\bAD\b/i.test(text);
  const first = explicitNumbers[0];
  const second = explicitNumbers[1];

  const resolveYear = (num: { val: number; era: string | null }, fallbackBce: boolean): number | null => {
    if (!Number.isFinite(num.val) || num.val === 0) return null;
    const isBce = num.era ? num.era.startsWith('BC') : fallbackBce;
    return isBce ? -num.val : num.val;
  };

  if (!second) {
    const y = resolveYear(first, trailingBce);
    return { startYear: y, endYear: y, approximate };
  }

  const secondIsBce = second.era ? second.era.startsWith('BC') : trailingBce;
  const firstIsBce = first.era ? first.era.startsWith('BC') : secondIsBce && first.val >= second.val;

  return {
    startYear: resolveYear(first, firstIsBce),
    endYear: resolveYear(second, secondIsBce),
    approximate,
  };
}

export interface TimelineScaleConfig {
  levelLabel: string;
  majorStep: number;
  minorStep: number;
}

/** Choose sensible major/minor tick intervals for a given visible year span. */
export function getTimelineScaleConfig(visibleSpanYears: number): TimelineScaleConfig {
  if (visibleSpanYears > 4500) {
    return { levelLabel: 'Full Archive Overview', majorStep: 1000, minorStep: 500 };
  }
  if (visibleSpanYears > 1800) {
    return { levelLabel: 'Millennium Scale', majorStep: 500, minorStep: 100 };
  }
  if (visibleSpanYears > 450) {
    return { levelLabel: 'Century Scale', majorStep: 100, minorStep: 25 };
  }
  if (visibleSpanYears > 90) {
    return { levelLabel: 'Decade Scale', majorStep: 20, minorStep: 5 };
  }
  return { levelLabel: 'Detailed Year Scale', majorStep: 5, minorStep: 1 };
}

/** Generate clean chronological tick marks across [minYear, maxYear] without year 0. */
export function generateAxisTicks(
  minYear: number,
  maxYear: number,
  step: number,
): number[] {
  const ticks: number[] = [];
  if (step <= 0) return ticks;

  const startLinear = toLinearYear(minYear);
  const endLinear = toLinearYear(maxYear);

  // Align to clean multiples on historical years
  const firstMultiple = Math.ceil(minYear / step) * step;
  for (let y = firstMultiple; y <= maxYear; y += step) {
    const actual = y === 0 ? 1 : y;
    const lin = toLinearYear(actual);
    if (lin >= startLinear && lin <= endLinear) {
      if (ticks[ticks.length - 1] !== actual) {
        ticks.push(actual);
      }
    }
  }
  return ticks;
}
