import test from 'node:test';
import assert from 'node:assert/strict';
import { ExamSession, examStorageKeys } from '../js/exam-session.js';

class MemoryStorage {
  constructor() { this.map = new Map(); }
  getItem(key) { return this.map.has(key) ? this.map.get(key) : null; }
  setItem(key, value) { this.map.set(key, String(value)); }
  removeItem(key) { this.map.delete(key); }
}

const questions = [
  { id: 'Q-1', answer: { correctChoice: 1 } },
  { id: 'Q-2', answer: { correctChoice: 0 } }
];

test('active exam saves and restores without becoming history', () => {
  const storage = new MemoryStorage();
  const session = new ExamSession({ questions, settings: { passPercent: 70 }, durationSeconds: 600, now: 1000 });
  session.answer('Q-1', 1);
  session.save(storage);
  const restored = ExamSession.restore(storage);
  assert.equal(restored.answers['Q-1'].selected, 1);
  assert.equal(ExamSession.history(storage).length, 0);
});

test('submission scores unanswered questions and separates completed history', () => {
  const storage = new MemoryStorage();
  const session = new ExamSession({ questions, settings: { passPercent: 50 }, durationSeconds: 600, now: 1000 });
  session.answer('Q-1', 1);
  session.toggleFlag('Q-2');
  session.save(storage);
  const record = session.submit({ storage, now: 121000, reason: 'manual' });
  assert.equal(record.result.correctCount, 1);
  assert.equal(record.result.unansweredCount, 1);
  assert.equal(record.result.percentage, 50);
  assert.equal(record.result.passed, true);
  assert.deepEqual(record.flagged, ['Q-2']);
  assert.equal(storage.getItem(examStorageKeys.active), null);
  assert.equal(ExamSession.restore(storage), null);
  assert.equal(ExamSession.history(storage).length, 1);
});

test('remaining time reaches zero and elapsed time is capped at duration', () => {
  const session = new ExamSession({ questions, settings: {}, durationSeconds: 60, now: 1000 });
  assert.equal(session.remainingSeconds(31000), 30);
  assert.equal(session.remainingSeconds(70000), 0);
  assert.equal(session.results(70000).elapsedSeconds, 60);
});
