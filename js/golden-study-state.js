const STORAGE_KEY = 'alp-golden-airspace-study-v1';

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

export function createGoldenStudyState(questionIds = []) {
  return {
    version: 1,
    questionIds: [...questionIds],
    currentIndex: 0,
    answers: {},
    wrongIds: [],
    favoriteIds: [],
    updatedAt: null
  };
}

export function loadGoldenStudyState(storage = localStorage, questionIds = []) {
  const fallback = createGoldenStudyState(questionIds);
  try {
    const parsed = JSON.parse(storage.getItem(STORAGE_KEY));
    if (!parsed || typeof parsed !== 'object') return fallback;
    const validIds = new Set(questionIds);
    const answers = Object.fromEntries(Object.entries(parsed.answers || {}).filter(([id]) => validIds.has(id)));
    return {
      ...fallback,
      ...parsed,
      questionIds: [...questionIds],
      currentIndex: Math.max(0, Math.min(Number(parsed.currentIndex) || 0, Math.max(0, questionIds.length - 1))),
      answers,
      wrongIds: [...new Set((parsed.wrongIds || []).filter(id => validIds.has(id)))],
      favoriteIds: [...new Set((parsed.favoriteIds || []).filter(id => validIds.has(id)))]
    };
  } catch {
    return fallback;
  }
}

export function saveGoldenStudyState(state, storage = localStorage) {
  const value = { ...clone(state), updatedAt: new Date().toISOString() };
  storage.setItem(STORAGE_KEY, JSON.stringify(value));
  return value;
}

export function setGoldenAnswer(state, questionId, answer) {
  const next = clone(state);
  next.answers[questionId] = { ...answer };
  if (answer.correct) next.wrongIds = next.wrongIds.filter(id => id !== questionId);
  else if (!next.wrongIds.includes(questionId)) next.wrongIds.push(questionId);
  return next;
}

export function toggleGoldenFavorite(state, questionId) {
  const next = clone(state);
  next.favoriteIds = next.favoriteIds.includes(questionId)
    ? next.favoriteIds.filter(id => id !== questionId)
    : [...next.favoriteIds, questionId];
  return next;
}

export const goldenStudyStorageKeys = Object.freeze({ session: STORAGE_KEY });
