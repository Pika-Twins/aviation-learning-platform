import test from 'node:test';
import assert from 'node:assert/strict';
import { bulkTransitionReview } from '../js/review-workflow-engine.js';
import { compareQuestionBanks, summarizeComparison } from '../js/version-compare-engine.js';

test('bulk review transition updates each selected question', () => {
  const store = bulkTransitionReview({}, ['Q1','Q2','Q1'], 'in-review', { reviewer: 'QA', note: 'batch' });
  assert.equal(store.Q1.state, 'in-review');
  assert.equal(store.Q2.reviewer, 'QA');
  assert.equal(Object.keys(store).length, 2);
});

test('question bank comparison detects added removed modified and unchanged rows', () => {
  const base = [
    { id:'Q1', status:'draft', content:{ ko:{ question:'A' } } },
    { id:'Q2', status:'draft' },
    { id:'Q3', status:'active' }
  ];
  const current = [
    { id:'Q1', status:'active', content:{ ko:{ question:'A' } } },
    { id:'Q3', status:'active' },
    { id:'Q4', status:'draft' }
  ];
  const rows = compareQuestionBanks(base, current);
  const summary = summarizeComparison(rows);
  assert.deepEqual(summary, { added:1, removed:1, modified:1, unchanged:1 });
  assert.deepEqual(rows.find(row => row.id === 'Q1').fields, ['status']);
});
