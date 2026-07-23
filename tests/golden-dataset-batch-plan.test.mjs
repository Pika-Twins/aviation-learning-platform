import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGoldenBatchPlan, reconcileGoldenBatchPlan } from '../js/golden-dataset-batch-plan.js';

test('builds ordered batches from missing question numbers',()=>{
  const plan=buildGoldenBatchPlan({targetQuestions:12,missingNumbers:[4,5,6,9,10,11,12]},{targetQuestions:12,batchSize:3,prefix:'FAA-ATP-SU6-'});
  assert.equal(plan.batchCount,3);
  assert.deepEqual(plan.batches[0].ranges,['4-6']);
  assert.deepEqual(plan.batches[0].questionIds,['FAA-ATP-SU6-004','FAA-ATP-SU6-005','FAA-ATP-SU6-006']);
  assert.equal(plan.batches[2].targetCount,1);
  assert.equal(plan.nextBatch.id,'GOLDEN-BATCH-01');
});

test('derives missing numbers from present numbers',()=>{
  const plan=buildGoldenBatchPlan({targetQuestions:5,presentNumbers:[1,3,5]},{targetQuestions:5,batchSize:2});
  assert.equal(plan.plannedQuestions,2);
  assert.deepEqual(plan.batches[0].questionIds,['FAA-ATP-SU6-002','FAA-ATP-SU6-004']);
});

test('reconciles planned batches with existing documents',()=>{
  const plan=buildGoldenBatchPlan({targetQuestions:6,missingNumbers:[3,4,5,6]},{targetQuestions:6,batchSize:2});
  const result=reconcileGoldenBatchPlan(plan,[{questions:[{id:'FAA-ATP-SU6-003'},{id:'FAA-ATP-SU6-004'},{id:'FAA-ATP-SU6-005'}]}]);
  assert.equal(result.batches[0].status,'complete');
  assert.equal(result.batches[1].status,'in-progress');
  assert.equal(result.batches[1].completionRate,50);
  assert.equal(result.nextBatch.id,'GOLDEN-BATCH-02');
});
