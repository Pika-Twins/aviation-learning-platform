import test from 'node:test';
import assert from 'node:assert/strict';
import { approveImportBatch, appendDatasetSnapshot, createDatasetSnapshot } from '../js/batch-approval-engine.js';

const completeQuestion=(id,batchId)=>({
  id,subjectId:'FAA',chapterId:'AIRSPACE',difficulty:2,status:'draft',learningObjective:'Understand airspace',tags:['faa'],
  answer:{correctChoice:0},
  content:{en:{question:'Question?',choices:['A','B','C'],explanation:'Explanation'}},
  source:{importBatchId:batchId}
});

test('approves eligible batch and activates its questions',()=>{
  const bank={dataset:{id:'FAA'},questions:[completeQuestion('Q1','B1'),completeQuestion('Q2','OTHER')]};
  const history=[{id:'B1',status:'in-review'}];
  const reviewStore={Q1:{state:'approved'}};
  const result=approveImportBatch({bank,history,reviewStore,batchId:'B1',approver:'Reviewer',note:'QA passed',approvedAt:'2026-07-23T00:00:00.000Z'});
  assert.equal(result.bank.questions[0].status,'active');
  assert.equal(result.bank.questions[1].status,'draft');
  assert.equal(result.history[0].status,'approved');
  assert.equal(result.history[0].approvalHistory[0].activated,1);
  assert.equal(result.snapshot.batchId,'B1');
  assert.equal(bank.questions[0].status,'draft');
});

test('blocks approval when QA is incomplete',()=>{
  const question=completeQuestion('Q1','B1');
  delete question.learningObjective;
  assert.throws(()=>approveImportBatch({bank:{questions:[question]},reviewStore:{Q1:{state:'approved'}},batchId:'B1'}),error=>error.code==='BATCH_QA_BLOCKED'&&error.qa.incompleteIds.includes('Q1'));
});

test('blocks approval when review is not approved',()=>{
  const question=completeQuestion('Q1','B1');
  assert.throws(()=>approveImportBatch({bank:{questions:[question]},reviewStore:{Q1:{state:'in-review'}},batchId:'B1'}),/Batch approval blocked/);
});

test('creates and limits dataset snapshots',()=>{
  const snapshot=createDatasetSnapshot({questions:[]},{id:'S1',batchId:'B1',createdAt:'2026-07-23T00:00:00.000Z'});
  const next=appendDatasetSnapshot([{id:'S0'},{id:'OLD'}],snapshot,{limit:2});
  assert.deepEqual(next.map(item=>item.id),['S1','S0']);
});
