import test from 'node:test';
import assert from 'node:assert/strict';
import { assessAuthoringQuestion, filterAuthoringWorklist, summarizeAuthoringWorklist } from '../js/content-studio-worklist-filter.js';

const completeQuestion = {
  id: 'FAA-SU6-001',
  learningObjective: 'Identify Class B airspace requirements',
  content: {
    en: { question: 'Which requirement applies?', choices: ['A', 'B', 'C'], explanation: 'Because...' },
    ko: { question: '어떤 요건이 적용되는가?', choices: ['가', '나', '다'], explanation: '해설' }
  },
  answer: { correctChoice: 1 },
  source: { publisher: 'FAA', reference: 'AIM 3-2-3', pdfPage: 12 },
  pedagogy: { conceptId: 'airspace.class-b' },
  media: ['fig-1']
};

test('assesses a complete question as ready', () => {
  const result = assessAuthoringQuestion(completeQuestion);
  assert.equal(result.completionRate, 100);
  assert.equal(result.status, 'ready');
  assert.equal(result.checks.evidence, true);
});

test('review state overrides completion state', () => {
  assert.equal(assessAuthoringQuestion(completeQuestion, { reviewStatus: 'requested' }).status, 'review');
  assert.equal(assessAuthoringQuestion(completeQuestion, { reviewStatus: 'approved' }).status, 'approved');
});

test('marks partial work as draft and supports incomplete filter', () => {
  const partial = { ...completeQuestion, id: 'FAA-SU6-002', content: { en: completeQuestion.content.en, ko: {} } };
  const items = [completeQuestion, partial].map(question => ({ id: question.id, file: 'batch.json', question, assessment: assessAuthoringQuestion(question) }));
  const filtered = filterAuthoringWorklist(items, { status: 'incomplete' });
  assert.deepEqual(filtered.map(item => item.id), ['FAA-SU6-002']);
});

test('filters by text across id and question content', () => {
  const items = [{ id: completeQuestion.id, file: 'batch.json', question: completeQuestion, assessment: assessAuthoringQuestion(completeQuestion) }];
  assert.equal(filterAuthoringWorklist(items, { query: 'class b' }).length, 1);
  assert.equal(filterAuthoringWorklist(items, { query: 'weather radar' }).length, 0);
});

test('summarizes authoring states', () => {
  const items = [
    { assessment: { status: 'ready' } },
    { assessment: { status: 'review' } },
    { assessment: { status: 'review' } }
  ];
  assert.deepEqual(summarizeAuthoringWorklist(items), { total: 3, incomplete: 0, draft: 0, ready: 1, review: 2, approved: 0 });
});
