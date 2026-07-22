import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateImportBatchQa, batchQaLinks } from '../js/import-batch-qa.js';

const completeQuestion=(id,batchId)=>({id,subjectId:'S',chapterId:'C',learningObjective:'Objective',tags:['tag'],answer:{correctChoice:0},source:{importBatchId:batchId},content:{en:{question:'Question',choices:['A','B','C'],explanation:'Explanation'}}});

test('approved complete batch is eligible',()=>{
  const result=evaluateImportBatchQa({batchId:'B-1',questions:[completeQuestion('Q-1','B-1')],reviewStore:{'Q-1':{state:'approved'}}});
  assert.equal(result.eligible,true);
  assert.deepEqual(result.blockers,[]);
});

test('incomplete and changes requested questions block approval',()=>{
  const question=completeQuestion('Q-2','B-2');
  delete question.learningObjective;
  const result=evaluateImportBatchQa({batchId:'B-2',questions:[question],reviewStore:{'Q-2':{state:'changes-requested'}}});
  assert.equal(result.eligible,false);
  assert.deepEqual(result.incompleteIds,['Q-2']);
  assert.deepEqual(result.changesRequestedIds,['Q-2']);
  assert.match(result.blockers.join(' '),/미완성 문제 1개/);
});

test('QA links encode batch and question ids',()=>{
  const links=batchQaLinks({batchId:'B 3',incompleteIds:['Q/3'],changesRequestedIds:[]});
  assert.equal(links.review,'review.html?batch=B%203');
  assert.equal(links.incomplete,'review.html?batch=B%203&question=Q%2F3');
});
