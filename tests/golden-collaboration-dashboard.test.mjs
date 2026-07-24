import test from 'node:test';
import assert from 'node:assert/strict';
import {buildGoldenCollaborationDashboard,filterGoldenCollaborationQuestions} from '../js/golden-collaboration-dashboard.js';

test('builds collaboration summary and release blockers',()=>{
  const documents=[{file:'batch.json',document:{batch:{id:'B-1'},questions:[
    {id:'Q-1',source:{reference:'FAA',translation:'reviewed'},pedagogy:{conceptId:'C-1'}},
    {id:'Q-2',source:{reference:'',translation:'draft'},pedagogy:{conceptId:''}}
  ]}}];
  const model=buildGoldenCollaborationDashboard({documents,assignments:{'Q-1':{assignee:'Kim',status:'review'}},locks:{'Q-2':{owner:'Lee',expiresAt:'2026-07-24T10:10:00.000Z'}},comments:[{questionId:'Q-2',resolved:false}],reviewStore:{'Q-1':{state:'approved'}},at:'2026-07-24T10:00:00.000Z'});
  assert.equal(model.summary.assigned,1);
  assert.equal(model.summary.locked,1);
  assert.equal(model.summary.unresolvedComments,1);
  assert.equal(model.batches[0].gate.ready,false);
  assert.ok(model.batches[0].blockers.some(item=>item.startsWith('Reference')));
});

test('filters by assignee and collaboration state',()=>{
  const rows=[{id:'Q-1',assignee:'Kim',assignmentStatus:'review',lock:null,unresolvedComments:0},{id:'Q-2',assignee:'',assignmentStatus:'todo',lock:{owner:'Lee'},unresolvedComments:2}];
  assert.deepEqual(filterGoldenCollaborationQuestions(rows,{assignee:'Kim'}).map(item=>item.id),['Q-1']);
  assert.deepEqual(filterGoldenCollaborationQuestions(rows,{assignee:'unassigned'}).map(item=>item.id),['Q-2']);
  assert.deepEqual(filterGoldenCollaborationQuestions(rows,{state:'locked'}).map(item=>item.id),['Q-2']);
  assert.deepEqual(filterGoldenCollaborationQuestions(rows,{state:'comments'}).map(item=>item.id),['Q-2']);
});
