import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateGoldenAuthoringQuestion, evaluateGoldenAuthoringDocument, summarizeGoldenAuthoring } from '../js/golden-authoring-status.js';
import { createQuestionSkeleton } from '../js/golden-dataset-scaffold.js';

function completedQuestion(){
  const question=createQuestionSkeleton('FAA-ATP-SU6-016');
  question.content.en={question:'What is Class A airspace?',choices:['A','B','C'],explanation:'Explanation'};
  question.content.ko={question:'Class A 공역은?',choices:['가','나','다'],explanation:'해설'};
  question.source.pdfPage=10;
  question.source.reference='AIM 3-2-2';
  question.source.translation='human-reviewed';
  question.terminology=['MSL'];
  question.review.status='approved';
  return question;
}

test('detects untouched scaffold questions',()=>{
  const result=evaluateGoldenAuthoringQuestion(createQuestionSkeleton('FAA-ATP-SU6-016'));
  assert.equal(result.skeleton,true);
  assert.equal(result.complete,false);
  assert.ok(result.missing.includes('content.en.question'));
  assert.ok(result.missing.includes('source.reference'));
});

test('marks fully authored and approved questions complete',()=>{
  const result=evaluateGoldenAuthoringQuestion(completedQuestion());
  assert.equal(result.skeleton,false);
  assert.equal(result.authored,true);
  assert.equal(result.reviewApproved,true);
  assert.equal(result.complete,true);
  assert.equal(result.completionRate,100);
});

test('summarizes batch completion state',()=>{
  const report=evaluateGoldenAuthoringDocument({dataset:{id:'batch',batchId:'GOLDEN-BATCH-01'},questions:[completedQuestion(),createQuestionSkeleton('FAA-ATP-SU6-017')]},'batch.json');
  assert.equal(report.status,'in-review');
  assert.equal(report.summary.complete,1);
  assert.equal(report.summary.skeletons,1);
  const summary=summarizeGoldenAuthoring([report]);
  assert.equal(summary.questions,2);
  assert.equal(summary.filesWithSkeletons,1);
});
