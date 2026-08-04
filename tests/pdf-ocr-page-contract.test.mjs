import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('PDF OCR page exposes source, queue, review, and parser controls',()=>{
  const html=fs.readFileSync(new URL('../pdf-ocr.html',import.meta.url),'utf8');
  for(const token of ['id="ocrFile"','id="ocrBankId"','id="ocrPageStart"','id="ocrPageEnd"','id="ocrLanguage"','id="ocrScale"','id="startOcr"','id="pauseOcr"','id="ocrQueue"','id="sendOcrToParser"','css/pdf-ocr.css','js/pdf-ocr.js','js/pdf-ocr-parser-bridge.js'])assert.ok(html.includes(token),token);
  assert.ok(html.indexOf('js/pdf-ocr-parser-bridge.js')>html.indexOf('js/pdf-ocr.js'));
});

test('Tesseract loader is pinned and local-first',()=>{
  const source=fs.readFileSync(new URL('../js/tesseract-loader.js',import.meta.url),'utf8');
  assert.ok(source.includes("TESSERACT_LOCAL_MODULE='../vendor/tesseract/tesseract.esm.min.js'"));
  for(const token of ["TESSERACT_LOCAL_WORKER='./vendor/tesseract/worker.min.js'","TESSERACT_LOCAL_CORE='./vendor/tesseract/core'","TESSERACT_LOCAL_LANG='./vendor/tesseract/lang-data'","TESSERACT_LOCAL_MANIFEST='./vendor/tesseract/manifest.json'"])assert.ok(source.includes(token),token);
  assert.ok(source.includes('tesseract.js@${TESSERACT_VERSION}/dist/tesseract.esm.min.js'));
  assert.ok(source.includes('tesseract.js-core@${TESSERACT_CORE_VERSION}'));
  assert.ok(source.indexOf('localManifestSupports')<source.indexOf('import(TESSERACT_CDN_MODULE)'));
});

test('OCR bridge blocks parser handoff until every usable page is reviewed',()=>{
  const source=fs.readFileSync(new URL('../js/pdf-ocr-parser-bridge.js',import.meta.url),'utf8');
  assert.ok(source.includes('summary.reviewRemaining'));
  assert.ok(source.includes('PDF_REVIEW_STORAGE_KEY'));
  assert.ok(source.includes("location.href='pdf-review.html?from=ocr'"));
  assert.ok(source.includes("idPrefix:'OCR'"));
});

test('Tesseract vendor sync pins library, core, languages, and licenses',()=>{
  const source=fs.readFileSync(new URL('../scripts/sync-tesseract-assets.mjs',import.meta.url),'utf8');
  assert.ok(source.includes("const VERSION='7.0.0'"));
  assert.ok(source.includes("const CORE_VERSION='7.0.0'"));
  assert.ok(source.includes('tesseract-core-relaxedsimd-lstm.wasm'));
  assert.ok(source.includes('traineddata.gz'));
  assert.ok(source.includes("license:'Apache-2.0'"));
});

test('OCR controller processes pages sequentially and releases worker memory',()=>{
  const source=fs.readFileSync(new URL('../js/pdf-ocr.js',import.meta.url),'utf8');
  const loop=source.indexOf('for(const page of workspace.pages)');
  const awaitPage=source.indexOf('await processPage(page.pageNumber)',loop);
  const terminate=source.indexOf('await terminateWorker()',awaitPage);
  assert.ok(loop>=0&&awaitPage>loop&&terminate>awaitPage);
  assert.ok(source.includes('canvas.width=0;canvas.height=0'));
  assert.ok(source.includes("workspace.settings.textLayerMode==='force-ocr'"));
});

test('PDF OCR workflow is registered for release and offline navigation',()=>{
  const release=JSON.parse(fs.readFileSync(new URL('../release-manifest.json',import.meta.url),'utf8'));
  const sw=fs.readFileSync(new URL('../sw.js',import.meta.url),'utf8');
  assert.ok(release.entryPoints.includes('pdf-ocr.html'));
  for(const path of ['./pdf-ocr.html','./css/pdf-ocr.css','./js/pdf-ocr-engine.js','./js/tesseract-loader.js','./js/pdf-ocr.js','./js/pdf-ocr-parser-bridge.js'])assert.ok(sw.includes(path),path);
});

test('existing PDF entry points link to OCR Intake',()=>{
  for(const file of ['pdf-import.html','pdf-page-render.html']){
    const html=fs.readFileSync(new URL(`../${file}`,import.meta.url),'utf8');
    assert.ok(html.includes('pdf-ocr.html'),file);
  }
});
