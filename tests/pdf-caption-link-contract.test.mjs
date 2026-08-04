import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildPdfRenderHandoff} from '../js/pdf-page-render-engine.js';
import {buildFigureAssetFromCrop} from '../js/figure-crop-engine.js';

test('PDF renderer exposes caption analysis, OCR, list, and overlay controls',()=>{
  const html=fs.readFileSync(new URL('../pdf-page-render.html',import.meta.url),'utf8');
  for(const token of ['id="analyzeCaptions"','id="captionOcrLanguage"','id="scanCaptionOcr"','id="captionLayoutSummary"','id="captionLinkList"','id="captionOverlayCanvas"','js/pdf-caption-link.js'])assert.ok(html.includes(token),token);
  assert.ok(html.indexOf('js/pdf-caption-link.js')>html.indexOf('js/pdf-layout-assist.js'));
});

test('renderer captures positioned PDF text and transfers selected caption evidence',()=>{
  const source=fs.readFileSync(new URL('../js/pdf-page-render.js',import.meta.url),'utf8');
  assert.ok(source.includes('page.getTextContent'));
  assert.ok(source.includes('dataset.pdfTextLayout'));
  assert.ok(source.includes("captionAssist=captionAssistFromCanvas()"));
  assert.ok(source.includes('layoutAssist,captionAssist'));
});

test('layout controller exposes candidates and accepts caption-driven selection',()=>{
  const source=fs.readFileSync(new URL('../js/pdf-layout-assist.js',import.meta.url),'utf8');
  assert.ok(source.includes('dataset.layoutCandidates=JSON.stringify(state.candidates)'));
  assert.ok(source.includes("'alp:pdf-layout-state'"));
  assert.ok(source.includes("'alp:pdf-layout-select-candidate'"));
});

test('render handoff normalizes selected caption link evidence',()=>{
  const handoff=buildPdfRenderHandoff({
    blob:new Blob(['png'],{type:'image/png'}),pageNumber:4,pageCount:10,renderedWidth:800,renderedHeight:1000,
    layoutAssist:{candidateCount:1,selectedCandidate:{id:'region-1',score:80,crop:{x:100,y:200,width:300,height:350}}},
    captionAssist:{sourceMode:'text-layer',pageLayout:{lineCount:12,blockCount:4,bodyBlockCount:3,captionBlockCount:1},captionCount:1,linkCount:1,selectedLink:{id:'link-1',reference:'127A',figureNumber:127,suffix:'A',canonical:'Figure 127A',captionText:'Figure 127A. Class B airspace',captionSource:'text-layer',candidateId:'region-1',score:88,relation:'below',gap:14,overlap:.9,captionCrop:{x:110,y:570,width:280,height:25}}}
  });
  assert.equal(handoff.captionAssist.selectedLink.reference,'127A');
  assert.equal(handoff.captionAssist.selectedLink.candidateId,'region-1');
  assert.deepEqual(handoff.captionAssist.selectedLink.captionCrop,{x:110,y:570,width:280,height:25});
});

test('Figure Crop preserves caption evidence and adds a verification reason',()=>{
  const asset=buildFigureAssetFromCrop({
    intake:{intakeId:'PDF-1',source:{checksum:'sha256:abc'},target:{bankId:'FAA-ATP'}},assetId:'figure-127a',type:'figure',figureNumber:127,sourcePage:4,titleEn:'Figure 127A',titleKo:'그림 127A',altEn:'Diagram',altKo:'도표',deliveryPath:'assets/figures/figure-127a.png',pageImageFileName:'page-4.png',pageImageChecksum:'sha256:image',imageWidth:800,imageHeight:1000,crop:{x:100,y:200,width:300,height:350},questionIds:[],conceptIds:[],
    layoutAssist:{schemaVersion:'1.0',type:'alp-pdf-layout-assist',candidateCount:1,selectedCandidate:{id:'region-1',score:80,crop:{x:100,y:200,width:300,height:350},normalized:{x:.125,y:.2,width:.375,height:.35},method:'dark-region-components-v1'},captionLink:{schemaVersion:'1.0',type:'alp-pdf-caption-link-assist',sourceMode:'text-layer',captionCount:1,linkCount:1,selectedLink:{id:'link-1',reference:'127A',figureNumber:127,canonical:'Figure 127A',captionText:'Figure 127A. Class B airspace',captionSource:'text-layer',candidateId:'region-1',score:88,relation:'below'}}}
  });
  assert.equal(asset.source.extractionAssist.captionLink.selectedLink.reference,'127A');
  assert.ok(asset.review.reasons.includes('Automatic caption linkage verification required'));
});

test('Figure Crop handoff applies caption number and conflict warning',()=>{
  const source=fs.readFileSync(new URL('../js/figure-crop-render-handoff.js',import.meta.url),'utf8');
  assert.ok(source.includes('record.captionAssist?.selectedLink'));
  assert.ok(source.includes('contextFigure||captionFigure'));
  assert.ok(source.includes('metadata.conflict'));
  assert.ok(source.includes('captionLink:captionLink||undefined'));
});

test('caption modules are registered for syntax and offline application shell checks',()=>{
  const syntax=fs.readFileSync(new URL('./pdf-caption-link-syntax.test.mjs',import.meta.url),'utf8');
  const sw=fs.readFileSync(new URL('../sw.js',import.meta.url),'utf8');
  for(const path of ['js/pdf-caption-link-engine.js','js/pdf-caption-link.js'])assert.ok(syntax.includes(path),path);
  for(const path of ['./js/pdf-caption-link-engine.js','./js/pdf-caption-link.js'])assert.ok(sw.includes(path),path);
});
