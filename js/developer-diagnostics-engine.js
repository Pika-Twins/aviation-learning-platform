export function summarizeStorage(storage = globalThis.localStorage) {
  const rows = [];
  if (!storage) return { entries: 0, bytes: 0, rows };
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    const value = storage.getItem(key) ?? '';
    if (!key?.startsWith('alp-')) continue;
    rows.push({ key, bytes: new Blob([value]).size, json: isJson(value) });
  }
  rows.sort((a, b) => b.bytes - a.bytes || a.key.localeCompare(b.key));
  return { entries: rows.length, bytes: rows.reduce((sum, row) => sum + row.bytes, 0), rows };
}

export function isJson(value) {
  try { JSON.parse(value); return true; } catch { return false; }
}

export function summarizeNavigation(entry = globalThis.performance?.getEntriesByType?.('navigation')?.[0]) {
  if (!entry) return { available: false };
  const round = value => Math.max(0, Math.round(Number(value) || 0));
  return {
    available: true,
    type: entry.type || 'navigate',
    domInteractiveMs: round(entry.domInteractive),
    domContentLoadedMs: round(entry.domContentLoadedEventEnd),
    loadMs: round(entry.loadEventEnd),
    transferBytes: round(entry.transferSize),
    decodedBytes: round(entry.decodedBodySize)
  };
}

export function buildHealthSummary({ storage, navigation, cacheCount = 0, serviceWorker = false, online = true } = {}) {
  const warnings = [];
  if (!serviceWorker) warnings.push('Service Worker가 활성화되지 않았습니다.');
  if (!online) warnings.push('현재 오프라인 상태입니다.');
  if ((storage?.bytes || 0) > 5_000_000) warnings.push('ALP 저장 데이터가 5MB를 초과했습니다.');
  if (navigation?.available && navigation.loadMs > 3000) warnings.push('초기 화면 로딩이 3초를 초과했습니다.');
  return {
    status: warnings.length ? 'warning' : 'healthy',
    warnings,
    metrics: { storageBytes: storage?.bytes || 0, storageEntries: storage?.entries || 0, cacheCount, loadMs: navigation?.loadMs || 0 }
  };
}
