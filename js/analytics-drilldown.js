export function withinDays(value, days, now = new Date()) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return false;
  if (days === 'all') return true;
  const cutoff = new Date(now);
  cutoff.setHours(0, 0, 0, 0);
  cutoff.setDate(cutoff.getDate() - (Number(days) - 1));
  return date >= cutoff;
}

export function collectAttempts(records = [], days = 30, now = new Date()) {
  return records.flatMap(record => (record.history || [])
    .filter(item => withinDays(item.at, days, now))
    .map(item => ({ questionId: record.questionId, at: item.at, correct: Boolean(item.correct), mode: item.mode || 'study' })));
}

export function buildExamTrend(history = [], days = 90, now = new Date()) {
  return history
    .filter(record => withinDays(record.submittedAt, days, now))
    .map(record => ({
      at: record.submittedAt,
      label: new Date(record.submittedAt).toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' }),
      score: Number(record.result?.percentage) || 0,
      passed: Boolean(record.result?.passed)
    }))
    .sort((a, b) => new Date(a.at) - new Date(b.at));
}

export function groupPerformance(attempts = [], questionMap = new Map(), key = 'subjectId') {
  const rows = new Map();
  attempts.forEach(attempt => {
    const question = questionMap.get(attempt.questionId);
    const id = question?.[key];
    if (!id) return;
    const row = rows.get(id) || { id, total: 0, correct: 0 };
    row.total += 1;
    row.correct += attempt.correct ? 1 : 0;
    rows.set(id, row);
  });
  return [...rows.values()].map(row => ({ ...row, score: row.total ? Math.round((row.correct / row.total) * 100) : 0 }));
}

export function toAnalyticsCsv({ attempts = [], exams = [], questionMap = new Map() } = {}) {
  const escape = value => `"${String(value ?? '').replaceAll('"', '""')}"`;
  const lines = [['type','date','questionId','subjectId','chapterId','mode','correct','score','passed']];
  attempts.forEach(row => {
    const question = questionMap.get(row.questionId) || {};
    lines.push(['attempt', row.at, row.questionId, question.subjectId || '', question.chapterId || '', row.mode, row.correct, '', '']);
  });
  exams.forEach(row => lines.push(['exam', row.at, '', '', '', 'exam', '', row.score, row.passed]));
  return lines.map(line => line.map(escape).join(',')).join('\n');
}
