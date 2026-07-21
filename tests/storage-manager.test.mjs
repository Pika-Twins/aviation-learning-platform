import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STORAGE_KEYS,
  createUnifiedBackup,
  normalizeBackup,
  restoreUnifiedBackup,
  clearAllLearningRecords
} from '../js/storage-manager.js';

class MemoryStorage {
  constructor(seed = {}) { this.map = new Map(Object.entries(seed)); }
  getItem(key) { return this.map.has(key) ? this.map.get(key) : null; }
  setItem(key, value) { this.map.set(key, String(value)); }
  removeItem(key) { this.map.delete(key); }
}

test('unified backup includes study, active exam, history, and settings', () => {
  const storage = new MemoryStorage({
    [STORAGE_KEYS.study]: JSON.stringify({ stats: { answered: 4, correct: 3 } }),
    [STORAGE_KEYS.activeExam]: JSON.stringify({ id: 'exam-1', status: 'active' }),
    [STORAGE_KEYS.examHistory]: JSON.stringify([{ id: 'exam-0' }]),
    [STORAGE_KEYS.dashboardSettings]: JSON.stringify({ dailyGoal: 20 })
  });
  const backup = createUnifiedBackup(storage);
  assert.equal(backup.format, 'alp-unified-backup');
  assert.equal(backup.records.study.stats.answered, 4);
  assert.equal(backup.records.activeExam.status, 'active');
  assert.equal(backup.records.examHistory.length, 1);
  assert.equal(backup.records.dashboardSettings.dailyGoal, 20);
});

test('legacy v0.2 backup remains restorable', () => {
  const legacy = normalizeBackup({ app: 'Aviation Learning Platform', state: { wrongIds: ['Q-1'] } });
  assert.deepEqual(legacy.study.wrongIds, ['Q-1']);
  assert.deepEqual(legacy.examHistory, []);
  assert.equal(legacy.activeExam, null);
});

test('restore and clear operate on all ALP storage keys', () => {
  const storage = new MemoryStorage();
  restoreUnifiedBackup({
    app: 'Aviation Learning Platform',
    format: 'alp-unified-backup',
    records: {
      study: { favoriteIds: ['Q-2'] },
      activeExam: null,
      examHistory: [{ id: 'exam-2' }],
      dashboardSettings: { dailyGoal: 42 }
    }
  }, storage);
  assert.equal(JSON.parse(storage.getItem(STORAGE_KEYS.study)).favoriteIds[0], 'Q-2');
  assert.equal(JSON.parse(storage.getItem(STORAGE_KEYS.examHistory))[0].id, 'exam-2');
  assert.equal(JSON.parse(storage.getItem(STORAGE_KEYS.dashboardSettings)).dailyGoal, 42);
  clearAllLearningRecords(storage);
  Object.values(STORAGE_KEYS).forEach(key => assert.equal(storage.getItem(key), null));
});
