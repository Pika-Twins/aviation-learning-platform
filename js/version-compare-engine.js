export const CONTENT_SNAPSHOT_KEY = 'alp-content-snapshots-v1';

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

export function normalizeQuestion(question = {}) {
  return {
    id: question.id || '',
    status: question.status || 'draft',
    subjectId: question.subjectId || '',
    chapterId: question.chapterId || '',
    learningObjective: question.learningObjective || '',
    difficulty: question.difficulty ?? null,
    tags: [...(question.tags || [])],
    answer: clone(question.answer || {}),
    content: clone(question.content || {}),
    revision: clone(question.revision || {})
  };
}

export function questionFingerprint(question = {}) {
  return JSON.stringify(normalizeQuestion(question));
}

export function compareQuestionBanks(baseQuestions = [], currentQuestions = []) {
  const baseMap = new Map(baseQuestions.map(question => [question.id, question]));
  const currentMap = new Map(currentQuestions.map(question => [question.id, question]));
  const ids = [...new Set([...baseMap.keys(), ...currentMap.keys()])].sort();
  return ids.map(id => {
    const before = baseMap.get(id) || null;
    const after = currentMap.get(id) || null;
    const type = !before ? 'added' : !after ? 'removed' : questionFingerprint(before) === questionFingerprint(after) ? 'unchanged' : 'modified';
    return { id, type, before, after, fields: type === 'modified' ? changedFields(before, after) : [] };
  });
}

export function changedFields(before = {}, after = {}) {
  const fields = ['status','subjectId','chapterId','learningObjective','difficulty','tags','answer','content','revision'];
  return fields.filter(field => JSON.stringify(before?.[field] ?? null) !== JSON.stringify(after?.[field] ?? null));
}

export function summarizeComparison(rows = []) {
  return rows.reduce((summary, row) => {
    summary[row.type] += 1;
    return summary;
  }, { added: 0, removed: 0, modified: 0, unchanged: 0 });
}

export function readSnapshots(storage = localStorage) {
  try {
    const value = JSON.parse(storage.getItem(CONTENT_SNAPSHOT_KEY) || '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

export function saveSnapshot(bank, { label = '', at = new Date().toISOString(), storage = localStorage } = {}) {
  const snapshots = readSnapshots(storage);
  const snapshot = {
    id: `snapshot-${Date.parse(at) || Date.now()}`,
    label: String(label || `Snapshot ${new Date(at).toLocaleString()}`),
    at,
    questions: clone(bank?.questions || [])
  };
  const next = [snapshot, ...snapshots].slice(0, 20);
  storage.setItem(CONTENT_SNAPSHOT_KEY, JSON.stringify(next));
  return snapshot;
}
