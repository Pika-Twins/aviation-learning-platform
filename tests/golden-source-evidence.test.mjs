import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateGoldenSourceEvidence,summarizeGoldenSourceEvidence} from '../js/golden-source-evidence.js';

test('complete source evidence is ready',()=>{
  const result=evaluateGoldenSourceEvidence({id:'Q1',source:{publisher:'FAA',edition:'2026',printedPage:12,reference:'AIM 3-2-1',originalNumber:'1',translation:'reviewed'},media:[]});
  assert.equal(result.score,100);
  assert.equal(result.ready,true);
});

test('pending media blocks source readiness',()=>{
  const result=evaluateGoldenSourceEvidence({id:'Q2',source:{publisher:'FAA',edition:'2026',pdfPage:2,reference:'AIM',originalNumber:'2',translation:'draft'},media:[{assetId:'fig-1',status:'pending-extraction'}]});
  assert.equal(result.ready,false);
  assert.deepEqual(result.pendingMedia,['fig-1']);
});

test('summary ranks incomplete evidence',()=>{
  const summary=summarizeGoldenSourceEvidence([{file:'a.json',document:{questions:[{id:'Q1',source:{}},{id:'Q2',source:{publisher:'FAA',edition:'2026',pdfPage:2,reference:'AIM',originalNumber:'2',translation:'reviewed'},media:[]}]}}]);
  assert.equal(summary.total,2);
  assert.equal(summary.ready,1);
  assert.equal(summary.blockers[0].questionId,'Q1');
  assert.equal(summary.missingCounts['출판사'],1);
});
