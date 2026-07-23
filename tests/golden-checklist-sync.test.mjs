import test from 'node:test';
import assert from 'node:assert/strict';
import {parseChecklist,reconcileChecklist,renderBatchChecklist,renderGoldenWorklist} from '../js/golden-checklist-sync.js';

test('parses markdown checklist items',()=>{
  const parsed=parseChecklist('- [x] FAA-ATP-SU6-001\n- [ ] FAA-ATP-SU6-002');
  assert.equal(parsed.questions.length,2);
  assert.equal(parsed.questions[0].checked,true);
});

test('detects checklist state that exceeds JSON completion',()=>{
  const result=reconcileChecklist({questions:[{id:'FAA-ATP-SU6-001',complete:false},{id:'FAA-ATP-SU6-002',complete:true}]},'- [x] FAA-ATP-SU6-001\n- [ ] FAA-ATP-SU6-002');
  assert.deepEqual(result.overchecked,['FAA-ATP-SU6-001']);
  assert.deepEqual(result.underchecked,['FAA-ATP-SU6-002']);
  assert.equal(result.valid,false);
});

test('renders batch and global worklists',()=>{
  const batch={batchId:'GOLDEN-BATCH-01',file:'batch.json',status:'in-progress',completionRate:50,remainingQuestions:1,tasks:[{label:'영문 질문 작성',count:1}],questions:[{id:'FAA-ATP-SU6-001',complete:false}]};
  assert.match(renderBatchChecklist(batch),/GOLDEN-BATCH-01/);
  assert.match(renderGoldenWorklist({batches:[batch],completedBatches:0,remainingBatches:1}),/FAA-ATP-SU6-001/);
});
