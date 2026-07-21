import assert from 'node:assert/strict';
import test from 'node:test';
import { MockExamEngine } from '../js/mock-exam.js';

const questions = [
  { id: 'Q1', subjectId: 'MET', chapterId: 'CLOUDS', difficulty: 1, tags: ['ifr'], answer: { correctChoice: 0 } },
  { id: 'Q2', subjectId: 'MET', chapterId: 'CLOUDS', difficulty: 2, tags: ['vfr'], answer: { correctChoice: 1 } },
  { id: 'Q3', subjectId: 'NAV', chapterId: 'VOR', difficulty: 3, tags: ['ifr'], answer: { correctChoice: 2 } }
];

const fixedNow = () => new Date('2026-07-21T00:00:00.000Z');

test('creates deterministic mock exams with timing metadata', () => {
  const engine = new MockExamEngine(questions, { questionCount: 2, durationMinutes: 45, seed: 'same', now: fixedNow });
  const first = engine.createExam();
  const second = engine.createExam();

  assert.deepEqual(first.questionIds, second.questionIds);
  assert.equal(first.status, 'in-progress');
  assert.equal(first.startedAt, '2026-07-21T00:00:00.000Z');
  assert.equal(first.endsAt, '2026-07-21T00:45:00.000Z');
});

test('filters mock exam pools by subject, difficulty, and tag', () => {
  const engine = new MockExamEngine(questions, { randomize: false, now: fixedNow });
  const exam = engine.createExam({ subjectId: 'MET', difficulty: 2, tag: 'vfr' });

  assert.deepEqual(exam.questionIds, ['Q2']);
});

test('records answers and scores submitted exams', () => {
  const engine = new MockExamEngine(questions, { questionCount: 2, randomize: false, passingScore: 50, now: fixedNow });
  let exam = engine.createExam();

  exam = engine.answerQuestion(exam, 'Q1', 0);
  exam = engine.answerQuestion(exam, 'Q2', 0);
  const submitted = engine.submitExam(exam, new Date('2026-07-21T00:10:00.000Z'));

  assert.equal(submitted.status, 'submitted');
  assert.equal(submitted.result.total, 2);
  assert.equal(submitted.result.answered, 2);
  assert.equal(submitted.result.correct, 1);
  assert.equal(submitted.result.score, 50);
  assert.equal(submitted.result.passed, true);
});

test('calculates remaining time in seconds', () => {
  const engine = new MockExamEngine(questions, { durationMinutes: 1, now: fixedNow });
  const exam = engine.createExam();

  assert.equal(engine.getRemainingSeconds(exam, new Date('2026-07-21T00:00:30.000Z')), 30);
  assert.equal(engine.getRemainingSeconds(exam, new Date('2026-07-21T00:02:00.000Z')), 0);
});
