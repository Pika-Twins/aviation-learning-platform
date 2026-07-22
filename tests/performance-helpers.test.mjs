import test from 'node:test';
import assert from 'node:assert/strict';
import { createSearchFingerprint, readSearchIndexCache, writeSearchIndexCache } from '../js/search-engine.js';
import { chunkItems } from '../js/list-performance.js';

class MemoryStorage {
  constructor() { this.map = new Map(); }
  getItem(key) { return this.map.has(key) ? this.map.get(key) : null; }
  setItem(key, value) { this.map.set(key, String(value)); }
  removeItem(key) { this.map.delete(key); }
}

test('search fingerprint changes when content size changes', () => {
  const base = { bank: { dataset: { updatedAt: '2026-07-22' }, questions: [{ id: 'Q1' }], subjects: [], chapters: [] }, terminology: [], concepts: [], media: [] };
  const first = createSearchFingerprint(base);
  const second = createSearchFingerprint({ ...base, bank: { ...base.bank, questions: [{ id: 'Q1' }, { id: 'Q2' }] } });
  assert.notEqual(first, second);
});

test('search index cache restores only matching fingerprints', () => {
  const storage = new MemoryStorage();
  const index = [{ type: 'question', id: 'Q1', title: 'Question' }];
  writeSearchIndexCache(storage, 'fingerprint-a', index);
  assert.deepEqual(readSearchIndexCache(storage, 'fingerprint-a'), index);
  assert.equal(readSearchIndexCache(storage, 'fingerprint-b'), null);
});

test('invalid search cache is discarded safely', () => {
  const storage = new MemoryStorage();
  storage.setItem('alp-search-index-v1', '{broken');
  assert.equal(readSearchIndexCache(storage, 'fingerprint-a'), null);
  assert.equal(storage.getItem('alp-search-index-v1'), null);
});

test('large lists are split into stable chunks', () => {
  const items = Array.from({ length: 205 }, (_, index) => index + 1);
  const chunks = chunkItems(items, 80);
  assert.equal(chunks.length, 3);
  assert.equal(chunks[0].length, 80);
  assert.equal(chunks[1].length, 80);
  assert.equal(chunks[2].length, 45);
  assert.deepEqual(chunks.flat(), items);
});
