import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPublicationTimeline, comparePublicationVersions, planRollback, applyRollbackPlan } from '../js/publication-history-engine.js';

const q=(id,question=id)=>({id,subjectId:'S',chapterId:'C',learningObjective:'LO',content:{en:{question,choices:['A','B','C'],explanation:'E'}},answer:{correctChoice:0},tags:['x']});
const bank=(version,questions)=>({dataset:{version},questions,subjects:[],chapters:[]});

test('builds publication timeline and compares versions',()=>{
  const snapshots=[{id:'s1',datasetVersion:'1.0.0',bank:bank('1.0.0',[q('Q1')])},{id:'s2',datasetVersion:'1.1.0',bank:bank('1.1.0',[q('Q1','changed'),q('Q2')])}];
  const history=[{id:'B1',publishHistory:[{version:'1.0.0',at:'2026-01-01T00:00:00Z'}]},{id:'B2',publishHistory:[{version:'1.1.0',at:'2026-02-01T00:00:00Z'}]}];
  const timeline=buildPublicationTimeline(history,snapshots);
  assert.equal(timeline[0].version,'1.1.0');
  const result=comparePublicationVersions(timeline,'1.0.0','1.1.0');
  assert.deepEqual(result.diff.added,['Q2']);
  assert.deepEqual(result.diff.modified,['Q1']);
});

test('plans and applies eligible rollback',()=>{
  const current=bank('1.1.0',[q('Q1'),q('Q2')]);
  const snapshot={id:'s1',datasetVersion:'1.0.0',bank:bank('1.0.0',[q('Q1')])};
  const plan=planRollback({currentBank:current,snapshot,mediaRegistry:{assets:[]},conceptDocuments:[]});
  assert.equal(plan.eligible,true);
  assert.deepEqual(plan.diff.removed,['Q2']);
  const result=applyRollbackPlan(plan,{operator:'ops',rolledBackAt:'2026-03-01T00:00:00Z'});
  assert.equal(result.bank.dataset.lastRollbackBy,'ops');
  assert.equal(result.event.targetVersion,'1.0.0');
});

test('blocks rollback when references are broken',()=>{
  const target=bank('1.0.0',[q('Q1')]);
  const plan=planRollback({currentBank:bank('1.1.0',[q('Q1')]),snapshot:{id:'s1',bank:target},mediaRegistry:{assets:[{id:'M1',usage:{questionIds:['MISSING']}}]},conceptDocuments:[]});
  assert.equal(plan.eligible,false);
  assert.equal(plan.blockingIssues[0].type,'media-missing-question');
  assert.throws(()=>applyRollbackPlan(plan),/무결성/);
});
