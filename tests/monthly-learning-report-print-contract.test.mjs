import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const root=new URL('../',import.meta.url);
const read=path=>readFile(new URL(path,root),'utf8');

test('monthly report UI exposes scoped print and PDF workflow controls',async()=>{
  const source=await read('js/platform-monthly-learning-report-ui.js');
  assert.match(source,/monthly-learning-report-print\.js/);
  assert.match(source,/id="monthlyLearningReportPrint"/);
  assert.match(source,/인쇄·PDF 저장/);
  assert.match(source,/let printRequested=false/);
  assert.match(source,/if\(!printRequested\|\|!currentReport/);
  assert.match(source,/window\.print\(\)/);
  assert.match(source,/catch\(error\)\{cleanupPrint\(\);throw error\}/);
  assert.match(source,/beforeprint/);
  assert.match(source,/afterprint/);
  assert.match(source,/pagehide/);
  assert.match(source,/monthlyLearningReportPrintHeader/);
  assert.match(source,/monthlyLearningReportPrintFooter/);
  assert.doesNotMatch(source,/localStorage\.setItem/);
});

test('monthly report stylesheet provides isolated A4 print rules',async()=>{
  const source=await read('css/monthly-learning-report.css');
  assert.match(source,/@page\{size:A4 portrait/);
  assert.match(source,/@media print/);
  assert.match(source,/data-monthly-report-print=true/);
  assert.match(source,/#analyticsView>\*/);
  assert.match(source,/#analyticsView>#monthlyLearningReportPanel/);
  assert.match(source,/break-inside:avoid/);
  assert.match(source,/page-break-inside:avoid/);
  assert.match(source,/monthly-learning-report-print-header/);
  assert.match(source,/monthly-learning-report-print-footer/);
});

test('print metadata module and documentation are offline assets',async()=>{
  const [worker,readme]=await Promise.all([read('sw.js'),read('docs/MONTHLY_LEARNING_REPORT_PRINT.md')]);
  assert.match(worker,/\.\/js\/monthly-learning-report-print\.js/);
  assert.match(readme,/PDF로 저장/);
  assert.match(readme,/A4/);
});
