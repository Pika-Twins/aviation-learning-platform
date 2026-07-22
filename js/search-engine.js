const normalize = value => String(value ?? '').normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();

const scoreText = (query, fields) => {
  const q = normalize(query);
  if (!q) return 0;
  let score = 0;
  fields.filter(Boolean).forEach((field, index) => {
    const text = normalize(field);
    if (text === q) score = Math.max(score, 120 - index);
    else if (text.startsWith(q)) score = Math.max(score, 90 - index);
    else if (text.includes(q)) score = Math.max(score, 55 - index);
    q.split(' ').filter(Boolean).forEach(token => {
      if (text.includes(token)) score += Math.max(1, 8 - index);
    });
  });
  return score;
};

export function createSearchFingerprint({ bank = {}, terminology = [], concepts = [], media = [] } = {}) {
  const values = [
    bank.dataset?.updatedAt || '',
    bank.questions?.length || 0,
    bank.subjects?.length || 0,
    bank.chapters?.length || 0,
    terminology.length,
    concepts.length,
    media.length,
    bank.questions?.at(-1)?.id || '',
    terminology.at(-1)?.id || '',
    concepts.at(-1)?.id || '',
    media.at(-1)?.id || ''
  ];
  return values.join('|');
}

export function readSearchIndexCache(storage, fingerprint, key = 'alp-search-index-v1') {
  if (!storage || !fingerprint) return null;
  try {
    const parsed = JSON.parse(storage.getItem(key) || 'null');
    return parsed?.fingerprint === fingerprint && Array.isArray(parsed.index) ? parsed.index : null;
  } catch {
    storage.removeItem?.(key);
    return null;
  }
}

export function writeSearchIndexCache(storage, fingerprint, index, key = 'alp-search-index-v1') {
  if (!storage || !fingerprint || !Array.isArray(index)) return index;
  try {
    storage.setItem(key, JSON.stringify({ fingerprint, index, savedAt: new Date().toISOString() }));
  } catch {
    // Search remains available even if browser storage is full or unavailable.
  }
  return index;
}

export function buildSearchIndex({ bank = {}, terminology = [], concepts = [], media = [] } = {}) {
  const subjectMap = new Map((bank.subjects || []).map(item => [item.id, item]));
  const chapterMap = new Map((bank.chapters || []).map(item => [item.id, item]));
  const rows = [];

  (bank.questions || []).forEach(question => {
    const subject = subjectMap.get(question.subjectId);
    const chapter = chapterMap.get(question.chapterId);
    rows.push({
      type: 'question', id: question.id,
      title: question.content?.ko?.question || question.content?.en?.question || question.id,
      subtitle: `${subject?.name?.ko || question.subjectId} · ${chapter?.name?.ko || question.chapterId}`,
      keywords: [question.id, question.content?.en?.question, ...(question.tags || []), ...(question.terminology || []), question.source?.reference],
      href: question.tags?.includes('golden-airspace') ? `airspace-preview.html?question=${encodeURIComponent(question.id)}` : `index.html?search=${encodeURIComponent(question.id)}`
    });
  });

  terminology.forEach(term => rows.push({
    type: 'term', id: term.id,
    title: `${term.abbreviation || term.id} — ${term.english || ''}`,
    subtitle: term.korean?.recommended || '',
    keywords: [term.korean?.sourceTranslation, ...(term.korean?.alternatives || []), ...(term.aliases || []), ...(term.tags || [])],
    href: `glossary.html?term=${encodeURIComponent(term.id)}`
  }));

  concepts.forEach(concept => rows.push({
    type: 'concept', id: concept.id,
    title: concept.title?.ko || concept.title?.en || concept.id,
    subtitle: concept.summary?.ko || concept.summary?.en || 'Concept',
    keywords: [concept.title?.en, ...(concept.terminology || []), ...(concept.questionIds || [])],
    href: concept.id?.includes('AIRSPACE') ? 'airspace-preview.html' : 'dashboard.html'
  }));

  media.forEach(asset => rows.push({
    type: 'media', id: asset.id,
    title: asset.title?.ko || asset.title?.en || asset.id,
    subtitle: asset.source?.figure ? `Figure ${asset.source.figure}` : 'Media',
    keywords: [asset.title?.en, asset.delivery?.alt?.ko, asset.delivery?.alt?.en, ...(asset.usage?.questionIds || [])],
    href: `media.html?asset=${encodeURIComponent(asset.id)}`
  }));

  return rows;
}

export function searchIndex(index, query, { limit = 20, types = null } = {}) {
  const allowed = types ? new Set(types) : null;
  return (index || [])
    .filter(item => !allowed || allowed.has(item.type))
    .map(item => ({ ...item, score: scoreText(query, [item.id, item.title, item.subtitle, ...(item.keywords || [])]) }))
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
    .slice(0, limit);
}
