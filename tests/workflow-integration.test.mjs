import test from 'node:test';
import assert from 'node:assert/strict';
import {buildWorkflowUrl,validateWorkflowContract,WORKFLOW_STAGES} from '../js/workflow-integration.js';

test('builds stable workflow deep links',()=>{
  assert.equal(buildWorkflowUrl('content-studio',{questionId:'FAA-ATP-SU6-016',field:'source.reference'}),'content-studio.html?question=FAA-ATP-SU6-016&field=source.reference');
  assert.equal(buildWorkflowUrl('review',{questionId:'FAA-ATP-SU6-016'}),'review.html?question=FAA-ATP-SU6-016');
});

test('detects missing workflow files',()=>{
  const files=Object.fromEntries(WORKFLOW_STAGES.map(stage=>[stage.file,`<a href="${WORKFLOW_STAGES.find(item=>item.id===stage.next)?.file||'index.html'}"></a>`]));
  delete files['publish.html'];
  const result=validateWorkflowContract(files);
  assert.equal(result.valid,false);
  assert.ok(result.issues.some(issue=>issue.stage==='publish'&&issue.severity==='error'));
});

test('allows complete workflow with navigation warnings only',()=>{
  const files=Object.fromEntries(WORKFLOW_STAGES.map(stage=>[stage.file,'<!doctype html>']));
  const result=validateWorkflowContract(files);
  assert.equal(result.valid,true);
  assert.ok(result.issues.every(issue=>issue.severity==='warning'));
});
