export function normalizeText(value = '') {
  return String(value).trim().toLowerCase().replace(/\s+/g, ' ');
}

export function questionSearchText(question = {}) {
  return normalizeText([
    question.id,
    question.bank,
    question.authority,
    question.subjectId,
    question.chapterId,
    question.learningObjective,
    question.content?.ko?.question,
    question.content?.en?.question,
    ...(question.tags || [])
  ].filter(Boolean).join(' '));
}

export function filterQuestions(questions = [], filters = {}) {
  const query = normalizeText(filters.query);
  return questions.filter(question => {
    if (filters.subjectId && filters.subjectId !== 'all' && question.subjectId !== filters.subjectId) return false;
    if (filters.chapterId && filters.chapterId !== 'all' && question.chapterId !== filters.chapterId) return false;
    if (filters.status && filters.status !== 'all' && question.status !== filters.status) return false;
    if (filters.difficulty && filters.difficulty !== 'all' && Number(question.difficulty) !== Number(filters.difficulty)) return false;
    if (query && !questionSearchText(question).includes(query)) return false;
    return true;
  });
}

export function sortQuestions(questions = [], sort = 'id-asc') {
  const copy = [...questions];
  const text = value => String(value || '').localeCompare(String(value || ''), undefined, { numeric: true, sensitivity: 'base' });
  const comparators = {
    'id-asc': (a, b) => text(a.id, b.id),
    'id-desc': (a, b) => text(b.id, a.id),
    'updated-desc': (a, b) => text(b.revision?.updatedAt, a.revision?.updatedAt) || text(a.id, b.id),
    'difficulty-desc': (a, b) => Number(b.difficulty || 0) - Number(a.difficulty || 0) || text(a.id, b.id),
    'status-asc': (a, b) => text(a.status, b.status) || text(a.id, b.id)
  };
  return copy.sort(comparators[sort] || comparators['id-asc']);
}

function choiceSignature(question, lang) {
  return (question.content?.[lang]?.choices || []).map(normalizeText).join('|');
}

export function findDuplicateGroups(questions = []) {
  const buckets = new Map();
  questions.forEach(question => {
    const ko = normalizeText(question.content?.ko?.question);
    const en = normalizeText(question.content?.en?.question);
    const keys = [];
    if (ko) keys.push(`ko:${ko}`);
    if (en) keys.push(`en:${en}`);
    if (ko && choiceSignature(question, 'ko')) keys.push(`ko-full:${ko}|${choiceSignature(question, 'ko')}`);
    if (en && choiceSignature(question, 'en')) keys.push(`en-full:${en}|${choiceSignature(question, 'en')}`);
    keys.forEach(key => {
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(question.id);
    });
  });

  const merged = new Map();
  [...buckets.values()].filter(ids => ids.length > 1).forEach(ids => {
    const unique = [...new Set(ids)].sort();
    const signature = unique.join('|');
    merged.set(signature, unique);
  });
  return [...merged.values()].sort((a, b) => b.length - a.length || a[0].localeCompare(b[0]));
}

export function bankStatistics(bank = {}) {
  const questions = bank.questions || [];
  const byStatus = { active: 0, draft: 0, retired: 0 };
  const bySubject = {};
  questions.forEach(question => {
    byStatus[question.status] = (byStatus[question.status] || 0) + 1;
    bySubject[question.subjectId] = (bySubject[question.subjectId] || 0) + 1;
  });
  return {
    total: questions.length,
    byStatus,
    bySubject,
    duplicateGroups: findDuplicateGroups(questions).length,
    missingEnglish: questions.filter(question => !question.content?.en?.question || (question.content?.en?.choices || []).some(choice => !choice)).length,
    missingKorean: questions.filter(question => !question.content?.ko?.question || (question.content?.ko?.choices || []).some(choice => !choice)).length
  };
}

export function bulkSetStatus(bank, ids, status, updatedAt = new Date().toISOString().slice(0, 10)) {
  const allowed = new Set(['active', 'draft', 'retired']);
  if (!allowed.has(status)) throw new Error('Unsupported question status.');
  const selected = new Set(ids);
  let changed = 0;
  const questions = (bank.questions || []).map(question => {
    if (!selected.has(question.id) || question.status === status) return question;
    changed += 1;
    return {
      ...question,
      status,
      revision: {
        version: Number(question.revision?.version || 0) + 1,
        updatedAt
      }
    };
  });
  return { bank: { ...bank, questions }, changed };
}
