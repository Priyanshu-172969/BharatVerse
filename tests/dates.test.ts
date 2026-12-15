import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addHistoricalYears,
  formatCentury,
  formatDateRange,
  formatYear,
  fromLinearYear,
  generateAxisTicks,
  getTimelineScaleConfig,
  historicalYearSpan,
  parsePeriodRange,
  toLinearYear,
} from '../src/lib/dates';

test('formatYear handles BCE, CE, uncertain, and never emits 0 CE', () => {
  assert.equal(formatYear(-261), '261 BCE');
  assert.equal(formatYear(499), '499 CE');
  assert.equal(formatYear(-1), '1 BCE');
  assert.equal(formatYear(1), '1 CE');
  assert.equal(formatYear(0), 'Date uncertain');
  assert.equal(formatYear(null), 'Date uncertain');
  assert.equal(formatYear(-350, { approximate: true }), 'c. 350 BCE');
});

test('linear coordinate mapping eliminates year zero', () => {
  assert.equal(toLinearYear(-1), -1);
  assert.equal(toLinearYear(1), 0);
  assert.equal(fromLinearYear(-1), -1);
  assert.equal(fromLinearYear(0), 1);
  assert.equal(historicalYearSpan(-1, 1), 1);
  assert.equal(addHistoricalYears(-1, 1), 1);
  assert.equal(addHistoricalYears(1, -1), -1);
});

test('formatDateRange handles intra-era, cross-era, and approximate ranges', () => {
  assert.equal(formatDateRange(-321, -185), '321 – 185 BCE');
  assert.equal(formatDateRange(1526, 1857), '1526 – 1857 CE');
  assert.equal(formatDateRange(-230, 220), '230 BCE – 220 CE');
  assert.equal(formatDateRange(-2600, -1900, { approximate: true }), 'c. 2600 – 1900 BCE');
  assert.equal(formatDateRange(null, null), 'Date uncertain');
});

test('formatCentury produces accurate ordinal centuries', () => {
  assert.equal(formatCentury(-261), '3rd century BCE');
  assert.equal(formatCentury(499), '5th century CE');
  assert.equal(formatCentury(1010), '11th century CE');
  assert.equal(formatCentury(1947), '20th century CE');
});

test('parsePeriodRange parses historical dynasty strings cleanly', () => {
  assert.deepEqual(parsePeriodRange('321 - 185 BCE'), {
    startYear: -321,
    endYear: -185,
    approximate: false,
  });
  assert.deepEqual(parsePeriodRange('230 BCE - 220 CE'), {
    startYear: -230,
    endYear: 220,
    approximate: false,
  });
  assert.deepEqual(parsePeriodRange('14th - 18th century'), {
    startYear: 1301,
    endYear: 1800,
    approximate: true,
  });
});

test('generateAxisTicks never emits year zero', () => {
  const ticks = generateAxisTicks(-500, 500, 100);
  assert.equal(ticks.includes(0), false);
  assert.equal(ticks.includes(-500), true);
  assert.equal(ticks.includes(500), true);
  assert.equal(ticks.includes(1), true);
});

test('getTimelineScaleConfig adapts tick steps to zoom span', () => {
  assert.equal(getTimelineScaleConfig(5200).majorStep, 1000);
  assert.equal(getTimelineScaleConfig(2500).majorStep, 500);
  assert.equal(getTimelineScaleConfig(800).majorStep, 100);
  assert.equal(getTimelineScaleConfig(200).majorStep, 20);
  assert.equal(getTimelineScaleConfig(40).majorStep, 5);
});
