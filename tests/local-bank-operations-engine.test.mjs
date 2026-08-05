import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeLearningImpact,appendLocalBankSnapshot,buildLocalBankRollbackPlan,createLocalBankSnapshot,diffQuestionBanks,executeLocalBankRollback,fingerprintValue,validateLocalBankSnapshot} from '../js/local-bank-operations-engine.js';

const bank=(version='1.0.0',questions=[['Q1','active'],['Q2','draft']])=>({schemaVersion:'1.0.0',dataset:{id:'LOCAL',version,title:{ko:'내 문제은행'},updatedAt:'2026-08-05'},subjects:[{id:'MET',name:{en:'Meteorology',ko:'기상'},order:1}],chapters:[{id:'MET-1',subjectId:'MET',name:{en:'Clouds',ko:'구름'},order:1}],questions:questions.map(([id,status])=>({id,bank:'LOCAL',authority:'ALP',subjectId:'MET',chapterId:'MET-1',learningObjective:'LO',difficulty:2,type:'single-choice',status,content:{en:{question:id,choices:['a','b','c'],explanation:'e'},ko:{question:id,choices:['가','나','다'],explanation:'해설'}},answer:{correctChoice:0},tags:[],source:{reference:'test'},revision:{version:1}}))});

test('snapshot fingerprint is deterministic and tamper evident',()=>{
  const first=createLocalBankSnapshot({bank:bank(),actor:'Owner',createdAt:'2026-08-05T01:00:00Z'}),second=createLocalBankSnapshot({bank:bank(),actor:'Owner',createdAt:'2026-08-05T01:00:00Z'});
  assert.equal(first.bankFingerprint,second.bankFingerprint);
  assert.equal(validateLocalBankSnapshot(first).valid,true);
  first.bank.questions[0].status='retired';
  assert.equal(validateLocalBankSnapshot(first).valid,false);
  assert.equal(fingerprintValue({b:2,a:1}),fingerprintValue({a:1,b:2}));
});

test('diff reports additions removals content and status changes',()=>{
  const current=bank('1.0.0',[['Q1','active'],['Q2','draft']]),target=bank('1.1.0',[['Q1','retired'],['Q3','active']]);
  target.questions[0].content.ko.question='changed';
  const diff=diffQuestionBanks(current,target);
  assert.deepEqual(diff.counts,{added:1,removed:1,changed:1,statusChanged:1,current:2,target:2});
  assert.deepEqual(diff.added,['Q3']);
  assert.deepEqual(diff.removed,['Q2']);
});

test('learning impact identifies records orphaned by rollback',()=>{
  const impact=analyzeLearningImpact(bank('1.0.0',[['Q1','active']]),{answers:{Q1:{},Q2:{}},wrong:['Q2'],favorites:['Q3'],flags:[],resume:{study:{questionIds:['Q1','Q4']}},sessions:[{questionIds:['Q5']}]},[{questionIds:['Q6']}]);
  assert.equal(impact.safe,false);
  assert.deepEqual(new Set(impact.orphanedQuestionIds),new Set(['Q2','Q3','Q4','Q5','Q6']));
});

test('rollback creates safety snapshot and keeps learning data outside bank writes',()=>{
  const current=bank('2.0.0',[['Q1','active'],['Q2','active']]),target=bank('1.0.0',[['Q1','active']]);
  const snapshot=createLocalBankSnapshot({bank:target,actor:'Owner',createdAt:'2026-08-04T01:00:00Z'});
  const plan=buildLocalBankRollbackPlan({currentBank:current,snapshot,learningState:{answers:{Q2:{correct:false}}}});
  assert.equal(plan.impact.orphanedQuestionIds.includes('Q2'),true);
  const result=executeLocalBankRollback({currentBank:current,snapshot,snapshots:[snapshot],history:[],learningState:{answers:{Q2:{correct:false}}},actor:'Owner',note:'Revert bad import',confirmed:true,rolledBackAt:'2026-08-05T02:00:00Z'});
  assert.equal(result.bank.questions.length,1);
  assert.equal(result.snapshots[0].source,'auto-before-rollback');
  assert.equal(result.event.orphanedLearningRecords,1);
  assert.throws(()=>executeLocalBankRollback({currentBank:current,snapshot,actor:'Owner',note:'x'}),/확인/);
});

test('snapshot list rejects invalid imports and deduplicates IDs',()=>{
  const snapshot=createLocalBankSnapshot({bank:bank(),actor:'Owner',createdAt:'2026-08-05T01:00:00Z'});
  assert.equal(appendLocalBankSnapshot([snapshot],snapshot).length,1);
  assert.throws(()=>appendLocalBankSnapshot([],{}),/Snapshot/);
});
