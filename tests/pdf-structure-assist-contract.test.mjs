import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildPdfRenderHandoff} from '../js/pdf-page-render-engine.js';
import {buildFigureAssetFromCrop} from '../js/figure-crop-engine.js';

const structureAssist={
  schemaVersion:'1.0',type:'alp-pdf-structure-assist',sourceMode:'visual+text-label',tableCount:1,panelGroupCount:1,panelCount:2,
  tables:[{id:'table-1',rows:3,columns:4,horizontalRules:4,verticalRules:5,crossingRatio:.95,method:'rule-intersection-grid-v1'}],
  panelGroups:[{id:'panel-group-1',candidateId:'region-1',rows:1,columns:2,labelCount:2,method:'whitespace-gutter-split-v1',panels:[{id:'panel-group-1-panel-1'},{id:'panel-group-1-panel-2'}]}],
  selectedTarget:{id:'panel-group-1-panel-2',kind:'panel',parentId:'panel-group-1',label:'패널 B',score:84,crop:{x:420,y:180,width:300,height:260},rows:0,columns:0,row:1,column:2,panelLabel:'B',labelSource:'text-layer',labelConfidence:null,method:'whitespace-gutter-split-v1'}
};

test('PDF renderer exposes table and panel structure controls and overlay',()=>{
  const html=fs.readFileSync(new URL('../pdf-page-render.html',import.meta.url),'utf8');
  for(const token of ['id="analyzeStructures"','id="scanPanelLabelsOcr"','id="structureOcrLanguage"','id="structureSummary"','id="structureTargetList"','id="structureOverlayCanvas"','js/pdf-structure-assist.js'])assert.ok(html.includes(token),token);
  assert.ok(html.indexOf('js/pdf-structure-assist.js')>html.indexOf('js/pdf-caption-link.js'));
});

test('renderer transfers structure evidence with the rendered page',()=>{
  const source=fs.readFileSync(new URL('../js/pdf-page-render.js',import.meta.url),'utf8');
  assert.ok(source.includes("datasetJson('structureAssist')"));
  assert.ok(source.includes('structureAssist=structureAssistFromCanvas()'));
  assert.ok(source.includes('layoutAssist,captionAssist,structureAssist'));
  assert.ok(source.includes("'alp:pdf-structure-state'"));
});

test('render handoff normalizes a selected panel target and parent structure',()=>{
  const handoff=buildPdfRenderHandoff({blob:new Blob(['png'],{type:'image/png'}),pageNumber:7,pageCount:20,renderedWidth:1000,renderedHeight:1200,structureAssist});
  assert.equal(handoff.structureAssist.selectedTarget.kind,'panel');
  assert.equal(handoff.structureAssist.selectedTarget.panelLabel,'B');
  assert.deepEqual(handoff.structureAssist.selectedTarget.crop,{x:420,y:180,width:300,height:260});
  assert.equal(handoff.structureAssist.selectedStructure.id,'panel-group-1');
  assert.equal(handoff.structureAssist.selectedStructure.panelCount,2);
});

test('Figure Crop prioritizes structure target and preserves structure evidence',()=>{
  const handoffSource=fs.readFileSync(new URL('../js/figure-crop-render-handoff.js',import.meta.url),'utf8');
  assert.ok(handoffSource.includes('structureTarget?.crop||selected?.crop'));
  assert.ok(handoffSource.includes('structureAssist:structureAssist||undefined'));
  const asset=buildFigureAssetFromCrop({
    intake:{intakeId:'PDF-1',source:{checksum:'sha256:abc'},target:{bankId:'FAA-ATP'}},assetId:'figure-200-panel-b',type:'figure',figureNumber:200,sourcePage:7,titleEn:'Figure 200 Panel B',titleKo:'그림 200 패널 B',altEn:'Panel B diagram',altKo:'패널 B 도표',deliveryPath:'assets/figures/figure-200-panel-b.png',pageImageFileName:'page-7.png',pageImageChecksum:'sha256:image',imageWidth:1000,imageHeight:1200,crop:{x:420,y:180,width:300,height:260},questionIds:[],conceptIds:[],
    layoutAssist:{schemaVersion:'1.0',type:'alp-pdf-layout-assist',candidateCount:1,selectedCandidate:null,structureAssist}
  });
  assert.equal(asset.source.extractionAssist.structureAssist.selectedTarget.panelLabel,'B');
  assert.ok(asset.review.reasons.includes('Automatic table or panel structure verification required'));
});

test('layout, caption, and structure selections are mutually exclusive',()=>{
  const layout=fs.readFileSync(new URL('../js/pdf-layout-assist.js',import.meta.url),'utf8');
  const caption=fs.readFileSync(new URL('../js/pdf-caption-link.js',import.meta.url),'utf8');
  const structure=fs.readFileSync(new URL('../js/pdf-structure-assist.js',import.meta.url),'utf8');
  assert.ok(layout.includes("'alp:pdf-structure-clear-selection'"));
  assert.ok(layout.includes("'alp:pdf-layout-clear-selection'"));
  assert.ok(caption.includes("'alp:pdf-structure-clear-selection'"));
  assert.ok(caption.includes("'alp:pdf-caption-clear-selection'"));
  assert.ok(structure.includes("'alp:pdf-layout-clear-selection'"));
  assert.ok(structure.includes("'alp:pdf-caption-clear-selection'"));
});

test('structure modules are registered for syntax and offline application shell checks',()=>{
  const packageJson=fs.readFileSync(new URL('../package.json',import.meta.url),'utf8'),sw=fs.readFileSync(new URL('../sw.js',import.meta.url),'utf8');
  for(const path of ['js/pdf-structure-assist-engine.js','js/pdf-structure-assist.js'])assert.ok(packageJson.includes(path),path);
  for(const path of ['./js/pdf-structure-assist-engine.js','./js/pdf-structure-assist.js'])assert.ok(sw.includes(path),path);
});
