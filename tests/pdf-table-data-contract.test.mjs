import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';

const read=path=>readFile(new URL(`../${path}`,import.meta.url),'utf8');

test('table data workspace exposes grid, OCR, review, and export controls',async()=>{
  const html=await read('pdf-table-data.html');
  for(const id of ['tableId','tableTitle','rowCount','columnCount','applyDetectedGrid','applyUniformGrid','ocrBlankCells','ocrAllCells','reviewAllCells','downloadTableJson','downloadTableCsv','downloadTableEvidence','tableSourceCanvas','tableGridOverlay','tableCellEditor'])assert.match(html,new RegExp(`id="${id}"`));
  assert.match(html,/js\/pdf-table-data\.js/);
});

test('renderer autoloads table transfer and limits it to selected tables',async()=>{
  const queue=await read('js/pdf-batch-queue.js'),transfer=await read('js/pdf-table-data-transfer.js');
  assert.match(queue,/import '\.\/pdf-table-data-transfer\.js'/);
  assert.match(transfer,/selected\?\.kind==='table'/);
  assert.match(transfer,/sendToTableData/);
  assert.match(transfer,/pdf-table-data\.html\?handoff=/);
});

test('workspace uses sequential Tesseract cell OCR and review-gated exports',async()=>{
  const script=await read('js/pdf-table-data.js');
  assert.match(script,/createTesseractWorker/);
  assert.match(script,/for\(let index=0;index<candidates\.length;index\+=1\)/);
  assert.match(script,/TABLE_DATA_OCR_LIMIT/);
  assert.match(script,/validateTableData/);
  assert.match(script,/tableGridToCsv/);
  assert.match(script,/buildTableDataEvidence/);
});

test('new modules pass Node syntax checks',async()=>{
  for(const path of ['js/pdf-table-data-engine.js','js/pdf-table-data-handoff.js','js/pdf-table-data-transfer.js','js/pdf-table-data.js']){
    const result=spawnSync(process.execPath,['--check',path],{cwd:new URL('..',import.meta.url),encoding:'utf8'});
    assert.equal(result.status,0,`${path}: ${result.stderr}`);
  }
});

test('PWA and release contracts include table data workspace',async()=>{
  const [serviceWorker,manifest]=await Promise.all([read('sw.js'),read('release-manifest.json')]);
  for(const path of ['./pdf-table-data.html','./css/pdf-table-data.css','./js/pdf-table-data-engine.js','./js/pdf-table-data-handoff.js','./js/pdf-table-data-transfer.js','./js/pdf-table-data.js'])assert.ok(serviceWorker.includes(path),`${path} missing from service worker`);
  assert.ok(manifest.includes('pdf-table-data.html'));
});
