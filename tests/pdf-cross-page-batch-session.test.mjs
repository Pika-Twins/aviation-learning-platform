import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCrossPageSession,crossPageSessionId,isCrossPageSessionExpired,pageMetadata} from '../js/pdf-cross-page-batch-session.js';

const page=(number)=>({pageKey:`p${number}`,pageNumber:number,renderedWidth:1000,renderedHeight:1200,rotation:0,scale:2,fileName:`p${number}.png`,blob:new Blob([`p${number}`],{type:'image/png'})});

test('builds a 24-hour browser-local cross-page queue session',()=>{
  const createdAt='2026-08-04T00:00:00.000Z',record=buildCrossPageSession({id:'session-1',createdAt,pdfChecksum:'sha256:abc',pdfFileName:'source.pdf',pageCount:20,pages:[page(2),page(4)],queue:[{queueId:'q1',order:9}]});
  assert.equal(record.type,'alp-pdf-cross-page-batch-session');assert.equal(record.pages.length,2);assert.equal(record.queue[0].order,1);
  assert.equal(isCrossPageSessionExpired(record,new Date(createdAt).getTime()),false);assert.equal(isCrossPageSessionExpired(record,new Date(record.expiresAt).getTime()),true);
});

test('uses a deterministic checksum-scoped session ID',()=>{
  assert.equal(crossPageSessionId('sha256:abcdef123456'),'pdf-cross-page-session-sha256abcdef123456');
  assert.equal(crossPageSessionId('sha256:abcdef123456'),crossPageSessionId('sha256:abcdef123456'));
});

test('page metadata excludes binary blobs',()=>{
  const result=pageMetadata([page(3)]);assert.equal(result[0].pageNumber,3);assert.equal('blob' in result[0],false);
});
