export function percentage(correct, total) {
  return total ? Math.round((correct / total) * 100) : 0;
}

export function buildTrendSeries(activity, days = 14, now = new Date()) {
  const rows = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = new Date(now);
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - offset);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    rows.push({ key, label: `${date.getMonth() + 1}/${date.getDate()}`, count: Number(activity.get(key) || 0) });
  }
  return rows;
}

export function buildMasteryDistribution(records = []) {
  const buckets = [
    { id: 'very-weak', label: '매우 취약', min: 0, max: 29, count: 0 },
    { id: 'review', label: '복습 필요', min: 30, max: 59, count: 0 },
    { id: 'learning', label: '학습 중', min: 60, max: 79, count: 0 },
    { id: 'mastered', label: '숙달', min: 80, max: 100, count: 0 }
  ];
  records.forEach(record => {
    const value = Math.max(0, Math.min(100, Number(record.mastery) || 0));
    const bucket = buckets.find(item => value >= item.min && value <= item.max);
    if (bucket) bucket.count += 1;
  });
  return buckets;
}

export function buildWeakAreaRanking(chapterStats = new Map(), chapterLookup = () => null, limit = 6) {
  return [...chapterStats.entries()]
    .map(([id, stat]) => {
      const chapter = chapterLookup(id);
      return {
        id,
        name: chapter?.name?.ko || chapter?.name?.en || id,
        total: stat.total,
        correct: stat.correct,
        score: percentage(stat.correct, stat.total),
        weakness: 100 - percentage(stat.correct, stat.total)
      };
    })
    .filter(row => row.total > 0)
    .sort((a, b) => b.weakness - a.weakness || b.total - a.total)
    .slice(0, limit);
}

export function buildSubjectComparison(subjectStats = new Map(), subjectLookup = () => null) {
  return [...subjectStats.entries()]
    .map(([id, stat]) => {
      const subject = subjectLookup(id);
      return {
        id,
        name: subject?.name?.ko || subject?.name?.en || id,
        total: stat.total,
        correct: stat.correct,
        score: percentage(stat.correct, stat.total)
      };
    })
    .filter(row => row.total > 0)
    .sort((a, b) => b.total - a.total || b.score - a.score);
}
