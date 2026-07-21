const DAY_MS = 86400000;

function daysSince(value, now = Date.now()) {
  const timestamp = Date.parse(value || '');
  return Number.isFinite(timestamp) ? Math.max(0, (now - timestamp) / DAY_MS) : 365;
}

export function masteryBand(mastery = 0) {
  if (mastery < 30) return { id: 'very-weak', ko: '매우 취약', en: 'Very Weak' };
  if (mastery < 60) return { id: 'needs-review', ko: '복습 필요', en: 'Needs Review' };
  if (mastery < 80) return { id: 'learning', ko: '학습 중', en: 'Learning' };
  return { id: 'mastered', ko: '숙달', en: 'Mastered' };
}

export function adaptivePriority(record, now = Date.now()) {
  if (!record || !record.attempts) return 120;
  const masteryGap = 100 - Math.max(0, Math.min(100, record.mastery || 0));
  const wrongWeight = Math.min(30, (record.wrong || 0) * 5);
  const staleWeight = Math.min(25, daysSince(record.lastSeen, now) * 1.5);
  const recentWrong = record.lastCorrect === false ? 18 : 0;
  return Math.round(masteryGap + wrongWeight + staleWeight + recentWrong);
}

export function selectAdaptiveQuestions({ questions = [], learningEngine, count = 10, subjectId = 'all', chapterId = 'all', now = Date.now() }) {
  const filtered = questions.filter(question =>
    (subjectId === 'all' || question.subjectId === subjectId) &&
    (chapterId === 'all' || question.chapterId === chapterId)
  );

  return filtered
    .map(question => {
      const record = learningEngine.get(question.id);
      return { question, record, priority: adaptivePriority(record, now) };
    })
    .sort((a, b) => b.priority - a.priority || a.question.id.localeCompare(b.question.id))
    .slice(0, Math.max(1, Math.min(Number(count) || 10, filtered.length)));
}
