import test from 'node:test';
import assert from 'node:assert/strict';
import { stageImport, importSummary, mergeStagedQuestions, createBankSnapshot } from '../js/import-preview-engine.js';

const question = (id, text = id) => ({
  id,
  bank: 'ATPL', authority: 'ALP', subjectId: 'MET', chapterId: 'MET-FOG', learningObjective: '',
  difficulty: 2, type: 'single-choice', status: 'draft', tags: [],
  content: {
    ko: { question: text, choices: ['A','B','C','D'], explanation: '해설' },
    en: { question: text, choices: ['A','B','C','D'], explanation: 'Explanation' }
  },
  answer: { correctChoice: 1 }, source: { type: 'test' }, revision: { version: 1, updatedAt: '2026-01-01' }
});

const bank = {
  dataset: { updatedAt: '2026-01-01' },
  subjects: [{ id: 'MET', name: { ko: '기상', en: 'Meteorology' } }],
  chapters: [{ id: 'MET-FOG', subjectId: 'MET', name: { ko: '안개', en: 'Fog' } }],
  questions: [question('MET-001', 'Existing')]
};

test('staging classifies new, duplicate, review and error rows', () => {
  const review = question('MET-002', 'Review');
  review.content.en.explanation = '';
  const invalid = question('MET-003', 'Invalid');
  invalid.content.ko.choices = ['A'];
  const rows = stageImport(bank, [question('MET-004', 'New'), question('MET-001', 'Different'), question('MET-005', 'Existing'), review, invalid]);
  assert.equal(rows[0].classification, 'new');
  assert.equal(rows[1].classification, 'duplicate');
  assert.equal(rows[2].classification, 'duplicate');
  assert.equal(rows[3].classification, 'review');
  assert.equal(rows[4].classification, 'error');
  const summary = importSummary(rows);
  assert.equal(summary.total, 5);
  assert.equal(summary.duplicate, 2);
  assert.equal(summary.error, 1);
});

test('merge adds only selected valid non-duplicates as draft', () => {
  const rows = stageImport(bank, [question('MET-010', 'New one'), question('MET-011', 'New two')]);
  rows[1].selected = false;
  const result = mergeStagedQuestions(bank, rows, { status: 'draft', now: '2026-07-21' });
  assert.equal(result.added, 1);
  assert.equal(result.bank.questions.length, 2);
  assert.equal(result.bank.questions[1].status, 'draft');
  assert.equal(result.bank.questions[1].source.importStatus, 'reviewed-import');
  assert.equal(bank.questions.length, 1);
});

test('snapshot preserves a complete independent copy', () => {
  const snapshot = createBankSnapshot(bank, '2026-07-21T00:00:00Z');
  snapshot.bank.questions[0].id = 'CHANGED';
  assert.equal(bank.questions[0].id, 'MET-001');
  assert.equal(snapshot.type, 'alp-question-bank-snapshot');
});
