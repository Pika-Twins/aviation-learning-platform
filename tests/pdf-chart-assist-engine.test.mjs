import test from 'node:test';
import assert from 'node:assert/strict';
import {applyChartTypeOverride,buildChartAssistResult,classifyChartCandidate} from '../js/pdf-chart-assist-engine.js';
import {buildPdfRenderHandoff} from '../js/pdf-page-render-engine.js';
import {buildFigureAssetFromCrop} from '../js/figure-crop-engine.js';
import {buildAvailableBatchCandidates} from '../js/pdf-batch-extract-engine.js';

function binary(width=120,height=100){return {width,height,pixels:new Uint8Array(width*height)};}
function set(map,x,y,value=1){if(x>=0&&x<map.width&&y>=0&&y<map.height)map.pixels[y*map.width+x]=value;}
function line(map,x1,y1,x2,y2){if(y1===y2){for(let x=Math.min(x1,x2);x<=Math.max(x1,x2);x+=1)set(map,x,y1);}else if(x1===x2){for(let y=Math.min(y1,y2);y<=Math.max(y1,y2);y+=1)set(map,x1,y);}}
function rect(map,x,y,width,height){for(let py=y;py<y+height;py+=1)for(let px=x;px<x+width;px+=1)set(map,px,py);}
function axes(map){line(map,10,90,112,90);line(map,15,8,15,90);}

function barChart(){
  const map=binary();axes(map);
  for(const [x,top] of [[28,56],[44,42],[60,64],[76,31],[92,49]])rect(map,x,top,7,86-top);
  return map;
}
function scatterChart(){
  const map=binary();axes(map);
  const points=[[24,72],[31,45],[38,61],[45,30],[51,76],[58,54],[64,24],[70,66],[76,39],[82,58],[88,19],[94,47],[100,70],[106,34],[28,24],[55,18],[73,77],[98,27]];
  for(const [x,y] of points)rect(map,x,y,2,2);
  return map;
}

const candidate={id:'region-1',crop:{x:5,y:4,width:110,height:92}};

test('classifies synthetic axis-aligned bars as a bar chart',()=>{
  const chart=classifyChartCandidate(barChart(),candidate);
  assert.ok(chart);
  assert.equal(chart.proposedType,'bar');
  assert.ok(chart.features.axisScore>=70);
  assert.ok(chart.features.barCount>=4);
  assert.ok(chart.plotArea.width>50);
});

test('classifies distributed small marks as a scatter chart',()=>{
  const chart=classifyChartCandidate(scatterChart(),candidate);
  assert.ok(chart);
  assert.equal(chart.proposedType,'scatter');
  assert.ok(chart.features.smallMarkCount>=12);
  assert.ok(chart.features.scatterSpread>.5);
});

test('rejects chart classification when a table crop substantially overlaps',()=>{
  const chart=classifyChartCandidate(barChart(),candidate,{tableCrops:[{x:4,y:3,width:112,height:94}]});
  assert.equal(chart,null);
});

test('records explicit operator type overrides separately from the proposal',()=>{
  const chart=classifyChartCandidate(barChart(),candidate);
  const updated=applyChartTypeOverride(chart,'line');
  assert.equal(updated.proposedType,'bar');
  assert.equal(updated.finalType,'line');
  assert.equal(updated.operatorOverride,true);
  const result=buildChartAssistResult({charts:[updated],selectedTargetId:'chart-region-1',imageWidth:120,imageHeight:100});
  assert.equal(result.selectedTarget.finalType,'line');
  assert.ok(result.selectedTarget.typeScores.bar>0);
});

test('preserves chart metadata when adding renderer candidates to the batch queue',()=>{
  const chart=classifyChartCandidate(barChart(),candidate);
  const result=buildChartAssistResult({charts:[chart],imageWidth:120,imageHeight:100});
  const candidates=buildAvailableBatchCandidates({structureAssist:{targets:result.targets},captionAssist:{links:[{candidateId:'region-1',reference:'42',figureNumber:42,canonical:'Figure 42',captionText:'Figure 42. Performance',score:86,captionSource:'text-layer'}]},pageNumber:3,pageKey:'page-3-r0-120x100',imageWidth:120,imageHeight:100});
  const batch=candidates.find(item=>item.kind==='chart');
  assert.ok(batch);
  assert.equal(batch.proposedType,'bar');
  assert.ok(batch.typeScores.bar>0);
  assert.equal(batch.caption.figureNumber,42);
  assert.deepEqual(batch.plotArea,chart.plotArea);
});

test('persists a chart-only PDF handoff and draft Figure evidence',()=>{
  const chart=classifyChartCandidate(barChart(),candidate);
  const result=buildChartAssistResult({charts:[chart],selectedTargetId:'chart-region-1',imageWidth:120,imageHeight:100});
  const handoff=buildPdfRenderHandoff({id:'chart-handoff',createdAt:'2026-08-04T00:00:00.000Z',blob:new Blob(['png'],{type:'image/png'}),pdfFileName:'charts.pdf',pdfChecksum:'sha256:chart',pageNumber:4,pageCount:9,renderedWidth:120,renderedHeight:100,chartAssist:result});
  assert.equal(handoff.assist,null);
  assert.equal(handoff.chartAssist.selectedTarget.finalType,'bar');
  assert.ok(handoff.chartAssist.selectedTarget.plotAreaNormalized.width>0);
  const asset=buildFigureAssetFromCrop({intake:{intakeId:'PDF-CHART',source:{fileName:'charts.pdf',checksum:'sha256:chart'}},assetId:'chart-42',type:'chart',sourcePage:4,titleEn:'Performance chart',titleKo:'성능 차트',altEn:'Performance chart',altKo:'성능 차트',deliveryPath:'assets/figures/chart-42.png',pageImageFileName:'charts-page-4.png',pageImageChecksum:'sha256:page',imageWidth:120,imageHeight:100,crop:chart.crop,layoutAssist:{chartAssist:handoff.chartAssist},questionIds:['Q-42']});
  assert.equal(asset.type,'chart');
  assert.equal(asset.source.extractionAssist.chartAssist.selectedTarget.finalType,'bar');
  assert.ok(asset.review.reasons.includes('Automatic chart classification verification required'));
});
