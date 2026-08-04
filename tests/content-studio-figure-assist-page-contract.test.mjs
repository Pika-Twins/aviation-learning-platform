import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('Content Studio exposes Figure reference assistant controls',()=>{
  const html=fs.readFileSync(new URL('../content-studio.html',import.meta.url),'utf8');
  for(const token of ['id="figureAssist"','id="figureAssistState"','id="figureReferenceBadges"','id="figureAssistRows"','id="connectRecommendedFigures"','css/content-studio-figure-assist.css','js/content-studio-figure-assist.js'])assert.ok(html.includes(token),token);
});

test('local media registry patch loads before Content Studio data loading',()=>{
  const html=fs.readFileSync(new URL('../content-studio.html',import.meta.url),'utf8');
  const patchIndex=html.indexOf('js/content-studio-media-registry.js');
  const studioIndex=html.indexOf('js/content-studio.js');
  assert.ok(patchIndex>=0&&studioIndex>patchIndex);
});

test('missing Figure assistance offers direct PDF rendering and manual image selection',()=>{
  const source=fs.readFileSync(new URL('../js/content-studio-figure-assist.js',import.meta.url),'utf8');
  assert.ok(source.includes('pdfPageRenderUrl'));
  assert.ok(source.includes('PDF 페이지 렌더링'));
  assert.ok(source.includes('이미지 직접 선택'));
  assert.ok(source.includes("field('source.pdfPage')"));
});

test('Figure Crop exposes deep-link return navigation',()=>{
  const html=fs.readFileSync(new URL('../figure-crop.html',import.meta.url),'utf8');
  assert.ok(html.includes('id="returnToQuestion"'));
  assert.ok(html.includes('js/figure-crop-deeplink.js'));
});

test('Figure assistant modules are registered for offline use',()=>{
  const sw=fs.readFileSync(new URL('../sw.js',import.meta.url),'utf8');
  for(const path of ['./css/content-studio-figure-assist.css','./js/content-studio-media-registry.js','./js/figure-reference-engine.js','./js/content-studio-figure-assist.js','./js/figure-crop-deeplink.js'])assert.ok(sw.includes(path),path);
});
