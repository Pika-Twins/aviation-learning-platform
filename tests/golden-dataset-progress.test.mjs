import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGoldenProgress, buildGoldenFileProgress } from '../js/golden-dataset-progress.js';

test('builds 104-question production progress and priorities',()=>{
  const reports=[{file:'a.json',datasetId:'a',status:'draft',valid:true,errors:[],summary:{questions:3,bilingual:2,approved:1,questionErrors:0,warnings:4,pendingMedia:2},results:[{valid:true,reviewApproved:true},{valid:true,reviewApproved:false},{valid:false,reviewApproved:false}]}];
  const progress=buildGoldenProgress(reports,{targetQuestions:104});
  assert.equal(progress.questions,3);
  assert.equal(progress.remaining,101);
  assert.equal(progress.productionRate,3);
  assert.equal(progress.bilingualRate,67);
  assert.equal(progress.approvalRate,33);
  assert.equal(progress.ready,false);
  assert.ok(progress.priorities.some(item=>item.label==='문제 추가 제작'));
});

test('summarizes file completion',()=>{
  const result=buildGoldenFileProgress({file:'a.json',datasetId:'a',status:'draft',errors:[],summary:{questions:2,bilingual:2,questionErrors:0,warnings:1,pendingMedia:1},results:[{valid:true},{valid:false}]});
  assert.equal(result.validQuestions,1);
  assert.equal(result.completionRate,50);
});
