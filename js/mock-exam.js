export const APP_VERSION = '0.4.0';
export const MOCK_EXAM_PASS_PERCENT = 70;
export const ACTIVE_EXAM_STORAGE_KEY = 'alp-v0.4-active-mock-exam';
export const EXAM_HISTORY_STORAGE_KEY = 'alp-v0.4-mock-exam-history';
export const MAX_EXAM_HISTORY = 50;

export function createMockExamSession({ questionIds, settings = {}, startedAt = new Date().toISOString(), now = Date.now() }) {
  const normalizedSettings = {
    questionCount: questionIds.length,
    durationMinutes: 120,
    passPercent: MOCK_EXAM_PASS_PERCENT,
    ...settings
  };

  return {
    id: `mock-${now}`,
    status: 'active',
    questionIds: [...questionIds],
    currentIndex: 0,
    startedAt,
    submittedAt: null,
    elapsedSeconds: 0,
    settings: normalizedSettings,
    answers: {},
    flags: []
  };
}

export function saveActiveExam(storage, session) {
  if (!session || session.status === 'submitted') return;
  storage.setItem(ACTIVE_EXAM_STORAGE_KEY, JSON.stringify({ ...session, updatedAt: new Date().toISOString() }));
}

export function loadActiveExam(storage) {
  try {
    const session = JSON.parse(storage.getItem(ACTIVE_EXAM_STORAGE_KEY));
    return session?.status === 'active' ? session : null;
  } catch {
    return null;
  }
}

export function clearActiveExam(storage) {
  storage.removeItem(ACTIVE_EXAM_STORAGE_KEY);
}

export function loadExamHistory(storage) {
  try {
    const history = JSON.parse(storage.getItem(EXAM_HISTORY_STORAGE_KEY));
    return Array.isArray(history) ? history : [];
  } catch {
    return [];
  }
}

export function saveExamHistory(storage, result, maxHistory = MAX_EXAM_HISTORY) {
  const history = [result, ...loadExamHistory(storage)].slice(0, maxHistory);
  storage.setItem(EXAM_HISTORY_STORAGE_KEY, JSON.stringify(history));
  return history;
}

export function calculateMockExamResult(session, questionsById, submittedAt = new Date().toISOString()) {
  const answers = session.answers || {};
  const flags = session.flags || [];
  const wrongQuestionIds = [];
  let correct = 0;

  for (const questionId of session.questionIds) {
    const question = questionsById.get ? questionsById.get(questionId) : questionsById[questionId];
    const selected = answers[questionId]?.selected;
    if (Number.isInteger(selected) && question && selected === question.answer) correct += 1;
    else wrongQuestionIds.push(questionId);
  }

  const total = session.questionIds.length;
  const score = { correct, total };
  const percentage = total ? Math.round((correct / total) * 100) : 0;
  const passPercent = session.settings?.passPercent ?? MOCK_EXAM_PASS_PERCENT;

  return {
    id: session.id,
    status: 'submitted',
    startedAt: session.startedAt,
    submittedAt,
    elapsedSeconds: session.elapsedSeconds || 0,
    settings: { ...session.settings, passPercent },
    score,
    percentage,
    passed: percentage >= passPercent,
    answers: structuredClone(answers),
    flags: [...flags],
    wrongQuestionIds
  };
}

export function submitMockExam(storage, session, questionsById, submittedAt = new Date().toISOString()) {
  const result = calculateMockExamResult(session, questionsById, submittedAt);
  saveExamHistory(storage, result);
  clearActiveExam(storage);
  session.status = 'submitted';
  return result;
}

export function attachMockExamBeforeUnload(win, getSession) {
  win.addEventListener('beforeunload', () => {
    const session = getSession();
    if (session && session.status !== 'submitted') saveActiveExam(win.localStorage, session);
  });
}
