import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('PDF renderer exposes layout assist controls and overlay',()=>{
  const html=fs.readFileSync(new URL('../pdf-page-render.html',import.meta.url),'utf8');
  for(const token of ['id="analyzeLayout"','id="applyDeskew"','id="layoutCandidateList"','id="clearLayoutSelection"','id="layoutOverlayCanvas"','js/pdf-layout-assist.js'])assert.ok(html.includes(token),token);
  assert.ok(html.indexOf('js/pdf-layout-assist.js')>html.indexOf('js/pdf-page-render.js'));
});

test('renderer resets analysis after render and includes layout and caption evidence in handoff',()=>{
  const source=fs.readFileSync(new URL('../js/pdf-page-render.js',import.meta.url),'utf8');
  assert.ok(source.includes("new CustomEvent('alp:pdf-page-rendered'"));
  assert.ok(source.includes('layoutAssistFromCanvas()'));
  assert.ok(source.includes('captionAssistFromCanvas()'));
  assert.ok(source.includes('layoutAssist,captionAssist'));
  assert.ok(source.indexOf("dispatchEvent(new CustomEvent('alp:pdf-page-rendered'")>source.indexOf('await currentRenderTask.promise'));
});

test('Figure Crop applies a selected layout candidate only after image load',()=>{
  const handoff=fs.readFileSync(new URL('../js/figure-crop-render-handoff.js',import.meta.url),'utf8');
  const crop=fs.readFileSync(new URL('../js/figure-crop.js',import.meta.url),'utf8');
  assert.ok(handoff.includes("new CustomEvent('alp:figure-crop-apply-selection'"));
  assert.ok(handoff.indexOf('applyLayoutAssist(record)')>handoff.indexOf('waitForImageLoaded()'));
  assert.ok(crop.includes("addEventListener('alp:figure-crop-apply-selection'"));
  assert.ok(crop.includes('layoutAssist:layoutAssistEvidence'));
});

test('layout analysis uses reduced resolution and explicit review language',()=>{
  const source=fs.readFileSync(new URL('../js/pdf-layout-assist.js',import.meta.url),'utf8');
  const html=fs.readFileSync(new URL('../pdf-page-render.html',import.meta.url),'utf8');
  assert.ok(source.includes('LAYOUT_ANALYSIS_MAX_DIMENSION'));
  assert.ok(source.includes('requestAnimationFrame'));
  assert.ok(html.includes('자동 확정되지 않습니다'));
  assert.ok(html.includes('최대 1,000px 축소본'));
});

test('Figure Evidence retains automatic assist verification reason',()=>{
  const engine=fs.readFileSync(new URL('../js/figure-crop-engine.js',import.meta.url),'utf8');
  assert.ok(engine.includes('Automatic layout assist verification required'));
  assert.ok(engine.includes('extractionAssist:layoutAssist||undefined'));
});
