import test from 'node:test';
import assert from 'node:assert/strict';
import { createQuestionSkeleton, createGoldenBatchDocument, createBatchChecklist } from '../js/golden-dataset-scaffold.js';

test('creates a bilingual authoring skeleton with source metadata',()=>{
  const question=createQuestionSkeleton('FAA-ATP-SU6-016');
  assert.equal(question.learningObjective,'FAA-ATP.SU6.016');
  assert.equal(question.content.en.choices.length,3);
  assert.equal(question.content.ko.choices.length,3);
  assert.equal(question.source.originalNumber,'16');
  assert.equal(question.review.status,'draft');
});

test('creates a batch document from planned question ids',()=>{
  const batch={id:'GOLDEN-BATCH-01',ranges:['16-18'],questionIds:['FAA-ATP-SU6-016','FAA-ATP-SU6-017','FAA-ATP-SU6-018']};
  const document=createGoldenBatchDocument(batch);
  assert.equal(document.schemaVersion,'1.0.0');
  assert.equal(document.dataset.batchId,'GOLDEN-BATCH-01');
  assert.equal(document.questions.length,3);
  assert.deepEqual(document.questions.map(item=>item.id),batch.questionIds);
});

test('creates an actionable markdown checklist',()=>{
  const checklist=createBatchChecklist({id:'GOLDEN-BATCH-01',ranges:['16-25'],suggestedFile:'batch-01.json',questionIds:['FAA-ATP-SU6-016']});
  assert.match(checklist,/Aviation instructor review completed/);
  assert.match(checklist,/FAA-ATP-SU6-016/);
  assert.match(checklist,/batch-01\.json/);
});
