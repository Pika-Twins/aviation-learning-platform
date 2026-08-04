import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('Figure Crop keeps the IndexedDB handoff until image loading succeeds',()=>{
  const source=fs.readFileSync(new URL('../js/figure-crop-render-handoff.js',import.meta.url),'utf8');
  const readIndex=source.indexOf('await readPdfRenderHandoff(handoffId)');
  const loadIndex=source.indexOf('await waitForImageLoaded()');
  const deleteIndex=source.indexOf('await deletePdfRenderHandoff(handoffId)');
  assert.ok(readIndex>=0&&loadIndex>readIndex&&deleteIndex>loadIndex);
  assert.ok(source.includes('렌더링 페이지 전달 데이터가 없거나 만료되었습니다.'));
});

test('renderer persists actual PDF evidence before redirecting to Figure Crop',()=>{
  const source=fs.readFileSync(new URL('../js/pdf-page-render.js',import.meta.url),'utf8');
  const intakeIndex=source.indexOf('buildPdfRenderIntakeState');
  const saveIndex=source.indexOf('savePdfRenderHandoff');
  const redirectIndex=source.indexOf('location.href=`figure-crop.html?');
  assert.ok(intakeIndex>=0&&saveIndex>intakeIndex&&redirectIndex>saveIndex);
  assert.ok(source.includes('rotation:lastPlan?.rotation'));
});
