import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPublishBatches,summarizePublishBatches,markBatchPublished,createPublicationSnapshot} from '../js/publish-manager-engine.js';

const questions=[
  {id:'Q1',status:'active',source:{importBatchId:'B1'}},
  {id:'Q2',status:'draft',source:{importBatchId:'B1'}},
  {id:'Q3',status:'draft',source:{importBatchId:'B2'}}
];
const history=[
  {id:'B1',status:'approved',manifest:{bankId:'FAA',source:{title:'FAA Batch'}}},
  {id:'B2',status:'draft',manifest:{bankId:'ATPL',source:{title:'ATPL Batch'}}}
];

test('builds publish batches with review and active counts',()=>{
  const batches=buildPublishBatches(history,questions,{Q1:{state:'approved'},Q2:{state:'approved'}});
  assert.equal(batches[0].status,'approved');
  assert.equal(batches[0].approved,2);
  assert.equal(batches[0].active,1);
  assert.equal(batches[1].status,'review');
});

test('summarizes publication states',()=>{
  const summary=summarizePublishBatches([{status:'review'},{status:'approved'},{status:'published'}]);
  assert.deepEqual(summary,{total:3,review:1,approved:1,published:1});
});

test('publishes only approved batches and records history',()=>{
  const result=markBatchPublished(history,'B1',{version:'1.0.0',publisher:'QA',publishedAt:'2026-07-23T00:00:00Z'});
  assert.equal(result.batch.status,'published');
  assert.equal(result.batch.publishedVersion,'1.0.0');
  assert.equal(result.event.publisher,'QA');
  assert.throws(()=>markBatchPublished(history,'B2'),/approved/);
});

test('creates an immutable publication snapshot',()=>{
  const bank={questions:[{id:'Q1'}]};
  const snapshot=createPublicationSnapshot(bank,{batchId:'B1',datasetVersion:'1.0.0',createdAt:'2026-07-23T00:00:00Z'});
  snapshot.bank.questions[0].id='changed';
  assert.equal(bank.questions[0].id,'Q1');
  assert.equal(snapshot.datasetVersion,'1.0.0');
});
