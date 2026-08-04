import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';

const read=path=>fs.readFileSync(new URL(`../${path}`,import.meta.url),'utf8');

test('renderer exposes chart classification controls and overlay in the correct order',()=>{
  const html=read('pdf-page-render.html');
  for(const token of ['css/pdf-chart-assist.css','id="analyzeCharts"','id="chartTypeOverride"','id="chartSummary"','id="chartTargetList"','id="clearChartSelection"','id="chartOverlayCanvas"','js/pdf-chart-assist.js'])assert.ok(html.includes(token),token);
  assert.ok(html.indexOf('js/pdf-chart-assist.js')>html.indexOf('js/pdf-structure-assist.js'));
  assert.ok(html.indexOf('js/pdf-batch-queue.js')>html.indexOf('js/pdf-chart-assist.js'));
});

test('renderer resets, summarizes, and sends selected chart evidence',()=>{
  const source=read('js/pdf-page-render.js'),engine=read('js/pdf-page-render-engine.js');
  for(const token of ["datasetJson('chartAssist')","'chartAssist'","chartAssist=chartAssistFromCanvas()",'chartAssist});','alp:pdf-chart-state'])assert.ok(source.includes(token),token);
  for(const token of ['normalizePdfChartAssist','typeScores:scores','plotAreaNormalized','operatorOverride','chartAssist=normalizePdfChartAssist','chartAssist};'])assert.ok(engine.includes(token),token);
});

test('Figure Crop prioritizes chart geometry and stores chart review evidence',()=>{
  const handoff=read('js/figure-crop-render-handoff.js'),engine=read('js/figure-crop-engine.js');
  for(const token of ["$('assetType').value='chart'",'chartTarget?.crop||structureTarget?.crop||selected?.crop','chartAssist:chartAssist||undefined'])assert.ok(handoff.includes(token),token);
  for(const token of ['normalizeChartAssist','chartAssist:chartAssist||undefined','Automatic chart classification verification required'])assert.ok(engine.includes(token),token);
});

test('cross-page batch queue and draft assets preserve chart metadata',()=>{
  const queue=read('js/pdf-batch-queue.js'),batch=read('js/pdf-batch-extract.js'),engine=read('js/pdf-batch-extract-engine.js');
  for(const token of ["readDataset('chartAssist')",'alp:pdf-chart-state','targets:[...(Array.isArray(structure.targets)'])assert.ok(queue.includes(token),token);
  for(const token of ["item.kind==='chart'", "type:item.kind==='table'?'table':item.kind==='chart'?'chart':'figure'",'typeScores:clone(source.typeScores)','chartAssist:chart||undefined'])assert.ok(batch.includes(token),token);
  for(const token of ["item.kind==='chart'",'proposedType:clean(input.proposedType)','typeScores:clone(input.typeScores||{})','plotArea:input.plotArea?normalizeBatchCrop'])assert.ok(engine.includes(token),token);
});

test('PWA application shell caches chart UI and modules',()=>{
  const sw=read('sw.js');
  for(const token of ['./css/pdf-chart-assist.css','./js/pdf-chart-assist-engine.js','./js/pdf-chart-assist.js'])assert.ok(sw.includes(token),token);
});

test('chart browser modules pass Node syntax checks',()=>{
  for(const path of ['js/pdf-chart-assist-engine.js','js/pdf-chart-assist.js','js/pdf-page-render-engine.js','js/pdf-page-render.js','js/figure-crop-render-handoff.js','js/figure-crop-engine.js','js/pdf-batch-queue.js','js/pdf-batch-extract-engine.js','js/pdf-batch-extract.js']){
    const result=spawnSync(process.execPath,['--check',new URL(`../${path}`,import.meta.url).pathname],{encoding:'utf8'});
    assert.equal(result.status,0,`${path}\n${result.stderr}`);
  }
});
