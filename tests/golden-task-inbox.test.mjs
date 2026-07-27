import test from 'node:test';
import assert from 'node:assert/strict';
import {buildGoldenTaskInbox,appendGoldenHistory,calculateGoldenVelocity,buildQuestionTaskUrl} from '../js/golden-task-inbox.js';

test('prioritizes blockers and review approvals',()=>{
  const model={grid:[
    {id:'FAA-ATP-SU6-001',state:'authoring',completionRate:80,missing:['terminology'],errors:['blocked'],reviewApproved:false},
    {id:'FAA-ATP-SU6-002',state:'review',completionRate:100,missing:[],errors:[],reviewApproved:false}
  ]};
  const inbox=buildGoldenTaskInbox(model);
  assert.equal(inbox.total,2);
  assert.equal(inbox.tasks[0].questionId,'FAA-ATP-SU6-001');
  assert.equal(inbox.tasks[1].field,'review.approval');
});

test('builds encoded task destinations',()=>{
  assert.equal(buildQuestionTaskUrl({questionId:'FAA 1',field:'source.reference',target:'editor'}),'content-studio.html?question=FAA%201&field=source.reference');
  assert.equal(buildQuestionTaskUrl({questionId:'FAA 1',target:'review'}),'review.html?question=FAA%201');
});

test('stores one history row per day and calculates velocity',()=>{
  const history=appendGoldenHistory([{date:'2026-07-20',created:10,approved:5,health:70}],{date:'2026-07-21',created:14,approved:8,health:76});
  const replaced=appendGoldenHistory(history,{date:'2026-07-21',created:15,approved:9,health:78});
  assert.equal(replaced.length,2);
  assert.equal(replaced[1].created,15);
  assert.deepEqual(calculateGoldenVelocity([{date:'2026-07-20',created:10},{date:'2026-07-21',created:14},{date:'2026-07-22',created:18}],10),{perDay:4,estimatedDays:3,trend:0});
});
