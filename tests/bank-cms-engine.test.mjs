import test from 'node:test';
import assert from 'node:assert/strict';
import { filterQuestions, sortQuestions, findDuplicateGroups, bankStatistics, bulkSetStatus } from '../js/bank-cms-engine.js';

const questions = [
  { id:'MET-002', subjectId:'MET', chapterId:'FOG', status:'draft', difficulty:4, tags:['fog'], content:{ko:{question:'안개 기호는?',choices:['a','b','c','d']},en:{question:'Which fog symbol?',choices:['a','b','c','d']}}, revision:{version:1,updatedAt:'2026-07-20'} },
  { id:'MET-001', subjectId:'MET', chapterId:'FOG', status:'active', difficulty:2, tags:['visibility'], content:{ko:{question:'안개 기호는?',choices:['a','b','c','d']},en:{question:'Which fog symbol?',choices:['a','b','c','d']}}, revision:{version:2,updatedAt:'2026-07-21'} },
  { id:'NAV-001', subjectId:'NAV', chapterId:'DR', status:'retired', difficulty:3, tags:['track'], content:{ko:{question:'편류각은?',choices:['1','2','3','4']},en:{question:'What is drift angle?',choices:['1','2','3','4']}}, revision:{version:1,updatedAt:'2026-07-19'} }
];

test('filters and sorts question bank rows', () => {
  const filtered = filterQuestions(questions, { subjectId:'MET', status:'all', chapterId:'all', difficulty:'all', query:'안개' });
  assert.deepEqual(sortQuestions(filtered, 'id-asc').map(q => q.id), ['MET-001','MET-002']);
  assert.equal(sortQuestions(filtered, 'updated-desc')[0].id, 'MET-001');
});

test('detects duplicate bilingual question groups', () => {
  const groups = findDuplicateGroups(questions);
  assert.equal(groups.length, 1);
  assert.deepEqual(groups[0], ['MET-001','MET-002']);
});

test('computes stats and applies immutable bulk status changes', () => {
  const bank = { questions };
  const stats = bankStatistics(bank);
  assert.equal(stats.total, 3);
  assert.equal(stats.byStatus.active, 1);
  assert.equal(stats.duplicateGroups, 1);
  const result = bulkSetStatus(bank, ['MET-002','NAV-001'], 'active', '2026-07-22');
  assert.equal(result.changed, 2);
  assert.equal(result.bank.questions.find(q => q.id === 'MET-002').status, 'active');
  assert.equal(result.bank.questions.find(q => q.id === 'MET-002').revision.version, 2);
  assert.equal(bank.questions.find(q => q.id === 'MET-002').status, 'draft');
});
