import { summarizeStorage, summarizeNavigation, buildHealthSummary } from './developer-diagnostics-engine.js';

const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');
let lastReport = null;

const row = (label, value, code = false) => `<div class="developer-row"><strong>${esc(label)}</strong><span>${code ? `<code>${esc(value)}</code>` : esc(value)}</span></div>`;
const bytes = value => value < 1024 ? `${value} B` : value < 1048576 ? `${(value / 1024).toFixed(1)} KB` : `${(value / 1048576).toFixed(2)} MB`;

async function inspectCaches() {
  if (!('caches' in globalThis)) return { supported: false, names: [], entries: 0 };
  const names = await caches.keys();
  const counts = await Promise.all(names.map(async name => ({ name, count: (await caches.open(name).then(cache => cache.keys())).length })));
  return { supported: true, names: counts, entries: counts.reduce((sum, item) => sum + item.count, 0) };
}

async function inspectRuntime() {
  const registration = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration().catch(() => null) : null;
  const storage = summarizeStorage(localStorage);
  const navigation = summarizeNavigation();
  const cache = await inspectCaches();
  const runtime = {
    online: navigator.onLine,
    userAgent: navigator.userAgent,
    language: navigator.language,
    viewport: `${innerWidth} × ${innerHeight}`,
    serviceWorkerSupported: 'serviceWorker' in navigator,
    serviceWorkerActive: Boolean(registration?.active),
    serviceWorkerScope: registration?.scope || '',
    controlled: Boolean(navigator.serviceWorker?.controller)
  };
  const health = buildHealthSummary({ storage, navigation, cacheCount: cache.names.length, serviceWorker: runtime.serviceWorkerActive, online: runtime.online });
  return { generatedAt: new Date().toISOString(), version: '0.40.0-rc.3', runtime, storage, navigation, cache, health };
}

function render(report) {
  const tone = report.health.status === 'healthy' ? '' : ' warning';
  $('healthSummary').innerHTML = [
    ['상태', report.health.status === 'healthy' ? '정상' : '점검 필요', tone],
    ['ALP 저장소', bytes(report.storage.bytes), ''],
    ['캐시', `${report.cache.names.length}개 / ${report.cache.entries}항목`, ''],
    ['화면 로드', report.navigation.available ? `${report.navigation.loadMs} ms` : '측정 불가', '']
  ].map(([label, value, extra]) => `<article class="developer-metric${extra}"><span>${label}</span><strong>${value}</strong></article>`).join('');
  if (report.health.warnings.length) $('healthSummary').insertAdjacentHTML('afterend', `<div id="developerWarnings" class="developer-warning">${report.health.warnings.map(esc).join('<br>')}</div>`);
  document.getElementById('developerWarnings')?.remove();
  if (report.health.warnings.length) $('healthSummary').insertAdjacentHTML('afterend', `<div id="developerWarnings" class="developer-warning">${report.health.warnings.map(esc).join('<br>')}</div>`);

  $('runtimeDetails').innerHTML = [
    row('온라인', report.runtime.online ? '예' : '아니오'), row('언어', report.runtime.language), row('Viewport', report.runtime.viewport),
    row('Service Worker', report.runtime.serviceWorkerActive ? '활성' : report.runtime.serviceWorkerSupported ? '미활성' : '미지원'),
    row('페이지 제어', report.runtime.controlled ? '예' : '아니오'), row('Scope', report.runtime.serviceWorkerScope || '없음', true), row('User Agent', report.runtime.userAgent)
  ].join('');
  $('performanceDetails').innerHTML = report.navigation.available ? [row('탐색 유형', report.navigation.type),row('DOM Interactive', `${report.navigation.domInteractiveMs} ms`),row('DOMContentLoaded', `${report.navigation.domContentLoadedMs} ms`),row('Load', `${report.navigation.loadMs} ms`),row('Transfer', bytes(report.navigation.transferBytes)),row('Decoded', bytes(report.navigation.decodedBytes))].join('') : '<p class="developer-empty">Navigation Timing 데이터를 사용할 수 없습니다.</p>';
  $('cacheDetails').innerHTML = report.cache.supported && report.cache.names.length ? report.cache.names.map(item => row(item.name, `${item.count}개 항목`, true)).join('') : '<p class="developer-empty">저장된 캐시가 없습니다.</p>';
  $('storageDetails').innerHTML = report.storage.rows.length ? report.storage.rows.map(item => row(item.key, `${bytes(item.bytes)} · ${item.json ? 'JSON' : '텍스트'}`, true)).join('') : '<p class="developer-empty">ALP 저장 데이터가 없습니다.</p>';
}

async function refresh() {
  dispatchEvent(new CustomEvent('alp:loading', { detail: { loading: true, message: '개발자 진단을 실행하는 중입니다.' } }));
  try { lastReport = await inspectRuntime(); render(lastReport); dispatchEvent(new CustomEvent('alp:toast', { detail: { message: '개발자 진단을 완료했습니다.', tone: 'success' } })); }
  finally { dispatchEvent(new CustomEvent('alp:loading', { detail: { loading: false } })); }
}

function exportReport() {
  if (!lastReport) return;
  const blob = new Blob([JSON.stringify(lastReport, null, 2)], { type: 'application/json' });
  const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = `alp-developer-diagnostics-${new Date().toISOString().slice(0,10)}.json`; link.click(); URL.revokeObjectURL(link.href);
}

document.addEventListener('DOMContentLoaded', () => { $('refreshDiagnostics').addEventListener('click', refresh); $('exportDiagnostics').addEventListener('click', exportReport); refresh(); });
