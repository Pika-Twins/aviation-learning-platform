import test from 'node:test';
import assert from 'node:assert/strict';
import {buildReleaseDecision,buildReleaseChecklist,classifyReleaseChecks,normalizeReleaseCheck} from '../js/release-command-center-engine.js';

const passing=[
  {name:'Question bank integrity',status:'pass',detail:'104 questions'},
  {name:'Question · Figure · Concept links',status:'pass',detail:'All registered relationships are valid'},
  {name:'PWA cache paths',status:'pass',detail:'42 cache paths verified'},
  {name:'Service Worker',status:'pass',detail:'지원됨'}
];

test('normalizes unknown states as failures',()=>{
  assert.deepEqual(normalizeReleaseCheck({name:'Unknown',status:'pending'}),{name:'Unknown',status:'fail',detail:'',issues:[]});
});

test('returns GO when no failures exist',()=>{
  const decision=buildReleaseDecision({checks:passing});
  assert.equal(decision.releaseReady,true);
  assert.equal(decision.decision,'GO');
  assert.equal(decision.fail,0);
  assert.equal(decision.confidence,100);
});

test('returns GO WITH WARNINGS when only warnings remain',()=>{
  const decision=buildReleaseDecision({checks:[...passing,{name:'Online',status:'warn',detail:'offline'}]});
  assert.equal(decision.releaseReady,true);
  assert.equal(decision.decision,'GO WITH WARNINGS');
  assert.equal(decision.warn,1);
});

test('returns NO-GO and expands issue blockers',()=>{
  const decision=buildReleaseDecision({checks:[...passing,{name:'Internal HTML links',status:'fail',detail:'1 broken',issues:[{detail:'review.html → missing.html'}]}]});
  assert.equal(decision.releaseReady,false);
  assert.equal(decision.decision,'NO-GO');
  assert.deepEqual(decision.blockers,[{source:'Internal HTML links',detail:'review.html → missing.html'}]);
});

test('classifies checks and builds checklist',()=>{
  const decision=buildReleaseDecision({checks:passing});
  const categories=classifyReleaseChecks(passing);
  assert.ok(categories.some(item=>item.id==='content'&&item.status==='pass'));
  assert.ok(buildReleaseChecklist(decision).every(item=>item.done));
});
