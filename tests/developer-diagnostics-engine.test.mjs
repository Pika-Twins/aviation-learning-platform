import test from 'node:test';
import assert from 'node:assert/strict';
import { isJson, summarizeNavigation, buildHealthSummary } from '../js/developer-diagnostics-engine.js';

test('detects valid JSON values', () => {
  assert.equal(isJson('{"ok":true}'), true);
  assert.equal(isJson('not-json'), false);
});

test('normalizes navigation timing values', () => {
  const result = summarizeNavigation({ type: 'reload', domInteractive: 123.6, domContentLoadedEventEnd: 210.2, loadEventEnd: 350.8, transferSize: 1024, decodedBodySize: 2048 });
  assert.deepEqual(result, { available: true, type: 'reload', domInteractiveMs: 124, domContentLoadedMs: 210, loadMs: 351, transferBytes: 1024, decodedBytes: 2048 });
});

test('reports runtime warnings without failing diagnostics', () => {
  const result = buildHealthSummary({ storage: { bytes: 6_000_000, entries: 4 }, navigation: { available: true, loadMs: 3500 }, cacheCount: 0, serviceWorker: false, online: false });
  assert.equal(result.status, 'warning');
  assert.equal(result.warnings.length, 4);
});
