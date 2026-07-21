import test from 'node:test';
import assert from 'node:assert/strict';
import { buildConceptIndex, normalizeGoldenQuestion, validateGoldenQuestion } from '../js/golden-question-engine.js';

test('normalizes optional golden question metadata', () => {
  const q = normalizeGoldenQuestion({ id: 'Q1', terminology: ['AGL', 'AGL'], pedagogy: { conceptId: 'AIRSPACE' } });
  assert.deepEqual(q.terminology, ['AGL']);
  assert.equal(q.pedagogy.reviewState, 'draft');
  assert.deepEqual(q.pedagogy.relatedQuestions, []);
});

test('validates concept, review state and self references', () => {
  const result = validateGoldenQuestion({ id: 'Q1', content: { en: { choices: ['A','B','C'] } }, pedagogy: { conceptId: 'AIRSPACE', reviewState: 'reviewed', relatedQuestions: ['Q1'] } });
  assert.equal(result.valid, false);
  assert.ok(result.errors.includes('relatedQuestions.self'));
});

test('builds concept question index', () => {
  const index = buildConceptIndex([
    { id: 'Q1', pedagogy: { conceptId: 'AIRSPACE' } },
    { id: 'Q2', pedagogy: { conceptId: 'AIRSPACE' } }
  ]);
  assert.deepEqual(index.get('AIRSPACE'), ['Q1', 'Q2']);
});
