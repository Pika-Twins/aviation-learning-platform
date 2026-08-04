import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';

const read=path=>fs.readFileSync(new URL(`../${path}`,import.meta.url),'utf8');

test('renderer exposes a multi-item queue after structure analysis',()=>{
  const html=read('pdf-page-render.html');
  for(const token of ['id="batchQueueState"','id="refreshBatchCandidates"','id="batchCandidateList"','id="batchQueueList"','id="sendToBatchExtract"','js/pdf-batch-queue.js'])assert.ok(html.includes(token),token);
  assert.ok(html.indexOf('js/pdf-batch-queue.js')>html.indexOf('js/pdf-structure-assist.js'));
  const source=read('js/pdf-page-render.js');
  for(const token of ['pdfFileName:pdfFile?.name','pdfChecksum','pageCount:pdfDocument.numPages','fileName:pdfRenderFileName'])assert.ok(source.includes(token),token);
});

test('batch workspace edits metadata, generates ZIP sequentially, and registers drafts',()=>{
  const html=read('pdf-batch-extract.html'),source=read('js/pdf-batch-extract.js');
  for(const token of ['id="batchSourceCanvas"','id="batchItemList"','id="downloadBatchZip"','id="registerBatchAssets"','id="downloadBatchManifest"','css/pdf-batch-extract.css'])assert.ok(html.includes(token),token);
  assert.ok(source.includes("for(let index=0;index<items.length;index+=1)"));
  assert.ok(source.includes('await cropBlob(item)'));
  assert.ok(source.includes('createStoredZip(files)'));
  assert.ok(source.includes('upsertFigureAssetRegistry'));
  assert.ok(source.includes('MEDIA_EDITOR_STORAGE_KEY'));
  assert.ok(source.includes('createFigureCropEvidence'));
});

test('batch handoff reuses the existing IndexedDB store and remains retryable',()=>{
  const source=read('js/pdf-batch-extract-handoff.js');
  assert.ok(source.includes("from './pdf-page-render-handoff.js'"));
  assert.ok(source.includes('PDF_RENDER_DB_NAME'));
  assert.ok(source.includes('PDF_RENDER_STORE_NAME'));
  assert.ok(source.includes("record.type!=='alp-pdf-batch-extract-handoff'"));
  assert.ok(!read('js/pdf-batch-extract.js').includes('deletePdfBatchHandoff'));
});

test('PWA and release contracts include the batch workspace',()=>{
  const sw=read('sw.js'),manifest=JSON.parse(read('release-manifest.json'));
  for(const token of ['./pdf-batch-extract.html','./css/pdf-batch-extract.css','./js/pdf-batch-extract-engine.js','./js/pdf-batch-extract-handoff.js','./js/pdf-batch-queue.js','./js/pdf-batch-extract.js','./js/zip-store.js'])assert.ok(sw.includes(token),token);
  assert.ok(manifest.entryPoints.includes('pdf-batch-extract.html'));
});

test('new browser modules pass Node syntax checks',()=>{
  for(const path of ['js/pdf-batch-extract-engine.js','js/pdf-batch-extract-handoff.js','js/pdf-batch-queue.js','js/pdf-batch-extract.js','js/zip-store.js']){
    const result=spawnSync(process.execPath,['--check',new URL(`../${path}`,import.meta.url).pathname],{encoding:'utf8'});
    assert.equal(result.status,0,`${path}\n${result.stderr}`);
  }
});
