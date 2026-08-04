import test from 'node:test';
import assert from 'node:assert/strict';
import {PDF_BATCH_HANDOFF_TTL_MS,PDF_BATCH_ITEM_LIMIT,PDF_BATCH_PIXEL_BUDGET,addBatchCandidate,buildAvailableBatchCandidates,buildBatchManifest,buildPdfBatchHandoff,moveBatchItem,suggestBatchItem,validateBatchQueue} from '../js/pdf-batch-extract-engine.js';

test('builds Figure, table, panel-group, and panel batch candidates',()=>{
  const candidates=buildAvailableBatchCandidates({
    layoutCandidates:[{id:'region-1',crop:{x:10,y:20,width:200,height:100},score:80,method:'visual'}],
    structureAssist:{targets:[{id:'table-1',kind:'table',label:'표 3×4',crop:{x:20,y:150,width:300,height:120},score:90,rows:3,columns:4,method:'grid'},{id:'panel-group-1',kind:'panel-group',parentId:'region-1',label:'다중 패널 1×2',crop:{x:10,y:20,width:200,height:100},score:75,panelCount:2,method:'gutter'},{id:'panel-group-1-panel-1',kind:'panel',parentId:'panel-group-1',label:'패널 A',panelLabel:'A',crop:{x:10,y:20,width:95,height:100},score:70,row:1,column:1,method:'gutter'}]},
    captionAssist:{links:[{candidateId:'region-1',reference:'127',figureNumber:127,canonical:'Figure 127',captionText:'Figure 127. Airspace',score:88,captionSource:'text-layer'}]},pageNumber:12,imageWidth:500,imageHeight:700
  });
  assert.equal(candidates.length,4);
  assert.equal(candidates.find(item=>item.id==='region-1').caption.figureNumber,127);
  assert.equal(candidates.find(item=>item.id==='panel-group-1').caption.figureNumber,127);
  assert.equal(candidates.find(item=>item.id==='table-1').rows,3);
});

test('suggests stable operator-editable metadata and reorders queue',()=>{
  const candidate={id:'panel-1',kind:'panel',panelLabel:'B',row:1,column:2,pageNumber:9,crop:{x:0,y:0,width:100,height:80},normalized:{x:0,y:0,width:.5,height:.5},caption:{figureNumber:42,suffix:'A',canonical:'Figure 42A'}};
  const suggestion=suggestBatchItem(candidate,0,{pageNumber:9});
  assert.match(suggestion.assetId,/figure-42a-panel-b/);
  let queue=addBatchCandidate([],candidate,{pageNumber:9});
  queue=addBatchCandidate(queue,{...candidate,id:'panel-2',panelLabel:'C'},{pageNumber:9});
  queue=moveBatchItem(queue,queue[1].queueId,-1);
  assert.equal(queue[0].candidateId,'panel-2');
  assert.deepEqual(queue.map(item=>item.order),[1,2]);
});

test('enforces duplicate IDs, item limit, and pixel budget',()=>{
  const base={queueId:'a',candidateId:'one',kind:'figure',include:true,assetId:'duplicate',titleEn:'A',titleKo:'가',deliveryPath:'assets/figures/a.png',crop:{x:0,y:0,width:100,height:100}};
  const duplicate=validateBatchQueue([base,{...base,queueId:'b',candidateId:'two'}],{imageWidth:1000,imageHeight:1000});
  assert.ok(duplicate.errors.includes('asset-id-duplicate:duplicate'));
  const huge=validateBatchQueue([{...base,assetId:'huge',crop:{x:0,y:0,width:8000,height:8000}}],{imageWidth:8000,imageHeight:8000});
  assert.ok(huge.pixels>PDF_BATCH_PIXEL_BUDGET);
  assert.ok(huge.errors.includes('batch-pixel-budget-exceeded'));
  assert.equal(PDF_BATCH_ITEM_LIMIT,20);
});

test('builds a 24 hour IndexedDB handoff and manifest',()=>{
  const createdAt='2026-08-04T00:00:00.000Z',item={queueId:'q1',candidateId:'region-1',kind:'figure',include:true,assetId:'figure-1',titleEn:'Figure 1',titleKo:'Figure 1',deliveryPath:'assets/figures/figure-1.png',crop:{x:10,y:10,width:100,height:80},sourceCandidate:{id:'region-1'}};
  const record=buildPdfBatchHandoff({id:'batch-1',createdAt,blob:new Blob(['png'],{type:'image/png'}),pdfFileName:'source.pdf',pdfChecksum:'sha256:abc',pageNumber:3,pageCount:10,renderedWidth:500,renderedHeight:700,queue:[item]});
  assert.equal(record.type,'alp-pdf-batch-extract-handoff');
  assert.equal(new Date(record.expiresAt)-new Date(createdAt),PDF_BATCH_HANDOFF_TTL_MS);
  const manifest=buildBatchManifest({record,items:[item],assets:[{id:'figure-1',type:'figure',status:'draft',delivery:{path:item.deliveryPath},review:{required:true}}],pageImageChecksum:'sha256:page'});
  assert.equal(manifest.itemCount,1);
  assert.equal(manifest.items[0].fileName,'figure-1.png');
  assert.equal(manifest.source.pageImageChecksum,'sha256:page');
});
