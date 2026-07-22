const CACHE_NAME = 'alp-v0.39.0';
const APP_SHELL = [
  './', './index.html', './settings.html', './media.html', './figure-editor.html', './validation.html', './review.html', './rc-status.html', './admin.html', './bank.html', './import.html', './exam.html', './dashboard.html', './adaptive.html', './glossary.html', './airspace-preview.html',
  './css/styles.css', './css/theme.css', './css/accessibility.css', './css/ux.css', './css/platform-state.css', './css/rc-status.css', './css/settings.css', './css/media-library.css', './css/figure-editor.css', './css/validation.css', './css/review.css', './css/editor.css', './css/bank.css', './css/import-preview.css', './css/exam.css', './css/dashboard.css', './css/adaptive.css', './css/glossary.css', './css/terminology.css', './css/media-viewer.css', './css/extended-content.css', './css/global-search.css',
  './js/settings-store.js', './js/accessibility-shell.js', './js/ux-shell.js', './js/platform-state-shell.js', './js/danger-action-guard.js', './js/recovery-engine.js', './js/integrity-engine.js', './js/rc-status.js', './js/list-performance.js', './js/theme-bootstrap.js', './js/settings.js', './js/platform-settings-integrations.js', './js/platform-shell.js', './js/media-library-engine.js', './js/media-library.js', './js/figure-editor.js', './js/content-validation-engine.js', './js/content-validation.js', './js/review-workflow-engine.js', './js/version-compare-engine.js', './js/review-workflow.js', './js/content-loader.js', './js/content-bootstrap.js', './js/extended-content-renderer.js', './js/search-engine.js', './js/global-search.js', './js/app.js', './js/app-integrations.js', './js/study-terminology.js', './js/glossary.js', './js/terminology-engine.js', './js/terminology-loader.js', './js/media-viewer.js', './js/airspace-preview.js', './js/golden-study-state.js', './js/editor.js', './js/editor-deeplink.js', './js/bank-cms-engine.js', './js/bank-manager.js', './js/import-preview-engine.js', './js/import-preview.js', './js/question-engine.js',
  './js/exam-engine.js', './js/exam-session.js', './js/exam-integrations.js', './js/exam-selection.js',
  './js/dashboard.js', './js/dashboard-integrations.js', './js/analytics-visualization.js', './js/dashboard-visualizations.js', './js/analytics-drilldown.js', './js/dashboard-drilldown.js', './js/storage-manager.js', './js/learning-engine.js',
  './js/adaptive-engine.js', './js/adaptive-study.js',
  './data/terminology.json', './data/terminology-airspace-extension.json', './data/media-assets.json', './data/concepts/faa-airspace.json', './data/question-schema.json', './data/golden/gleim-atp-su6-airspace-review-01.json', './data/golden/gleim-atp-su6-airspace-review-02.json', './data/golden/gleim-atp-su6-airspace-review-03.json', './data/golden/gleim-atp-su6-airspace-review-04a.json', './data/golden/gleim-atp-su6-airspace-review-04b.json', './manifest.json', './icons/icon-192.png', './icons/icon-512.png'
];
const NETWORK_FIRST = [
  './data/questions.json', './data/terminology.json', './data/terminology-airspace-extension.json', './data/media-assets.json', './data/concepts/faa-airspace.json', './data/golden/gleim-atp-su6-airspace-review-01.json', './data/golden/gleim-atp-su6-airspace-review-02.json', './data/golden/gleim-atp-su6-airspace-review-03.json', './data/golden/gleim-atp-su6-airspace-review-04a.json', './data/golden/gleim-atp-su6-airspace-review-04b.json', './js/settings-store.js', './js/accessibility-shell.js', './js/ux-shell.js', './js/platform-state-shell.js', './js/danger-action-guard.js', './js/recovery-engine.js', './js/integrity-engine.js', './js/rc-status.js', './js/list-performance.js', './js/theme-bootstrap.js', './js/settings.js', './js/platform-settings-integrations.js', './js/platform-shell.js', './js/media-library-engine.js', './js/media-library.js', './js/figure-editor.js', './js/content-validation-engine.js', './js/content-validation.js', './js/review-workflow-engine.js', './js/version-compare-engine.js', './js/review-workflow.js', './js/content-loader.js', './js/content-bootstrap.js', './js/extended-content-renderer.js', './js/search-engine.js', './js/global-search.js', './js/editor.js', './js/editor-deeplink.js', './js/bank-cms-engine.js', './js/bank-manager.js', './js/import-preview-engine.js', './js/import-preview.js', './js/exam-engine.js', './js/exam-session.js',
  './js/exam-integrations.js', './js/exam-selection.js', './js/dashboard.js', './js/dashboard-integrations.js', './js/analytics-visualization.js', './js/dashboard-visualizations.js', './js/analytics-drilldown.js', './js/dashboard-drilldown.js', './js/app-integrations.js',
  './js/learning-engine.js', './js/adaptive-engine.js', './js/adaptive-study.js', './js/terminology-engine.js', './js/terminology-loader.js', './js/glossary.js', './js/study-terminology.js', './js/media-viewer.js', './js/golden-study-state.js', './js/airspace-preview.js',
  './settings.html', './media.html', './figure-editor.html', './validation.html', './review.html', './rc-status.html', './admin.html', './bank.html', './import.html', './exam.html', './dashboard.html', './adaptive.html', './glossary.html', './airspace-preview.html', './index.html'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)));
});
self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))));
  self.clients.claim();
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const requestUrl = new URL(event.request.url);
  const isSameOrigin = requestUrl.origin === self.location.origin;
  const isNetworkFirst = isSameOrigin && NETWORK_FIRST.some(path => requestUrl.pathname.endsWith(path.replace('./', '/')));
  if (isNetworkFirst) {
    event.respondWith(fetch(event.request).then(response => {
      if (!response.ok) throw new Error(`Network response ${response.status}`);
      const copy = response.clone();
      caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
      return response;
    }).catch(() => caches.match(event.request)));
    return;
  }
  event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request).then(response => {
    if (!response.ok) return response;
    const copy = response.clone();
    caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
    return response;
  }).catch(() => event.request.mode === 'navigate' ? caches.match('./index.html') : undefined)));
});
