const normalize = value => String(value ?? '').toLowerCase().replace(/\s+/g, ' ').trim();

export function mediaSearchText(asset = {}) {
  return normalize([
    asset.id,
    asset.type,
    asset.status,
    asset.title?.en,
    asset.title?.ko,
    asset.source?.publisher,
    asset.source?.edition,
    asset.source?.figure,
    ...(asset.usage?.questionIds || []),
    ...(asset.usage?.conceptIds || [])
  ].filter(Boolean).join(' '));
}

export function filterMediaAssets(assets = [], { query = '', type = 'all', status = 'all' } = {}) {
  const normalizedQuery = normalize(query);
  return assets.filter(asset => {
    if (type !== 'all' && asset.type !== type) return false;
    if (status !== 'all' && asset.status !== status) return false;
    return !normalizedQuery || mediaSearchText(asset).includes(normalizedQuery);
  });
}

export function mediaStatusLabel(status, language = 'ko') {
  const labels = {
    ready: { ko: '사용 가능', en: 'Ready' },
    'pending-extraction': { ko: '추출 대기', en: 'Pending extraction' },
    draft: { ko: '초안', en: 'Draft' }
  };
  return labels[status]?.[language] || status || '-';
}
