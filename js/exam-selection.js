function shuffle(items, random = Math.random) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const target = Math.floor(random() * (index + 1));
    [copy[index], copy[target]] = [copy[target], copy[index]];
  }
  return copy;
}

export function selectExamQuestions({ questions, count, mode = 'random', learningRecords = [], random = Math.random }) {
  const limit = Math.min(Math.max(1, Number(count) || 1), questions.length);
  if (mode !== 'weak') return shuffle(questions, random).slice(0, limit);

  const recordMap = new Map(learningRecords.map(record => [record.questionId, record]));
  const ranked = [...questions].sort((first, second) => {
    const a = recordMap.get(first.id);
    const b = recordMap.get(second.id);
    const aSeen = Boolean(a?.attempts);
    const bSeen = Boolean(b?.attempts);
    if (aSeen !== bSeen) return aSeen ? -1 : 1;
    const aMastery = aSeen ? Number(a.mastery) || 0 : 50;
    const bMastery = bSeen ? Number(b.mastery) || 0 : 50;
    if (aMastery !== bMastery) return aMastery - bMastery;
    const aWrong = Number(a?.wrong) || 0;
    const bWrong = Number(b?.wrong) || 0;
    if (aWrong !== bWrong) return bWrong - aWrong;
    return random() - 0.5;
  });
  return ranked.slice(0, limit);
}
