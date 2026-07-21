import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createGoldenStudyState,
  loadGoldenStudyState,
  saveGoldenStudyState,
  setGoldenAnswer,
  toggleGoldenFavorite
} from '../js/golden-study-state.js';

class MemoryStorage {
  constructor(){ this.map = new Map(); }
  getItem(key){ return this.map.has(key) ? this.map.get(key) : null; }
  setItem(key, value){ this.map.set(key, String(value)); }
}

test('golden study state stores answers, wrong ids and favorites', () => {
  const storage = new MemoryStorage();
  let state = createGoldenStudyState(['Q1','Q2']);
  state = setGoldenAnswer(state, 'Q1', { selected: 0, checked: true, correct: false });
  state = toggleGoldenFavorite(state, 'Q2');
  saveGoldenStudyState(state, storage);

  const restored = loadGoldenStudyState(storage, ['Q1','Q2']);
  assert.equal(restored.answers.Q1.correct, false);
  assert.deepEqual(restored.wrongIds, ['Q1']);
  assert.deepEqual(restored.favoriteIds, ['Q2']);
});

test('correct retry removes a question from wrong ids', () => {
  let state = createGoldenStudyState(['Q1']);
  state = setGoldenAnswer(state, 'Q1', { selected: 0, checked: true, correct: false });
  state = setGoldenAnswer(state, 'Q1', { selected: 1, checked: true, correct: true });
  assert.deepEqual(state.wrongIds, []);
});

test('restore removes ids that no longer exist in the dataset', () => {
  const storage = new MemoryStorage();
  saveGoldenStudyState({
    ...createGoldenStudyState(['Q1','OLD']),
    currentIndex: 10,
    wrongIds: ['OLD'],
    favoriteIds: ['Q1','OLD'],
    answers: { OLD: { checked: true } }
  }, storage);
  const restored = loadGoldenStudyState(storage, ['Q1']);
  assert.equal(restored.currentIndex, 0);
  assert.deepEqual(restored.wrongIds, []);
  assert.deepEqual(restored.favoriteIds, ['Q1']);
  assert.deepEqual(restored.answers, {});
});
