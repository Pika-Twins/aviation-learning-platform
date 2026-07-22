import test from 'node:test';
import assert from 'node:assert/strict';
import { batchProgressView, synchronizeImportBatchHistory, tagStagedRowsWithBatch } from '../js/import-review-sync-engine.js';

test('tags staged questions with the manifest batch id without mutating input',()=>{
  const source=[{question:{id:'Q1',source:{reference:'p.1'}}}];
  const result=tagStagedRowsWithBatch(source,'FAA-BATCH-01');
  assert.equal(result.changed,true);
  assert.equal(result.rows[0].question.source.importBatchId,'FAA-BATCH-01');
  assert.equal(source[0].question.source.importBatchId,undefined);
});

test('synchronizes review progress into import history',()=>{
  const history=[{id:'FAA-BATCH-01',status:'draft'}];
  const questions=[{id:'Q1',source:{importBatchId:'FAA-BATCH-01'}},{id:'Q2',source:{importBatchId:'FAA-BATCH-01'}}];
  const reviewStore={Q1:{state:'approved'},Q2:{state:'in-review'}};
  const result=synchronizeImportBatchHistory(history,questions,reviewStore);
  assert.equal(result.changed,true);
  assert.equal(result.history[0].reviewProgress.progress,100);
  assert.equal(result.history[0].reviewProgress.approvalRate,50);
  assert.equal(result.history[0].status,'in-review');
});

test('creates a stable review queue deep link and normalized metrics',()=>{
  const view=batchProgressView({id:'FAA BATCH 01',reviewProgress:{progress:60,approvalRate:40,total:5,approved:2,'changes-requested':1}});
  assert.equal(view.href,'review.html?batch=FAA%20BATCH%2001');
  assert.equal(view.total,5);
  assert.equal(view.changesRequested,1);
});
