import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTrendSeries, buildMasteryDistribution, buildWeakAreaRanking, buildSubjectComparison, percentage } from '../js/analytics-visualization.js';

test('percentage handles empty totals and rounds values', () => {
  assert.equal(percentage(0, 0), 0);
  assert.equal(percentage(2, 3), 67);
});

test('trend series returns one row per requested day', () => {
  const activity = new Map([['2026-07-22', 4]]);
  const rows = buildTrendSeries(activity, 3, new Date('2026-07-22T12:00:00'));
  assert.deepEqual(rows.map(row => row.key), ['2026-07-20', '2026-07-21', '2026-07-22']);
  assert.deepEqual(rows.map(row => row.count), [0, 0, 4]);
});

test('mastery distribution groups records into four buckets', () => {
  const rows = buildMasteryDistribution([{ mastery: 10 }, { mastery: 45 }, { mastery: 70 }, { mastery: 95 }]);
  assert.deepEqual(rows.map(row => row.count), [1, 1, 1, 1]);
});

test('weak area ranking sorts by lowest score', () => {
  const stats = new Map([
    ['A', { total: 10, correct: 8 }],
    ['B', { total: 10, correct: 3 }]
  ]);
  const rows = buildWeakAreaRanking(stats, id => ({ name: { ko: id } }));
  assert.equal(rows[0].id, 'B');
  assert.equal(rows[0].score, 30);
});

test('subject comparison preserves totals and score', () => {
  const stats = new Map([['LAW', { total: 5, correct: 4 }]]);
  const rows = buildSubjectComparison(stats, () => ({ name: { ko: '항공법규' } }));
  assert.deepEqual(rows[0], { id: 'LAW', name: '항공법규', total: 5, correct: 4, score: 80 });
});
