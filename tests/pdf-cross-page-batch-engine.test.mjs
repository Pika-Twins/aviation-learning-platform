import test from 'node:test';
import assert from 'node:assert/strict';
import {PDF_BATCH_PAGE_LIMIT,PDF_BATCH_SOURCE_PIXEL_BUDGET,addBatchCandidate,buildAvailableBatchCandidates,buildBatchManifest,buildPdfBatchHandoff,validateBatchQueue} from '../js/pdf-batch-extract-engine.js';

const blob=value=>new Blob([value],{type:'image/png'});
function candidate(pageNumber,id='region-1',pageKey=`page-${pageNumber}-r0-1000x1200`){
  return buildAvailableBatchCandidates({layoutCandidates:[{id,crop:{x:10,y:20,width:200,height:120},score:80,method:'visual'}],pageNumber,pageKey,imageWidth:1000,imageHeight:1200,rotation:0,scale:2,fileName:`source-page-${pageNumber}.png`})[0];
}

test('keeps the same candidate ID distinct across PDF pages but blocks same-page duplicates',()=>{
  const page2=candidate(2),page3=candidate(3);
  let queue=addBatchCandidate([],page2,{pageNumber:2,imageWidth:1000,imageHeight:1200});
  queue=addBatchCandidate(queue,page3,{pageNumber:3,imageWidth:1000,imageHeight:1200});
  queue=addBatchCandidate(queue,{...page2,pageKey:'page-2-r0-2000x2400'},{pageNumber:2,imageWidth:2000,imageHeight:2400});
  assert.equal(queue.length,2);
  assert.deepEqual(queue.map(item=>item.pageNumber),[2,3]);
  assert.notEqual(queue[0].pageKey,queue[1].pageKey);
});

test('builds a multi-page handoff with page-specific snapshots and coordinates',()=>{
  const page2=candidate(2),page7=candidate(7,'table-1','page-7-r90-1200x1000');
  let queue=addBatchCandidate([],page2,{pageNumber:2,imageWidth:1000,imageHeight:1200});queue=addBatchCandidate(queue,page7,{pageNumber:7,imageWidth:1200,imageHeight:1000,rotation:90});
  const pages=[{pageKey:page2.pageKey,pageNumber:2,renderedWidth:1000,renderedHeight:1200,rotation:0,scale:2,fileName:'p2.png',blob:blob('p2')},{pageKey:page7.pageKey,pageNumber:7,renderedWidth:1200,renderedHeight:1000,rotation:90,scale:2,fileName:'p7.png',blob:blob('p7')}];
  const record=buildPdfBatchHandoff({id:'cross-page',createdAt:'2026-08-04T00:00:00.000Z',pages,pdfFileName:'source.pdf',pdfChecksum:'sha256:abc',pageCount:10,queue});
  assert.equal(record.pages.length,2);assert.deepEqual(record.source.pageNumbers,[2,7]);assert.deepEqual(record.source.pageRange,{start:2,end:7});
  assert.equal(record.queue[0].pageKey,page2.pageKey);assert.equal(record.queue[1].sourcePage.rotation,90);
});

test('validates cross-page source pixels and page limits',()=>{
  const base={queueId:'q',candidateId:'region',candidateKey:'',kind:'figure',include:true,assetId:'asset',titleEn:'A',titleKo:'가',deliveryPath:'assets/figures/a.png',crop:{x:0,y:0,width:100,height:100}};
  const pages=Array.from({length:PDF_BATCH_PAGE_LIMIT+1},(_,index)=>({pageKey:`p${index+1}`,pageNumber:index+1,renderedWidth:1000,renderedHeight:1000}));
  const queue=pages.map((page,index)=>({...base,queueId:`q${index}`,candidateId:`r${index}`,candidateKey:`page-${index+1}:r${index}`,assetId:`asset-${index}`,pageKey:page.pageKey,pageNumber:page.pageNumber,sourcePage:page}));
  const tooMany=validateBatchQueue(queue,{pages});assert.ok(tooMany.errors.includes('batch-page-limit'));
  const hugePages=[{pageKey:'huge',pageNumber:1,renderedWidth:12000,renderedHeight:12000}],hugeQueue=[{...base,pageKey:'huge',pageNumber:1,sourcePage:hugePages[0]}];
  const huge=validateBatchQueue(hugeQueue,{pages:hugePages});assert.ok(huge.sourcePixels>PDF_BATCH_SOURCE_PIXEL_BUDGET);assert.ok(huge.errors.includes('batch-source-pixel-budget-exceeded'));
});

test('manifest records every page checksum and item page association',()=>{
  const pages=[{pageKey:'p2',pageNumber:2,renderedWidth:1000,renderedHeight:1200,fileName:'p2.png'},{pageKey:'p5',pageNumber:5,renderedWidth:900,renderedHeight:1100,fileName:'p5.png'}],record={source:{pdfFileName:'source.pdf',pdfChecksum:'sha256:pdf',pageCount:8,pageNumbers:[2,5],pageRange:{start:2,end:5}},pages};
  const items=[{queueId:'q1',candidateId:'r1',candidateKey:'page-2:r1',pageKey:'p2',pageNumber:2,kind:'figure',assetId:'a1',deliveryPath:'assets/figures/a1.png',crop:{x:1,y:2,width:30,height:40},sourceCandidate:{}},{queueId:'q2',candidateId:'r2',candidateKey:'page-5:r2',pageKey:'p5',pageNumber:5,kind:'table',assetId:'a2',deliveryPath:'assets/figures/a2.png',crop:{x:5,y:6,width:70,height:80},sourceCandidate:{}}];
  const manifest=buildBatchManifest({record,items,assets:[],pageImageChecksums:{p2:'sha256:p2',p5:'sha256:p5'}});
  assert.equal(manifest.pageCount,2);assert.equal(manifest.source.pages[1].pageImageChecksum,'sha256:p5');assert.equal(manifest.items[1].pageNumber,5);assert.equal(manifest.source.pageImageChecksum,undefined);
});
