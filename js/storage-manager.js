const STORAGE_KEYS = Object.freeze({
  study: 'alp-v0.2-state',
  activeExam: 'alp-active-exam-v1',
  examHistory: 'alp-exam-history-v1',
  dashboardSettings: 'alp-dashboard-settings-v1'
});

const BACKUP_VERSION = '1.0.0';

function parseJson(value, fallback = null) {
  try { return value === null ? fallback : JSON.parse(value); } catch { return fallback; }
}

function clone(value) {
  return value == null ? value : JSON.parse(JSON.stringify(value));
}

export function createUnifiedBackup(storage = localStorage) {
  const records = {};
  Object.entries(STORAGE_KEYS).forEach(([name, key]) => {
    const raw = storage.getItem(key);
    records[name] = parseJson(raw, null);
  });
  return {
    app: 'Aviation Learning Platform',
    format: 'alp-unified-backup',
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    records
  };
}

export function downloadUnifiedBackup(storage = localStorage) {
  const payload = createUnifiedBackup(storage);
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `alp-complete-backup-${new Date().toISOString().slice(0, 10)}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
  return payload;
}

export function normalizeBackup(payload) {
  if (!payload || payload.app !== 'Aviation Learning Platform') throw new Error('Invalid ALP backup.');

  if (payload.format === 'alp-unified-backup' && payload.records) {
    return {
      study: clone(payload.records.study),
      activeExam: clone(payload.records.activeExam),
      examHistory: Array.isArray(payload.records.examHistory) ? clone(payload.records.examHistory) : [],
      dashboardSettings: clone(payload.records.dashboardSettings)
    };
  }

  // Backward compatibility with v0.2 study-only backup files.
  if (payload.state) {
    return { study: clone(payload.state), activeExam: null, examHistory: [], dashboardSettings: null };
  }

  throw new Error('Unsupported ALP backup format.');
}

export function restoreUnifiedBackup(payload, storage = localStorage) {
  const records = normalizeBackup(payload);
  const entries = [
    ['study', STORAGE_KEYS.study],
    ['activeExam', STORAGE_KEYS.activeExam],
    ['examHistory', STORAGE_KEYS.examHistory],
    ['dashboardSettings', STORAGE_KEYS.dashboardSettings]
  ];

  entries.forEach(([name, key]) => {
    const value = records[name];
    if (value === null || value === undefined) storage.removeItem(key);
    else storage.setItem(key, JSON.stringify(value));
  });
  return records;
}

export async function restoreUnifiedBackupFile(file, storage = localStorage) {
  if (!file) throw new Error('Backup file is required.');
  return restoreUnifiedBackup(JSON.parse(await file.text()), storage);
}

export function clearAllLearningRecords(storage = localStorage) {
  Object.values(STORAGE_KEYS).forEach(key => storage.removeItem(key));
}

export { STORAGE_KEYS, BACKUP_VERSION };
