import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT_MODES, mergeGoldenAirspace, readContentMode, writeContentMode } from '../js/content-loader.js';

const storage = () => {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)) };
};

const base = {
  schemaVersion: '1.0.0',
  dataset: { id: 'base' },
  subjects: [{ id: 'MET', name: { en: 'Meteorology', ko: '항공기상' } }],
  chapters: [{ id: 'MET-CLOUDS', subjectId: 'MET', name: { en: 'Clouds', ko: '구름' } }],
  questions: [{ id: 'BASE-1', status: 'active', tags: [] }]
};

const golden = [{ questions: [{ id: 'FAA-ATP-SU6-001', status: 'draft', tags: ['airspace'] }] }];

test('content mode persists and rejects unknown modes', () => {
  const store = storage();
  assert.equal(readContentMode(store), CONTENT_MODES.BASE);
  assert.equal(writeContentMode(CONTENT_MODES.GOLDEN_AIRSPACE, store), CONTENT_MODES.GOLDEN_AIRSPACE);
  assert.equal(readContentMode(store), CONTENT_MODES.GOLDEN_AIRSPACE);
  assert.equal(writeContentMode('invalid', store), CONTENT_MODES.BASE);
});

test('golden merge adds LAW taxonomy and activates preview questions without mutating inputs', () => {
  const result = mergeGoldenAirspace(base, golden);
  assert.equal(result.questions.length, 2);
  assert.equal(result.questions.find(q => q.id === 'FAA-ATP-SU6-001').status, 'active');
  assert.ok(result.questions.find(q => q.id === 'FAA-ATP-SU6-001').tags.includes('golden-airspace'));
  assert.ok(result.subjects.some(subject => subject.id === 'LAW'));
  assert.ok(result.chapters.some(chapter => chapter.id === 'LAW-AIRSPACE' && chapter.subjectId === 'LAW'));
  assert.equal(golden[0].questions[0].status, 'draft');
  assert.equal(base.questions.length, 1);
});
