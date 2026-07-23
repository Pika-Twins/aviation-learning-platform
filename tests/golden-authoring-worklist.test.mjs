import test from 'node:test';
import assert from 'node:assert/strict';
import {buildAuthoringWorklist} from '../js/golden-authoring-worklist.js';

test('builds prioritized batch and question worklists',()=>{
  const result=buildAuthoringWorklist([{file:'batch.json',datasetId:'dataset',batchId:'BATCH-01',status:'in-progress',summary:{authored:1,approved:0,completionRate:20},results:[
    {id:'FAA-001',complete:false,skeleton:true,completionRate:15,reviewApproved:false,missing:['content.en.question','source.reference']},
    {id:'FAA-002',complete:false,skeleton:false,completionRate:80,reviewApproved:false,missing:['source.reference']}
  ]}]);
  assert.equal(result.remainingBatches,1);
  assert.equal(result.nextBatch.batchId,'BATCH-01');
  assert.deepEqual(result.nextBatch.tasks[0],{field:'source.reference',label:'출처 Reference 입력',count:2});
  assert.equal(result.nextBatch.questions[0].nextTasks[0],'영문 질문 작성');
});

test('marks all batches complete',()=>{
  const result=buildAuthoringWorklist([{file:'done.json',status:'complete',summary:{completionRate:100},results:[]}]);
  assert.equal(result.complete,true);
  assert.equal(result.completedBatches,1);
  assert.equal(result.nextBatch,null);
});
