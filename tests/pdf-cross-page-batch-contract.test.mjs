import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';

const read=path=>fs.readFileSync(new URL(`../${path}`,import.meta.url),'utf8');

test('renderer keeps a checksum-scoped queue while pages change',()=>{
  const source=read('js/pdf-batch-queue.js'),renderer=read('js/pdf-page-render.js'),html=read('pdf-page-render.html');
  for(const token of ['crossPageSessionId','readCrossPageBatchSession','saveCrossPageBatchSession','ensureCurrentPageSnapshot','pageKey','PDF_BATCH_PAGE_LIMIT'])assert.ok(source.includes(token),token);
  assert.ok(source.includes("addEventListener('alp:pdf-page-rendered'"));
  assert.ok(!source.includes('state={available:[],queue:[],source:'));
  for(const token of ['pageCount:pdfDocument.numPages','pdfFileName:pdfFile?.name','pdfChecksum','renderedWidth:canvas.width','renderedHeight:canvas.height'])assert.ok(renderer.includes(token),token);
  for(const text of ['다중 페이지 추출 큐','페이지를 이동해도 큐가 유지','12개 페이지'])assert.ok(html.includes(text),text);
});

test('batch workspace loads the source page associated with each item',()=>{
  const source=read('js/pdf-batch-extract.js'),html=read('pdf-batch-extract.html');
  for(const token of ['pageForItem','ensurePageImage','pageImageChecksums:state.pageChecksums','PDF ${item.pageNumber}페이지','state.record.pages'])assert.ok(source.includes(token),token);
  assert.ok(source.includes('await ensurePageImage(page.pageKey)'));
  assert.ok(source.includes('pageImageChecksum:state.pageChecksums[page.pageKey]'));
  for(const text of ['Cross-Page Queue','여러 PDF 페이지','1억2천만 페이지 스냅샷 픽셀'])assert.ok(html.includes(text),text);
});

test('cross-page sessions reuse IndexedDB and expire after the normal batch TTL',()=>{
  const source=read('js/pdf-cross-page-batch-session.js');
  for(const token of ["from './pdf-page-render-handoff.js'",'PDF_RENDER_DB_NAME','PDF_RENDER_STORE_NAME','PDF_BATCH_HANDOFF_TTL_MS','alp-pdf-cross-page-batch-session'])assert.ok(source.includes(token),token);
});

test('PWA caches the cross-page session module',()=>{
  assert.ok(read('sw.js').includes('./js/pdf-cross-page-batch-session.js'));
});

test('cross-page browser modules pass syntax checks',()=>{
  for(const path of ['js/pdf-batch-extract-engine.js','js/pdf-cross-page-batch-session.js','js/pdf-batch-queue.js','js/pdf-batch-extract.js']){
    const result=spawnSync(process.execPath,['--check',new URL(`../${path}`,import.meta.url).pathname],{encoding:'utf8'});
    assert.equal(result.status,0,`${path}\n${result.stderr}`);
  }
});
