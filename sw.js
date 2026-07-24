const CACHE_NAME='alp-v0.40.0-rc.32';

const APP_SHELL=[
  './','./index.html','./exam.html','./dashboard.html','./adaptive.html','./admin.html','./bank.html','./import.html','./review.html','./publish.html','./snapshot.html','./publication-history.html','./golden-dashboard.html','./content-studio.html','./qa-dashboard.html','./developer.html','./settings.html','./media.html','./figure-editor.html','./validation.html','./glossary.html','./airspace-preview.html','./rc-status.html',
  './css/styles.css','./css/theme.css','./css/accessibility.css','./css/ux.css','./css/platform-state.css','./css/editor.css','./css/bank.css','./css/import-preview.css','./css/review.css','./css/publish.css','./css/snapshot.css','./css/publication-history.css','./css/golden-dashboard.css','./css/content-studio.css','./css/exam.css','./css/dashboard.css','./css/adaptive.css','./css/glossary.css','./css/terminology.css','./css/media-viewer.css','./css/extended-content.css','./css/global-search.css','./css/qa-dashboard.css','./css/developer.css','./css/settings.css','./css/media-library.css','./css/figure-editor.css','./css/validation.css','./css/rc-status.css',
  './js/app.js','./js/app-integrations.js','./js/content-loader.js','./js/content-bootstrap.js','./js/question-engine.js','./js/exam-engine.js','./js/exam-session.js','./js/exam-integrations.js','./js/exam-selection.js','./js/dashboard.js','./js/dashboard-integrations.js','./js/adaptive-engine.js','./js/adaptive-study.js','./js/editor.js','./js/editor-deeplink.js','./js/bank-cms-engine.js','./js/bank-manager.js','./js/import-preview-engine.js','./js/import-preview.js','./js/review-workflow-engine.js','./js/review-workflow.js','./js/publish-manager-engine.js','./js/publish-manager.js','./js/snapshot-browser.js','./js/publication-history-engine.js','./js/publication-history.js','./js/golden-operations-dashboard-engine.js','./js/golden-task-inbox.js','./js/golden-operations-dashboard.js','./js/content-studio-engine.js','./js/content-studio-workflow.js','./js/content-studio-session.js','./js/content-studio-review-bridge.js','./js/content-studio.js','./js/theme-bootstrap.js','./js/settings-store.js','./js/platform-shell.js','./js/settings.js','./js/qa-dashboard.js','./js/developer-diagnostics-engine.js','./js/developer-diagnostics.js','./js/media-library-engine.js','./js/media-library.js','./js/figure-editor.js','./js/content-validation-engine.js','./js/content-validation.js','./js/terminology-engine.js','./js/terminology-loader.js','./js/glossary.js','./js/study-terminology.js','./js/media-viewer.js','./js/airspace-preview.js','./js/golden-study-state.js',
  './data/questions.json','./data/question-schema.json','./data/terminology.json','./data/terminology-airspace-extension.json','./data/media-assets.json','./data/concepts/faa-airspace.json','./data/golden/manifest.json','./data/golden/gleim-atp-su6-airspace-review-01.json','./data/golden/gleim-atp-su6-airspace-review-02.json','./data/golden/gleim-atp-su6-airspace-review-03.json','./data/golden/gleim-atp-su6-airspace-review-04a.json','./data/golden/gleim-atp-su6-airspace-review-04b.json','./manifest.json','./icons/icon-192.png','./icons/icon-512.png'
];

const NETWORK_FIRST=new Set(APP_SHELL.filter(path=>path.endsWith('.json')||path.includes('golden')||path.includes('content-studio')||path.includes('review')||path.includes('publish')));

self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.addAll(APP_SHELL)));});
self.addEventListener('message',event=>{if(event.data?.type==='SKIP_WAITING')self.skipWaiting();});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE_NAME).map(key=>caches.delete(key)))));self.clients.claim();});
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  if(url.origin!==self.location.origin)return;
  const relative=`.${url.pathname}`;
  if(NETWORK_FIRST.has(relative)){
    event.respondWith(fetch(event.request).then(response=>{if(!response.ok)throw new Error(String(response.status));const copy=response.clone();caches.open(CACHE_NAME).then(cache=>cache.put(event.request,copy));return response;}).catch(()=>caches.match(event.request)));
    return;
  }
  event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request).then(response=>{if(response.ok){const copy=response.clone();caches.open(CACHE_NAME).then(cache=>cache.put(event.request,copy));}return response;}).catch(()=>event.request.mode==='navigate'?caches.match('./index.html'):undefined)));
});
