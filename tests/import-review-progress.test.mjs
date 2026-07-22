import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeBatchReview, deriveBatchReviewStatus, attachReviewProgressToHistory } from '../js/import-review-progress.js';

const questions=[
  {id:'Q1',source:{importBatchId:'B1'}},
  {id:'Q2',source:{importBatchId:'B1'}},
  {id:'Q3',source:{importBatchId:'B2'}}
];

test('summarizes batch review progress',()=>{
  const summary=summarizeBatchReview({questions,reviewStore:{Q1:{state:'approved'},Q2:{state:'in-review'}},batchId:'B1'});
  assert.equal(summary.total,2);
  assert.equal(summary.reviewed,2);
  assert.equal(summary.progress,100);
  assert.equal(summary.approvalRate,50);
  assert.equal(deriveBatchReviewStatus(summary),'in-review');
});

test('marks fully approved batch',()=>{
  const history=attachReviewProgressToHistory([{id:'B1',status:'draft'}],questions,{Q1:{state:'approved'},Q2:{state:'approved'}});
  assert.equal(history[0].status,'approved');
  assert.equal(history[0].reviewProgress.approved,2);
});
