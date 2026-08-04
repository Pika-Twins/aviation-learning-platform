import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('PDF Page Renderer exposes file, navigation, render, and crop handoff controls',()=>{
  const html=fs.readFileSync(new URL('../pdf-page-render.html',import.meta.url),'utf8');
  for(const token of ['id="pdfRenderFile"','id="pageNumber"','id="renderScale"','id="renderRotation"','id="pdfPageCanvas"','id="sendToFigureCrop"','js/pdf-page-render.js','css/pdf-page-render.css'])assert.ok(html.includes(token),token);
});

test('PDF.js loader is local-first with pinned modern and legacy CDN fallbacks',()=>{
  const source=fs.readFileSync(new URL('../js/pdfjs-loader.js',import.meta.url),'utf8');
  assert.ok(source.includes("PDFJS_LOCAL_MODULE='../vendor/pdfjs/pdf.mjs'"));
  assert.ok(source.includes("PDFJS_LOCAL_LEGACY_MODULE='../vendor/pdfjs/legacy/pdf.mjs'"));
  assert.ok(source.includes("new URL(workerPath,import.meta.url).href"));
  assert.ok(source.includes('pdfjs-dist@${PDFJS_VERSION}/build/pdf.min.mjs'));
  assert.ok(source.includes('pdfjs-dist@${PDFJS_VERSION}/legacy/build/pdf.min.mjs'));
  assert.ok(source.indexOf("'local',variant")<source.indexOf("'cdn',variant"));
  assert.equal((source.match(/cdn\.jsdelivr\.net/g)||[]).length,4);
});

test('Figure Crop consumes rendered page handoff after its existing modules',()=>{
  const html=fs.readFileSync(new URL('../figure-crop.html',import.meta.url),'utf8');
  const crop=html.indexOf('js/figure-crop.js');
  const deepLink=html.indexOf('js/figure-crop-deeplink.js');
  const handoff=html.indexOf('js/figure-crop-render-handoff.js');
  assert.ok(crop>=0&&deepLink>crop&&handoff>deepLink);
  assert.ok(html.includes('pdf-page-render.html'));
});

test('PDF.js vendor sync pins version, legacy assets, and license',()=>{
  const source=fs.readFileSync(new URL('../scripts/sync-pdfjs-assets.mjs',import.meta.url),'utf8');
  assert.ok(source.includes("const VERSION='6.1.200'"));
  assert.ok(source.includes("target:'legacy/pdf.mjs'"));
  assert.ok(source.includes("target:'legacy/pdf.worker.mjs'"));
  assert.ok(source.includes("target:'LICENSE'"));
  assert.ok(source.includes("license:'Apache-2.0'"));
});

test('PDF Page Renderer is registered for release and offline app shell',()=>{
  const release=JSON.parse(fs.readFileSync(new URL('../release-manifest.json',import.meta.url),'utf8'));
  assert.ok(release.entryPoints.includes('pdf-page-render.html'));
  const sw=fs.readFileSync(new URL('../sw.js',import.meta.url),'utf8');
  for(const path of ['./pdf-page-render.html','./css/pdf-page-render.css','./js/pdf-page-render-engine.js','./js/pdf-page-render-handoff.js','./js/pdfjs-loader.js','./js/pdf-page-render.js','./js/figure-crop-render-handoff.js'])assert.ok(sw.includes(path),path);
  assert.ok(!sw.includes("'./vendor/pdfjs/pdf.mjs'"),'optional vendor asset must not break app-shell installation');
});
